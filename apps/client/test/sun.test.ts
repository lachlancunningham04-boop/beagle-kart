import { afterEach, expect, it } from "vitest";
import { sun, turnSun } from "../src/scene/sun";

afterEach(() => {
  turnSun(0, Infinity);
  turnSun(0, Infinity);
});

it("moves the sun once, behind a cloud, and lets the cloud go by", () => {
  const before = sun.way.value.clone();
  const moves: number[] = [];
  let cloudiest = 0;
  for (let i = 0; i < 240; i++) {
    if (turnSun(1, 1 / 60)) moves.push(sun.cloud.value);
    cloudiest = Math.max(cloudiest, sun.cloud.value);
  }
  expect(moves).toEqual([1]);
  expect(cloudiest).toBe(1);
  expect(sun.cloud.value).toBe(0);
  expect(sun.way.value.y).toBeLessThan(before.y);
});

it("stays put when the hour does", () => {
  for (let i = 0; i < 60; i++) expect(turnSun(0, 1 / 60)).toBe(false);
  expect(sun.cloud.value).toBe(0);
});
