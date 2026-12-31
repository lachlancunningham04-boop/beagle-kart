// What's painted on a car. Every pattern is worked out from where a spot is on the bodywork, so
// they all go on every car.

import { CANVAS, type Getup, INKS } from "@beagle/protocol";
import * as THREE from "three";
import { TIN } from "./livery";

export type Spot = { x: number; y: number; z: number };

const mix = (a: string, b: string, t: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
/** Up to 1 and back down again, once for each whole number. */
const wave = (t: number) => Math.abs((((t % 1) + 1) % 1) * 2 - 1);
const [TAIL, NOSE, FLOOR, ROOF] = [-1.42, 1.56, 0.4, 1.26]; // what your own picture is stretched over

/** The colour of one pixel of something they painted, or null where they left it bare. */
export function inkAt(drawn: string | undefined, [wide, high]: readonly [number, number], u: number, v: number): string | null {
  if (!drawn) return null;
  const [i, j] = [Math.floor(u * wide), Math.floor((1 - v) * high)];
  const ink = drawn[Math.min(high - 1, Math.max(0, j)) * wide + Math.min(wide - 1, Math.max(0, i))]!;
  return ink === "." ? null : TIN[INKS.indexOf(ink)]!;
}

export function paintjob({ pattern, ownCar }: Pick<Getup, "pattern" | "ownCar">, paint: string, mark: string): (at: Spot) => string {
  const hot = mix(mark, "#fff3a0", 0.55);
  const bands = [0, 0.25, 0.5, 0.75, 1].map((t) => mix(mark, paint, t));
  const [primer, crust, scab] = [mix(paint, "#8d8f96", 0.75), "#9a5327", "#6f3a1f"];
  const flat = (z: number) => Math.abs(z) < 0.6; // a bonnet, not a side
  switch (pattern) {
    case "stripes":
      return ({ z }) => (Math.abs(z) > 0.07 && Math.abs(z) < 0.25 ? mark : paint);
    case "flames":
      return ({ x, y, z }) => {
        const t = flat(z) ? z / 0.3 : y / 0.24;
        const lick = 1.05 - wave(t) * 0.75 - wave(t * 2.3 + 0.4) * 0.28;
        return x > lick + 0.24 ? hot : x > lick ? mark : paint;
      };
    case "checks":
      return ({ x, y, z }) => ((Math.floor(x / 0.17) + Math.floor((flat(z) ? z : y) / 0.17)) % 2 ? mark : paint);
    case "spots":
      return ({ x, y, z }) => {
        const [a, b] = [x / 0.3, (flat(z) ? z : y) / 0.26];
        const row = Math.floor(b);
        const [p, q] = [((((a + (row % 2) * 0.5) % 1) + 1) % 1) - 0.5, b - row - 0.5];
        return Math.hypot(p * 0.3, q * 0.26) < 0.082 ? mark : paint;
      };
    case "twotone":
      return ({ y, z }) => (y < 0.93 || (Math.abs(y - 0.95) < 0.02 && !flat(z)) ? (y < 0.93 ? mark : "#ffffff") : paint);
    case "sunset":
      return ({ x, y }) => bands[Math.min(4, Math.max(0, Math.floor((x * 0.8 + y * 1.3 - 0.1) * 2.6)))]!;
    case "rust":
      return ({ x, y, z }) => {
        const blotch = Math.sin(x * 9 + z * 5) + Math.sin(y * 13 - x * 4 + z * 3) + Math.sin((x + y + z) * 21) * 0.6;
        const low = y < 0.75 ? 0.75 : 0;
        if (blotch + low > 1.95) return scab;
        if (blotch + low > 1.55) return crust;
        return x > 0.95 && z > 0 ? primer : x < -0.55 && z < 0 && !flat(z) ? mark : paint; // a panel off a different one
      };
    case "own":
      return ({ x, y, z }) => {
        const across = flat(z) ? 1 - (0.6 - Math.abs(z)) * 0.3 : (y - FLOOR) / (ROOF - FLOOR);
        // Forwards is the right way round on both sides, so writing works on the side you painted.
        const along = (x - TAIL) / (NOSE - TAIL);
        return inkAt(ownCar, CANVAS.car, along, across) ?? paint;
      };
    default:
      return () => paint;
  }
}
