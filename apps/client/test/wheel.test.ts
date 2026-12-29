import { expect, test } from "vitest";
import { apart, spot } from "../src/wheel";

test.each([5, 6, 10])("a ring of %i has the biggest one at the front and the smallest at the back", (count) => {
  expect(spot(0, count)).toEqual({ x: 0, back: 0, size: 1, turn: 0 });
  for (let off = 0; off + 1 <= count / 2; off++) {
    expect(spot(off + 1, count).size).toBeLessThan(spot(off, count).size);
    expect(spot(off + 1, count).back).toBeGreaterThan(spot(off, count).back);
  }
  expect(spot(-1, count).x).toBeCloseTo(-spot(1, count).x);
});

test("it always turns the short way", () => {
  expect(apart(9, 0, 10)).toBe(-1);
  expect(apart(1, 0, 10)).toBe(1);
  expect(apart(0, 19, 10)).toBe(1);
  expect(apart(3, -8, 10)).toBe(1);
});
