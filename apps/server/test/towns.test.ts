// A town built on one phone, raced by two. Real server, real uploads.

import { mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { Client } from "@colyseus/sdk";
import type { Server } from "@colyseus/core";
import { PROTOCOL_VERSION, RACES, ROOM, TOWNS, courseFingerprint, type RaceNotice, type RaceState, type RoomInfo, type TownKey } from "@beagle/protocol";
import { geo, planTown, survey, type Facts, type Grid, type TownFile } from "@beagle/town";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createServer, loadCourse } from "../src/server";
import { Towns, checkTown } from "../src/towns";

const PORT = 25672;
const SITE = `http://127.0.0.1:${PORT}`;
const usual = loadCourse("chip-van-bend");
let server: Server;
let town: TownFile;

beforeAll(async () => {
  const raw = JSON.parse(
    gunzipSync(readFileSync(new URL("../../../packages/town/test/facts/temora.json.gz", import.meta.url))).toString(),
  ) as Omit<Facts, "height"> & { height: Grid };
  const height = (x: number, y: number) => geo.readGrid(raw.height, geo.clamp(x, -1100, 1100), geo.clamp(y, -1100, 1100))!;
  const known = survey({ ...raw, height }, "temora");
  town = planTown(known, known.laps[0]!);
  server = createServer(usual, "/nowhere");
  await server.listen(PORT, "127.0.0.1");
}, 60000);
afterAll(() => server.gracefullyShutdown(false));

const zip = (file: unknown) => new Uint8Array(gzipSync(JSON.stringify(file)));
const send = (body: Uint8Array<ArrayBuffer>) => fetch(`${SITE}/${TOWNS}`, { method: "POST", headers: { "Content-Type": "application/gzip" }, body });
const share = async (file: unknown) => ((await (await send(zip(file))).json()) as TownKey).key;
const ask = (fingerprint: string, extra = {}) => ({ version: PROTOCOL_VERSION, fingerprint, name: "Otto", ready: true, ...extra });
/** The same town with something changed, its fingerprint put right afterwards. */
function bent(change: (file: TownFile) => void): TownFile {
  const copy = structuredClone(town);
  change(copy);
  copy.course.fingerprint = courseFingerprint(copy.course);
  return copy;
}

test("two phones race on a town one of them built", async () => {
  const key = await share(town);
  expect(await share(town)).toBe(key);
  const host = await new Client(SITE).create(ROOM, ask(town.course.fingerprint, { town: key }));
  let state: RaceState | null = null;
  host.onMessage("room", () => undefined);
  host.onMessage("state", (s: RaceState) => (state = s));

  // The mate only has the code.
  const notice = (await (await fetch(`${SITE}/${RACES}/${host.roomId}`)).json()) as RaceNotice;
  expect(notice).toEqual({ fingerprint: town.course.fingerprint, town: key });
  const file = (await (await fetch(`${SITE}/${TOWNS}/${notice.town}`)).json()) as TownFile;
  expect(file).toEqual(JSON.parse(JSON.stringify(town)));
  expect(courseFingerprint(file.course)).toBe(notice.fingerprint);
  await expect(new Client(SITE).joinById(host.roomId, ask(usual.fingerprint))).rejects.toThrow(/different version/);
  const mate = await new Client(SITE).joinById(host.roomId, ask(file.course.fingerprint));
  mate.onMessage("room", () => undefined);
  mate.onMessage("state", () => undefined);

  const end = Date.now() + 5000;
  while (state!?.phase !== "countdown" && Date.now() < end) await new Promise((done) => setTimeout(done, 20));
  expect(state!.phase).toBe("countdown");
  const [x, y] = town.course.grid[0]!;
  expect(state!.karts.some((k) => Math.hypot(k.x - x, k.y - y) < 0.1)).toBe(true);
  await mate.leave();
  await host.leave();
});

test("a race on the usual road says so, and a code or a town that isn't there is a 404", async () => {
  const host = await new Client(SITE).create(ROOM, ask(usual.fingerprint));
  expect(await (await fetch(`${SITE}/${RACES}/${host.roomId}`)).json()).toEqual({ fingerprint: usual.fingerprint, town: null });
  await host.leave();
  expect((await fetch(`${SITE}/${RACES}/ZZZZ`)).status).toBe(404);
  expect((await fetch(`${SITE}/${TOWNS}/nope`)).status).toBe(404);
  await expect(new Client(SITE).create(ROOM, ask(town.course.fingerprint, { town: "nope" }))).rejects.toThrow(/lost that town/);
});

test("anything that isn't a sound town is turned away", async () => {
  expect((await send(new Uint8Array([1, 2, 3]))).status).toBe(400);
  expect((await send(zip({ hello: 1 }))).status).toBe(400);
  expect((await send(zip("x".repeat(3_000_000)))).status).toBe(400); // small zipped, huge not
  expect((await send(new Uint8Array(600_000))).status).toBe(413);

  expect(checkTown(town)).toEqual(town.course);
  const bad: Record<string, TownFile> = {
    "its fingerprint": { ...town, course: { ...town.course, laps: 2 } },
    "a gap in its road": bent((f) => f.course.centreline.splice(10, 5)),
    "its road": bent((f) => (f.course.centreline[3]![0] = "<img src=x>" as unknown as number)),
    "its gates": bent((f) => f.course.gates.reverse()),
    "its grid": bent((f) => f.course.grid.pop()),
    "its laps": bent((f) => (f.course.laps = 1e9)),
    "its roundabouts": bent((f) => (f.course.rounds![0]![0] += 300)),
    "its other ways round": bent((f) => (f.course.forks = [{ kind: "drain", from: 100, to: 300, path: Array.from({ length: 30 }, (_, i) => [i * (i > 9 ? 9 : 2), 0, 6]) }])),
    "its landmarks": bent((f) => (f.landmarks = [["<img>" as "q1", 0, 0, 0, 0]])),
    "its garden fences": bent((f) => (f.fences = [["<img>" as "brick", 0, [[0, 0], [4, 0]]]])),
    "its buildings": { ...town, buildings: null as unknown as [] },
  };
  for (const [what, file] of Object.entries(bad)) expect(() => checkTown(file), what).toThrow(what);
  expect(checkTown({ ...town, landmarks: [["q1", 120, -340, 4, 2.25]] })).toEqual(town.course);
  const extra = bent((f) => Object.assign(f.course, { junk: "x".repeat(1000) }));
  expect(checkTown(extra)).not.toHaveProperty("junk");
});

test("a sprint is one lap with room to stop at the end", () => {
  const sprint = (gates: number[], laps = 1) =>
    bent((f) => {
      delete f.course.rounds;
      Object.assign(f.course, { closed: false, laps, gates });
      f.course.centreline.splice(-20); // so the ends are nowhere near each other
      f.bumps = [];
      f.lanes = [];
    });
  expect(checkTown(sprint([44, 300, 600])).closed).toBe(false);
  expect(() => checkTown(sprint([44, 300, 600], 3))).toThrow("its laps");
  const long = town.course.centreline.length * 2 - 60;
  expect(() => checkTown(sprint([44, 300, long]))).toThrow("its room to stop");
});

test("old towns are cleared out, but never one being raced on", async () => {
  const towns = new Towns();
  let now = 0;
  const real = Date.now;
  Date.now = () => (now += 60_000);
  try {
    const small = { ...town, cover: [], ground: [], buildings: [] };
    const keys: string[] = [];
    for (let i = 0; i < 63; i++) {
      keys.push(await towns.take(Buffer.from(zip({ ...small, marks: i }))));
      if (i === 0) towns.hold(keys[0]!);
    }
    expect(await towns.get(keys[0]!)).not.toBeNull();
    expect(await towns.get(keys[1]!)).toBeNull();
    expect(await towns.get(keys[62]!)).not.toBeNull();
    towns.letGo(keys[0]!);
  } finally {
    Date.now = real;
  }
});

test("a saved town is still there after a restart, until newer ones need the room", async () => {
  const folder = mkdtempSync(join(tmpdir(), "towns-"));
  try {
    const small = { ...town, cover: [], ground: [], buildings: [] };
    const first = new Towns(folder, 3);
    const keys: string[] = [];
    for (let i = 0; i < 3; i++) {
      keys.push(await first.take(Buffer.from(zip({ ...small, marks: i }))));
      utimesSync(join(folder, `${keys[i]}.json.gz`), 1000 + i, 1000 + i);
    }
    const second = new Towns(folder, 3);
    expect((await second.get(keys[0]!))?.course).toEqual(town.course); // and now it's the newest
    keys.push(await second.take(Buffer.from(zip({ ...small, marks: 3 }))));
    const third = new Towns(folder, 3);
    expect(await Promise.all(keys.map(async (key) => (await third.get(key)) !== null))).toEqual([true, false, true, true]);

    writeFileSync(join(folder, `${keys[2]}.json.gz`), zip({ ...small, marks: 9 })); // not the town it says it is
    const fourth = new Towns(folder, 3);
    expect(await fourth.get(keys[2]!)).toBeNull();
    expect(await fourth.get(`../${keys[0]}`)).toBeNull();
  } finally {
    rmSync(folder, { recursive: true });
  }
});

test("a town lined up during a race is where everyone goes next, in the same seats", async () => {
  const other = bent((f) => (f.course.name = "Bendigo"));
  const [first, second] = [await share(town), await share(other)];
  const phones = await Promise.all([0, 1].map(() => ({ state: null as RaceState | null, info: null as RoomInfo | null, room: null as Awaited<ReturnType<Client["create"]>> | null })));
  const [a, b] = [phones[0]!, phones[1]!];
  const listen = (phone: typeof a, room: NonNullable<typeof a.room>) => {
    phone.room = room;
    room.onMessage("room", (info: RoomInfo) => (phone.info = info));
    room.onMessage("state", (s: RaceState) => (phone.state = s));
  };
  const until = async (what: () => unknown, ms = 5000) => {
    for (const end = Date.now() + ms; !what(); ) {
      if (Date.now() > end) throw new Error(`gave up waiting for ${what}`);
      await new Promise((done) => setTimeout(done, 20));
    }
  };
  listen(a, await new Client(SITE).create(ROOM, ask(usual.fingerprint)));
  listen(b, await new Client(SITE).joinById(a.room!.roomId, ask(usual.fingerprint, { name: "Biscuit" })));
  await until(() => a.state?.phase === "racing", 8000);

  a.room!.send("next", "nonsense");
  a.room!.send("next", second);
  await until(() => a.info?.next.length === 1);
  a.room!.send("next", first); // changed our mind, so it takes the old one's place
  await until(() => a.info?.next[0]?.name === town.course.name);
  b.room!.send("next", second);
  await until(() => a.info?.next.length === 2);
  expect(a.info!.next).toMatchObject([{ name: town.course.name, by: "Otto" }, { name: "Bendigo", by: "Biscuit" }]);
  expect(a.info!.road).toEqual({ fingerprint: usual.fingerprint, town: null }); // not until this one's over

  await until(() => a.state!.phase === "finished", 40000); // the dogs do the driving
  const slots = a.info!.players.map((p) => [p.id, p.slot]);
  a.room!.send("ready", true);
  b.room!.send("ready", true);
  await until(() => a.info!.road.town === first && b.info!.road.town === first);
  expect(await (await fetch(`${SITE}/${RACES}/${a.room!.roomId}`)).json()).toEqual({ fingerprint: town.course.fingerprint, town: first });
  expect(a.info!.next).toMatchObject([{ name: "Bendigo", by: "Biscuit" }]);

  // One phone is quick to load the town and the other isn't.
  a.room!.send("ready", true);
  await new Promise((done) => setTimeout(done, 500));
  expect(a.state!.phase).toBe("waiting");
  b.room!.send("ready", true);
  await until(() => a.state!.phase === "countdown");
  const [x, y] = town.course.grid[0]!;
  expect(a.state!.karts.some((k) => Math.hypot(k.x - x, k.y - y) < 0.1)).toBe(true);
  expect(a.info!.players.map((p) => [p.id, p.slot])).toEqual(slots);
  await a.room!.leave();
  await b.room!.leave();
}, 70000);
