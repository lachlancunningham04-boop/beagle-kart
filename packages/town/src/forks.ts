// Where a lap splits in two. The other way is either a street that's really there, or a tunnel
// nobody told the council about. A tunnel's quicker, if nothing in it gets you.

import { Road, recovers, wrapAngle } from "@beagle/kart";
import type { CourseFile, Fork, ForkKind } from "@beagle/protocol";
import { clamp, ease, round, walk } from "./geo";
import type { Loop } from "./lap";
import { network } from "./streets";
import type { Point, Way } from "./types";

const STEP = 2; // metres between points down one
export const CUT = 26; // metres of ramp with no roof on, from where it's clear of the lap to the way in
export const TUBE = 6; // how wide a tunnel is
export const DEEP = 6.4; // from the ground to the floor of one, once it's under
const TURNING = 20; // radius of the bends in one, which is flat out
const STEEP = 0.24;
const [NEAREST, FURTHEST] = [120, 420]; // metres of lap to go round
const LEAST = 38; // metres it has to save
const WORTH = 105; // and any more than this is too good
const TRIES = 100;

export interface Lie {
  down: Exclude<ForkKind, "street">; // what it's like underneath round here
  built(x: number, y: number): boolean;
  water(x: number, y: number): boolean;
  height(x: number, y: number): number;
  ways: Way[]; // everything there is to race on
  wide(x: number, y: number, heading: number): number; // how much road there is there
  follow(line: Point[]): Loop | null; // a street with its corners rounded off
  under(s: number): Way | null; // what the lap's on
}

/** A lap with its other ways round. The same lap always gets the same ones. */
export function forksOf(course: CourseFile, road: Road, lie: Lie): Fork[] {
  const out: Fork[] = [];
  const fits = (fork: Fork) => {
    if (out.some((f) => fork.from < f.to + 45 && fork.to > f.from - 45)) return false;
    const forked = new Road({ ...course, forks: [fork] });
    const way = forked.forks[0]!;
    const [a, b] = way.apart;
    if (a > 52 || way.road.length - b > 52 || b - a < 24 || way.span < a + way.road.length - b + 20) return false;
    if (!course.gates.every((g) => recovers(forked, g)) || !clear(road, way, lie)) return false;
    out.push(fork);
    return true;
  };
  for (const fork of tunnels(course, road, lie)) if (fits(fork)) break;
  for (const fork of streets(course, road, lie)) if (fits(fork) && out.length === 3) break;
  return out.sort((a, b) => a.from - b.from);
}

/** Whether there's really room for it, everywhere it's out in the open. */
function clear(road: Road, { kind, road: own, apart: [a, b] }: Road["forks"][number], { built, water, height, under }: Lie): boolean {
  const deep = kind !== "street";
  const at = (d: number) => { const p = own.at(d); return height(p.x, p.y); };
  const [first, last] = [at(a), at(b)];
  let wet = 0;
  for (let d = 0; d < own.length; d += STEP) {
    const { x, y, heading, width } = own.at(d);
    const open = !deep || d < a + CUT + 2 || d > b - CUT - 2;
    const spot = road.locate(x, y);
    const off = Math.abs(spot.lateral) - road.at(spot.s).width / 2 - road.verge(spot.s);
    if (open) {
      const out = d > a && d < b ? width / 2 + (deep ? 2.2 : 1.4) : 0.5;
      for (const side of [-1, -0.5, 0, 0.5, 1]) {
        const [px, py] = [x - Math.sin(heading) * out * side, y + Math.cos(heading) * out * side];
        if (built(px, py) || water(px, py)) return false;
      }
      if (d > a + 6 && d < b - 6 && off < width / 2 + 2.4) return false;
    } else {
      if (water(x, y)) wet++;
      if (off < 3 && under(spot.s)?.tags.tunnel) return false;
      // It has to be able to get down there, whatever the hill's doing.
      if (height(x, y) - DEEP < Math.max(first - (d - a) * STEEP, last - (b - d) * STEEP)) return false;
    }
  }
  return wet * STEP <= 16;
}

/** Whether the lap could split at `s`. Not by the start, on a bridge, or round a roundabout. */
function splits(course: CourseFile, road: Road, { under }: Lie, s: number): boolean {
  const first = course.gates[0]!;
  const last = course.closed ? road.length - 30 : course.gates.at(-1)! - 60;
  if (s < first + 95 || s > last) return false;
  if ([-10, 0, 10, 20].some((d) => { const tags = under(s + d)?.tags; return tags?.bridge || tags?.tunnel; })) return false;
  return !road.rings.some((r) => Math.abs(road.between(r.from + r.span / 2, s)) < r.span / 2 + 45);
}

const spun = (a: number) => a - Math.PI * 2 * Math.floor(a / (Math.PI * 2));

/** Every way of getting between two places with a bend, a straight and another bend (Dubins). */
function bends([px, py, ph]: Pose, [qx, qy, qh]: Pose, r: number): Array<{ first: number; long: number; second: number }> {
  const out: Array<{ first: number; long: number; second: number }> = [];
  for (const a of [1, -1]) for (const b of [1, -1]) {
    const [cx, cy] = [px - Math.sin(ph) * r * a, py + Math.cos(ph) * r * a];
    const [dx, dy] = [qx - Math.sin(qh) * r * b - cx, qy + Math.cos(qh) * r * b - cy];
    const far = Math.hypot(dx, dy);
    if (a !== b && far < r * 2) continue;
    const way = Math.atan2(dy, dx) + (a === b ? 0 : a * Math.asin((2 * r) / far));
    const long = a === b ? far : Math.sqrt(far * far - 4 * r * r);
    out.push({ first: a * spun(a * (way - ph)), long, second: b * spun(b * (qh - way)) });
  }
  return out;
}

type Pose = [x: number, y: number, heading: number];

/** Tunnels that would save going round a good bit of the lap, the best first. */
function* tunnels(course: CourseFile, road: Road, lie: Lie): Generator<Fork> {
  const stops: Array<{ s: number; at: Pose; straight: number }> = [];
  const pose = (s: number): Pose => { const p = road.at(s); return [p.x, p.y, p.heading]; };
  for (let s = Math.ceil(course.gates[0]!); s < road.length; s += 5) {
    if (!splits(course, road, lie, s)) continue;
    const h = road.at(s).heading;
    stops.push({ s, at: pose(s), straight: Math.max(...[-30, -15, 12].map((d) => Math.abs(wrapAngle(road.at(s + d).heading - h)))) });
  }
  const found: Array<{ good: number; a: (typeof stops)[number]; b: (typeof stops)[number]; first: number; long: number; second: number }> = [];
  for (const a of stops) for (const b of stops) {
    const span = b.s - a.s;
    if (span < NEAREST || span > FURTHEST || Math.hypot(b.at[0] - a.at[0], b.at[1] - a.at[1]) > span - LEAST) continue;
    for (const { first, long, second } of bends(a.at, b.at, TURNING)) {
      if (Math.abs(first) > 1.75 || Math.abs(second) > 1.75 || long < 40) continue;
      const all = long + (Math.abs(first) + Math.abs(second)) * TURNING;
      const saved = span - all;
      if (saved < LEAST || all < CUT * 2 + 60) continue;
      found.push({ good: Math.min(saved, WORTH) - Math.max(0, saved - WORTH) * 1.5 - Math.max(0, all - 190) * 0.3 - a.straight * 40 - b.straight * 15, a, b, first, long, second });
    }
  }
  found.sort((p, q) => q.good - p.good || p.a.s - q.a.s || p.b.s - q.b.s);
  // Most of them come up through somebody's kitchen, so find out where they can't before anything slow.
  const doors = new Map<string, boolean>();
  const open = ([x, y, h]: Pose, s: number, turn: number, way: 1 | -1) => {
    const key = `${s} ${way} ${Math.round(turn * 25)}`;
    let ok = doors.get(key);
    if (ok === undefined) {
      ok = true;
      for (let d = 12; ok && d < 44; d += 3) {
        const arc = Math.min(d, Math.abs(turn) * TURNING);
        const bend = Math.sign(turn) * way;
        const [px, py, ph] = swing([x, y, way > 0 ? h : h + Math.PI], bend, arc, d - arc);
        for (const side of [-1, 0, 1]) if (lie.built(px - Math.sin(ph) * side * 4, py + Math.cos(ph) * side * 4)) ok = false;
        if (lie.water(px, py)) ok = false;
      }
      doors.set(key, ok);
    }
    return ok;
  };
  let tries = 0;
  for (const { a, b, first, long, second } of found) {
    if (!open(a.at, a.s, first, 1) || !open(b.at, b.s, second, -1)) continue;
    if (++tries > TRIES) return;
    const all = long + (Math.abs(first) + Math.abs(second)) * TURNING;
    const count = Math.round(all / STEP);
    const path = Array.from({ length: count + 1 }, (_, i): [number, number, number] => {
      const d = (i * all) / count;
      const one = Math.min(d, Math.abs(first) * TURNING);
      const two = clamp(d - one, 0, long);
      const p = swing(swing(a.at, Math.sign(first), one, two), Math.sign(second), d - one - two, 0);
      return [round(p[0], 2), round(p[1], 2), TUBE];
    });
    yield { kind: lie.down, from: a.s, to: b.s, path };
  }
}

/** Round a bend for so many metres, then straight on for some more. */
function swing([x, y, h]: Pose, bend: number, arc: number, on: number): Pose {
  const k = bend / TURNING;
  if (arc > 0 && k) [x, y, h] = [x + (Math.sin(h + k * arc) - Math.sin(h)) / k, y - (Math.cos(h + k * arc) - Math.cos(h)) / k, h + k * arc];
  return [x + Math.cos(h) * on, y + Math.sin(h) * on, h];
}

/** Real streets that leave the lap in one place and get back to it in another. */
function* streets(course: CourseFile, road: Road, lie: Lie): Generator<Fork> {
  const edges = network(lie.ways, 760);
  const on = new Map<number, number>(); // junctions on the lap, and where
  const onLap = (x: number, y: number, room: number) => {
    const { s, lateral } = road.locate(x, y);
    return Math.abs(lateral) < road.at(s).width / 2 + room ? s : null;
  };
  const from = new Map<number, Array<{ to: number; line: Point[]; length: number }>>();
  for (const { from: a, to: b, line, length } of edges) {
    if (a === b || length > FURTHEST) continue;
    for (const [n, p] of [[a, line[0]!], [b, line.at(-1)!]] as const) {
      const s = on.has(n) ? null : onLap(...p, 5);
      if (s !== null) on.set(n, s);
    }
    const spots = [...walk(line, 6)];
    if (spots.filter(([x, y]) => onLap(x, y, 2) !== null).length > Math.min(spots.length * 0.4, 5)) continue;
    from.set(a, [...(from.get(a) ?? []), { to: b, line, length }]);
    from.set(b, [...(from.get(b) ?? []), { to: a, line: [...line].reverse(), length }]);
  }
  const found: Array<{ good: number; a: number; b: number; line: Point[] }> = [];
  for (const [start, a] of on) {
    if (!splits(course, road, lie, a)) continue;
    // The shortest way from here to everywhere else the lap goes, without going along it.
    const best = new Map<number, { line: Point[]; length: number }>([[start, { line: [], length: 0 }]]);
    const queue = [start];
    while (queue.length) {
      const n = queue.splice(queue.reduce((k, m, i) => (best.get(m)!.length < best.get(queue[k]!)!.length ? i : k), 0), 1)[0]!;
      const so = best.get(n)!;
      if (n !== start && on.has(n)) continue;
      for (const { to, line, length } of from.get(n) ?? []) {
        const long = so.length + length;
        if (long > FURTHEST || (best.get(to)?.length ?? Infinity) <= long) continue;
        best.set(to, { line: [...so.line, ...(so.line.length ? line.slice(1) : line)], length: long });
        queue.push(to);
      }
    }
    for (const [n, { line, length }] of best) {
      const b = on.get(n);
      if (b === undefined || n === start || b - a < 70 || b - a > FURTHEST * 1.4 || !splits(course, road, lie, b)) continue;
      const share = length / (b - a);
      if (share < 0.5 || share > 1.04) continue;
      found.push({ good: Math.min(b - a, 300) / 3 - Math.abs(share - 0.86) * 120, a, b, line });
    }
  }
  found.sort((p, q) => q.good - p.good || p.a - q.a || p.b - q.b);
  for (const { a, b, line } of found.slice(0, 30)) {
    const lead = (s: number): Point => { const p = road.at(s); return [round(p.x, 2), round(p.y, 2)]; };
    const loop = lie.follow([lead(a - 40), lead(a - 20), ...line, lead(b + 20), lead(b + 40)]);
    if (!loop) continue;
    const fork = joined(road, loop, a, b, lie);
    if (fork) yield fork;
  }
}

/** Slides both ends of a street over on to the lap, so there's no step on to it or off it. */
function joined(road: Road, loop: Loop, a: number, b: number, lie: Lie): Fork | null {
  const spot = (d: number, near: number) => {
    const [x, y] = loop.pose(d);
    const { s, lateral } = road.locate(x, y, near);
    return { s, lateral, turn: wrapAngle(loop.pose(d)[2] - road.at(s).heading) };
  };
  // Along with the lap for as long as it's going the same way, and then off.
  const close = (o: { lateral: number; turn: number }) => Math.abs(o.lateral) < 1.6 && Math.abs(o.turn) < 0.12;
  let [first, last] = [10, loop.length - 10];
  if (!close(spot(first, a - 30)) || !close(spot(last, b + 30))) return null;
  while (first < 60 && close(spot(first + 1, a - 40 + first))) first++;
  while (loop.length - last < 60 && close(spot(last - 1, b + 40 - (loop.length - last)))) last--;
  [first, last] = [Math.max(4, first - 6), Math.min(loop.length - 4, last + 6)];
  const [from, to] = [spot(first, a - 40 + first).s, spot(last, b + 40 - (loop.length - last)).s];
  const long = last - first;
  if (long < 60) return null;
  const count = Math.round(long / STEP);
  const shift = (d: number, s: number) => { const [x, y] = loop.pose(d); const p = road.at(s); return [p.x - x, p.y - y] as const; };
  const [head, tail] = [shift(first, from), shift(last, to)];
  const sizes = Array.from({ length: count + 1 }, (_, i) => { const [x, y, h] = loop.pose(first + (i * long) / count); return lie.wide(x, y, h); });
  const path = sizes.map((_, i): [number, number, number] => {
    const d = (i * long) / count;
    const [x, y] = loop.pose(first + d);
    const [p, q] = [1 - ease(0, 22, d), 1 - ease(0, 22, long - d)];
    const near = sizes.slice(Math.max(0, i - 4), i + 5);
    return [round(x + head[0] * p + tail[0] * q, 2), round(y + head[1] * p + tail[1] * q, 2), round(near.reduce((t, v) => t + v, 0) / near.length, 2)];
  });
  return { kind: "street", from: round(from, 2), to: round(to, 2), path };
}
