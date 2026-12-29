// Big things out of the water. See clay.ts.

import { TAU, round, type Clay, type Shape, type Spot } from "./clay";

const pick = <T>(list: readonly T[], look: number): T => list[look % list.length]!;
const grin = (c: Clay, x: number, y: number, z: number, r: number, paint = "#4a2430") => c.hoop(paint, [x, y, z], r, r * 0.16, [0, 0, Math.PI], Math.PI);

/** Side on and leaping, nose up to the right. */
const fish = (o: { coats: Array<[back: string, belly: string, fins: string]>; deep: number; long?: number; bill?: number; sail?: number; dots?: string; stripes?: string; tail?: number }): Shape => (c, look) => {
  const [back, belly, fins] = pick(o.coats, look);
  const long = o.long ?? 1;
  const line: Spot[] = [[-3.4 * long, 1.8, -0.5], [-2 * long, 2.6, 0], [0, 5, 0.1], [1.6 * long, 7.6, 0.1], [2 * long, 9, 0]];
  const d = o.deep;
  c.hose(back, line, [0.35, d * 0.55, d * 0.95, d, d * 0.85, 0.3], 14, 10, 0.72);
  c.hose(belly, line.map(([x, y, z]): Spot => [x + 0.34 * d, y - 0.24 * d, z]), [0.25, d * 0.42, d * 0.75, d * 0.8, d * 0.62, 0.2], 14, 9, 0.78);
  const t = o.tail ?? 1;
  c.sheet(fins, [[0.5, 0.2], [-1.4 * t, 2.1 * t], [-1.1 * t, 0.2], [-2.4 * t, -1.5 * t], [0.4, -0.5]], 0.32, [-3.3 * long, 1.9, -0.5]);
  if (o.sail) c.sheet(fins, [[-1.7 * long, 3], [0.9 * long, 7.6], [0.5 * long, 7.7 + o.sail * 0.9], [-1.1 * long, 6 + o.sail], [-2.2 * long, 4 + o.sail * 0.6]], 0.24, [-0.3, 0.2, 0]);
  else c.sheet(fins, [[-1.6 * long, 3.4], [0.4 * long, 6.6], [-0.7, 7.4], [-1.9 * long, 5.3]], 0.28, [-d * 0.45, d * 0.35, 0]);
  c.within({ at: [0.9 * long, 5.3, d * 0.6], turn: [0.3, -0.3, 0] }, () => c.sheet(fins, [[0, 0.3], [-1.7, -0.6], [-1.9, -1.6], [0.2, -0.5]], 0.24));
  if (o.bill) c.cone(back, [2.05 * long + o.bill * 0.1, 8.7 + o.bill / 2, 0], 0.32, o.bill + 0.8, [0, 0, -0.16]);
  for (let i = 0; i < 9 && o.dots; i++) c.ball(o.dots, [-1.7 + i * 0.4 + (i % 2) * 0.4, 3.5 + i * 0.52 - (i % 2) * 0.5, d * 0.7], [0.17, 0.17, 0.12]);
  if (o.stripes) for (let i = 0; i < 4; i++) c.hose(o.stripes, [[-1.5 * long + i * 0.75, 4 + i * 1.05, d * 0.6], [-1 * long + i * 0.75, 3.5 + i, d * 0.74]], 0.1, 2, 5);
  c.eye([1.75 * long, 7.5, d * 0.62], 0.48);
  c.hoop("#4a2430", [2.2 * long, 7.1, d * 0.5], 0.42, 0.08, [0, 0, -2.2], 2);
  return [1.7 * long - (o.bill ? 0.5 : 0), o.bill ? 8.4 : 9, 0, 1];
};

/** Fat and friendly, out of the water, tail in the air. */
const whale: Shape = (c, look) => {
  const [back, belly] = pick([["#3f6fb0", "#eaf4ff"], ["#4a5a78", "#f4f4f0"], ["#2f8fb8", "#fff3cf"]] as const, look);
  c.hose(back, [[1.8, 2.3, 0.6], [0, 2.9, 0], [-2.6, 2.7, -0.2], [-4.6, 4, -0.4], [-5, 6.2, -0.4]], [1.7, 2.9, 2.7, 1.4, 0.5], 14, 12);
  c.ball(back, [1.6, 3, 0.5], [2.8, 2.9, 2.6]).ball(belly, [1.6, 1.9, 0.75], [2.75, 1.9, 2.6]);
  for (let i = 0; i < 4; i++) c.hoop("#a8bcd8", [1.6 + (i - 1.5) * 0.9, 1.5, 0.9], 2.1 - Math.abs(i - 1.5) * 0.35, 0.08, [0.1, Math.PI / 2, 0.4], 1.7);
  c.both((s) => {
    c.within({ at: [-5, 6.2, -0.4], turn: [0, 0.3, 0] }, () => c.sheet(back, s > 0 ? [[0, -0.4], [2.2, 0.9], [2.7, 2.2], [1, 1.5], [0, 0.6]] : [[0, 0.6], [-1, 1.5], [-2.7, 2.2], [-2.2, 0.9], [0, -0.4]], 0.45));
    c.eye([1.7 + s * 1.5, 3.7, 2.5 - (s < 0 ? 0.2 : 0)], 0.6, s * 0.1);
  });
  c.ball(back, [3.6, 1.2, 2], [0.8, 0.35, 1.9], [0.3, 0.5, -0.3]).ball(back, [-1.6, 1.3, 2.3], [1.9, 0.36, 0.85], [0.4, 0.3, 0.2]);
  c.hoop("#2a3a5a", [1.7, 3.6, 2.55], 1.6, 0.1, [0.3, 0, Math.PI + 0.5], Math.PI - 1);
  for (const [x, y] of [[-1.2, 8.4], [1.2, 8.4], [0, 9.4]] as const) c.hose("#a8e4ff", [[1.1, 5.6, 0], [1.1 + x * 0.35, 7.4, 0], [1.1 + x, y, 0], [1.1 + x * 1.6, y - 0.7, 0]], [0.28, 0.32, 0.34, 0.4], 7, 7);
  return [2.4, 5.7, 0.7, 1.8];
};

const dolphin: Shape = (c, look) => {
  const back = pick(["#5a9ad8", "#7a9ab8", "#4ab0d8"], look);
  const line: Spot[] = [[-3.4, 1.9, 0], [-2.6, 4, 0], [-0.8, 6.6, 0], [1.6, 7.6, 0.2], [3.4, 6.6, 0.4]];
  c.hose(back, line, [0.4, 1.05, 1.75, 1.7, 1.15, 0.6], 14, 10);
  c.hose("#f4f8ff", line.slice(1).map(([x, y, z]): Spot => [x + 0.2, y - 0.5, z + 0.25]), [0.4, 1.3, 1.3, 0.8, 0.3], 12, 9);
  c.hose(back, [[3, 6.6, 0.4], [4, 6, 0.55], [4.9, 5.7, 0.65]], [0.75, 0.42, 0.3], 5, 8);
  c.sheet(back, [[-0.4, 0], [1.4, 0.3], [-0.7, 2.1]], 0.35, [-0.7, 8, 0], [0, 0, 0.25]);
  c.within({ at: [-3.4, 1.9, 0], turn: [0, 0.6, 0.3] }, () => c.sheet(back, [[0, 0.5], [-2, 0], [-2.1, -0.8], [0, -0.3], [2.1, -0.8], [2, 0]], 0.35));
  c.within({ at: [1, 6, 1.2], turn: [0.5, 0, 0.4] }, () => c.sheet(back, [[0.4, 0.2], [-0.5, 0.2], [-1.4, -1.8]], 0.28));
  c.eye([3, 7.1, 1.15], 0.42).hoop("#2a4a6a", [4, 6.2, 1.05], 0.6, 0.07, [0, 0, -2.6], 1.8);
  c.hose("#8fdcf4", [[-3.4, -0.5, 0], [-3.6, 1, 0], [-3.4, 2.1, 0]], [1.5, 0.7, 0.5], 5, 9);
  for (const [x, y] of [[-5, 1.6], [-4.4, 2.6], [-2, 2], [-2.4, 0.9]] as const) c.ball("#e4faff", [x, y, 0.3], 0.34);
  return [1.6, 9, 0.2, 1.3];
};

const seal: Shape = (c, look) => {
  const coat = pick(["#6f7a92", "#8a6a54"], look);
  c.hose(coat, [[-4.4, 0.9, -1], [-2.4, 1.2, -0.6], [-0.2, 2, 0], [0.8, 4.4, 0.3], [0.8, 6.4, 0.6]], [0.5, 1.4, 2.1, 1.8, 1.2, 1], 12, 10);
  c.ball(coat, [0.8, 6.8, 0.8], [1.45, 1.35, 1.4]);
  c.both((s) => {
    c.ball("#dfe4ec", [0.8 + s * 0.4, 6.45, 2.05], [0.55, 0.42, 0.42]);
    c.limb("#ffffff", [0.8 + s * 0.5, 6.4, 2.35], [0.8 + s * 1.9, 6.6, 2.3], 0.05).limb("#ffffff", [0.8 + s * 0.5, 6.3, 2.35], [0.8 + s * 1.8, 6, 2.3], 0.05);
    c.ball(coat, [0.4 + s * 2.4, 0.9, 1.3], [1.7, 0.36, 0.9], [0.2, -s * 0.4, -s * 0.35]).ball(coat, [-5, 0.8, -1 + s * 0.6], [1.3, 0.28, 0.5], [0, s * 0.5, 0.2]);
  });
  c.ball("#2b2832", [0.8, 6.85, 2.35], [0.3, 0.22, 0.2]).eyes([0.8, 7.3, 1.75], 0.62, 0.44);
  const b = [0.8, 9.2, 1.6] as const;
  c.ball("#ffffff", [...b], 1.25);
  for (let k = 0; k < 3; k++) c.hoop(pick(["#f4483f", "#3aa0f2", "#ffbf2e"], look + k), [...b], 1.12, 0.2, [0.3, (k / 3) * Math.PI, 0]);
  return [0.8, 10.4, 1.6, 1];
};

const crab: Shape = (c, look) => {
  const [coat, under] = pick([["#f4583a", "#ffd0a0"], ["#3a7ac0", "#d8ecff"], ["#e07a2a", "#fff3cf"]] as const, look);
  c.ball(coat, [0, 3.4, 0], [3.3, 1.7, 2.2]).ball(under, [0, 2.8, 0.35], [2.9, 1.25, 2.05]);
  c.both((s) => {
    for (let k = 0; k < 3; k++) c.hose(coat, [[s * 2.4, 2.9, -0.9 + k * 0.7], [s * (4 + k * 0.2), 3.5 - k * 0.2, -1.4 + k], [s * (4.6 + k * 0.1), 0.1, -1.6 + k * 1.3]], [0.42, 0.36, 0.14], 6, 7);
    c.hose(coat, [[s * 2.6, 3.7, 1], [s * 4, 4.6, 1.5], [s * 3.6, 6.4, 1.5]], [0.55, 0.5, 0.6], 6, 8);
    c.within({ at: [s * 3.5, 6.8, 1.5], turn: [0, 0, s * 0.25] }, () => {
      c.hose(coat, [[0, 0, 0], [s * 1.1, 1.1, 0], [s * 0.7, 3, 0]], [0.8, 1, 0.12], 7, 9).hose(coat, [[0, 0.1, 0], [-s * 0.9, 1.1, 0], [-s * 0.5, 2.5, 0]], [0.7, 0.62, 0.1], 7, 8);
      c.ball("#ffffff", [s * 0.62, 1.6, 0.55], [0.2, 0.36, 0.2]);
    });
    c.limb(coat, [s * 0.9, 4.6, 0.9], [s * 1, 6, 1.2], 0.26);
  });
  c.eyes([0, 6.2, 1.3], 1, 0.72);
  grin(c, 0, 3.6, 2.2, 0.9);
  return [0, 5, 0, 1.7];
};

const lobster: Shape = (c, look) => {
  const coat = pick(["#f4382a", "#ff6a2e", "#3a6ad0"], look);
  c.hose((t) => (Math.floor(t * 7) % 2 ? coat : "#ff9a7a"), [[0, 0.3, 1.2], [0, 0.6, -0.4], [0, 2.2, -1], [0, 4, -0.5]], [1.1, 1.25, 1.35, 1.5], 14, 10);
  for (const a of [-0.7, 0, 0.7]) c.ball(coat, [Math.sin(a) * 1.4, 0.3, 1.6 + Math.cos(a) * 0.6], [0.6, 0.22, 1], [0, a, 0]);
  c.ball(coat, [0, 5.4, 0], [1.75, 2.3, 1.6]);
  c.both((s) => {
    for (let k = 0; k < 3; k++) c.hose(coat, [[s * 1.3, 4.4 + k * 0.6, 0.4], [s * 2.6, 4 + k * 0.6, 0.9], [s * 2.9, 2.8 + k * 0.6, 1.3]], [0.26, 0.2, 0.08], 5, 6);
    c.hose(coat, [[s * 1.4, 6, 0.2], [s * 2.9, 6, 0.6], [s * 3, 7.4, 0.8]], [0.5, 0.46, 0.55], 6, 8);
    c.hose(coat, [[s * 3, 7.4, 0.8], [s * 3.9, 8.5, 0.8], [s * 3.4, 10.2, 0.8]], [0.7, 0.95, 0.12], 7, 9).hose(coat, [[s * 3, 7.5, 0.8], [s * 2.3, 8.4, 0.8], [s * 2.6, 9.6, 0.8]], [0.6, 0.55, 0.1], 6, 8);
    c.hose(coat, [[s * 0.6, 7.3, 0.6], [s * 1.2, 9, 0.8], [s * 2, 10.4, -0.4]], [0.16, 0.1, 0.05], 8, 5);
  });
  c.eyes([0, 7, 1.15], 0.68, 0.55);
  grin(c, 0, 5.8, 1.5, 0.6, "#5a1420");
  return [0, 7.6, 0, 1.4];
};

const prawn: Shape = (c, look) => {
  const [coat, band] = pick([["#ff9a6a", "#ff7a4a"], ["#ffb0a0", "#ff8a7a"], ["#8aa8b0", "#6a8a98"]] as const, look);
  c.hose((t) => (Math.floor(t * 9) % 2 ? coat : band), [[2.6, 0.6, 0], [0.4, 0.8, 0], [-1.8, 2.4, 0], [-2.2, 5.2, 0], [-0.4, 7.7, 0.1], [2.2, 8.2, 0.2]], [0.5, 1, 1.45, 1.7, 1.75, 1.5, 0.6], 18, 10);
  for (const a of [-0.5, 0, 0.5]) c.ball("#ff6a4a", [3.7, 0.6 + a * 0.9, a * 0.7], [1.3, 0.45, 0.3], [0, 0, a]);
  c.cone(coat, [3.6, 8.6, 0.2], 0.4, 2.6, [0, 0, -1.4]);
  for (let k = 0; k < 6; k++) { const a = 0.4 + k * 0.42; c.hose(band, [[-0.6 + Math.sin(a - 0.4) * -0.2 + k * 0.1, 2.3 + k * 0.85, 0.7], [0.7 + k * 0.18, 2.3 + k * 0.78, 1], [1.2 + k * 0.22, 1.5 + k * 0.82, 0.9]], [0.24, 0.17, 0.07], 5, 6); }
  c.both((s) => c.hose("#ff6a4a", [[2.6, 8, 0.2 + s * 0.4], [4.6, 9.4, 0.5 + s * 0.8], [5, 6, 0.7 + s], [4, 3.4, 0.6 + s]], [0.13, 0.1, 0.05], 12, 5));
  c.eye([2, 9, 1.3], 0.62).eye([2.2, 9.2, -0.5], 0.55);
  c.hoop("#8a2a20", [2.2, 7.8, 1.3], 0.5, 0.09, [0, 0, Math.PI + 0.3], 2.4);
  return [0.6, 9.3, 0.2, 1.4];
};

const octopus: Shape = (c, look) => {
  const [coat, sucker] = pick([["#ff6fa8", "#ffd0e4"], ["#8a5fd0", "#e0d0ff"], ["#ff8b4a", "#ffe0c0"]] as const, look);
  c.ball(coat, [0, 6.8, -0.1], [2.7, 3, 2.5]).ball(coat, [0, 4.4, 0], [2.3, 1.6, 2.1]);
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * TAU;
    const at = (r: number, y: number, twist = 0): Spot => [Math.sin(a + twist) * r, y, Math.cos(a + twist) * r * 0.8];
    const up = k === 2 || k === 5 ? 4 : 0;
    c.hose(coat, up ? [at(1.3, 3.8), at(3.2, 2.6), at(4.6, 4), at(4.4, 6.6, 0.1)] : [at(1.3, 3.8), at(2.9, 1.6), at(4.2, 0.4), at(4.9, 1.4, 0.2), at(4.2, 1.7, 0.32)], [0.95, 0.75, 0.55, 0.2], 10, 8);
    if (up) for (let i = 0; i < 3; i++) c.ball(sucker, at(4.15 - i * 0.05, 3.9 + i * 0.8, 0.05), 0.24);
  }
  c.eyes([0, 6.4, 2], 0.95, 0.82);
  c.hoop("#6a2048", [0, 5, 2.1], 0.7, 0.12, [0.2, 0, Math.PI], Math.PI);
  return [0, 9.5, -0.1, 2];
};

const seahorse: Shape = (c, look) => {
  const [coat, fin] = pick([["#ffb02e", "#ff7a4a"], ["#ff8fb8", "#b070e0"], ["#4ac0b0", "#ffe682"]] as const, look);
  c.hose((t) => (Math.floor(t * 13) % 2 && t < 0.8 ? fin : coat), [[1.1, 1.5, 0], [0.4, 0.5, 0], [-0.9, 0.9, 0], [-0.8, 2.6, 0], [0.4, 4.6, 0], [0.2, 6.6, 0], [-0.4, 8, 0]], [0.2, 0.36, 0.55, 0.95, 1.65, 1.3, 1], 26, 10);
  c.ball(coat, [0.1, 8.5, 0.1], [1.35, 1.15, 1.1]).hose(coat, [[0.9, 8.2, 0.2], [2.2, 7.7, 0.3], [3, 7.5, 0.35]], [0.62, 0.4, 0.52], 5, 8);
  c.sheet(fin, [[0, 1.3], [-1.9, 0.8], [-1.5, 0], [-1.9, -0.7], [0, -1.1]], 0.25, [-0.9, 5, 0]);
  for (const [x, y, a] of [[-0.9, 9.5, 0.5], [-0.2, 9.9, 0.1], [0.5, 9.7, -0.3], [-1.2, 8.6, 1]] as const) c.cone(fin, [x, y, 0], 0.32, 1.1, [0, 0, a]);
  c.eye([0.55, 8.8, 0.95], 0.52);
  return [0, 9.4, 0, 1.2];
};

const turtle: Shape = (c, look) => {
  const [skin, shell, patch] = pick([["#7fc84a", "#8a6a3a", "#b8904a"], ["#4ab890", "#3a7a5a", "#7ab06a"], ["#9ac8a0", "#a85a3a", "#d98a4a"]] as const, look);
  c.within({ turn: [0.35, -0.5, 0.12], at: [0, 1, 0] }, () => {
    c.dome(shell, [0, 2.7, 0], [3.7, 3.3, 3]).ball("#fff0c0", [0, 2.6, 0], [3.5, 0.9, 2.85]).hoop(patch, [0, 2.8, 0], 3.3, 0.35, [Math.PI / 2, 0, 0]);
    c.ball(patch, [0, 5.75, 0], [1.1, 0.4, 1]);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; c.ball(patch, [2.4 * Math.sin(a), 4.75, 1.95 * Math.cos(a)], [0.95, 0.75, 0.75], [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.7]); }
    c.both((s) => c.ball(skin, [2.4, 2.2, s * 3.3], [1, 0.38, 2.2], [s * 0.35, -s * 0.5, 0]).ball(skin, [-2.9, 2.2, s * 2.2], [0.85, 0.34, 1.4], [s * 0.2, s * 0.7, 0]));
    c.limb(skin, [2.8, 3, 0], [4.8, 4.5, 0], 1, 0.9);
    c.within({ at: [5.2, 5, 0], turn: [-0.2, 0.9, 0] }, () => { c.ball(skin, [0, 0, 0], [1.3, 1.25, 1.35]).eyes([0, 0.4, 1], 0.62, 0.48); grin(c, 0, -0.35, 1.25, 0.5); });
  });
  return [-0.3, 6.9, 1, 2];
};

const stingray: Shape = (c, look) => {
  const [back, belly] = pick([["#4a6fa8", "#e4f0ff"], ["#8a7ab0", "#f4ecff"], ["#6a7a78", "#f0f4e8"]] as const, look);
  c.within({ at: [0, 5.4, 0], turn: [0.45, 0, 0.15] }, () => {
    const wing = round((a) => 2.7 + 2.5 * Math.abs(Math.cos(a)) ** 1.6 - 0.3 * Math.sin(a), 28);
    c.sheet(back, wing, 0.7, [0, 0, -0.2]).sheet(belly, wing.map(([x, y]) => [x * 0.93, y * 0.93]), 0.5, [0, 0, 0.2]);
    c.ball(back, [0, 0.3, -0.3], [2, 2.6, 1.1]).ball(belly, [0, 0.2, 0.2], [1.7, 2.2, 0.75]);
    c.hose(back, [[0, -2.3, 0], [0.4, -4, -0.2], [-0.5, -5.6, 0], [-1.8, -6.2, 0.4]], [0.5, 0.3, 0.2, 0.06], 9, 7);
    c.eyes([0, 1.6, 0.75], 0.8, 0.5);
    grin(c, 0, 0.8, 0.95, 0.75);
    for (let i = 0; i < 3; i++) c.both((s) => c.limb("#8fa4c0", [s * 0.6, -0.3 - i * 0.45, 0.92 - i * 0.05], [s * 1.2, -0.2 - i * 0.45, 0.8 - i * 0.05], 0.08));
  });
  return [-0.3, 7.9, 0.9, 1.6];
};

const starfish: Shape = (c, look) => {
  const [coat, dot] = pick([["#ff8b3a", "#ffd9a0"], ["#ff6f8f", "#ffd0dc"], ["#8a6fe0", "#d8ccff"], ["#ffc72e", "#fff3cf"]] as const, look);
  for (let k = 0; k < 5; k++) {
    const a = Math.PI / 2 + (k / 5) * TAU;
    c.hose(coat, [[0, 5, 0], [Math.cos(a) * 2.6, 5 + Math.sin(a) * 2.6, 0], [Math.cos(a) * 4.9, 5 + Math.sin(a) * 4.9, 0.3]], [1.9, 1.35, 0.6], 6, 9, 0.7);
    for (const r of [2.4, 3.3, 4.1]) c.ball(dot, [Math.cos(a) * r, 5 + Math.sin(a) * r, r > 4 ? 0.85 : 1.1 - (r - 2.4) * 0.1], 0.3);
  }
  c.ball(coat, [0, 5, 0.1], [2, 2, 1.3]).eyes([0, 5.5, 1.25], 0.72, 0.62);
  grin(c, 0, 4.6, 1.4, 0.75);
  return [0, 9.6, 0.2, 1.1];
};

/** Two halves of a shell with somebody at home. */
const shell = (paints: Array<[out: string, inside: string]>, pearl: boolean): Shape => (c, look) => {
  const [out, inside] = pick(paints, look);
  const cut = (k: number) => round((a) => k * (3.9 + 0.32 * Math.cos(a * (pearl ? 9 : 15)) - (Math.sin(a) < -0.6 ? 1 : 0)), 40);
  c.within({ at: [0, 0.4, 0], turn: [-0.35, 0, 0] }, () => {
    c.within({ at: [0, 4.4, -1] }, () => {
      c.sheet(out, cut(1.12), 0.9, [0, 0, -0.35]).sheet(inside, cut(1), 0.5, [0, 0, 0.1]);
      if (!pearl) for (let k = -3; k <= 3; k++) c.hose(out, [[k * 0.3, -3.1, 0.3], [k * 1.1, 3.3 - Math.abs(k) * 0.45, 0.35]], [0.12, 0.34], 2, 6);
    });
  });
  c.within({ at: [0, 0.7, 2.2], turn: [-1.35, 0, 0] }, () => c.sheet(out, cut(0.98), 0.9, [0, 0, -0.35]).sheet(inside, cut(0.88), 0.4, [0, 0, 0.2]));
  if (pearl) {
    c.ball("#e4dcd0", [0, 1.6, 1.8], [2.7, 0.8, 2]).ball("#fffaf4", [0, 3.4, 1.6], 1.85);
    c.eyes([0, 3.8, 3], 0.72, 0.52);
    grin(c, 0, 2.9, 3.3, 0.55);
  } else {
    c.ball("#fff3dd", [0, 2.1, 1.6], [2, 1.5, 1.6]).eyes([0, 2.7, 2.75], 0.8, 0.6);
    grin(c, 0, 1.75, 3, 0.55);
  }
  return [0, pearl ? 5.1 : 8.8, pearl ? 1.6 : -2.4, pearl ? 1.4 : 1.7];
};

export const SEA = {
  whale, dolphin, seal, crab, lobster, prawn, octopus, seahorse, turtle, stingray, starfish,
  oyster: shell([["#8a92a4", "#f4eef8"], ["#7a8a8a", "#ffeef0"], ["#6f7488", "#e8f4f8"]], true),
  scallop: shell([["#ff9a7a", "#ffe4d8"], ["#e8688a", "#ffe0ea"], ["#ffbf6a", "#fff3dd"]], false),
  marlin: fish({ coats: [["#2f5fd0", "#e8f0ff", "#1f3f9a"], ["#2a8fc0", "#f0faff", "#1f5f9a"]], deep: 1.5, long: 1.2, bill: 2.6, sail: 1.9, stripes: "#8fc0ff", tail: 1.15 }),
  tuna: fish({ coats: [["#3a5a9a", "#e8f0f8", "#ffc72e"], ["#2f6f8a", "#f0f8f8", "#ffb02e"]], deep: 1.95, long: 1.05, tail: 1 }),
  trout: fish({ coats: [["#a8863a", "#ffe0b8", "#e88a4a"], ["#7a9a5a", "#ffd0c8", "#e8806a"]], deep: 1.7, dots: "#5a3a2a", tail: 0.9 }),
  cod: fish({ coats: [["#6f9a4a", "#fff0c8", "#4a7a3a"], ["#8a8a4a", "#f4ecc0", "#5f6a3a"]], deep: 2.35, long: 0.95, dots: "#3f5a2a", tail: 0.85 }),
  fish: fish({ coats: [["#ff7a3a", "#fff3cf", "#ffbf2e"], ["#ff5f7a", "#ffe0e4", "#ff9aa8"], ["#3ab8d8", "#fff8d8", "#ffc72e"], ["#b8c4d4", "#ffffff", "#8a9ab8"]], deep: 2.1, stripes: "#ffffff", tail: 0.95 }),
} satisfies Record<string, Shape>;
