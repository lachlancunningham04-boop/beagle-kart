import { courseFingerprint } from "@beagle/protocol";
import { expect, test } from "vitest";
import { chipVanBend as course } from "../src/courses";
import { Road } from "../src/road";

const road = new Road(course);

test("the course builder and the client agree on the fingerprint", () => {
  expect(courseFingerprint(course)).toBe(course.fingerprint);
});

test("moving one point by a centimetre changes the fingerprint", () => {
  const moved = structuredClone(course);
  moved.centreline[60]![1] += 0.01;
  expect(courseFingerprint(moved)).not.toBe(course.fingerprint);
});

test("it is one right-hand 90 degree bend", () => {
  expect(road.at(0).heading).toBeCloseTo(0, 2);
  expect(road.at(road.length).heading).toBeCloseTo(-Math.PI / 2, 2);
});

test("centreline points are 2 m apart", () => {
  for (let i = 1; i < course.centreline.length; i++) {
    const [ax, ay] = course.centreline[i - 1]!;
    const [bx, by] = course.centreline[i]!;
    expect(Math.abs(Math.hypot(bx - ax, by - ay) - 2)).toBeLessThan(0.02);
  }
});

test("the scent line stays on the road and touches the inside of the bend", () => {
  const line = course.scentLines[0]!;
  let inside = 0;
  for (const [x, y] of line.path) {
    const spot = road.locate(x, y);
    expect(Math.abs(spot.lateral) + line.width / 2).toBeLessThan(road.at(spot.s).width / 2);
    inside = Math.min(inside, spot.lateral);
  }
  expect(inside).toBeLessThan(-3);
});

test("eight karts fit behind the start line without overlapping", () => {
  expect(course.grid).toHaveLength(8);
  for (const [i, [x, y]] of course.grid.entries()) {
    expect(road.locate(x, y).s).toBeLessThan(course.gates[0]!);
    for (const [bx, by] of course.grid.slice(i + 1)) {
      expect(Math.hypot(bx - x, by - y)).toBeGreaterThan(4);
    }
  }
});

test("locate and beside undo each other", () => {
  for (const s of [5, 100, 130, 155, 200, 280]) {
    for (const lateral of [-5, 0, 4]) {
      const p = road.beside(s, lateral);
      const spot = road.locate(p.x, p.y);
      expect(spot.s).toBeCloseTo(s, 0);
      expect(spot.lateral).toBeCloseTo(lateral, 1);
    }
  }
});
