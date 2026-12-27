import { clamp } from "./geo";
import type { Box, Point } from "./types";

/** A map of squares, each either marked or not. Quick to ask, whatever was drawn on it. */
export class Mask {
  readonly across: number;
  readonly down: number;
  readonly on: Uint8Array;

  constructor(readonly box: Box, readonly cell: number) {
    this.across = Math.ceil((box[2] - box[0]) / cell);
    this.down = Math.ceil((box[3] - box[1]) / cell);
    this.on = new Uint8Array(this.across * this.down);
  }

  at(x: number, y: number): boolean {
    const i = Math.floor((x - this.box[0]) / this.cell);
    const j = Math.floor((y - this.box[1]) / this.cell);
    return i >= 0 && j >= 0 && i < this.across && j < this.down && this.on[j * this.across + i] === 1;
  }

  /** Anything marked within `r` of a point? */
  near(x: number, y: number, r: number): boolean {
    const { box, cell, across, down, on } = this;
    const [i0, i1] = [x - r, x + r].map((v) => clamp(Math.floor((v - box[0]) / cell), 0, across - 1)) as Point;
    const [j0, j1] = [y - r, y + r].map((v) => clamp(Math.floor((v - box[1]) / cell), 0, down - 1)) as Point;
    const most = (r + cell * 0.5) ** 2;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        if (on[j * across + i] && (box[0] + (i + 0.5) * cell - x) ** 2 + (box[1] + (j + 0.5) * cell - y) ** 2 <= most) return true;
      }
    }
    return false;
  }

  /** The first ring is the outside and the rest are holes. A `mark` of 0 rubs it out again. */
  fill(rings: readonly (readonly Point[])[], mark: 0 | 1 = 1): this {
    const { box, cell, across, down, on } = this;
    let [low, high] = [Infinity, -Infinity];
    for (const [, y] of rings[0] ?? []) [low, high] = [Math.min(low, y), Math.max(high, y)];
    const first = Math.max(0, Math.floor((low - box[1]) / cell));
    const last = Math.min(down - 1, Math.floor((high - box[1]) / cell));
    const cuts: number[] = [];
    for (let j = first; j <= last; j++) {
      const y = box[1] + (j + 0.5) * cell;
      cuts.length = 0;
      for (const ring of rings) {
        for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
          const [ax, ay] = ring[i]!;
          const [bx, by] = ring[k]!;
          if (ay > y !== by > y) cuts.push(((bx - ax) * (y - ay)) / (by - ay) + ax);
        }
      }
      cuts.sort((a, b) => a - b);
      for (let c = 0; c + 1 < cuts.length; c += 2) {
        const from = Math.max(0, Math.ceil((cuts[c]! - box[0]) / cell - 0.5));
        const to = Math.min(across - 1, Math.floor((cuts[c + 1]! - box[0]) / cell - 0.5));
        if (to >= from) on.fill(mark, j * across + from, j * across + to + 1);
      }
    }
    return this;
  }

  line(points: readonly Point[], width: number): this {
    const r = width / 2;
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1]!;
      const [bx, by] = points[i]!;
      const long = Math.hypot(bx - ax, by - ay) || 1;
      const [nx, ny] = [(-(by - ay) / long) * r, ((bx - ax) / long) * r];
      this.fill([[[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]]]);
      this.disc(bx, by, r);
    }
    return this.disc(...points[0]!, r);
  }

  disc(x: number, y: number, r: number): this {
    return this.fill([Array.from({ length: 10 }, (_, k): Point => [x + Math.cos(k * 0.628) * r, y + Math.sin(k * 0.628) * r])]);
  }

  /** Metres from the middle of every square to the nearest marked one (Felzenszwalb and Huttenlocher). */
  distances(marked = 1): Float32Array {
    const { across, down, on, cell } = this;
    const out = Float32Array.from(on, (v) => (v === marked ? 0 : 1e9));
    const pass = (count: number, start: number, step: number) => {
      const f = Float64Array.from({ length: count }, (_, i) => out[start + i * step]!);
      const v = new Int32Array(count);
      const z = new Float64Array(count + 1);
      let k = 0;
      z[0] = -Infinity;
      z[1] = Infinity;
      for (let q = 1; q < count; q++) {
        let s = 0;
        for (;;) {
          const p = v[k]!;
          s = (f[q]! + q * q - f[p]! - p * p) / (2 * q - 2 * p);
          if (s > z[k]!) break;
          k--;
        }
        v[++k] = q;
        z[k] = s;
        z[k + 1] = Infinity;
      }
      k = 0;
      for (let q = 0; q < count; q++) {
        while (z[k + 1]! < q) k++;
        out[start + q * step] = (q - v[k]!) ** 2 + f[v[k]!]!;
      }
    };
    for (let i = 0; i < across; i++) pass(down, i, across);
    for (let j = 0; j < down; j++) pass(across, j * across, 1);
    return out.map((v) => Math.sqrt(v) * cell);
  }
}
