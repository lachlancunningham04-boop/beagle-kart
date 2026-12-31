// How high everything is. The race itself is run on the flat, the same on every phone and on
// the server; the hills are laid under it here, for the eye only.

import { Road, storey } from "@beagle/kart";
import type { KartState } from "@beagle/protocol";
import type { Bump, TownFile } from "@beagle/town";
import { nelsonBay, place, type Grid } from "../courses";

export interface Lie {
  road: number[]; // heights, evenly spaced round the lap
  near: Grid;
  far: Grid;
  bumps?: TownFile["bumps"];
  forks?: TownFile["forks"]; // the same along each of its forks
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
let forks = new Map<Road, number[]>();

/** Everything from here on stands on this town's hills. Call it before building anything. */
export function layOut(course: Road, heights: Lie): void {
  road = course;
  lie = heights;
  forks = new Map(road.forks.flatMap((way, i) => (heights.forks?.[i] ? [[way.road, heights.forks[i]] as const] : [])));
}

let floor: ((x: number, y: number) => number) | null = null;

/** Puts karts and the camera on another floor, for the dog park. Null puts them back on the road. */
export function stand(on: typeof floor): void {
  floor = on;
}

/** Height of the road, `s` metres round the lap, or along a fork if you give it the fork's own road. */
export function rise(s: number, on = road): number {
  const ups = forks.get(on) ?? lie.road;
  const [i, j, t] = on.among(s, ups.length);
  return ups[i]! + (ups[j]! - ups[i]!) * t;
}

/** How much higher the tarmac is than that, on a speed hump. */
export function hop(s: number, on = road): number {
  if (floor || forks.has(on)) return 0;
  for (const [at, what] of lie.bumps ?? []) {
    const { reach, ramp, high } = BUMPS[what];
    const far = Math.abs(road.between(at, road.wrap(s)));
    if (far >= reach) continue;
    const t = Math.min(1, (reach - far) / (ramp || 1));
    return high * t * t * (3 - 2 * t);
  }
  return 0;
}

/** Which road something is on, and how far along that. Past the ends of a fork it's the lap again. */
function where(x: number, y: number, near?: number, fork = 0): [s: number, on: Road] {
  const way = road.forks[fork - 1];
  if (way) {
    const { s } = way.road.locate(x, y, near === undefined ? near : way.inner(near));
    if (s > 0 && s < way.road.length) return [s, way.road];
  }
  return [road.locate(x, y, near).s, road];
}

/** Height of the road level with a point on it. `near` is roughly how far round that is, and `fork` the one it's on. */
export function under(x: number, y: number, near?: number, fork = 0): number {
  return floor ? floor(x, y) : rise(...where(x, y, near, fork));
}

/** Height of the road under a kart, whichever one it's on. */
export const beneath = ({ x, y, s, fork }: Pick<KartState, "x" | "y" | "s" | "fork">): number => under(x, y, s, fork);

type Spot = Pick<KartState, "s" | "fork">;

/** Whether it's gone underground. */
export const below = (kart: Spot): boolean => floor === null && storey(road, kart) > 0;

/** The nearest spot to one that's between the walls, for a kart that's down there. */
export function hemmed({ s: near, fork }: Spot, x: number, y: number): [x: number, y: number] {
  const { road: on, inner } = road.forks[fork - 1]!;
  const { s, lateral } = on.locate(x, y, inner(near));
  const most = on.at(s).width / 2 - 0.6;
  if (Math.abs(lateral) <= most) return [x, y];
  const p = on.beside(s, Math.sign(lateral) * most);
  return [p.x, p.y];
}

/** How steeply the road climbs for something pointing along `facing`. */
export function climb(x: number, y: number, facing: number, near?: number, fork = 0): number {
  if (floor) {
    const [ahead, across] = [Math.cos(facing) * 1.2, Math.sin(facing) * 1.2];
    return Math.atan((floor(x + ahead, y + across) - floor(x - ahead, y - across)) / 2.4);
  }
  const [s, on] = where(x, y, near, fork);
  const along = on === road ? road.facing(x, y, near) : on.at(s).heading;
  return Math.atan((rise(s + 1.5, on) + hop(s + 1.5, on) - rise(s - 1.5, on) - hop(s - 1.5, on)) / 3) * Math.cos(facing - along);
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
