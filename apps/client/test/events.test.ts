import { Road } from "@beagle/kart";
import type { Sort, TownFile } from "@beagle/town";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { expect, test } from "vitest";
import { arch, colours, occasion, weathers } from "../src/scene/events";
import { Batch } from "../src/scene/kit";
import { bends, props } from "../src/scene/trackside";
import { SORTS } from "../src/sorts";

const road = new Road(JSON.parse(readFileSync(new URL("../../../tools/course-builder/courses/nelson-bay.json", import.meta.url), "utf8")));
const sorts = Object.keys(SORTS) as Sort[];
const town = (sort?: string) => ({ course: road.course, sort, surfaces: [], crowds: [], gates: [] }) as unknown as TownFile;
const put = (file: TownFile, glow = new Batch(1)) => props(road, file, bends(road), glow, () => true, () => false);

/** Everything lower than a kart jumps, and how far it is from the edge of the road. */
function nearest(group: THREE.Object3D, under: number): number {
  let least = Infinity;
  group.traverse((mesh) => {
    const at = (mesh as THREE.Mesh).geometry?.getAttribute("position");
    for (let i = 0; i < (at?.count ?? 0); i += 3) {
      const [x, y] = [at!.getX(i), -at!.getZ(i)];
      if (at!.getY(i) < under) least = Math.min(least, road.gap(x, y));
    }
  });
  expect(least).toBeLessThan(20); // or it never found anything
  return least;
}

test.each(sorts)("a %s race has its own things out, and none of them on the road", (sort) => {
  const plain = put(town()).stands;
  const { stands } = put(town(sort));
  const count = (g: THREE.Group) => (g.children as THREE.Mesh[]).reduce((n, m) => n + m.geometry.getAttribute("position").count, 0);
  expect(count(stands)).toBeGreaterThan(count(plain) + 1000);
  expect(nearest(stands, 4)).toBeGreaterThan(0);
});

test.each(sorts)("a %s race's arch leaves the whole road clear", (sort) => {
  const [b, glow] = [new Batch(1), new Batch(2)];
  arch(b, glow, occasion(town(sort))!, road, 60, ["#ff0000", "#ffffff"], "#ffbf2e");
  const group = b.blocks(1e6);
  group.add(...glow.blocks(1e6).children);
  expect(nearest(group, 5.5)).toBeGreaterThan(0);
});

test("no two sorts of race in a town are the same colours", () => {
  expect(new Set(sorts.map((sort) => colours(town(sort)).join())).size).toBe(sorts.length);
});

test("a race only gets weather that place has", () => {
  for (const sort of sorts) for (const kind of weathers(["sunny", "rain"], town(sort))) expect(["sunny", "rain"]).toContain(kind);
});

test("a town from before there were sorts is as it was", () => {
  for (const file of [town(), town("something new")]) {
    expect(occasion(file)).toBeUndefined();
    const { lights, floppy } = put(file);
    expect([lights, floppy]).toEqual([null, null]);
  }
});
