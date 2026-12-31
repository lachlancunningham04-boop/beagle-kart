// Bridges and tunnels: the ones that go over our heads, the ones we go over and through, and the
// ends of the ones we only see. Each is a few shapes run along a line, in whatever the place
// builds them from.

import * as THREE from "three";
import type { Road } from "@beagle/kart";
import type { Build, Face, Span, TownFile } from "@beagle/town";
import { PAINT, type Batch } from "./kit";
import type { Look } from "./looks";
import { Drum } from "./lowpoly";
import { ground as height, rise } from "./relief";
import type { Skin } from "./skins";

type Of<S extends Span["sort"]> = Extract<Span, { sort: S }>;
export type Coat = [paint: string, skin: Skin];
export type Corner = [across: number, out: number, up: number]; // -1 is the right edge and 1 the left, `out` is metres past it, and up is from the top of the bridge

/** What each sort of face is painted, and the trim round it. */
export const FACES: Record<Face, { wall: Coat; trim: string }> = {
  concrete: { wall: ["#d5d9e2", "concrete"], trim: "#f4f6fa" },
  sandstone: { wall: ["#e6cfa4", "block"], trim: "#f6e6c4" },
  bluestone: { wall: ["#7d8496", "block"], trim: "#a3abbd" },
  brick: { wall: ["#c96f52", "brick"], trim: "#e6cfa4" },
  wood: { wall: [PAINT.timberDark, "plank"], trim: PAINT.timber },
};
const STEEL = "#7fa39b";
const GIRDER = "#5b8478";
const DARK = "#2d3040";
const PIECE = 7; // rows to a mesh part, so a long one is spread over the blocks of town it goes through
const WALL = 1.6; // from the road to the wall of a tunnel
const [CROWN, SPRING] = [5.5, 2.7]; // how high it is in the middle, and where the walls start to lean in
const ROOF = 6.1;
const HEAD = 11; // from the road to the end of the wall round a way in

/** A way along the top of a bridge, whoever's it is. */
export interface Run {
  at: (d: number, corner: Corner) => THREE.Vector3;
}

export function ours(road: Road, s: number): Run {
  return {
    at(d, [across, out, up]) {
      const [l, r] = [road.edge(road.wrap(s + d), 1, out), road.edge(road.wrap(s + d), -1, out)];
      const t = (across + 1) / 2;
      return new THREE.Vector3(r.x + (l.x - r.x) * t, rise(s + d, road) + up, -(r.y + (l.y - r.y) * t));
    },
  };
}

function theirs({ line, wide }: Of<"over">): Run & { stops: number[] } {
  const stops = [0];
  for (let i = 1; i < line.length; i++) stops.push(stops[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]));
  const sides = line.map((_, i) => {
    const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / long, (b[0] - a[0]) / long] as const;
  });
  return {
    stops,
    at(d, [across, out, up]) {
      let i = 1;
      while (i < stops.length - 1 && stops[i]! < d) i++;
      const t = (d - stops[i - 1]!) / Math.max(0.01, stops[i]! - stops[i - 1]!);
      const mix = (a: number, b: number) => a + (b - a) * t;
      const [a, b, m, n] = [line[i - 1]!, line[i]!, sides[i - 1]!, sides[i]!];
      const off = across * (wide / 2 + out);
      return new THREE.Vector3(mix(a[0], b[0]) + mix(m[0], n[0]) * off, mix(a[2], b[2]) + up, -(mix(a[1], b[1]) + mix(m[1], n[1]) * off));
    },
  };
}

/** How high the ground is at a spot on a run, from the top of the bridge. */
export const drop = (run: Run, d: number, across: number, out = 0) => {
  const p = run.at(d, [across, out, 0]);
  return height(p.x, -p.z) - p.y;
};

/** Places from one end to the other, no further apart than `step`. */
export const steps = (from: number, to: number, step: number) => {
  const n = Math.max(1, Math.ceil((to - from) / step));
  return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
};

/** The same outline at one place after another, joined up. It goes round anticlockwise, looking along the run. */
export function loft(batch: Batch, rows: THREE.Vector3[][], [paint, skin]: Coat, closed = true): void {
  const face = (list: THREE.Vector3[]) => {
    if (!list.length) return;
    const shape = new THREE.BufferGeometry().setFromPoints(list);
    shape.computeVertexNormals();
    batch.add(shape, paint, { skin });
  };
  for (let from = 0; from < rows.length - 1; from += PIECE) {
    const points: THREE.Vector3[] = [];
    for (let i = from; i < Math.min(rows.length - 1, from + PIECE); i++) {
      const [a, b] = [rows[i]!, rows[i + 1]!];
      for (let k = 0; k < a.length - (closed ? 0 : 1); k++) {
        const n = (k + 1) % a.length;
        points.push(a[k]!, b[k]!, a[n]!, a[n]!, b[k]!, b[n]!);
      }
    }
    face(points);
  }
  if (!closed) return;
  const [first, last] = [rows[0]!, rows[rows.length - 1]!];
  for (let k = 2; k < first.length; k++) face([first[0]!, first[k - 1]!, first[k]!]), face([last[0]!, last[k]!, last[k - 1]!]);
}

/** Something solid from one side to the other. */
function slab(batch: Batch, run: Run, ds: number[], out: number, top: number, bottom: (d: number, across: number) => number, coat: Coat): void {
  loft(batch, ds.map((d) => ([[-1, out, top], [1, out, top], [1, out, bottom(d, 1)], [-1, out, bottom(d, -1)]] as Corner[]).map((c) => run.at(d, c))), coat);
}

/** Something that runs down one side: a wall, a rail or the edge of a girder. */
export function edge(batch: Batch, run: Run, ds: number[], side: 1 | -1, [near, far]: [number, number], [low, high]: [number, number], coat: Coat): void {
  const [right, left] = side > 0 ? [near, far] : [far, near];
  loft(batch, ds.map((d) => ([[side, right, high], [side, left, high], [side, left, low], [side, right, low]] as Corner[]).map((c) => run.at(d, c))), coat);
}

/** A straight piece of anything between two places. */
export function beam(batch: Batch, a: THREE.Vector3, b: THREE.Vector3, thick: number, [paint, skin]: Coat, deep = thick): void {
  const along = b.clone().sub(a);
  const frame = new THREE.Matrix4()
    .makeRotationFromEuler(new THREE.Euler(0, Math.atan2(-along.z, along.x), Math.atan2(along.y, Math.hypot(along.x, along.z)), "YXZ"))
    .setPosition(a.clone().add(b).multiplyScalar(0.5));
  batch.within(frame, () => batch.box(along.length() + thick * 0.6, deep, thick, paint, { skin }));
}

export const SIDES = [1, -1] as const;

/** A pair of rails and posts, for anywhere there's nothing better to stop you falling off. */
function railing(batch: Batch, run: Run, ds: number[], out: number, coat: Coat, high = 1.05): void {
  for (const side of SIDES) {
    for (const up of [high, high * 0.55]) edge(batch, run, ds, side, [out - 0.05, out + 0.07], [up - 0.1, up], coat);
    for (const d of steps(ds[0]!, ds[ds.length - 1]!, 2.4)) beam(batch, run.at(d, [side, out, -0.1]), run.at(d, [side, out, high]), 0.14, coat);
  }
}

function parapet(batch: Batch, run: Run, ds: number[], out: number, face: Face, high = 0.9): void {
  const { wall, trim } = FACES[face];
  for (const side of SIDES) {
    edge(batch, run, ds, side, [out, out + 0.3], [-0.5, high], wall);
    edge(batch, run, ds, side, [out - 0.07, out + 0.37], [high, high + 0.14], [trim, "plain"]);
  }
}

/** The part of a bridge that's up in the air. `legs` are where it's held up in between, and `out` how far past the edge its sides are. */
function open(batch: Batch, run: Run, from: number, to: number, legs: number[], [frame, face]: Build, out: number, slim: boolean, over = false): void {
  const long = to - from;
  const ds = steps(from, to, 3);
  const { wall, trim } = FACES[face];
  if (frame === "arch") {
    const ends = [from, ...legs, to];
    for (let i = 1; i < ends.length; i++) {
      const [a, b] = [ends[i - 1]! + (i > 1 ? 0.6 : 0), ends[i]! - (i < ends.length - 1 ? 0.6 : 0)];
      const room = -Math.max(...[a, (a + b) / 2, b].map((d) => Math.min(drop(run, d, 1, out), drop(run, d, -1, out)))) - 0.5;
      const tall = Math.min((b - a) / 2.4, 3, Math.max(0.6, room - 0.6));
      const under = (d: number) => -0.6 - tall * (1 - Math.sqrt(Math.max(0, 1 - ((2 * (d - a)) / (b - a) - 1) ** 2)));
      const curve = Array.from({ length: 13 }, (_, k) => (a + b) / 2 - (Math.cos((k / 12) * Math.PI) * (b - a)) / 2);
      slab(batch, run, curve, out + 0.3, -0.06, under, wall);
      // The ring of stones round it, a bit proud of the rest.
      for (const side of SIDES) {
        const [right, left] = side > 0 ? [out + 0.2, out + 0.4] : [out + 0.4, out + 0.2];
        loft(batch, curve.map((d) => ([[side, right, Math.min(-0.1, under(d) + 0.5)], [side, left, Math.min(-0.1, under(d) + 0.5)], [side, left, under(d) - 0.02], [side, right, under(d) - 0.02]] as Corner[]).map((c) => run.at(d, c))), [trim, "plain"]);
      }
    }
    return parapet(batch, run, ds, out, face);
  }
  const wood = frame === "timber";
  slab(batch, run, ds, out + 0.2, -0.06, () => (frame === "beam" ? -0.75 : -0.5), wood ? [PAINT.timberDark, "plank"] : frame === "beam" ? wall : [STEEL, "plain"]);
  if (frame === "beam") return slim ? railing(batch, run, ds, out, [PAINT.white, "plain"]) : parapet(batch, run, ds, out, face, 0.8);
  if (frame === "girder") {
    for (const side of SIDES) {
      edge(batch, run, ds, side, [out, out + 0.16], [-0.95, 0.75], [GIRDER, "plain"]);
      for (const up of [-0.95, 0.75]) edge(batch, run, ds, side, [out - 0.14, out + 0.3], [up - 0.06, up + 0.06], [STEEL, "plain"]);
      for (const d of steps(from + 0.1, to - 0.1, 1.8)) beam(batch, run.at(d, [side, out + 0.18, -0.9]), run.at(d, [side, out + 0.18, 0.72]), 0.16, [STEEL, "plain"]);
    }
    return;
  }
  // Trusses. The tall sort go right over the top of you, and need the length to look right.
  const coat: Coat = wood ? [PAINT.timber, "plank"] : [STEEL, "plain"];
  const tall = slim ? 1.7 : !over && long > 21 ? 6 : wood ? 2.8 : 2.5;
  const thick = (slim ? 0.18 : 0.34) * (wood ? 1.15 : 1);
  const n = Math.max(2, Math.round(long / (tall * (tall > 4 ? 0.8 : 1.25)) / 2) * 2);
  const place = (i: number, side: number, up: number) => run.at(from + (long * i) / n, [side, out + 0.1, up]);
  for (const side of SIDES) {
    for (let i = 0; i < n; i++) beam(batch, place(i, side, -0.2), place(i + 1, side, -0.2), thick, coat);
    for (let i = 1; i < n - 1; i++) beam(batch, place(i, side, tall), place(i + 1, side, tall), thick, coat);
    beam(batch, place(0, side, 0), place(1, side, tall), thick, coat);
    beam(batch, place(n, side, 0), place(n - 1, side, tall), thick, coat);
    for (let i = 1; i < n; i++) {
      beam(batch, place(i, side, -0.2), place(i, side, tall), thick * 0.75, coat);
      if (i < n / 2) beam(batch, place(i, side, tall), place(i + 1, side, 0), thick * 0.6, coat);
      if (i > n / 2) beam(batch, place(i, side, tall), place(i - 1, side, 0), thick * 0.6, coat);
    }
  }
  if (tall > 4) {
    for (let i = 1; i < n; i++) {
      beam(batch, place(i, 1, tall), place(i, -1, tall), thick * 0.8, coat);
      if (i < n - 1) beam(batch, place(i, i % 2 ? 1 : -1, tall), place(i + 1, i % 2 ? -1 : 1, tall), thick * 0.5, coat);
    }
  }
  railing(batch, run, ds, out - 0.12, wood ? [PAINT.white, "plank"] : [PAINT.white, "plain"], 0.95);
}

/** What holds it up in between. `d` is where, and `deep` how far down from the top of the bridge the legs start. */
function leg(batch: Batch, run: Run, d: number, [frame, face]: Build, out: number, slim: boolean): void {
  const { wall, trim } = FACES[face];
  const deep = frame === "arch" ? -1 : frame === "beam" ? -0.74 : -0.5;
  const foot = (across: number, o = 0) => Math.min(deep - 0.3, drop(run, d, across, o)) - 0.6;
  if (face === "wood") {
    const spots = slim ? [-0.8, 0.8] : [-0.9, -0.3, 0.3, 0.9];
    for (const a of spots) beam(batch, run.at(d, [a, 0, deep]), run.at(d, [a * 1.18, 0, foot(a)]), slim ? 0.26 : 0.38, wall);
    beam(batch, run.at(d, [-1, 0.2, deep - 0.1]), run.at(d, [1, 0.2, deep - 0.1]), 0.4, wall);
    if (foot(0) < -2.4) beam(batch, run.at(d, [-0.9, 0, deep - 0.4]), run.at(d, [0.95, 0, foot(1) + 0.7]), 0.16, [trim, "plank"]);
    return;
  }
  if (frame === "beam" || slim) {
    if (!slim) slab(batch, run, [d - 0.55, d + 0.55], out - 0.2, deep, () => deep - 0.6, wall);
    for (const a of slim ? [0] : [-0.62, 0.62]) {
      const [top, low] = [run.at(d, [a, 0, deep]), run.at(d, [a, 0, foot(a)])];
      const r = slim ? 0.35 : 0.5;
      batch.add(new Drum(r, r, top.y - low.y, 10), wall[0], { at: [top.x, (top.y + low.y) / 2, top.z], skin: "plaster" });
    }
    return;
  }
  const half = frame === "arch" ? 0.7 : 0.6;
  slab(batch, run, [d - half, d + half], out + (frame === "arch" ? 0.3 : 0), deep, (_, a) => foot(a, out), wall);
  if (frame !== "arch") slab(batch, run, [d - half - 0.12, d + half + 0.12], out + 0.12, deep, () => deep - 0.3, [trim, "plain"]);
}

/** A wall with a way through it. It faces +z, with its feet at 0. */
export function portal(batch: Batch, half: number, spring: number, crown: number, wide: number, high: number, face: Face | { wall: Coat; trim: string }): void {
  const { wall, trim } = typeof face === "string" ? FACES[face] : face;
  const arch = (t: number, more = 0): [number, number] => [Math.cos(t) * (half + more), spring + Math.sin(t) * (crown - spring + more)];
  const shape = new THREE.Shape([[-wide, -1.5], [wide, -1.5], [wide, high * 0.86], [half * 1.35, high], [-half * 1.35, high], [-wide, high * 0.86]].map(([x, y]) => new THREE.Vector2(x, y)));
  shape.holes.push(new THREE.Path([new THREE.Vector2(-half, -1.4), new THREE.Vector2(half, -1.4), ...Array.from({ length: 15 }, (_, i) => new THREE.Vector2(...arch((i / 14) * Math.PI)))]));
  batch.add(new THREE.ExtrudeGeometry(shape, { depth: 0.8, bevelEnabled: false }), wall[0], { at: [0, 0, -0.6], skin: wall[1] });
  const size = Math.min(1, crown / 4);
  const stones = Math.max(7, Math.round((half + crown) * 1.1) | 1);
  for (let i = 0; i < stones; i++) {
    const t = ((i + 0.5) / stones) * Math.PI;
    const [x, y] = arch(t, 0.32 * size);
    const key = i === stones >> 1 ? 1.35 : 1;
    const [[ax, ay], [bx, by]] = [arch(t - Math.PI / stones / 2, 0.32 * size), arch(t + Math.PI / stones / 2, 0.32 * size)];
    batch.soft(Math.hypot(bx - ax, by - ay) * 0.94, 0.64 * size * key, 0.3, trim, { at: [x, y, 0.24], turn: [0, 0, Math.atan2(ay - by, ax - bx)] }, 0.06);
  }
  const v = (x: number, y: number) => new THREE.Vector3(x, y, -0.15);
  for (const way of SIDES) beam(batch, v(way * wide, high * 0.86), v(way * half * 1.35, high), 1.1, [trim, "plain"], 0.3 * size + 0.05);
  beam(batch, v(-half * 1.35, high), v(half * 1.35, high), 1.1, [trim, "plain"], 0.3 * size + 0.05);
  if (crown > 4) for (const way of SIDES) {
    batch.box(1.1, high * 0.9 + 1, 0.8, wall[0], { at: [way * (half + 1.5), high * 0.45 - 0.5, 0.35], skin: wall[1] });
    batch.box(1.35, 0.3, 1, trim, { at: [way * (half + 1.5), high * 0.9, 0.35] });
  }
}

function tunnel(batch: Batch, road: Road, { s, reach, face }: Of<"tunnel">, { paints }: Look): void {
  const run = ours(road, s);
  const ds = steps(-reach, reach, 2);
  // Down the other way round, because this one is seen from inside.
  const tube: Array<[number, number]> = [[1, -0.3], ...Array.from({ length: 11 }, (_, i): [number, number] => [Math.cos((i / 10) * Math.PI), SPRING + Math.sin((i / 10) * Math.PI) * (CROWN - SPRING)]), [-1, -0.3]];
  const skin = FACES[face].wall[1];
  loft(batch, ds.map((d) => tube.map(([a, up]) => run.at(d, [a, WALL, up]))), [face === "brick" ? "#e8c3a8" : "#e4e2dc", skin], false);
  for (const side of SIDES) edge(batch, run, ds, side, [WALL - 0.22, WALL + 0.1], [-0.3, 0.55], [FACES[face].trim, "plain"]);
  for (const d of steps(-reach + 3, reach - 3, 6)) beam(batch, run.at(d - 0.8, [0, 0, CROWN - 0.14]), run.at(d + 0.8, [0, 0, CROWN - 0.14]), 0.4, [PAINT.lemon, "plain"], 0.14);
  // The hill on top, where the ground can't go because the road is there.
  const top = (d: number, side: number) => Math.max(ROOF, drop(run, d, side, HEAD) + 0.05);
  loft(
    batch,
    steps(-reach + 0.4, reach - 0.4, 3).map((d) => ([[-1, HEAD, -1], [-1, HEAD, top(d, -1)], [1, HEAD, top(d, 1)], [1, HEAD, -1]] as Corner[]).map((c) => run.at(d, c))),
    [paints.lawn, "grass"],
    false,
  );
  for (const way of SIDES) {
    const p = road.at(road.wrap(s + way * reach));
    const frame = new THREE.Matrix4().makeRotationY(p.heading + (way * Math.PI) / 2).setPosition(p.x, rise(s + way * reach), -p.y);
    batch.within(frame, () => portal(batch, p.width / 2 + WALL, SPRING, CROWN, p.width / 2 + HEAD + 0.3, ROOF + 1.1, face));
  }
}

const MOUTHS = { rail: [2.4, 5.2, 6.6], road: [2.4, 4.9, 6.2], path: [1.5, 2.6, 3.3], creek: [0.2, 1, 1.45] } as const; // where the walls start to lean in, the top of the arch, and the top of the lot

function mouth(batch: Batch, { x, y, turn, wide, deep, carries, face }: Of<"mouth">, { paints }: Look): void {
  const [spring, crown, high] = MOUTHS[carries];
  const half = wide / 2;
  batch.within(new THREE.Matrix4().makeRotationY(turn + Math.PI / 2).setPosition(x, height(x, y) - (carries === "creek" ? 0.25 : 0.05), -y), () => {
    batch.box(wide + 0.4, crown + 0.2, 0.1, DARK, { at: [0, crown / 2, -0.5] });
    portal(batch, half, spring, crown, half + 1.3, high, face);
    if (deep > 1) batch.box(wide + 2.5, high * 0.86 + 1.4, deep - 0.5, paints.lawn, { at: [0, high * 0.43 - 0.75, -deep / 2 - 0.3], skin: "grass" });
  });
}

function over(big: Batch, small: Batch, span: Of<"over">, { paints }: Look, gauge: number): void {
  const run = theirs(span);
  const { stops } = run;
  const { line, build, carries, wide, piers } = span;
  const slim = carries === "path";
  const { wall } = FACES[build[1] === "wood" ? "wood" : build[1]];
  for (let i = 0; i < line.length - 1; ) {
    const aloft = line[i]![3] === 1;
    let j = i + 1;
    while (j < line.length - 1 && (line[j]![3] === 1) === aloft) j++;
    const ds = stops.slice(i, j + 1);
    if (aloft) {
      const legs = piers.map(([x, y]) => stops[line.reduce((m, p, k) => (Math.hypot(p[0] - x, p[1] - y) < Math.hypot(line[m]![0] - x, line[m]![1] - y) ? k : m), 0)]!).filter((d) => d > ds[0]! && d < ds[ds.length - 1]!);
      open(big, run, ds[0]!, ds[ds.length - 1]!, legs, build, 0, slim, true);
      for (const d of legs) leg(big, run, d, build, 0, slim);
    } else {
      // Walled up solid, down to the ground each side.
      slab(big, run, ds, 0.1, -0.06, (d, a) => (line[i]![3] === 2 ? -0.5 : Math.min(-0.3, drop(run, d, a, 0.1)) - 0.7), wall);
      if (line[i]![3] === 2) {
        i = j;
        continue; // it's only a hill
      }
      if (carries === "road" && build[0] !== "timber") parapet(big, run, ds, 0, build[1], 0.7);
      else if (carries === "rail") parapet(big, run, ds, -0.1, build[1], 0.25);
      else railing(big, run, ds, 0, [build[0] === "timber" ? PAINT.timber : PAINT.white, build[0] === "timber" ? "plank" : "plain"]);
    }
    i = j;
  }
  // And what goes along the top.
  const sheet = (in_: number, up: number, coat: Coat) => loft(big, stops.map((d) => ([[-1, -in_, up], [1, -in_, up]] as Corner[]).map((c) => run.at(d, c))), coat, false);
  const long = stops[stops.length - 1]!;
  if (carries === "rail") {
    sheet(0, 0.02, [paints.ballast, "plain"]);
    for (const side of SIDES) edge(big, run, stops, side, [gauge / 2 - wide / 2 - 0.06, gauge / 2 - wide / 2 + 0.06], [0.1, 0.3], ["#c3ccdb", "plain"]);
    for (const d of steps(0.5, long - 0.5, 1.4)) beam(small, run.at(d, [0.5, -0, 0.08]), run.at(d, [-0.5, 0, 0.08]), 0.32, ["#9a6b4c", "plain"], 0.14);
  } else if (carries === "road") {
    sheet(0, 0.02, [paints.street, "plain"]);
    if (wide > 6) for (let d = 2; d < long - 3; d += 6) beam(small, run.at(d, [0, 0, 0.03]), run.at(d + 2.4, [0, 0, 0.03]), 0.18, [PAINT.white, "plain"], 0.03);
  } else sheet(0, 0.02, build[1] === "wood" ? [PAINT.timber, "plank"] : [paints.slab, "paver"]);
}

function deck(batch: Batch, road: Road, { s, reach, legs, build }: Of<"deck">): void {
  const run = ours(road, s);
  const OUT = 1.35;
  open(batch, run, -reach, reach, legs, build, OUT, false);
  for (const d of legs) leg(batch, run, d, build, OUT, false);
  // The ends it sits on.
  const { wall } = FACES[build[1]];
  for (const way of SIDES) {
    const [a, b] = [way * reach, way * (reach - 1.6)].sort((m, n) => m - n) as [number, number];
    slab(batch, run, [a, b], OUT + 0.3, -0.5, (d, side) => Math.min(-0.9, drop(run, d, side, OUT + 0.3), drop(run, way * (reach - 3), side, OUT + 0.3)) - 0.7, wall);
  }
}

export function spans(big: Batch, small: Batch, list: Span[], road: Road, look: Look, region: TownFile["region"]): void {
  for (const span of list) {
    if (span.sort === "over") over(big, small, span, look, region?.gauge ?? 1.435);
    else if (span.sort === "deck") deck(big, road, span);
    else if (span.sort === "tunnel") tunnel(big, road, span, look);
    else mouth(big, span, look);
  }
}
