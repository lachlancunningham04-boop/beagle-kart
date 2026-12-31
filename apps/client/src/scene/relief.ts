// How high everything is. The race itself is run on the flat, the same on every phone and on
// the server; the hills are laid under it here, for the eye only.

import { Road } from "@beagle/kart";
import type { Bump, TownFile } from "@beagle/town";
import { nelsonBay, place, type Grid } from "../courses";

export interface Lie {
  road: number[]; // heights, evenly spaced round the lap
  near: Grid;
  far: Grid;
  bumps?: TownFile["bumps"];
}

/** How far each sort goes either way from its middle, how much of that is ramp, and how high it is. */
export const BUMPS: Record<Bump, { reach: number; ramp: number; high: number }> = {
  mound: { reach: 3.4, ramp: 3.4, high: 0.75 },
  hump: { reach: 1.9, ramp: 1.9, high: 0.16 },
  table: { reach: 3.6, ramp: 1.4, high: 0.15 },
  raised: { reach: 3.4, ramp: 1.4, high: 0.15 },
  rumble: { reach: 2.4, ramp: 0, high: 0 },
  zebra: { reach: 1.6, ramp: 0, high: 0 },
};

let road = new Road(nelsonBay);
let lie: Lie = place;

/** Everything from here on stands on this town's hills. Call it before building anything. */
export function layOut(course: Road, heights: Lie): void {
  road = course;
  lie = heights;
}

let floor: ((x: number, y: number) => number) | null = null;

/** Puts karts and the camera on another floor, for the dog park. Null puts them back on the road. */
export function stand(on: typeof floor): void {
  floor = on;
}

/** Height of the road, `s` metres round the lap. */
export function rise(s: number): number {
  const { road: ups } = lie;
  const [i, j, t] = road.among(s, ups.length);
  return ups[i]! + (ups[j]! - ups[i]!) * t;
}

/** How much higher the tarmac is than that, on a speed hump. */
export function hop(s: number): number {
  if (floor) return 0;
  for (const [at, what] of lie.bumps ?? []) {
    const { reach, ramp, high } = BUMPS[what];
    const far = Math.abs(road.between(at, road.wrap(s)));
    if (far >= reach) continue;
    const t = Math.min(1, (reach - far) / (ramp || 1));
    return high * t * t * (3 - 2 * t);
  }
  return 0;
}

/** Height of the road level with a point on it. `near` is roughly how far round that is. */
export function under(x: number, y: number, near?: number): number {
  return floor ? floor(x, y) : rise(road.locate(x, y, near).s);
}

/** How steeply the road climbs for something pointing along `facing`. */
export function climb(x: number, y: number, facing: number, near?: number): number {
  if (floor) {
    const [ahead, across] = [Math.cos(facing) * 1.2, Math.sin(facing) * 1.2];
    return Math.atan((floor(x + ahead, y + across) - floor(x - ahead, y - across)) / 2.4);
  }
  const { s } = road.locate(x, y, near);
  return Math.atan((rise(s + 1.5) + hop(s + 1.5) - rise(s - 1.5) - hop(s - 1.5)) / 3) * Math.cos(facing - road.facing(x, y, near));
}

function read({ x: left, y: bottom, cell, across, up }: Grid, x: number, y: number): number | null {
  const u = (x - left) / cell;
  const v = (y - bottom) / cell;
  const i = Math.min(across - 2, Math.floor(u));
  const j = Math.min(up.length / across - 2, Math.floor(v));
  if (u < 0 || v < 0 || u > across - 1 || v > up.length / across - 1) return null;
  const [a, b] = [u - i, v - j];
  const at = (di: number, dj: number) => up[(j + dj) * across + i + di]! / 100;
  // The same two triangles the ground is drawn with, so nothing floats or sinks.
  return a + b <= 1
    ? at(0, 0) + a * (at(1, 0) - at(0, 0)) + b * (at(0, 1) - at(0, 0))
    : at(1, 1) + (1 - a) * (at(0, 1) - at(1, 1)) + (1 - b) * (at(1, 0) - at(1, 1));
}

/** Height of the ground anywhere, off the road. */
export function ground(x: number, y: number): number {
  return read(lie.near, x, y) ?? read(lie.far, x, y) ?? 0;
}
