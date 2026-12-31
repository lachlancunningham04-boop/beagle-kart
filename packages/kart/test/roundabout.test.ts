import { type CourseFile, courseFingerprint } from "@beagle/protocol";
import { describe, expect, test } from "vitest";
import { type Controls, FEEL, Road, type SimKart, coast, dogDrives, followRoad, spawn, step, wrapAngle } from "../src";

const RING = [0, 0, 5.5, 13.5] as const;
const FAR = 90;

/** In from the west, round a roundabout, and out at an angle of `out`. */
function through(out: number): Road {
  const [c, s] = [Math.cos(out), Math.sin(out)];
  const [a, b] = [[-24, 0], [24 * c, 24 * s]] as const;
  const middle = Math.abs(out) < 0.01 ? -Math.PI / 2 : Math.atan2(s, c - 1);
  const apex = [9.5 * Math.cos(middle), 9.5 * Math.sin(middle)] as const;
  const pull = [2 * apex[0] - (a[0] + b[0]) / 2, 2 * apex[1] - (a[1] + b[1]) / 2] as const;
  const line: Array<[number, number]> = [];
  for (let x = -FAR; x < -24; x += 2) line.push([x, 0]);
  for (let i = 0; i < 24; i++) {
    const t = i / 24;
    line.push([0, 1].map((k) => (1 - t) ** 2 * a[k]! + 2 * t * (1 - t) * pull[k]! + t * t * b[k]!) as [number, number]);
  }
  for (let d = 24; d <= FAR; d += 2) line.push([c * d, s * d]);
  const course: CourseFile = {
    id: "roundabout", name: "Roundabout", fingerprint: "", closed: false, laps: 1, barriers: [], scentLines: [],
    centreline: line.map(([x, y]) => [x, y, 8]),
    rounds: [[...RING]],
    gates: [10, 150],
    grid: [[-FAR + 6, 1.5, 0], [-FAR + 6, -1.5, 0]],
  };
  return new Road({ ...course, fingerprint: courseFingerprint(course) });
}

/** Well round the far side, not just swinging wide on the way in. */
const farSide = (road: Road, { x, y, s }: SimKart) => {
  const ring = road.detourAt(x, y, s);
  const share = ring ? road.between(ring.from, road.locate(x, y, s).s) / ring.span : 0;
  return share > 0.2 && share < 0.8;
};

/** Drives until the finish, and says how long that took. */
function drive(road: Road, id: string, how: (kart: SimKart, tick: number) => Controls, watch = (_: SimKart) => {}) {
  let kart = spawn(id, 0, road);
  for (let tick = 0; tick < 3000; tick++) {
    kart = step(kart, how(kart, tick), road, tick).kart;
    watch(kart);
    if (kart.finishTick >= 0) return tick;
  }
  return Infinity;
}

const long = (road: Road) => (kart: SimKart) => {
  const { detour, span, from } = road.rings[0]!;
  const along = road.between(from, kart.s);
  if (along < -18 || (along > span * 0.4 && !road.detourAt(kart.x, kart.y, kart.s))) return followRoad(road, kart, 0);
  return followRoad(detour, { ...kart, s: detour.locate(kart.x, kart.y).s }, 0);
};

describe.each([["straight over", 0], ["left", Math.PI / 2], ["right", -Math.PI / 2], ["a bit left", 0.7]])("a roundabout, going %s", (_, out) => {
  const road = through(out);

  test("either way round gets there, and the short way is no slower", () => {
    let furthest = 0;
    const short = drive(road, "a", (k) => followRoad(road, k, 0), (k) => expect(farSide(road, k)).toBe(false));
    const round = drive(road, "a", long(road), (k) => {
      if (farSide(road, k)) furthest++;
    });
    expect(furthest).toBeGreaterThan(20);
    expect(short).toBeLessThan(700);
    expect(round).toBeLessThan(short + 300);
    expect(round).toBeGreaterThan(short - 10);
  });

  test("the long way still counts up along the road", () => {
    const seen: number[] = [];
    drive(road, "a", long(road), (k) => seen.push(k.s));
    expect(Math.min(...seen.slice(1).map((s, i) => s - seen[i]!))).toBeGreaterThan(-9);
  });

  test("nobody gets on to the island or down the wrong street", () => {
    for (let go = 0; go < 60; go++) {
      const lean = (go % 7) / 3 - 1;
      drive(road, `k${go}`, (k, tick) => {
        const base = go % 2 ? long(road)(k) : followRoad(road, k, 0);
        return { ...base, brake: false, steer: Math.max(-1, Math.min(1, base.steer * 0.5 + lean * Math.sin(tick / (9 + go)))) };
      }, (k) => {
        const far = Math.hypot(k.x, k.y);
        expect(far).toBeGreaterThan(RING[2] + 0.75);
        expect(road.gap(k.x, k.y, k.s)).toBeLessThan(0.75);
      });
    }
  });

  test("the edge of the road goes all the way round", () => {
    for (const side of [1, -1] as const) {
      let was = road.edge(20, side, 1.2);
      for (let s = 20; s < 150; ) {
        s = road.next(s, side, 1.2, 1);
        const now = road.edge(s, side, 1.2);
        expect(Math.hypot(now.x - was.x, now.y - was.y)).toBeLessThan(2.2);
        expect(Math.hypot(now.x, now.y)).toBeGreaterThan(RING[3] + 1.1);
        was = now;
      }
    }
  });

  test("everywhere in the ring is road, and the island isn't", () => {
    for (let a = 0; a < 6.28; a += 0.1) {
      const s = road.locate(9.5 * Math.cos(a), 9.5 * Math.sin(a)).s;
      expect(road.gap(9.5 * Math.cos(a), 9.5 * Math.sin(a), s)).toBeLessThan(0);
      expect(road.wall(9.5 * Math.cos(a), 9.5 * Math.sin(a), s, 0.8)).toBeNull();
      expect(road.gap(3 * Math.cos(a), 3 * Math.sin(a), s)).toBeGreaterThan(2);
    }
  });

  test("a rival we've lost touch with keeps going round, not through", () => {
    let kart = spawn("a", 0, road);
    for (let tick = 0; tick < 3000 && !road.detourAt(kart.x, kart.y, kart.s); tick++) kart = step(kart, long(road)(kart), road, tick).kart;
    for (let tick = 0; tick < 60; tick++) {
      const next = coast(kart, road);
      expect(Math.hypot(next.x - kart.x, next.y - kart.y)).toBeLessThan(1.5);
      expect(Math.hypot(next.x, next.y)).toBeGreaterThan(RING[2]);
      kart = next;
    }
  });
});

/** Round and round, steering like someone with only a left key. */
function lapsOf(way: 1 | -1, drift: boolean, speed: number) {
  const road = through(0);
  let kart: SimKart = { ...spawn("a", 0, road), y: -9.5 * way, x: 0, heading: 0, speed, s: road.locate(0, -9.5 * way).s };
  let [furthest, slowest] = [0, Infinity];
  for (let tick = 0; tick < 300; tick++) {
    const far = Math.hypot(kart.x, kart.y);
    if (speed > FEEL.topSpeed) kart = { ...kart, boostLeft: 1 };
    kart = step(kart, { steer: far > 9.5 ? -way : drift ? way * 0.2 : 0, brake: false, drift, item: false }, road, tick).kart;
    furthest = Math.max(furthest, far);
    slowest = Math.min(slowest, kart.speed);
  }
  return { furthest, slowest };
}

test.each([1, -1] as const)("a kart holds a roundabout with your foot down and never touches the rails, and sliding round is quicker (%s)", (way) => {
  const [driving, sliding, flying] = [lapsOf(way, false, FEEL.topSpeed), lapsOf(way, true, FEEL.topSpeed), lapsOf(way, true, FEEL.boostSpeed)];
  expect(driving.furthest).toBeLessThan(RING[3] + 0.3);
  expect(driving.slowest).toBeGreaterThan(FEEL.topSpeed - 4);
  expect(sliding.furthest).toBeLessThan(RING[3] - 1);
  expect(sliding.slowest).toBeGreaterThan(driving.slowest);
  expect(flying.furthest).toBeLessThan(RING[3]);
});

test.each([0, 0.7, Math.PI / 2, 2.1, -Math.PI / 2, -2.1])("the fence stays off the road where the streets meet the ring (out at %s)", (out) => {
  const road = through(out);
  for (const side of [1, -1] as const) {
    let was = road.edge(20, side, 1.3);
    for (let s = 20; s < 150; ) {
      s = road.next(s, side, 1.3, 3);
      const now = road.edge(s, side, 1.3);
      for (const t of [0, 0.25, 0.5, 0.75]) expect(road.gap(was.x + (now.x - was.x) * t, was.y + (now.y - was.y) * t)).toBeGreaterThan(0.6);
      was = now;
    }
  }
});

test("facing goes round the ring with you", () => {
  const road = through(0);
  expect(Math.abs(wrapAngle(road.facing(0, 9.5) - 0))).toBeLessThan(0.3);
  expect(Math.abs(wrapAngle(road.facing(0, -9.5) - 0))).toBeLessThan(0.3);
});

test("dogs split up when both ways are about the same", () => {
  const road = through(0);
  const went = Array.from({ length: 10 }, (_, i) => {
    let other = false;
    const time = drive(road, `dog-${i}`, (k) => dogDrives(road, k), (k) => (other ||= farSide(road, k)));
    expect(time).toBeLessThan(800);
    return other;
  });
  expect(went).toContain(true);
  expect(went).toContain(false);
});

test("a roundabout changes the fingerprint", () => {
  const { course } = through(0);
  const { rounds: _, ...plain } = course;
  expect(courseFingerprint(plain)).not.toBe(courseFingerprint(course));
  expect(courseFingerprint({ ...plain, rounds: [] })).toBe(courseFingerprint(plain));
});

describe("right the way round", () => {
  const road = through(0);
  const [{ x, y, island, outer, turn }] = road.rings as [(typeof road.rings)[number]];
  const ride = (island + outer) / 2 + 0.4;
  const circling = (laps: number) => {
    let turned = 0;
    let last: number | null = null;
    return (kart: SimKart): Controls => {
      const at = Math.atan2(kart.y - y, kart.x - x);
      if (Math.hypot(kart.x - x, kart.y - y) < outer - 1) {
        if (last !== null) turned += wrapAngle(at - last);
        last = at;
        if (Math.abs(turned) < Math.PI * 2 * laps) {
          const to = at + (turn * 6) / ride;
          const want = Math.atan2(y + Math.sin(to) * ride - kart.y, x + Math.cos(to) * ride - kart.x);
          return { steer: Math.max(-1, Math.min(1, -wrapAngle(want - kart.heading) * 3.5)), brake: kart.speed > 21, drift: false } as Controls;
        }
      }
      return followRoad(road, kart, 0);
    };
  };

  test("is worth a massive boost, and only once", () => {
    let [most, given, was] = [0, 0, 0];
    const watch = (kart: SimKart) => {
      most = Math.max(most, kart.speed);
      if (kart.turbo > was) given++;
      was = kart.turbo;
    };
    expect(drive(road, "a", circling(1.05), watch)).toBeLessThan(3000);
    expect(most).toBeGreaterThan(FEEL.boostSpeed + 4);
    expect(given).toBe(1);
    given = 0;
    drive(road, "a", circling(2.1), watch);
    expect(given).toBe(1);
  });

  test("but going straight through isn't", () => {
    drive(road, "a", (kart) => followRoad(road, kart, 0), (kart) => expect(kart.turbo).toBe(0));
  });
});
