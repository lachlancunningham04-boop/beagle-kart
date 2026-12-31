// Otto the beagle and Zali the kelpie. Rounded shapes with the markings painted on. The parts that
// move are separate, each built round the point it turns on.

import type { Breed } from "@beagle/protocol";
import type { Coat } from "./coat";
import { seeded } from "./kit";
import { type Paint, PixelModel, type Point, ball, hoop, hoopFlat } from "./pixels";

const PINK = "#dba09a";
const TONGUE = "#ee8088";
const MOUTH = "#8c3d45";
const GLINT = "#fffffe"; // the light in their eyes
const PUPIL = "#17121a";
const RIM = "#2a2026";
const SOFT = "#5d4d56"; // the light along the top of a nose

/** How shiny each bit is: wet eyes and nose, and a brushed coat. */
export const shine = (colour: string, { dark, tan, ear, white, nose, eye }: Coat): number =>
  ({ [dark]: 0.24, [tan]: 0.18, [ear]: 0.26, [white]: 0.12, [nose]: 0.8, [eye]: 0.12, [PUPIL]: 0.2, [RIM]: 0.2, [SOFT]: 0.8, [TONGUE]: 0.55, [GLINT]: 1 })[colour] ?? 0.12;

/** Everything that's a different size on one than the other. Measured from where the neck turns. */
interface Build {
  skull: Array<[x: number, y: number, tall: number, wide: number]>;
  muzzle: Array<[x: number, y: number, tall: number, wide: number]>;
  jaw: Array<[x: number, y: number, tall: number, wide: number]>;
  nose: Point;
  eye: { at: Point; big: number; out: number }; // `out` is how far round to the side they look
  ear: Point; // the left one's joint is on the other side
  bend: number; // from there to where the ear folds
  body: Array<[y: number, x: number, long: number, wide: number]>;
}

export const BUILD: Record<Breed, Build> = {
  beagle: {
    skull: [[-0.45, 0.45, 0.1, 0.1], [-0.39, 0.45, 0.23, 0.23], [-0.26, 0.46, 0.345, 0.35], [-0.06, 0.47, 0.4, 0.42], [0.13, 0.46, 0.385, 0.415], [0.27, 0.43, 0.31, 0.35], [0.36, 0.4, 0.19, 0.24]],
    muzzle: [[0.16, 0.26, 0.2, 0.27], [0.36, 0.255, 0.18, 0.245], [0.52, 0.25, 0.155, 0.215], [0.62, 0.255, 0.12, 0.17], [0.67, 0.265, 0.06, 0.09]],
    jaw: [[0.12, 0.1, 0.09, 0.19], [0.36, 0.07, 0.07, 0.165], [0.5, 0.045, 0.055, 0.12], [0.56, 0.04, 0.025, 0.06]],
    nose: [0.655, 0.345, 0],
    eye: { at: [0.27, 0.485, 0.19], big: 0.122, out: 0.34 },
    ear: [-0.08, 0.62, 0.4],
    bend: -0.34,
    body: [[-0.05, 0, 0.42, 0.44], [0.18, 0, 0.46, 0.47], [0.42, 0.03, 0.42, 0.43], [0.64, 0.05, 0.35, 0.36], [0.82, 0.04, 0.27, 0.28]],
  },
  kelpie: {
    skull: [[-0.42, 0.46, 0.08, 0.08], [-0.36, 0.47, 0.2, 0.2], [-0.22, 0.48, 0.31, 0.31], [-0.02, 0.49, 0.35, 0.365], [0.15, 0.47, 0.325, 0.345], [0.27, 0.43, 0.25, 0.275], [0.36, 0.39, 0.16, 0.18]],
    muzzle: [[0.14, 0.29, 0.19, 0.23], [0.36, 0.275, 0.15, 0.18], [0.56, 0.26, 0.12, 0.145], [0.7, 0.26, 0.1, 0.12], [0.76, 0.27, 0.05, 0.065]],
    jaw: [[0.1, 0.12, 0.09, 0.16], [0.38, 0.095, 0.06, 0.125], [0.56, 0.07, 0.045, 0.095], [0.64, 0.065, 0.02, 0.045]],
    nose: [0.745, 0.335, 0],
    eye: { at: [0.255, 0.495, 0.165], big: 0.108, out: 0.42 },
    ear: [-0.1, 0.72, 0.225],
    bend: 0.2,
    body: [[-0.05, -0.02, 0.36, 0.38], [0.18, -0.02, 0.4, 0.4], [0.42, 0.03, 0.39, 0.37], [0.64, 0.06, 0.33, 0.32], [0.84, 0.04, 0.23, 0.23]],
  },
};
/** Where a front leg goes, from the shoulder to the paw. */
export const LEG = { apart: { beagle: 0.29, kelpie: 0.25 }, rings: [[0.08, 0.58, 0.17], [0.26, 0.53, 0.15], [0.46, 0.475, 0.125], [0.64, 0.465, 0.115]] } as const;

/** Fur never stops in a straight line. */
const fur = ({ x, y, z }: { x: number; y: number; z: number }) => Math.sin(z * 61 + y * 17) * 0.011 + Math.sin(x * 73 + z * 29) * 0.011;
const near = (y: number, z: number, cy: number, cz: number, ry: number, rz: number) => ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 < 1;

/** Sitting up in the back, with both front paws on whatever is ahead. */
export function sitting(m: PixelModel, coat: Coat): void {
  const { breed, tan, dark, white, under, socks, saddle, specks } = coat;
  const luck = seeded(7);
  const kelpie = breed === "kelpie";
  m.loft(BUILD[breed].body.map(([y, x, long, wide]) => hoopFlat(y, x, 0, long, wide, 12)), (at) => {
    const { y, z } = at;
    const x = at.x + fur(at) * 1.5;
    if (kelpie) {
      if (x > 0.2 && Math.abs(Math.abs(z) - 0.12) < 0.1 && y > 0.5 && y < 0.68) return tan; // two spots on the chest
      return x > 0.05 && y < 0.1 ? tan : dark;
    }
    if (x > 0.2 && Math.abs(z) < 0.28) return luck() < specks ? tan : white;
    if (x > 0.02 + saddle * 0.12 + y * 0.12 || y < 0.02 + (1 - saddle) * 0.1) return tan;
    return dark;
  });
  const cuff = kelpie ? 0.3 : 0.24 + (1 - socks) * 0.2;
  for (const z of [-LEG.apart[breed], LEG.apart[breed]]) {
    const thin = kelpie ? 0.86 : 1;
    m.loft(LEG.rings.map(([x, y, r]) => hoop(x, y, r * thin, r * thin, 8).map(([a, b, c]): Point => [a, b, c + z])), ({ x }) => (x < cuff ? (kelpie ? dark : tan) : kelpie ? tan : luck() < specks ? tan : white));
    // Three toes, with a line between each.
    m.loft(ball([0.72, 0.455, z], [0.15, 0.105, 0.135 * (kelpie ? 0.9 : 1)], 8, 5), (at) => (at.x > 0.76 && Math.abs(Math.abs(at.z - z) - 0.045) < 0.013 ? (kelpie ? dark : under) : kelpie ? tan : white));
  }
}

export function tail(m: PixelModel, { breed, dark, tan, white, tip }: Coat): void {
  if (breed === "kelpie") {
    // A proper brush, thickest halfway along.
    const rings = [[0, 0, 0.07], [0.12, -0.1, 0.105], [0.3, -0.22, 0.135], [0.48, -0.31, 0.12], [0.63, -0.35, 0.06], [0.7, -0.36, 0.015]] as const;
    m.loft(rings.map(([y, x, r]) => hoopFlat(y, x, 0, r, r * 0.85, 7)), ({ x, y }) => (x < -0.1 - y * 0.42 && y < 0.6 ? tan : dark));
    return;
  }
  const rings = [[0, 0, 0.085], [0.2, -0.07, 0.092], [0.42, -0.12, 0.088], [0.6, -0.11, 0.06], [0.7, -0.09, 0.02]] as const;
  m.loft(rings.map(([y, x, r]) => hoopFlat(y, x, 0, r, r, 7)), ({ y }) => (y > 0.7 - tip * 0.6 ? white : dark));
}

/** One ear in two halves, either side of its bend. A beagle's hangs down and a kelpie's stands up. */
export function ear(m: PixelModel, { breed, ear: colour, tan }: Coat, half: "upper" | "lower"): void {
  if (breed === "kelpie") {
    const slice = (y: number, thick: number, wide: number, x = 0): Point[] => hoopFlat(y, x, 0, thick, wide, 8);
    const rings = half === "upper" ? [slice(-0.1, 0.075, 0.12), slice(0.02, 0.075, 0.145), slice(0.2, 0.055, 0.115)] : [slice(-0.01, 0.055, 0.117), slice(0.12, 0.04, 0.072), slice(0.22, 0.02, 0.022)];
    const base = half === "upper" ? 0 : 0.2;
    m.loft(rings, ({ x, y, z }) => (x > 0.012 && Math.abs(z) < 0.085 - (y + base) * 0.21 ? (y + base < 0.2 ? PINK : tan) : colour));
    return;
  }
  const slice = (y: number, wide: number, thick: number, x = 0): Point[] => hoopFlat(y, x, 0, wide, thick, 8);
  m.loft(
    half === "upper"
      ? [slice(0.08, 0.09, 0.05), slice(0.02, 0.15, 0.075), slice(-0.14, 0.195, 0.08, 0.01), slice(-0.36, 0.225, 0.07, 0.02)]
      : [slice(0.02, 0.225, 0.07, 0.02), slice(-0.12, 0.225, 0.065, 0.025), slice(-0.23, 0.175, 0.055, 0.03), slice(-0.3, 0.08, 0.03, 0.03)],
    colour,
  );
}

export function head(m: PixelModel, coat: Coat): void {
  const { breed, tan, dark, ear: brown, white, under, nose, eye, blaze, patch, specks } = coat;
  const { skull, muzzle, jaw, nose: tip, eye: { at: [ex, ey, ez], big, out } } = BUILD[breed];
  const luck = seeded(11);
  const kelpie = breed === "kelpie";
  const crown = coat.saddle > 0.72 ? dark : brown; // only some of them are dark on top
  const otto: Paint = (at) => {
    const side = Math.abs(at.z);
    const [x, y, z, rough] = [at.x, at.y, at.z, fur(at)];
    if (patch && x > -0.05 && near(y, z * patch, ey, ez, 0.2, 0.2) && side > blaze) return brown;
    if (x > 0.16 && near(y, side, ey, ez + 0.01, big + 0.02, big + 0.016)) return brown; // eyeliner
    if (x > 0 && side < blaze * (1 + Math.max(0, 0.75 - y) * 2.2) + rough * 0.6) return white;
    if (y > 0.7 && x > -0.3 && side < blaze * 0.7) return white;
    if (x > 0.26 && y < 0.4 && side < 0.2) return white;
    if (x < -0.05 && y < 0.3 - side * 0.35 + rough) return white; // nape
    if (x > 0 && y < 0.24 + rough) return white;
    return y + rough * 1.6 > 0.72 + Math.abs(x + 0.06) * 0.5 - Math.max(0, 0.16 - side) * 0.7 ? crown : tan;
  };
  const zali: Paint = (at) => {
    const { x, y } = at;
    const side = Math.abs(at.z) + fur(at);
    if (x > 0.12 && near(y, side, ey + 0.155, ez - 0.02, 0.045, 0.06)) return tan; // eyebrows
    if (x > 0.02 && y < 0.36 && side > 0.13) return tan; // cheeks
    return x > 0.05 && y < 0.24 ? tan : dark;
  };
  m.loft(skull.map(([x, y, tall, wide]) => hoop(x, y, tall, wide, 12)), kelpie ? zali : otto);
  const [lip, end] = [muzzle[2]!, muzzle.at(-1)![0]];
  m.loft(muzzle.map(([x, y, tall, wide]) => hoop(x, y, tall, wide, 10)), ({ x, y, z }) => {
    if (x > end - 0.12 && Math.abs(z) < 0.011 && y < lip[1] + 0.03) return RIM; // the line down from its nose
    if (y < lip[1] - lip[2] * 0.8 && x > 0.3) return RIM; // lips
    if (kelpie) return Math.abs(z) > 0.045 + (0.7 - x) * 0.06 || y < 0.24 ? tan : dark;
    return luck() < specks ? tan : y < 0.15 ? under : white;
  });
  m.loft(jaw.map(([x, y, tall, wide]) => hoop(x, y, tall, wide, 8)), ({ y, x }) => (y > jaw[1]![1] + 0.02 - (x - 0.36) * 0.12 && x > 0.2 ? MOUTH : kelpie ? tan : under));
  // Panting, with it hanging out to one side.
  const [jx, jy] = [jaw[2]![0], jaw[2]![1]];
  const lick = (x: number, y: number, wide: number, thick = 0.018): Point[] => hoop(x, y, thick, wide, 6).map(([a, b, c]): Point => [a, b, c + 0.035]);
  m.loft([lick(jx - 0.2, jy + 0.065, 0.07), lick(jx + 0.03, jy + 0.05, 0.085), lick(jx + 0.1, jy - 0.01, 0.088, 0.03), lick(jx + 0.115, jy - 0.1, 0.07, 0.03), lick(jx + 0.11, jy - 0.14, 0.03, 0.015)], ({ z, x }) => (Math.abs(z - 0.035) < 0.012 && x < jx + 0.1 ? "#d56b75" : TONGUE));
  m.loft(ball(tip, kelpie ? [0.07, 0.06, 0.08] : [0.085, 0.075, 0.105], 8, 5), ({ y, z }) => (y > tip[1] + 0.025 && Math.abs(z) < 0.06 ? SOFT : nose));
  for (const side of [-1, 1]) {
    const gaze = [Math.cos(out), 0.04, Math.sin(out) * side] as const;
    m.loft(ball([ex, ey, ez * side], [big, big * (kelpie ? 0.94 : 1.04), big], 10, 7), ({ x, y, z }) => {
      const [dx, dy, dz] = [(x - ex) / big, (y - ey) / big, (z - ez * side) / big];
      const from = Math.acos(Math.min(1, (dx * gaze[0] + dy * gaze[1] + dz * gaze[2]) / Math.hypot(dx, dy, dz)));
      // The light is off to the same side in both.
      if (Math.hypot(dy - 0.4, dz - gaze[2] - 0.22) < 0.24 || Math.hypot(dy + 0.34, dz - gaze[2] + 0.3) < 0.12) return GLINT;
      return from < 0.62 ? PUPIL : from < 1.02 ? eye : RIM;
    });
  }
}

/** Both eyelids, wide open. They turn about the line through the middle of the eyes. */
export function lids(m: PixelModel, { breed, dark, tan, ear: brown, patch }: Coat): void {
  const { at: [, , ez], big } = BUILD[breed].eye;
  const r = big * 1.09;
  const [from, to, rows, columns] = [0.95, 2.5, 3, 6];
  for (const side of [-1, 1]) {
    const paint = breed === "kelpie" ? dark : patch === side ? brown : tan;
    const spot = (row: number, column: number): Point => {
      const [a, b] = [from + (row / rows) * (to - from), (column / columns - 0.5) * Math.PI];
      return [Math.cos(a) * Math.cos(b) * r, Math.sin(a) * Math.cos(b) * r, Math.sin(b) * r + ez * side];
    };
    for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) m.side([spot(i, j), spot(i, j + 1), spot(i + 1, j + 1), spot(i + 1, j)], [0, 0, ez * side], (_at, _u, v) => (i === 0 && v < 0.35 ? RIM : paint));
  }
}
