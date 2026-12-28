import { courseFingerprint } from "@beagle/protocol";
import { expect, test } from "vitest";
import {
  FEEL, NO_INPUT, Road, STEP_HZ, dogDrives, followRoad, lineUp, placings, progress, spawn, step, stepRace, type SimKart,
} from "../src/index";
import { nelsonBay as course } from "./courses";

const road = new Road(course);
const line = course.gates[0]!;

test("the course builder and the game agree on the fingerprint", () => {
  expect(courseFingerprint(course)).toBe(course.fingerprint);
});

test("the road joins up with itself", () => {
  const [before, after] = [road.at(road.length - 0.01), road.at(0.01)];
  expect(Math.hypot(before.x - after.x, before.y - after.y)).toBeLessThan(0.05);
  expect(road.at(-5)).toEqual(road.at(road.length - 5));
  expect(road.between(road.length - 3, 4)).toBeCloseTo(7);
  expect(road.between(4, road.length - 3)).toBeCloseTo(-7);
});

test("locate finds its way across the join", () => {
  for (const s of [road.length - 1, 0.5, 3]) {
    const p = road.beside(s, 2);
    for (const near of [undefined, road.length - 6, 6]) {
      const spot = road.locate(p.x, p.y, near);
      expect(road.between(spot.s, s)).toBeCloseTo(0, 1);
      expect(spot.lateral).toBeCloseTo(2, 1);
    }
  }
});

test("it follows the plan's rules for a pack of karts", () => {
  const first = 60; // metres of clear road before anything happens
  let wide = 0;
  let longest = 0;
  for (let s = 0; s < road.length; s += 2) {
    wide = road.at(s).width >= 12 ? wide + 2 : 0;
    longest = Math.max(longest, wide);
    const bend = Math.abs(Math.sin((road.at(s + 2).heading - road.at(s - 2).heading) / 1)) / 4;
    expect(bend).toBeLessThan(1 / 14);
  }
  expect(longest).toBeGreaterThan(60);
  for (const { spots, start, end, width } of road.scents) {
    expect(start).toBeGreaterThan(line + first);
    expect(end).toBeGreaterThan(start);
    for (const { s, lateral } of spots) expect(Math.abs(lateral) + width / 2).toBeLessThan(road.at(s).width / 2 + 0.05);
  }
  for (const [x, y] of course.grid) expect(road.between(road.locate(x, y).s, line)).toBeGreaterThan(0);
});

test("eight dogs race three laps and are placed in the order they finish", () => {
  const race = lineUp(road, ["a", "b", "c", "d", "e", "f", "g", "h"]);
  const boosts = new Map(race.karts.map((k) => [k.id, 0]));
  let furthest = new Map(race.karts.map((k) => [k.id, progress(road, k)]));
  for (let i = 0; i < 300 * STEP_HZ && race.phase !== "finished"; i++) {
    const was = race.karts;
    stepRace(road, race, (kart) => dogDrives(road, kart));
    for (const [n, k] of race.karts.entries()) {
      if (k.boostLeft > was[n]!.boostLeft + 1) boosts.set(k.id, boosts.get(k.id)! + 1);
      expect(Math.abs(progress(road, k) - furthest.get(k.id)!)).toBeLessThan(4); // never jumps a lap
    }
    furthest = new Map(race.karts.map((k) => [k.id, progress(road, k)]));
  }
  expect(race.phase).toBe("finished");
  const times = placings(road, race).map((k) => (k.finishTick - race.greenTick) / STEP_HZ);
  expect(times).toEqual([...times].sort((p, q) => p - q));
  expect(times[0]).toBeGreaterThan(110);
  expect(times[0]).toBeLessThan(180);
  expect(times[7]! - times[0]!).toBeLessThan(25);
  for (const count of boosts.values()) expect(count).toBeGreaterThan(course.laps); // scents come back each lap
});

test("the grid is placed from the front row back, before anyone has crossed the line", () => {
  const race = lineUp(road, ["a", "b", "c", "d"]);
  expect(progress(road, race.karts[0]!)).toBeLessThan(0);
  expect(placings(road, race).map((k) => k.id).slice(2).sort()).toEqual(["c", "d"]);
});

/** Turn a kart round and drive it `seconds` the wrong way. */
function backwards(kart: SimKart, seconds: number): SimKart {
  const mirror = (k: SimKart) => {
    const aim = road.beside(k.s - 10, 0);
    const turn = Math.atan2(aim.y - k.y, aim.x - k.x) - k.heading;
    return { ...NO_INPUT, steer: Math.min(1, Math.max(-1, -3 * Math.atan2(Math.sin(turn), Math.cos(turn)))) };
  };
  for (let i = 0; i < seconds * STEP_HZ; i++) kart = step(kart, mirror(kart), road, i).kart;
  return kart;
}

test("turning round on the grid does not score a lap", () => {
  const start = spawn("a", 0, road);
  start.heading += Math.PI;
  const kart = backwards(start, 12);
  expect(progress(road, kart)).toBeLessThan(-60);
  expect(kart.lap).toBe(0);
});

test("going back over the line and through it again counts once", () => {
  let kart = spawn("a", 0, road);
  for (let i = 0; i < 3 * STEP_HZ; i++) kart = step(kart, followRoad(road, kart, 0), road, i).kart;
  expect(kart.lap).toBe(1);
  kart.heading += Math.PI;
  kart = backwards(kart, 6);
  expect(progress(road, kart)).toBeLessThan(0);
  kart.heading += Math.PI;
  for (let i = 0; i < 8 * STEP_HZ; i++) kart = step(kart, followRoad(road, kart, 0), road, i).kart;
  expect(progress(road, kart)).toBeGreaterThan(0);
  expect(kart.lap).toBe(1);
});

test("a rival we can only guess at keeps their place over the line", () => {
  const race = lineUp(road, ["a"]);
  race.tick = race.greenTick;
  const p = road.at(line - 4);
  Object.assign(race.karts[0]!, { x: p.x, y: p.y, heading: p.heading, s: line - 4, speed: FEEL.topSpeed, lap: 1, nextGate: 0 });
  const from = progress(road, race.karts[0]!);
  for (let i = 0; i < 30; i++) stepRace(road, race, () => null);
  expect(progress(road, race.karts[0]!) - from).toBeCloseTo(FEEL.topSpeed / 2, 0);
});

test("after the flag the dog takes a lap of honour, out of everyone's way", () => {
  const p = road.at(line - 4);
  let kart: SimKart = { ...spawn("a", 0, road), x: p.x, y: p.y, heading: p.heading, s: line - 4, speed: 20, lap: 3 };
  for (let i = 0; i < 30 * STEP_HZ; i++) kart = step(kart, { ...NO_INPUT, brake: true }, road, i).kart;
  expect(kart.finishTick).toBeGreaterThan(0);
  expect(kart.lap).toBe(3);
  expect(kart.speed).toBeGreaterThan(8);
  expect(Math.abs(road.locate(kart.x, kart.y).lateral)).toBeLessThan(FEEL.kartHalfWidth + 5);
});

test("nobody gets stuck against a barrier, even with their paws off the wheel", () => {
  for (const side of [1, -1]) {
    for (let s = 0; s < road.length; s += 4) {
      const p = road.beside(s, side * (road.at(s).width / 2));
      let kart: SimKart = { ...spawn("a", 0, road), x: p.x, y: p.y, heading: p.heading, s, speed: 18 };
      for (let i = 0; i < 4 * STEP_HZ; i++) kart = step(kart, NO_INPUT, road, i).kart;
      expect(road.between(s, kart.s), `${side} ${s}`).toBeGreaterThan(20);
    }
  }
});
