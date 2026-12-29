// The ute everyone starts with: a boxy old thing with a flat nose, plastic bumpers and a tray full
// of bath water. It points along +x.

import type { Livery } from "./livery";
import { type Paint, PixelModel, type Point } from "./pixels";

export const WHEEL = 0.38;
export const AXLES = [-0.82, 0.86] as const;
export const TRACK = 0.7;

const PLASTIC = "#33323a";
const DARK = "#201f27";
const GLASS = "#3a3a4a";
const SHEEN = "#6d7488";
const SEATS = "#5a4544";
const LAMP = "#f3ecd2";
const AMBER = "#f58a2c";
const STOP = "#d2342c";
const STEEL = "#b9bcc4";

/** Clean paint, cleaner glass, and rubber and plastic that hardly shine at all. */
export const shine = (colour: string): number =>
  ({ [PLASTIC]: 0.22, [DARK]: 0.12, [GLASS]: 0.98, [SHEEN]: 0.98, [SEATS]: 0.7, [STEEL]: 0.8, [STOP]: 0.9, [AMBER]: 0.9, [LAMP]: 0.95 })[colour] ?? 0.85;

const BELT = 1.16; // where the paint stops and the glass starts
const TRAY = 0.88;
const RIM = 1.24;
const FRONT = 1.5;
const BACK = -1.36;

export function ute(m: PixelModel, { van: paint, trim }: Livery): void {
  // Everything below the glass, from the tailgate to the nose.
  const across = (x: number, top: number, low = 0.36, k = 1): Point[] => [
    [x, low, -0.62 * k], [x, low, 0.62 * k], [x, 0.6, 0.76 * k], [x, top - 0.1, 0.76 * k], [x, top, 0.7 * k], [x, top, -0.7 * k], [x, top - 0.1, -0.76 * k], [x, 0.6, -0.76 * k],
  ];
  const arch = (x: number, y: number) => AXLES.some((axle) => Math.hypot(x - axle, y - WHEEL) < 0.46);
  const body: Paint = ({ x, y, z }) => {
    const side = Math.abs(z) > 0.615;
    if (side && arch(x, y)) return DARK;
    if (side && y < 0.46) return PLASTIC;
    if (side && y < 0.66) return trim;
    if (side && y < 0.73) return PLASTIC; // rubbing strip
    if (side && Math.abs(x - 0.2) < 0.022) return DARK; // the door
    if (side && y > 0.9 && y < 0.96 && x > 0.26 && x < 0.4) return DARK; // and its handle
    if (side && y > 0.74 && y < 0.82 && x > 1.33) return AMBER;
    return paint;
  };
  m.loft([across(BACK, TRAY, 0.44, 0.97), across(-1.2, TRAY), across(0.14, TRAY)], body);
  m.loft([across(0.14, BELT), across(1, BELT - 0.03), across(1.4, 1.04), across(FRONT, 0.96, 0.44, 0.96)], body);
  // The face of it, flat as a brick.
  const nose = FRONT + 0.012;
  m.side([[nose, 0.64, 0.7], [nose, 0.64, -0.7], [nose, 0.93, -0.7], [nose, 0.93, 0.7]], [0, 0.7, 0], ({ y, z }) => {
    const out = Math.abs(z);
    if (y < 0.7) return PLASTIC;
    if (out > 0.6) return AMBER;
    if (out > 0.31) return y > 0.84 ? "#ffffff" : LAMP;
    if (out > 0.28 || y > 0.88) return paint;
    return Math.round(y / 0.036) % 2 ? DARK : PLASTIC;
  });
  // Bumpers.
  m.box([FRONT + 0.03, 0.56, 0], [0.16, 0.2, 1.46], ({ y }) => (y > 0.6 ? PLASTIC : trim));
  m.box([BACK - 0.03, 0.54, 0], [0.14, 0.18, 1.44], PLASTIC);
  m.box([BACK - 0.06, 0.36, 0.42], [0.2, 0.09, 0.09], STEEL);

  // The cab: glass all round, with the pillars painted on.
  const cab = (y: number, back: number, front: number, wide: number): Point[] => [[front, y, wide], [front, y, -wide], [back, y, -wide], [back, y, wide]];
  const [low, high] = [cab(BELT - 0.02, 0.15, 1.04, 0.69), cab(1.6, 0.22, 0.68, 0.56)];
  m.loft([low, high], (at, u, v) => {
    if (u < 0.07 || u > 0.93 || v > 0.92 || v < 0.05) return v < 0.05 ? DARK : paint;
    if (Math.abs(at.z) > 0.53 && Math.abs(at.x - 0.36) < 0.03) return paint; // behind the door
    const shine = u * 1.2 + v * 0.5;
    if (shine > 0.66 && shine < 0.82) return SHEEN;
    return v < 0.45 && Math.abs(u - 0.5) > 0.12 && Math.abs(u - 0.5) < 0.36 ? SEATS : GLASS;
  }, null);
  m.loft([high, cab(1.66, 0.27, 0.62, 0.5)], paint);
  for (const z of [-1, 1]) m.box([0.86, 1.24, z * 0.8], [0.1, 0.13, 0.2], PLASTIC);

  // The tray.
  const wall: Paint = ({ x, y, z }) => (y > RIM - 0.05 ? PLASTIC : x < BACK + 0.01 && Math.abs(z) > 0.52 ? (y > 1.08 ? AMBER : STOP) : paint);
  for (const z of [-1, 1]) m.chunk([(BACK + 0.15) / 2, (TRAY + RIM) / 2, z * 0.68], [0.15 - BACK, RIM - TRAY, 0.12], 0.035, wall);
  m.chunk([BACK + 0.06, (TRAY + RIM) / 2, 0], [0.13, RIM - TRAY, 1.47], 0.035, wall);
}

/** One wheel, standing at the middle of its own axle, which runs along z. */
export function wheel(m: PixelModel): void {
  const sides = 10;
  const ring = (z: number, r: number): Point[] => Array.from({ length: sides }, (_, k) => {
    const a = ((k + 0.5) / sides) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r, z];
  });
  m.loft([ring(-0.15, WHEEL - 0.05), ring(-0.1, WHEEL), ring(0.1, WHEEL), ring(0.15, WHEEL - 0.05)], (_at, u) => (u > 0.4 && u < 0.6 ? DARK : PLASTIC), ({ x, y }) => {
    const r = Math.hypot(x, y);
    if (r > 0.24) return PLASTIC;
    if (r < 0.06) return "#7d808a";
    const spoke = Math.cos(Math.atan2(y, x) * 5);
    return r > 0.2 || spoke > 0 ? (spoke > 0.6 ? "#d8dae0" : STEEL) : "#5d5f69";
  });
}
