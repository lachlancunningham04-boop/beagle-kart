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
      batch.add(cylinder(wide / 2, wide / 2, 0.12, 12), colour, { at: [x, 0, 1.45] });
    }
  });
}

export function shop(batch: Batch, w: number, h: number, wall: string, trim: string): void {
  const d = 6;
  batch.soft(w, h, d, wall, { at: [0, h / 2, -d / 2], skin: "plaster" }, 0.3);
  batch.soft(w + 0.35, 1.5, 0.5, trim, { at: [0, h + 0.5, 0] }, 0.25); // the sign hangs on this
  batch.soft(w + 0.7, 0.3, 0.75, PAINT.white, { at: [0, h + 1.25, 0] });
  batch.soft(w * 0.54, 1.75, 0.2, PAINT.white, { at: [-w * 0.16, 1.55, 0.03] });
  batch.soft(w * 0.48, 1.45, 0.24, PAINT.white, { at: [-w * 0.16, 1.55, 0.06], skin: "glass" });
  batch.soft(1.35, 2.45, 0.2, PAINT.white, { at: [w * 0.3, 1.2, 0.03] });
  batch.soft(1.08, 2.2, 0.26, trim, { at: [w * 0.3, 1.1, 0.06] });
  batch.soft(0.7, 0.9, 0.3, PAINT.white, { at: [w * 0.3, 1.55, 0.08], skin: "glass" });
  batch.add(blob(0.08), PAINT.mustard, { at: [w * 0.3 - 0.38, 1, 0.24] });
  awning(batch, w * 0.96, h - 0.3, 0, trim);
  batch.box(w + 1, 0.12, 3, PAINT.white, { at: [0, 0.06, 1.5], skin: "paver" });
  for (const x of [-w * 0.42, w * 0.46]) {
    batch.add(cylinder(0.36, 0.26, 0.55, 12), PAINT.terracotta, { at: [x, 0.38, 0.85] });
    batch.add(blob(0.48, 2), PAINT.grassDark, { at: [x, 0.95, 0.85], skin: "leaf" });
    for (let i = 0; i < 5; i++) {
      const a = i * 1.9;
      batch.add(blob(0.09), i % 2 ? PAINT.white : PAINT.pink, {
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
  batch.soft(w + 0.7, 0.22, 2.2, roof, { at: [0, h + 0.02, 0.95], turn: [0.16, 0, 0], skin: "roof" }); // verandah
  batch.soft(w + 0.2, 0.42, 2, PAINT.timber, { at: [0, 0.2, 0.9], skin: "plank" });
  for (const x of [-0.48, -0.17, 0.17, 0.48]) {
    batch.add(cylinder(0.1, 0.1, 2.5, 8), PAINT.white, { at: [x * w, 1.5, 1.7] });
  }
  batch.soft(1.1, 2.1, 0.2, PAINT.red, { at: [0, 1.45, 0] });
  for (const x of [-0.31, 0.31]) {
    batch.soft(1.65, 1.45, 0.16, PAINT.white, { at: [x * w, 1.85, 0.02] });
    batch.soft(1.35, 1.15, 0.2, PAINT.white, { at: [x * w, 1.85, 0.05], skin: "glass" });
  }
  batch.soft(0.7, 1.5, 0.7, PAINT.white, { at: [w * 0.28, h + 2, -d * 0.62] });
}

/** Tiers of soft green pillows. */
export function norfolkPine(batch: Batch, h: number): void {
  batch.add(cylinder(0.14, 0.32, h, 8), PAINT.bark, { at: [0, h / 2, 0], skin: "bark" });
  const tiers = Math.round(h / 1.35);
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const r = (1 - t) * h * 0.2 + 0.4;
    batch.add(new THREE.SphereGeometry(1, 12, 7), i % 2 ? PAINT.pine : "#2cb066", {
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
    batch.add(blob(r * size, 2), leaf, { at: [x, h * y, z], scale: [1.1, 0.86, 1.1], skin: "leaf" });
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
      batch.add(blob(0.2), "#8a5a36", { at: [Math.cos(i * 2.1) * 0.24, -0.16, Math.sin(i * 2.1) * 0.24] });
    }
  });
}

export function bush(batch: Batch, r: number, leaf: string = PAINT.grassDark): void {
  batch.add(blob(r), leaf, { at: [0, r * 0.5, 0], scale: [1.15, 0.9, 1], skin: "leaf" });
  batch.add(blob(r * 0.7), leaf, { at: [r * 0.9, r * 0.35, r * 0.2], skin: "leaf" });
  batch.add(blob(r * 0.6), leaf, { at: [-r * 0.85, r * 0.3, r * 0.3], skin: "leaf" });
}

export function tuft(batch: Batch, r: number): void {
  for (let i = 0; i < 4; i++) {
    batch.add(new THREE.ConeGeometry(0.1, r, 4), i % 2 ? PAINT.grass : PAINT.grassDark, {
      at: [Math.cos(i * 1.7) * 0.15, r * 0.42, Math.sin(i * 1.7) * 0.15],
      turn: [Math.sin(i * 1.7) * 0.45, 0, -Math.cos(i * 1.7) * 0.45],
    });
  }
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
