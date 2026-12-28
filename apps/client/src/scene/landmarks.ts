// Models of the few things everybody knows a place by, to their real size. They're made here out
// of plain shapes, so there's nothing to download but this file, and only towns that have one
// get it. The sizes and where they come from are in docs/regions.

import * as THREE from "three";
import type { Road } from "@beagle/kart";
import { LANDMARKS, deckAt, type Famed, type TownFile } from "@beagle/town";
import { Batch, PAINT } from "./kit";
import { painted, type Skin } from "./skins";

type Coat = [paint: string, skin: Skin];
type Spot = [along: number, across: number, up: number]; // the same way round as in landmarks.ts in packages/town
/** Whether there's room for a pier here, off the road. */
type Room = (along: number, across: number, r: number) => boolean;

const at = ([along, across, up]: Spot) => new THREE.Vector3(along, up, -across);
const SIDES = [1, -1] as const;
const DEEP = 9; // how far down everything goes, so a hill can't leave it in the air
const STEEL: Coat = ["#8a939c", "plain"];
const GRANITE: Coat = ["#d9cbb2", "block"];
const CONCRETE: Coat = ["#d5d3cb", "plaster"];
const ROAD: Coat = ["#8d97ad", "plain"];

/** A straight bar with four sides and no ends, since nobody sees those from the road. */
function bar(batch: Batch, a: Spot, b: Spot, thick: number, [paint, skin]: Coat, deep = thick): void {
  const [p, q] = [at(a), at(b)];
  const on = q.clone().sub(p).normalize();
  const out = Math.abs(on.y) > 0.99 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(-on.z, 0, on.x).normalize();
  const up = new THREE.Vector3().crossVectors(out, on);
  const ring = (c: THREE.Vector3) => ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).map(([i, j]) => c.clone().addScaledVector(out, (i * thick) / 2).addScaledVector(up, (j * deep) / 2));
  skin4(batch, [ring(p), ring(q)], [paint, skin]);
}

/** Joins one outline to the next, all the way along. Each goes the same way round. */
function skin4(batch: Batch, rows: THREE.Vector3[][], [paint, skin]: Coat, closed = true, both = false): void {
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
function stack(batch: Batch, rows: Array<[up: number, outline: Array<[number, number]>]>, coat: Coat, lid: Coat = coat): void {
  skin4(batch, rows.map(([up, o]) => [...o].reverse().map(([x, y]) => at([x, y, up]))), coat);
  const [up, outline] = rows[rows.length - 1]!;
  const top = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))));
  batch.add(top.rotateX(-Math.PI / 2), lid[0], { at: [0, up, 0], skin: lid[1] });
}

const block = (batch: Batch, along: number, across: number, long: number, wide: number, from: number, to: number, [paint, skin]: Coat, turn = 0) =>
  batch.box(long, to - from, wide, paint, { at: [along, (from + to) / 2, -across], turn: [0, turn, 0], skin });

const oval = (long: number, wide: number, count: number): Array<[number, number]> =>
  Array.from({ length: count }, (_, i) => [(long / 2) * Math.cos((i / count) * Math.PI * 2), (wide / 2) * Math.sin((i / count) * Math.PI * 2)]);

const steps = (from: number, to: number, count: number) => Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);

/** Turned on a lathe: how far out it is at each height. */
const pot = (batch: Batch, sides: Array<[out: number, up: number]>, coat: Coat, along = 0, across = 0, count = 14) =>
  batch.add(new THREE.LatheGeometry(sides.map(([x, y]) => new THREE.Vector2(x, y)), count), coat[0], { at: [along, 0, -across], skin: coat[1] });

/** The road part of a bridge, with a wall at each end for the ground to meet. */
function deck(batch: Batch, what: Famed, side: Coat, room: Room, pier?: (along: number, across: number, top: number) => void, every = 45, skip = (_: number) => false): void {
  const { line, wide, thick } = LANDMARKS[what].deck!;
  const [first, last] = [line[0]![0], line[line.length - 1]![0]];
  const ds = steps(first, last, Math.round((last - first) / 24));
  const middle = (d: number) => deckAt(LANDMARKS[what].deck!, Math.min(last, Math.max(first, d)))!;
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
function truss(batch: Batch, xs: number[], top: (x: number) => number, bottom: (x: number) => number, out: number, coat: Coat, thick: number, tied: (x: number) => boolean): void {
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

function harbourBridge(batch: Batch, room: Room): void {
  const SPAN = 251.5;
  const steel: Coat = ["#7f8a92", "plain"];
  const curve = (x: number) => (x / SPAN) ** 2;
  const bottom = (x: number) => 116 - 106 * curve(x);
  const top = (x: number) => 134 - 67 * curve(x);
  const road = (x: number) => deckAt(LANDMARKS.harbourbridge.deck!, x)!.top;
  const xs = steps(-SPAN, SPAN, 28);
  truss(batch, xs, top, bottom, 15, steel, 2.6, () => true);
  for (const x of xs) {
    for (const side of SIDES) {
      if (bottom(x) > road(x) + 2) bar(batch, [x, side * 15, road(x) - 3], [x, side * 15, bottom(x)], 0.9, steel);
      else if (bottom(x) < road(x) - 5) bar(batch, [x, side * 15, bottom(x)], [x, side * 15, road(x) - 3], 1.3, steel);
    }
    bar(batch, [x, 24, road(x) - 3.4], [x, -24, road(x) - 3.4], 1.4, steel, 2.4);
  }
  for (const end of SIDES) {
    block(batch, end * 280, 0, 54, 60, -DEEP, 49, GRANITE);
    for (const side of SIDES) {
      const [x, y] = [end * 284, side * 25];
      const ring = (l: number, w: number): Array<[number, number]> => [[x - l, y - w], [x + l, y - w], [x + l, y + w], [x - l, y + w]];
      stack(batch, [[46, ring(13, 7.5)], [80, ring(11.4, 6.3)], [80, ring(12.2, 7)], [83, ring(12.2, 7)], [83, ring(10.4, 5.4)], [89, ring(9.6, 4.8)]], GRANITE);
      // The tall slot up each face, and the way through at the bottom of it.
      for (const face of SIDES) block(batch, x + face * 12.6, y, 0.5, 3, 56, 73, ["#7d7466", "plain"]);
      for (const face of SIDES) block(batch, x, y + face * 7.1, 4, 0.5, 60, 73, ["#7d7466", "plain"]);
    }
  }
  const pier = (x: number, _: number, under: number) => {
    for (const side of SIDES) {
      block(batch, x, side * 15, 5, 7, -DEEP, under - 5, GRANITE);
      bar(batch, [x, side * 15, under - 3], [Math.sign(x) * (Math.abs(x) - 24), side * 15, under - 1], 1.6, steel, 4);
      bar(batch, [x, side * 15, under - 3], [Math.sign(x) * (Math.abs(x) + 24), side * 15, under - 1], 1.6, steel, 4);
    }
    bar(batch, [x, 15, under - 6], [x, -15, under - 6], 2, steel, 3);
  };
  deck(batch, "harbourbridge", steel, room, pier, 56, (d) => Math.abs(d) < 312);
  flag(batch, 6, 8, 134);
  flag(batch, 6, -8, 134);
}

function flag(batch: Batch, along: number, across: number, up: number): void {
  bar(batch, [along, across, up], [along, across, up + 17], 0.5, [PAINT.white, "plain"]);
  batch.box(9, 4.6, 0.2, PAINT.navy, { at: [along + 4.6, up + 14.4, -across] });
}

function storyBridge(batch: Batch, room: Room): void {
  const steel: Coat = ["#8e989f", "plain"];
  const mast = 141;
  // Up to a point over each pier, and down to a waist in the middle and at the ends.
  const top = (x: number) => {
    const far = Math.abs(Math.abs(x) - mast);
    const reach = Math.abs(x) < mast ? mast : 81;
    return Math.abs(x) < mast ? 47 + 27 * (1 - far / reach) ** 1.7 : 36 + 38 * (1 - far / reach) ** 1.25;
  };
  const bottom = (x: number) => 32 - 17 * Math.max(0, 1 - Math.abs(Math.abs(x) - mast) / 62) ** 1.6;
  const xs = [...steps(-222, -mast, 6), ...steps(-mast, mast, 22).slice(1), ...steps(mast, 222, 6).slice(1)];
  truss(batch, xs, top, bottom, 12.4, steel, 1.7, (x) => top(x) > 44);
  for (const x of xs) bar(batch, [x, 12, 31.6], [x, -12, 31.6], 1.1, steel, 1.8);
  for (const end of SIDES) {
    for (const side of SIDES) {
      block(batch, end * mast, side * 12.4, 13, 7.5, -DEEP, 9, CONCRETE);
      block(batch, end * mast, side * 12.4, 6, 4.6, 9, 15.2, CONCRETE);
      block(batch, end * 222, side * 11, 5, 5, -DEEP, 31, CONCRETE);
    }
    block(batch, end * 222, 0, 3.4, 24, 24, 31, CONCRETE);
  }
  deck(batch, "storybridge", steel, room, (x, y, under) => {
    for (const side of SIDES) block(batch, x, y + side * 8, 2.2, 2.6, -DEEP, under, CONCRETE);
    block(batch, x, y, 2, 21, under - 2, under, CONCRETE);
  }, 30, (d) => Math.abs(d) < 236);
}

function tasmanBridge(batch: Batch, room: Room): void {
  deck(batch, "tasmanbridge", CONCRETE, room, (x, y, under) => {
    // Two legs that lean in, a cap across the top of them and a big foot in the water.
    for (const side of SIDES) bar(batch, [x, y + side * 7, -DEEP], [x, y + side * 4.6, under - 1.6], 2.4, CONCRETE);
    block(batch, x, y, 2.8, 16, under - 2, under, CONCRETE);
    block(batch, x, y, 7, 20, -DEEP, 2.4, CONCRETE);
  }, 43);
}

const GLASS: Coat = ["#6a4a33", "plain"];

/** One roof: two pieces of the same big ball, leaning on each other. `tip` is out in front and `back` behind. */
function shell(batch: Batch, tip: [number, number], back: [number, number], foot: [along: number, across: number, up: number]): void {
  const R = 75.2;
  const N = 7;
  const tile: Coat = ["#ffffff", "plain"];
  const [P, B] = [at([tip[0], 0, tip[1]]), at([back[0], 0, back[1]])];
  for (const side of SIDES) {
    const F = at([foot[0], side * foot[1], foot[2]]);
    // The middle of the ball that goes through all three corners, on the inside of them.
    const [u, v] = [B.clone().sub(P), F.clone().sub(P)];
    const n = new THREE.Vector3().crossVectors(u, v);
    const middle = P.clone().add(
      new THREE.Vector3().crossVectors(n, u).multiplyScalar(v.lengthSq()).add(new THREE.Vector3().crossVectors(v, n).multiplyScalar(u.lengthSq())).divideScalar(2 * n.lengthSq()),
    );
    const r = middle.distanceTo(P);
    n.normalize();
    if (n.z * side < 0) n.negate(); // away from the middle is -across, which is +z
    const centre = middle.clone().addScaledVector(n, Math.sqrt(Math.max(0, R * R - r * r)));
    const onto = (p: THREE.Vector3) => p.sub(centre).setLength(R).add(centre);
    // The ridge has to stay dead straight from above, or the two halves wouldn't meet.
    const hub = new THREE.Vector3(centre.x, centre.y, 0);
    const reach = P.distanceTo(hub);
    const ridge = steps(0, 1, N).map((t) => P.clone().lerp(B, t).sub(hub).setLength(reach).add(hub));
    const rows = steps(0, 1, N).map((t) => ridge.map((p) => (t === 0 ? p.clone() : onto(p.clone().lerp(F, t * 0.97)))));
    skin4(batch, rows, tile, false, true);
    // Concrete ribs round the edge, and glass in the mouth.
    for (const k of [0, N]) {
      const rim = rows.map((row) => row[k]!);
      const in1 = rim.map((p) => p.clone().add(new THREE.Vector3(k ? 1.4 : -1.4, -0.6, 0).multiplyScalar(Math.sign(tip[0] - back[0]))));
      const flat = in1.map((p) => new THREE.Vector3(p.x, p.y, 0));
      skin4(batch, [in1, flat], k ? ["#e6dcc9", "plain"] : GLASS, false, true);
      if (!k) skin4(batch, [rim, in1], ["#e6dcc9", "plain"], false, true);
    }
  }
}

function operaHouse(batch: Batch): void {
  const base: Coat = ["#e0b9a0", "block"];
  const podium: Array<[number, number]> = [[-60, -42], [30, -52], [40, -42], [52, 12], [67, 52], [58, 62], [36, 70], [14, 76], [4, 88], [-38, 89], [-46, 70], [-46, 19]];
  stack(batch, [[-DEEP, podium], [12, podium]], base, ["#efd6c4", "paver"]);
  // A dark band of windows round the water side.
  const band = podium.slice(3, 11).map(([x, y]): [number, number] => [x * 1.006, y * 1.006]);
  skin4(batch, [6.4, 9].map((up) => [...band].reverse().map(([x, y]) => at([x, y, up]))), ["#4b3a34", "plain"], false);
  // The big steps, all the way across.
  const rise = 14;
  const stair = steps(0, 1, rise).flatMap((t, i): Array<[number, number]> => [[t, (i * 12) / rise], [t, Math.min(12, ((i + 1) * 12) / rise)]]);
  skin4(batch, stair.map(([t, up]) => [at([-68 + 9 * t, -76 + 34 * t, up]), at([20 + 9 * t, -88 + 37 * t, up])].reverse()), ["#f1d9c8", "plain"], false);
  for (const ends of [[[-68, -76, 0], [-59, -42, 0], [-59, -42, 12]], [[20, -88, 0], [29, -51, 12], [29, -51, 0]]] as Spot[][]) {
    const side = new THREE.BufferGeometry().setFromPoints(ends.map(at).reverse());
    side.computeVertexNormals();
    batch.add(side, base[0], { skin: "plain" });
  }
  for (const [x, y, turn, k, floor] of [[-19.5, 8, 88, 1, 12], [25, 3, 68, 0.83, 12], [-54, -26, 80, 0.33, 12]] as const) {
    batch.within({ at: [x, floor, -y], turn: [0, (turn * Math.PI) / 180, 0], scale: k }, () => {
      const up = (v: number) => v - 12;
      if (k < 0.5) {
        shell(batch, [26, up(48)], [-6, up(20)], [8, 20, 0]);
        shell(batch, [-34, up(42)], [2, up(20)], [-16, 18, 0]);
        return;
      }
      shell(batch, [-50, up(47)], [-8, up(27)], [-31, 19, 0]);
      shell(batch, [23, up(67)], [-27, up(27)], [-2, 23, 0]);
      shell(batch, [49, up(51)], [6, up(26)], [27, 20, 0]);
      shell(batch, [72, up(36)], [34, up(20)], [52, 16, 0]);
      block(batch, 14, 0, 74, 26, 0, 5, ["#d9b7a1", "block"]);
    });
  }
}

function sydneyTower(batch: Batch): void {
  const gold: Coat = ["#e8b13a", "plain"];
  const steel: Coat = ["#e9e4d6", "plain"];
  block(batch, 0, 0, 26, 26, -DEEP, 30, ["#d8d2c4", "precast"]);
  pot(batch, [[3.6, 20], [3.6, 252]], steel, 0, 0, 10);
  // The cables that hold it up, twisting round to a waist and out again.
  const count = 14;
  for (let i = 0; i < count; i++) {
    for (const way of SIDES) {
      const spin = (t: number): Spot => {
        const a = ((i + way * t * 2.4) / count) * Math.PI * 2;
        const out = 4.4 + 7.6 * (2 * t - 0.75) ** 2;
        return [out * Math.cos(a), out * Math.sin(a), 30 + 220 * t];
      };
      const ts = steps(0, 1, 5);
      for (let k = 1; k < ts.length; k++) bar(batch, spin(ts[k - 1]!), spin(ts[k]!), 0.42, steel);
    }
  }
  pot(batch, [[4, 243], [9.5, 249], [13.4, 257]], gold, 0, 0, 24);
  for (const [up, out] of [[257, 13.6], [262.5, 14.6], [268, 14.2]] as const) {
    pot(batch, [[out, up], [out, up + 2.3]], ["#5e4a2c", "plain"], 0, 0, 24);
    pot(batch, [[out, up + 2.3], [out + 0.7, up + 2.6], [out + 0.7, up + 5], [out - 0.4, up + 5.5]], gold, 0, 0, 24);
  }
  pot(batch, [[14, 273.5], [9, 276], [6, 277], [6, 283], [0, 284]], gold, 0, 0, 24);
  pot(batch, [[1.5, 283], [1.3, 296], [0.5, 297], [0.35, 309], [0, 309]], steel, 0, 0, 8);
}

function q1(batch: Batch): void {
  const glass: Coat = ["#a9dcf0", "curtain"];
  const white: Coat = ["#f7fafc", "plaster"];
  const plan = (k: number) => oval(47 * k, 35 * k, 28);
  block(batch, 0, 0, 46, 36, -DEEP, 9, white);
  // Glass at the ends and floor after floor of balconies along both sides. The top is cut on a slope.
  const cut = 245;
  const wall = (k: number, up: (x: number) => number, from: number, coat: Coat) => {
    const ring = [...plan(k)].reverse();
    skin4(batch, [ring.map(([x, y]) => at([x, y, from])), ring.map(([x, y]) => at([x, y, up(x)]))], coat);
  };
  const slope = (x: number) => cut - 24 + ((x + 23) / 47) * 24;
  wall(1, slope, 8, glass);
  for (let up = 14; up < 214; up += 6.2) {
    for (const side of SIDES) {
      const ring = steps(0.55, Math.PI - 0.55, 6).map((a): [number, number] => [24.4 * Math.cos(a), side * 19 * Math.sin(a)]);
      const row = (dy: number, k: number) => (side > 0 ? [...ring].reverse() : ring).map(([x, y]) => at([x * k, y * k, up + dy]));
      skin4(batch, [row(0, 0.9), row(0, 1), row(1.3, 1), row(1.3, 0.9)], white, false);
    }
  }
  const lid = plan(1).map(([x, y]) => at([x, y, slope(x)]));
  skin4(batch, [lid, lid.map(() => at([0, 0, slope(0)]))], white, true, true);
  // Two ribbons that sweep up the outside and carry on past the top to hold the spire.
  for (const side of SIDES) {
    const ts = steps(0, 1, 10);
    const edge = ts.map((t): Spot => [24.6 - 16 * t ** 3, side * (9 + 8 * Math.sin(t * Math.PI) - 7 * t), 9 + 256 * t]);
    for (let i = 1; i < edge.length; i++) bar(batch, edge[i - 1]!, edge[i]!, 2.2, white, 3.4);
  }
  pot(batch, [[2.6, 232], [2, 268], [1, 290], [0.3, 322.5], [0, 322.5]], white, 8, 0, 10);
}

function wheel(batch: Batch): void {
  const white: Coat = ["#f8fbff", "plain"];
  const [hub, r] = [32.5, 26.4];
  const count = 42;
  const on = (i: number, out: number): [number, number] => [out * Math.cos((i / count) * Math.PI * 2), hub + out * Math.sin((i / count) * Math.PI * 2)];
  for (const side of SIDES) {
    for (let i = 0; i < count; i++) {
      const [[x, z], [a, b]] = [on(i, r), on(i + 1, r)];
      bar(batch, [x, side * 1.5, z], [a, side * 1.5, b], 0.45, white);
      if (i % 2) bar(batch, [0, side * 1.7, hub], [x, side * 1.5, z], 0.22, white);
    }
    for (const lean of SIDES) bar(batch, [lean * 14, side * 6, -DEEP], [0, side * 2.6, hub], 1.1, white);
  }
  bar(batch, [0, -3.4, hub], [0, 3.4, hub], 2.6, white);
  block(batch, 0, 0, 31, 13, -DEEP, 1.6, ["#e6e9ee", "paver"]);
  for (let i = 0; i < count; i++) {
    const [x, z] = on(i, r + 1.2);
    batch.box(1.8, 2.1, 1.9, "#e9f4fb", { at: [x, z - 0.7, 0], skin: "glass" });
    batch.box(1.9, 0.4, 2, PAINT.white, { at: [x, z + 0.5, 0] });
  }
}

function flindersStreet(batch: Batch): void {
  const wall: Coat = ["#efb94e", "plaster"];
  const trim: Coat = ["#fbe9bd", "plain"];
  const red: Coat = ["#a9432f", "brick"];
  const dark: Coat = ["#46525f", "glass"];
  const copper: Coat = ["#5fa58c", "plain"];
  const [from, to, front, back] = [-294, -26, 15.7, 3];
  block(batch, (from + to) / 2, (front + back) / 2, to - from, front - back, -DEEP, 17, wall);
  block(batch, (from + to) / 2, (front + back) / 2, to - from + 1, front - back + 1, 17, 18, trim);
  block(batch, (from + to) / 2, (front + back) / 2 - 1, to - from - 2, front - back - 3, 18, 20, ["#9a5a44", "roof"]);
  // Bay after bay down the street: a shop, two floors of windows and a round one at the top.
  for (const [i, x] of steps(from + 5, to - 5, 32).entries()) {
    if (Math.abs(x + 192) < 9) continue;
    for (const face of [front, back]) {
      const out = face === front ? 1 : -1;
      block(batch, x, face + out * 0.1, 5.4, 0.5, 0.4, 4, dark);
      block(batch, x, face + out * 0.1, 4.6, 0.5, 5.6, 12.6, i % 4 === 1 ? red : dark);
      batch.add(new THREE.CircleGeometry(2.3, 8, 0, Math.PI), dark[0], { at: [x, 12.6, -(face + out * 0.35)], turn: [0, out > 0 ? Math.PI : 0, 0], skin: dark[1] });
      block(batch, x + 4.1, face + out * 0.4, 1.1, 0.9, 0, 17.6, i % 4 === 0 || i % 4 === 1 ? red : trim);
    }
    block(batch, x, front + 2, 8.4, 4, 4.3, 4.8, ["#8d3a2c", "metal"]);
  }
  // The end everybody meets under, across the corner.
  const corner: Array<[number, number]> = [[-28, -15.5], [8, -15.5], [15.5, -8], [15.5, 7], [6, 16], [-28, 16]];
  stack(batch, [[-DEEP, corner], [18.5, corner]], wall);
  stack(batch, [[18.5, corner.map(([x, y]) => [x * 1.03, y * 1.03])], [19.8, corner.map(([x, y]) => [x * 1.03, y * 1.03])]], trim);
  const arch = (x: number, y: number, turn: number, r: number) =>
    batch.within({ at: [x, 0, -y], turn: [0, turn, 0] }, () => {
      for (const [paint, k, out] of [[trim, 1.22, 0], [red, 1.1, 0.25], [dark, 0.95, 0.5]] as const) {
        batch.add(new THREE.CylinderGeometry(r * k, r * k, 1, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(0), paint[0], { at: [out, 8.4, 0], turn: [Math.PI / 2, 0, 0], skin: paint[1] });
        block(batch, out, 0, 1, r * k * 2, 0, 8.4, paint);
      }
      // The clocks that say when the trains go.
      for (let i = -3; i <= 3; i++) batch.add(new THREE.CylinderGeometry(0.62, 0.62, 0.3, 12).rotateZ(Math.PI / 2), PAINT.white, { at: [1.3, 6.4, i * 1.6] });
      block(batch, 1.1, 0, 0.3, r * 1.8, 5.5, 7.3, red);
    });
  arch(11.6, 11.6, Math.PI / 4 + 0.05, 7);
  for (const [x, y] of [[8, -15.5], [15.5, 6], [5, 16], [-28, 16], [-28, -15.5]] as const) {
    block(batch, x, y, 5, 5, -DEEP, 24, wall);
    block(batch, x, y, 5.8, 5.8, 23, 24, trim);
    pot(batch, [[2.9, 24], [2.7, 26], [1.6, 27.8], [0.3, 28.6], [0.2, 31], [0, 31]], copper, x, y, 10);
  }
  // The dome.
  pot(batch, [[10.6, 18], [10.6, 27], [11.6, 27.4], [11.6, 28.4], [10, 28.6]], wall, -2, 0, 16);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    block(batch, -2 + 10.7 * Math.cos(a), 10.7 * Math.sin(a), 0.6, 2.6, 20.6, 25.8, dark, a);
  }
  pot(batch, [[10, 28.4], [9.8, 31], [8.6, 34.6], [6.3, 37.6], [3, 39.6], [2.2, 39.9]], copper, -2, 0, 20);
  pot(batch, [[2.1, 39.6], [2.1, 42.6], [2.6, 42.8], [1.5, 44.2], [0.2, 45], [0.15, 48], [0, 48]], trim, -2, 0, 10);
  // And the clock tower at the other end.
  const [x, y] = [-192, 10.5];
  block(batch, x, y, 11, 12.5, -DEEP, 27, wall);
  for (const [z, w] of [[18.5, 12], [26.6, 12.4], [33.4, 9.6]] as const) block(batch, x, y, w, w + 1, z, z + 0.9, trim);
  block(batch, x, y, 8.6, 9.6, 27, 34, wall);
  for (const side of SIDES) {
    block(batch, x, y + side * 6.2, 4, 0.5, 6, 16, dark);
    batch.add(new THREE.CylinderGeometry(2.6, 2.6, 0.5, 20).rotateX(Math.PI / 2), PAINT.white, { at: [x, 23, -(y + side * 6.3)] });
    batch.add(new THREE.CylinderGeometry(2.6, 2.6, 0.5, 20).rotateZ(Math.PI / 2), PAINT.white, { at: [x + side * 5.6, 23, -y] });
    for (const [dx, dz, w, h] of [[0, 0.7, 0.35, 1.9], [0.6, 0, 1.5, 0.35]] as const) block(batch, x + dx, y + side * 6.6, w, 0.2, 23 + dz - h / 2, 23 + dz + h / 2, ["#2b2f3a", "plain"]);
  }
  pot(batch, [[5, 34.3], [4.6, 36.4], [3, 38.4], [0.9, 39.4], [0.9, 41], [0.2, 41.6], [0.15, 44], [0, 44]], copper, x, y, 12);
}

function artsSpire(batch: Batch): void {
  const white: Coat = ["#f4f8fd", "plain"];
  pot(batch, [[27, -DEEP], [27, 13], [26, 15], [0, 15.2]], ["#d9cdbb", "block"], 0, 0, 32);
  // A skirt that sweeps up into a mast, all out of thin bars.
  const out = (t: number) => 21 * (1 - t) ** 3.2 + 2.2 * (1 - t) + 0.5;
  const count = 8;
  const ts = steps(0, 1, 11);
  const spot = (i: number, t: number): Spot => [out(t) * Math.cos((i / count) * Math.PI * 2), out(t) * Math.sin((i / count) * Math.PI * 2), 15 + 122 * t];
  for (let i = 0; i < count; i++) {
    for (let k = 1; k < ts.length; k++) {
      const [a, b] = [ts[k - 1]!, ts[k]!];
      const thick = 0.75 - 0.35 * a;
      bar(batch, spot(i, a), spot(i, b), thick, white);
      bar(batch, spot(i, a), spot(i + 0.5, b), thick * 0.55, white);
      bar(batch, spot(i + 1, a), spot(i + 0.5, b), thick * 0.55, white);
      bar(batch, spot(i, b), spot(i + 1, b), thick * 0.55, white);
    }
  }
  // The ruffle round the bottom.
  const hem = steps(0, 1, 48).map((t) => at([(27 + 2.4 * Math.sin(t * Math.PI * 24)) * Math.cos(t * Math.PI * 2), (27 + 2.4 * Math.sin(t * Math.PI * 24)) * Math.sin(t * Math.PI * 2), 14.4]));
  const waist = steps(0, 1, 48).map((t) => at([14 * Math.cos(t * Math.PI * 2), 14 * Math.sin(t * Math.PI * 2), 21]));
  skin4(batch, [waist, hem], ["#dfeaf5", "plain"], false, true);
  pot(batch, [[0.8, 135], [0.5, 148], [0.2, 162], [0, 162]], white, 0, 0, 6);
}

function mcg(batch: Batch): void {
  const seats: Coat = ["#8f9bb0", "plain"];
  const pale: Coat = ["#e8ebf0", "plaster"];
  const ring = (long: number, wide: number, up: number) => [...oval(long, wide, 44)].reverse().map(([x, y]) => at([x, y, up]));
  skin4(batch, [ring(300, 282, -DEEP), ring(300, 282, 30)], pale);
  skin4(batch, [ring(301.5, 283.5, 11), ring(301.5, 283.5, 20)], ["#7fa3c4", "curtain"]);
  // Three rows of stands stepping in towards the grass.
  skin4(batch, [ring(300, 282, 30), ring(282, 264, 29), ring(238, 218, 15), ring(236, 216, 11), ring(178, 154, 1.4)], seats);
  skin4(batch, [ring(302, 284, 38), ring(236, 218, 33), ring(236, 218, 34), ring(302, 284, 39.4), ring(302, 284, 38)], pale);
  for (const [x, y] of oval(294, 276, 22)) bar(batch, [x, y, 29], [x, y, 38.4], 0.8, pale);
  const grass = new THREE.ShapeGeometry(new THREE.Shape(oval(178, 154, 44).map(([x, y]) => new THREE.Vector2(x, y))));
  batch.add(grass.rotateX(-Math.PI / 2), PAINT.grass, { at: [0, 1.5, 0], skin: "meadow" });
  // Where each light tower really is, turned to suit.
  for (const [east, north] of [[15, 143], [4.5, -130], [-115, -48], [-107, 88], [137, 66], [129, -70]] as const) {
    const [x, y] = [north, -east];
    bar(batch, [x, y, -DEEP], [x * 0.98, y * 0.98, 74], 2.2, pale);
    const facing = Math.atan2(-y, -x);
    batch.within({ at: [x * 0.98, 78, -y * 0.98], turn: [0, facing, 0] }, () => {
      batch.box(1.4, 13, 17, "#c9d0da", { turn: [0, 0, -0.18] });
      batch.box(0.5, 11.6, 15.6, "#fffbe6", { at: [0.9, -0.1, 0], turn: [0, 0, -0.18] });
    });
  }
}

function lighthouse(batch: Batch): void {
  const white: Coat = [PAINT.white, "plaster"];
  pot(batch, [[4.3, -DEEP], [4.3, 0.8], [3.5, 1], [3.2, 2], [2.4, 10.4], [3.3, 11], [3.3, 11.4], [2.2, 11.4]], white, 0, 0, 20);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    bar(batch, [3.2 * Math.cos(a), 3.2 * Math.sin(a), 11.3], [3.2 * Math.cos(a), 3.2 * Math.sin(a), 12.4], 0.1, white);
  }
  pot(batch, [[3.15, 12.3], [3.3, 12.3], [3.3, 12.45], [3.15, 12.45]], white, 0, 0, 20);
  pot(batch, [[1.7, 11.4], [1.7, 13.6]], [PAINT.glass, "glass"], 0, 0, 12);
  pot(batch, [[2, 13.6], [1.9, 13.9], [1.1, 14.8], [0.3, 15.2], [0.1, 16], [0, 16]], white, 0, 0, 12);
  block(batch, 3.4, 0, 0.6, 1.1, 0.9, 3, ["#3a6ea5", "board"]);
  block(batch, 2.7, 0, 0.5, 0.8, 6.4, 7.6, ["#46525f", "glass"]);
}

export const MODELS: Record<Famed, (batch: Batch, room: Room) => void> = {
  harbourbridge: harbourBridge,
  operahouse: operaHouse,
  sydneytower: sydneyTower,
  storybridge: storyBridge,
  brisbanewheel: wheel,
  q1,
  flindersstreet: flindersStreet,
  artsspire: artsSpire,
  mcg,
  tasmanbridge: tasmanBridge,
  kiamalight: lighthouse,
};

const EDGE = 860; // just inside as far as the camera sees
const SHADOWS = 260; // metres from the road
const HAZE = 0.62; // the most a clear day hides of one

/** Something this big shows through the haze, until the weather comes in. */
function standout(): THREE.MeshLambertMaterial {
  const material = painted();
  const dress = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    dress.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <fog_fragment>",
      `float hidden = min(smoothstep(fogNear, fogFar, vFogDepth), mix(1.0, ${HAZE}, smoothstep(300.0, 690.0, fogFar)));\ngl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, hidden);`,
    );
  };
  material.customProgramCacheKey = () => "landmark";
  return material;
}

/** Call `update` every frame: the far ones are kept where the camera can see them. */
export function landmarks(road: Road, put: NonNullable<TownFile["landmarks"]>): { root: THREE.Group; update(eye: THREE.Vector3): void } {
  const root = new THREE.Group();
  const material = standout();
  const all = put.filter(([what]) => Object.hasOwn(MODELS, what)).map(([what, x, y, up, turn], i) => {
    const batch = new Batch(41 + i);
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const off = (px: number, py: number) => {
      const spot = road.locate(px, py);
      return Math.abs(spot.lateral) - road.at(spot.s).width / 2;
    };
    MODELS[what](batch, (along, across, r) => off(x + along * c - across * s, y + along * s + across * c) > r + 2);
    const mesh = batch.mesh(off(x, y) < SHADOWS, material);
    mesh.name = what;
    mesh.matrixAutoUpdate = false;
    mesh.geometry.computeBoundingSphere();
    const stood = new THREE.Matrix4().makeRotationY(turn).setPosition(x, up, -y);
    mesh.matrix.copy(stood);
    root.add(mesh);
    const { center, radius } = mesh.geometry.boundingSphere!;
    return { mesh, stood, middle: center.clone().applyMatrix4(stood), radius };
  });
  const pull = new THREE.Matrix4();
  return {
    root,
    update(eye) {
      for (const { mesh, stood, middle, radius } of all) {
        // Half the size at half the distance looks just the same, and the camera only sees so far.
        const k = Math.min(1, EDGE / (middle.distanceTo(eye) + radius));
        pull.makeScale(k, k, k).setPosition(eye.x * (1 - k), eye.y * (1 - k), eye.z * (1 - k));
        mesh.matrix.multiplyMatrices(pull, stood);
        mesh.matrixWorldNeedsUpdate = true;
      }
    },
  };
}
