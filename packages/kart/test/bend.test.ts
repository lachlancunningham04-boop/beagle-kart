import type { KartState } from "@beagle/protocol";
import { expect, test } from "vitest";
import { chipVanBend as course } from "./courses";
import { FEEL, Road, STEP_HZ, followRoad, lineUp, stepRace, type Controls } from "../src/index";

const road = new Road(course);
type Driver = (kart: KartState) => Controls;

/** One kart on its own. */
class Run {
  readonly state = lineUp(road, ["me"]);
  step(controls: Controls): void {
    stepRace(road, this.state, () => controls);
  }
}

function race(driver: Driver, seconds = 30) {
  const run = new Run();
  let mostBoost = 0;
  let minSpeedInBend = Infinity;
  for (let i = 0; i < seconds * STEP_HZ; i++) {
    const kart = run.state.karts[0]!;
    run.step(driver(kart));
    mostBoost = Math.max(mostBoost, kart.boostLeft);
    if (kart.s > 118 && kart.s < 165) minSpeedInBend = Math.min(minSpeedInBend, kart.speed);
  }
  const kart = run.state.karts[0]!;
  return { run, kart, mostBoost, minSpeedInBend, time: (kart.finishTick - run.state.greenTick) / STEP_HZ };
}

const centre: Driver = (kart) => followRoad(road, kart, 0);

/** Aim at the scent path itself. */
const nose: Driver = (kart) => {
  const path = course.scentLines[0]!.path;
  const ahead = kart.s + 5 + kart.speed * 0.35;
  const target = path.find(([x, y]) => road.locate(x, y).s >= ahead);
  return followRoad(road, kart, target ? road.locate(target[0], target[1]).lateral : 2.6);
};

test("karts are held until green", () => {
  const run = new Run();
  const [x] = course.grid[0]!;
  while (run.state.tick < run.state.greenTick - 1) run.step({ steer: 1, brake: false, drift: true, item: false });
  expect(run.state.karts[0]!.x).toBe(x);
  expect(run.state.phase).toBe("countdown");
});

test("a tidy lap finishes and pulls up before the road ends", () => {
  const { kart, time } = race(centre);
  expect(kart.finishTick).toBeGreaterThan(0);
  expect(time).toBeGreaterThan(7);
  expect(time).toBeLessThan(12);
  expect(kart.speed).toBe(0);
  expect(kart.s).toBeLessThan(road.length);
});

test("following the scent line lights it, boosts, and is quicker", () => {
  const scent = race(nose);
  expect(scent.mostBoost).toBeCloseTo(2.5, 1);
  expect(scent.time).toBeLessThan(race(centre).time);
});

test("holding full steer never leaves the road or gets stuck", () => {
  for (const steer of [-1, 1]) {
    const run = new Run();
    for (let i = 0; i < 40 * STEP_HZ; i++) {
      run.step({ steer: i % 240 < 200 ? steer : 0, brake: false, drift: i % 90 > 30, item: false });
      const kart = run.state.karts[0]!;
      const spot = road.locate(kart.x, kart.y);
      expect(Math.abs(spot.lateral)).toBeLessThan(road.at(spot.s).width / 2 + 1.2);
      expect(Number.isFinite(kart.heading + kart.speed)).toBe(true);
    }
  }
});

/** Slide round the bend, feathering the steering, and let go on the way out. */
const slide: Driver = (kart) => {
  const drive = followRoad(road, kart, 0);
  if (kart.s < 118 || kart.s > 158) return drive;
  if (kart.driftDir === 0) return { ...drive, steer: 1, drift: true };
  const [wide, tight] = FEEL.driftTurn;
  const lean = (drive.steer * 0.95 - wide) / (tight - wide);
  return { ...drive, steer: lean * 2 - 1, drift: true };
};

test("a drift round the bend charges up and pays out a boost", () => {
  const { mostBoost, minSpeedInBend, time } = race(slide);
  expect(mostBoost).toBeGreaterThan(1);
  expect(minSpeedInBend).toBeGreaterThan(17); // never touched the fence
  expect(time).toBeLessThan(race(centre).time);
});

test("a beginner holding right and drift makes the bend without hitting the fence", () => {
  const simple: Driver = (kart) =>
    kart.s > 120 && kart.heading > -1.3 ? { steer: 1, brake: false, drift: true, item: false } : centre(kart);
  const { mostBoost, minSpeedInBend } = race(simple);
  expect(minSpeedInBend).toBeGreaterThan(17);
  expect(mostBoost).toBeGreaterThan(1);
});

test("the same inputs give exactly the same race", () => {
  expect(race(nose).run.state).toEqual(race(nose).run.state);
});
