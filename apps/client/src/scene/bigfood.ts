// Big things to eat and drink. See clay.ts.

import * as THREE from "three";
import { TAU, round, type Clay, type Shape, type Spot } from "./clay";

const LEAF = "#4fb648";
const DARKLEAF = "#2f8f45";
const STALK = "#8a5a34";
const pick = <T>(list: readonly T[], look: number): T => list[look % list.length]!;

/** A leaf from here, pointing that way. */
const leaf = (c: Clay, paint: string, at: Spot, long: number, wide: number, turn: Spot) =>
  c.within({ at, turn }, () => c.sheet(paint, [[0, 0], [wide * 0.8, long * 0.3], [wide * 0.75, long * 0.62], [0, long], [-wide * 0.75, long * 0.62], [-wide * 0.8, long * 0.3]], long * 0.06));

/** Cheeky: two eyes and a grin on whatever's this far out in front. */
function face(c: Clay, y: number, z: number, r: number, smile = 1.6): void {
  c.eyes([0, y, z], r * 1.25, r);
  c.hoop("#4a2430", [0, y - r * 1.2, z + r * 0.55], r * smile, r * 0.17, [0, 0, Math.PI], Math.PI);
}

const fruit = (paints: string[], sides: Array<[number, number]>, top: (c: Clay, look: number) => void, eyes: [y: number, z: number, r: number], hat: number): Shape => (c, look) => {
  c.pot(pick(paints, look), sides, undefined, undefined, 18);
  top(c, look);
  face(c, ...eyes);
  return [0, hat, 0, 2];
};
const stalk = (y: number, long = 1.5) => (c: Clay) => {
  c.hose(STALK, [[0, y - 0.4, 0], [0.1, y + long * 0.5, 0], [0.5, y + long, 0]], [0.3, 0.22, 0.32]);
  leaf(c, LEAF, [0.2, y + 0.3, 0], 2.6, 1, [0.3, 0.2, -1.1]);
};
const APPLE: Array<[number, number]> = [[0, 0.3], [1.6, 0], [3, 1], [4, 3.2], [4.2, 5.2], [3.5, 7], [2, 7.7], [0.7, 7.3], [0, 6.7]];

const banana: Shape = (c, look) => {
  const paint = pick(["#ffd52e", "#ffe04a", "#a8d23c"], look);
  c.hose((t) => (t > 0.95 ? "#5c4a30" : t < 0.07 ? "#7d9a35" : paint), [[-4.6, 9.4, 0], [-4.4, 7.6, 0], [-3, 4.2, 0], [0.2, 1.7, 0], [4, 1.7, 0], [6, 3.3, 0]], [0.45, 0.75, 1.7, 1.95, 1.6, 0.4], 18, 7);
  c.within({ at: [-1.9, 4.2, 1.2], turn: [0, 0, -0.55] }, () => face(c, 0, 0.35, 0.62));
  return [-4.5, 9.3, 0, 1.2];
};

const pineapple: Shape = (c, look) => {
  const paint = pick(["#f5a623", "#ffc02e", "#e8902a"], look);
  c.pot(paint, [[0, 0], [1.9, 0.2], [2.8, 1.8], [3, 3.8], [2.6, 5.8], [1.6, 7], [0, 7.1]], undefined, undefined, 14);
  for (let i = 0; i < 6; i++) for (let k = 0; k < 11; k++) {
    const y = 0.9 + i * 1.02;
    const out = 3.02 - ((y - 3.4) / 3.2) ** 2 * 0.62;
    const a = ((k + (i % 2) / 2) / 11) * TAU;
    if (Math.cos(a) > 0.75 && i > 1 && i < 5) continue; // room for a face
    c.within({ at: [out * Math.sin(a), y, out * Math.cos(a)], turn: [0, a, 0] }, () => c.batch.add(cone(), "#c97a1c", { turn: [Math.PI / 2, 0.78, 0], scale: [0.42, 0.34, 0.42] }));
  }
  for (const [count, long, lean, y] of [[8, 3.2, 0.95, 6.7], [7, 3.9, 0.55, 6.9], [5, 4.4, 0.2, 7]] as const) for (let k = 0; k < count; k++)
    c.within({ at: [0, y, 0], turn: [0, (k / count) * TAU + lean, 0] }, () => leaf(c, k % 2 ? LEAF : DARKLEAF, [0, 0, 0.5], long, 0.55, [lean, 0, 0]));
  face(c, 4.3, 2.65, 0.72);
  return [0, 8.6, 0, 1.6];
};
const cone = () => new THREE.ConeGeometry(1, 1, 4);

const mango: Shape = (c, look) => {
  c.ball(pick(["#ffb02e", "#ff9a3a", "#ffc53d"], look), [0, 4.4, 0], [3.7, 4.5, 3.1], [0, 0, 0.3]);
  c.ball(pick(["#ff6a4a", "#e8503a", "#8cc63f"], look), [-1.5, 5.9, -0.15], [2.6, 3, 2.75], [0, 0, 0.3]);
  stalk(8.5, 1)(c);
  face(c, 4.4, 2.75, 0.75);
  return [-0.8, 8.4, 0, 2];
};

const avocado: Shape = (c, look) => {
  const cut = (k: number): Array<[number, number]> => round((a) => k * (3.3 + 0.95 * Math.max(0, Math.sin(a)) ** 2.2), 28);
  c.sheet("#3f6b2f", cut(1), 2, [0, 3.6, -0.6]);
  c.sheet("#b7d553", cut(0.9), 0.5, [0, 3.6, 0.5]);
  c.sheet("#eaf0a0", cut(0.74), 0.5, [0, 3.55, 0.62]);
  c.ball(pick(["#8a5230", "#a4643a"], look), [0, 2.5, 0.9], [1.45, 1.45, 1]);
  c.eyes([0, 5.4, 0.8], 0.8, 0.6);
  c.both((s) => c.limb("#3f6b2f", [s * 1.2, 0.5, 0], [s * 1.3, -1.2, 0], 0.32));
  return [0, 7.7, -0.3, 1.6];
};

const cherry: Shape = (c, look) => {
  const paint = pick(["#d3172f", "#a8123a", "#ff4a5a"], look);
  c.both((s) => {
    c.ball(paint, [s * 2.4, 2.4 + (s > 0 ? 0 : 0.7), 0], 2.4);
    c.hose("#5a8f3a", [[s * 2.4, 4.6 + (s > 0 ? 0 : 0.7), 0], [s * 1.6, 7, 0], [0.4, 9.2, 0]], 0.2);
    c.within({ at: [s * 2.4, 2.7 + (s > 0 ? 0 : 0.7), 0] }, () => face(c, 0, 2.1, 0.6));
  });
  leaf(c, LEAF, [0.4, 9, 0], 4, 1.4, [0.2, 0, -1.4]);
  return [-2.4, 5.4, 0, 1.6];
};

const grapes: Shape = (c, look) => {
  const paint = pick(["#7b3fa0", "#9ccc4a", "#5a2f86"], look);
  [[7.2, 5, 2.1], [5.6, 6, 2.5], [4, 5, 1.9], [2.4, 4, 1.3], [0.9, 1, 0]].forEach(([y, count, out], i) => {
    for (let k = 0; k < count!; k++) {
      const a = ((k + (i % 2) * 0.5) / count!) * TAU;
      c.ball(paint, [out! * Math.sin(a), y!, out! * Math.cos(a)], 1.38);
    }
  });
  c.limb(STALK, [0, 7.6, 0], [0.4, 10, 0], 0.32, 0.42);
  leaf(c, LEAF, [0.1, 8.4, 0.3], 3.4, 1.9, [0.8, 0.3, -1.2]);
  leaf(c, DARKLEAF, [0, 8.4, 0], 3, 1.7, [0.7, 0, 1.3]);
  face(c, 5.7, 3.6, 0.62);
  return [0, 8.4, 0, 1.6];
};

const strawberry = (paints: string[], dots: string, bumps = false): Shape => (c, look) => {
  const paint = pick(paints, look);
  const out = (y: number) => 3.5 * Math.sin(Math.min(1, ((y + 0.3) / 7.6) ** 0.75) * 2.55) * 1.02;
  if (bumps) for (let i = 0; i < 7; i++) {
    const y = 0.8 + i * 0.98;
    const count = Math.max(4, Math.round(out(y) * 3.6));
    for (let k = 0; k < count; k++) {
      const a = ((k + (i % 2) / 2) / count) * TAU;
      c.ball(paint, [out(y) * 0.78 * Math.sin(a), y, out(y) * 0.78 * Math.cos(a)], 0.88);
    }
  }
  c.pot(paint, [[0, 0], ...[0.6, 1.6, 2.8, 4, 5.2, 6.3, 7].map((y): [number, number] => [out(y) * (bumps ? 0.8 : 1), y]), [0, 7.4]], undefined, undefined, 16);
  if (!bumps) for (let i = 0; i < 5; i++) for (let k = 0; k < 9; k++) {
    const y = 1.4 + i * 1.15;
    const a = ((k + (i % 2) / 2) / 9) * TAU;
    if (Math.cos(a) > 0.8 && i > 1 && i < 4) continue;
    c.ball(dots, [out(y) * Math.sin(a), y, out(y) * Math.cos(a)], [0.17, 0.28, 0.17]);
  }
  for (let k = 0; k < 7; k++) c.within({ at: [0, 7.1, 0], turn: [0, (k / 7) * TAU, 0] }, () => leaf(c, k % 2 ? LEAF : DARKLEAF, [0, 0, 0.3], 3, 0.8, [1.75, 0, 0]));
  c.limb(LEAF, [0, 7.2, 0], [0.4, 8.7, 0], 0.3);
  face(c, 4.5, out(4.5) - 0.3 + (bumps ? 0.3 : 0), 0.7);
  return [0, 7.4, 0, 2];
};

const pumpkin: Shape = (c, look) => {
  const paint = pick(["#ff8b2b", "#f07522", "#9fb7a4"], look);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    c.ball(paint, [2.1 * Math.sin(a), 3.2, 2.1 * Math.cos(a)], [2.05, 3.2, 2.05]);
  }
  c.hose("#5f8a3c", [[0, 5.8, 0], [0.1, 7, 0], [0.9, 7.9, 0]], [0.75, 0.5, 0.6]);
  c.hose(LEAF, [[0, 6.3, 0], [-1.8, 7.2, 0.6], [-2.6, 6.2, 1], [-3.4, 6.8, 1]], 0.14);
  face(c, 3.8, 3.7, 0.82);
  return [0, 6.2, 0, 2.2];
};

const potato: Shape = (c, look) => {
  const paint = pick(["#d9a05e", "#c98a4a", "#b8605a"], look);
  c.hose(paint, [[-0.5, 0.2, 0], [0, 2.4, 0], [0.5, 5.2, 0], [0.1, 8.2, 0]], [0.9, 3, 3.3, 2.7, 0.8], 10, 10);
  for (const [x, y, z] of [[-2.2, 3.4, 2], [2.6, 6.2, 1.6], [2.3, 2.2, 1.7], [-1.9, 7, 1.7]] as const) c.ball("#9a683a", [x, y, z], [0.34, 0.2, 0.3]);
  face(c, 5.3, 2.7, 0.78);
  c.both((s) => {
    c.hose(paint, [[s * 3, 4.4, 0.3], [s * 4.5, 3.6, 1], [s * 4.6, 5.2 + s, 1.4]], 0.3);
    c.ball("#7a4b2a", [s * 1.3, 0, 0.7], [0.95, 0.6, 1.4]);
  });
  return [0.2, 8, 0, 2];
};

const corn: Shape = (c, look) => {
  const paint = pick(["#ffd23a", "#ffe06a", "#f4b52a"], look);
  c.pot("#e8b428", [[0, 0.4], [1.9, 1], [2, 5], [1.5, 8], [0, 9.6]]);
  for (let i = 0; i < 9; i++) {
    const y = 2 + i * 0.84;
    const out = y < 5 ? 1.95 : 1.95 - ((y - 5) / 4.6) ** 1.7 * 1.5;
    c.pot(paint, [[out - 0.1, y - 0.4], [out + 0.3, y - 0.15], [out + 0.3, y + 0.15], [out - 0.1, y + 0.4]], undefined, undefined, 12);
  }
  for (let k = 0; k < 5; k++) c.within({ turn: [0, ((k + 0.5) / 5) * TAU, 0] }, () => leaf(c, k % 2 ? LEAF : DARKLEAF, [0, 0, 1.1], 5.4, 1.9, [0.36, 0, 0]));
  face(c, 6.3, 1.9, 0.6);
  return [0, 9.1, 0, 1.4];
};

const watermelon: Shape = (c, look) => {
  const flesh = pick(["#ff4f5e", "#ff6b6b", "#ffcf4a"], look);
  const arc = (r: number, up: number): Array<[number, number]> => Array.from({ length: 19 }, (_, i) => [r * Math.cos((i / 18) * Math.PI), up - r * Math.sin((i / 18) * Math.PI)]);
  c.within({ turn: [0, 0, 0.25] }, () => {
    c.sheet("#2f8f45", arc(6, 7), 2.6);
    c.sheet("#e6f7c4", arc(5.45, 7.05), 2.75);
    c.sheet(flesh, arc(5.05, 7.1), 2.9);
    for (const [x, y] of [[-3.4, 5.9], [3.4, 5.9], [-2.3, 3.8], [2.3, 3.8], [0, 3]] as const) c.both((s) => c.ball("#2a2230", [x, y, s * 1.45], [0.24, 0.42, 0.14]));
    face(c, 5.6, 1.4, 0.72);
  });
  return [-0.8, 7.1, 0, 2.2];
};

const peanut: Shape = (c, look) => {
  const paint = pick(["#e0ae68", "#d49a50"], look);
  c.pot(paint, [[0, 0], [1.6, 0.4], [2.5, 1.8], [2.3, 3.4], [1.6, 4.6], [1.9, 5.8], [2.1, 7.2], [1.4, 8.7], [0, 9.2]], undefined, undefined, 12);
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + 0.35;
    c.hose("#b98440", [[1.5, 0.5], [2.6, 1.8], [2.4, 3.4], [1.7, 4.6], [2, 5.8], [2.2, 7.2], [1.3, 8.8]].map(([r, y]): Spot => [r! * Math.sin(a), y!, r! * Math.cos(a)]), 0.1, 10, 4);
  }
  face(c, 6.6, 1.95, 0.62);
  c.both((s) => c.hose(paint, [[s * 1.6, 4.8, 0], [s * 3.2, 4.4, 0.4], [s * 3.4, 6, 0.8]], 0.24));
  return [0, 8.9, 0, 1.7];
};

const macadamia: Shape = (c, look) => {
  c.ball(pick(["#8a5230", "#7a4526"], look), [0, 4, 0], 4);
  c.ball("#fff0cf", [0, 4.2, 0.7], [3.55, 3.4, 3.6]);
  for (const s of [1, -1]) c.within({ at: [s * 3.9, 4.8, -1.2], turn: [0, s * 0.6, s * 0.4] }, () => c.dome("#6cae45", [0, 0, 0], [3, 3.6, 1.5], [0, 0, -s * 1.57]));
  face(c, 4.8, 3.9, 0.85);
  return [0, 7.7, 0, 2.2];
};

const coconut: Shape = (c, look) => {
  c.ball("#7a4a2c", [0, 3.6, 0], 3.6);
  c.pot("#fffdf4", [[3.5, 4.6], [3.55, 5.1], [3, 5.1], [2.2, 4.4], [0, 4.2]], undefined, undefined, 16);
  c.pot("#8a5836", [[3.62, 3.4], [3.68, 4.7], [3.5, 4.7]], undefined, undefined, 16);
  const straw = pick(["#ff4f7e", "#3aa0f2", "#19b8ac"], look);
  c.hose((t) => (Math.floor(t * 7) % 2 ? "#ffffff" : straw), [[0.7, 4, 0], [1.5, 7.4, 0], [1.7, 8.2, 0], [3.2, 9, 0]], 0.3, 14);
  c.limb("#e0a468", [-1, 4, 0.4], [-1.8, 7.6, 0.4], 0.09);
  c.within({ at: [-1.8, 7.5, 0.4], turn: [0, 0, 0.3] }, () => c.cone(straw, [0, 0, 0], 2.5, 1.2));
  face(c, 3.1, 3.2, 0.8);
  return [-1.8, 8, 0.4, 1.2];
};

const cane: Shape = (c, look) => {
  const paints = pick([["#a9c84a", "#7ea03a"], ["#8a5a8c", "#6a3f70"], ["#d9c85a", "#a89a3a"]], look);
  for (const [x, z, lean, high] of [[-1.6, 0.4, 0.12, 8.6], [0, 0.8, 0, 10], [1.7, 0.2, -0.12, 8.2], [-0.7, -1, 0.05, 9], [1, -1, -0.06, 9.2]] as const) c.within({ at: [x, 0, z], turn: [0, 0, lean] }, () => {
    for (let y = 0; y < high - 2.5; y += 1.7) {
      c.drum(paints[0]!, [0, y + 0.8, 0], 0.68, 0.68, 1.6, undefined, 8);
      c.drum(paints[1]!, [0, y + 1.65, 0], 0.8, 0.8, 0.26, undefined, 8);
    }
    for (let k = 0; k < 5; k++) c.within({ at: [0, high - 2.6, 0], turn: [0, k * 1.256 + x, 0] }, () => leaf(c, k % 2 ? LEAF : DARKLEAF, [0, 0, 0.2], 4, 0.42, [0.35 + (k % 3) * 0.3, 0, 0]));
  });
  c.hoop("#e0a468", [0, 3.4, 0], 2.3, 0.28, [Math.PI / 2, 0, 0]);
  face(c, 5, 1.4, 0.55);
  return [0, 9.4, 0.8, 1.3];
};

const wheat: Shape = (c, look) => {
  const paint = pick(["#f0bf4a", "#e6a93a"], look);
  for (const [x, lean, high] of [[-1.9, 0.24, 8.4], [0, 0, 10], [1.9, -0.24, 8.4], [-0.9, 0.1, 9], [0.9, -0.1, 9]] as const) c.within({ at: [x * 0.5, 0, x === 0 ? 0.6 : Math.abs(x) < 1 ? -0.5 : 0.1], turn: [0, 0, lean] }, () => {
    c.limb("#d9b04a", [0, 0, 0], [0, high - 1, 0], 0.2, 0.14);
    for (let i = 0; i < 5; i++) for (const s of [1, -1]) c.ball(paint, [s * 0.5, high - 4 + i * 0.75, 0], [0.42, 0.72, 0.5], [0, 0, -s * 0.5]);
    c.ball(paint, [0, high - 0.1, 0], [0.42, 0.85, 0.42]);
  });
  c.hoop(pick(["#f4483f", "#3aa0f2"], look), [0, 3.2, 0], 1.5, 0.4, [Math.PI / 2, 0, 0]);
  return [0, 10.4, 0.6, 0.9];
};

const cotton: Shape = (c, look) => {
  c.hose("#7a5a3a", [[0, 0, 0], [0.4, 2, 0], [0, 4, 0]], [0.5, 0.4]);
  leaf(c, LEAF, [0.2, 1.4, 0], 3, 1.6, [0.4, 0, -1.2]);
  leaf(c, DARKLEAF, [0.2, 2, 0], 2.8, 1.5, [0.4, 0, 1.1]);
  for (let k = 0; k < 5; k++) c.within({ at: [0, 3.8, 0], turn: [0, ((k + 0.5) / 5) * TAU, 0] }, () => leaf(c, "#8a6440", [0, 0, 0.3], 3.6, 1, [0.95, 0, 0]));
  for (const [x, y, z] of [[0, 7.6, 0], [2, 6, 0.6], [-2, 6, 0.6], [0, 5.8, 1.9], [0.9, 6.2, -1.6], [-0.9, 6.2, -1.6]] as const) c.ball(pick(["#ffffff", "#fff6ea"], look), [x, y, z], 2.05);
  face(c, 6.6, 3.2, 0.7);
  return [0, 9.5, 0, 1.8];
};

const sunflower: Shape = (c, look) => {
  const paint = pick(["#ffc72e", "#ffb01f", "#ffd95a"], look);
  c.hose("#4f9a3f", [[0, 0, -0.4], [0.5, 2.6, -0.5], [0, 5.4, -0.3]], [0.5, 0.36]);
  leaf(c, LEAF, [0.3, 1.6, -0.4], 3, 1.2, [0.3, 0, -1]);
  leaf(c, DARKLEAF, [0.3, 2.3, -0.4], 2.8, 1.1, [0.3, 0, 1]);
  for (const [count, out, z, tint] of [[13, 4.2, 0, "#e89a1a"], [13, 3.8, 0.3, paint]] as const) for (let k = 0; k < count; k++) {
    const a = ((k + z) / count) * TAU;
    c.ball(tint, [Math.cos(a) * out * 0.66, 6.2 + Math.sin(a) * out * 0.66, z], [out * 0.4, 0.68, 0.2], [0, 0, a]);
  }
  c.ball("#7a4a28", [0, 6.2, 0.4], [2.2, 2.2, 0.9]);
  c.within({ at: [0, 6.5, 0] }, () => face(c, 0, 1.1, 0.62));
  return [0, 9.6, 0, 1.8];
};

const rose: Shape = (c, look) => {
  const paints = pick([["#e8304a", "#c41f3c"], ["#ff8fb0", "#f06a94"], ["#ffd34a", "#f2b52a"], ["#b06ae0", "#9450c8"]], look);
  c.hose("#4f9a3f", [[0, 0, 0], [0.4, 2.4, 0], [0, 4.6, 0]], [0.45, 0.35]);
  leaf(c, LEAF, [0.3, 1.4, 0], 3.2, 1.2, [0.3, 0, -1.1]);
  leaf(c, DARKLEAF, [0.3, 2.2, 0], 3, 1.2, [0.3, 0, 1.1]);
  for (const [count, out, y, r, i] of [[5, 2.1, 5.6, 2, 1], [5, 1.5, 6.5, 1.75, 0], [3, 0.8, 7.3, 1.45, 1]] as const) for (let k = 0; k < count; k++) {
    const a = ((k + r) / count) * TAU;
    c.ball(paints[i]!, [out * Math.sin(a), y, out * Math.cos(a)], [r, r * 0.95, r * 0.5], [0, a, 0]);
  }
  c.ball(paints[0]!, [0, 7.6, 0], 1.2);
  return [0, 8.7, 0, 1.5];
};

const mushroom: Shape = (c, look) => {
  const paint = pick(["#f4483f", "#c98a4a", "#ff8b2b", "#8a6fd0"], look);
  c.pot("#fff3dd", [[0, 0], [2, 0.2], [1.6, 2], [1.5, 4.6], [0, 4.8]]);
  c.pot("#f0dcc0", [[1.4, 4.5], [4, 4.3], [4.4, 4.7]], undefined, undefined, 16);
  c.pot(paint, [[4.4, 4.7], [4.3, 5.9], [3.3, 7.5], [1.7, 8.5], [0, 8.8]], undefined, undefined, 16);
  for (const [a, y, r] of [[0.5, 6.2, 0.8], [1.7, 7.2, 0.6], [2.9, 6, 0.75], [4.2, 7, 0.65], [5.6, 6.6, 0.6]] as const) c.ball("#ffffff", [Math.sin(a) * (y > 6.9 ? 3.1 : 4), y, Math.cos(a) * (y > 6.9 ? 3.1 : 4)], [r, r, r * 0.4], [0, a, 0]);
  face(c, 3, 1.4, 0.55);
  return [0, 8.6, 0, 2.4];
};

const carrot: Shape = (c, look) => {
  c.pot(pick(["#ff8b2b", "#ff7a1f", "#8a4a9c"], look), [[0, 0], [0.7, 0.8], [1.7, 3.6], [2.4, 6], [2.3, 7], [1.3, 7.7], [0, 7.8]]);
  for (const [y, a] of [[1.8, 2], [3, 0.8], [4.2, 5], [5.8, 2.4], [6.2, 4.4]] as const) c.hoop("#d9661a", [0, y, 0], 0.55 + y * 0.3, 0.09, [Math.PI / 2, 0, a], 1);
  for (let k = 0; k < 7; k++) c.within({ at: [0, 7.4, 0], turn: [0, k * 0.9, 0] }, () => leaf(c, k % 2 ? LEAF : DARKLEAF, [0, 0, 0.2], 3.2 + (k % 3) * 0.4, 0.6, [0.15 + (k % 3) * 0.22, 0, 0]));
  face(c, 5.6, 2, 0.68);
  c.both((s) => c.hose("#ff8b2b", [[s * 1.8, 4.6, 0], [s * 3, 4, 0.5], [s * 3.3, 5.4, 0.8]], 0.24));
  return [0, 7.8, 0, 1.8];
};

const ginger: Shape = (c, look) => {
  const paint = pick(["#e6bf82", "#d9ac66"], look);
  c.hose(paint, [[0, 0, 0], [0.2, 3, 0], [-0.2, 6, 0]], [1.4, 2.3, 1.9, 1.9], 8, 9);
  c.ball(paint, [-0.2, 6.7, 0], [2.1, 2, 1.8]);
  c.both((s) => {
    c.hose(paint, [[s * 1.2, 3.6, 0], [s * 3.2, 4.2, 0], [s * 3.8, 6 - s, 0]], [1.3, 1.1, 0.9]);
    c.ball(paint, [s * 3.9, 6.2 - s, 0], 1);
    c.ball(paint, [s * 1.5, 0.4, 0.4], [1.2, 0.9, 1.4]);
  });
  c.hoop("#b98a4a", [0, 2, 0], 1.9, 0.1, [Math.PI / 2, 0, 0]);
  face(c, 6.9, 1.6, 0.66);
  return [-0.2, 8.4, 0, 1.8];
};

const egg: Shape = (c, look) => {
  const [shell, band] = pick([["#fff3dd", "#ff8b2b"], ["#b8e6f4", "#ff6fa0"], ["#ffe682", "#3aa0f2"]] as const, look);
  c.pot(shell, [[0, 0.8], [1.8, 1.2], [2.9, 2.8], [3, 4.6], [2.4, 6.6], [1.4, 8], [0, 8.6]], undefined, undefined, 16);
  c.pot(band, [[2, 0], [2.4, 0.2], [3.2, 2.7], [3, 2.7], [2.2, 1.2]], undefined, undefined, 16);
  face(c, 5, 2.7, 0.76);
  return [0, 8.4, 0, 1.8];
};

const coffee: Shape = (c, look) => {
  const paint = pick(["#ffffff", "#f4483f", "#19b8ac", "#ffbf2e"], look);
  c.pot("#ffffff", [[0, 0], [2.4, 0.1], [4.6, 0.8], [4.6, 1], [0, 0.7]], undefined, undefined, 18);
  c.pot(paint, [[1.6, 0.7], [2.6, 1.5], [3.3, 3.4], [3.5, 5.8], [3.2, 5.8], [3, 5.2]], undefined, undefined, 18);
  c.pot("#a9683a", [[3.15, 5.4], [1.6, 5.5], [0, 5.5]], undefined, undefined, 18);
  c.ball("#fff3dd", [0, 5.5, 0], [1.9, 0.6, 1.9]);
  c.hoop(paint, [3.9, 3.7, 0], 1.3, 0.38);
  for (const x of [-1.1, 0.9]) c.hose("#ffffff", [[x, 6.4, 0], [x + 0.6, 7.4, 0], [x - 0.4, 8.6, 0], [x + 0.3, 9.8, 0]], [0.16, 0.34, 0.3, 0.05]);
  face(c, 3.7, 3.2, 0.72);
  return [0, 6, 0, 2];
};

const teapot: Shape = (c, look) => {
  const paints = pick([["#3aa0f2", "#ffffff"], ["#ffa6b8", "#fff3cf"], ["#5fbf6a", "#ffe682"], ["#f4483f", "#ffffff"]], look);
  c.pot(paints[0]!, [[0, 0], [2.2, 0], [2.4, 0.5], [3.7, 2.2], [3.8, 4], [2.6, 5.9], [1.9, 6.2]], undefined, undefined, 16);
  c.pot(paints[1]!, [[2.3, 6], [2.3, 6.3], [1.4, 7.1], [0, 7.4]], undefined, undefined, 16);
  c.ball(paints[0]!, [0, 7.9, 0], 0.62);
  c.hose(paints[0]!, [[3.2, 2.2, 0], [5, 3, 0], [5.4, 5, 0], [6.5, 6, 0]], [1, 0.75, 0.5, 0.6]);
  c.hoop(paints[1]!, [-3.7, 3.7, 0], 1.7, 0.4);
  for (const [a, y] of [[0.9, 2.6], [-0.9, 2.6], [2.2, 4], [-2.2, 4], [3.1, 2.4]] as const) c.ball(paints[1]!, [Math.sin(a) * 3.65, y, Math.cos(a) * 3.65], [0.6, 0.6, 0.25], [0, a, 0]);
  face(c, 4.1, 3.4, 0.78);
  return [0, 7.1, 0, 2];
};

const icecream: Shape = (c, look) => {
  const paints = pick([["#ffa6b8", "#fff3cf", "#8a5230"], ["#a4efd2", "#ffa6b8", "#fff3cf"], ["#fff3cf", "#8a5230", "#ffbf2e"], ["#b795ff", "#a4efd2", "#ffa6b8"]], look);
  c.pot("#e0a050", [[0, 0], [2.3, 5], [2.5, 5]], undefined, undefined, 12);
  for (let i = 0; i < 4; i++) c.hoop("#b9762e", [0, 1.2 + i * 1.1, 0], (1.2 + i * 1.1) * 0.46 + 0.02, 0.09, [Math.PI / 2 + 0.3, 0, 0]);
  c.ball(paints[0]!, [-1.3, 5.7, 0], 1.95);
  c.ball(paints[1]!, [1.3, 5.7, 0], 1.95);
  c.ball(paints[2]!, [0, 7.8, 0.1], 1.95);
  c.ball("#d3172f", [0.4, 9.9, 0], 0.55);
  c.limb("#8a5a34", [-0.7, 8.6, -0.4], [-2, 11, -0.6], 0.42);
  face(c, 8, 1.8, 0.62);
  return [0, 9.6, 0.1, 1.7];
};

const lamington: Shape = (c, look) => {
  const paint = pick(["#6b3a22", "#ff8fb0"], look);
  for (const y of [1.7, 5.5]) {
    c.soft("#ffe9b4", [0, y, 0], [7.4, 3.1, 5.2], 0.2);
    c.soft(paint, [0, y + 0.02, 0], [7.8, 2.7, 5.6], 0.3);
  }
  c.box("#ffffff", [0, 3.6, 0], [7.6, 0.55, 5.4]);
  c.box("#e8304a", [0, 3.95, 0], [7.5, 0.3, 5.3]);
  const spin = 2.399;
  for (let i = 0; i < 46; i++) {
    const [x, y] = [((i * spin * 1.31) % 7.4) - 3.7, ((i * spin * 0.77) % 6.6) + 0.4];
    if (Math.abs(x) < 1.8 && y > 3.2 && y < 6.9 && i % 2) continue;
    if (i % 3 === 2) c.box("#ffffff", [x, 6.88, ((i * 1.7) % 5) - 2.5], [0.5, 0.1, 0.16], [0, i, 0]);
    else c.box("#ffffff", [x, y, i % 2 ? 2.85 : -2.85], [0.5, 0.15, 0.1], [0, 0, i]);
  }
  face(c, 5.7, 2.7, 0.72);
  return [0, 6.9, 0, 2.4];
};

const pie: Shape = (c, look) => {
  c.pot("#c9d0da", [[0, 0], [2.9, 0], [3.7, 2.2], [3.5, 2.2]], undefined, undefined, 18);
  c.pot("#e0a050", [[3, 0.4], [3.6, 2.2], [4, 2.5], [4, 3], [3.5, 3.3], [1.8, 3.9], [0, 4]], undefined, undefined, 18);
  for (let k = 0; k < 16; k++) c.ball("#c98432", [3.75 * Math.sin((k / 16) * TAU), 2.9, 3.75 * Math.cos((k / 16) * TAU)], [0.55, 0.42, 0.55]);
  const sauce = pick(["#d3172f", "#e8304a"], look);
  c.ball(sauce, [0, 4, 0.3], [2.1, 0.5, 1.9]);
  c.ball(sauce, [1.8, 3.3, 2.4], [0.7, 0.45, 1]);
  c.ball(sauce, [2, 2.4, 3.3], [0.42, 0.9, 0.35]);
  // A squeezy bottle to go with it.
  c.pot(sauce, [[0, 0], [1.1, 0], [1.1, 4.6], [0.5, 5.4], [0.15, 6.9], [0, 6.9]], [-4.3, 0, 0.2]);
  face(c, 1.6, 3.2, 0.62);
  return [0, 4.3, 0, 2.2];
};

const doughnut: Shape = (c, look) => {
  const paint = pick(["#ff8fb0", "#7a4526", "#fff3cf", "#8fd8f4"], look);
  c.hoop("#e0a050", [0, 5, 0], 3.1, 1.75);
  c.hoop(paint, [0, 5, 0.35], 3.1, 1.6);
  const bits = ["#ffe682", "#3aa0f2", "#62cf45", "#f4483f", "#ffffff"];
  for (let i = 0; i < 26; i++) {
    const [a, out] = [i * 2.399, 2.3 + ((i * 0.37) % 1) * 1.6];
    if (Math.sin(a) > 0.55 && i % 2) continue;
    c.box(bits[i % 5]!, [Math.cos(a) * out, 5 + Math.sin(a) * out, 1.95 - Math.abs(out - 3.1) * 0.5], [0.75, 0.24, 0.24], [0, 0, i]);
  }
  c.within({ at: [0, 8, 0] }, () => face(c, 0, 1.75, 0.66));
  return [0, 9.7, 0, 2];
};

const cheese: Shape = (c, look) => {
  const paint = pick(["#ffc83a", "#ffd95a", "#fff3cf"], look);
  c.within({ turn: [0, 0.5, 0] }, () => {
    c.batch.add(wedge(), paint, { at: [0, 0, 0] });
    for (const [x, y, r] of [[-2.8, 1.4, 0.7], [-1.6, 3.7, 0.5], [2.6, 1.1, 0.6], [0.4, 0.9, 0.42], [-3.2, 3.4, 0.36]] as const) c.ball("#d99a1f", [x, y, 1.95], [r, r, 0.14]);
    c.within({ at: [0.6, 3, 0] }, () => face(c, 0, 1.75, 0.65));
  });
  c.within({ at: [2.7, 0, 2.8], turn: [0, -0.5, 0] }, () => {
    c.ball("#b6bccb", [0, 0.9, 0], [0.8, 0.95, 1]);
    c.both((s) => c.ball("#ffa6b8", [s * 0.6, 2, 0.1], [0.5, 0.5, 0.15]));
    c.ball("#b6bccb", [0, 1.6, 0.4], 0.62).eyes([0, 1.8, 0.85], 0.24, 0.17);
    c.ball("#ffa6b8", [0, 1.5, 1.05], 0.15);
  });
  return [-2.8, 6.2, 1.2, 1.7];
};
function wedge() {
  const s = new THREE.Shape([[-4.4, 0], [4.8, 0], [4.8, 1.4], [-4.4, 6.4]].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth: 3.8, bevelEnabled: false }).translate(0, 0, -1.9);
}

const snag: Shape = (c, look) => {
  c.within({ turn: [0.5, 0, 0], at: [0, 1, 0] }, () => {
    c.soft("#f2dfb8", [0, 1, 0], [8.6, 0.8, 5.4], 0.3);
    c.soft("#f2dfb8", [0, 2.2, -2.2], [8.6, 0.8, 4], 0.3, [-1.1, 0, 0]);
    c.hose("#a04f2a", [[-5.4, 2.6, 0.2], [-3, 2, 0.4], [0, 1.95, 0.5], [3, 2, 0.4], [5.4, 2.6, 0.2]], [0.5, 1.1, 1.15, 1.15, 1.1, 0.5], 14);
    c.hose(pick(["#d3172f", "#ffc72e"], look), Array.from({ length: 13 }, (_, i): Spot => [-4.2 + i * 0.7, 3 - (i % 2) * 0.05, 0.5 + (i % 2 ? 0.55 : -0.55)]), 0.24, 26, 6);
  });
  face(c, 3.2, 2.4, 0.62);
  return [0, 4.2, 0.4, 1.8];
};

export const FOOD = {
  banana, pineapple, mango, avocado, cherry, grapes, pumpkin, potato, corn, watermelon, peanut, macadamia, coconut, cane, wheat, cotton, sunflower, rose, mushroom, carrot, ginger, egg,
  coffee, teapot, icecream, lamington, pie, doughnut, cheese, snag,
  strawberry: strawberry(["#f4303c", "#ff4a55"], "#ffe682"),
  raspberry: strawberry(["#d81f5a", "#5a2f86"], "#ffe682", true),
  apple: fruit(["#e8303a", "#8fce3a", "#ff5a4a"], APPLE, stalk(7), [4.8, 3.8, 0.86], 7.3),
  pear: fruit(["#c8d83e", "#e0c23a", "#a8c83a"], [[0, 0.3], [1.6, 0], [3.2, 1.2], [3.7, 3], [3.2, 4.8], [2, 6.4], [1.7, 7.8], [1, 8.8], [0, 9]], stalk(8.8, 1.2), [3.6, 3.35, 0.8], 8.8),
  orange: fruit(["#ff8b1f", "#ffa02e"], [[0, 0], [2, 0.4], [3.6, 2], [4, 4], [3.6, 6], [2, 7.6], [0, 8]], (c) => { leaf(c, LEAF, [0, 7.8, 0], 3, 1.1, [0.4, 0, -1.2]); leaf(c, DARKLEAF, [0, 7.8, 0], 2.6, 1, [0.4, 0, 1.2]); }, [4.6, 3.6, 0.88], 7.9),
  tomato: fruit(["#f03a2a", "#ff5a2e"], [[0, 0.2], [2, 0], [3.9, 1.4], [4.4, 3.4], [3.8, 5.4], [2, 6.5], [0, 6.2]], (c) => { for (let k = 0; k < 6; k++) c.within({ at: [0, 6.3, 0], turn: [0, (k / 6) * TAU, 0] }, () => leaf(c, LEAF, [0, 0, 0.1], 2.6, 0.5, [1.45, 0, 0])); c.limb(LEAF, [0, 6.2, 0], [0.3, 7.6, 0], 0.26); }, [3.8, 4, 0.86], 6.4),
  peach: fruit(["#ffa06a", "#ffb47a"], APPLE, (c, look) => { stalk(7, 1)(c); c.ball(pick(["#ff7a6a", "#ff8f7a"], look), [-2, 4.6, -0.1], [2.5, 3, 3.1]); }, [4.6, 3.85, 0.84], 7.3),
  prune: fruit(["#4a2f6a", "#5f3a80"], [[0, 0], [1.8, 0.3], [3.1, 2], [3.4, 4.2], [2.8, 6.4], [1.4, 7.8], [0, 7.8]], stalk(7.6, 1.2), [4.6, 3.05, 0.78], 7.8),
  olive: fruit(["#7f9a3a", "#3f3a4a"], [[0, 0], [1.7, 0.4], [2.9, 2.2], [3.1, 4.4], [2.6, 6.6], [1.3, 8], [0, 8.2]], (c) => c.drum("#f4483f", [0, 8.2, 0], 0.8, 0.9, 0.9), [4.8, 2.75, 0.74], 8.5),
} satisfies Record<string, Shape>;
