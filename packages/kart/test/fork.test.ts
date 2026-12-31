import { type CourseFile, type Fork, courseFingerprint, type RaceState } from "@beagle/protocol";
import { describe, expect, test } from "vitest";
import { type Controls, FEEL, Race, Road, type SimKart, aside, bump, coast, dogDrives, followRoad, goingOff, lineUp, NO_INPUT, perils, scramble, spawn, step, stepRace, storey } from "../src";

/** A long way round three sides of a square, and a fork straight across it. `under` puts it underneath. */
function split(kind: Fork["kind"], side: 1 | -1 = 1): Road {
  const line: Array<[number, number]> = [];
  let [x, y, h] = [-140, 0, 0];
  const go = (metres: number, turn = 0) => {
    for (let d = 0; d < metres; d += 2) {
      line.push([x, y]);
      h += turn * 2;
      x += Math.cos(h) * 2;
      y += Math.sin(h) * 2;
    }
  };
  const bend = (way: number) => go(32, (way * side * Math.PI) / 2 / 32);
  go(140);
  bend(-1); // away from the fork, along, and back
  go(50);
  bend(1);
  go(90);
  bend(1);
  go(50);
  bend(-1);
  go(140);
  const flat = new Road(base(line));
  // The fork carries straight on where the lap turns off.
  const [a, b] = [flat.locate(-10, 0).s, flat.locate(line[line.length - 1]![0] - 130, 0).s];
  const [p, q] = [flat.at(a), flat.at(b)];
  const path: Fork["path"] = [];
  for (let d = 0; d <= q.x - p.x; d += 2) path.push([p.x + d, p.y + ((q.y - p.y) * d) / (q.x - p.x), 6]);
  path.push([q.x, q.y, 6]);
  return new Road({ ...base(line), forks: [{ kind, from: a, to: b, path }] });
}

function base(line: Array<[number, number]>): CourseFile {
  const course: CourseFile = {
    id: "fork", name: "Fork", fingerprint: "", closed: false, laps: 1, barriers: [], scentLines: [],
    centreline: line.map(([x, y]) => [x, y, 8]),
    gates: [10, 120, 180, 240, 300, 360, line.length * 2 - 60],
    grid: Array.from({ length: 8 }, (_, i) => [-134 + i * 0.1, i % 2 ? 1.5 : -1.5, 0] as [number, number, number]),
  };
  return { ...course, fingerprint: courseFingerprint(course) };
}

const down = (road: Road, lane: (kart: SimKart) => number = () => 0) => (kart: SimKart): Controls => {
  const way = road.forks[0]!;
  const along = road.between(way.from, kart.s);
  return kart.fork || (along > -2 && along < way.apart[0]) ? followRoad(way.road, { ...kart, s: way.inner(kart.s) }, lane(kart)) : followRoad(road, kart, 0);
};

function drive(road: Road, how: (kart: SimKart) => Controls, watch = (_: SimKart, __: SimKart) => {}) {
  let kart = spawn("a", 0, road);
  for (let tick = 0; tick < 3000; tick++) {
    const was = kart;
    kart = step(kart, how(kart), road, tick).kart;
    watch(kart, was);
    if (kart.finishTick >= 0) return tick;
  }
  return Infinity;
}

describe.each([[1], [-1]] as const)("a fork in the road, off side %s", (side) => {
  const road = split("drain", side);

  test("going down it is quicker, and nobody who doesn't turn off ends up in it", () => {
    let went = false;
    const round = drive(road, (k) => followRoad(road, k, 0), (k) => (went ||= k.fork > 0));
    expect(went).toBe(false);
    const through = drive(road, down(road), (k) => (went ||= k.fork > 0));
    expect(went).toBe(true);
    expect(through).toBeLessThan(round - 60);
  });

  test("it's as far along as it would be, with no jumps, and doesn't touch the sides at the mouth", () => {
    let slowest = Infinity;
    drive(road, down(road), (k, was) => {
      const moved = road.between(was.s, k.s);
      if (k.finishTick < 0) expect(moved, `at ${k.s}`).toBeGreaterThan(-0.3);
      expect(moved).toBeLessThan(3);
      expect(Math.hypot(k.x - was.x, k.y - was.y)).toBeLessThan(1);
      if (k.s > 100) slowest = Math.min(slowest, k.speed);
    });
    expect(slowest).toBeGreaterThan(FEEL.topSpeed - 1);
  });

  test("it's a real way through: hard against either wall it stays in and comes out the end", () => {
    for (const steer of [-0.35, 0.35]) {
      const way = road.forks[0]!;
      let kart: SimKart = { ...spawn("a", 0, road), ...way.road.at(way.road.length / 2), s: way.outer(way.road.length / 2), speed: 20, fork: 1, nextGate: 3 };
      for (let i = 0; i < 700 && kart.fork; i++) {
        kart = step(kart, { ...NO_INPUT, steer: i % 40 < 20 ? steer : 0 }, road, i).kart;
        if (kart.fork) expect(way.road.fence(kart.x, kart.y, way.inner(kart.s), FEEL.kartHalfWidth - 0.05)).toBeNull();
      }
      expect(kart.fork).toBe(0);
      expect(Math.abs(road.locate(kart.x, kart.y, kart.s).lateral)).toBeLessThan(5);
    }
  });

  test("somebody else's phone guesses them down it and out again", () => {
    const way = road.forks[0]!;
    let kart: SimKart = { ...spawn("a", 0, road), ...way.road.at(way.apart[0] + 5), s: way.outer(way.apart[0] + 5), speed: 27, fork: 1 };
    for (let i = 0; i < 400; i++) kart = coast(kart, road);
    expect(kart.fork).toBe(0);
    expect(kart.s).toBeGreaterThan(way.from + way.span);
  });
});

test("a kart underneath and one on top never touch, and two in a side street do", () => {
  for (const kind of ["drain", "street"] as const) {
    const road = split(kind);
    const way = road.forks[0]!;
    const middle = way.road.length / 2;
    const at = { ...way.road.at(middle), speed: 20 };
    const under: SimKart = { ...spawn("a", 0, road), ...at, s: way.outer(middle), fork: 1 };
    const over: SimKart = { ...spawn("b", 1, road), ...at, x: at.x + 1, s: way.outer(middle), fork: kind === "street" ? 1 : 0 };
    expect(storey(road, under)).toBe(kind === "street" ? 0 : 1);
    const were = [under.x, over.x];
    bump(road, [under, over]);
    expect(under.x === were[0]).toBe(kind === "drain");
  }
});

test("what's down there gets you if it's going off, and there's always a way past it", () => {
  const road = split("mine");
  const way = road.forks[0]!;
  const list = perils(way);
  expect(list.length).toBeGreaterThan(1);
  expect(perils(split("mine").forks[0]!)).toEqual(list);
  for (const p of list) {
    const tick = Array.from({ length: 400 }, (_, i) => i).find((i) => goingOff(p, i) === 2 && goingOff(p, i + 5) === 2)!;
    const race = (lateral: number): RaceState => {
      const spot = way.road.beside(p.along - 1.6, lateral);
      const kart: SimKart = { ...spawn("a", 0, road), x: spot.x, y: spot.y, heading: spot.heading, s: way.outer(p.along - 1.6), fork: 1, speed: 25, lap: 1, nextGate: 3 };
      const state: RaceState = { ...lineUp(road, ["a"]), phase: "racing", tick, karts: [kart] };
      for (let i = 0; i < 4; i++) stepRace(road, state, () => NO_INPUT);
      return state;
    };
    expect(race(p.side * 1.5).karts[0]!.dizzy).toBeGreaterThan(0);
    expect(race(-p.side * 1.5).karts[0]!.dizzy).toBe(0);
  }
});

test("a ball thrown down there comes out the other end, and never hits anybody up top", () => {
  const road = split("cave");
  const way = road.forks[0]!;
  const at = way.apart[0] + 3;
  const a: SimKart = { ...spawn("a", 0, road), ...way.road.at(at), s: way.outer(at), fork: 1, speed: 25, item: "ball" };
  const spot = way.road.at(at + 12);
  const b: SimKart = { ...spawn("b", 1, road), ...spot, s: way.outer(at + 12), fork: 0, speed: 0 };
  const race: RaceState = { ...lineUp(road, ["a", "b"], 0, { items: true, knockout: false, bots: 0 }), phase: "racing", karts: [a, b] };
  scramble(road, race, new Map([["a", { ...NO_INPUT, item: true }]]));
  expect(race.loose[0]!.fork).toBe(1);
  for (let i = 0; i < 280 && race.loose.length; i++) {
    race.tick++;
    scramble(road, race, new Map());
    if (race.loose[0]?.fork === 0) break;
  }
  expect(b.dizzy).toBe(0);
  expect(race.loose[0]!.fork).toBe(0);
  expect(race.loose[0]!.s).toBeGreaterThan(way.from + way.span - 30);
});

test("some dogs go down it, some go round, and they all get there", () => {
  const road = split("drain");
  const race = new Race(road.course, Array.from({ length: 8 }, (_, i) => `dog ${i}`));
  const went = new Set<string>();
  for (let i = 0; i < 2400 && race.state.phase !== "finished"; i++) {
    race.step(Object.fromEntries(race.state.karts.map((k) => [k.id, dogDrives(road, k)])));
    for (const k of race.state.karts) if (k.fork) went.add(k.id);
  }
  expect(race.state.phase).toBe("finished");
  expect(went.size).toBeGreaterThan(0);
  expect(went.size).toBeLessThan(8);
});

test("stepping aside and back leaves a kart where it was", () => {
  const road = split("street");
  const kart = { ...spawn("a", 0, road), s: road.forks[0]!.from + 60, fork: 1 };
  aside(kart, road, (on) => expect(on).toBe(road.forks[0]!.road));
  expect(kart.s).toBeCloseTo(road.forks[0]!.from + 60, 6);
});
