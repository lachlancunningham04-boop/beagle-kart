import { type CourseFile, courseFingerprint } from "@beagle/protocol";

/** A small sprint for tests: 80 m east, a 30 m radius right-hander, 80 m south. */
function testCourse(): CourseFile {
  const line: Array<[number, number, number]> = [];
  for (let x = 0; x < 80; x += 2) line.push([x, 0, 10]);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * (Math.PI / 2);
    line.push([80 + 30 * Math.sin(a), -30 + 30 * Math.cos(a), 10]);
  }
  for (let y = 0; y <= 80; y += 2) line.push([110, -30 - y, 10]);

  const path: Array<[number, number]> = [];
  for (let x = 30; x <= 70; x += 2) path.push([x, 2]);

  const course = {
    id: "test-bend",
    name: "Test bend",
    closed: false,
    laps: 1,
    centreline: line,
    barriers: [],
    gates: [10, 180],
    scentLines: [{ width: 3, path }],
    grid: [
      [6, 2, 0],
      [6, -2, 0],
    ] as Array<[number, number, number]>,
  };
  return { ...course, fingerprint: courseFingerprint(course) };
}

export const course = testCourse();
