import { Road } from "@beagle/kart";
import type { TownFile } from "@beagle/town";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { waves } from "../src/scene/surf";

const road = new Road(JSON.parse(readFileSync(new URL("../../../tools/course-builder/courses/nelson-bay.json", import.meta.url), "utf8")));
const town = (surfaces: TownFile["surfaces"]) => ({ surfaces }) as TownFile;

test("waves come up over the sea side of the sand and go away again", () => {
  let wide = 0;
  while (road.at(wide).width < 9) wide++;
  const surf = waves(road, town([[wide - 10, wide + 40, "sand"]]), (_, side) => side > 0)!;
  const wet = ([1, -1] as const).map((side) => {
    const p = road.edge(wide + 2, side, -0.5);
    return Array.from({ length: 60 }, (_, t) => (surf.update(t), surf.over(p.x, p.y, wide + 2)));
  });
  expect(new Set(wet[0])).toEqual(new Set([true, false]));
  expect(new Set(wet[1])).toEqual(new Set([false]));
});

test("a race with no sand in it has no waves", () => {
  expect(waves(road, town([[0, 200, "dirt"]]), () => true)).toBeNull();
});
