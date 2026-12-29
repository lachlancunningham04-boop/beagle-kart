import * as THREE from "three";
import { AREAS, ELSEWHERE, LANDMARKS, OWN, SPREAD, figure, known, type Famed } from "@beagle/town";
import { expect, test } from "vitest";
import { Batch } from "../src/scene/kit";
import { MODELS, modelOf } from "../src/scene/landmarks";

const measure = (what: string) => {
  const batch = new Batch(1);
  modelOf(what)!(batch, () => true);
  const shape = batch.geometry();
  const { min, max } = new THREE.Box3().setFromBufferAttribute(shape.getAttribute("position") as THREE.BufferAttribute);
  const sound = [...shape.getAttribute("position").array, ...shape.getAttribute("normal").array].every(Number.isFinite);
  return { min, max, sound, triangles: shape.getAttribute("position").count / 3 };
};

test.each(Object.keys(MODELS) as Famed[])("%s is about as tall as the real one, and light to draw", (what) => {
  const { min, max, sound, triangles } = measure(what);
  expect(max.y / known(what).high).toBeGreaterThan(0.8); // the Tasman Bridge counts its lamps, and ours has none
  expect(max.y / known(what).high).toBeLessThan(1.25); // flagpoles
  expect(min.y).toBeLessThan(-5); // so a slope can't leave it in the air
  expect(triangles).toBeLessThan(20_000);
  expect(sound).toBe(true);
});

type Any = { as?: string; high: number; feet: Array<[number, number, number, number]> };
const shared = Object.entries(LANDMARKS as unknown as Record<string, Any>).flatMap(([name, { as, high, feet }]) => (as ? [[name, `${as}${Math.round(high)}`, feet.length === 1 ? feet[0]!.slice(2) : undefined, !feet.length] as const] : []));
const invented = [...AREAS.flatMap(([, , , , coast, inland = ""]) => [coast, inland]), ...Object.values(ELSEWHERE), ...OWN.map(([, , , model]) => model)].flatMap((names) => names.split(" ")).filter(Boolean);

test.each([...shared, ...[...new Set(invented)].map((name) => [name, `${name}01211`, undefined, false] as const)])("%s fits where the town puts it", (_, what, feet, skyline) => {
  const { model, high } = figure(what)!;
  const { min, max, sound, triangles } = measure(what);
  const [long, wide] = feet ?? (SPREAD[model] ?? [0.95, 0.8]).map((n) => n * high);
  expect(max.y / high).toBeGreaterThan(0.93);
  expect(max.y / high).toBeLessThan(1.06);
  if (!skyline && model !== "brisbanewheel") { // which only stands on its feet
    expect((max.x - min.x) / long!).toBeLessThan(1.08);
    expect((max.z - min.z) / wide!).toBeLessThan(1.08);
  }
  expect(triangles).toBeLessThan(9000);
  expect(sound).toBe(true);
});
