import * as THREE from "three";
import { LANDMARKS, type Famed } from "@beagle/town";
import { expect, test } from "vitest";
import { Batch } from "../src/scene/kit";
import { MODELS } from "../src/scene/landmarks";

test.each(Object.keys(MODELS) as Famed[])("%s is about as tall as the real one, and light to draw", (what) => {
  const batch = new Batch(1);
  MODELS[what](batch, () => true);
  const shape = batch.geometry();
  const { min, max } = new THREE.Box3().setFromBufferAttribute(shape.getAttribute("position") as THREE.BufferAttribute);
  expect(max.y / LANDMARKS[what].high).toBeGreaterThan(0.8); // the Tasman Bridge counts its lamps, and ours has none
  expect(max.y / LANDMARKS[what].high).toBeLessThan(1.25); // flagpoles
  expect(min.y).toBeLessThan(-5); // so a slope can't leave it in the air
  expect(shape.getAttribute("position").count / 3).toBeLessThan(20_000);
  expect([...shape.getAttribute("position").array, ...shape.getAttribute("normal").array].every(Number.isFinite)).toBe(true);
});
