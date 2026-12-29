// Big things that are just things: boots, hats, boats and a few characters. See clay.ts.

import * as THREE from "three";
import { TAU, round, type Clay, type Shape, type Spot } from "./clay";

const pick = <T>(list: readonly T[], look: number): T => list[look % list.length]!;
type Pair = readonly [string, string];
function face(c: Clay, y: number, z: number, r: number): void {
  c.eyes([0, y, z], r * 1.25, r).hoop("#4a2430", [0, y - r * 1.2, z + r * 0.55], r * 1.6, r * 0.17, [0, 0, Math.PI], Math.PI);
}

const boot = (gum: boolean): Shape => (c, look) => {
  const [coat, sole] = pick<Pair>(gum ? [["#ffd23a", "#3a3442"], ["#4a9a4a", "#f0e0b0"], ["#3a6ad0", "#ffffff"], ["#f4483f", "#ffffff"]] as const : [["#c98a4a", "#5a3a28"], ["#8a5230", "#e8d0a0"], ["#6a4a3a", "#d9b060"]] as const, look);
  c.within({ turn: [0, -0.45, 0] }, () => {
    c.soft(sole, [0.9, 0.35, 0], [7.4, 0.7, 3.2], 0.3).soft(sole, [-1.5, 0.3, 0], [2.4, 0.9, 3], 0.2);
    c.hose(coat, [[3.2, 1.6, 0], [1.2, 1.9, 0], [-0.6, 2.3, 0], [-1.3, 3.6, 0]], [1.05, 1.5, 1.7, 1.75], 9, 12);
    const top = gum ? 9.4 : 7.4;
    c.pot(coat, [[1.75, 2.4], [1.7, 4], [gum ? 1.95 : 1.8, top - 0.3], [gum ? 2.05 : 1.95, top], [1.6, top], [1.5, top - 1.4], [0, top - 1.5]], [-1.3, 0, 0]);
    c.hoop(sole, [-1.3, top - 0.1, 0], gum ? 1.95 : 1.85, 0.24, [Math.PI / 2, 0, 0]);
    if (!gum) for (let i = 0; i < 4; i++) c.both((s) => c.limb("#fff3cf", [0.35 + (3 - i) * 0.16, 3 + i * 1.05, s * 0.7], [0.5 + (3 - i) * 0.16, 3.6 + i * 1.05, -s * 0.7], 0.13));
    else c.box(sole, [-1.3, 7.6, 0], [4.1, 0.4, 4.1]).box(coat, [-1.3, 7.6, 0], [3.9, 0.5, 3.9]);
    c.within({ at: [2.5, 2, 0], turn: [0, 0.6, 0] }, () => face(c, 0.5, 1.05, 0.55));
  });
  return gum ? [-1.1, 9.4, -0.6, 1.9] : [-1.1, 7.4, -0.6, 1.8];
};

const hat: Shape = (c, look) => {
  const [felt, band] = pick([["#c99a5a", "#5a3a28"], ["#8a5a3a", "#ffd34a"], ["#4a4450", "#f4483f"], ["#e8dcb8", "#3aa0f2"]] as const, look);
  c.within({ turn: [0.25, 0, 0.08], at: [0, 1, 0] }, () => {
    c.within({ at: [0, 1.6, 0], turn: [0, 0, 0] }, () => c.pot(felt, [[0, 0.1], [3, 0], [5.2, 0.5], [5.7, 1.3], [5.3, 1.05], [3, 0.45], [2.6, 0.5]], undefined, undefined, 20));
    c.pot(band, [[2.75, 2], [2.8, 3.2], [2.6, 3.3]], undefined, undefined, 16);
    c.pot(felt, [[2.72, 2], [2.7, 4], [2.4, 5.8], [1.7, 6.6], [0, 6.1]], undefined, undefined, 16);
    c.both((s) => c.ball(felt, [s * 1.2, 6.1, 0], [1.05, 0.85, 2]));
    for (let k = -4; k <= 4; k++) if (look % 2 === 0) c.limb("#fff3cf", [k * 1.05, 2.1 + Math.abs(k) * 0.12, 5.3 - k * k * 0.12], [k * 1.05, 0.3, 5.5 - k * k * 0.12], 0.04).ball("#b8803f", [k * 1.05, 0.2, 5.5 - k * k * 0.12], [0.24, 0.42, 0.24]); // corks
    face(c, 4.3, 2.45, 0.62);
  });
  return [0, 7.3, 1.5, 1.8];
};

const beanie: Shape = (c, look) => {
  const [wool, trim] = pick([["#f4483f", "#ffffff"], ["#3a5ad0", "#ffd34a"], ["#2f9a5a", "#ffe682"], ["#8a4fb0", "#a4efd2"]] as const, look);
  c.pot(wool, [[3.5, 1.4], [3.7, 3], [3.4, 5], [2.4, 6.9], [1, 7.8], [0, 8]], undefined, undefined, 18);
  c.pot(trim, [[3.4, 0], [4, 0.2], [4.2, 1.2], [4, 2.2], [3.5, 2.4]], undefined, undefined, 18);
  for (let k = 0; k < 18; k++) { const a = (k / 18) * TAU; c.limb(wool, [4.1 * Math.sin(a), 0.4, 4.1 * Math.cos(a)], [4.1 * Math.sin(a), 2.1, 4.1 * Math.cos(a)], 0.14); }
  c.hoop(trim, [0, 5.6, 0], 3.05, 0.2, [Math.PI / 2, 0, 0]);
  for (let k = 0; k < 7; k++) c.ball(trim, [Math.sin(k * 0.9) * 0.62, 8.6 + (k % 3) * 0.3, Math.cos(k * 0.9) * 0.62], 0.85);
  face(c, 4.1, 3.35, 0.72);
  return [0, 9.8, 0, 1.2];
};

const barrel: Shape = (c, look) => {
  const wood = pick(["#c98a4a", "#a4683a", "#b8743f"], look);
  c.pot(wood, [[0, 0], [2.7, 0], [3.3, 2], [3.5, 4.2], [3.3, 6.4], [2.7, 8.4], [2.5, 8.2], [0, 8.2]], undefined, undefined, 14, "board");
  for (const [y, r] of [[0.7, 2.98], [2.6, 3.42], [5.8, 3.42], [7.7, 2.98]] as const) c.drum("#5a5f70", [0, y, 0], r, r, 0.5, undefined, 14);
  c.limb("#ffd34a", [0, 1.5, 3], [0, 1.5, 4.3], 0.3).limb("#ffd34a", [0, 1.5, 4], [0, 0.9, 4.2], 0.24).box("#ffd34a", [0, 2, 3.9], [0.9, 0.25, 0.25]);
  if (look % 2) for (const [x, y] of [[-1, 0], [0, 0], [1, 0], [-0.5, 0.8], [0.5, 0.8]] as const) c.ball("#8a3fa0", [x, 8.7 + y, 0.6], 0.62);
  face(c, 4.7, 3.2, 0.78);
  return [0, 8.2, -0.4, 2];
};

const anchor: Shape = (c, look) => {
  const paint = pick(["#3a4a6a", "#f4483f", "#e8eef6"], look);
  c.limb(paint, [0, 0.8, 0], [0, 8, 0], 0.62, 0.55).hoop(paint, [0, 8.9, 0], 1, 0.36).soft(pick(["#a86f45", "#ffffff"], look), [0, 7.1, 0], [4.6, 0.85, 0.85], 0.3);
  c.hose(paint, Array.from({ length: 7 }, (_, i): Spot => { const a = -Math.PI * (0.06 + (i / 6) * 0.88); return [4 * Math.cos(a), 4.5 + 4 * Math.sin(a), 0]; }), [0.5, 0.8, 0.95, 0.8, 0.5], 18, 8);
  c.both((s) => c.sheet(paint, [[s * 4.9, 3.4], [s * 2.9, 3.6], [s * 4.3, 5.9]], 0.75));
  c.hose("#f0d9a0", [[0.9, 9, 0.2], [2.2, 8, 0.7], [0.6, 6.4, 0.9], [-1.1, 5.2, 0.7], [0.4, 4, 0.9], [1.6, 2.6, 0.7], [3, 1.6, 0.7]], 0.24, 20, 6);
  return [0, 9.7, 0, 1.1];
};

const boat: Shape = (c, look) => {
  const [hull, sail, trim] = pick([["#f4483f", "#ffffff", "#ffd34a"], ["#3aa0f2", "#fff3cf", "#f4483f"], ["#19b8ac", "#ffffff", "#ff8b2b"]] as const, look);
  c.within({ turn: [0.05, -0.35, 0.06] }, () => {
    c.batch.within({}, () => {
      for (const [y, k, tint] of [[0.6, 0.72, "#ffffff"], [1.3, 0.88, hull], [2, 1, hull], [2.45, 1.05, trim]] as const) c.sheet(tint, [[-3.4 * k, -1.35 * k], [1.4 * k, -1.45 * k], [4.3 * k, 0], [1.4 * k, 1.45 * k], [-3.4 * k, 1.35 * k]], y > 2.2 ? 0.25 : 0.75, [0, y, 0], [Math.PI / 2, 0, 0]);
    });
    c.limb("#a86f45", [0.4, 2.2, 0], [0.4, 10, 0], 0.2, 0.13).limb("#a86f45", [0.4, 3.4, 0], [-3.2, 3.2, 0], 0.13);
    c.sheet(sail, [[0.2, 3.5], [0.2, 9.6], [-1.4, 6.8], [-3.1, 3.4]], 0.16).sheet(trim, [[0.7, 3.2], [3.7, 3], [0.7, 8.6]], 0.14);
    c.sheet(trim, [[0.4, 10], [0.4, 10.7], [-0.9, 10.3]], 0.12);
    c.ball(hull, [-1.1, 5, 0.1], [0.75, 0.75, 0.12]);
    c.within({ at: [2.4, 1.6, 0.8], turn: [0, 0.55, 0] }, () => c.eyes([0, 0.2, 0.2], 0.62, 0.5));
  });
  return [-1.8, 2.7, -0.6, 1.2];
};

const cricketbat: Shape = (c, look) => {
  const grip = pick(["#f4483f", "#3aa0f2", "#2f9a5a"], look);
  c.within({ turn: [0, -0.25, 0.14] }, () => {
    c.soft("#f0d49a", [0, 3.4, 0], [2.7, 6.8, 0.9], 0.35).soft("#e0bc7a", [0, 2.6, -0.4], [1.6, 4.8, 0.9], 0.3);
    c.hose("#f0d49a", [[0, 6.5, 0], [0, 7.4, 0]], [1.05, 0.42], 2, 8).drum(grip, [0, 8.4, 0], 0.42, 0.42, 2.6, undefined, 8);
    for (let i = 0; i < 5; i++) c.hoop("#ffffff", [0, 7.4 + i * 0.5, 0], 0.42, 0.06, [Math.PI / 2, 0, 0]);
    c.box(grip, [0, 5.4, 0.47], [2.3, 0.4, 0.06]);
    face(c, 4, 0.4, 0.55);
  });
  c.ball("#d3172f", [2.6, 1.3, 0.8], 1.3).hoop("#ffffff", [2.6, 1.3, 0.8], 1.24, 0.12, [0, 0.8, 0.4]);
  return [-1.4, 9.5, 0, 0.8];
};

const football: Shape = (c, look) => {
  const paint = pick(["#d9482a", "#ffd23a", "#f4483f"], look);
  c.within({ turn: [0, 0, -0.3], at: [0, 5, 0] }, () => {
    c.pot(paint, [[0, -4.9], [1.2, -4.3], [2.4, -2.6], [2.9, 0], [2.4, 2.6], [1.2, 4.3], [0, 4.9]], undefined, undefined, 14);
    for (const a of [0.8, 2.4, 3.9, 5.5]) c.hose("#8a2a1a", [-4.3, -2.6, 0, 2.6, 4.3].map((y): Spot => { const r = 2.93 * Math.cos((y / 4.95) * 1.5) ** 0.75 + 0.02; return [r * Math.sin(a), y, r * Math.cos(a)]; }), 0.1, 10, 5);
    c.limb("#ffffff", [0, 2, 2.4], [0, 3.6, 1.7], 0.11);
    for (let i = 0; i < 4; i++) c.box("#ffffff", [0, 2.1 + i * 0.46, 2.45 - i * 0.2], [0.8, 0.13, 0.16], [-0.35, 0, 0]);
    face(c, 0.5, 2.7, 0.75);
  });
  return [1.3, 9.6, 0, 1.1];
};

const tennisball: Shape = (c, look) => {
  c.ball(pick(["#d8f03a", "#ffe03a"], look), [0, 4.6, 0], 4.5);
  c.both((s) => c.hoop("#ffffff", [s * 3.9, 4.6, -0.2], 3, 0.22, [0, Math.PI / 2 - s * 0.35, 0]));
  c.both((s) => c.limb("#ffb0b8", [s * 1.2, 1, 3.3], [s * 1.1, 0.9, 3.35], 0.1));
  face(c, 5.2, 4.2, 0.95);
  return [0, 8.9, 0, 2.2];
};

const beachball: Shape = (c, look) => {
  const paints = pick([["#f4483f", "#ffffff", "#3aa0f2", "#ffffff", "#ffd23a", "#ffffff"], ["#ff8fb8", "#ffffff", "#19b8ac", "#ffffff", "#ffbf2e", "#ffffff"]], look);
  c.within({ at: [0, 4.6, 0], turn: [0.35, 0, -0.3] }, () => {
    paints.forEach((paint, k) => c.batch.add(slice(k), paint));
    c.both((s) => c.ball("#ffffff", [0, s * 4.4, 0], [0.9, 0.24, 0.9]));
  });
  face(c, 5.2, 4.2, 0.9);
  return [1.1, 8.8, 0, 2.2];
};
const slice = (k: number) => new THREE.SphereGeometry(4.5, 3, 10, (k / 6) * TAU, TAU / 6);

const bushranger: Shape = (c, look) => {
  const [tin, coat] = pick([["#8d97ad", "#b8864a"], ["#7a8296", "#6a5a4a"]] as const, look);
  c.both((s) => c.soft("#4a4450", [s * 0.95, 1.7, 0], [1.35, 3, 1.4], 0.25).soft("#5a3a28", [s * 0.95, 0.4, 0.35], [1.45, 0.8, 2.2], 0.25));
  c.sheet(coat, [[-2.6, 0.9], [2.6, 0.9], [1.9, 6], [-1.9, 6]], 1.1, [0, 0, -0.75]);
  c.soft(tin, [0, 4.5, 0.25], [3.4, 3.2, 1.7], 0.3).soft(tin, [0, 2.8, 0.45], [2.3, 0.9, 1.4], 0.2);
  for (const x of [-1.2, 1.2]) for (const y of [3.4, 5.6]) c.ball("#c8d0de", [x, y, 1.12], 0.17);
  // A tin pot over the head, with somebody looking out.
  c.drum(tin, [0, 7.9, 0], 1.45, 1.55, 3.4, undefined, 14).drum("#5a6276", [0, 9.6, 0], 1.5, 1.5, 0.16, undefined, 14);
  c.soft("#20222e", [0, 8.4, 1.05], [2.4, 0.75, 1.1], 0.2).eyes([0, 8.4, 1.35], 0.52, 0.32);
  c.both((s) => c.hose(coat, [[s * 1.7, 5.7, 0], [s * 3, 4.6, 0.5], [s * (s > 0 ? 3.4 : 2.2), s > 0 ? 6 : 3.4, 1.2]], [0.7, 0.58, 0.5], 6, 8).ball("#f2c49a", [s * (s > 0 ? 3.4 : 2.1), s > 0 ? 6.3 : 3.2, 1.3], 0.5));
  c.soft("#f4c84a", [3.4, 7.3, 1.3], [1.5, 1.5, 1.1], 0.4).limb("#f4c84a", [3.4, 8, 1.3], [3.4, 8.6, 1.3], 0.25, 0.5); // the loot
  return [0, 9.65, 0, 1.5];
};

const gnome: Shape = (c, look) => {
  const [cap, coat] = pick([["#f4303c", "#3a7ad0"], ["#2f9a5a", "#f4483f"], ["#8a4fb0", "#ffb02e"]] as const, look);
  c.both((s) => c.soft("#5a3a28", [s * 1, 0.6, 0.5], [1.7, 1.2, 2.6], 0.4));
  c.pot(coat, [[0, 0.8], [2.3, 1], [2.5, 2.6], [2, 4.2], [1.3, 5]], undefined, undefined, 14).hoop("#3a2a26", [0, 2.4, 0], 2.45, 0.26, [Math.PI / 2, 0, 0]).box("#ffd34a", [0, 2.4, 2.6], [0.9, 0.8, 0.3]);
  c.ball("#ffcfa4", [0, 5.6, 0.2], 1.65).ball("#ffffff", [0, 4.4, 1.1], [1.7, 1.8, 1]).ball("#ffffff", [0, 3.3, 1.6], [0.9, 1.1, 0.6]);
  c.both((s) => c.ball("#ffffff", [s * 0.7, 5.05, 1.75], [0.85, 0.35, 0.4], [0, 0, -s * 0.3]).hose(coat, [[s * 1.8, 4.2, 0], [s * 3, 3.4, 0.6], [s * 2.9, 4.4, 1.6]], [0.62, 0.5], 6, 8).ball("#ffcfa4", [s * 2.9, 4.6, 1.7], 0.5));
  c.ball("#ff9a8a", [0, 5.6, 1.95], [0.55, 0.48, 0.5]).eyes([0, 6.2, 1.5], 0.62, 0.42);
  c.hose(cap, [[0, 6.3, 0], [0.1, 8, -0.1], [0.5, 9.4, -0.1], [1.4, 10, 0]], [1.9, 1.3, 0.7, 0.1], 9, 12);
  c.limb("#a86f45", [2.9, 0.3, 2], [2.9, 8, 1.7], 0.16).limb("#a86f45", [2.9, 7.6, 1.7], [2.9, 7.7, 1.7], 0.4).sheet("#c8d0de", [[-0.7, 0], [0.7, 0], [0.55, 1.6], [0, 2], [-0.55, 1.6]], 0.16, [2.9, 7.6, 1.7]);
  return [-0.2, 8, 0, 1.1];
};

const guitar: Shape = (c, look) => {
  const [wood, edge] = pick([["#e8963a", "#8a4a24"], ["#ffc72e", "#a4682a"], ["#d8482a", "#5a2020"]] as const, look);
  const body = (k: number): Array<[number, number]> => round((a) => { const s = Math.sin(a); return k * (s < 0 ? 2.75 : 2.1) * (1 - 0.24 * Math.exp(-((s - 0.12) ** 2) / 0.05)); }, 32).map(([x, y]) => [x, y + 2.9]);
  c.within({ turn: [0, -0.15, -0.14] }, () => {
    c.sheet(edge, body(1.04), 1.3).sheet(wood, body(0.95), 1.5);
    c.ball("#3a2420", [0, 3.4, 0.72], [0.85, 0.85, 0.12]).hoop("#fff3cf", [0, 3.4, 0.78], 0.98, 0.09);
    c.box("#4a2a20", [0, 1.7, 0.85], [1.7, 0.36, 0.26]).box("#5a3a28", [0, 6.3, 0.75], [0.8, 5, 0.4]).soft(edge, [0, 9.4, 0.6], [1.35, 1.8, 0.5], 0.15);
    for (let i = 0; i < 6; i++) c.box("#ffe9b4", [0, 4.9 + i * 0.68, 0.97], [0.8, 0.07, 0.06]);
    for (const x of [-0.24, -0.08, 0.08, 0.24]) c.limb("#ffffff", [x, 1.7, 1.02], [x, 9, 1.02], 0.025);
    for (const y of [8.9, 9.4, 9.9]) c.both((s) => c.ball("#ffffff", [s * 0.95, y, 0.6], [0.3, 0.17, 0.2]));
    c.within({ at: [0, 2.4, 0] }, () => c.eyes([0, -0.1, 0.72], 1.35, 0.5));
  });
  return [1.4, 10.1, 0.4, 0.9];
};

const letterbox: Shape = (c, look) => {
  const paint = pick(["#e8303a", "#f4483f", "#3a7ad0"], look);
  c.drum("#3a3442", [0, 0.4, 0], 2.3, 2.5, 0.8, undefined, 14).drum(paint, [0, 4, 0], 2, 2, 6.6, undefined, 16).drum(paint, [0, 7.5, 0], 2.4, 2.4, 0.5, undefined, 16);
  c.dome(paint, [0, 7.7, 0], [2.3, 1.5, 2.3]).ball("#ffd34a", [0, 9.3, 0], 0.36);
  c.box("#20222e", [0, 6.3, 1.86], [2.1, 0.36, 0.4]).box(paint, [0, 6.65, 2.02], [2.5, 0.24, 0.5]).box("#ffffff", [0.2, 6.7, 2.2], [1.5, 1, 0.12], [0.5, 0, 0.14]);
  c.hoop("#ffd34a", [0, 1.1, 0], 2.05, 0.16, [Math.PI / 2, 0, 0]);
  face(c, 4.8, 1.8, 0.6);
  return [0, 9, 0, 1.8];
};

const minecart: Shape = (c, look) => {
  const gold = pick(["#ffd23a", "#4a4450", "#c8d0de"], look);
  c.within({ turn: [0, -0.4, 0] }, () => {
    for (const z of [-1.5, 1.5]) c.box("#8d97ad", [0, 0.25, z], [9, 0.3, 0.3]);
    for (let i = 0; i < 5; i++) c.box("#8a5a34", [-3.6 + i * 1.8, 0, 0], [0.8, 0.3, 4.4]);
    for (const x of [-1.9, 1.9]) for (const z of [-1.55, 1.55]) c.drum("#3a3f52", [x, 1.2, z], 0.95, 0.95, 0.4, [Math.PI / 2, 0, 0], 12);
    c.batch.add(new THREE.CylinderGeometry(4.5, 3.2, 4, 4, 1).rotateY(Math.PI / 4), pick(["#a4562a", "#6a7288", "#3a7a5a"], look), { at: [0, 3.9, 0], scale: [1, 1, 0.68] });
    c.box("#3a3f52", [0, 5.8, 0], [6.8, 0.5, 4.7]);
    for (const [x, y, z, r] of [[-1.8, 6.5, 0.3, 1.3], [0, 7, -0.3, 1.6], [1.8, 6.5, 0.2, 1.3], [-0.8, 6.6, 1.1, 1.1], [0.9, 6.7, 1, 1.05], [0.2, 8.2, 0, 1.1]] as const) c.batch.add(new THREE.IcosahedronGeometry(r, 0), gold, { at: [x, y, z], turn: [x, y, z] });
    face(c, 4.4, 2.05, 0.65);
  });
  return [0.2, 9.2, 0, 1.2];
};

const nugget: Shape = (c, look) => {
  c.batch.add(new THREE.IcosahedronGeometry(4, 1), pick(["#ffc72e", "#ffd84a"], look), { at: [0, 4.2, 0], scale: [1.05, 1.02, 0.85], turn: [0.3, 0.4, 0.2] });
  for (const [x, y, z, r] of [[-2.8, 2.6, 0.8, 1.9], [2.9, 3, 0.4, 2], [1.4, 7, -0.2, 1.8], [-1.8, 6.4, 0.2, 1.7], [0.4, 1.8, 2, 1.7]] as const) c.batch.add(new THREE.IcosahedronGeometry(r, 0), pick(["#ffdc5a", "#f4b020"], x > 0 ? 0 : 1), { at: [x, y, z], turn: [x, y, z] });
  for (const [x, y, s] of [[3.6, 7.6, 1], [-4, 5.6, 0.7]] as const) c.sheet("#ffffff", round((a) => s * (0.25 + 0.95 * Math.abs(Math.cos(2 * a)) ** 5), 24), 0.12, [x, y, 1.6]);
  face(c, 4.9, 3.2, 0.82);
  return [1, 8.6, 0, 1.6];
};

const sunglasses: Shape = (c, look) => {
  const [frame, lens] = pick([["#ff4f8f", "#3a4a8a"], ["#ffd23a", "#2a5a6a"], ["#19b8ac", "#5a2f6a"], ["#ffffff", "#e87a2a"]] as const, look);
  c.both((s) => {
    const cut = (k: number) => round((a) => { const [x, y] = [Math.cos(a), Math.sin(a)]; return k / (Math.abs(x / 2.5) ** 3.4 + Math.abs(y / (y > 0 ? 2 : 2.3)) ** 3.4) ** (1 / 3.4); }, 24);
    c.sheet(frame, cut(1.14), 0.9, [s * 2.9, 4.2, 0], [0, s * 0.12, 0]).sheet(lens, cut(0.9), 1.1, [s * 2.9, 4.2, 0], [0, s * 0.12, 0]);
    c.limb("#ffffff", [s * 2.9 - 1.1, 5.1, 0.7], [s * 2.9 - 0.3, 5.6, 0.7], 0.17);
    c.hose(frame, [[s * 5.6, 5.2, -0.4], [s * 5.7, 5.2, -4], [s * 5.4, 3.2, -6]], [0.42, 0.36, 0.46], 8, 7);
  });
  c.hose(frame, [[-0.9, 5, 0.2], [0, 5.4, 0.3], [0.9, 5, 0.2]], 0.42, 4, 8);
  c.ball("#ffd9b0", [0, 2.2, -0.5], [1.4, 2.4, 1.2]); // a nose to sit on
  return [0, 6.2, 0, 1.8];
};

const surfboard: Shape = (c, look) => {
  const [board, stripe] = pick([["#fff3cf", "#ff7a4a"], ["#8fdcf4", "#ff4f8f"], ["#ffd23a", "#19b8ac"], ["#ffffff", "#3a6ad0"]] as const, look);
  const cut = (k: number): Array<[number, number]> => Array.from({ length: 24 }, (_, i) => { const t = (i < 12 ? i : 24 - i) / 12; const w = 1.75 * Math.sin(Math.PI * (0.06 + t * 0.94)) ** 0.6; return [(i < 12 ? 1 : -1) * w * k, 5 + (t * 10 - 5) * (0.5 + k / 2)]; });
  c.within({ turn: [-0.1, -0.25, 0.1] }, () => {
    c.sheet(stripe, cut(1), 0.55).sheet(board, cut(0.86), 0.7).box(stripe, [0, 4.8, 0], [0.32, 8.4, 0.78]);
    c.box(stripe, [0, 2.6, 0], [2.7, 0.55, 0.76]).ball("#ffbf2e", [0, 3.5, 0.35], [0.85, 0.85, 0.12]);
    c.sheet(stripe, [[0, 0], [0.4, 1.5], [1.6, 0.1]], 0.2, [0, 0.8, -0.4], [0, Math.PI / 2, 0]);
    face(c, 6.9, 0.35, 0.5);
  });
  // Sand it's been stuck in.
  c.dome("#ffe0a4", [0, -0.1, 0], [3.2, 1.1, 2]).ball("#ff8fb8", [2, 0.9, 1], [0.45, 0.35, 0.3]);
  return [-0.9, 9.8, -1, 0.9];
};

const thong: Shape = (c, look) => {
  const [sole, strap] = pick([["#3aa0f2", "#ffd23a"], ["#ff4f8f", "#ffffff"], ["#62cf45", "#ff8b2b"], ["#ffbf2e", "#f4483f"]] as const, look);
  const cut = (k: number): Array<[number, number]> => Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * TAU; const y = Math.sin(a); return [k * (y > 0 ? 2.4 : 1.8 + 0.35 * y * y) * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.75, 5 + k * 4.9 * y]; });
  c.within({ turn: [-0.18, -0.35, 0.08] }, () => {
    c.sheet("#ffffff", cut(1), 0.75).sheet(sole, cut(0.97), 0.95);
    for (let i = 0; i < 5; i++) c.box("#ffffff", [0, 1.4 + i * 0.6, 0.48], [2.2, 0.1, 0.05]);
    c.both((s) => c.hose(strap, [[s * 2.1, 4, 0.2], [s * 1.7, 5.6, 1.5], [0, 7.6, 0.7]], [0.42, 0.45, 0.36], 8, 7));
    c.ball(strap, [0, 7.7, 0.6], 0.5).ball("#ffffff", [0, 7.8, 1.1], [0.55, 0.55, 0.2]);
    face(c, 4, 0.5, 0.6);
  });
  return [-0.8, 9.6, -1.4, 1.3];
};

const umbrella: Shape = (c, look) => {
  const paints = pick([["#f4483f", "#ffffff"], ["#3aa0f2", "#ffe682"], ["#19b8ac", "#ffffff"], ["#ff8fb8", "#fff3cf"]] as const, look);
  c.within({ turn: [0.08, 0, 0.14] }, () => {
    c.drum("#ffffff", [0, 4.4, 0], 0.22, 0.22, 9, undefined, 8);
    for (let k = 0; k < 8; k++) c.batch.add(new THREE.ConeGeometry(5, 2.8, 2, 1, true, (k / 8) * TAU, TAU / 8), paints[k % 2]!, { at: [0, 8.2, 0] }).add(new THREE.ConeGeometry(4.8, 2.6, 2, 1, true, (k / 8) * TAU, TAU / 8).scale(-1, 1, 1), paints[k % 2]!, { at: [0, 8.1, 0] });
    c.ball(paints[0], [0, 9.8, 0], 0.42);
  });
  // Deck chair and a bucket.
  c.within({ at: [1.6, 0, 1.6], turn: [0, -0.4, 0] }, () => {
    c.both((s) => c.limb("#c98a4a", [s * 1.1, 0, 1.3], [s * 1.1, 3.6, -1.5], 0.13).limb("#c98a4a", [s * 1.1, 0, -1.3], [s * 1.1, 1.8, 1.3], 0.13));
    c.box(paints[0], [0, 1.4, 0.4], [2, 0.12, 2], [0.12, 0, 0]).box(paints[0], [0, 2.5, -0.95], [2, 2.5, 0.12], [-0.7, 0, 0]);
  });
  c.drum(paints[0], [-2, 0.7, 1.8], 0.8, 0.55, 1.3, undefined, 10).ball("#ffe0a4", [-2, 1.4, 1.8], [0.7, 0.4, 0.7]);
  return [-1.2, 9.5, 0.7, 1];
};

const wave: Shape = (c, look) => {
  const [deep, light] = pick([["#2f8fd8", "#7fdcf4"], ["#19a8b0", "#a4f0e4"]] as const, look);
  const curl = (k: number): Array<[number, number]> => [[-5, 0], [5.2, 0], [4.4, 1], [2.6, 1.2], [1, 2.2], [0.6, 4], [1.2, 5.8], [2.8, 6.7], [4.2, 6.2], [4.4, 5.2], [5.2, 6.4], [4.6, 8.1], [2.6, 9.2], [0, 8.8], [-2.2, 6.8], [-3.6, 3.6]].map(([x, y]) => [x! * k, y! * k]);
  c.sheet(deep, curl(1), 3).sheet(light, curl(0.88), 3.3, [-0.1, 0.1, 0]).sheet(deep, curl(0.74), 3.5, [-0.4, 0.1, 0]);
  for (const [x, y, r] of [[4.9, 5.6, 0.9], [5, 6.9, 1], [4.2, 8.2, 1.05], [2.7, 9.1, 1], [1.1, 9.2, 0.8], [4, 5, 0.7], [4.7, 0.7, 0.9], [3.4, 1.1, 0.7]] as const) c.ball("#ffffff", [x, y, 0], [r, r, 1.9]);
  c.within({ at: [-1.1, 0.2, 0] }, () => face(c, 5.6, 1.75, 0.8));
  return [-0.4, 8.9, 0, 1.6];
};

const beagle: Shape = (c, look) => {
  const [coat, ear] = pick([["#ffffff", "#c9783a"], ["#ffffff", "#4a3a34"], ["#fff3dd", "#e0964a"]] as const, look);
  // A beagle sitting up, and very pleased about it.
  c.hose(coat, [[0, 0.8, -0.9], [0, 2.6, -0.4], [0, 5, 0.1]], [1.9, 2.1, 1.35], 8, 11).ball(ear, [0, 3.4, -1.1], [1.75, 2.1, 1.5]);
  c.both((s) => {
    c.limb(coat, [s * 0.9, 4, 0.9], [s * 1, 0.5, 1.5], 0.68, 0.55).ball(coat, [s * 1, 0.4, 1.95], [0.7, 0.42, 0.95]);
    c.ball(ear, [s * 1.9, 1.3, -0.3], [0.9, 1.25, 1.4]).ball(coat, [s * 2.1, 0.4, 0.8], [0.62, 0.4, 1.1]);
  });
  c.hose((t) => (t > 0.7 ? "#ffffff" : ear), [[0, 1, -2.4], [-1.4, 1.6, -3.1], [-2.4, 3.4, -2.8]], [0.42, 0.34, 0.12], 8, 7);
  c.hoop("#f4303c", [0, 5.5, 0.15], 1.3, 0.3, [Math.PI / 2 - 0.15, 0, 0]).ball("#ffd34a", [0, 4.95, 1.5], [0.42, 0.42, 0.16]);
  c.ball(coat, [0, 7.4, 0.3], [2, 1.85, 1.75]).ball(ear, [0, 8, -0.15], [2.02, 1.45, 1.7]).ball(coat, [0, 8.2, 1.1], [0.42, 1.1, 0.95]).ball(coat, [0, 6.8, 1.8], [1.15, 0.85, 1.05]);
  c.ball("#2b2430", [0, 7.25, 2.75], [0.55, 0.4, 0.35]).ball("#ff8fa0", [0.25, 6, 2.55], [0.36, 0.55, 0.16]).hoop("#4a2430", [0, 6.55, 2.6], 0.55, 0.08, [0, 0, Math.PI], Math.PI);
  c.both((s) => c.ball(ear, [s * 2.05, 6.7, 0.1], [0.42, 1.75, 0.95], [0, 0, s * 0.12]));
  c.eyes([0, 7.85, 1.65], 0.8, 0.5);
  return [0, 9.2, 0.2, 1.7];
};

export const BITS = {
  boot: boot(false), gumboot: boot(true), hat, beanie, barrel, anchor, boat, cricketbat, football, tennisball, beachball, bushranger, gnome, guitar, letterbox, minecart, nugget,
  sunglasses, surfboard, thong, umbrella, wave, beagle,
} satisfies Record<string, Shape>;
