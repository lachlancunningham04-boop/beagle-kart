import { courseFingerprint, type CourseFile } from "@beagle/protocol";
import { expect, test } from "vitest";
import { Road, unfair } from "../src/index";

/** A sprint: 200 m straight, a corner to the left, then 200 m more. */
function sprint(change: (course: CourseFile) => void = () => undefined): Road {
  const line: CourseFile["centreline"] = [];
  for (let x = 0; x < 200; x += 2) line.push([x, 0, 9]);
  for (let a = 0; a <= Math.PI / 2; a += 0.1) line.push([200 + 20 * Math.sin(a), 20 - 20 * Math.cos(a), 9]);
  for (let y = 22; y < 222; y += 2) line.push([220, y, 9]);
  const course: CourseFile = {
    id: "bend", name: "Bend", fingerprint: "", closed: false, laps: 1, centreline: line, barriers: [],
    gates: [44, 150, 370], scentLines: [{ width: 3.6, path: [[220, 60], [220, 80], [220, 100]] }],
    grid: [0, 1, 2, 3].flatMap((row) => [2, -2].map((y): [number, number, number] => [41 - row * 6, y, 0])),
  };
  change(course);
  course.fingerprint = courseFingerprint(course);
  return new Road(course);
}

test("a wide road with one good corner is fair", () => {
  expect(unfair(sprint())).toEqual([]);
});

test("each rule turns away the course that breaks it", () => {
  const broken: Record<string, (course: CourseFile) => void> = {
    "the grid isn't eight karts": (c) => void c.grid.pop(),
    "a kart lines up off the road": (c) => (c.grid[3]![1] = -4.4),
    "two karts line up on top of each other": (c) => (c.grid[2] = [...c.grid[0]!]),
    "a kart lines up past the start": (c) => (c.grid[0]![0] = 50),
    "the first corner is too narrow": (c) => c.centreline.forEach((p) => { if (p[0] > 200 && p[1] < 21) p[2] = 5; }),
    "there's a scent before the first corner is over": (c) => (c.scentLines[0]!.path = [[100, 0], [120, 0]]),
    "there aren't two places to pass": (c) => c.centreline.forEach((p) => { if (p[1] > 21 || p[0] < 120) p[2] = 5; }),
    "a scent is too thin for two karts": (c) => (c.scentLines[0]!.width = 2),
    "a scent goes off the road": (c) => c.scentLines[0]!.path.push([230, 110]),
    "there's nowhere to put a kart back behind a gate": (c) => {
      // A square corner, with the gate just past it.
      c.centreline = [...c.centreline.filter((p) => p[0] < 200), ...[200, 205, 210, 215, 220].map((x): [number, number, number] => [x, 0, 9]), ...c.centreline.filter((p) => p[1] > 21)];
      c.gates[1] = 225;
    },
  };
  for (const [fault, change] of Object.entries(broken)) expect(unfair(sprint(change)), fault).toContain(fault);
});

test("things spread along a sprint reach both ends, and go round and round a lap", () => {
  const road = sprint();
  expect(road.among(-5, 11)).toEqual([0, 1, 0]);
  expect(road.among(road.length, 11)).toEqual([9, 10, 1]);
  const [i, j, t] = road.among(road.length / 2, 11);
  expect(i + (j - i) * t).toBeCloseTo(5);
});
