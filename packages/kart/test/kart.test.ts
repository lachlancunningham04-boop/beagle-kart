import { expect, test } from "vitest";
import { type Controls, FEEL, NO_INPUT, Race, Road, STEP_HZ, followRoad, math, roll, step } from "../src";
import type { SimKart } from "../src";
import { course } from "./course";

const road = new Road(course);
const go = (more: Partial<Controls> = {}): Controls => ({ ...NO_INPUT, ...more });

function started(ids = ["a"]): Race {
  const race = new Race(course, ids);
  while (race.state.tick < race.state.greenTick - 1) race.step({});
  return race;
}

/** Drive one kart with a scripted driver until it finishes and stops. */
function drive(driver: (kart: SimKart) => Controls) {
  const race = started();
  let mostBoost = 0;
  for (let i = 0; i < 30 * STEP_HZ; i++) {
    race.step({ a: driver(race.state.karts[0]!) });
    mostBoost = Math.max(mostBoost, race.state.karts[0]!.boostLeft);
  }
  const kart = race.state.karts[0]!;
  return { race, kart, mostBoost, time: (kart.finishTick - race.state.greenTick) / STEP_HZ };
}

const centre = (kart: SimKart) => followRoad(road, kart, 0);
const scented = (kart: SimKart) => followRoad(road, kart, kart.s < 70 ? 2 : 0);

test("karts are held until green, then accelerate by themselves", () => {
  const race = new Race(course, ["a"]);
  while (race.state.tick < race.state.greenTick - 1) race.step({ a: go({ steer: 1 }) });
  expect(race.state.karts[0]!.x).toBe(6);
  for (let i = 0; i < 3 * STEP_HZ; i++) race.step({});
  expect(race.state.karts[0]!.speed).toBeCloseTo(FEEL.topSpeed);
});

test("steering right makes heading smaller, braking stops the kart", () => {
  const race = started();
  for (let i = 0; i < STEP_HZ; i++) race.step({ a: go({ steer: 1 }) });
  expect(race.state.karts[0]!.heading).toBeLessThan(0);
  for (let i = 0; i < 2 * STEP_HZ; i++) race.step({ a: go({ brake: true }) });
  expect(race.state.karts[0]!.speed).toBe(0);
});

test("a held drift charges and pays out a boost when let go", () => {
  const race = started();
  for (let i = 0; i < 2 * STEP_HZ; i++) race.step({});
  for (let i = 0; i < 0.9 * STEP_HZ; i++) race.step({ a: go({ steer: 0.3, drift: true }) });
  expect(race.state.karts[0]!.driftDir).toBe(1);
  expect(race.state.karts[0]!.driftCharge).toBeGreaterThan(0.5);
  race.step({});
  expect(race.state.karts[0]!.driftDir).toBe(0);
  expect(race.state.karts[0]!.boostLeft).toBeGreaterThan(0.5);
});

test("a tidy run finishes, then stops in the run-off", () => {
  const { race, kart } = drive(centre);
  expect(kart.finishTick).toBeGreaterThan(0);
  expect(kart.speed).toBe(0);
  expect(kart.s).toBeLessThan(road.length);
  expect(race.state.phase).toBe("finished");
});

test("following the scent line boosts and is quicker", () => {
  const scent = drive(scented);
  expect(scent.mostBoost).toBeCloseTo(FEEL.scentBoost, 1);
  expect(scent.time).toBeLessThan(drive(centre).time);
});

test("a chaser on a hot trail gets the longer boost; the leader does not", () => {
  const race = started(["lead", "chase"]);
  const most = { lead: 0, chase: 0 };
  for (let i = 0; i < 12 * STEP_HZ; i++) {
    const [lead, chase] = race.state.karts as [SimKart, SimKart];
    // The chaser hangs back for half a second.
    race.step({ lead: scented(lead), chase: i < 30 ? go({ brake: true }) : scented(chase) });
    for (const kart of race.state.karts) {
      const id = kart.id as keyof typeof most;
      most[id] = Math.max(most[id], kart.boostLeft);
    }
  }
  expect(most.lead).toBeCloseTo(FEEL.scentBoost, 1);
  expect(most.chase).toBeCloseTo(FEEL.hotScentBoost, 1);
});

test("wild steering never leaves the road or breaks the numbers", () => {
  for (const steer of [-1, 1, 99, Number.NaN]) {
    const race = started();
    for (let i = 0; i < 40 * STEP_HZ; i++) {
      race.step({ a: go({ steer: i % 240 < 200 ? steer : 0, drift: i % 90 > 30 }) });
      const kart = race.state.karts[0]!;
      const spot = road.locate(kart.x, kart.y);
      expect(Math.abs(spot.lateral)).toBeLessThan(road.at(spot.s).width / 2 + FEEL.vergeWidth);
      expect(Number.isFinite(kart.x + kart.y + kart.heading + kart.speed)).toBe(true);
    }
  }
});

test("step leaves its input alone, so a saved kart replays exactly", () => {
  const race = started();
  for (let i = 0; i < 2 * STEP_HZ; i++) race.step({ a: scented(race.state.karts[0]!) });
  const saved = race.state.karts[0]!;
  const copy = structuredClone(saved);
  const replay = () => {
    let kart = saved;
    for (let i = 0; i < 300; i++) kart = step(kart, scented(kart), road, race.state.tick + i).kart;
    return kart;
  };
  expect(replay()).toEqual(replay());
  expect(saved).toEqual(copy);
});

test("the home-made trig matches Math closely", () => {
  for (let i = -2000; i <= 2000; i++) {
    const a = i / 101;
    expect(math.sin(a)).toBeCloseTo(Math.sin(a), 9);
    expect(math.cos(a)).toBeCloseTo(Math.cos(a), 9);
    const y = Math.sin(a * 3) * 7;
    const x = Math.cos(a * 5) * 3;
    expect(math.atan2(y, x)).toBeCloseTo(Math.atan2(y, x), 9);
  }
});

test("the same seed gives the same rolls", () => {
  const [a, next] = roll(42);
  expect(roll(42)[0]).toBe(a);
  expect(roll(next)[0]).not.toBe(a);
  expect(a).toBeGreaterThanOrEqual(0);
  expect(a).toBeLessThan(1);
});
