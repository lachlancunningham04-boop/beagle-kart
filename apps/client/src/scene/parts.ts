// What the landmarks are put together from: bars, stacks, trusses and roads up in the air. They
// all go by along, across and up, the same way round as landmarks.ts in packages/town.

import * as THREE from "three";
import { deckAt, known, type Famed } from "@beagle/town";
import { Batch, PAINT } from "./kit";
import type { Skin } from "./skins";

export type Coat = [paint: string, skin: Skin];
export type Spot = [along: number, across: number, up: number]; // the same way round as in landmarks.ts in packages/town
/** Whether there's room for a pier here, off the road. */
export type Room = (along: number, across: number, r: number) => boolean;

export const at = ([along, across, up]: Spot) => new THREE.Vector3(along, up, -across);
export const SIDES = [1, -1] as const;
export const DEEP = 9; // how far down everything goes, so a hill can't leave it in the air
export const STEEL: Coat = ["#8a939c", "plain"];
export const GRANITE: Coat = ["#d9cbb2", "block"];
export const CONCRETE: Coat = ["#d5d3cb", "plaster"];
export const ROAD: Coat = ["#8d97ad", "plain"];

/** A straight bar with four sides and no ends, since nobody sees those from the road. */
export function bar(batch: Batch, a: Spot, b: Spot, thick: number, [paint, skin]: Coat, deep = thick): void {
  const [p, q] = [at(a), at(b)];
  const on = q.clone().sub(p).normalize();
  const out = Math.abs(on.y) > 0.99 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(-on.z, 0, on.x).normalize();
  const up = new THREE.Vector3().crossVectors(out, on);
  const ring = (c: THREE.Vector3) => ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).map(([i, j]) => c.clone().addScaledVector(out, (i * thick) / 2).addScaledVector(up, (j * deep) / 2));
  skin4(batch, [ring(p), ring(q)], [paint, skin]);
}

/** Joins one outline to the next, all the way along. Each goes the same way round. */
export function skin4(batch: Batch, rows: THREE.Vector3[][], [paint, skin]: Coat, closed = true, both = false): void {
  const points: THREE.Vector3[] = [];
  for (let i = 1; i < rows.length; i++) {
    const [a, b] = [rows[i - 1]!, rows[i]!];
    for (let k = 0; k < a.length - (closed ? 0 : 1); k++) {
      const n = (k + 1) % a.length;
      points.push(a[k]!, b[k]!, a[n]!, a[n]!, b[k]!, b[n]!);
      if (both) points.push(a[k]!, a[n]!, b[k]!, a[n]!, b[n]!, b[k]!);
    }
  }
  const shape = new THREE.BufferGeometry().setFromPoints(points);
  shape.computeVertexNormals();
  batch.add(shape, paint, { skin });
}

/** Outlines, anticlockwise from above, stacked up from the bottom, with a lid on. */
export function stack(batch: Batch, rows: Array<[up: number, outline: Array<[number, number]>]>, coat: Coat, lid: Coat = coat): void {
  skin4(batch, rows.map(([up, o]) => [...o].reverse().map(([x, y]) => at([x, y, up]))), coat);
  const [up, outline] = rows[rows.length - 1]!;
  const top = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))));
  batch.add(top.rotateX(-Math.PI / 2), lid[0], { at: [0, up, 0], skin: lid[1] });
}

export const block = (batch: Batch, along: number, across: number, long: number, wide: number, from: number, to: number, [paint, skin]: Coat, turn = 0) =>
  batch.box(long, to - from, wide, paint, { at: [along, (from + to) / 2, -across], turn: [0, turn, 0], skin });

export const oval = (long: number, wide: number, count: number): Array<[number, number]> =>
  Array.from({ length: count }, (_, i) => [(long / 2) * Math.cos((i / count) * Math.PI * 2), (wide / 2) * Math.sin((i / count) * Math.PI * 2)]);

export const steps = (from: number, to: number, count: number) => Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);

/** Turned on a lathe: how far out it is at each height. */
export const pot = (batch: Batch, sides: Array<[out: number, up: number]>, coat: Coat, along = 0, across = 0, count = 14) =>
  batch.add(new THREE.LatheGeometry(sides.map(([x, y]) => new THREE.Vector2(x, y)), count), coat[0], { at: [along, 0, -across], skin: coat[1] });

/** The road part of a bridge, with a wall at each end for the ground to meet. */
export function deck(batch: Batch, what: string, side: Coat, room: Room, pier?: (along: number, across: number, top: number) => void, every = 45, skip = (_: number) => false): void {
  const { line, wide, thick } = known(what as Famed).deck!;
  const [first, last] = [line[0]![0], line[line.length - 1]![0]];
  const ds = steps(first, last, Math.round((last - first) / 24));
  const middle = (d: number) => deckAt(known(what as Famed).deck!, Math.min(last, Math.max(first, d)))!;
  const smooth = (d: number) => {
    const near = [-30, 0, 30].map((off) => middle(d + off));
    return { across: near.reduce((n, p) => n + p.across, 0) / 3, top: near.reduce((n, p) => n + p.top, 0) / 3 };
  };
  const row = (d: number, corners: Array<[across: number, up: number]>) => {
    const { across, top } = smooth(d);
    return corners.map(([x, up]) => at([d, across + x, top + up]));
  };
  const w = wide / 2;
  skin4(batch, ds.map((d) => row(d, [[w, 1.1], [w, -thick], [-w, -thick], [-w, 1.1], [-w + 0.5, 1.1], [-w + 0.5, 0], [w - 0.5, 0], [w - 0.5, 1.1]])), side);
  skin4(batch, ds.map((d) => row(d, [[w - 0.6, 0.06], [-w + 0.6, 0.06]])), ROAD, false);
  for (const d of [first, last]) {
    const { across, top } = smooth(d);
    if (room(d, across, w)) block(batch, d, across, 12, wide + 1, top - thick - 40, top - 0.2, [side[0], "block"]);
  }
  if (!pier) return;
  for (const d of steps(first, last, Math.round((last - first) / every)).slice(1, -1)) {
    const { across, top } = smooth(d);
    if (!skip(d) && room(d, across, w)) pier(d, across, top - thick);
  }
}

/** Steel up both sides and tied across the top: a chord above, one below and the bracing in between. */
export function truss(batch: Batch, xs: number[], top: (x: number) => number, bottom: (x: number) => number, out: number, coat: Coat, thick: number, tied: (x: number) => boolean): void {
  for (let i = 0; i < xs.length; i++) {
    const [x, n] = [xs[i]!, xs[i + 1]];
    for (const side of SIDES) {
      const y = side * out;
      if (top(x) - bottom(x) > 1) bar(batch, [x, y, bottom(x)], [x, y, top(x)], thick * 0.7, coat);
      if (n === undefined) continue;
      bar(batch, [x, y, top(x)], [n, y, top(n)], thick, coat, thick * 1.2);
      bar(batch, [x, y, bottom(x)], [n, y, bottom(n)], thick, coat, thick * 1.2);
      bar(batch, x + n < 0 ? [x, y, top(x)] : [x, y, bottom(x)], x + n < 0 ? [n, y, bottom(n)] : [n, y, top(n)], thick * 0.6, coat);
    }
    if (tied(x)) bar(batch, [x, out, top(x)], [x, -out, top(x)], thick * 0.7, coat);
    if (n !== undefined && tied(x) && tied(n)) for (const side of SIDES) bar(batch, [x, side * out, top(x)], [n, 0, (top(x) + top(n)) / 2], thick * 0.45, coat), bar(batch, [n, side * out, top(n)], [x, 0, (top(x) + top(n)) / 2], thick * 0.45, coat);
  }
}

export function flag(batch: Batch, along: number, across: number, up: number): void {
  bar(batch, [along, across, up], [along, across, up + 17], 0.5, [PAINT.white, "plain"]);
  batch.box(9, 4.6, 0.2, PAINT.navy, { at: [along + 4.6, up + 14.4, -across] });
}
