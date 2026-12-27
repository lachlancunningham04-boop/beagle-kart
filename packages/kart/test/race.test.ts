import { expect, test } from "vitest";
import { FEEL, Road, STEP_HZ, dogDrives, followRoad, lineUp, placings, stepRace } from "../src/index";
import { chipVanBend as course } from "./courses";

const road = new Road(course);
const ids = ["a", "b", "c", "d", "e", "f", "g", "h"];

test("eight dogs all finish, in the order they are placed", () => {
  const race = lineUp(road, ids);
  for (let i = 0; i < 40 * STEP_HZ; i++) stepRace(road, race, (kart) => dogDrives(road, kart));
  const times = placings(road, race).map((k) => k.finishTick);
  expect(Math.min(...times)).toBeGreaterThan(race.greenTick);
  expect(times).toEqual([...times].sort((p, q) => p - q));
  expect(race.karts.every((k) => k.speed === 0)).toBe(true);
});

test("karts fighting for the same line never sit inside each other", () => {
  const race = lineUp(road, ["a", "b"]);
  let bumps = 0;
  for (let i = 0; i < 20 * STEP_HZ; i++) {
    stepRace(road, race, (kart) => followRoad(road, kart, 0));
    const [a, b] = race.karts as [(typeof race.karts)[0], (typeof race.karts)[0]];
    const across = Math.abs(road.locate(a.x, a.y).lateral - road.locate(b.x, b.y).lateral);
    const along = Math.abs(a.s - b.s);
    if (along < 2 && across < FEEL.kartHalfWidth * 2 + 0.02) bumps++;
    if (along < 2) expect(across).toBeGreaterThan(FEEL.kartHalfWidth * 2 - 0.35);
  }
  expect(bumps).toBeGreaterThan(20);
});

test("leaning on each other the whole way costs less than a second and a half", () => {
  const time = (list: string[]) => {
    const race = lineUp(road, list);
    for (let i = 0; i < 25 * STEP_HZ; i++) stepRace(road, race, (kart) => followRoad(road, kart, 0));
    return (Math.max(...race.karts.map((k) => k.finishTick)) - race.greenTick) / STEP_HZ;
  };
  expect(time(["a", "b"]) - time(["a"])).toBeLessThan(1.5);
});

test("running into the back of someone shoves them on and barely slows you", () => {
  const race = lineUp(road, ["front", "back"]);
  const [front, back] = race.karts as [(typeof race.karts)[0], (typeof race.karts)[0]];
  race.tick = race.greenTick;
  Object.assign(front, { x: 60, y: 0, s: 60, speed: 12, nextGate: 1 });
  Object.assign(back, { x: 57.4, y: 0.2, s: 57.4, speed: 20, nextGate: 1 });
  stepRace(road, race, () => ({ steer: 0, brake: false, drift: false, item: false }));
  expect(race.karts[1]!.speed).toBeGreaterThan(18);
  expect(race.karts[0]!.speed).toBeGreaterThan(12.5);
});

test("the second kart through a scent line gets the longer boost", () => {
  const race = lineUp(road, ["a", "b"]);
  race.karts[1]!.x -= 12;
  const most: Record<string, number> = { a: 0, b: 0 };
  for (let i = 0; i < 20 * STEP_HZ; i++) {
    stepRace(road, race, (kart) => dogDrives(road, kart));
    for (const kart of race.karts) most[kart.id] = Math.max(most[kart.id]!, kart.boostLeft);
  }
  expect(most.a).toBeCloseTo(FEEL.scentBoost, 1);
  expect(most.b).toBeCloseTo(FEEL.hotScentBoost, 1);
});

test("guessing a rival a fifth of a second ahead lands within a kart width", () => {
  const race = lineUp(road, ["a"]);
  let worst = 0;
  while (race.karts[0]!.finishTick < 0) {
    const guess = structuredClone(race);
    for (let i = 0; i < 12; i++) stepRace(road, guess, () => null);
    const real = structuredClone(race);
    for (let i = 0; i < 12; i++) stepRace(road, real, (kart) => dogDrives(road, kart));
    worst = Math.max(worst, Math.hypot(guess.karts[0]!.x - real.karts[0]!.x, guess.karts[0]!.y - real.karts[0]!.y));
    stepRace(road, race, (kart) => dogDrives(road, kart));
  }
  expect(worst).toBeLessThan(FEEL.kartHalfWidth * 2);
});
