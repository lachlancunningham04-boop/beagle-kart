import type { Box, Grid, Point } from "./types";

export const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const round = (v: number, places = 1) => {
  const k = 10 ** places;
  return Math.round(v * k) / k + 0;
};

/** 0 before a, 1 after b, smooth in between. */
export function ease(a: number, b: number, v: number): number {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/** 1 at `best`, sloping off to 0 at `low` and `high`. */
export const peak = (v: number, low: number, best: number, high: number) =>
  clamp(v < best ? (v - low) / (best - low) : (high - v) / (high - best), 0, 1);

export const turned = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Repeatable random numbers, so the same facts always make the same town. */
export class Dice {
  private a: number;
  constructor(seed: number) {
    this.a = seed >>> 0;
  }
  roll = (): number => {
    this.a = (this.a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.a ^ (this.a >>> 15), 1 | this.a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  between = (a: number, b: number) => a + (b - a) * this.roll();
  pick = <T>(list: readonly T[]): T => list[Math.floor(this.roll() * list.length)]!;
}

/** Latitude and longitude to metres, good to a few centimetres over a town. */
export class Flat {
  private readonly east: number;
  private readonly north: number;
  constructor(readonly lat: number, readonly lon: number) {
    const r = Math.PI / 180;
    this.east = 111412.84 * Math.cos(lat * r) - 93.5 * Math.cos(3 * lat * r);
    this.north = 111132.92 - 559.82 * Math.cos(2 * lat * r);
  }
  xy(lon: number, lat: number): Point {
    return [(lon - this.lon) * this.east, (lat - this.lat) * this.north];
  }
  lonlat(x: number, y: number): [lon: number, lat: number] {
    return [this.lon + x / this.east, this.lat + y / this.north];
  }
}

/** Where a place falls in the usual web map tiles, in tiles. */
export function tileAt(zoom: number, lon: number, lat: number): Point {
  const n = 2 ** zoom;
  return [((lon + 180) / 360) * n, ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n];
}

export const lonLatOf = (zoom: number, x: number, y: number): [lon: number, lat: number] => {
  const n = 2 ** zoom;
  return [(x / n) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI];
};

/** Metres from a point to the nearest part of a line. */
export function away(x: number, y: number, line: readonly Point[]): number {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1]!;
    const [bx, by] = line[i]!;
    const [dx, dy] = [bx - ax, by - ay];
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const [px, py] = [x - ax - t * dx, y - ay - t * dy];
    best = Math.min(best, px * px + py * py);
  }
  return Math.sqrt(best);
}

export function inside(x: number, y: number, shape: readonly Point[]): boolean {
  let within = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [ax, ay] = shape[i]!;
    const [bx, by] = shape[j]!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) within = !within;
  }
  return within;
}

export function middle(shape: readonly Point[]): Point {
  const n = shape.length;
  return [shape.reduce((t, p) => t + p[0], 0) / n, shape.reduce((t, p) => t + p[1], 0) / n];
}

/** Above 0 when the corners run anticlockwise. */
export function area(shape: readonly Point[]): number {
  let twice = 0;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) twice += shape[j]![0] * shape[i]![1] - shape[i]![0] * shape[j]![1];
  return twice / 2;
}

export const lengthOf = (line: readonly Point[]) =>
  line.reduce((t, p, i) => (i ? t + Math.hypot(p[0] - line[i - 1]![0], p[1] - line[i - 1]![1]) : 0), 0);

/** Walks a line, stopping every `gap` metres. */
export function* walk(line: readonly Point[], gap: number, first = gap / 2): Generator<[x: number, y: number, along: number]> {
  let owed = first;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1]!;
    const [bx, by] = line[i]!;
    const length = Math.hypot(bx - ax, by - ay);
    const along = Math.atan2(by - ay, bx - ax);
    for (; owed < length; owed += gap) yield [ax + Math.cos(along) * owed, ay + Math.sin(along) * owed, along];
    owed -= length;
  }
}

/** Drops the points that make less than `slack` metres of difference (Douglas and Peucker). */
export function simplify(line: readonly Point[], slack: number): Point[] {
  if (line.length < 3) return [...line];
  const [a, b] = [line[0]!, line[line.length - 1]!];
  let worst = 0;
  let at = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const d = away(line[i]![0], line[i]![1], [a, b]);
    if (d > worst) [worst, at] = [d, i];
  }
  if (worst <= slack) return [a, b];
  return [...simplify(line.slice(0, at + 1), slack).slice(0, -1), ...simplify(line.slice(at), slack)];
}

export const holds = ([w, s, e, n]: Box, x: number, y: number, room = 0) => x > w - room && x < e + room && y > s - room && y < n + room;

export function makeGrid([w, s, e, n]: Box, cell: number, value: (x: number, y: number) => number): Grid {
  const across = Math.round((e - w) / cell) + 1;
  const down = Math.round((n - s) / cell) + 1;
  const up = Array.from({ length: across * down }, (_, k) => Math.round(value(w + (k % across) * cell, s + Math.floor(k / across) * cell) * 100));
  return { x: w, y: s, cell, across, up };
}

/** The value at a point, off the same two triangles the ground is drawn with. */
export function readGrid({ x: left, y: bottom, cell, across, up }: Grid, x: number, y: number): number | null {
  const rows = up.length / across;
  const u = (x - left) / cell;
  const v = (y - bottom) / cell;
  if (u < 0 || v < 0 || u > across - 1 || v > rows - 1) return null;
  const i = Math.min(across - 2, Math.floor(u));
  const j = Math.min(rows - 2, Math.floor(v));
  const [a, b] = [u - i, v - j];
  const at = (di: number, dj: number) => up[(j + dj) * across + i + di]! / 100;
  return a + b <= 1
    ? at(0, 0) + a * (at(1, 0) - at(0, 0)) + b * (at(0, 1) - at(0, 0))
    : at(1, 1) + (1 - a) * (at(0, 1) - at(1, 1)) + (1 - b) * (at(1, 0) - at(1, 1));
}
