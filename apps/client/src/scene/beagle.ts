// The beagle: all flat sides, with the face, the white socks and the saddle painted on. The parts
// that move are separate, each built round the point it turns on.

import type { Livery } from "./livery";
import { type Paint, PixelModel, type Point, hoop, hoopFlat } from "./pixels";

const WHITE = "#f7efe6";
const SHADE = "#dccdc2";
const INK = "#1f1a20";
const NOSE = "#2b2429";
const PINK = "#d9808a";
const GLINT = "#fefefe"; // the light in his eye

/** How shiny each bit of him is: wet eyes and nose, soft ears, a brushed coat, and a scarf that isn't at all. */
export const shine = (colour: string, { coat, scarf }: Livery): number =>
  ({ [scarf]: 0.03, [coat.dark]: 0.24, [coat.tan]: 0.2, [coat.ear]: 0.3, [WHITE]: 0.14, [SHADE]: 0.1, [INK]: 0.4, [NOSE]: 0.8, "#5b4d55": 0.8, [PINK]: 0.5, [GLINT]: 1 })[colour] ?? 0.15;

/** Sitting up in the tray, with his front paws on the back of the cab. */
export function sitting(m: PixelModel, { coat, scarf }: Livery): void {
  m.loft(
    [hoopFlat(-0.05, 0, 0, 0.4, 0.42), hoopFlat(0.22, 0, 0, 0.45, 0.45), hoopFlat(0.52, 0.04, 0, 0.4, 0.4), hoopFlat(0.8, 0.04, 0, 0.29, 0.3)],
    ({ x, y, z }) => {
      if (x > 0.2 && Math.abs(z) < 0.27) return WHITE;
      return x > 0.06 + y * 0.1 || y < 0.04 ? coat.tan : coat.dark;
    },
  );
  for (const z of [-0.3, 0.3]) {
    const leg = (x: number, y: number, r: number): Point[] => hoop(x, y, r, r, 6).map(([a, b, c]) => [a, b, c + z]);
    m.loft([leg(0.12, 0.62, 0.15), leg(0.42, 0.47, 0.13), leg(0.62, 0.46, 0.12)], ({ x }) => (x < 0.24 ? coat.tan : x < 0.3 ? SHADE : WHITE));
    m.box([0.73, 0.45, z], [0.26, 0.17, 0.27], (at) => (at.x > 0.78 && Math.abs(Math.abs(at.z - z) - 0.05) < 0.016 ? SHADE : WHITE), 0.84);
  }
  // The scarf, knotted at the back.
  const band = (y: number, r: number) => hoopFlat(y, 0.03, 0, r, r * 1.04);
  m.loft([band(0.7, 0.36), band(0.8, 0.43), band(0.92, 0.36)], scarf);
  m.box([-0.38, 0.84, 0.12], [0.14, 0.16, 0.18], scarf, 0.8);
}

export function tail(m: PixelModel, { coat }: Livery): void {
  m.loft([hoopFlat(0, 0, 0, 0.09, 0.09, 5), hoopFlat(0.3, -0.1, 0, 0.085, 0.085, 5), hoopFlat(0.62, -0.2, 0, 0.025, 0.025, 5)], ({ y }) => (y > 0.38 ? WHITE : coat.dark));
}

/** One ear in two halves, hanging down from its joint. */
export function ear(m: PixelModel, { coat }: Livery, half: "upper" | "lower"): void {
  const slice = (y: number, wide: number, thick: number, x = 0): Point[] => hoopFlat(y, x, 0, wide, thick, 6);
  if (half === "upper") m.loft([slice(0.07, 0.13, 0.05), slice(-0.12, 0.2, 0.075), slice(-0.38, 0.22, 0.07)], coat.ear);
  else m.loft([slice(0.02, 0.22, 0.07), slice(-0.16, 0.21, 0.065), slice(-0.3, 0.12, 0.045)], coat.ear);
}

export function head(m: PixelModel, { coat }: Livery): void {
  const near = (y: number, z: number, cy: number, cz: number, ry: number, rz: number) => ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 < 1;
  const face: Paint = ({ x, y, z }) => {
    const out = Math.abs(z);
    if (x > 0.12 && near(y, out, 0.465, 0.205, 0.095, 0.072)) {
      return near(y, z, 0.505, z > 0 ? 0.185 : -0.225, 0.026, 0.026) ? GLINT : INK; // the light is off to one side for both
    }
    if (x > 0.1 && near(y, out, 0.455, 0.215, 0.125, 0.105)) return coat.ear;
    if (x > 0.36 && Math.abs(y - (0.13 + Math.max(0, 0.5 - x) * 0.25)) < 0.016 && x < 0.62) return INK; // smile
    if (x > 0.34 || (x > 0.12 && y < 0.23) || (x > 0.05 && out < 0.05 + Math.max(0, 0.42 - y) * 0.6) || (y > 0.6 && x > -0.3 && out < 0.05)) return y < 0.12 ? SHADE : WHITE;
    if (x < -0.05 && y < 0.3 - out * 0.35) return WHITE; // nape
    if (x < -0.05 && y < 0.42 - out * 0.2) return coat.tan;
    if (x < 0.02 || y > 0.72 + (x - 0.1) * 0.4) return coat.dark;
    return coat.tan;
  };
  m.loft([
    hoop(-0.42, 0.42, 0.2, 0.2), hoop(-0.24, 0.42, 0.38, 0.37), hoop(0.06, 0.42, 0.42, 0.43), hoop(0.29, 0.38, 0.32, 0.36), hoop(0.38, 0.27, 0.19, 0.23), hoop(0.64, 0.23, 0.13, 0.15),
  ], face);
  m.box([0.655, 0.32, 0], [0.12, 0.11, 0.17], ({ y }) => (y > 0.35 ? "#5b4d55" : NOSE), 0.8);
  m.box([0.52, 0.07, 0.02], [0.2, 0.05, 0.12], PINK);
}
