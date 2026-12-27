// The pieces of a seaside town. Each function adds one piece to a batch at the current
// frame: +z faces the road, +x runs along it, y is up. Everything is a bit fat and rounded.

import * as THREE from "three";
import { PAINT, type Batch } from "./kit";

const cylinder = (top: number, bottom: number, h: number, sides = 10) =>
  new THREE.CylinderGeometry(top, bottom, h, sides);
const blob = (r: number, detail = 1) => new THREE.IcosahedronGeometry(r, detail);

/** A gable roof, ridge along x, edges puffed out. */
function gable(w: number, h: number, d: number): THREE.BufferGeometry {
  const profile = new THREE.Shape();
  profile.moveTo(-d / 2, 0).lineTo(d / 2, 0).lineTo(0, h).closePath();
  const puff = 0.16;
  const geo = new THREE.ExtrudeGeometry(profile, {
    depth: w - puff * 2,
    bevelThickness: puff,
    bevelSize: puff,
    bevelSegments: 2,
  });
  return geo.translate(0, 0, puff - w / 2).rotateY(Math.PI / 2);
}

/** Striped, with a scalloped front edge. */
function awning(batch: Batch, w: number, y: number, z: number, paint: string): void {
  const stripes = Math.max(3, Math.round(w / 0.8)) | 1;
  const wide = w / stripes;
  batch.within({ at: [0, y, z], turn: [0.46, 0, 0] }, () => {
    for (let i = 0; i < stripes; i++) {
      const x = ((i + 0.5) / stripes - 0.5) * w;
      const colour = i % 2 ? PAINT.white : paint;
      batch.box(wide, 0.12, 1.5, colour, { at: [x, 0, 0.7] });
      batch.add(cylinder(wide / 2, wide / 2, 0.12, 8), colour, { at: [x, 0, 1.45] });
    }
  });
}

export function shop(batch: Batch, w: number, h: number, wall: string, trim: string): void {
  const d = 6;
  batch.soft(w, h, d, wall, { at: [0, h / 2, -d / 2], skin: "plaster" }, 0.3);
  batch.soft(w + 0.35, 1.5, 0.5, trim, { at: [0, h + 0.5, 0] }, 0.25); // the sign hangs on this
  batch.box(w + 0.7, 0.3, 0.75, PAINT.white, { at: [0, h + 1.25, 0] });
  batch.box(w * 0.54, 1.75, 0.2, PAINT.white, { at: [-w * 0.16, 1.55, 0.03] });
  batch.box(w * 0.48, 1.45, 0.24, PAINT.white, { at: [-w * 0.16, 1.55, 0.06], skin: "glass" });
  batch.box(1.35, 2.45, 0.2, PAINT.white, { at: [w * 0.3, 1.2, 0.03] });
  batch.soft(1.08, 2.2, 0.26, trim, { at: [w * 0.3, 1.1, 0.06] });
  batch.box(0.7, 0.9, 0.3, PAINT.white, { at: [w * 0.3, 1.55, 0.08], skin: "glass" });
  batch.add(blob(0.08, 0), PAINT.mustard, { at: [w * 0.3 - 0.38, 1, 0.24] });
  awning(batch, w * 0.96, h - 0.3, 0, trim);
  batch.box(w + 1, 0.12, 3, PAINT.white, { at: [0, 0.06, 1.5], skin: "paver" });
}

/** The potted bushes either side of a shop. */
export function pots(batch: Batch, w: number): void {
  for (const x of [-w * 0.42, w * 0.46]) {
    batch.add(cylinder(0.36, 0.26, 0.55, 12), PAINT.terracotta, { at: [x, 0.38, 0.85] });
    batch.add(blob(0.48, 2), PAINT.grassDark, { at: [x, 0.95, 0.85], skin: "leaf" });
    for (let i = 0; i < 5; i++) {
      const a = i * 1.9;
      batch.add(blob(0.09, 0), i % 2 ? PAINT.white : PAINT.pink, {
        at: [x + Math.cos(a) * 0.34, 1.05 + 0.2 * Math.sin(i * 2.3), 0.85 + Math.abs(Math.sin(a)) * 0.38],
      });
    }
  }
}

export function house(batch: Batch, w: number, wall: string, roof: string): void {
  const h = 2.9;
  const d = 6.5;
  batch.soft(w, h, d, wall, { at: [0, h / 2 + 0.4, -d / 2], skin: "board" }, 0.25);
  batch.add(gable(w + 0.8, 2.3, d + 0.7), roof, { at: [0, h + 0.4, -d / 2], skin: "roof" });
  batch.box(w + 0.7, 0.22, 2.2, roof, { at: [0, h + 0.02, 0.95], turn: [0.16, 0, 0], skin: "roof" }); // verandah
  batch.box(w + 0.2, 0.42, 2, PAINT.timber, { at: [0, 0.2, 0.9], skin: "plank" });
  for (const x of [-0.48, -0.17, 0.17, 0.48]) {
    batch.add(cylinder(0.1, 0.1, 2.5, 6), PAINT.white, { at: [x * w, 1.5, 1.7] });
  }
  batch.box(1.1, 2.1, 0.2, PAINT.red, { at: [0, 1.45, 0] });
  for (const x of [-0.31, 0.31]) {
    batch.box(1.65, 1.45, 0.16, PAINT.white, { at: [x * w, 1.85, 0.02] });
    batch.box(1.35, 1.15, 0.2, PAINT.white, { at: [x * w, 1.85, 0.05], skin: "glass" });
  }
  batch.box(0.7, 1.5, 0.7, PAINT.white, { at: [w * 0.28, h + 2, -d * 0.62] });
}

/** Tiers of soft green pillows. */
export function norfolkPine(batch: Batch, h: number): void {
  batch.add(cylinder(0.14, 0.32, h, 8), PAINT.bark, { at: [0, h / 2, 0], skin: "bark" });
  const tiers = Math.round(h / 1.35);
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const r = (1 - t) * h * 0.2 + 0.4;
    batch.add(new THREE.SphereGeometry(1, 10, 6), i % 2 ? PAINT.pine : "#2cb066", {
      at: [0, h * (0.22 + 0.8 * t) + 0.3, 0],
      turn: [0, i * 0.7, 0],
      scale: [r, 0.46 + r * 0.08, r],
      skin: "leaf",
    });
  }
}

export function gumTree(batch: Batch, h: number, leaf: string = PAINT.scrub): void {
  batch.add(cylinder(0.2, 0.42, h * 0.75, 8), PAINT.bark, { at: [0, h * 0.37, 0], turn: [0, 0, 0.09], skin: "bark" });
  batch.add(cylinder(0.1, 0.18, h * 0.4, 7), PAINT.bark, { at: [0.5, h * 0.6, 0], turn: [0, 0, -0.75], skin: "bark" });
  const r = h * 0.25;
  const puff = (size: number, x: number, y: number, z: number) =>
    batch.add(blob(r * size, size > 0.82 ? 2 : 1), leaf, { at: [x, h * y, z], scale: [1.1, 0.86, 1.1], skin: "leaf" });
  puff(1.1, -0.3, 0.9, 0);
  puff(0.85, h * 0.23, 0.76, 0.4);
  puff(0.8, -h * 0.23, 0.72, -0.4);
  puff(0.7, 0.2, 0.74, -h * 0.17);
}

/** One fat palm leaf from the crown, along +x and drooping. */
function frond(reach: number): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 7, 5);
  const position = geo.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const t = (position.getX(i) + 1) / 2;
    const across = position.getZ(i) * (0.42 - 0.2 * t);
    position.setXYZ(i, t * reach, position.getY(i) * 0.12 + t * 0.7 - t * t * 1.75 - Math.abs(across) * 0.35, across);
  }
  geo.computeVertexNormals();
  return geo;
}

export function palm(batch: Batch, h: number, bend = 0.9): void {
  const pieces = 6;
  const lean = (t: number) => bend * t * t;
  for (let i = 0; i < pieces; i++) {
    const t = (i + 0.5) / pieces;
    batch.add(cylinder(0.2 - t * 0.05, 0.25 - t * 0.05, h / pieces + 0.12, 7), PAINT.bark, {
      at: [lean(t), h * t, 0],
      turn: [0, 0, -Math.atan((2 * bend * t) / h)],
      skin: "bark",
    });
  }
  batch.within({ at: [bend, h, 0] }, () => {
    for (let i = 0; i < 9; i++) {
      const turn = (i / 9) * Math.PI * 2;
      batch.add(frond(h * 0.4 + (i % 3) * 0.3), i % 2 ? "#3cc553" : "#58d957", {
        turn: [0, turn, i % 2 ? 0.28 : -0.08],
        skin: "leaf",
      });
    }
    for (let i = 0; i < 3; i++) {
      batch.add(blob(0.2, 0), "#8a5a36", { at: [Math.cos(i * 2.1) * 0.24, -0.16, Math.sin(i * 2.1) * 0.24] });
    }
  });
}

export function bush(batch: Batch, r: number, leaf: string = PAINT.grassDark): void {
  batch.add(blob(r), leaf, { at: [0, r * 0.5, 0], scale: [1.15, 0.9, 1], skin: "leaf" });
  batch.add(blob(r * 0.7), leaf, { at: [r * 0.9, r * 0.35, r * 0.2], skin: "leaf" });
  batch.add(blob(r * 0.6), leaf, { at: [-r * 0.85, r * 0.3, r * 0.3], skin: "leaf" });
}

export function tuft(batch: Batch, r: number, [light, dark]: readonly [string, string] = [PAINT.grass, PAINT.grassDark]): void {
  for (let i = 0; i < 4; i++) {
    batch.add(new THREE.ConeGeometry(0.1, r, 4), i % 2 ? light : dark, {
      at: [Math.cos(i * 1.7) * 0.15, r * 0.42, Math.sin(i * 1.7) * 0.15],
      turn: [Math.sin(i * 1.7) * 0.45, 0, -Math.cos(i * 1.7) * 0.45],
    });
  }
}

/** Long leaves arching out of one spot. */
export function fern(batch: Batch, r: number, leaf: string): void {
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    batch.within({ turn: [0, a, 0] }, () => {
      batch.add(new THREE.ConeGeometry(0.2 * r, 1.1 * r, 4), leaf, { at: [0.36 * r, 0.42 * r, 0], turn: [0, 0, -0.75], scale: [1, 1, 0.45], skin: "leaf" });
      batch.add(new THREE.ConeGeometry(0.2 * r, 0.7 * r, 4), leaf, { at: [0.98 * r, 0.62 * r, 0], turn: [0, 0, -1.95], scale: [1, 1, 0.45], skin: "leaf" });
    });
  }
}

/** A couple of boulders, one leaning on the other. */
export function stone(batch: Batch, r: number, rock: string): void {
  batch.add(new THREE.IcosahedronGeometry(r * 0.6, 1), rock, { at: [0, r * 0.22, 0], scale: [1.2, 0.8, 1], turn: [0.3, 0.4, 0], skin: "rock" });
  batch.add(new THREE.IcosahedronGeometry(r * 0.34, 1), rock, { at: [r * 0.7, r * 0.12, r * 0.25], scale: [1, 0.8, 1.1], turn: [0, 1, 0.2], skin: "rock" });
}

/** Snow that somebody shovelled out of the way. */
export function drift(batch: Batch, r: number): void {
  batch.add(blob(r), PAINT.white, { at: [0, 0, 0], scale: [1.7, 0.42, 1.1] });
  batch.add(blob(r * 0.6), "#eef6ff", { at: [r * 1.1, 0, r * 0.3], scale: [1.4, 0.45, 1] });
}

/** A little clump of daisies and friends. */
export function flowers(batch: Batch, paint: string, random: () => number): void {
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4;
    const r = 0.22 * Math.sqrt(i) + random() * 0.1;
    const up = 0.24 + random() * 0.16;
    batch.within({ at: [Math.cos(a) * r, up, Math.sin(a) * r], turn: [0.35, a, 0] }, () => {
      batch.add(new THREE.ConeGeometry(0.17, 0.07, 6, 1, true).rotateX(Math.PI), paint);
      batch.add(new THREE.OctahedronGeometry(0.075), paint === PAINT.white ? PAINT.mustard : PAINT.white, { at: [0, 0.04, 0] });
    });
  }
}

export function umbrella(batch: Batch, paint: string, other: string = PAINT.white): void {
  batch.within({ turn: [0.12, 0, 0.1] }, () => {
    batch.add(cylinder(0.05, 0.05, 2.7, 6), PAINT.white, { at: [0, 1.3, 0] });
    for (let i = 0; i < 8; i++) {
      batch.add(new THREE.SphereGeometry(1, 3, 5, (i * Math.PI) / 4, Math.PI / 4, 0, Math.PI * 0.46), i % 2 ? other : paint, {
        at: [0, 2, 0],
        scale: [1.75, 0.85, 1.75],
      });
    }
    batch.add(cylinder(1.72, 1.6, 0.08, 16), paint, { at: [0, 2.09, 0] });
    batch.add(blob(0.12), paint, { at: [0, 2.9, 0] });
  });
}

export function deckChair(batch: Batch, paint: string): void {
  batch.soft(0.8, 0.12, 1.15, paint, { at: [0, 0.42, 0.2] });
  batch.soft(0.8, 0.12, 1.2, PAINT.white, { at: [0, 0.82, -0.75], turn: [0.85, 0, 0] });
  batch.soft(0.3, 0.13, 1.2, paint, { at: [0, 0.83, -0.75], turn: [0.85, 0, 0] });
  for (const x of [-0.42, 0.42]) {
    batch.add(cylinder(0.05, 0.05, 1.5, 6), PAINT.timber, { at: [x, 0.36, 0], turn: [Math.PI / 2 - 0.1, 0, 0] });
    for (const z of [-0.3, 0.6]) batch.add(cylinder(0.05, 0.05, 0.42, 6), PAINT.timber, { at: [x, 0.2, z] });
  }
}

export function towel(batch: Batch, paint: string): void {
  for (let i = 0; i < 5; i++) {
    batch.box(1.05, 0.06, 0.42, i % 2 ? PAINT.white : paint, { at: [0, 0.05, (i - 2) * 0.42] });
  }
}

export function beachBall(batch: Batch): void {
  const paints = [PAINT.red, PAINT.white, PAINT.blue, PAINT.white, PAINT.mustard, PAINT.white];
  paints.forEach((paint, i) =>
    batch.add(new THREE.SphereGeometry(0.42, 3, 8, (i * Math.PI) / 3, Math.PI / 3), paint, { at: [0, 0.4, 0], turn: [0.6, 0, 0.3] }),
  );
}

export function surfboard(batch: Batch, paint: string, stripe: string): void {
  batch.within({ at: [0, 1.25, 0], turn: [-0.16, 0, 0] }, () => {
    batch.add(new THREE.SphereGeometry(1, 12, 10), paint, { scale: [0.36, 1.35, 0.09] });
    batch.add(new THREE.SphereGeometry(1, 8, 10), stripe, { scale: [0.1, 1.28, 0.105] });
  });
}

/** The landmark: a blue and white van on the sand, giant cup of chips on the roof. */
export function chipVan(batch: Batch): void {
  batch.soft(5.6, 1.3, 2.5, PAINT.blue, { at: [0, 1.05, 0] }, 0.35);
  batch.soft(5.4, 1.6, 2.4, PAINT.white, { at: [0, 2.3, 0] }, 0.35);
  batch.soft(5.75, 0.3, 2.7, PAINT.blue, { at: [0, 3.1, 0] });
  batch.soft(1.2, 1.15, 2.3, PAINT.blue, { at: [2.95, 1.05, 0] }, 0.4);
  batch.soft(0.5, 0.95, 2, PAINT.white, { at: [2.7, 2.1, 0], turn: [0, 0, 0.22], skin: "glass" });
  batch.box(3, 1.1, 0.1, "#7a4a34", { at: [-0.5, 2.25, 1.2] }); // serving hatch
  batch.soft(3.3, 0.16, 0.6, PAINT.timber, { at: [-0.5, 1.65, 1.42], skin: "plank" });
  batch.within({ at: [-0.5, 0, 0] }, () => awning(batch, 3.6, 3, 1.1, PAINT.red));
  for (const z of [-1.2, 1.2]) batch.add(blob(0.2), "#fff6c4", { at: [3.45, 1.1, z * 0.6] });
  for (const [x, z] of [[-1.7, 1.15], [1.9, 1.15], [-1.7, -1.15], [1.9, -1.15]] as const) {
    batch.add(cylinder(0.52, 0.52, 0.36, 16), PAINT.rubber, { at: [x, 0.5, z], turn: [Math.PI / 2, 0, 0] });
    batch.add(cylinder(0.27, 0.27, 0.42, 14), PAINT.white, { at: [x, 0.5, z], turn: [Math.PI / 2, 0, 0] });
  }
  batch.within({ at: [-1.2, 3.2, 0], turn: [0, 0, 0.06], scale: 1.15 }, () => {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      batch.within({ turn: [0, a, 0] }, () =>
        batch.soft(0.52, 1.6, 0.16, i % 2 ? PAINT.white : PAINT.red, { at: [0, 0.8, 0.72], turn: [0.12, 0, 0] }),
      );
    }
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      const r = 0.15 * Math.sqrt(i);
      batch.soft(0.26, 1.35 + (i % 3) * 0.3, 0.26, i % 2 ? "#ffd84f" : "#ffc52f", {
        at: [Math.cos(a) * r, 1.7, Math.sin(a) * r],
        turn: [Math.sin(a) * 0.3, a, -Math.cos(a) * 0.3],
      }, 0.09);
    }
  });
}

export function picnicTable(batch: Batch): void {
  batch.soft(2.1, 0.16, 1, PAINT.timber, { at: [0, 0.8, 0], skin: "plank" });
  for (const z of [-0.85, 0.85]) batch.soft(2.1, 0.14, 0.4, PAINT.timber, { at: [0, 0.48, z], skin: "plank" });
  for (const x of [-0.7, 0.7]) batch.soft(0.18, 0.8, 1.6, PAINT.timberDark, { at: [x, 0.4, 0] });
}

export function lighthouse(batch: Batch): void {
  for (let i = 0; i < 5; i++) {
    const r = (t: number) => 3.2 - t * 1.1;
    batch.add(cylinder(r((i + 1) / 5), r(i / 5), 3, 18), i % 2 ? PAINT.red : PAINT.white, { at: [0, 1.5 + i * 3, 0] });
  }
  batch.add(cylinder(2.9, 2.6, 0.7, 18), PAINT.white, { at: [0, 15.2, 0] });
  batch.add(cylinder(1.5, 1.5, 2.2, 14), PAINT.white, { at: [0, 16.5, 0], skin: "glass" });
  batch.add(new THREE.SphereGeometry(2.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), PAINT.red, { at: [0, 17.5, 0] });
  batch.add(blob(0.4), PAINT.red, { at: [0, 19.8, 0] });
  batch.soft(7, 3.2, 5, PAINT.white, { at: [7, 1.5, 0], skin: "board" }, 0.3);
  batch.add(gable(7.6, 2.2, 6), PAINT.terracotta, { at: [7, 3, 0], skin: "roof" });
}

/** A toy yacht with two fat sails. */
export function sailboat(batch: Batch, hull: string, sail: string = PAINT.white): void {
  batch.add(new THREE.SphereGeometry(1, 14, 8), hull, { at: [0, 0.4, 0], scale: [3.1, 0.95, 1.15] });
  batch.soft(4.6, 0.3, 1.5, PAINT.white, { at: [0, 0.95, 0] });
  batch.soft(1.7, 0.75, 1.05, PAINT.white, { at: [-0.7, 1.35, 0] }, 0.25);
  batch.add(cylinder(0.07, 0.09, 7.4, 6), PAINT.timber, { at: [0.4, 4.4, 0] });
  const cloth = (reach: number, h: number, paint: string) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0).lineTo(0, h).quadraticCurveTo(reach * 0.75, h * 0.45, reach, 0).closePath();
    return batch.add(
      new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelSize: 0.05, bevelThickness: 0.08, bevelSegments: 1, curveSegments: 5 }),
      paint,
      { at: [reach < 0 ? 0.25 : 0.6, 1.9, -0.03] },
    );
  };
  cloth(-2.9, 5.6, sail);
  cloth(2, 4.8, PAINT.white);
}

export function jetty(batch: Batch, length: number): void {
  batch.soft(3.2, 0.3, length, PAINT.timber, { at: [0, 0.9, length / 2], skin: "plank" });
  for (let z = 2; z < length; z += 5) {
    for (const x of [-1.5, 1.5]) {
      batch.add(cylinder(0.2, 0.22, 3.6, 8), PAINT.timberDark, { at: [x, 0, z], skin: "bark" });
      batch.add(blob(0.27), PAINT.white, { at: [x, 1.85, z], scale: [1, 0.6, 1] });
    }
  }
}

/** An inflatable bone, drifting over the bay. Lies along x. */
export function boneBlimp(batch: Batch): void {
  batch.add(new THREE.CapsuleGeometry(2.1, 8, 8, 18), PAINT.white, { turn: [0, 0, Math.PI / 2] });
  for (const x of [-5.6, 5.6]) {
    for (const y of [-1.7, 1.7]) batch.add(new THREE.SphereGeometry(2.5, 18, 14), PAINT.white, { at: [x, y, 0] });
  }
  for (const x of [-2.4, 0, 2.4]) {
    batch.add(new THREE.TorusGeometry(2.12, 0.16, 8, 24), PAINT.red, { at: [x, 0, 0], turn: [0, Math.PI / 2, 0] });
  }
  batch.soft(3.4, 1.1, 1.4, PAINT.blue, { at: [0, -2.9, 0] }, 0.45);
  batch.soft(2.6, 0.45, 1.5, PAINT.white, { at: [0, -2.75, 0], skin: "glass" });
}

/** Simple onlooker for the fences. Painted pale so each one can be tinted its own colour. */
export function onlooker(batch: Batch): void {
  const ball = (r: number, paint: string, x: number, y: number, z: number, scale: [number, number, number] = [1, 1, 1], turn = 0) =>
    batch.add(new THREE.SphereGeometry(r, 9, 7), paint, { at: [x, y, z], scale, turn: [0, 0, turn] });
  ball(0.36, "#ffffff", 0, 0.5, 0, [1, 1.3, 0.9]);
  ball(0.44, "#ffffff", 0, 1.22, 0.04, [1.06, 0.96, 0.96]);
  ball(0.22, "#fff8ec", 0, 1.1, 0.4, [1.15, 0.8, 0.9]);
  ball(0.09, "#2b2530", 0, 1.19, 0.6, [1.2, 0.9, 0.8]);
  for (const x of [-1, 1]) {
    ball(0.075, "#2b2530", x * 0.17, 1.33, 0.4, [0.9, 1.3, 0.7]);
    ball(0.026, "#ffffff", x * 0.17 + 0.02, 1.38, 0.455);
    ball(0.23, "#b48f78", x * 0.44, 1.14, 0, [0.42, 1.3, 0.85], x * 0.22);
    ball(0.13, "#ffffff", x * 0.2, 0.9, 0.42);
  }
}

/** A second storey for a shop, set back above its sign. */
export function upstairs(batch: Batch, w: number, h: number, wall: string, trim: string): void {
  batch.soft(w - 0.3, 3, 5.4, wall, { at: [0, h + 2.4, -3.1], skin: "board" }, 0.25);
  batch.soft(w + 0.1, 0.3, 5.9, trim, { at: [0, h + 4, -3.1] });
  for (let x = 1.4 - w / 2; x < w / 2 - 1; x += 2.2) {
    batch.box(1.3, 1.5, 0.12, PAINT.white, { at: [x, h + 2.7, -0.38] });
    batch.box(1.05, 1.25, 0.16, PAINT.white, { at: [x, h + 2.7, -0.36], skin: "glass" });
  }
}

/** Holiday flats: a stack of balconies looking at the water. */
export function flats(batch: Batch, w: number, floors: number, wall: string, trim: string): void {
  const high = 2.9;
  const d = 9;
  batch.soft(w, floors * high + 0.6, d, wall, { at: [0, (floors * high) / 2 + 0.2, -d / 2], skin: "plaster" }, 0.35);
  batch.soft(w + 0.7, 0.4, d + 1.6, PAINT.white, { at: [0, floors * high + 0.6, 0.4 - d / 2] });
  batch.soft(w * 0.3, 1.5, 3, trim, { at: [w * 0.2, floors * high + 1.4, -d / 2] });
  const bays = Math.max(2, Math.round(w / 5));
  for (let floor = 0; floor < floors; floor++) {
    const y = floor * high;
    for (let i = 0; i < bays; i++) {
      const x = ((i + 0.5) / bays - 0.5) * w;
      const wide = w / bays - 0.7;
      batch.box(wide, 2.1, 0.12, PAINT.white, { at: [x, y + 1.35, 0] });
      batch.box(wide - 0.3, 1.85, 0.16, PAINT.white, { at: [x, y + 1.32, 0.02], skin: "glass" });
      if (floor === 0) continue;
      batch.box(wide + 0.3, 0.2, 1.5, PAINT.white, { at: [x, y + 0.2, 0.75] });
      batch.box(wide + 0.3, 0.75, 0.1, trim, { at: [x, y + 0.75, 1.45] });
      batch.box(wide + 0.4, 0.1, 0.2, PAINT.white, { at: [x, y + 1.15, 1.45] });
    }
  }
}

/** A house for the back streets, seen over the fence. */
export function cottage(batch: Batch, w: number, wall: string, roof: string): void {
  batch.box(w, 3, 7, wall, { at: [0, 1.4, -3.5], skin: "board" });
  batch.add(new THREE.CylinderGeometry(0.01, 1, 2.2, 4, 1).rotateY(Math.PI / 4), roof, {
    at: [0, 3.9, -3.5],
    scale: [(w + 1) * 0.72, 1, 5.8],
    skin: "roof",
  });
  batch.box(1.1, 2.1, 0.12, PAINT.red, { at: [0, 1.1, 0] });
  for (const x of [-0.31, 0.31]) {
    batch.box(1.7, 1.4, 0.1, PAINT.white, { at: [x * w, 1.6, 0] });
    batch.box(1.4, 1.1, 0.14, PAINT.white, { at: [x * w, 1.6, 0.02], skin: "glass" });
  }
}

/** A plain round tree for filling in behind. */
export function tree(batch: Batch, h: number, leaf: string): void {
  batch.add(cylinder(0.16, 0.34, h * 0.6, 5), PAINT.bark, { at: [0, h * 0.28, 0], skin: "bark" });
  batch.add(blob(h * 0.3), leaf, { at: [0, h * 0.68, 0], scale: [1.1, 0.95, 1.1], skin: "leaf" });
  batch.add(blob(h * 0.21, 0), leaf, { at: [h * 0.2, h * 0.52, h * 0.08], skin: "leaf" });
}

/** A round little hatchback, parked. Lies along x. */
export function car(batch: Batch, paint: string): void {
  batch.soft(3.5, 0.75, 1.7, paint, { at: [0, 0.75, 0] }, 0.3);
  batch.soft(2.1, 0.75, 1.5, paint, { at: [-0.25, 1.35, 0] }, 0.3);
  batch.box(1.5, 0.45, 1.54, PAINT.white, { at: [-0.25, 1.38, 0], skin: "glass" });
  batch.box(2.14, 0.42, 1.2, PAINT.white, { at: [-0.25, 1.38, 0], skin: "glass" });
  for (const x of [-1.1, 1.1]) {
    batch.add(cylinder(0.36, 0.36, 1.78, 10), PAINT.rubber, { at: [x, 0.38, 0], turn: [Math.PI / 2, 0, 0] });
  }
}

/** A real building's outline, stood up with a flat roof. `shape` runs anticlockwise. */
export function footprint(
  batch: Batch,
  shape: ReadonlyArray<readonly [number, number]>,
  floors: number,
  wall: string,
  trim: string,
  windows: boolean,
): void {
  const h = floors * 3 + 0.8;
  const outline = new THREE.Shape(shape.map(([x, y]) => new THREE.Vector2(x, y)));
  const rise = (depth: number) => new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: false }).rotateX(-Math.PI / 2);
  batch.add(rise(h + 1), wall, { at: [0, -1, 0], skin: "plaster" }); // a metre of footing for sloping ground
  batch.add(
    new THREE.ExtrudeGeometry(outline, { depth: 0.3, bevelThickness: 0.05, bevelSize: 0.35, bevelSegments: 1 }).rotateX(-Math.PI / 2),
    trim,
    { at: [0, h, 0] },
  );
  if (!windows) return;
  const [frame, glass] = [new THREE.PlaneGeometry(2.1, 1.6), new THREE.PlaneGeometry(1.8, 1.3)];
  shape.forEach(([ax, ay], i) => {
    const [bx, by] = shape[(i + 1) % shape.length]!;
    const length = Math.hypot(bx - ax, by - ay);
    const count = Math.floor(length / 3.4);
    batch.within({ at: [(ax + bx) / 2, 0, -(ay + by) / 2], turn: [0, Math.atan2(by - ay, bx - ax), 0] }, () => {
      for (let n = 0; n < count * floors; n++) {
        const at = [((n % count) + 0.5 - count / 2) * 3.4, Math.floor(n / count) * 3 + 1.7] as const;
        batch.add(frame, PAINT.white, { at: [...at, 0.05] });
        batch.add(glass, PAINT.white, { at: [...at, 0.09], skin: "glass" });
      }
    });
  });
}

/** Tied up with the sails stowed. */
export function mooredYacht(batch: Batch): void {
  batch.add(new THREE.SphereGeometry(1, 10, 6), PAINT.white, { at: [0, 0.4, 0], scale: [3.2, 0.9, 1.05] });
  batch.box(4.4, 0.22, 1.35, "#ffe9c8", { at: [-0.2, 0.98, 0] });
  batch.box(1.9, 0.6, 1, PAINT.white, { at: [0, 1.35, 0] });
  batch.add(cylinder(0.05, 0.08, 8, 5), PAINT.white, { at: [0.6, 5, 0] });
  batch.add(cylinder(0.17, 0.17, 2.9, 6), PAINT.blue, { at: [-0.9, 2.3, 0], turn: [0, 0, Math.PI / 2] });
}

export function cruiser(batch: Batch): void {
  batch.add(new THREE.SphereGeometry(1, 10, 6), PAINT.white, { at: [0.2, 0.5, 0], scale: [3.3, 0.95, 1.3] });
  batch.box(4.4, 0.5, 2, PAINT.white, { at: [-0.7, 0.95, 0] });
  batch.soft(2.6, 1.1, 1.7, PAINT.white, { at: [-0.5, 1.7, 0] }, 0.3);
  batch.box(2.64, 0.45, 1.5, PAINT.white, { at: [-0.5, 1.8, 0], skin: "glass" });
  batch.box(1.9, 0.12, 1.8, PAINT.blue, { at: [-0.9, 2.75, 0] });
  for (const z of [-0.8, 0.8]) batch.add(cylinder(0.04, 0.04, 0.6, 4), PAINT.white, { at: [-1.6, 2.45, z] });
}

/** The roundabout: a lawn, a ring of flowers and the town's pride and joy. */
export function goldenBone(batch: Batch, r: number): void {
  batch.add(cylinder(r, r + 0.15, 0.4, 32), PAINT.white, { at: [0, 0.12, 0] });
  batch.add(cylinder(r - 0.5, r - 0.5, 0.2, 32), PAINT.grass, { at: [0, 0.3, 0] });
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    batch.add(blob(0.42), [PAINT.pink, PAINT.white, PAINT.mustard][i % 3]!, { at: [Math.cos(a) * (r - 1.2), 0.55, Math.sin(a) * (r - 1.2)] });
  }
  batch.add(cylinder(1.5, 2, 1.5, 20), PAINT.white, { at: [0, 1, 0] });
  batch.add(cylinder(1.2, 1.4, 0.8, 20), PAINT.blue, { at: [0, 2.1, 0] });
  batch.within({ at: [0, 5.1, 0], turn: [0, 0, 1.1] }, () => {
    batch.add(new THREE.CapsuleGeometry(0.7, 3.2, 6, 14), PAINT.mustard, { turn: [0, 0, Math.PI / 2] });
    for (const x of [-2, 2]) for (const y of [-0.65, 0.65]) batch.add(new THREE.SphereGeometry(0.95, 14, 10), PAINT.mustard, { at: [x, y, 0] });
  });
}
