import { Road, dogDrives, lineUp, stepRace, type Controls } from "@beagle/kart";
import type { InputPacket, RaceState } from "@beagle/protocol";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { LiveRace } from "../src/race/live";

const road = new Road(JSON.parse(readFileSync(new URL("../../../tools/course-builder/courses/nelson-bay.json", import.meta.url), "utf8")));
const SECOND = 60;

/**
 * One phone racing against the room for a minute, `delay` ticks away each way, drawing one tick in
 * `frame`. `gaps` loses the signal for half a second every five. Returns the size of each jolt to
 * our own kart, in metres.
 */
function drive(delay: number, wobble: number, frame = 1, gaps = false) {
  const race = lineUp(road, ["me", "bot:0", "bot:1", "bot:2"], 0);
  const up: { at: number; input: InputPacket }[] = [];
  const down: { at: number; state: RaceState }[] = [];
  const due = new Map<number, Controls>();
  let [now, newest, seed, owed] = [0, -1, 7, 0];
  let held: Controls = { steer: 0, brake: false, drift: false, item: false };
  // Late now and then, but never out of order.
  const late = (last: number | undefined) => Math.max(last ?? 0, now + delay + (gaps ? Math.max(0, 30 - (now % 300)) : 0) + ((seed = (seed * 16807) % 2147483647) % (wobble + 1)));
  let [upLast, downLast] = [0, 0];
  const live = new LiveRace(road, "me", structuredClone(race), (input) => void up.push({ at: (upLast = late(upLast)), input }));
  const jolts: number[] = [];
  for (now = 1; now < 60 * SECOND; now++) {
    while (up[0] && up[0].at <= now) {
      const { input } = up.shift()!;
      newest = Math.max(newest, input.tick);
      if (input.tick > race.tick) due.set(input.tick, input);
      else held = input;
    }
    held = due.get(race.tick + 1) ?? held;
    stepRace(road, race, (kart) => (kart.id === "me" ? held : null));
    if (race.tick % 3 === 0) down.push({ at: (downLast = late(downLast)), state: structuredClone({ ...race, ackTick: newest }) });
    while (down[0] && down[0].at <= now) live.hear(down.shift()!.state);
    owed += live.pace;
    if (now % frame) continue;
    for (; owed >= 1; owed--) {
      const me = live.state.karts.find((k) => k.id === "me")!;
      const swerve = Math.sin(now / 25) * 0.5;
      live.stats.fix = 0;
      const before = live.state.tick;
      const { steer, ...rest } = dogDrives(road, me);
      const after = live.step({ ...rest, steer: Math.max(-1, Math.min(1, steer + swerve)) });
      // A step that also skips ahead has moved further because of it, so that isn't a jolt.
      if (now > 10 * SECOND && after.tick === before + 1) jolts.push(live.stats.fix);
    }
  }
  expect(jolts.length).toBeGreaterThan(40 * SECOND);
  return jolts;
}

test.each([
  ["next door", 1, 1, 1],
  ["from Australia to Germany", 9, 2, 1],
  ["on a poor signal", 9, 8, 1],
  ["on a slow phone", 9, 4, 6],
])("our kart never jolts %s", (_, delay, wobble, frame) => {
  expect(Math.max(...drive(delay, wobble, frame))).toBeLessThan(0.05);
});

test("losing the signal for half a second is eased over, not jumped", () => {
  const jolts = drive(9, 8, 1, true);
  expect(Math.max(...jolts)).toBeGreaterThan(0.05); // or this isn't testing anything
  expect(Math.max(...jolts)).toBeLessThan(6);
});
