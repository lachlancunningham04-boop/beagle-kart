import { type CourseFile, courseFingerprint } from "@beagle/protocol";
import { describe, expect, test } from "vitest";
import { bump, coast, FEEL, height, hopOver, NO_INPUT, Road, type SimKart, spawn, step, STEP_HZ } from "../src";

function straight(wide: number, extra: Partial<CourseFile> = {}): Road {
  const course: CourseFile = {
    id: "straight", name: "Straight", fingerprint: "", closed: false, laps: 1, barriers: [], scentLines: [],
    centreline: Array.from({ length: 201 }, (_, i) => [i * 2, 0, wide]),
    gates: [10, 390],
    grid: [[4, 0, 0], [10, 0, 0]],
    ...extra,
  };
  return new Road({ ...course, fingerprint: courseFingerprint(course) });
}

const moving = (road: Road, slot: number, over: Partial<SimKart>): SimKart => {
  const kart = { ...spawn(`k${slot}`, slot, road), ...over };
  return { ...kart, s: road.locate(kart.x, kart.y).s };
};

function run(road: Road, kart: SimKart, seconds: number, steer = 0) {
  let peak = 0;
  let up = 0;
  for (let t = 0; t < seconds * STEP_HZ; t++) {
    kart = step(kart, { ...NO_INPUT, steer }, road, t).kart;
    peak = Math.max(peak, height(kart));
    if (kart.air > 0) up++;
  }
  return { kart, peak, up: up / STEP_HZ };
}

describe("a hump", () => {
  const road = straight(8, { humps: [60] });

  test("throws a fast kart further than a slow one, and doesn't bother a crawling one", () => {
    const fast = run(road, moving(road, 0, { x: 50, speed: FEEL.topSpeed }), 2);
    const slow = run(road, moving(road, 0, { x: 57, speed: 13 }), 2);
    expect(fast.up).toBeGreaterThan(slow.up);
    expect(fast.peak).toBeGreaterThan(0.9);
    expect(slow.peak).toBeGreaterThan(0.2);
    expect(fast.kart.air).toBe(0);
    expect(run(road, moving(road, 0, { x: 59.5, speed: 3 }), 0.4).up).toBe(0);
  });

  test("does the same to a rival we're only guessing at", () => {
    let kart = moving(road, 0, { x: 50, speed: 26 });
    let up = false;
    for (let t = 0; t < 60; t++) up = (kart = coast(kart, road)).air > 0 || up;
    expect(up).toBe(true);
  });

  test("isn't there on a road that hasn't got any", () => {
    expect(run(straight(8), moving(road, 0, { x: 50, speed: 27 }), 2).up).toBe(0);
  });
});

describe("stuck behind somebody", () => {
  const follow = (wide: number, seconds: number) => {
    const road = straight(wide);
    let [front, back] = [moving(road, 0, { x: 40, speed: 14 }), moving(road, 1, { x: 35.5, speed: 14 })];
    let over = false;
    for (let t = 0; t < seconds * STEP_HZ; t++) {
      front = { ...step(front, NO_INPUT, road, t).kart, speed: 14 };
      back = step(back, NO_INPUT, road, t).kart;
      if (back.air <= 0) back.speed = Math.min(back.speed, 14);
      hopOver(back, road, [front, back]);
      bump(road, [front, back]);
      over ||= back.air > 0;
    }
    return { front, back, over };
  };

  test("for two seconds where there's no room, it goes over the top and lands in front", () => {
    expect(follow(5, 1.8).over).toBe(false);
    const { front, back, over } = follow(5, 3.4);
    expect(over).toBe(true);
    expect(back.air).toBe(0);
    expect(back.x).toBeGreaterThan(front.x + 1);
  });

  test("on a wide road it has to go round", () => {
    expect(follow(10, 4).over).toBe(false);
  });
});

describe("a road with no fence", () => {
  const road = straight(8, { soft: [[100, 200, 5]] });

  test("has room off the side, and only there", () => {
    expect(road.verge(50)).toBeCloseTo(1.2);
    expect(road.verge(150)).toBeCloseTo(5);
    expect(road.verge(103)).toBeGreaterThan(1.2);
    expect(road.verge(103)).toBeLessThan(3);
    expect(road.wall(150, 8, 150, 0.8)).toBeNull();
    expect(road.wall(50, 8, 50, 0.8)).not.toBeNull();
    expect(road.edge(150, 1, 1.3).y).toBeCloseTo(4 + 5 + 0.1);
    expect(road.edge(150, 1, 0.5).y).toBeCloseTo(4.5);
  });

  test("slows a kart down less out there than a grass verge does", () => {
    const { kart } = run(road, moving(road, 0, { x: 115, y: 6.5, speed: 26 }), 2.5);
    expect(kart.speed).toBeGreaterThan(FEEL.vergeSpeed + 2);
    expect(kart.speed).toBeLessThan(FEEL.topSpeed - 2);
  });
});
