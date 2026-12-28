// One room is one group of mates, racing again and again. The race itself is packages/kart;
// this decides who is in it, whose hands are on the wheel and when it starts.

import { randomInt } from "node:crypto";
import { Room, ServerError, type Client } from "@colyseus/core";
import { NO_INPUT, Road, STEP_HZ, dogDrives, lineUp, stepRace, type Controls } from "@beagle/kart";
import {
  CODE_LENGTH,
  CODE_LETTERS,
  NAME_LENGTH,
  PROTOCOL_VERSION,
  RULES,
  type CourseFile,
  type InputPacket,
  type JoinRequest,
  type KartState,
  type NextTown,
  type Player,
  type RaceNotice,
  type RaceState,
  type RoomInfo,
} from "@beagle/protocol";
import type { Towns } from "./towns";

const SEND_EVERY = 3; // ticks: 20 times a second
const MAX_ROOMS = 40;
const EARLIEST = STEP_HZ * 2; // inputs further ahead than this are nonsense
const PATIENCE = STEP_HZ / 2; // silence from a phone before the dog takes the wheel
const STRAGGLERS = 40 * STEP_HZ; // after the first across the line
const COMING_BACK = 60; // seconds a seat is kept
const MOVING = 45 * STEP_HZ; // how long everyone waits for a slow phone to load the next town
const QUEUE = 8; // towns, one each

/** What one phone has pressed, for ticks the race has not reached yet. */
class Hands {
  newest = -1;
  private held: Controls = NO_INPUT;
  private heldAt = -Infinity;
  private readonly waiting = new Map<number, Controls>();

  take(input: InputPacket, now: number): void {
    if (!Number.isSafeInteger(input?.tick) || !Number.isFinite(input.steer) || input.tick > now + EARLIEST) return;
    this.newest = Math.max(this.newest, input.tick);
    const controls = {
      steer: Math.min(1, Math.max(-1, input.steer)),
      brake: input.brake === true,
      drift: input.drift === true,
      item: input.item === true,
    };
    if (input.tick > now) this.waiting.set(input.tick, controls);
    else if (input.tick === this.newest) [this.held, this.heldAt] = [controls, now]; // late, but still the latest word
  }

  /** The controls for this tick, or null once the phone has gone quiet. */
  at(tick: number): Controls | null {
    const due = this.waiting.get(tick);
    if (due) [this.held, this.heldAt] = [due, tick];
    this.waiting.delete(tick);
    return tick - this.heldAt > PATIENCE ? null : this.held;
  }
}

const cleanName = (name: unknown): string =>
  String(name ?? "")
    .replace(/[^\p{L}\p{N} '.-]/gu, "")
    .trim()
    .slice(0, NAME_LENGTH) || "Mate";

export class RaceRoom extends Room {
  private static readonly open = new Map<string, RaceNotice>(); // by code

  override maxClients = 8;
  override maxMessagesPerSecond = 240;

  private road!: Road;
  private race: RaceState = { tick: 0, phase: "waiting", greenTick: 0, ackTick: -1, karts: [], hotScents: [], rules: RULES, seed: 0, bags: [], loose: [] };
  private readonly players = new Map<string, Player>();
  private readonly hands = new Map<string, Hands>();
  private races = 0;
  private racedHere = false;
  private towns!: Towns;
  private town: string | null = null; // the key of the one we're in
  private queue: Array<NextTown & { key: string; course: CourseFile; from: string }> = [];
  private readonly loading = new Set<string>(); // who isn't back from moving town yet
  private loadingUntil = 0;
  private closed = false;

  /** Which road the race with this code is on. */
  static find(code: string): RaceNotice | null {
    return RaceRoom.open.get(code) ?? null;
  }

  override async onCreate({ course: usual, towns, town }: { course: CourseFile; towns: Towns; town?: unknown }): Promise<void> {
    const key = typeof town === "string" ? town : null;
    const course = key === null ? usual : (await towns.get(key))?.course;
    if (RaceRoom.open.size >= MAX_ROOMS) throw new ServerError(503, "Too many races on right now. Try again soon.");
    if (!course) throw new ServerError(409, "The server has lost that town. Try again.");
    this.road = new Road(course);
    this.towns = towns;
    this.town = key;
    if (key !== null) towns.hold(key);
    let code: string;
    do {
      code = Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join("");
    } while (RaceRoom.open.has(code));
    RaceRoom.open.set(code, { fingerprint: course.fingerprint, town: key });
    this.roomId = code;
    void this.setPrivate(true);

    this.onMessage("input", (client: Client, input: InputPacket) =>
      this.hands.get(client.sessionId)?.take(input, this.race.tick),
    );
    this.onMessage("ready", (client: Client, ready: boolean) => this.setReady(client.sessionId, ready === true));
    this.onMessage("name", (client: Client, name: string) => {
      const player = this.players.get(client.sessionId);
      if (!player) return;
      player.name = cleanName(name);
      this.tellAll();
    });
    this.onMessage("next", (client: Client, key: string) => this.lineUpTown(client.sessionId, key));
    this.setFixedTimestep(() => this.tick(), STEP_HZ);
  }

  override onAuth(_client: Client, request: JoinRequest): boolean {
    if (request?.version !== PROTOCOL_VERSION || request.fingerprint !== this.road.course.fingerprint) {
      throw new ServerError(409, "That race is on a different version. Refresh the page.");
    }
    return true;
  }

  override onJoin(client: Client, request: JoinRequest): void {
    const taken = new Set([...this.players.values()].map((p) => p.slot));
    let slot = 0;
    while (taken.has(slot)) slot++;
    const id = client.sessionId;
    this.players.set(id, { id, name: cleanName(request.name), slot, ready: request.ready === true, here: true, bot: false, points: 0, won: 0 });
    this.hands.set(id, new Hands());
    this.tellAll();
  }

  /** The connection went, but they may be back: the dog drives until then. */
  override onDrop(client: Client): void {
    const player = this.players.get(client.sessionId)!;
    player.here = player.ready = false;
    this.tellAll();
    this.allowReconnection(client, COMING_BACK).catch(() => undefined); // onLeave tidies up
  }

  override onReconnect(client: Client): void {
    this.players.get(client.sessionId)!.here = true;
    this.hands.set(client.sessionId, new Hands());
    this.tellAll();
  }

  override onLeave(client: Client): void {
    this.players.delete(client.sessionId);
    this.loading.delete(client.sessionId);
    this.hands.delete(client.sessionId);
    this.tellAll();
  }

  override onDispose(): void {
    RaceRoom.open.delete(this.roomId);
    this.closed = true;
    for (const key of [this.town, ...this.queue.map((t) => t.key)]) if (key !== null) this.towns.letGo(key);
  }

  /** Puts a town in the queue. Everyone gets one at a time, so a second go swaps theirs. */
  private async lineUpTown(id: string, key: unknown): Promise<void> {
    if (typeof key !== "string") return;
    const course = (await this.towns.get(key))?.course;
    const player = this.players.get(id);
    if (!course || !player || this.closed) return;
    const town = { key, course, name: course.name, by: player.name, from: id };
    const theirs = this.queue.findIndex((t) => t.from === id);
    if (theirs < 0 && this.queue.length >= QUEUE) return;
    this.towns.hold(key);
    if (theirs < 0) this.queue.push(town);
    else this.towns.letGo(this.queue.splice(theirs, 1, town)[0]!.key);
    this.tellAll();
  }

  /** Off to the next town. Phones hear about it, load it and come back to their seats. False if we're there already. */
  private moveOn(): boolean {
    const { key, course } = this.queue.shift()!;
    if (this.town !== null) this.towns.letGo(this.town); // the queue was holding the new one, and now we are
    const same = this.town === key;
    this.town = key;
    if (same) return false;
    this.road = new Road(course);
    this.racedHere = false;
    this.race = { tick: this.race.tick, phase: "waiting", greenTick: 0, ackTick: -1, karts: [], hotScents: [], rules: RULES, seed: 0, bags: [], loose: [] };
    RaceRoom.open.set(this.roomId, { fingerprint: course.fingerprint, town: key });
    this.loadingUntil = this.race.tick + MOVING;
    for (const player of this.players.values()) {
      if (player.here) this.loading.add(player.id);
      player.ready = false;
    }
    this.tellAll();
    return true;
  }

  private setReady(id: string, ready: boolean): void {
    const player = this.players.get(id);
    const kart = this.race.karts.find((k) => k.id === id);
    const driving = this.racing && kart && kart.finishTick < 0;
    if (!player || driving) return;
    player.ready = ready;
    if (ready) this.loading.delete(id);
    this.tellAll();
  }

  private get racing(): boolean {
    return this.race.phase === "countdown" || this.race.phase === "racing";
  }

  private tick(): void {
    this.startIfReady();
    const { race } = this;
    stepRace(this.road, race, (kart) => this.controlsFor(kart));
    if (race.phase === "racing" && this.isOver()) {
      race.phase = "finished";
    }
    if (race.tick % SEND_EVERY) return;
    for (const client of this.clients) {
      client.send("state", { ...race, ackTick: this.hands.get(client.sessionId)?.newest ?? -1 });
    }
  }

  private controlsFor(kart: KartState): Controls {
    const hands = this.players.get(kart.id)?.here ? this.hands.get(kart.id)!.at(this.race.tick) : null;
    kart.bot = hands === null;
    return hands ?? dogDrives(this.road, kart);
  }

  private isOver(): boolean {
    const left = this.race.karts.filter((k) => k.finishTick < 0);
    const first = Math.min(...this.race.karts.filter((k) => k.finishTick >= 0).map((k) => k.finishTick));
    return left.every((k) => k.bot && !this.players.get(k.id)?.here) || this.race.tick > first + STRAGGLERS;
  }

  private startIfReady(): void {
    if (this.racing) return;
    const here = [...this.players.values()].filter((p) => p.here);
    if (here.length < 2 || !here.every((p) => p.ready)) return;
    if (this.racedHere && this.queue.length && this.moveOn()) return;
    if (this.loading.size && this.race.tick < this.loadingUntil) return;
    this.loading.clear();
    this.racedHere = true;
    // A different front row every race.
    const grid = here.map((_, i) => here[(i + this.races) % here.length]!.id);
    this.races++;
    this.race = lineUp(this.road, grid, this.race.tick);
    for (const player of here) {
      player.ready = false;
      this.hands.set(player.id, new Hands());
    }
    this.tellAll();
  }

  private tellAll(): void {
    const info: RoomInfo = {
      code: this.roomId,
      players: [...this.players.values()],
      road: { fingerprint: this.road.course.fingerprint, town: this.town },
      next: this.queue.map(({ name, by }) => ({ name, by })),
      mode: "mates",
      rules: RULES,
      host: [...this.players.keys()][0] ?? "",
      cup: null,
      startTick: 0,
    };
    this.broadcast("room", info);
  }
}
