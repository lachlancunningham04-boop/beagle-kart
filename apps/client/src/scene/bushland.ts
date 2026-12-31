// Plants made in code, to go with the trees that came out of Blender: undergrowth, the bigger
// forest trees, dry country and farms. Each has a good model for close up and a plain one for
// further off, and there can be a couple of thousand of them.

import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Batch, PAINT } from "./kit";
import type { Look } from "./looks";
import { Cone, Drum, Lump } from "./lowpoly";
import type { Models } from "./models";

type Grow = (batch: Batch, look: Look, close: boolean) => void;

/** How far off each of the low ones is worth drawing. Anything not in here is a tree. */
export const LOW: Record<string, number> = {
  thicket: 190, bracken: 120, longgrass: 130, saltbush: 170, spinifex: 150, agave: 130, grasstree: 190, banana: 230, cane: 200, wheat: 170, vines: 190,
};

const leaf = (b: Batch, r: number, paint: string, at: [number, number, number], scale: [number, number, number] = [1, 1, 1], close = true) =>
  b.add(new Lump(r, close ? 1 : 0), paint, { at, scale, turn: [at[0] * 2, at[2] * 3 + 0.4, 0], skin: "leaf" });

/** Blades coming up out of one spot and leaning out. */
function blades(b: Batch, n: number, paints: readonly string[], high: number, wide: number, lean: number, spread = 0.2): void {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4;
    const out = spread * Math.sqrt((i + 0.5) / n);
    const tip = lean * (0.45 + ((i * 7) % 5) / 6);
    const h = high * (0.72 + ((i * 3) % 4) * 0.1);
    b.within({ at: [Math.cos(a) * out, 0, -Math.sin(a) * out], turn: [0, a, 0] }, () => {
      b.add(new Cone(wide, h, 3, 1, true), paints[i % paints.length]!, { at: [Math.sin(tip) * h * 0.5, Math.cos(tip) * h * 0.48, 0], turn: [0, 0, -tip], scale: [0.5, 1, 1] });
    });
  }
}

/** Long flat leaves that go up, over and down again. */
function fronds(b: Batch, n: number, paint: string, at: number, long: number, wide: number, up = 0.5, bends = true): void {
  for (let i = 0; i < n; i++) {
    b.within({ at: [0, at, 0], turn: [0, (i * 6.283) / n + (i % 2) * 0.2, 0] }, () => {
      const [x, y] = [Math.cos(up) * long * 0.5, Math.sin(up) * long * 0.5];
      b.add(new Cone(wide, long * 0.62, 4), paint, { at: [x * 0.55, y * 0.6, 0], turn: [0, 0, up - Math.PI / 2 + Math.PI], scale: [0.35, 1, 1], skin: "leaf" });
      b.add(new Cone(wide, long * 0.66, 4), paint, { at: [x * 1.45, y * (bends ? 0.72 : 1.5), 0], turn: [0, 0, (bends ? -0.45 : up) - Math.PI / 2], scale: [0.35, 1, 1], skin: "leaf" });
    });
  }
}

const trunk = (b: Batch, high: number, r: number, paint: string, lean = 0, sides = 6) =>
  b.add(new Drum(r * 0.6, r, high, sides), paint, { at: [Math.sin(lean) * high * 0.5, high / 2 - 0.15, 0], turn: [0, 0, -lean], skin: "bark" });

/** Crowns in a few clumps with sky between them, the way gums have them. */
function crowns(b: Batch, paints: readonly string[], close: boolean, clumps: ReadonlyArray<readonly [x: number, y: number, z: number, r: number]>, flat = 0.62): void {
  for (const [i, [x, y, z, r]] of clumps.entries()) leaf(b, r, paints[i % paints.length]!, [x, y, z], [1.1, flat, 1], close);
}

const PLANTS: Record<string, Grow> = {
  thicket(b, { leaves }, close) {
    const paint = (i: number) => leaves[i % leaves.length]!;
    leaf(b, 1, paint(0), [0, 0.75, 0], [1.2, 1, 1.05], close);
    leaf(b, 0.75, paint(1), [1, 0.45, 0.3], [1.1, 0.9, 1], close);
    leaf(b, 0.7, paint(2), [-0.9, 0.4, 0.35], [1.1, 0.9, 1], false);
    if (close) leaf(b, 0.55, paint(1), [0.1, 0.35, -0.9], [1.3, 0.9, 1], false);
  },
  bracken(b, { leaves }, close) {
    fronds(b, close ? 7 : 4, leaves[1 % leaves.length]!, 0.05, 1.35, close ? 0.24 : 0.36, 0.75);
    if (close) fronds(b, 4, leaves[0]!, 0.1, 0.85, 0.2, 1.05);
  },
  longgrass(b, { blades: [light, dark] }, close) {
    blades(b, close ? 13 : 5, [light, dark, light], 1.05, close ? 0.09 : 0.17, 0.42, 0.5);
  },
  saltbush(b, _, close) {
    leaf(b, 0.62, "#a9b8a0", [0, 0.32, 0], [1.25, 0.75, 1.1], close);
    leaf(b, 0.42, "#bcc8ac", [0.6, 0.2, 0.25], [1.1, 0.75, 1], false);
    if (close) leaf(b, 0.36, "#96a892", [-0.55, 0.18, 0.2], [1.1, 0.8, 1], false);
  },
  spinifex(b, _, close) {
    // A dome of needles, gold on the outside.
    leaf(b, 0.5, "#b9ae5c", [0, 0.18, 0], [1.1, 0.7, 1.1], false);
    blades(b, close ? 15 : 7, ["#f3dd8e", "#dcc468", "#e9d27a"], 0.72, close ? 0.06 : 0.11, 1.05, 0.42);
  },
  agave(b, _, close) {
    blades(b, close ? 13 : 7, ["#8fb8a4", "#a5c9b4"], 1.15, 0.17, 0.95, 0.12);
  },
  grasstree(b, _, close) {
    b.add(new Drum(0.2, 0.24, 1.1, 6), "#4d4340", { at: [0, 0.5, 0], skin: "bark" });
    b.within({ at: [0, 1.02, 0] }, () => blades(b, close ? 16 : 8, ["#86a94c", "#a4bf5c", "#6f9444"], 1.15, close ? 0.045 : 0.09, 1.55, 0.1));
    b.add(new Drum(0.05, 0.07, 1.7, 5), "#c9a35c", { at: [0, 1.9, 0] });
  },
  banana(b, { leaves }, close) {
    for (const [x, z, h] of close ? ([[0, 0, 2], [0.7, 0.4, 1.4]] as const) : ([[0, 0, 2]] as const)) {
      b.within({ at: [x, 0, z], turn: [0, x * 3, 0] }, () => {
        b.add(new Drum(0.12, 0.19, h, 6), "#a9bf62", { at: [0, h / 2, 0] });
        fronds(b, close ? 6 : 5, leaves[1 % leaves.length]!, h - 0.1, 2, 0.42, 0.85);
      });
    }
    if (close) for (let i = 0; i < 3; i++) b.add(new Drum(0.17, 0.13, 0.22, 6), i % 2 ? "#ffd84a" : "#c9d84f", { at: [0.3, 1.62 - i * 0.2, 0.1] });
  },
  treefern(b, { leaves }, close) {
    trunk(b, 2.6, 0.24, "#6b4f3f");
    fronds(b, close ? 10 : 6, leaves[1 % leaves.length]!, 2.45, 2.5, close ? 0.4 : 0.55, 0.5);
    if (close) fronds(b, 5, leaves[0]!, 2.5, 1.5, 0.3, 1);
  },
  wattle(b, _, close) {
    trunk(b, 2, 0.13, "#8a6f5c", 0.1, 5);
    if (close) b.add(new Drum(0.05, 0.08, 1.4, 4), "#8a6f5c", { at: [-0.35, 1.6, 0.1], turn: [0, 0, 0.6], skin: "bark" });
    crowns(b, ["#ffd23f", "#9cb052", "#ffc62b", "#ffdc5c", "#8ca64c"], close, close ? [[0.2, 3, 0, 1.25], [-0.9, 2.4, 0.3, 0.85], [1.15, 2.4, -0.2, 0.85], [0.3, 2.3, 0.95, 0.8], [0, 2.2, -0.9, 0.75]] : [[0.1, 2.9, 0, 1.35], [-0.7, 2.3, 0.2, 1], [0.9, 2.3, 0, 1]], 0.85);
  },
  bottlebrush(b, { leaves }, close) {
    trunk(b, 1.6, 0.13, "#8a6f5c", -0.08, 5);
    crowns(b, [leaves[0]!, leaves[1 % leaves.length]!], close, [[0, 2.4, 0, 1.15], [0.75, 1.85, 0.3, 0.8], [-0.75, 1.9, -0.1, 0.85]], 0.9);
    for (let i = 0; i < (close ? 13 : 5); i++) {
      const [a, up] = [i * 2.4, 1.5 + ((i * 5) % 9) * 0.2];
      const r = 1.05 * Math.sqrt(Math.max(0.1, 1 - ((up - 2.2) / 1.3) ** 2)) + 0.25;
      b.add(new Drum(0.13, 0.15, 0.5, 5), "#f0384a", { at: [Math.cos(a) * r, up, Math.sin(a) * r], turn: [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6], scale: close ? 1 : 1.5 });
    }
  },
  banksia(b, _, close) {
    trunk(b, 1.9, 0.2, "#7a6a62", 0.22, 5);
    if (close) b.add(new Drum(0.07, 0.12, 1.6, 5), "#7a6a62", { at: [-0.2, 1.8, 0.2], turn: [0.3, 0, 0.7], skin: "bark" });
    crowns(b, ["#6f9455", "#83a862", "#5f8850"], close, [[0.6, 2.8, 0, 1.15], [-0.7, 2.6, 0.4, 0.9], [0.4, 2.2, -0.9, 0.75]], 0.75);
    for (let i = 0; i < (close ? 9 : 4); i++) {
      const a = i * 2.4;
      b.add(new Drum(0.13, 0.15, 0.42, 6), i % 3 ? "#ffb23c" : "#d98a3c", { at: [0.2 + Math.cos(a) * (1 + (i % 3) * 0.25), 2.75 + ((i * 4) % 5) * 0.17, Math.sin(a) * 1.05], scale: close ? 1 : 1.4 });
    }
  },
  ghostgum(b, _, close) {
    const white = "#fbf3ea";
    trunk(b, 5.6, 0.36, white, 0.1);
    b.add(new Drum(0.1, 0.18, 3, 5), white, { at: [-0.55, 4.6, 0.2], turn: [0.15, 0, 0.65] });
    if (close) b.add(new Drum(0.08, 0.15, 2.4, 5), white, { at: [1.4, 5, -0.4], turn: [-0.4, 0, -0.85] });
    crowns(b, ["#8fae5f", "#a4bf70", "#7f9f58"], close, close ? [[0.7, 6.9, 0, 1.55], [-1.7, 6.1, 0.4, 1.3], [2.5, 5.9, -0.7, 1.2], [0.3, 6.2, 1.3, 1]] : [[0.6, 6.8, 0, 1.7], [-1.6, 6.1, 0.3, 1.35], [2.3, 5.9, -0.5, 1.3]]);
  },
  tallgum(b, _, close) {
    // Goes up a long way before it bothers with leaves.
    trunk(b, 11.5, 0.42, "#e9dccb", 0.04, 7);
    b.add(new Drum(0.46, 0.6, 2.2, 7), "#8a6f5c", { at: [0, 0.9, 0], skin: "bark" }); // rough at the bottom
    b.add(new Drum(0.1, 0.17, 3.2, 5), "#e9dccb", { at: [-0.8, 9.4, 0], turn: [0, 0, 0.6] });
    if (close) b.add(new Drum(0.1, 0.17, 3, 5), "#e9dccb", { at: [1.3, 9, 0.5], turn: [0.3, 0, -0.75] });
    crowns(b, ["#6f9a4c", "#82ad58", "#5f8c47"], close, close ? [[0.5, 12.6, 0, 1.9], [-1.9, 11.1, 0.3, 1.5], [2.5, 10.7, 0.8, 1.45], [0.4, 11.2, -1.5, 1.3]] : [[0.4, 12.4, 0, 2.1], [-1.8, 11, 0.2, 1.6], [2.3, 10.7, 0.5, 1.6]], 0.7);
  },
  rainforest(b, { leaves }, close) {
    // Roots like walls, a vine or two, and a big flat roof of leaves.
    trunk(b, 8.4, 0.62, "#a08a78", 0, 7);
    for (let i = 0; i < (close ? 5 : 0); i++) {
      const a = i * 1.257;
      b.add(new Cone(0.95, 2.4, 4), "#94806f", { at: [Math.cos(a) * 0.62, 0.85, -Math.sin(a) * 0.62], turn: [0, a, 0], scale: [1, 1, 0.16], skin: "bark" });
    }
    const paint = [leaves[0]!, leaves[2 % leaves.length]!, leaves[1 % leaves.length]!];
    crowns(b, paint, close, close ? [[0, 9.6, 0, 2.7], [-2.3, 8.4, 0.6, 1.8], [2.4, 8.5, -0.4, 1.9], [0.3, 8.1, 2, 1.6], [0, 8.2, -2.1, 1.6]] : [[0, 9.4, 0, 3], [-2.1, 8.4, 0.3, 2], [2.2, 8.4, 0, 2]], 0.62);
    if (close) for (const [x, z] of [[-1.6, 1], [1.9, 0.5], [0.7, -1.7]] as const) b.add(new Drum(0.04, 0.04, 6, 3), "#7f9a4c", { at: [x, 5.4, z] });
  },
  cane(b, _, close) {
    // 2.4 m of one row, well over a kart's head.
    const n = close ? 6 : 3;
    for (let i = 0; i < n; i++) {
      const [x, z] = [-1.2 + ((i + 0.5) * 2.4) / n, (i % 2 ? 1 : -1) * 0.14];
      b.within({ at: [x, 0, z], turn: [0, i * 1.9, 0] }, () => {
        b.add(new Drum(0.07, 0.09, 1.5, 4), "#c9b85c", { at: [0, 0.75, 0] });
        b.within({ at: [0, 1.1, 0] }, () => blades(b, close ? 6 : 4, ["#8fd64a", "#6fc24a", "#a8e05a"], 1.75, close ? 0.12 : 0.24, 0.75, 0.1));
      });
    }
  },
  wheat(b, _, close) {
    for (let i = 0; i < (close ? 5 : 2); i++) {
      b.within({ at: [close ? -0.96 + i * 0.48 : -0.6 + i * 1.2, 0, 0], turn: [0, i, 0] }, () => blades(b, close ? 6 : 4, ["#f6d262", "#e8b945", "#ffe08a"], 0.95, close ? 0.1 : 0.24, 0.3, 0.26));
    }
  },
  vines(b, _, close) {
    b.box(0.09, 1.5, 0.09, PAINT.timber, { at: [-1.1, 0.75, 0], skin: "bark" });
    b.add(new Lump(0.75, close ? 1 : 0), "#5fae48", { at: [0, 1.15, 0], scale: [1.75, 0.68, 0.5], skin: "leaf" });
    if (!close) return;
    b.add(new Drum(0.05, 0.08, 1, 5), "#7a5f4c", { at: [0, 0.5, 0], turn: [0, 0, 0.12], skin: "bark" });
    for (const x of [-0.8, -0.1, 0.6]) b.add(new Cone(0.13, 0.34, 5), "#7b4fc0", { at: [x, 0.72, 0.28], turn: [Math.PI, 0, 0] });
  },
};

/** Whichever of them a town has, in that town's colours. */
export function bushland(look: Look, has: (kind: string) => boolean): Models["kit"] {
  const made: Models["kit"] = new Map();
  for (const [kind, grow] of Object.entries(PLANTS)) {
    if (!has(kind)) continue;
    const [near, far] = [true, false].map((close) => {
      const batch = new Batch(31);
      grow(batch, look, close);
      return mergeVertices(batch.geometry());
    }) as [THREE.BufferGeometry, THREE.BufferGeometry];
    made.set(kind, { near, far });
  }
  return made;
}
