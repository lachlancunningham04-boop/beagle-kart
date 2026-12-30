import { expect, test } from "vitest";
import { bent } from "../src/stage";

test("the floor runs back, curves up and turns into a wall", () => {
  expect(bent(0, 0)[1]).toBe(0);
  expect(bent(0, 5)[1]).toBe(0);
  const [, low, away] = bent(0, 10.5);
  const [, high, same] = bent(0, 12);
  expect(high - low).toBeCloseTo(1.5);
  expect(same).toBeCloseTo(away);
  for (let s = 0; s < 14; s += 0.1) {
    const [, y, z] = bent(0, s);
    const [, up, back] = bent(0, s + 0.1);
    expect(Math.hypot(up - y, back - z)).toBeCloseTo(0.1, 3); // no gaps or creases where the pieces join
  }
});

test("the sides come round towards you", () => {
  expect(bent(6, 12)[2]).toBeLessThan(bent(0, 12)[2]);
  expect(bent(-6, 12)[2]).toBe(bent(6, 12)[2]);
});
