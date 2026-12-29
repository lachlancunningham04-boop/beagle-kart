// A big silly thing for any town: one of the shapes in bigfood, bigbeasts, bigsea and bigbits,
// stood on something, usually wearing something, and scaled to fit the room the town kept for it.

import * as THREE from "three";
import { SPREAD, type Figure } from "@beagle/town";
import { BEASTS } from "./bigbeasts";
import { BITS } from "./bigbits";
import { FOOD } from "./bigfood";
import { SEA } from "./bigsea";
import { Clay, TAU, type Shape } from "./clay";
import { Batch, seeded } from "./kit";

export const SHAPES: Record<string, Shape> = { ...FOOD, ...BEASTS, ...SEA, ...BITS };

const DEEP = 9; // how far down it goes, so a hill can't leave it in the air
const BRIGHT = ["#f4483f", "#3aa0f2", "#ffbf2e", "#62cf45", "#ff8fb8", "#19b8ac", "#8a6fd0"];

/** What it stands on: `r` is how far out it can go and `high` how far up the top is. */
const BASES: Array<(c: Clay, r: number, high: number, look: number) => void> = [
  (c, r, high) => c.drum("#d8d2c4", [0, (high - DEEP) / 2, 0], r, r, high + DEEP, undefined, 20, "concrete"),
  (c, r, high) => {
    c.drum("#e0c8a4", [0, (high - DEEP) / 2 - 0.1, 0], r * 0.93, r * 0.97, high + DEEP, undefined, 18, "ashlar").drum("#f7e8cc", [0, high - 0.16, 0], r, r, 0.32, undefined, 18);
  },
  (c, r, high) => {
    c.drum("#c0603f", [0, (high - DEEP) / 2 - 0.1, 0], r * 0.92, r * 0.92, high + DEEP, undefined, 16, "brick").drum("#f4ead8", [0, high - 0.17, 0], r, r, 0.34, undefined, 16);
  },
  (c, r, high) => {
    c.drum("#c98a4a", [0, high - 0.2, 0], r, r, 0.4, undefined, 16, "board");
    for (let k = 0; k < 8; k++) c.drum("#a4683a", [Math.sin((k / 8) * TAU) * r * 0.86, (high - DEEP) / 2, Math.cos((k / 8) * TAU) * r * 0.86], 0.22, 0.22, high + DEEP, undefined, 7);
    c.drum("#7a5236", [0, (high - DEEP) / 2 - 0.3, 0], r * 0.7, r * 0.7, high + DEEP - 0.6, undefined, 12, "board");
  },
  (c, r, high) => {
    const next = seeded(7);
    c.drum("#a49a92", [0, (high - DEEP) / 2, 0], r * 0.82, r * 0.95, high + DEEP, undefined, 9, "rock");
    for (let k = 0; k < 9; k++) c.batch.add(new THREE.IcosahedronGeometry(1, 0), k % 2 ? "#b8aea4" : "#968c88", { at: [Math.sin((k / 9) * TAU) * r * 0.82, high * (0.15 + next() * 0.4), Math.cos((k / 9) * TAU) * r * 0.82], turn: [next() * 3, next() * 3, 0], scale: [r * 0.2, r * 0.18, r * 0.2], skin: "rock" });
  },
  (c, r, high) => {
    c.pot("#62cf45", [[r, -DEEP], [r, 0], [r * 0.95, high * 0.4], [r * 0.8, high * 0.85], [r * 0.6, high], [0, high]], undefined, undefined, 18, "meadow");
    for (let k = 0; k < 9; k++) { const a = k * 2.4; c.ball(BRIGHT[k % 7]!, [Math.sin(a) * r * 0.86, high * 0.72, Math.cos(a) * r * 0.86], 0.22); }
  },
  (c, r, high, look) => {
    // A dog bowl, upside down it'd be no use.
    const paint = BRIGHT[look % 7]!;
    c.pot(paint, [[r, -DEEP], [r, high * 0.12], [r * 0.86, high * 0.8], [r * 0.88, high], [r * 0.78, high], [r * 0.76, high * 0.86], [0, high * 0.86]], undefined, undefined, 20);
    c.drum("#a4683a", [0, high * 0.5, 0], r * 0.74, r * 0.74, high, undefined, 14);
    c.within({ at: [0, high * 0.46, r * 0.925], turn: [-0.14 * (r / Math.max(1, high)) * 0.6, 0, 0] }, () => {
      const k = Math.min(1, high * 0.3);
      c.soft("#ffffff", [0, 0, 0], [k * 2, k * 0.7, 0.2], 0.1).both((s) => c.ball("#ffffff", [s * k, k * 0.32, 0], [k * 0.42, k * 0.42, 0.14]).ball("#ffffff", [s * k, -k * 0.32, 0], [k * 0.42, k * 0.42, 0.14])); // a bone
    });
  },
  (c, r, high, look) => {
    const paint = BRIGHT[(look + 3) % 7]!;
    for (let k = 0; k < 16; k++) c.batch.add(new THREE.CylinderGeometry(r * 0.94, r * 0.94, high + DEEP, 1, 1, true, (k / 16) * TAU, TAU / 16), k % 2 ? paint : "#ffffff", { at: [0, (high - DEEP) / 2 - 0.1, 0] });
    c.drum(paint, [0, high - 0.17, 0], r, r, 0.36, undefined, 20);
  },
  (c, r, high, look) => {
    c.drum("#e8ddcf", [0, (high - DEEP) / 2, 0], r * 0.94, r * 0.94, high + DEEP, undefined, 16, "block").drum("#5fae3f", [0, high, 0], r * 0.86, r * 0.86, 0.2, undefined, 16);
    for (let k = 0; k < 22; k++) c.ball(k % 3 ? BRIGHT[(look + k) % 7]! : "#4a9a3f", [Math.sin((k / 22) * TAU) * r * 0.88, high + 0.12, Math.cos((k / 22) * TAU) * r * 0.88], [0.42, 0.46, 0.42]);
  },
  (c, r, high, look) => {
    const rows = Math.max(1, Math.round(high / 0.95));
    for (let i = 0; i < rows; i++) for (let k = 0; k < 11; k++) c.hoop(i % 2 ? BRIGHT[(look + k) % 7]! : "#3a3f4c", [Math.sin(((k + i / 2) / 11) * TAU) * r * 0.76, (i + 0.5) * (high / rows), Math.cos(((k + i / 2) / 11) * TAU) * r * 0.76], r * 0.16, r * 0.075, [Math.PI / 2, 0, 0]);
    c.drum("#8a7a6a", [0, (high - DEEP) / 2, 0], r * 0.8, r * 0.8, high + DEEP - 0.1, undefined, 14);
  },
];

/** Something to wear, for a head one across from the middle to the side, with 0 on top of it. */
const HATS: Array<(c: Clay, look: number) => void> = [
  () => undefined,
  (c) => {
    c.pot("#c99a5a", [[0, -0.22], [1.2, -0.25], [1.85, 0.02], [1.9, 0.12], [1.05, -0.05], [0.95, 0.75], [0.55, 0.98], [0, 0.86]]).pot("#5a3a28", [[1.06, -0.06], [1.04, 0.24], [0.9, 0.26]]);
  },
  (c, look) => {
    c.within({ turn: [0, 0, -0.14] }, () => {
      c.cone(BRIGHT[look % 7]!, [0, 0.85, 0], 0.85, 2, undefined).ball("#ffffff", [0, 1.95, 0], 0.27);
      for (const [y, k] of [[0.25, 0], [0.75, 1], [1.2, 2]] as const) c.hoop("#ffffff", [0, y, 0], 0.85 * (1 - (y + 0.15) / 2) + 0.02, 0.07, [Math.PI / 2, 0, k]);
    });
  },
  (c) => {
    c.pot("#ffc72e", [[0.95, -0.25], [1, 0.4], [0.9, 0.4], [0.88, -0.2]]);
    for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; c.cone("#ffc72e", [Math.sin(a) * 0.95, 0.68, Math.cos(a) * 0.95], 0.34, 0.75).ball(BRIGHT[k % 3]!, [Math.sin(a) * 0.97, 1.06, Math.cos(a) * 0.97], 0.14); }
  },
  (c, look) => {
    const paint = BRIGHT[(look + 2) % 7]!;
    c.dome(paint, [0, -0.12, 0], [1.12, 1.15, 1.12]).hoop("#ffffff", [0, -0.05, 0], 1.1, 0.22, [Math.PI / 2, 0, 0]).ball("#ffffff", [0, 1.15, 0], 0.4);
  },
  (c, look) => {
    c.dome(BRIGHT[look % 7]!, [0, -0.15, 0], [1.08, 0.85, 1.08]).drum("#ffffff", [0, 0.95, 0], 0.09, 0.09, 0.6, undefined, 6);
    c.both((s) => c.ball(BRIGHT[(look + 2) % 7]!, [s * 0.72, 1.25, 0], [0.72, 0.09, 0.26], [s * 0.35, 0, 0])).ball("#ffbf2e", [0, 1.27, 0], 0.17);
  },
  (c, look) => {
    c.drum("#ffffff", [0, 1.1, 0], 0.09, 0.11, 2.7, undefined, 6).ball("#ffbf2e", [0, 2.5, 0], 0.18).sheet(BRIGHT[look % 7]!, [[0, 0], [1.9, -0.5], [0, -1.05]], 0.1, [0.05, 2.35, 0]);
  },
  (c, look) => c.within({ at: [0, -0.2, 0], scale: 0.28 }, () => void SHAPES.beagle!(c, look)),
  (c) => {
    c.drum("#ffffff", [0, 0.2, 0], 0.9, 0.86, 0.85, undefined, 14);
    for (let k = 0; k < 6; k++) c.ball("#ffffff", [Math.sin((k / 6) * TAU) * 0.62, 0.95, Math.cos((k / 6) * TAU) * 0.62], 0.62);
    c.ball("#ffffff", [0, 1.2, 0], 0.66);
  },
  (c, look) => {
    const paint = BRIGHT[(look + 4) % 7]!;
    c.both((s) => c.ball(paint, [s * 0.75, 0.42, 0.15], [0.78, 0.56, 0.32], [0, 0, s * 0.3]).ball(paint, [s * 0.4, -0.05, 0.2], [0.24, 0.52, 0.14], [0, 0, s * 0.5])).ball("#ffffff", [0, 0.35, 0.28], [0.3, 0.32, 0.28]);
  },
];

export const box = (geo: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(geo.getAttribute("position") as THREE.BufferAttribute);

/** Puts one up, front to +z, with the ground at 0. */
export function bigThing(batch: Batch, { model, look, base, hat, high }: Figure): void {
  const lump = new Batch(1);
  const clay = new Clay(lump);
  const [x, y, z, wide] = SHAPES[model]!(clay, look);
  if (hat) clay.within({ at: [x, y, z], scale: wide * (hat === 7 ? 1.15 : 1) }, () => HATS[hat]!(clay, look));
  const geo = lump.geometry();
  const { min, max } = box(geo);
  const [long, deep] = SPREAD[model] ?? [0.95, 0.8];
  // As big as it can go. Whatever's wider than it is tall gets a taller base to make up for it.
  const low = high * (base ? 0.15 : 0.05);
  const k = Math.min((high * long * 0.97) / (max.x - min.x), (high * deep * 0.95) / (max.z - min.z), (high - low) / max.y);
  const up = Math.min(high * 0.36, high - max.y * k);
  geo.translate(-(min.x + max.x) / 2, 0, -(min.z + max.z) / 2).scale(k, k, k).translate(0, up, 0);
  batch.give(geo);
  const r = Math.min(high * 0.39, Math.max(high * 0.25, ((max.x - min.x) * k) / 2 + 0.4));
  BASES[base]!(new Clay(batch), r, up + 0.05, look);
}
