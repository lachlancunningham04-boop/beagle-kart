// Where we're looking and how close, and the sums for getting about. Places on the flat map are in
// worlds: 0 to 1 across from the date line, and 0 to 1 down from the top.

export type Spot = [x: number, y: number];

/** Looking straight down at `at`, with the world 256 * 2 ** z pixels round. */
export interface View {
  at: Spot;
  z: number;
}

const ROUND = 40075017; // metres round the equator
const TOP = 0.34; // how far from the equator you can look, in worlds
export const EARTH = ROUND / 2 / Math.PI;

export const clamp = (v: number, least: number, most: number) => Math.min(most, Math.max(least, v));
const wrap = (x: number) => x - Math.floor(x);

export const spotOf = (lat: number, lon: number): Spot => {
  const s = Math.sin((clamp(lat, -85, 85) * Math.PI) / 180);
  return [wrap((lon + 180) / 360), 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)];
};
export const latOf = ([, y]: Spot) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;
export const lonOf = ([x]: Spot) => x * 360 - 180;

/** Pixels round the world. */
export const pixels = (z: number) => 256 * 2 ** z;
/** Metres across a pixel at `at`. */
export const metresAt = ({ at, z }: View) => (ROUND * Math.cos((latOf(at) * Math.PI) / 180)) / pixels(z);
/** How close to be for a pixel at `at` to be this many metres across. */
export const zoomFor = (at: Spot, metres: number) => Math.log2((ROUND * Math.cos((latOf(at) * Math.PI) / 180)) / 256 / metres);

/** The short way across from one to the other, which can be over the date line. */
export const across = (from: number, to: number) => wrap(to - from + 0.5) - 0.5;

/** Where on the screen a place is, from the middle. */
export const onScreen = ({ at, z }: View, [x, y]: Spot): Spot => [across(at[0], x) * pixels(z), (y - at[1]) * pixels(z)];
/** The place that's this far from the middle of the screen. */
export const under = ({ at, z }: View, [x, y]: Spot): Spot => [wrap(at[0] + x / pixels(z)), at[1] + y / pixels(z)];

/** Never off the top or bottom of the world. */
export const tidy = ([x, y]: Spot): Spot => [wrap(x), clamp(y, 0.5 - TOP, 0.5 + TOP)];

export interface Flight {
  seconds: number;
  at(t: number): View; // t from 0 to 1
}

/**
 * Up, over and down again, at the same speed all the way to look at. From van Wijk and Nuij's
 * "Smooth and efficient zooming and panning". `wide` is how many pixels there are across.
 */
export function flight(from: View, to: View, wide: number): Flight {
  const BEND = 1.4;
  const way: Spot = [across(from.at[0], to.at[0]), to.at[1] - from.at[1]];
  const [w0, w1, far] = [wide / pixels(from.z), wide / pixels(to.z), Math.hypot(...way)];
  const near = far < Math.min(w0, w1) * 1e-3;
  const lean = (w: number, sign: number) => {
    const b = (w1 * w1 - w0 * w0 + sign * BEND ** 4 * far * far) / (2 * w * BEND * BEND * far);
    return Math.log(Math.sqrt(b * b + 1) - b);
  };
  const [r0, r1] = near ? [0, 0] : [lean(w0, 1), lean(w1, -1)];
  const whole = near ? Math.abs(Math.log(w1 / w0)) / BEND : (r1 - r0) / BEND;
  return {
    seconds: clamp(whole * 0.55, 0.5, 4.2),
    at(t) {
      const s = whole * t * t * (3 - 2 * t);
      const w = near ? w0 * Math.exp(Math.sign(w1 - w0) * BEND * s) : (w0 * Math.cosh(r0)) / Math.cosh(BEND * s + r0);
      const u = near ? t : ((w0 / BEND ** 2) * (Math.cosh(r0) * Math.tanh(BEND * s + r0) - Math.sinh(r0))) / far;
      return { at: tidy([from.at[0] + way[0] * u, from.at[1] + way[1] * u]), z: Math.log2(wide / 256 / w) };
    },
  };
}
