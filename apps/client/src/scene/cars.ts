// What they drive. Five shapes on the same wheels, so they all go exactly the same: it's only looks.
// Every one points along +x, with somewhere to sit at the back and somewhere to rest two paws.

import type { Getup } from "@beagle/protocol";
import type { Spot } from "./paintjob";
import { type Paint, PixelModel, type Point, ball, hoop, hoopFlat } from "./pixels";
import { AMBER, AXLES, DARK, GLASS, LAMP, PLASTIC, SHEEN, STEEL, STOP, TRACK, WHEEL, arch, shine as uteShine, ute } from "./ute";

export interface Bodywork {
  spray: (at: Spot) => string; // the paint, pattern and all
  trim: string;
}
interface Car {
  build: (m: PixelModel, work: Bodywork) => void;
  tyre: "steel" | "cap" | "chunky" | "whitewall";
  plate: Point;
  bath: boolean; // whether it holds water
}

const [CHROME, ALLOY, RIB, SEAT, RED] = ["#e3e6ea", "#c3c9cf", "#a3abb3", "#7a4a34", "#d2342c"];

export const shine = (colour: string): number => ({ [CHROME]: 0.95, [ALLOY]: 0.6, [RIB]: 0.6, [SEAT]: 0.4 })[colour] ?? uteShine(colour);

/** A slice through a body: square-ish at the bottom, rounded over at the top. */
const slice = (x: number, low: number, high: number, wide: number, tuck = 0.86): Point[] => [
  [x, low, -wide * tuck], [x, low, wide * tuck], [x, low + (high - low) * 0.32, wide], [x, low + (high - low) * 0.68, wide * 0.98], [x, high - (high - low) * 0.08, wide * 0.82], [x, high, wide * 0.5],
  [x, high, -wide * 0.5], [x, high - (high - low) * 0.08, -wide * 0.82], [x, low + (high - low) * 0.68, -wide * 0.98], [x, low + (high - low) * 0.32, -wide],
];
const tube = (m: PixelModel, points: Point[], r: number, paint: Paint) => {
  for (let i = 1; i < points.length; i++) {
    // Square on to whichever way it mostly goes.
    const [a, b] = [points[i - 1]!, points[i]!];
    const far = a.map((v, k) => Math.abs(b[k]! - v));
    const way = far.indexOf(Math.max(...far));
    const ring = (p: Point): Point[] => Array.from({ length: 5 }, (_, k) => {
      const [u, v] = [Math.cos((k / 5) * Math.PI * 2) * r, Math.sin((k / 5) * Math.PI * 2) * r];
      return way === 0 ? [p[0], p[1] + u, p[2] + v] : way === 1 ? [p[0] + u, p[1], p[2] + v] : [p[0] + u, p[1] + v, p[2]];
    });
    m.loft([ring(a), ring(b)], paint);
  }
};
/** Round, looking forward, with a rim. */
const lamp = (m: PixelModel, [x, y, z]: Point, r: number, rim: string, glass = LAMP) =>
  m.loft([[x - 0.08, r * 0.8], [x, r], [x + 0.035, r * 0.7]].map(([at, k]) => hoop(at!, y, k!, k!, 8).map(([a, b, c]): Point => [a, b, c + z])), (p) => (Math.hypot(p.y - y, p.z - z) < r * 0.76 ? (p.y - y > (p.z - z) * 0.5 + r * 0.2 ? "#ffffff" : glass) : rim));
/** Where the dog gets in: a padded edge, with the dark inside. */
function hole(m: PixelModel, y: number, x: number, long: number, wide: number, pad: string): void {
  m.loft([hoopFlat(y - 0.05, x, 0, long + 0.07, wide + 0.07, 12), hoopFlat(y + 0.035, x, 0, long + 0.05, wide + 0.05, 12), hoopFlat(y + 0.03, x, 0, long, wide, 12)], pad, DARK);
}
/** A guard over one wheel, round over the top of it. */
function guard(m: PixelModel, axle: number, side: number, paint: Paint, r = 0.5, wide = 0.2, from = 0.12, to = 0.92): void {
  const spots = Array.from({ length: 7 }, (_, i) => (from + (i / 6) * (to - from)) * Math.PI);
  m.loft(spots.map((a): Point[] => ([[0, -1], [0.05, -0.6], [0.05, 0.6], [0, 1], [-0.04, 1], [-0.04, -1]] as const).map(([out, z]) => [axle + Math.cos(a) * (r + out), WHEEL + Math.sin(a) * (r + out), side * TRACK + z * wide])), paint);
}
const pane = (m: PixelModel, [x, y]: readonly [number, number], [tx, ty]: readonly [number, number], wide: number, top: number, frame: string) => {
  const corners = (back: number): [Point, Point, Point, Point] => [[x - back, y, -wide], [x - back, y, wide], [tx - back, ty, top], [tx - back, ty, -top]];
  const glass: Paint = (_at, u, v) => (u < 0.06 || u > 0.94 || v > 0.86 || v < 0.06 ? frame : u + v * 0.35 > 0.62 && u + v * 0.35 < 0.76 ? SHEEN : GLASS);
  m.side(corners(0), [x - 9, y, 0], glass);
  m.side(corners(0.03), [x + 9, y, 0], glass);
};

/** A little round thing from before anyone here was born, with the roof cut off. */
function banger(m: PixelModel, { spray, trim }: Bodywork): void {
  const body: Paint = (at) => {
    const { x, y, z } = at;
    const side = Math.abs(z) > 0.5;
    if (side && arch(x, y)) return DARK;
    if (side && y < 0.44) return trim;
    if (side && Math.abs(y - 0.84) < 0.016) return CHROME;
    if (side && y > 0.46 && y < 1 && (Math.abs(x - 0.42) < 0.014 || Math.abs(x + 0.28) < 0.014)) return DARK;
    if (side && y > 0.88 && y < 0.93 && x > -0.2 && x < -0.05) return CHROME;
    if (x > 1.1 && Math.abs(z) < 0.014) return CHROME;
    return spray(at);
  };
  m.loft([slice(-1.5, 0.52, 0.86, 0.5), slice(-1.42, 0.42, 1.02, 0.66), slice(-1.15, 0.36, 1.15, 0.75), slice(-0.5, 0.34, 1.19, 0.77), slice(0.24, 0.34, 1.19, 0.76), slice(0.6, 0.35, 1.13, 0.73), slice(1.1, 0.38, 1.05, 0.7), slice(1.42, 0.42, 0.93, 0.62), slice(1.53, 0.5, 0.8, 0.48)], body);
  hole(m, 1.19, -0.5, 0.54, 0.5, SEAT);
  pane(m, [0.62, 1.12], [0.4, 1.42], 0.58, 0.5, CHROME);
  for (const side of [-1, 1]) {
    guard(m, AXLES[0], side, spray, 0.47, 0.18);
    guard(m, AXLES[1], side, spray, 0.47, 0.18);
    lamp(m, [1.44, 0.8, side * 0.5], 0.15, CHROME);
    m.loft(ball([-1.46, 0.76, side * 0.5], [0.05, 0.1, 0.07], 6, 4), ({ y }) => (y > 0.79 ? AMBER : STOP));
  }
  // Bumpers with a bit of a smile on them.
  for (const [x, y] of [[1.6, 0.5], [-1.56, 0.52]] as const) m.loft([-0.66, -0.4, 0, 0.4, 0.66].map((z): Point[] => { const back = Math.sign(x) * Math.abs(z) ** 2 * 0.3; return [[x - back, y - 0.05, z], [x - back + 0.05, y, z], [x - back, y + 0.05, z], [x - back - 0.05, y, z]]; }), CHROME);
  tube(m, [[-1.4, 0.34, -0.3], [-1.66, 0.33, -0.3]], 0.045, STEEL);
}

/** A beach buggy: a bathtub on fat tyres, with the engine hanging out the back. */
function buggy(m: PixelModel, { spray, trim }: Bodywork): void {
  const tub: Paint = (at) => (Math.abs(at.z) > 0.42 && arch(at.x, at.y) ? DARK : at.y < 0.5 ? PLASTIC : Math.abs(at.z) > 0.5 && at.y < 0.6 ? trim : spray(at));
  m.loft([slice(-1.12, 0.42, 1.02, 0.5), slice(-0.95, 0.36, 1.14, 0.6), slice(0.12, 0.34, 1.16, 0.62), slice(0.42, 0.36, 1.12, 0.58), slice(0.95, 0.46, 0.98, 0.5), slice(1.36, 0.56, 0.84, 0.4), slice(1.46, 0.62, 0.76, 0.28)], tub);
  hole(m, 1.15, -0.5, 0.5, 0.46, PLASTIC);
  pane(m, [0.42, 1.12], [0.26, 1.34], 0.44, 0.4, STEEL);
  for (const side of [-1, 1]) {
    guard(m, AXLES[0], side, spray, 0.5, 0.24, 0.1, 0.85);
    guard(m, AXLES[1], side, spray, 0.5, 0.22, 0.2, 0.9);
    lamp(m, [1.2, 1.02, side * 0.3], 0.12, trim);
    m.box([1.12, 0.9, side * 0.3], [0.05, 0.16, 0.05], STEEL);
    // Pipes, up in the air like it's got something to say.
    tube(m, [[-1.2, 0.66, side * 0.2], [-1.44, 0.72, side * 0.26], [-1.62, 1, side * 0.3]], 0.055, CHROME);
    m.loft(ball([-1.13, 0.9, side * 0.4], [0.05, 0.07, 0.07], 6, 4), STOP);
    tube(m, [[-1.06, 1.0, side * 0.52], [-1.1, 1.5, side * 0.5]], 0.04, trim);
  }
  tube(m, [[-1.1, 1.5, -0.52], [-1.1, 1.5, 0.52]], 0.04, trim);
  m.box([-1.26, 0.66, 0], [0.3, 0.3, 0.36], ({ y }) => (Math.floor(y / 0.04) % 2 ? STEEL : PLASTIC));
  m.loft(ball([-1.28, 0.9, 0], [0.13, 0.1, 0.13], 8, 5), RED);
  tube(m, [[1.44, 0.5, -0.5], [1.52, 0.56, -0.2], [1.52, 0.56, 0.2], [1.44, 0.5, 0.5]], 0.045, CHROME);
  // So you can see it over the dunes.
  tube(m, [[-1.02, 1.0, 0.56], [-1.12, 2.5, 0.56]], 0.014, STEEL);
  for (const back of [0, 0.012]) m.side([[-1.12, 2.24, 0.56 + back], [-1.1, 2.46, 0.56 + back], [-1.32, 2.42, 0.6 + back], [-1.52, 2.35, 0.55 + back]], [-1.3, 2.35, back ? -9 : 9], trim);
}

/** All engine. There's no bonnet because it wouldn't fit. */
function hotrod(m: PixelModel, { spray, trim }: Bodywork): void {
  const body: Paint = (at) => (Math.abs(at.z) > 0.5 && arch(at.x, at.y) ? DARK : at.y < 0.46 ? PLASTIC : Math.abs(at.y - 0.52) < 0.03 ? trim : spray(at));
  m.loft([slice(-1.5, 0.5, 0.78, 0.4), slice(-1.36, 0.42, 1.0, 0.54), slice(-1.05, 0.38, 1.16, 0.62), slice(-0.5, 0.36, 1.2, 0.64), slice(0.18, 0.36, 1.2, 0.58), slice(0.3, 0.38, 1.12, 0.5)], body);
  m.loft([slice(0.26, 0.42, 1.06, 0.42, 0.95), slice(0.9, 0.44, 0.98, 0.36, 0.95), slice(1.4, 0.44, 0.96, 0.3, 0.95)], body);
  // A tall grille with a shell round it.
  m.loft([slice(1.38, 0.42, 1.06, 0.34, 0.9), slice(1.5, 0.42, 1.04, 0.32, 0.9), slice(1.52, 0.47, 0.98, 0.26, 0.9)], ({ x, z, y }) => (x > 1.505 && y < 0.96 ? (Math.floor((z + 2) / 0.034) % 2 ? CHROME : DARK) : x > 1.42 ? CHROME : spray({ x, y, z })));
  hole(m, 1.19, -0.5, 0.52, 0.46, SEAT);
  pane(m, [0.24, 1.16], [0.14, 1.36], 0.42, 0.38, CHROME);
  // The engine: a block, eight pipes and a scoop.
  m.box([0.8, 1.06, 0], [0.62, 0.2, 0.4], STEEL, 0.9);
  m.box([0.8, 1.22, 0], [0.5, 0.14, 0.26], RED);
  m.loft([slice(0.6, 1.28, 1.44, 0.17), slice(0.98, 1.28, 1.48, 0.19), slice(1.0, 1.31, 1.45, 0.15)], ({ x }) => (x > 0.99 ? DARK : CHROME));
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) tube(m, [[0.56 + i * 0.16, 1.02, side * 0.2], [0.53 + i * 0.16, 0.98, side * 0.46], [0.46 + i * 0.16, 0.7, side * 0.5]], 0.04, CHROME);
    tube(m, [[0.98, 0.6, side * 0.52], [0.3, 0.56, side * 0.6], [-0.36, 0.5, side * 0.7]], 0.06, CHROME);
    lamp(m, [1.34, 0.9, side * 0.46], 0.13, CHROME);
    guard(m, AXLES[0], side, spray, 0.49, 0.22, 0.05, 0.9);
    m.loft(ball([-1.42, 0.72, side * 0.34], [0.06, 0.07, 0.07], 6, 4), STOP);
    tube(m, [[0.86, 0.4, side * 0.3], [0.86, 0.38, side * 0.62]], 0.045, CHROME);
  }
}

/** A tinny. Somebody took the trailer off and left the wheels on. */
function tinny(m: PixelModel, { spray, trim }: Bodywork): void {
  const [floor, rim, back, bow] = [0.88, 1.24, -1.36, 1.78];
  const skin = (at: Spot): string => {
    const { x, y, z } = at;
    if (Math.abs(z) > 0.5 && arch(x, y)) return DARK;
    if (y > 0.98 && y < 1.05) return trim;
    if (y > 0.62 && y < 1.2) return spray(at);
    return Math.abs((((x / 0.3) % 1) + 1) % 1 - 0.5) < 0.07 ? RIB : ALLOY;
  };
  const rib = (x: number, low: number, top: number, wide: number, keel: number): Point[] => [[x, low, -keel], [x, low, keel], [x, low + (top - low) * 0.45, wide * 0.92], [x, top, wide], [x, top, -wide], [x, low + (top - low) * 0.45, -wide * 0.92]];
  m.loft([rib(back, 0.42, floor, 0.68, 0.36), rib(0.15, 0.4, floor, 0.7, 0.3)], skin);
  m.loft([rib(0.15, 0.4, rim, 0.72, 0.3), rib(0.8, 0.44, rim + 0.03, 0.6, 0.2), rib(1.35, 0.58, rim + 0.08, 0.34, 0.08), rib(bow, 0.98, rim + 0.13, 0.03, 0.01)], (at) => (at.y > 1.2 + Math.max(0, at.x - 0.3) * 0.075 ? ALLOY : skin(at)));
  for (const side of [-1, 1]) {
    m.chunk([(back + 0.15) / 2, (floor + rim) / 2, side * 0.67], [0.15 - back, rim - floor, 0.1], 0.03, (at) => (at.y > rim - 0.05 ? ALLOY : skin(at)));
    guard(m, AXLES[0], side, PLASTIC, 0.46, 0.15, 0.2, 0.8);
    guard(m, AXLES[1], side, PLASTIC, 0.46, 0.15, 0.2, 0.8);
    m.box([back - 0.02, 0.72, side * 0.52], [0.05, 0.12, 0.14], STOP);
  }
  m.chunk([back + 0.05, (floor + rim) / 2, 0], [0.11, rim - floor, 1.42], 0.03, (at) => (at.y > rim - 0.05 ? ALLOY : skin(at)));
  // The outboard, and a rod in case.
  m.loft([[1.14, 0.1], [1.2, 0.15], [1.42, 0.15], [1.5, 0.1]].map(([y, r]) => hoopFlat(y!, back - 0.14, -0.44, r! * 1.25, r!, 8)), ({ y }) => (y > 1.3 && y < 1.37 ? trim : DARK));
  m.box([back - 0.13, 0.86, -0.44], [0.13, 0.6, 0.1], PLASTIC);
  m.loft([hoop(back - 0.24, 0.56, 0.12, 0.12, 6), hoop(back - 0.2, 0.56, 0.12, 0.12, 6)], STEEL);
  tube(m, [[back + 0.1, 1.2, 0.62], [back - 0.34, 2.35, 0.66]], 0.02, "#c98a4a");
  m.box([back + 0.06, 1.36, 0.63], [0.07, 0.09, 0.07], RED);
  tube(m, [[1.62, 1.36, 0], [1.6, 1.5, 0]], 0.03, STEEL);
  m.box([1.6, 1.53, 0], [0.09, 0.07, 0.09], ({ z }) => (z > 0 ? RED : "#2f9e4f"));
}

export const MOTORS: Record<Getup["car"], Car> = {
  ute: { build: ute, tyre: "steel", plate: [-1.375, 0.98, 0], bath: true },
  banger: { build: banger, tyre: "cap", plate: [-1.57, 0.72, 0], bath: false },
  buggy: { build: buggy, tyre: "chunky", plate: [-1.44, 0.62, 0], bath: false },
  hotrod: { build: hotrod, tyre: "whitewall", plate: [-1.52, 0.64, 0], bath: false },
  tinny: { build: tinny, tyre: "steel", plate: [-1.375, 0.98, 0.18], bath: true },
};

/** One wheel, standing at the middle of its own axle, which runs along z. */
export function wheel(m: PixelModel, kind: Car["tyre"], trim: string): void {
  const sides = 12;
  const ring = (z: number, r: number): Point[] => Array.from({ length: sides }, (_, k) => {
    const a = ((k + 0.5) / sides) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r, z];
  });
  const fat = kind === "chunky" ? 0.19 : kind === "whitewall" ? 0.17 : 0.15;
  m.loft([ring(-fat, WHEEL - 0.05), ring(0.05 - fat, WHEEL), ring(fat - 0.05, WHEEL), ring(fat, WHEEL - 0.05)], (_at, u, v) => (kind === "chunky" ? (u > 0.35 === v > 0.5 ? DARK : PLASTIC) : u > 0.4 && u < 0.6 ? DARK : PLASTIC), ({ x, y }) => {
    const r = Math.hypot(x, y);
    const round = Math.atan2(y, x);
    if (kind === "whitewall") return r > 0.29 ? PLASTIC : r > 0.2 ? "#fbf7ee" : r > 0.17 ? trim : CHROME;
    if (kind === "cap") return r > 0.23 ? PLASTIC : r > 0.17 ? trim : r > 0.06 ? CHROME : STEEL;
    if (kind === "chunky") return r > 0.2 ? PLASTIC : r > 0.17 ? CHROME : r < 0.06 ? CHROME : Math.cos(round * 6) > 0 ? trim : DARK;
    if (r > 0.24) return PLASTIC;
    if (r < 0.06) return "#7d808a";
    const spoke = Math.cos(round * 5);
    return r > 0.2 || spoke > 0 ? (spoke > 0.6 ? "#d8dae0" : STEEL) : "#5d5f69";
  });
}
