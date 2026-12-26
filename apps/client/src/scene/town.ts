// The pieces of a seaside town. Each function adds one piece to a batch at the current
// frame: +z faces the road, +x runs along it, y is up.

import * as THREE from "three";
import { PAINT, type Batch } from "./kit";

const cylinder = (top: number, bottom: number, h: number, sides = 7) =>
  new THREE.CylinderGeometry(top, bottom, h, sides);
const blob = (r: number, detail = 1) => new THREE.IcosahedronGeometry(r, detail);

/** A gable roof, ridge along x. */
function gable(w: number, h: number, d: number): THREE.BufferGeometry {
  const profile = new THREE.Shape();
  profile.moveTo(-d / 2, 0).lineTo(d / 2, 0).lineTo(0, h).closePath();
  const geo = new THREE.ExtrudeGeometry(profile, { depth: w, bevelEnabled: false });
  return geo.translate(0, 0, -w / 2).rotateY(Math.PI / 2);
}

function awning(batch: Batch, w: number, y: number, z: number, paint: string): void {
  const stripes = Math.max(3, Math.round(w / 0.55));
  for (let i = 0; i < stripes; i++) {
    batch.box(w / stripes, 0.07, 1.5, i % 2 ? PAINT.white : paint, {
      at: [((i + 0.5) / stripes - 0.5) * w, y, z + 0.7],
      turn: [0.42, 0, 0],
    });
  }
}

export function shop(batch: Batch, w: number, h: number, wall: string, trim: string): void {
  const d = 6;
  batch.box(w, h, d, wall, { at: [0, h / 2, -d / 2] });
  batch.box(w + 0.3, 1.25, 0.35, wall, { at: [0, h + 0.45, 0] }); // parapet the sign hangs on
  batch.box(w + 0.6, 0.18, 0.6, PAINT.white, { at: [0, h + 1.1, 0] });
  batch.box(w * 0.5, 1.5, 0.12, PAINT.glass, { at: [-w * 0.16, 1.55, 0.05] });
  batch.box(w * 0.54, 0.14, 0.2, PAINT.white, { at: [-w * 0.16, 0.74, 0.08] });
  batch.box(1.05, 2.2, 0.12, trim, { at: [w * 0.3, 1.1, 0.05] });
  batch.box(0.6, 0.8, 0.14, PAINT.glass, { at: [w * 0.3, 1.6, 0.07] });
  awning(batch, w * 0.96, h - 0.35, 0, trim);
  batch.box(w, 0.12, 3, "#cfc3ad", { at: [0, 0.06, 1.5] }); // footpath
}

export function house(batch: Batch, w: number, wall: string, roof: string): void {
  const h = 2.8;
  const d = 6.5;
  batch.box(w, h, d, wall, { at: [0, h / 2 + 0.4, -d / 2] });
  batch.add(gable(w + 0.9, 1.9, d + 1), roof, { at: [0, h + 0.4, -d / 2] });
  batch.box(w + 0.6, 0.14, 2, roof, { at: [0, h - 0.05, 0.95], turn: [0.14, 0, 0] }); // verandah
  batch.box(w, 0.4, 1.9, PAINT.timber, { at: [0, 0.2, 0.9] });
  for (const x of [-0.5, -0.17, 0.17, 0.5]) {
    batch.box(0.13, 2.4, 0.13, PAINT.white, { at: [x * w, 1.5, 1.75] });
  }
  batch.box(1, 2, 0.1, PAINT.teal, { at: [0, 1.4, 0.04] });
  for (const x of [-0.31, 0.31]) {
    batch.box(1.3, 1.1, 0.1, PAINT.glass, { at: [x * w, 1.8, 0.04] });
    batch.box(1.5, 0.12, 0.16, PAINT.white, { at: [x * w, 1.2, 0.06] });
  }
}

export function norfolkPine(batch: Batch, h: number): void {
  batch.add(cylinder(0.12, 0.3, h, 6), PAINT.bark, { at: [0, h / 2, 0] });
  const tiers = Math.round(h / 1.25);
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const r = (1 - t) * h * 0.2 + 0.35;
    batch.add(new THREE.ConeGeometry(r, 0.95, 8), i % 2 ? PAINT.pine : "#61795a", {
      at: [0, h * (0.2 + 0.8 * t) + 0.4, 0],
      turn: [0, i * 0.7, 0],
    });
  }
}

export function gumTree(batch: Batch, h: number, leaf: string = PAINT.scrub): void {
  batch.add(cylinder(0.16, 0.34, h * 0.75, 6), "#b59c80", { at: [0, h * 0.37, 0], turn: [0, 0, 0.09] });
  batch.add(cylinder(0.08, 0.15, h * 0.4, 5), "#b59c80", { at: [0.5, h * 0.6, 0], turn: [0, 0, -0.75] });
  const r = h * 0.24;
  batch.add(blob(r * 1.1), leaf, { at: [-0.4, h * 0.88, 0], scale: [1.25, 0.72, 1.15] });
  batch.add(blob(r * 0.85), leaf, { at: [h * 0.24, h * 0.76, 0.3], scale: [1.2, 0.7, 1.1] });
  batch.add(blob(r * 0.75), leaf, { at: [-h * 0.2, h * 0.7, -0.5], scale: [1.2, 0.7, 1.2] });
}

export function bush(batch: Batch, r: number, leaf: string = PAINT.grassDark): void {
  batch.add(blob(r), leaf, { at: [0, r * 0.45, 0], scale: [1.25, 0.8, 1] });
  batch.add(blob(r * 0.7), leaf, { at: [r * 0.9, r * 0.35, r * 0.2], scale: [1.1, 0.8, 1] });
}

export function tuft(batch: Batch, r: number): void {
  for (let i = 0; i < 4; i++) {
    batch.add(new THREE.ConeGeometry(0.07, r, 3), i % 2 ? PAINT.grass : PAINT.grassDark, {
      at: [Math.cos(i * 1.7) * 0.13, r * 0.42, Math.sin(i * 1.7) * 0.13],
      turn: [Math.sin(i * 1.7) * 0.45, 0, -Math.cos(i * 1.7) * 0.45],
    });
  }
}

/** The landmark: a blue and white van on the sand, giant cup of chips on the roof. */
export function chipVan(batch: Batch): void {
  batch.box(5.4, 1.15, 2.4, PAINT.blue, { at: [0, 1.05, 0] });
  batch.box(5.4, 1.35, 2.4, PAINT.white, { at: [0, 2.3, 0] });
  batch.box(5.6, 0.16, 2.6, PAINT.white, { at: [0, 3.05, 0] });
  batch.box(0.9, 1.1, 2.2, PAINT.blue, { at: [3.05, 1.05, 0] });
  batch.box(0.5, 0.95, 2, PAINT.glass, { at: [2.75, 2.05, 0], turn: [0, 0, 0.22] });
  batch.box(3, 1.1, 0.1, "#6b4a34", { at: [-0.5, 2.25, 1.2] }); // serving hatch
  batch.box(3.3, 0.12, 0.55, PAINT.timber, { at: [-0.5, 1.65, 1.42] });
  batch.within({ at: [-0.5, 0, 0] }, () => awning(batch, 3.4, 2.95, 1.1, PAINT.red));
  for (const [x, z] of [[-1.7, 1.1], [1.9, 1.1], [-1.7, -1.1], [1.9, -1.1]] as const) {
    batch.add(cylinder(0.48, 0.48, 0.3, 10), PAINT.rubber, { at: [x, 0.48, z], turn: [Math.PI / 2, 0, 0] });
    batch.add(cylinder(0.22, 0.22, 0.34, 8), PAINT.white, { at: [x, 0.48, z], turn: [Math.PI / 2, 0, 0] });
  }
  batch.within({ at: [-1.2, 3.1, 0], turn: [0, 0, 0.06] }, () => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      batch.box(0.6, 1.5, 0.09, i % 2 ? PAINT.white : PAINT.red, {
        at: [Math.sin(a) * 0.66, 0.75, Math.cos(a) * 0.66],
        turn: [0, a, 0],
      });
    }
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      const r = 0.13 * Math.sqrt(i);
      batch.box(0.19, 1.3 + (i % 3) * 0.28, 0.19, i % 2 ? "#eebf55" : "#e3a93e", {
        at: [Math.cos(a) * r, 1.6, Math.sin(a) * r],
        turn: [Math.sin(a) * 0.3, a, -Math.cos(a) * 0.3],
      });
    }
  });
}

export function picnicTable(batch: Batch): void {
  batch.box(2, 0.1, 0.9, PAINT.timber, { at: [0, 0.8, 0] });
  for (const z of [-0.8, 0.8]) batch.box(2, 0.09, 0.32, PAINT.timber, { at: [0, 0.48, z] });
  for (const x of [-0.7, 0.7]) batch.box(0.12, 0.8, 1.5, PAINT.timberDark, { at: [x, 0.4, 0] });
}

export function lighthouse(batch: Batch): void {
  batch.add(cylinder(2, 3, 15, 12), PAINT.white, { at: [0, 7.5, 0] });
  batch.add(cylinder(2.7, 2.7, 0.5, 12), PAINT.red, { at: [0, 15.2, 0] });
  batch.add(cylinder(1.4, 1.4, 2.2, 10), PAINT.glass, { at: [0, 16.5, 0] });
  batch.add(new THREE.ConeGeometry(2, 1.8, 12), PAINT.red, { at: [0, 18.5, 0] });
  batch.box(7, 3, 5, PAINT.white, { at: [7, 1.5, 0] });
  batch.add(gable(7.6, 2, 6), PAINT.rust, { at: [7, 3, 0] });
}

export function sailboat(batch: Batch, hull: string): void {
  batch.add(blob(1, 1), hull, { at: [0, 0.35, 0], scale: [3.2, 0.7, 1.05] });
  batch.box(4.6, 0.14, 1.3, PAINT.white, { at: [0, 0.85, 0] });
  batch.box(1.6, 0.6, 1, PAINT.white, { at: [-0.3, 1.15, 0] });
  batch.add(cylinder(0.05, 0.08, 7.5, 5), PAINT.timberDark, { at: [0.4, 4.5, 0] });
  batch.box(2.6, 0.24, 0.24, PAINT.cream, { at: [-0.9, 1.9, 0] });
}

export function jetty(batch: Batch, length: number): void {
  batch.box(3, 0.2, length, PAINT.timber, { at: [0, 0.9, length / 2] });
  for (let z = 2; z < length; z += 5) {
    for (const x of [-1.35, 1.35]) {
      batch.add(cylinder(0.17, 0.2, 3.6, 6), PAINT.timberDark, { at: [x, 0, z] });
    }
  }
}

/** Simple onlooker for the fences. Painted pale so each one can be tinted its own colour. */
export function onlooker(batch: Batch): void {
  batch.add(blob(0.36, 1), "#ffffff", { at: [0, 0.55, 0], scale: [0.9, 1.4, 0.8] });
  batch.add(blob(0.33, 1), "#ffffff", { at: [0, 1.2, 0.06] });
  batch.add(blob(0.19, 1), "#fff8ec", { at: [0, 1.1, 0.36], scale: [1, 0.8, 1.1] });
  batch.add(blob(0.075, 1), "#2b2523", { at: [0, 1.17, 0.57] });
  for (const x of [-1, 1]) {
    batch.add(blob(0.05, 1), "#2b2523", { at: [x * 0.13, 1.29, 0.35] });
    batch.add(blob(0.2, 1), "#b89c84", { at: [x * 0.33, 1.13, 0], scale: [0.42, 1.25, 0.8], turn: [0, 0, x * 0.2] });
    batch.add(blob(0.11, 1), "#ffffff", { at: [x * 0.17, 0.92, 0.38] });
  }
}
