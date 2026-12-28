// What a town runs on, in shapes: trains, silos, power, parks and the odds and ends round them.
// Everything stands on y = 0 with its front to +z, and trains and pumps run along x.

import * as THREE from "three";
import { flag } from "./flags";
import { Batch, PAINT } from "./kit";
import { bathingbox, guardtower, oceanpool, stingernet, stingersign, swimflags } from "./seaside";

type Shape = (batch: Batch, paint: string, tint: number) => void;

const HALF = Math.PI / 2;
const STEEL = "#aeb9cc";
const CEMENT = "#dfe2ea";
const BRICKWORK = "#d9785f";
const cylinder = (top: number, bottom: number, h: number, sides = 10) => new THREE.CylinderGeometry(top, bottom, h, sides);
const blob = (r: number, detail = 1) => new THREE.IcosahedronGeometry(r, detail);

/** A straight round bar from one point to another. */
function bar(batch: Batch, a: readonly number[], b: readonly number[], r: number, paint: string, sides = 5): void {
  const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const way = to.clone().sub(from);
  const geo = cylinder(r, r, way.length(), sides);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()));
  const middle = from.add(to).multiplyScalar(0.5);
  batch.add(geo, paint, { at: [middle.x, middle.y, middle.z] });
}

// --- Railways -------------------------------------------------------------------------------

const RAIL = 0.34; // the top of a rail

function bogies(batch: Batch, at = 4.6): void {
  for (const x of [-at, at]) {
    batch.box(3, 0.4, 2.1, PAINT.rubber, { at: [x, RAIL + 0.62, 0] });
    for (const wheel of [-0.95, 0.95]) {
      batch.add(cylinder(0.46, 0.46, 1.9, 10), STEEL, { at: [x + wheel, RAIL + 0.46, 0], turn: [HALF, 0, 0] });
    }
  }
  batch.box(13.6, 0.35, 2.4, PAINT.rubber, { at: [0, RAIL + 1, 0] });
}

const engine: Shape = (batch, paint) => {
  bogies(batch);
  batch.soft(9, 2.3, 2.3, paint, { at: [-2, 2.65, 0] }, 0.35);
  batch.soft(3.6, 3, 2.9, paint, { at: [3.6, 2.95, 0] }, 0.4);
  batch.soft(1.9, 1.5, 2.5, paint, { at: [5.9, 2.15, 0] }, 0.5); // the nose
  batch.box(13.4, 0.35, 2.7, PAINT.mustard, { at: [0, 1.6, 0] });
  batch.box(0.12, 0.95, 2.3, PAINT.white, { at: [5.4, 3.62, 0], skin: "glass" });
  for (const z of [-1.46, 1.46]) batch.box(1.7, 0.85, 0.06, PAINT.white, { at: [3.6, 3.55, z], skin: "glass" });
  for (const x of [-5, -3.4, -1.8, -0.2]) for (const z of [-1.17, 1.17]) batch.box(1.1, 1.1, 0.06, PAINT.rubber, { at: [x, 2.75, z] });
  for (const x of [-4.4, -1.6]) batch.add(cylinder(0.6, 0.6, 0.3, 12), PAINT.rubber, { at: [x, 3.9, 0] });
  for (const z of [-0.7, 0.7]) batch.add(blob(0.24), PAINT.lemon, { at: [6.8, 2.45, z] });
  batch.box(0.5, 0.7, 2.7, PAINT.mustard, { at: [6.8, 1.15, 0] });
};

const carriage: Shape = (batch, paint) => {
  bogies(batch);
  batch.soft(13.9, 2.9, 2.85, PAINT.cream, { at: [0, 2.8, 0] }, 0.5);
  batch.box(13.5, 0.75, 2.9, paint, { at: [0, 1.95, 0] });
  batch.box(12.6, 0.2, 1.7, STEEL, { at: [0, 4.28, 0] });
  for (const z of [-1.45, 1.45]) {
    for (let i = 0; i < 6; i++) batch.box(1.45, 0.95, 0.06, PAINT.white, { at: [(i - 2.5) * 1.75, 3.05, z], skin: "glass" });
    for (const x of [-5.9, 5.9]) batch.box(1.05, 2, 0.08, paint, { at: [x, 2.6, z] });
  }
};

const hopper: Shape = (batch, paint) => {
  bogies(batch);
  batch.box(12.4, 1.7, 2.7, paint, { at: [0, 3.15, 0], skin: "metal" });
  // Narrower at the bottom, where the grain comes out.
  batch.add(new THREE.CylinderGeometry(1.9, 1.1, 1.2, 4, 1).rotateY(Math.PI / 4), paint, { at: [0, 1.75, 0], scale: [4.4, 1, 0.98] });
  for (let i = 0; i < 7; i++) for (const z of [-1.38, 1.38]) batch.box(0.16, 1.7, 0.1, PAINT.white, { at: [(i - 3) * 1.95, 3.15, z] });
  batch.box(12.6, 0.2, 2.85, PAINT.rubber, { at: [0, 4.05, 0] });
};

const flatcar: Shape = (batch, _, tint) => {
  bogies(batch);
  batch.box(13.8, 0.2, 2.6, PAINT.timberDark, { at: [0, 1.28, 0], skin: "plank" });
  const paints = [PAINT.red, PAINT.blue, PAINT.teal, PAINT.orange];
  const first = Math.floor(tint * 4);
  for (const [i, x] of [-3.3, 3.3].entries()) if (tint < 0.8 || i) box(batch, paints[(first + i) % 4]!, [x, 1.38, 0]);
};

function box(batch: Batch, paint: string, [x, y, z]: [number, number, number]): void {
  batch.box(6.1, 2.6, 2.44, paint, { at: [x, y + 1.3, z], skin: "metal" });
  for (const side of [-3.02, 3.02]) for (const up of [0.1, 2.5]) batch.box(0.16, 0.2, 2.5, PAINT.white, { at: [x + side, y + up, z] });
}

/** A sugar cane loco: all bonnet, with a cab at the back and a beacon on top. */
const caneloco: Shape = (batch) => {
  batch.box(6.6, 0.5, 1.7, PAINT.rubber, { at: [0, 0.75, 0] });
  for (const x of [-2, -0.65, 0.65, 2]) batch.add(cylinder(0.36, 0.36, 1.1, 10), STEEL, { at: [x, 0.62, 0], turn: [HALF, 0, 0] });
  batch.soft(4, 1.25, 1.5, "#ffd23f", { at: [1.1, 1.6, 0] }, 0.2);
  batch.soft(2.1, 2.1, 1.95, "#ffd23f", { at: [-1.9, 2, 0] }, 0.2);
  batch.box(2.5, 0.14, 2.2, "#2f8a57", { at: [-1.9, 3.1, 0] });
  batch.box(4.05, 0.3, 1.54, "#2f8a57", { at: [1.1, 1.3, 0] });
  batch.box(0.08, 0.8, 1.5, PAINT.white, { at: [-0.84, 2.45, 0], skin: "glass" });
  for (const z of [-0.99, 0.99]) batch.box(1.3, 0.8, 0.06, PAINT.white, { at: [-1.9, 2.4, z], skin: "glass" });
  for (const x of [0.2, 1, 1.8, 2.6]) for (const z of [-0.77, 0.77]) batch.box(0.5, 0.55, 0.05, PAINT.rubber, { at: [x, 1.75, z] });
  batch.add(cylinder(0.13, 0.13, 0.6, 8), PAINT.rubber, { at: [1.6, 2.4, 0] });
  batch.add(blob(0.17), PAINT.orange, { at: [-1.9, 3.3, 0] });
  batch.add(blob(0.2), PAINT.lemon, { at: [3.15, 1.8, 0] });
  batch.box(0.3, 0.6, 1.8, "#e8463c", { at: [3.35, 0.85, 0] });
};

/** A wire cage of cut cane. */
const canebin: Shape = (batch, _, tint) => {
  const [w, h, d] = [3.6, 1.5, 1.7];
  batch.box(w, 0.2, 1.3, PAINT.rubber, { at: [0, 0.8, 0] });
  for (const x of [-1, 1]) batch.add(cylinder(0.32, 0.32, 1, 8), STEEL, { at: [x, 0.58, 0], turn: [HALF, 0, 0] });
  batch.box(w - 0.12, h - 0.1, d - 0.12, "#a8894a", { at: [0, 0.95 + h / 2, 0], skin: "leaf" });
  for (let i = 0; i < 6; i++) {
    const paint = ["#c9a24e", "#8fae4a", "#7a5a78"][(i + Math.floor(tint * 3)) % 3]!;
    batch.box(1.5 + ((i * 7) % 4) * 0.3, 0.16, 0.2, paint, { at: [((i * 5) % 7) * 0.32 - 1, 0.98 + h, (i - 2.5) * 0.25], turn: [0, ((i * 3) % 5) * 0.2 - 0.4 + tint * 0.2, 0.06] });
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) batch.box(0.1, h, 0.1, STEEL, { at: [(x * w) / 2, 0.95 + h / 2, (z * d) / 2] });
  for (const z of [-1, 1]) for (const y of [0.05, h / 2, h]) batch.box(w, 0.08, 0.06, STEEL, { at: [0, 0.95 + y, (z * d) / 2] });
  for (const z of [-1, 1]) for (const x of [-0.9, 0, 0.9]) batch.box(0.06, h, 0.06, STEEL, { at: [x, 0.95 + h / 2, (z * d) / 2] });
};

/** An old drop-centre tram, with its pole up. */
const tram: Shape = (batch, paint) => {
  for (const x of [-3.9, 3.9]) {
    batch.box(2.6, 0.4, 2, PAINT.rubber, { at: [x, 0.5, 0] });
    for (const wheel of [-0.8, 0.8]) batch.add(cylinder(0.38, 0.38, 1.7, 10), STEEL, { at: [x + wheel, 0.4, 0], turn: [HALF, 0, 0] });
  }
  batch.soft(13.8, 1.35, 2.6, paint, { at: [0, 1.25, 0] }, 0.3);
  batch.box(13.3, 1.1, 2.5, PAINT.cream, { at: [0, 2.4, 0] });
  batch.box(13.5, 0.13, 2.66, PAINT.mustard, { at: [0, 1.9, 0] });
  batch.soft(14, 0.5, 2.7, PAINT.cream, { at: [0, 3.15, 0] }, 0.22);
  batch.box(9, 0.25, 1.5, STEEL, { at: [0, 3.48, 0] });
  for (const z of [-1.27, 1.27]) {
    for (const x of [-5.6, -4.2, -2.8, 2.8, 4.2, 5.6]) batch.box(1.15, 0.8, 0.06, PAINT.white, { at: [x, 2.45, z], skin: "glass" });
    for (const x of [-1.1, 1.1]) batch.box(1.5, 1.9, 0.08, "#5a4a44", { at: [x, 1.85, z] });
    batch.box(0.4, 2, 0.2, paint, { at: [0, 1.85, z] });
  }
  for (const x of [-6.68, 6.68]) {
    batch.box(0.06, 0.85, 1.9, PAINT.white, { at: [x, 2.45, 0], skin: "glass" });
    batch.add(blob(0.2), PAINT.lemon, { at: [x * 1.035, 1.4, 0] });
    batch.box(0.1, 0.32, 1.2, PAINT.navy, { at: [x * 1.02, 3.1, 0] });
  }
  bar(batch, [-0.5, 3.6, 0], [-4.6, 5.3, 0], 0.05, PAINT.rubber);
};

const container: Shape = (batch, paint) => box(batch, paint, [0, 0, 0]);

/** `side` is 1 or -1: which way along x the road is, and so the arm. */
const crossing: Shape = (batch, _, side) => {
  batch.add(cylinder(0.09, 0.11, 4), PAINT.white, { at: [0, 2, 0] });
  for (const turn of [0.75, -0.75]) batch.box(1.7, 0.26, 0.07, PAINT.white, { at: [0, 3.65, 0.13], turn: [0, 0, turn] });
  batch.box(1.5, 0.12, 0.1, PAINT.rubber, { at: [0, 2.65, 0.1] });
  for (const x of [-0.55, 0.55]) {
    batch.add(cylinder(0.32, 0.32, 0.12, 12), PAINT.rubber, { at: [x, 2.65, 0.16], turn: [HALF, 0, 0] });
    batch.add(cylinder(0.19, 0.19, 0.12, 10), PAINT.red, { at: [x, 2.65, 0.22], turn: [HALF, 0, 0] });
  }
  batch.soft(0.8, 1.1, 0.6, CEMENT, { at: [-side * 0.6, 0.55, -0.2] });
  // The boom is up, and leans out over the road a little.
  for (let i = 0; i < 6; i++) {
    const far = 0.5 + i * 0.95;
    batch.box(0.95, 0.16, 0.1, i % 2 ? PAINT.white : PAINT.red, { at: [side * (0.1 + far * 0.2), 1.1 + far * 0.98, -0.2], turn: [0, 0, side * 1.37] });
  }
};

const lights: Shape = (batch, _, side) => {
  batch.add(cylinder(0.1, 0.13, 5.4, 8), STEEL, { at: [0, 2.7, 0] });
  bar(batch, [0, 5.2, 0], [side * 2.4, 5.5, 0], 0.07, STEEL, 6);
  for (const [x, y] of [[0, 3.4], [side * 2.4, 5]] as const) {
    batch.soft(0.5, 1.35, 0.4, PAINT.rubber, { at: [x, y, 0.12] }, 0.1);
    for (const [i, paint] of [PAINT.red, PAINT.mustard, "#3ddc6a"].entries()) batch.add(blob(0.17), paint, { at: [x, y + 0.42 - i * 0.42, 0.3] });
  }
};

// --- Roundabouts and road works ---------------------------------------------------------------

/** `r` is how big it is, in metres. The bigger it is, the more the council has spent on it. */
const island: Shape = (batch, paint, r) => {
  batch.add(cylinder(r, r + 0.12, 0.6, 28), PAINT.white, { at: [0, 0, 0] });
  batch.add(cylinder(r - 0.3, r - 0.25, 0.7, 28), BRICKWORK, { at: [0, 0, 0] });
  if (r < 2) return void batch.add(new THREE.SphereGeometry(r * 0.75, 16, 8), PAINT.white, { at: [0, 0.2, 0], scale: [1, 0.35, 1] });
  const inner = r - Math.min(1.1, r * 0.3);
  const high = Math.min(1.5, 0.35 + r * 0.13);
  batch.add(new THREE.SphereGeometry(inner, 22, 10), PAINT.scrub, { at: [0, 0.2, 0], scale: [1, high / inner, 1], skin: "leaf" });
  const count = Math.round(r * 2.6);
  for (let i = 0; i < count; i++) {
    const turn = (i / count) * Math.PI * 2;
    batch.add(blob(0.34 + (i % 3) * 0.05), [PAINT.red, PAINT.mustard, PAINT.white][i % 3]!, { at: [Math.cos(turn) * inner * 0.86, 0.2 + high * 0.55, Math.sin(turn) * inner * 0.86], skin: "leaf" });
  }
  // Which way round, for anybody who has forgotten.
  const signs = r > 4 ? 4 : 3;
  for (let i = 0; i < signs; i++) {
    const turn = (i / signs) * Math.PI * 2 + 0.4;
    batch.within({ at: [Math.sin(turn) * (r - 0.5), 0.3, Math.cos(turn) * (r - 0.5)], turn: [0, turn, 0] }, () => {
      for (const x of [-0.7, 0.7]) batch.add(cylinder(0.05, 0.05, 1), STEEL, { at: [x, 0.4, -0.05] });
      batch.box(2, 0.62, 0.08, PAINT.rubber, { at: [0, 0.9, 0] });
      for (const x of [-0.62, 0, 0.62]) for (const way of [1, -1]) batch.box(0.4, 0.13, 0.05, PAINT.white, { at: [x, 0.9 + way * 0.12, 0.05], turn: [0, 0, way * 0.8] });
    });
  }
  if (r < 3.2) return;
  // Every dog in town is proud of this.
  const size = Math.min(1.9, r / 4);
  batch.within({ at: [0, 0.1 + high, 0], scale: size }, () => {
    batch.add(cylinder(0.75, 0.9, 0.35, 14), PAINT.mustard, { at: [0, 0.17, 0] });
    batch.add(cylinder(0.5, 0.55, 1.7, 14), PAINT.red, { at: [0, 1.15, 0] });
    batch.add(cylinder(0.66, 0.66, 0.2, 14), PAINT.mustard, { at: [0, 2, 0] });
    batch.add(new THREE.SphereGeometry(0.55, 14, 8), PAINT.red, { at: [0, 2.08, 0] });
    batch.add(cylinder(0.14, 0.18, 0.35, 8), PAINT.mustard, { at: [0, 2.7, 0] });
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1]] as const) batch.add(cylinder(0.26, 0.26, 0.5, 12), PAINT.mustard, { at: [x * 0.62, 1.4, z * 0.62], turn: [z * HALF, 0, x * HALF] });
  });
};

/** Red and white plastic, all the way across. `half` is how far that is each way. */
const roadclosed: Shape = (batch, _, half) => {
  const count = Math.max(1, Math.round(half));
  const long = (half * 2) / count;
  for (let i = 0; i < count; i++) {
    const x = -half + long * (i + 0.5);
    batch.soft(long * 0.94, 0.62, 0.42, i % 2 ? PAINT.white : PAINT.red, { at: [x, 0.62, 0] }, 0.1);
    batch.box(long * 0.8, 0.34, 0.66, i % 2 ? PAINT.white : PAINT.red, { at: [x, 0.17, 0] });
  }
  for (const x of [-half * 0.55, half * 0.55]) batch.add(blob(0.17), PAINT.mustard, { at: [x, 1.1, 0] });
};

/** Yellow diamonds: 0 is a hump, 1 is a crossing on top of one. */
const bumpsign: Shape = (batch, _, sort) => {
  batch.add(cylinder(0.05, 0.05, 2.7), STEEL, { at: [0, 1.35, -0.06] });
  batch.box(1.06, 1.06, 0.06, PAINT.rubber, { at: [0, 2.6, 0], turn: [0, 0, HALF / 2] });
  batch.box(0.96, 0.96, 0.07, PAINT.mustard, { at: [0, 2.6, 0.01], turn: [0, 0, HALF / 2] });
  if (sort) for (const x of [-0.28, 0, 0.28]) batch.box(0.14, 0.5, 0.05, PAINT.rubber, { at: [x, 2.6, 0.05] });
  else {
    batch.box(0.9, 0.08, 0.05, PAINT.rubber, { at: [0, 2.48, 0.05] });
    batch.add(cylinder(0.27, 0.27, 0.05, 14), PAINT.rubber, { at: [0, 2.5, 0.05], turn: [HALF, 0, 0], scale: [1, 1, 0.9] });
  }
};

// --- Silos, tanks and power -----------------------------------------------------------------

const silo: Shape = (batch) => {
  batch.add(cylinder(3.9, 3.9, 14, 20), CEMENT, { at: [0, 7, 0] });
  for (const y of [3.5, 7, 10.5]) batch.add(cylinder(3.96, 3.96, 0.25, 20), STEEL, { at: [0, y, 0] });
  batch.add(cylinder(0.9, 4.15, 1.8, 20), STEEL, { at: [0, 14.9, 0], skin: "metal" });
  batch.add(cylinder(0.7, 0.7, 0.7, 10), PAINT.mustard, { at: [0, 16.1, 0] });
  for (const x of [-0.25, 0.25]) bar(batch, [x, 0, 4.05], [x, 14.2, 4.05], 0.05, PAINT.mustard, 4);
};

const tank: Shape = (batch) => {
  batch.add(cylinder(4.9, 4.9, 5.4, 22), PAINT.white, { at: [0, 2.7, 0], skin: "metal" });
  batch.add(cylinder(0.6, 5.05, 1.1, 22), STEEL, { at: [0, 5.95, 0], skin: "metal" });
  batch.add(cylinder(4.96, 4.96, 0.5, 22), PAINT.teal, { at: [0, 4.8, 0] });
};

const watertower: Shape = (batch, paint) => {
  for (const x of [-2.2, 2.2]) for (const z of [-2.2, 2.2]) bar(batch, [x * 1.2, 0, z * 1.2], [x, 11, z], 0.2, STEEL, 6);
  for (const y of [3.7, 7.4]) for (const [x, z, w, d] of [[0, 2.4, 4.9, 0.14], [0, -2.4, 4.9, 0.14], [2.4, 0, 0.14, 4.9], [-2.4, 0, 0.14, 4.9]] as const) batch.box(w, 0.14, d, STEEL, { at: [x, y, z] });
  batch.add(cylinder(3.5, 3.5, 4, 20), paint, { at: [0, 13, 0] });
  batch.add(cylinder(3.5, 1.2, 1.3, 20), paint, { at: [0, 10.4, 0] });
  batch.add(cylinder(3.56, 3.56, 0.9, 20), PAINT.white, { at: [0, 13.2, 0] });
  batch.add(cylinder(0.3, 3.8, 1.8, 20), PAINT.white, { at: [0, 15.9, 0] });
  batch.add(cylinder(0.35, 0.35, 10, 8), STEEL, { at: [0, 5, 0] });
};

const chimney: Shape = (batch) => {
  batch.add(cylinder(0.8, 1.4, 20, 14), "#f0a583", { at: [0, 10, 0], skin: "brick" });
  for (const y of [15.4, 17.8]) batch.add(cylinder(0.98, 1.05, 1, 14), PAINT.white, { at: [0, y, 0] });
  batch.add(cylinder(1.05, 0.95, 0.6, 14), PAINT.red, { at: [0, 20, 0] });
};

const mast: Shape = (batch) => {
  for (let i = 0; i < 6; i++) {
    const [low, high] = [0.95 - i * 0.14, 0.95 - (i + 1) * 0.14];
    const paint = i % 2 ? PAINT.white : PAINT.red;
    for (let k = 0; k < 3; k++) {
      const [a, b] = [(k * 2 * Math.PI) / 3, ((k + 1) * 2 * Math.PI) / 3];
      bar(batch, [Math.cos(a) * low, i * 4, Math.sin(a) * low], [Math.cos(a) * high, i * 4 + 4, Math.sin(a) * high], 0.08, paint, 4);
      bar(batch, [Math.cos(a) * low, i * 4, Math.sin(a) * low], [Math.cos(b) * high, i * 4 + 4, Math.sin(b) * high], 0.05, paint, 4);
    }
  }
  for (const [turn, y] of [[0.4, 20], [2.5, 21.5], [4.6, 19]] as const) batch.soft(0.4, 1.8, 0.25, PAINT.white, { at: [Math.cos(turn) * 0.6, y, Math.sin(turn) * 0.6], turn: [0, -turn + HALF, 0] });
  batch.add(blob(0.25), PAINT.red, { at: [0, 24.2, 0] });
};

const PYLON_ARMS = [[17, 3.2], [14.4, 4.1], [11.8, 3.2]] as const; // height and reach

/** The line goes along x, so the arms go out along z. */
const pylon: Shape = (batch) => {
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    bar(batch, [x * 1.7, 0, z * 1.7], [x * 0.5, 11, z * 0.5], 0.12, STEEL, 4);
    bar(batch, [x * 0.5, 11, z * 0.5], [x * 0.2, 18.4, z * 0.2], 0.1, STEEL, 4);
  }
  for (const [y, low, high] of [[0, 1.7, 1.24], [4.2, 1.24, 0.85], [7.8, 0.85, 0.5]] as const) {
    const top = y ? (y > 5 ? 11 : 7.8) : 4.2;
    for (const side of [-1, 1]) for (const way of [-1, 1]) {
      bar(batch, [side * low, y, way * low], [side * high, top, -way * high], 0.06, STEEL, 4);
      bar(batch, [way * low, y, side * low], [-way * high, top, side * high], 0.06, STEEL, 4);
    }
  }
  for (const [y, reach] of PYLON_ARMS) for (const z of [-1, 1]) {
    bar(batch, [0, y + 0.4, 0], [0, y, z * reach], 0.09, STEEL, 4);
    bar(batch, [0, y - 0.5, 0], [0, y, z * reach], 0.07, STEEL, 4);
    batch.add(cylinder(0.12, 0.12, 0.7, 6), PAINT.teal, { at: [0, y - 0.35, z * reach] });
  }
};

const powerpole: Shape = (batch) => {
  batch.add(cylinder(0.15, 0.21, 8.6, 8), PAINT.timberDark, { at: [0, 4.3, 0], skin: "bark" });
  batch.box(0.14, 0.14, 2.3, PAINT.timberDark, { at: [0, 8.1, 0] });
  for (const z of [-1, 0, 1]) batch.add(cylinder(0.07, 0.09, 0.26, 6), PAINT.white, { at: [0, 8.3, z] });
};

/** Where each wire is held, across the line and up it. */
export const HELD: Record<"big" | "small", ReadonlyArray<readonly [across: number, up: number]>> = {
  big: PYLON_ARMS.flatMap(([y, reach]) => [[-reach, y - 0.7], [reach, y - 0.7]] as const),
  small: [[-1, 8.42], [0, 8.42], [1, 8.42]],
};

const transformer: Shape = (batch) => {
  batch.box(5.6, 0.3, 4.2, CEMENT, { at: [0, 0.15, 0] });
  batch.soft(2.8, 2.2, 1.7, "#8fd0b0", { at: [0, 1.4, 0] });
  for (let i = 0; i < 6; i++) batch.box(0.14, 1.6, 2.3, "#7bbf9f", { at: [(i - 2.5) * 0.42, 1.35, 0] });
  for (const x of [-0.8, 0, 0.8]) for (let k = 0; k < 3; k++) batch.add(cylinder(0.12, 0.2, 0.26, 8), PAINT.terracotta, { at: [x, 2.65 + k * 0.26, 0] });
  for (const x of [-2.4, 2.4]) {
    batch.box(0.2, 4.4, 0.2, STEEL, { at: [x, 2.3, -1.5] });
    batch.add(blob(0.2), PAINT.red, { at: [x, 4.6, -1.5] });
  }
  batch.box(5, 0.2, 0.2, STEEL, { at: [0, 4.3, -1.5] });
  batch.box(0.9, 0.7, 0.05, PAINT.mustard, { at: [-0.9, 1.5, 1.18] });
};

const lighthouse: Shape = (batch) => {
  for (let i = 0; i < 5; i++) batch.add(cylinder(2.1 - i * 0.17, 2.27 - i * 0.17, 2.8, 20), i % 2 ? PAINT.red : PAINT.white, { at: [0, 1.4 + i * 2.8, 0] });
  batch.add(cylinder(2, 1.6, 0.4, 20), PAINT.navy, { at: [0, 14.1, 0] });
  batch.add(cylinder(1.1, 1.1, 1.6, 12), PAINT.lemon, { at: [0, 15.1, 0] });
  batch.add(cylinder(0.1, 1.5, 1.2, 16), PAINT.red, { at: [0, 16.5, 0] });
  batch.box(1, 2, 0.2, PAINT.navy, { at: [0, 1, 2.2] });
};

const floodlight: Shape = (batch) => {
  batch.add(cylinder(0.12, 0.2, 13, 8), STEEL, { at: [0, 6.5, 0] });
  batch.box(2.4, 1.3, 0.16, STEEL, { at: [0, 13.2, 0], turn: [0.35, 0, 0] });
  for (const x of [-0.8, 0, 0.8]) for (const y of [-0.32, 0.32]) batch.add(cylinder(0.27, 0.27, 0.2, 10), PAINT.lemon, { at: [x, 13.2 + y, 0.2 - y * 0.35], turn: [HALF + 0.35, 0, 0] });
};

// --- By the road ----------------------------------------------------------------------------

const servo: Shape = (batch, paint) => {
  for (const x of [-3.6, 3.6]) batch.add(cylinder(0.22, 0.22, 4.6, 10), PAINT.white, { at: [x, 2.3, 0] });
  batch.soft(11, 0.9, 7, PAINT.white, { at: [0, 5, 0] }, 0.2);
  batch.box(11.1, 0.42, 7.1, paint, { at: [0, 5, 0] });
  for (const x of [-3.6, 0, 3.6]) {
    batch.soft(1.7, 0.24, 1.1, CEMENT, { at: [x, 0.12, 0] });
    if (!x) continue;
    batch.soft(0.95, 1.75, 0.6, paint, { at: [x + Math.sign(x) * -0.75, 1.1, 0] }, 0.12);
    for (const z of [-0.32, 0.32]) batch.box(0.66, 0.42, 0.05, PAINT.white, { at: [x + Math.sign(x) * -0.75, 1.5, z] });
  }
};

const shelter: Shape = (batch, paint) => {
  for (const x of [-1.9, 1.9]) for (const z of [-0.9, 0.9]) batch.box(0.14, 2.5, 0.14, PAINT.white, { at: [x, 1.25, z] });
  batch.box(3.8, 1.5, 0.08, PAINT.white, { at: [0, 1.35, -0.92], skin: "glass" });
  batch.box(4.6, 0.16, 2.8, paint, { at: [0, 2.6, 0.1], turn: [-0.12, 0, 0], skin: "metal" });
  batch.box(3, 0.12, 0.5, PAINT.timber, { at: [0, 0.55, -0.5], skin: "plank" });
  for (const x of [-1.2, 1.2]) batch.box(0.12, 0.5, 0.45, PAINT.rubber, { at: [x, 0.26, -0.5] });
};

const busstop: Shape = (batch, paint) => {
  batch.add(cylinder(0.07, 0.07, 2.9, 6), PAINT.white, { at: [0, 1.45, 0] });
  batch.add(cylinder(0.42, 0.42, 0.08, 16), paint, { at: [0, 2.75, 0.06], turn: [HALF, 0, 0] });
  batch.soft(0.46, 0.22, 0.05, PAINT.white, { at: [0, 2.75, 0.13] }, 0.02);
  batch.box(0.4, 0.55, 0.06, PAINT.white, { at: [0, 1.7, 0.09] });
};

/** How high the light is, for the glow round it. */
export const LAMP_HIGH = 3.8;

const lamp: Shape = (batch) => {
  batch.add(cylinder(0.06, 0.1, 3.6, 8), PAINT.navy, { at: [0, 1.8, 0] });
  batch.add(cylinder(0.2, 0.24, 0.3, 8), PAINT.navy, { at: [0, 0.15, 0] });
  batch.add(blob(0.3, 2), PAINT.lemon, { at: [0, LAMP_HIGH, 0] });
  batch.add(cylinder(0.05, 0.36, 0.2, 10), PAINT.navy, { at: [0, 4.1, 0] });
};

const bench: Shape = (batch) => {
  for (const z of [-0.18, 0, 0.18]) batch.box(1.9, 0.07, 0.15, PAINT.timber, { at: [0, 0.48, z] });
  for (const y of [0.72, 0.92]) batch.box(1.9, 0.15, 0.06, PAINT.timber, { at: [0, y, -0.28], turn: [-0.12, 0, 0] });
  for (const x of [-0.75, 0.75]) {
    batch.box(0.09, 0.46, 0.5, PAINT.navy, { at: [x, 0.23, 0] });
    batch.box(0.09, 0.6, 0.08, PAINT.navy, { at: [x, 0.7, -0.33], turn: [-0.12, 0, 0] });
  }
};

const bin: Shape = (batch, paint) => {
  batch.soft(0.62, 0.95, 0.66, PAINT.pine, { at: [0, 0.55, 0] }, 0.08);
  batch.soft(0.7, 0.14, 0.76, paint, { at: [0, 1.06, 0] }, 0.05);
};

const bbq: Shape = (batch) => {
  batch.box(1.9, 0.85, 0.85, "#f0a583", { at: [0, 0.43, 0], skin: "brick" });
  batch.box(2.1, 0.1, 1, STEEL, { at: [0, 0.9, 0] });
  batch.box(0.85, 0.04, 0.6, PAINT.rubber, { at: [0, 0.97, 0] });
};

const bubbler: Shape = (batch) => {
  batch.add(cylinder(0.17, 0.22, 0.85, 10), PAINT.teal, { at: [0, 0.42, 0] });
  batch.add(cylinder(0.34, 0.2, 0.18, 12), STEEL, { at: [0, 0.92, 0] });
};

const fountain: Shape = (batch) => {
  batch.add(cylinder(2, 2.1, 0.55, 20), PAINT.cream, { at: [0, 0.28, 0] });
  batch.add(cylinder(1.75, 1.75, 0.1, 20), "#46c8ee", { at: [0, 0.54, 0] });
  batch.add(cylinder(0.22, 0.32, 1.6, 10), PAINT.cream, { at: [0, 1.1, 0] });
  batch.add(cylinder(0.95, 0.3, 0.35, 16), PAINT.cream, { at: [0, 1.7, 0] });
  batch.add(cylinder(0.84, 0.84, 0.06, 16), "#46c8ee", { at: [0, 1.88, 0] });
  batch.add(blob(0.28), "#c9f2ff", { at: [0, 2.15, 0], scale: [1, 1.7, 1] });
};

const postbox: Shape = (batch) => {
  batch.soft(0.62, 1.2, 0.56, PAINT.red, { at: [0, 0.75, 0] }, 0.18);
  batch.box(0.4, 0.06, 0.05, PAINT.rubber, { at: [0, 1.08, 0.28] });
  batch.box(0.34, 0.24, 0.04, PAINT.white, { at: [0, 0.78, 0.29] });
  batch.box(0.4, 0.2, 0.4, PAINT.rubber, { at: [0, 0.1, 0] });
};

const phonebox: Shape = (batch) => {
  for (const x of [-0.44, 0.44]) for (const z of [-0.44, 0.44]) batch.box(0.1, 2.3, 0.1, PAINT.orange, { at: [x, 1.15, z] });
  batch.box(0.8, 1.7, 0.8, PAINT.white, { at: [0, 1.25, 0], skin: "glass" });
  batch.soft(1.06, 0.38, 1.06, PAINT.orange, { at: [0, 2.45, 0] }, 0.08);
};

const bikes: Shape = (batch, paint) => {
  for (const [i, x] of [-0.8, 0, 0.8].entries()) {
    batch.add(new THREE.TorusGeometry(0.4, 0.04, 5, 14, Math.PI), STEEL, { at: [x + 0.25, 0.4, 0], turn: [0, HALF, 0] });
    if (i === 1) continue;
    for (const z of [-0.5, 0.5]) batch.add(new THREE.TorusGeometry(0.32, 0.05, 5, 14), PAINT.rubber, { at: [x, 0.36, z], turn: [0, HALF, 0] });
    bar(batch, [x, 0.36, -0.5], [x, 0.8, -0.2], 0.04, i ? PAINT.white : paint);
    bar(batch, [x, 0.8, -0.2], [x, 0.8, 0.35], 0.04, i ? PAINT.white : paint);
    bar(batch, [x, 0.36, 0], [x, 0.8, 0.35], 0.04, i ? PAINT.white : paint);
    bar(batch, [x, 0.36, 0.5], [x, 1, 0.33], 0.04, i ? PAINT.white : paint);
    batch.box(0.5, 0.05, 0.05, PAINT.rubber, { at: [x, 1, 0.33] });
    batch.soft(0.16, 0.08, 0.3, PAINT.rubber, { at: [x, 0.88, -0.2] }, 0.03);
  }
};

// --- Parks ----------------------------------------------------------------------------------

const toilets: Shape = (batch, paint) => {
  batch.box(5.4, 2.6, 3.4, PAINT.cream, { at: [0, 1.3, 0], skin: "brick" });
  batch.box(6.2, 0.18, 4.3, paint, { at: [0, 2.85, 0], turn: [0.09, 0, 0], skin: "metal" });
  for (const [x, colour] of [[-1.5, PAINT.blue], [1.5, PAINT.pink]] as const) batch.box(1, 2, 0.08, colour, { at: [x, 1, 1.73] });
  batch.box(0.1, 1.8, 1.4, PAINT.white, { at: [0, 0.9, 2.3] });
};

const rotunda: Shape = (batch, paint) => {
  batch.add(cylinder(3.1, 3.3, 0.6, 8), PAINT.cream, { at: [0, 0.3, 0] });
  for (let i = 0; i < 8; i++) {
    const [a, b] = [(i * Math.PI) / 4, ((i + 1) * Math.PI) / 4];
    const at = (turn: number, r: number, y: number) => [Math.sin(turn) * r, y, Math.cos(turn) * r];
    bar(batch, at(a, 2.8, 0.6), at(a, 2.8, 3.4), 0.1, PAINT.white, 6);
    if (i !== 7) for (const y of [1.05, 1.5]) bar(batch, at(a, 2.8, y), at(b, 2.8, y), 0.05, PAINT.white, 4);
    bar(batch, at(a, 2.8, 3.35), at(b, 2.8, 3.35), 0.13, PAINT.white, 5);
  }
  batch.add(cylinder(0.5, 3.6, 1.6, 8), paint, { at: [0, 4.2, 0], skin: "roof" });
  batch.add(cylinder(0.1, 0.7, 0.8, 8), PAINT.white, { at: [0, 5.3, 0] });
};

const playset: Shape = (batch, paint, tint) => {
  const other = tint > 0.5 ? PAINT.mustard : PAINT.teal;
  for (const x of [-1, 1]) for (const z of [-1, 1]) batch.add(cylinder(0.11, 0.11, 3.2, 8), paint, { at: [x, 1.6, z] });
  batch.box(2.1, 0.16, 2.1, PAINT.timber, { at: [0, 1.45, 0], skin: "plank" });
  batch.add(new THREE.ConeGeometry(1.95, 1.3, 4).rotateY(Math.PI / 4), other, { at: [0, 3.8, 0] });
  for (const z of [-1, 1]) batch.box(1.9, 0.6, 0.1, other, { at: [0, 1.95, z] });
  // The slide, with a lip each side.
  batch.box(3.2, 0.1, 0.8, PAINT.mustard, { at: [2.35, 0.8, 0], turn: [0, 0, -0.5] });
  for (const z of [-0.42, 0.42]) batch.box(3.2, 0.3, 0.08, PAINT.red, { at: [2.35, 0.9, z], turn: [0, 0, -0.5] });
  for (let i = 0; i < 4; i++) batch.box(0.1, 0.1, 1.2, PAINT.white, { at: [-1.1 - (3 - i) * 0.16, 0.35 + i * 0.34, 0] });
  for (const z of [-0.6, 0.6]) bar(batch, [-1.75, 0, z], [-1.05, 1.6, z], 0.06, paint);
};

const swings: Shape = (batch, paint) => {
  for (const x of [-2.1, 2.1]) for (const z of [-1, 1]) bar(batch, [x, 0, z], [x, 2.7, 0], 0.08, paint, 6);
  bar(batch, [-2.2, 2.7, 0], [2.2, 2.7, 0], 0.09, paint, 6);
  for (const [x, lean] of [[-0.95, 0], [0.95, 0.5]] as const) {
    for (const side of [-0.24, 0.24]) bar(batch, [x + side, 2.7, 0], [x + side, 0.6 + lean * 0.3, lean], 0.025, STEEL, 4);
    batch.soft(0.6, 0.08, 0.28, PAINT.rubber, { at: [x, 0.6 + lean * 0.3, lean] }, 0.03);
  }
};

const goal: Shape = (batch) => {
  for (const x of [-3.6, 3.6]) {
    bar(batch, [x, 0, 0], [x, 2.4, 0], 0.08, PAINT.white, 6);
    bar(batch, [x, 2.4, 0], [x, 0, -1.6], 0.05, PAINT.white, 4);
  }
  bar(batch, [-3.6, 2.4, 0], [3.6, 2.4, 0], 0.08, PAINT.white, 6);
  for (let i = 0; i <= 6; i++) bar(batch, [i * 1.2 - 3.6, 2.4, 0], [i * 1.2 - 3.6, 0, -1.6], 0.02, STEEL, 3);
  for (const t of [0.25, 0.5, 0.75, 1]) bar(batch, [-3.6, 2.4 - 2.4 * t, -1.6 * t], [3.6, 2.4 - 2.4 * t, -1.6 * t], 0.02, STEEL, 3);
};

/** Rugby posts: an H, with pads at the bottom. */
const posts: Shape = (batch, paint) => {
  for (const x of [-2.8, 2.8]) {
    batch.add(cylinder(0.08, 0.1, 9, 8), PAINT.white, { at: [x, 4.5, 0] });
    batch.soft(0.5, 1.8, 0.5, paint, { at: [x, 0.9, 0] }, 0.18);
  }
  bar(batch, [-2.8, 3, 0], [2.8, 3, 0], 0.08, PAINT.white, 6);
};

const hoop: Shape = (batch) => {
  batch.add(cylinder(0.09, 0.12, 3.6, 8), PAINT.navy, { at: [0, 1.8, 0] });
  bar(batch, [0, 3.2, 0], [0, 3.4, 0.9], 0.06, PAINT.navy);
  batch.box(1.7, 1.1, 0.08, PAINT.white, { at: [0, 3.5, 0.95] });
  batch.box(0.6, 0.45, 0.04, PAINT.red, { at: [0, 3.35, 1.01] });
  batch.add(new THREE.TorusGeometry(0.26, 0.04, 5, 14), PAINT.orange, { at: [0, 3.05, 1.3], turn: [HALF, 0, 0] });
};

const net: Shape = (batch) => {
  for (const x of [-5.6, 5.6]) batch.add(cylinder(0.07, 0.07, 1.15, 6), PAINT.navy, { at: [x, 0.57, 0] });
  batch.box(11.2, 0.12, 0.05, PAINT.white, { at: [0, 1, 0] });
  for (const y of [0.25, 0.5, 0.75]) batch.box(11.2, 0.025, 0.02, PAINT.navy, { at: [0, y, 0] });
  for (let i = 0; i <= 22; i++) batch.box(0.025, 0.9, 0.02, PAINT.navy, { at: [i * 0.5 - 5.5, 0.52, 0] });
};

const memorial: Shape = (batch) => {
  for (const [w, y] of [[3, 0.2], [2.2, 0.55], [1.5, 1]] as const) batch.box(w, 0.42, w, CEMENT, { at: [0, y, 0] });
  batch.add(new THREE.CylinderGeometry(0.42, 0.68, 4.6, 4).rotateY(Math.PI / 4), PAINT.cream, { at: [0, 3.5, 0] });
  batch.add(new THREE.ConeGeometry(0.42, 0.6, 4).rotateY(Math.PI / 4), PAINT.cream, { at: [0, 6.1, 0] });
  batch.add(new THREE.TorusGeometry(0.38, 0.12, 6, 12), PAINT.pine, { at: [0, 0.95, 1], turn: [-0.35, 0, 0] });
  for (const [x, y] of [[-0.3, 1.1], [0.3, 0.85], [0, 1.3]] as const) batch.add(blob(0.1), PAINT.red, { at: [x, y, 1.08] });
};

const cannon: Shape = (batch) => {
  bar(batch, [0, 1, -0.7], [0, 1.45, 1.5], 0.19, PAINT.navy, 10);
  for (const x of [-0.6, 0.6]) {
    batch.add(new THREE.TorusGeometry(0.55, 0.09, 6, 14), PAINT.timberDark, { at: [x, 0.64, 0], turn: [0, HALF, 0] });
    for (const turn of [0, 1.05, 2.1]) batch.box(0.07, 1.05, 0.07, PAINT.timber, { at: [x, 0.64, 0], turn: [turn, 0, 0] });
  }
  batch.box(0.35, 0.22, 2.1, PAINT.timberDark, { at: [0, 0.55, -0.9], turn: [-0.25, 0, 0] });
};

/** What goes up on one, where we know whose flag it is. */
export const pole = (batch: Batch, name: string) => {
  batch.add(cylinder(0.05, 0.09, 8, 8), PAINT.white, { at: [0, 4, 0] });
  batch.add(blob(0.15), PAINT.mustard, { at: [0, 8.1, 0] });
  flag(batch, name, 0.08, 6.4, 1.5);
};

const flagpole: Shape = (batch, paint) => {
  batch.add(cylinder(0.05, 0.09, 8, 8), PAINT.white, { at: [0, 4, 0] });
  batch.add(blob(0.15), PAINT.mustard, { at: [0, 8.1, 0] });
  for (let i = 0; i < 4; i++) batch.box(0.56, 1.2, 0.05, i % 2 ? PAINT.white : paint, { at: [0.34 + i * 0.53, 7.2, Math.sin(i * 1.5) * 0.12], turn: [0, Math.cos(i * 1.5) * -0.3, 0] });
};

// --- Factory yards --------------------------------------------------------------------------

const pallets: Shape = (batch, _, tint) => {
  const layers = 3 + Math.floor(tint * 5);
  for (let i = 0; i < layers; i++) {
    batch.box(1.2, 0.06, 1.1, PAINT.timber, { at: [0, 0.14 + i * 0.17, 0], turn: [0, Math.sin(i * 9) * 0.05, 0] });
    for (const x of [-0.5, 0, 0.5]) batch.box(0.1, 0.1, 1.1, PAINT.timberDark, { at: [x, 0.06 + i * 0.17, 0] });
  }
  if (tint > 0.5) batch.soft(0.95, 0.7, 0.9, PAINT.cream, { at: [0, 0.55 + layers * 0.17 - 0.03, 0] }, 0.08);
};

const drums: Shape = (batch, paint) => {
  for (const [i, [x, z]] of ([[-0.35, 0], [0.35, 0.05], [0, 0.6]] as const).entries()) {
    batch.add(cylinder(0.31, 0.31, 0.95, 12), i === 1 ? PAINT.blue : paint, { at: [x, 0.48, z] });
    for (const y of [0.32, 0.64, 0.95]) batch.add(cylinder(0.33, 0.33, 0.05, 12), STEEL, { at: [x, y, z] });
  }
};

const forklift: Shape = (batch) => {
  batch.soft(1.9, 0.8, 1.15, PAINT.orange, { at: [-0.3, 0.75, 0] }, 0.18);
  batch.soft(0.5, 0.95, 1.1, PAINT.rubber, { at: [-1.1, 0.9, 0] }, 0.15);
  for (const x of [-0.95, 0.45]) for (const z of [-0.5, 0.5]) batch.box(0.09, 1.2, 0.09, PAINT.rubber, { at: [x, 1.7, z] });
  batch.box(1.6, 0.1, 1.2, PAINT.orange, { at: [-0.25, 2.32, 0] });
  for (const z of [-0.35, 0.35]) {
    batch.box(0.12, 2.3, 0.12, STEEL, { at: [0.85, 1.3, z] });
    batch.box(1.1, 0.08, 0.16, STEEL, { at: [1.4, 0.2, z] });
  }
  for (const x of [-0.95, 0.5]) for (const z of [-0.55, 0.55]) batch.add(cylinder(0.32, 0.32, 0.26, 12), PAINT.rubber, { at: [x, 0.32, z], turn: [HALF, 0, 0] });
};

const skip: Shape = (batch, paint) => {
  batch.add(new THREE.CylinderGeometry(Math.SQRT2 / 2, Math.SQRT2 / 2.9, 1.4, 4).rotateY(Math.PI / 4), paint, { at: [0, 0.75, 0], scale: [3.6, 1, 1.9] });
  batch.box(3.3, 0.1, 1.6, PAINT.rubber, { at: [0, 1.42, 0] });
  for (const [x, z, r] of [[-0.8, 0.1, 0.5], [0.3, -0.2, 0.6], [1, 0.2, 0.4]] as const) batch.add(blob(r, 0), PAINT.timberDark, { at: [x, 1.4, z], scale: [1, 0.6, 1] });
};

const trolleys: Shape = (batch) => {
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 0.42;
    batch.box(0.6, 0.5, 0.8, STEEL, { at: [0, 0.75, z], skin: "glass" });
    batch.box(0.66, 0.07, 0.07, PAINT.red, { at: [0, 1.08, z - 0.45] });
    for (const x of [-0.25, 0.25]) batch.add(blob(0.09, 0), PAINT.rubber, { at: [x, 0.1, z] });
  }
  for (const x of [-0.6, 0.6]) bar(batch, [x, 0.9, -1.4], [x, 0.9, 1.4], 0.04, PAINT.mustard);
  for (const x of [-0.6, 0.6]) for (const z of [-1.4, 1.4]) bar(batch, [x, 0, z], [x, 0.9, z], 0.04, PAINT.mustard);
};

// --- Creeks ---------------------------------------------------------------------------------

const reeds: Shape = (batch, _, tint) => {
  for (let i = 0; i < 7; i++) {
    const [turn, out] = [i * 2.4 + tint * 6, 0.12 + (i % 3) * 0.17];
    const [x, z, h] = [Math.cos(turn) * out, Math.sin(turn) * out, 1 + ((i * 5) % 7) * 0.1];
    batch.add(new THREE.ConeGeometry(0.07, h, 4), i % 2 ? PAINT.scrub : PAINT.pine, { at: [x, h / 2, z], turn: [z * 0.6, 0, -x * 0.6], skin: "leaf" });
    if (i % 3 === 0) batch.add(cylinder(0.06, 0.06, 0.3, 6), PAINT.timberDark, { at: [x, h, z] });
  }
};

const duck: Shape = (batch, _, tint) => {
  const paint = tint > 0.5 ? PAINT.white : "#c9a27c";
  batch.add(blob(0.3), paint, { at: [0, 0.18, 0], scale: [0.85, 0.7, 1.3] });
  batch.add(blob(0.17), tint > 0.5 ? PAINT.white : PAINT.pine, { at: [0, 0.5, 0.28] });
  batch.box(0.12, 0.05, 0.17, PAINT.orange, { at: [0, 0.48, 0.47] });
  batch.add(new THREE.ConeGeometry(0.12, 0.25, 5), paint, { at: [0, 0.3, -0.4], turn: [-0.9, 0, 0] });
};

/** Seen from a long way off. */
export const TALL: Record<string, Shape> = {
  engine, carriage, hopper, flatcar, caneloco, canebin, tram, bathingbox, guardtower, stingernet, oceanpool, silo, tank, watertower, chimney, mast, lighthouse, pylon, powerpole, transformer, servo,
  floodlight, island, roadclosed, container, shelter, toilets, rotunda, playset, swings, goal, posts, crossing, lights,
};

/** Gone from sight a street away. */
export const LITTLE: Record<string, Shape> = {
  hoop, net, bench, bin, bbq, bubbler, fountain, postbox, phonebox, bikes, memorial, cannon, flagpole, busstop, lamp, pallets,
  drums, forklift, bumpsign, skip, trolleys, reeds, duck, swimflags, stingersign,
};
