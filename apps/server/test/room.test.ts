// Real server, real sockets, and the same prediction the phone runs.

import { Client, type Room } from "@colyseus/sdk";
import type { Server } from "@colyseus/core";
import { Road, STEP_HZ, dogDrives } from "@beagle/kart";
import { PROTOCOL_VERSION, ROOM, type RaceState, type RoomInfo } from "@beagle/protocol";
import { afterAll, beforeAll, expect, test } from "vitest";
import { LiveRace } from "../../client/src/race/live";
import { createServer, loadCourse } from "../src/server";

const PORT = 25671;
const course = loadCourse("chip-van-bend"); // one short run, so a whole race fits in a test
const road = new Road(course);
const ask = (name: string, ready = true) => ({ version: PROTOCOL_VERSION, fingerprint: course.fingerprint, name, ready });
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

/** A phone with the dog driving it, `delay` milliseconds from the server and back. */
class Phone {
  info!: RoomInfo;
  state: RaceState | null = null;
  race: LiveRace | null = null;
  fixes: number[] = [];
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    readonly room: Room,
    private readonly delay = 0,
  ) {
    room.reconnection.minUptime = 0;
    room.onMessage("room", (info: RoomInfo) => (this.info = info));
    room.onMessage("state", (state: RaceState) =>
      setTimeout(() => {
        this.state = state;
        if (this.race && this.race.state.greenTick === state.greenTick) this.race.hear(state);
      }, delay / 2),
    );
  }

  static async make(name: string, delay = 0, ready = true) {
    return new Phone(await new Client(`http://127.0.0.1:${PORT}`).create(ROOM, ask(name, ready)), delay);
  }
  static async join(code: string, name: string, delay = 0) {
    return new Phone(await new Client(`http://127.0.0.1:${PORT}`).joinById(code, ask(name)), delay);
  }

  drive(): void {
    this.race = new LiveRace(road, this.room.sessionId, this.state!, (input) =>
      setTimeout(() => this.room.send("input", input), this.delay / 2),
    );
    let last = performance.now();
    let owed = 0;
    this.timer = setInterval(() => {
      const now = performance.now();
      owed += ((now - last) / 1000) * STEP_HZ * this.race!.pace;
      last = now;
      for (; owed >= 1; owed--) {
        const me = this.race!.state.karts.find((k) => k.id === this.room.sessionId)!;
        this.race!.step(dogDrives(road, me));
      }
      this.fixes.push(this.race!.stats.fix);
    }, 8);
  }

  park(): void {
    clearInterval(this.timer);
  }
}

test("a wrong code, version or road is turned away", async () => {
  const phone = await Phone.make("Otto");
  const client = new Client(`http://127.0.0.1:${PORT}`);
  await expect(client.joinById("ZZZZ", ask("x"))).rejects.toThrow();
  await expect(client.joinById(phone.room.roomId, { ...ask("x"), version: 1 })).rejects.toThrow(/different version/);
  await expect(client.joinById(phone.room.roomId, { ...ask("x"), fingerprint: "no" })).rejects.toThrow(/different version/);
  await phone.room.leave();
});

test("nobody races until everyone here is ready, and names are cleaned", async () => {
  const host = await Phone.make("  <b>Otto the Magnificent</b> ", 0, false);
  await until(() => host.info);
  expect(host.room.roomId).toMatch(/^[A-HJ-NP-Z]{4}$/);
  expect(host.info.players[0]!.name).toBe("bOtto the Ma");
  const mate = await Phone.join(host.room.roomId, "");
  await until(() => host.info.players.length === 2);
  await wait(200);
  expect(host.state!.phase).toBe("waiting");
  host.room.send("ready", true);
  await until(() => host.state!.phase === "countdown");
  expect(host.state!.karts.map((k) => k.id).sort()).toEqual([host.room.sessionId, mate.room.sessionId].sort());
  await host.room.leave();
  await mate.room.leave();
});

test("two phones 150 ms away race, agree on the result, and go again within three seconds", async () => {
  const a = await Phone.make("Otto", 150);
  const b = await Phone.join(a.room.roomId, "Biscuit", 150);
  await until(() => a.state?.phase === "countdown" && b.state?.phase === "countdown");
  a.drive();
  b.drive();
  await until(() => a.state!.phase === "finished" && b.state!.phase === "finished", 30000);
  for (const phone of [a, b]) {
    expect(phone.state!.karts.every((k) => k.finishTick > 0 && !k.bot)).toBe(true);
    // What the phone told its driver matches what the server decided.
    const mine = (s: RaceState) => s.karts.find((k) => k.id === phone.room.sessionId)!.finishTick;
    expect(Math.abs(mine(phone.race!.state) - mine(phone.state!))).toBeLessThan(2);
    const fixes = phone.fixes.sort((p, q) => p - q);
    console.log("own kart corrections, m: usual", fixes[Math.floor(fixes.length / 2)]!.toFixed(3), "worst", fixes.at(-1)!.toFixed(3), phone.race!.stats);
    // It was 0.19 m at 20 m/s. At 27, and turning harder, the same wait on the line comes to 0.37.
    expect(fixes[Math.floor(fixes.length * 0.9)]).toBeLessThan(0.45);
    phone.park();
  }
  const green = a.state!.greenTick;
  const asked = Date.now();
  a.room.send("ready", true);
  b.room.send("ready", true);
  await until(() => a.state!.phase === "countdown" && a.state!.greenTick > green);
  expect(Date.now() - asked).toBeLessThan(3000);
  expect(a.state!.karts.every((k) => k.speed === 0)).toBe(true);
  await a.room.leave();
  await b.room.leave();
}, 45000);

test("when a phone drops out its dog drives on, and it gets the wheel back", async () => {
  const a = await Phone.make("Otto");
  const b = await Phone.join(a.room.roomId, "Biscuit");
  await until(() => a.state?.phase === "countdown" && b.state?.phase === "countdown");
  a.drive();
  b.drive();
  const kartB = () => a.state!.karts.find((k) => k.id === b.room.sessionId)!;
  await until(() => kartB().speed > 10, 8000);
  b.room.connection.close(4010);
  await until(() => kartB().bot, 2000);
  expect(a.info.players).toHaveLength(2);
  const from = kartB().s;
  await until(() => !kartB().bot, 5000);
  expect(kartB().s).toBeGreaterThan(from);
  a.park();
  b.park();
  await a.room.leave();
  await b.room.leave();
}, 30000);
