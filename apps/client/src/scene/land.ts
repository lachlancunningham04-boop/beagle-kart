// The lie of the land: where the sea starts, what the ground is made of and what is already
// standing there. Everything placed around the course asks here first.

import type { Road } from "@beagle/kart";
import { MathUtils } from "three";
import { place, type Point, type Surroundings } from "../courses";
import { ground } from "./relief";

const { clamp } = MathUtils;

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

/** What art/nelson-bay/ground.webp covers: west, south, east, north. */
export const TOWN = [-300, -360, 520, 310] as const;

const WATERLINE = 21.5; // the sea shader draws its foam at this distance

export class Land {
  readonly coast: Point[];
  readonly mainland: Point[];
  private readonly taken: Array<{ x: number; y: number; r: number }> = [];
  private readonly pixels: ImageData;

  constructor(
    readonly road: Road,
    readonly around: Surroundings,
    readonly picture: HTMLImageElement, // the ground from above
  ) {
    this.coast = around.coast[0]!;
    const [first, last] = [this.coast[0]!, this.coast[this.coast.length - 1]!];
    this.mainland = [...this.coast, [last[0], -4000], [first[0], -4000]];
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [picture.width / 3, picture.height / 3]; // a pixel a metre
    const g = canvas.getContext("2d", { willReadFrequently: true })!;
    g.imageSmoothingEnabled = false;
    g.drawImage(picture, 0, 0, canvas.width, canvas.height);
    this.pixels = g.getImageData(0, 0, canvas.width, canvas.height);
  }

  /** Metres out to sea, on the scale the beach and the water are painted by. */
  seaward(x: number, y: number): number {
    const d = away(x, y, this.coast);
    return WATERLINE + (inside(x, y, this.mainland) ? -d : d);
  }

  height(x: number, y: number): number {
    return ground(x, y);
  }

  /** Lawn or scrub, not somebody's car park. */
  green(x: number, y: number): boolean {
    const { data, width, height } = this.pixels;
    const [i, j] = [Math.floor(x - TOWN[0]), Math.floor(TOWN[3] - y)];
    if (i < 0 || j < 0 || i >= width || j >= height) return false;
    const [r, g, b] = data.subarray((j * width + i) * 4) as unknown as [number, number, number];
    return g > r + 20 && g > b + 60;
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
    return !place.taken.some(([bx, by, w, d, turn]) => {
      const [dx, dy, c, s] = [x - bx, y - by, Math.cos(turn), Math.sin(turn)];
      return Math.abs(dx * c + dy * s) < w / 2 + r && Math.abs(dy * c - dx * s) < d / 2 + r;
    });
  }

  take(x: number, y: number, r: number): void {
    this.taken.push({ x, y, r });
  }
}
