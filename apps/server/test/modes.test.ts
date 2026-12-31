// Cups, quick races, bots, the dog park and howls, on a real server.

import { Client, type Room } from "@colyseus/sdk";
import type { Server } from "@colyseus/core";
import { CANVAS, PLAIN, PROTOCOL_VERSION, breedOf, dogFrom, RULES, ROOM, type FeaturedTown, type JoinRequest, type QuickRace, type RaceState, type RoomInfo, type Yard } from "@beagle/protocol";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createServer, loadCourse } from "../src/server";

const PORT = 25673;
const at = `http://127.0.0.1:${PORT}`;
const course = loadCourse("chip-van-bend");
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
let server: Server;

beforeAll(async () => {
  server = createServer(course, "/nowhere");
  await server.listen(PORT, "127.0.0.1");
});
afterAll(() => server.gracefullyShutdown(false));

async function until(what: () => unknown, ms = 5000): Promise<void> {
  const end = Date.now() + ms;
  while (!what()) {
    if (Date.now() > end) throw new Error(`gave up waiting for ${what}`);
    await wait(5);
  }
}

class Phone {
  info!: RoomInfo;
  state!: RaceState;
  yard: Yard | null = null;
  howls: Array<{ id: string; howl: number }> = [];

  constructor(readonly room: Room) {
    room.onMessage("room", (info: RoomInfo) => (this.info = info));
    room.onMessage("state", (state: RaceState) => (this.state = state));
    room.onMessage("yard", (yard: Yard) => (this.yard = yard));
    room.onMessage("howl", (howl: { id: string; howl: number }) => this.howls.push(howl));
  }
  get id() {
    return this.room.sessionId;
  }
}

const ask = (more: Partial<JoinRequest> = {}): JoinRequest => ({ version: PROTOCOL_VERSION, fingerprint: course.fingerprint, account: "biscuit", getup: PLAIN, name: "Biscuit", ready: false, ...more });
const make = async (more: Partial<JoinRequest>) => new Phone(await new Client(at).create(ROOM, ask(more)));
const join = async (code: string, more: Partial<JoinRequest> = {}) => new Phone(await new Client(at).joinById(code, ask(more)));

test("there are five towns always ready, each with its own dog", async () => {
  const towns = (await (await fetch(`${at}/featured`)).json()) as FeaturedTown[];
  expect(towns.map((t) => t.dog)).toEqual(["Otto", "Zali", "Pip", "Banjo", "Dot"]);
  expect(towns.map((t) => t.name).slice(1)).toEqual(["Katoomba", "Byron Bay", "Hobart", "Surfers Paradise"]);
  for (const { key } of towns.slice(1)) expect((await fetch(`${at}/towns/${key}`)).ok).toBe(true);
});

test("a cup starts at home with bots, hands out points, and lines up four towns", async () => {
  const me = await make({ mode: "cup", rules: { ...RULES, bots: 3 } });
  await until(() => me.info);
  expect(me.info.cup).toMatchObject({ round: 0, over: false, home: me.id });
  expect(me.info.cup!.towns).toHaveLength(4);
  me.room.send("ready", true);
  await until(() => me.state?.phase === "countdown");
  await until(() => me.info.players.length === 4);
  expect(me.info.players.filter((p) => p.bot).map((p) => p.name)).toEqual(["Otto", "Zali", "Pip"]);
  expect(new Set(me.info.players.map((p) => p.slot)).size).toBe(4);
  expect(me.state.karts[0]!.id).toBe(me.id); // home town, front row
  // Nobody is driving, so the dog takes us round.
  await until(() => me.state.phase === "finished", 60000);
  await until(() => me.info.players.some((p) => p.points));
  expect(me.info.players.map((p) => p.won).sort((a, b) => b - a)).toEqual([10, 8, 6, 5]);
  expect(me.info.startTick).toBeGreaterThan(me.state.tick);
  const next = me.info.cup!.towns[1]!.name;
  me.room.send("ready", true);
  await until(() => me.info.cup!.round === 2);
  expect(me.info.road.town).not.toBe(null);
  expect(next).toBe("Katoomba");
  await me.room.leave();
}, 90000);

test("quick race: strangers land in one room, get made-up names, and can't pick the rules", async () => {
  const find = async () => (await (await fetch(`${at}/quick`)).json()) as QuickRace;
  const [one, two] = await Promise.all([find(), find()]);
  expect(two.code).toBe(one.code);
  const more = { fingerprint: one.fingerprint, name: "Something Rude" };
  const a = await join(one.code, more);
  const b = await join(one.code, more);
  await until(() => a.info?.players.length === 2);
  const names = a.info.players.map((p) => p.name);
  expect(new Set(names).size).toBe(2);
  expect(names).not.toContain("Something Rude");
  expect(a.info.mode).toBe("quick");
  await until(() => a.info.startTick > 0);
  a.room.send("rules", { items: false, knockout: true, bots: 0 });
  await wait(100);
  expect(a.info.rules).toEqual({ items: true, knockout: false, bots: 5 });
  a.room.send("ready", true);
  b.room.send("ready", true);
  await until(() => a.state?.phase === "countdown");
  expect(a.state.karts).toHaveLength(7);
  await a.room.leave();
  await b.room.leave();
});

test("only whoever made the room picks the rules", async () => {
  const host = await make({});
  await until(() => host.info);
  const mate = await join(host.info.code);
  await until(() => mate.info);
  mate.room.send("rules", { items: true, knockout: true, bots: 5 });
  await wait(100);
  expect(host.info.rules).toEqual(RULES);
  host.room.send("rules", { items: true, knockout: "yes", bots: 99 });
  await until(() => mate.info.rules.items);
  expect(mate.info.rules).toEqual({ items: true, knockout: false, bots: 5 });
  await host.room.leave();
  await mate.room.leave();
});

test("the dog park passes on where everyone is, the ball, and howls", async () => {
  const a = await make({});
  await until(() => a.info);
  const b = await join(a.info.code);
  await until(() => b.info);
  a.room.send("yard", { at: [3, 4, 1, 5, 0], ball: [1, 2, 3, 4] });
  await until(() => b.yard?.ball);
  expect(b.yard).toMatchObject({ karts: { [a.id]: [3, 4, 1, 5, 0] }, ball: [1, 2, 3, 4], by: a.id });
  for (const bad of [{ at: [500, 0, 0, 0, 0], ball: null }, { at: [1, "2", 0, 0, 0], ball: null }, null]) a.room.send("yard", bad);
  await wait(200);
  expect(b.yard!.karts[a.id]).toEqual([3, 4, 1, 5, 0]);
  a.room.send("howl", 3);
  a.room.send("howl", 2); // too soon after
  a.room.send("howl", 9);
  await wait(200);
  expect(b.howls).toEqual([{ id: a.id, howl: 3 }]);
  await a.room.leave();
  await b.room.leave();
});

const left = (phone: Phone) => (phone.info.startTick - phone.state.tick) / 60;

test("the park counts down 30 s once there's someone to race, and anyone can add more", async () => {
  const host = await make({ rules: { ...RULES, bots: 2 } });
  await until(() => host.info && host.state);
  await wait(200);
  expect(host.info).toMatchObject({ startTick: 0, canWait: false }); // bots don't count
  const mate = await join(host.info.code);
  await until(() => host.info.startTick && mate.info?.startTick && mate.state);
  expect(left(host)).toBeGreaterThan(28);
  expect(left(host)).toBeLessThanOrEqual(30);
  mate.room.send("ready", true);
  await until(() => host.info.players[1]!.ready);
  mate.room.send("wait", true);
  await until(() => left(host) > 31);
  expect(left(host)).toBeGreaterThan(57);
  expect(host.info.players[1]!.ready).toBe(false); // so it can't start without the wait
  for (let i = 0; i < 20; i++) host.room.send("wait", true);
  await wait(300);
  expect(left(host)).toBeLessThanOrEqual(300);
  await mate.room.leave();
  await until(() => !host.info.startTick);
  await host.room.leave();
});

test("the countdown starts the race with nobody ready", async () => {
  const me = await make({});
  await until(() => me.info);
  const mate = await join(me.info.code);
  await until(() => me.state?.phase === "countdown", 35000);
  expect(me.info.canWait).toBe(false);
  await mate.room.leave();
  await me.room.leave();
}, 40000);

test("somebody alone with the bots can still start when they like", async () => {
  const me = await make({ rules: { ...RULES, bots: 1 } });
  await until(() => me.info);
  me.room.send("ready", true);
  await until(() => me.state?.phase === "countdown");
  await me.room.leave();
});

test("strangers in a quick race can only hold it up twice", async () => {
  const found = (await (await fetch(`${at}/quick`)).json()) as QuickRace;
  const me = await join(found.code, { fingerprint: found.fingerprint });
  await until(() => me.info?.startTick && me.state);
  for (let i = 0; i < 5; i++) me.room.send("wait", true);
  await until(() => !me.info.canWait);
  await wait(100);
  expect(left(me)).toBeGreaterThan(80);
  expect(left(me)).toBeLessThanOrEqual(90);
  await me.room.leave();
});

test("everybody sees what you turned up in, but strangers don't see your drawings", async () => {
  const ownTop = "4".repeat(CANVAS.top[0] * CANVAS.top[1]);
  const getup = { ...PLAIN, dog: 1, hat: "crown", top: "own", ownTop } as const;
  const mates = await make({ getup });
  await until(() => mates.info);
  expect(mates.info.players[0]!.getup).toEqual({ ...getup, dog: dogFrom("biscuit") });
  mates.room.send("getup", { ...getup, hat: "snag", car: "tinny" });
  await until(() => mates.info.players[0]!.getup.hat === "snag");
  expect(mates.info.players[0]!.getup).toMatchObject({ car: "tinny", dog: dogFrom("biscuit") });
  const { players } = mates.info;
  for (const bot of players.filter((p) => p.name === "Zali")) expect(breedOf(bot.getup.dog)).toBe("kelpie");
  await mates.room.leave();

  const race = (await (await fetch(`${at}/quick`)).json()) as QuickRace;
  const stranger = await join(race.code, { getup, fingerprint: race.fingerprint });
  await until(() => stranger.info);
  const me = stranger.info.players.find((p) => p.id === stranger.id)!;
  expect(me.getup).toMatchObject({ hat: "crown", top: "own" });
  expect(me.getup.ownTop).toBeUndefined();
  await stranger.room.leave();
});
