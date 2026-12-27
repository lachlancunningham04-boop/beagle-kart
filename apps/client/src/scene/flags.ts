// Flags, cut to their official shapes and colours. They're flat on purpose: a flag that
// ripples is a flag that's drawn wrong. Which ones we may fly is in docs/regions.

import * as THREE from "three";
import type { Batch } from "./kit";

type P = [x: number, y: number];
/** From the hoist, one high, bottom left at (0, 0). Later pieces go on top. */
type Piece = [paint: string, shape: P[]];

const oblong = (x: number, y: number, w: number, h: number): P[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const star = ([x, y]: P, points: number, across: number, inner = 4 / 9): P[] =>
  Array.from({ length: points * 2 }, (_, i): P => {
    const r = (across / 2) * (i % 2 ? inner : 1);
    const turn = Math.PI / 2 + (i * Math.PI) / points;
    return [x + Math.cos(turn) * r, y + Math.sin(turn) * r];
  });

/** What is left of a shape on the side of a line that (nx, ny) points to. */
function cut(shape: P[], [px, py]: P, [nx, ny]: P): P[] {
  const side = ([x, y]: P) => (x - px) * nx + (y - py) * ny;
  return shape.flatMap((a, i): P[] => {
    const b = shape[(i + 1) % shape.length]!;
    const [p, q] = [side(a), side(b)];
    const across: P[] = p * q < 0 ? [[a[0] + ((b[0] - a[0]) * p) / (p - q), a[1] + ((b[1] - a[1]) * p) / (p - q)]] : [];
    return p >= 0 ? [a, ...across] : across;
  });
}

/** The Union Flag, 60 by 30, with the red diagonals off to one side as they should be. */
function union(): Piece[] {
  const red = "#e4002b";
  const mid: P = [30, 15];
  const band = (shape: P[], corner: P, half: number) => {
    const long = Math.hypot(corner[0] - 30, corner[1] - 15);
    const n: P = [(15 - corner[1]) / long, (corner[0] - 30) / long];
    const edge = (k: number): P => [30 + n[0] * k, 15 + n[1] * k];
    return cut(cut(shape, edge(-half), n), edge(half), [-n[0], -n[1]]);
  };
  const corners: Array<[corner: P, next: P]> = [[[0, 30], [0, 15]], [[60, 0], [60, 15]], [[0, 0], [30, 0]], [[60, 30], [30, 30]]];
  return [
    ...corners.slice(1, 3).map(([corner]): Piece => ["#ffffff", band(oblong(0, 0, 60, 30), corner, 3)]),
    ...corners.map(([corner, next]): Piece => [red, band([mid, corner, next], corner, 2)]),
    ["#ffffff", oblong(25, 0, 10, 30)], ["#ffffff", oblong(0, 10, 60, 10)],
    [red, oblong(27, 0, 6, 30)], [red, oblong(0, 12, 60, 6)],
  ];
}

const FLAGS: Record<string, { long: number; pieces: Piece[] }> = {
  // Flags Act 1953: the stars are placed from the middle of the fly.
  australia: {
    long: 2,
    pieces: [
      ["#012169", oblong(0, 0, 2, 1)],
      ...union().map(([paint, shape]): Piece => [paint, shape.map(([x, y]): P => [x / 60, 0.5 + y / 60])]),
      ["#ffffff", star([0.5, 0.25], 7, 0.3)],
      ["#ffffff", star([1.5, 1 / 6], 7, 1 / 7)],
      ["#ffffff", star([1.25, 9 / 16], 7, 1 / 7)],
      ["#ffffff", star([1.5, 5 / 6], 7, 1 / 7)],
      ["#ffffff", star([1.5 + 2 / 9, 0.5 + 31 / 240], 7, 1 / 7)],
      ["#ffffff", star([1.6, 0.5 - 1 / 24], 5, 1 / 12)],
    ],
  },
  aboriginal: {
    long: 1.5,
    pieces: [
      ["#cc0000", oblong(0, 0, 1.5, 0.5)],
      ["#000000", oblong(0, 0.5, 1.5, 0.5)],
      ["#ffff00", Array.from({ length: 24 }, (_, i): P => [0.75 + Math.cos((i * Math.PI) / 12) / 4, 0.5 + Math.sin((i * Math.PI) / 12) / 4])],
    ],
  },
};

/** Flies one from (x, y), the bottom of the hoist, out along x. Right way round from the front, and mirrored behind. */
export function flag(batch: Batch, name: string, x: number, y: number, high: number): void {
  const flown = FLAGS[name];
  if (!flown) return;
  for (const side of [1, -1]) {
    for (const [i, [paint, shape]] of flown.pieces.entries()) {
      const face = new THREE.ShapeGeometry(new THREE.Shape(shape.map(([u, v]) => new THREE.Vector2(u * side * high, v * high))));
      batch.add(face, paint, { at: [x, y, side * (0.012 + i * 0.006)], turn: [0, side > 0 ? 0 : Math.PI, 0] });
    }
  }
}
