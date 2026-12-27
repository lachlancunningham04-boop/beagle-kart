// The lie of the land: where the sea starts, how high the ground is and what is already
// standing there. Everything placed around the course asks here first.

import type { Road } from "@beagle/kart";
import { MathUtils } from "three";
import type { Point, Surroundings } from "../courses";

const { clamp, smoothstep } = MathUtils;

/** Metres from a point to the nearest part of a line. */
export function away(x: number, y: number, line: readonly Point[]): number {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1]!;
    const dx = line[i]![0] - ax;
    const dy = line[i]![1] - ay;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const ex = x - ax - dx * t;
    const ey = y - ay - dy * t;
    best = Math.min(best, ex * ex + ey * ey);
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

const WATERLINE = 21.5; // the sea shader draws its foam at this distance

export class Land {
  readonly coast: Point[];
  readonly mainland: Point[];
  private readonly loop: Point[] = [];
  private readonly taken: Array<{ x: number; y: number; r: number }> = [];

  constructor(
    readonly road: Road,
    readonly around: Surroundings,
  ) {
    this.coast = around.coast[0]!;
    const [first, last] = [this.coast[0]!, this.coast[this.coast.length - 1]!];
    this.mainland = [...this.coast, [last[0], -4000], [first[0], -4000]];
    const pieces = Math.round(road.length / 7);
    for (let i = 0; i <= pieces; i++) {
      const p = road.at((road.length * i) / pieces);
      this.loop.push([p.x, p.y]);
    }
  }

  /** Metres out to sea, on the scale the beach and the water are painted by. */
  seaward(x: number, y: number): number {
    const d = away(x, y, this.coast);
    return WATERLINE + (inside(x, y, this.mainland) ? -d : d);
  }

  /** Metres from the middle of the road. */
  fromRoad(x: number, y: number): number {
    return away(x, y, this.loop);
  }

  /** How sandy the shore is: a wide beach by the park, next to none in the marina. */
  beach(x: number): number {
    return 4 + 17 * smoothstep(x, 50, 80);
  }

  height(x: number, y: number, out = this.seaward(x, y)): number {
    if (out > 9) return -0.05 - ((out - 9) / 17) ** 1.6 * 1.1;
    const road = this.fromRoad(x, y);
    if (road < 32) return -0.05;
    // Hills behind the town. The ground inside the loop only swells a little.
    const rise = inside(x, y, this.loop) ? 1.2 : 15;
    const roll = 0.65 + 0.35 * Math.sin(x * 0.031 + 1) * Math.cos(y * 0.027);
    return -0.05 + smoothstep(road, 32, 230) * smoothstep(-out, 25, 150) * rise * roll;
  }

  /** Room for something `r` metres round, off the road and streets and clear of the rest. */
  free(x: number, y: number, r: number): boolean {
    const spot = this.road.locate(x, y);
    if (Math.abs(spot.lateral) < this.road.at(spot.s).width / 2 + 2.6 + r) return false;
    if (this.seaward(x, y) > 8 - r) return false;
    const [ix, iy, ir] = this.around.island;
    if (Math.hypot(x - ix, y - iy) < ir + r + 1) return false;
    if (this.around.streets.some((s) => away(x, y, s.line) < s.width / 2 + r)) return false;
    if (this.taken.some((t) => Math.hypot(x - t.x, y - t.y) < t.r + r)) return false;
    return !this.around.buildings.some((b) => inside(x, y, b) || away(x, y, [...b, b[0]!]) < r);
  }

  take(x: number, y: number, r: number): void {
    this.taken.push({ x, y, r });
  }
}
