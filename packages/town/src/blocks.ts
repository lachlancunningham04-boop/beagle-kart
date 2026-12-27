import { inside } from "./geo";
import type { Point } from "./types";

export type Slab = [x: number, y: number, w: number, d: number];

/** An outline as a few overlapping rectangles, all square to its longest walls. */
export function blocks(shape: readonly Point[], most: number): { turn: number; parts: Slab[] } {
  let [sin, cos] = [0, 0];
  for (const [i, [x, y]] of shape.entries()) {
    const [bx, by] = shape[(i + 1) % shape.length]!;
    const long = (bx - x) ** 2 + (by - y) ** 2;
    const way = Math.atan2(by - y, bx - x) * 4;
    sin += Math.sin(way) * long;
    cos += Math.cos(way) * long;
  }
  const turn = Math.atan2(sin, cos) / 4;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const local = shape.map(([x, y]): Point => [x * c + y * s, y * c - x * s]);
  const [us, vs] = [local.map((p) => p[0]), local.map((p) => p[1])];
  const [left, low] = [Math.min(...us), Math.min(...vs)];
  const [wide, high] = [Math.max(...us) - left, Math.max(...vs) - low];
  const step = Math.max(0.5, wide / 44, high / 44);
  const [nx, ny] = [Math.max(1, Math.round(wide / step)), Math.max(1, Math.round(high / step))];
  const [cw, ch] = [wide / nx, high / ny];
  const solid = Uint8Array.from({ length: nx * ny }, (_, k) =>
    inside(left + ((k % nx) + 0.5) * cw, low + (Math.floor(k / nx) + 0.5) * ch, local) ? 1 : 0,
  );
  const bare = solid.slice();
  const whole = solid.reduce((t, v) => t + v, 0);
  const least = Math.max(1, Math.round(2 / step)); // no slivers thinner than 2 m
  const parts: Slab[] = [];
  const sums = new Int32Array((nx + 1) * (ny + 1));
  const tall = new Int32Array(nx);
  while (parts.length < most) {
    if (bare.reduce((t, v) => t + v, 0) < Math.max(6 / (cw * ch), whole * 0.035)) break;
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        sums[(j + 1) * (nx + 1) + i + 1] = bare[j * nx + i]! + sums[j * (nx + 1) + i + 1]! + sums[(j + 1) * (nx + 1) + i]! - sums[j * (nx + 1) + i]!;
      }
    }
    // The solid rectangle that covers the most bare floor.
    let best = 0;
    let [k0, i1, a0, b1] = [0, 0, 0, 0];
    tall.fill(0);
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) tall[i] = solid[j * nx + i] ? tall[i]! + 1 : 0;
      for (let i = 0; i < nx; i++) {
        let h = tall[i]!;
        for (let k = i; k >= 0; k--) {
          h = Math.min(h, tall[k]!);
          if (h < least) break;
          if (i - k + 1 < least) continue;
          const [a, b] = [(j + 1 - h) * (nx + 1), (j + 1) * (nx + 1)];
          const got = sums[b + i + 1]! - sums[a + i + 1]! - sums[b + k]! + sums[a + k]!;
          if (got > best) [best, k0, i1, a0, b1] = [got, k, i + 1, j + 1 - h, j + 1];
        }
      }
    }
    if (!best) break;
    for (let j = a0; j < b1; j++) bare.fill(0, j * nx + k0, j * nx + i1);
    const [u, v] = [left + ((k0 + i1) / 2) * cw, low + ((a0 + b1) / 2) * ch];
    parts.push([u * c - v * s, u * s + v * c, (i1 - k0) * cw, (b1 - a0) * ch]);
  }
  return { turn, parts };
}
