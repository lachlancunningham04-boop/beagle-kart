// One room is one group of mates, racing again and again. The race itself is packages/kart;
// this decides who is in it, whose hands are on the wheel and when it starts.

import { randomInt } from "node:crypto";
import { Room, ServerError, type Client } from "@colyseus/core";
import { BOTS, NO_INPUT, Road, STEP_HZ, botDrives, botId, botOf, dogDrives, lineUp, placings, stepRace, type Controls } from "@beagle/kart";
import {
  CODE_LENGTH,
  CODE_LETTERS,
  HOWLS,
  MORE_TIME,
  NAME_LENGTH,
  POINTS,
  PROTOCOL_VERSION,
  RULES,
  YARD_SIZE,
  dogFrom,
  dressUp,
  tidyGetup,
  type CourseFile,
  type Cup,
  type Getup,
  type InputPacket,
  type JoinRequest,
  type KartState,
  type Mode,
  type NextTown,
  type Player,
  type RaceNotice,
  type RaceState,
  type RoomInfo,
  type Rules,
  type Yard,
  type YardBall,
  type YardSpot,
} from "@beagle/protocol";
import { publicName } from "./names";
import type { Featured } from "./featured";
import type { Towns } from "./towns";

const SEND_EVERY = 3; // ticks: 20 times a second
const MAX_ROOMS = 40;
const EARLIEST = STEP_HZ * 2; // inputs further ahead than this are nonsense
const PATIENCE = STEP_HZ / 2; // silence from a phone before the dog takes the wheel
const STRAGGLERS = 40 * STEP_HZ; // after the first across the line
const COMING_BACK = 60; // seconds a seat is kept
const MOVING = 45 * STEP_HZ; // how long everyone waits for a slow phone to load the next town
const QUEUE = 8; // towns, one each
const ROUNDS = 4; // in a cup, with the bots' towns making up the numbers
const LAST_FEW = 5 * STEP_HZ; // for the bots to finish, once the people have
const PARK = 30 * STEP_HZ; // in the dog park before a race
const JUST_IN = 10 * STEP_HZ; // always left for whoever turns up last
const MOST_WAIT = 5 * 60 * STEP_HZ;
const QUICK_WAITS = 2; // strangers can't hold each other up for ever
const YARD_EVERY = 6;
const HOWL_GAP = STEP_HZ * 0.7;
const EMPTY = 60 * STEP_HZ; // how long a public race waits for somebody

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

const cleanAccount = (account: unknown): string => (typeof account === "string" ? account.slice(0, 64) : "");

const cleanRules = (rules: unknown): Rules => {
  const { items, knockout, bots } = (typeof rules === "object" && rules ? rules : RULES) as Partial<Rules>;
  return { items: items === true, knockout: knockout === true, bots: Number.isInteger(bots) ? Math.min(BOTS.length, Math.max(0, bots!)) : 0 };
};

const numbers = (v: unknown, size: number, most: number): v is number[] =>
  Array.isArray(v) && v.length === size && v.every((n) => typeof n === "number" && Math.abs(n) <= most);

type Lined = NextTown & { key: string | null; course: CourseFile };

export class RaceRoom extends Room {
  private static readonly open = new Map<string, RaceNotice>(); // by code
  private static readonly public = new Set<RaceRoom>();

  override maxClients = 8;
  override maxMessagesPerSecond = 240;

  private road!: Road;
  private race: RaceState = this.empty(0);
  private readonly players = new Map<string, Player>();
  private readonly hands = new Map<string, Hands>();
  private races = 0;
  private racedHere = false;
  private towns!: Towns;
  private town: string | null = null; // the key of the one we're in
  private queue: Lined[] = [];
  private featured: Featured[] = [];
  private mode: Mode = "mates";
  private rules: Rules = RULES;
  private startTick = 0;
  private waits = 0; // times someone asked for longer, before this race
  private bots: Player[] = [];
  private readonly run: NextTown[] = []; // the rounds of this cup so far, with the one we're in
  private cupOver = false;
  private home: string | null = null; // who put in the town we're in
  private alone = 0; // the tick the last person left
  private noneLeft = 0; // the tick the last person finished
  private readonly yard = new Map<string, YardSpot>();
  private ball: { at: YardBall; by: string } | null = null;
  private yardMoved = false;
  private readonly hadTheirs = new Set<string>(); // whose town this cup has been to
  private readonly howled = new Map<string, number>();
  private readonly loading = new Set<string>(); // who isn't back from moving town yet
  private loadingUntil = 0;
  private closed = false;

  /** Which road the race with this code is on. */
  static find(code: string): RaceNotice | null {
    return RaceRoom.open.get(code) ?? null;
  }

  /** A public race with room in it, one that's about to start if there is one. */
  static seat(): string | null {
    const open = [...RaceRoom.public].filter((r) => r.players.size < r.maxClients);
    return (open.find((r) => !r.racing) ?? open[0])?.roomId ?? null;
  }

  private empty(tick: number): RaceState {
    return { tick, phase: "waiting", greenTick: 0, ackTick: -1, karts: [], hotScents: [], rules: RULES, seed: 0, bags: [], loose: [] };
  }

  override async onCreate(asked: { course: CourseFile; towns: Towns; featured: Promise<Featured[]>; town?: unknown; mode?: unknown; rules?: unknown }): Promise<void> {
    const { course: usual, towns, town } = asked;
    this.featured = await asked.featured;
    this.mode = asked.mode === "cup" || asked.mode === "quick" ? asked.mode : "mates";
    this.rules = this.mode === "quick" ? { items: true, knockout: false, bots: BOTS.length } : cleanRules(asked.rules);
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
    if (this.mode === "quick") {
      RaceRoom.public.add(this);
      this.autoDispose = false; // it's made before anybody is in it
      this.home = this.featured.find((f) => f.key === key)?.from ?? null;
    }

    this.onMessage("input", (client: Client, input: InputPacket) =>
      this.hands.get(client.sessionId)?.take(input, this.race.tick),
    );
    this.onMessage("ready", (client: Client, ready: boolean) => this.setReady(client.sessionId, ready === true));
    this.onMessage("name", (client: Client, name: string) => {
      const player = this.players.get(client.sessionId);
      if (!player || this.mode === "quick") return;
      player.name = cleanName(name);
      this.tellAll();
    });
    this.onMessage("getup", (client: Client, getup: Getup) => {
      const player = this.players.get(client.sessionId);
      if (!player) return;
      player.getup = this.dressed(getup, player.getup.dog);
      this.tellAll();
    });
    this.onMessage("next", (client: Client, key: string) => this.lineUpTown(client.sessionId, key));
    this.onMessage("rules", (client: Client, rules: Rules) => {
      if (client.sessionId !== this.host || this.mode === "quick" || this.racing) return;
      this.rules = cleanRules(rules);
      this.tellAll();
    });
    this.onMessage("yard", (client: Client, moved: { at: YardSpot; ball: YardBall | null }) => {
      if (this.racing || !numbers(moved?.at, 5, 100) || Math.hypot(moved.at[0], moved.at[1]) > YARD_SIZE + 1) return;
      this.yard.set(client.sessionId, moved.at);
      if (numbers(moved.ball, 4, 100)) this.ball = { at: moved.ball, by: client.sessionId };
      this.yardMoved = true;
    });
    this.onMessage("howl", (client: Client, howl: number) => {
      if (!Number.isInteger(howl) || !HOWLS[howl] || this.race.tick - (this.howled.get(client.sessionId) ?? -Infinity) < HOWL_GAP) return;
      this.howled.set(client.sessionId, this.race.tick);
      this.broadcast("howl", { id: client.sessionId, howl });
    });
    this.onMessage("wait", (client: Client) => this.holdOn(client.sessionId));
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
    const name = this.mode === "quick" ? publicName([...this.players.values()].map((p) => p.name)) : cleanName(request.name);
    this.players.set(id, { id, name, slot, ready: request.ready === true && this.mode !== "quick", here: true, bot: false, points: 0, won: 0, getup: this.dressed(request.getup, dogFrom(cleanAccount(request.account) || id)) });
    this.hands.set(id, new Hands());
    if (this.mode !== "quick" && this.players.size === 1) this.home = id; // the first town is whoever made the race's
    if (![...this.players.values()].some((p) => p.here && p.id !== id)) this.startTick = 0; // an old countdown, with nobody left to see it
    if (this.startTick) this.startTick = Math.max(this.startTick, this.race.tick + JUST_IN);
    this.tellAll();
  }

  /** What they've got on. Strangers don't see each other's drawings, for the same reason they don't get to type a name. */
  private dressed(raw: unknown, dog: number): Getup {
    const getup = tidyGetup(raw, dog);
    if (this.mode === "quick") delete getup.ownTop, delete getup.ownCar;
    return getup;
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
    this.yard.delete(client.sessionId);
    this.howled.delete(client.sessionId);
    this.alone = this.race.tick;
    this.tellAll();
  }

  override onDispose(): void {
    RaceRoom.public.delete(this);
    RaceRoom.open.delete(this.roomId);
    this.closed = true;
    for (const key of [this.town, ...this.queue.map((t) => t.key)]) if (key !== null) this.towns.letGo(key);
  }

  /** Puts a town in the queue. Everyone gets one at a time, so a second go swaps theirs. */
  private async lineUpTown(id: string, key: unknown): Promise<void> {
    if (typeof key !== "string" || this.mode === "quick") return;
    const course = (await this.towns.get(key))?.course;
    const player = this.players.get(id);
    if (!course || !player || this.closed) return;
    const town = { key, course, name: course.name, by: player.name, from: id };
    const theirs = this.queue.findIndex((t) => t.from === id);
    if (theirs < 0 && this.queue.length >= QUEUE) return;
    if (theirs < 0 && this.inCup && this.hadTheirs.has(id)) return; // one each, and it's been raced
    this.towns.hold(key);
    if (theirs < 0) this.queue.splice(this.queue.filter((t) => !botOf(t.from)).length, 0, town); // before the bots' towns
    else this.letGo(this.queue.splice(theirs, 1, town)[0]!.key);
    this.tellAll();
  }

  /** Off to the next town. Phones hear about it, load it and come back to their seats. False if we're there already. */
  private moveOn(): boolean {
    const { key, course, name, by, from } = this.queue.shift()!;
    this.run.push({ name, by, from });
    this.hadTheirs.add(from);
    this.home = from;
    if (this.town !== null) this.towns.letGo(this.town); // the queue was holding the new one, and now we are
    const same = this.town === key;
    this.town = key;
    if (same) return false;
    this.road = new Road(course);
    this.racedHere = false;
    this.race = this.empty(this.race.tick);
    this.startTick = this.race.tick + PARK; // one stuck phone doesn't hold everyone up
    this.waits = 0;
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
    const driving = this.racing && kart && kart.finishTick < 0 && kart.outTick < 0;
    if (!player || driving) return;
    player.ready = ready;
    if (ready) this.loading.delete(id);
    this.tellAll();
  }

  private get canWait(): boolean {
    return this.startTick > 0 && (this.mode !== "quick" || this.waits < QUICK_WAITS);
  }

  /** Someone wants longer in the park. They can't be ready as well, or it might start anyway. */
  private holdOn(id: string): void {
    const player = this.players.get(id);
    if (this.racing || !this.canWait || !player) return;
    const { tick } = this.race;
    this.startTick = Math.min(tick + MOST_WAIT, Math.max(this.startTick, tick) + MORE_TIME * STEP_HZ);
    this.waits++;
    player.ready = false;
    this.tellAll();
  }

  /** The clock in the park. With mates it waits for one to turn up, and after a race until one of them wants another. */
  private countDown(here: Player[]): void {
    const enough = here.length + (this.mode === "mates" ? 0 : this.rules.bots) >= 2;
    const wanted = this.race.phase === "waiting" || this.mode === "quick" || here.some((p) => p.ready);
    if (enough ? this.startTick || !wanted : !this.startTick) return;
    this.startTick = enough ? this.race.tick + PARK : 0;
    this.tellAll();
  }

  private get racing(): boolean {
    return this.race.phase === "countdown" || this.race.phase === "racing";
  }

  private tick(): void {
    this.startIfReady();
    const { race } = this;
    const was = race.phase;
    stepRace(this.road, race, (kart) => this.controlsFor(kart));
    if (race.phase === "racing" && this.isOver()) race.phase = "finished";
    if (race.phase === "finished" && was !== "finished") this.settle();
    if (!this.racing && this.yardMoved && race.tick % YARD_EVERY === 0) {
      this.broadcast("yard", { karts: Object.fromEntries(this.yard), ball: this.ball?.at ?? null, by: this.ball?.by ?? null } satisfies Yard);
      this.ball = null;
      this.yardMoved = false;
    }
    if (this.mode === "quick" && !this.players.size && race.tick > this.alone + EMPTY) return void this.disconnect();
    if (race.tick % SEND_EVERY) return;
    for (const client of this.clients) {
      client.send("state", { ...race, ackTick: this.hands.get(client.sessionId)?.newest ?? -1 });
    }
  }

  private controlsFor(kart: KartState): Controls {
    const bot = botOf(kart.id);
    if (bot) {
      kart.bot = true;
      return botDrives(this.road, this.race, kart, bot);
    }
    const hands = this.players.get(kart.id)?.here ? this.hands.get(kart.id)!.at(this.race.tick) : null;
    kart.bot = hands === null;
    return hands ?? dogDrives(this.road, kart);
  }

  private isOver(): boolean {
    const left = this.race.karts.filter((k) => k.finishTick < 0 && k.outTick < 0);
    const first = Math.min(...this.race.karts.filter((k) => k.finishTick >= 0).map((k) => k.finishTick));
    if (this.race.tick > first + STRAGGLERS) return true;
    if (left.some((k) => this.players.get(k.id)?.here)) {
      this.noneLeft = 0;
      return false;
    }
    this.noneLeft ||= this.race.tick;
    return !left.some((k) => botOf(k.id)) || this.race.tick > this.noneLeft + LAST_FEW;
  }

  /** The race is over: points if it's a cup, and what happens next. */
  private settle(): void {
    const everyone = [...this.players.values(), ...this.bots];
    if (this.mode === "cup") {
      for (const player of everyone) player.won = 0;
      placings(this.road, this.race).forEach(({ id }, i) => {
        const player = everyone.find((p) => p.id === id);
        if (player) player.points += player.won = POINTS[i]!;
      });
      this.cupOver = !this.queue.length;
      if (!this.cupOver) this.startTick = this.race.tick + PARK;
    }
    if (this.mode === "quick") {
      const at = this.featured.findIndex((f) => f.key === this.town);
      this.addFeatured(this.featured[(at + 1) % this.featured.length]!);
      this.startTick = this.race.tick + PARK;
    }
    this.tellAll();
  }

  private addFeatured({ key, name, dog, course, from }: Featured): void {
    if (key !== null) this.towns.hold(key);
    this.queue.push({ key, name, course, by: dog, from });
  }

  private letGo(key: string | null): void {
    if (key !== null) this.towns.letGo(key);
  }

  private get inCup(): boolean {
    return this.mode === "cup" && this.run.length > 0 && !this.cupOver;
  }

  private get host(): string {
    return ([...this.players.values()].find((p) => p.here) ?? [...this.players.values()][0])?.id ?? "";
  }

  /** The bots' towns that make a short cup up to size. */
  private spare(): Featured[] {
    const have = [...(this.startsHere ? [this.town] : []), ...this.queue.map((t) => t.key)];
    return this.featured.filter((f) => !have.includes(f.key)).slice(0, Math.max(0, ROUNDS - have.length));
  }

  /** Whether the next cup's first race is in the town we're in. */
  private get startsHere(): boolean {
    return !(this.racedHere && this.queue.length);
  }

  private openCup(): void {
    for (const player of [...this.players.values(), ...this.bots]) player.points = player.won = 0;
    this.bots = [];
    this.run.length = 0;
    this.hadTheirs.clear();
    this.cupOver = false;
    for (const town of this.spare()) this.addFeatured(town);
    if (!this.startsHere) return;
    this.racedHere = false;
    this.run.push(this.hereTown());
    if (this.home) this.hadTheirs.add(this.home);
  }

  private hereTown(): NextTown {
    const from = this.home ?? "";
    return { name: this.road.course.name, by: this.players.get(from)?.name ?? botOf(from)?.name ?? "", from };
  }

  private cup(): Cup | null {
    if (this.mode !== "cup") return null;
    const line = this.queue.map(({ name, by, from }) => ({ name, by, from }));
    if (this.run.length) return { round: this.run.length, towns: this.cupOver ? [...this.run] : [...this.run, ...line], home: this.home, over: this.cupOver };
    return { round: 0, towns: [this.hereTown(), ...line, ...this.spare().map(({ name, dog, from }) => ({ name, by: dog, from }))], home: this.home, over: false };
  }

  /** The bots for this race, each in a place nobody else wants. */
  private fill(people: number): void {
    const count = Math.min(this.rules.bots, this.road.course.grid.length - people);
    const taken = new Set([...this.players.values()].map((p) => p.slot));
    this.bots = BOTS.slice(0, count).map((bot) => {
      let slot = 7;
      while (taken.has(slot)) slot--;
      taken.add(slot);
      const id = botId(bot);
      const before = this.bots.find((b) => b.id === id);
      return { id, name: bot.name, slot, ready: true, here: true, bot: true, points: before?.points ?? 0, won: before?.won ?? 0, getup: dressUp(bot.name) };
    });
  }

  private startIfReady(): void {
    if (this.racing) return;
    const here = [...this.players.values()].filter((p) => p.here);
    if (!here.length) return;
    this.countDown(here);
    if (here.length + this.rules.bots < 2) return;
    const due = this.startTick > 0 && this.race.tick >= this.startTick;
    if (!due && !here.every((p) => p.ready)) return;
    if (this.mode === "cup" && !this.inCup) this.openCup();
    if (this.racedHere && this.queue.length && this.moveOn()) return;
    if (this.loading.size && this.race.tick < this.loadingUntil) return;
    this.loading.clear();
    this.racedHere = true;
    this.startTick = this.noneLeft = this.waits = 0;
    this.fill(here.length);
    // A different front row every race. In a cup it's whoever lives here, then the last first.
    const all = [...here, ...this.bots];
    const turned = all.map((_, i) => all[(i + this.races) % all.length]!);
    if (this.mode === "cup") turned.sort((a, b) => Number(b.id === this.home) - Number(a.id === this.home) || a.points - b.points);
    this.races++;
    if (this.mode === "quick") this.rules = { ...this.rules, knockout: this.races % 3 === 0 };
    this.race = lineUp(this.road, turned.map((p) => p.id), this.race.tick, this.rules, randomInt(2 ** 31));
    for (const player of here) {
      player.ready = false;
      this.hands.set(player.id, new Hands());
    }
    this.tellAll();
  }

  private tellAll(): void {
    const info: RoomInfo = {
      code: this.roomId,
      players: [...this.players.values(), ...this.bots],
      road: { fingerprint: this.road.course.fingerprint, town: this.town },
      next: this.queue.map(({ name, by, from }) => ({ name, by, from })),
      mode: this.mode,
      rules: this.rules,
      host: this.host,
      cup: this.cup(),
      startTick: this.startTick,
      canWait: this.canWait,
    };
    this.broadcast("room", info);
  }
}
