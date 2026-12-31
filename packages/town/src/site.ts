import type { Road } from "@beagle/kart";
import { Arm } from "./arms";
import { Dice, away, clamp, ease, holds, inside, makeGrid, readGrid, round } from "./geo";
import type { Lap } from "./lap";
import { Mask } from "./mask";
import { regionOf, type Kit } from "./regions";
import { dug, reaches, type Reach } from "./spans";
import { creeksOf, type Creek } from "./water";
import { EDGE, type Survey } from "./survey";
import type { Box, Grid, Point } from "./types";

export const VERGE = 1.2; // from the road's edge to the fence
const SEA = -0.75; // where the game draws the water
const STEEPEST = 0.14;
const CELL = 5;
const FAR_CELL = 40;
const DEEP = 1; // how far down a creek is cut
const BANK = 7; // and how far back from the water its banks go
const PATCH = 24; // metres across: squares that share a list of which bits of road are close
const ROOM = 140; // metres built in detail either side of the lap

/** The block of land one lap is built on, and what is already standing where. */
export class Site {
  readonly road: Road;
  readonly box: Box;
  readonly heights: number[]; // of the road, all the way along
  readonly near: Grid;
  readonly far: Grid;
  readonly solid: Mask; // buildings
  readonly taken: Mask; // anything a tree can't stand on
  readonly beach: Mask;
  readonly creeks: Creek[];
  readonly lines: Mask; // railways and creeks, which nobody builds across
  readonly dice: Dice;
  readonly start: number;
  readonly kit: Kit; // how things are done round here
  readonly reaches: Reach[]; // where the lap is on a bridge or in a tunnel
  readonly arms: Arm[]; // the other ways round
  readonly base: number; // what counts as height 0, in metres above the sea
  private readonly pieces: Array<[x: number, y: number, dx: number, dy: number, long: number, s: number]> = [];
  private readonly bank: Float32Array; // metres to the nearest creek, for every square of `lines`
  private readonly close = new Map<number, Site["pieces"]>();

  constructor(readonly survey: Survey, readonly lap: Lap) {
    this.road = lap.road;
    this.kit = regionOf(survey.facts.where).kit;
    this.start = lap.course.gates[0]!;
    const { centreline } = lap.course;
    let along = 0;
    for (const [i, [ax, ay]] of centreline.entries()) {
      if (!lap.course.closed && i === centreline.length - 1) break;
      const [bx, by] = centreline[(i + 1) % centreline.length]!;
      const long = Math.hypot(bx - ax, by - ay);
      this.pieces.push([ax, ay, bx - ax, by - ay, long, along]);
      along += long;
    }
    this.arms = this.road.forks.map((way) => new Arm(way));
    const all = [lap.course.centreline, ...(lap.course.forks ?? []).map((f) => f.path)].flat();
    const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])];
    const snap = (v: number, way: 1 | -1) => clamp(way * Math.ceil((way * v + ROOM) / FAR_CELL) * FAR_CELL, -EDGE, EDGE);
    this.box = [snap(Math.min(...xs), -1), snap(Math.min(...ys), -1), snap(Math.max(...xs), 1), snap(Math.max(...ys), 1)];
    this.solid = new Mask(this.box, 1);
    this.taken = new Mask(this.box, 1);
    this.beach = new Mask(this.box, 2);
    for (const a of survey.facts.areas) if (/^land:(beach|sand)$/.test(a.kind)) this.beach.fill(a.rings);
    for (const w of survey.facts.ways) if (w.tags.natural === "beach") this.beach.fill([w.line]);
    this.lines = new Mask(this.box, 2);
    this.creeks = creeksOf(survey, this.box);
    for (const c of this.creeks) this.lines.line(c.line, c.width);
    this.bank = this.creeks.length ? this.lines.distances() : new Float32Array(0);
    this.dice = new Dice([...lap.course.fingerprint].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) | 0, 7));
    const count = Math.round(this.road.length / CELL);
    const raw = Array.from({ length: count }, (_, i) => {
      const { x, y } = this.road.at(i * this.each(count));
      return survey.land(x, y);
    });
    // By the sea, 0 is the sea. Anywhere else it is the middle of the lap.
    this.base = survey.sea ? 0 : [...raw].sort((a, b) => a - b)[raw.length >> 1]!;
    this.heights = profile(raw.map((v) => v - this.base), this.each(count), lap.course.closed, survey.sea ? 0.9 : -Infinity);
    this.reaches = reaches(survey, lap, this.road, (x, y) => this.lines.at(x, y), this.heights, this.base);
    this.level();
    for (const arm of this.arms) if (!arm.deep) arm.street(this.road, this.up, (x, y) => Math.max(survey.land(x, y) - this.base, survey.sea ? 0.9 : -Infinity));
    this.near = makeGrid(this.box, CELL, this.lie);
    this.far = makeGrid([-EDGE, -EDGE, EDGE, EDGE], FAR_CELL, this.lie);
  }

  /** Metres from one height to the next. A sprint has one at each end. */
  private each = (count: number): number => this.road.length / (this.road.course.closed ? count : count - 1);

  /** Both ways round a roundabout have to come out at the same height, so the whole thing is flat. */
  private level(): void {
    const { heights, road } = this;
    const each = this.each(heights.length);
    for (const { from, span } of road.rings) {
      const flat = this.up(from + span / 2);
      heights.forEach((v, i) => {
        const off = Math.abs(road.between(from + span / 2, i * each)) - span / 2;
        heights[i] = flat + (v - flat) * ease(3, 34, off);
      });
    }
    heights.forEach((v, i) => (heights[i] = round(v, 2)));
  }

  /** Height of the road. */
  up = (s: number): number => {
    const { heights, road } = this;
    const [i, j, t] = road.among(s, heights.length);
    return heights[i]! + (heights[j]! - heights[i]!) * t;
  };

  /** Height of the ground as it will be drawn. */
  ground = (x: number, y: number): number => readGrid(this.near, x, y) ?? readGrid(this.far, x, y) ?? 0;

  /**
   * Digs into the hill on one side of every building and fills in the other, so it has something
   * flat to stand on. `keep` is anywhere that has to stay as it is.
   */
  terrace(shapes: Point[][], keep: (x: number, y: number) => boolean): void {
    const { x: left, y: bottom, cell, across, up } = this.near;
    const wants = new Map<number, [sum: number, count: number, most: number]>();
    for (const shape of shapes) {
      const [xs, ys] = [shape.map((p) => p[0]), shape.map((p) => p[1])];
      const [i0, i1] = [Math.floor((Math.min(...xs) - left) / cell), Math.ceil((Math.max(...xs) - left) / cell)];
      const [j0, j1] = [Math.floor((Math.min(...ys) - bottom) / cell), Math.ceil((Math.max(...ys) - bottom) / cell)];
      const ring = [...shape, shape[0]!];
      const under: number[] = [];
      for (let j = Math.max(0, j0); j <= Math.min(up.length / across - 1, j1); j++) {
        for (let i = Math.max(0, i0); i <= Math.min(across - 1, i1); i++) {
          const [x, y] = [left + i * cell, bottom + j * cell];
          if (inside(x, y, shape) || away(x, y, ring) < cell * 0.8) under.push(j * across + i);
        }
      }
      if (!under.length) continue;
      const level = under.map((k) => up[k]!).sort((a, b) => a - b)[under.length >> 1]!;
      // Nobody moves half a hill for a shopping centre. That steps down it instead.
      const most = under.length > 60 ? 200 : 350;
      for (const k of under) {
        const had = wants.get(k) ?? [0, 0, 0];
        wants.set(k, [had[0] + level, had[1] + 1, Math.max(had[2], most)]);
      }
    }
    for (const [k, [sum, count, most]] of wants) {
      const [x, y] = [left + (k % across) * cell, bottom + Math.floor(k / across) * cell];
      if (keep(x, y)) continue;
      const by = clamp(sum / count - up[k]!, -most, most) * ease(5, 10, this.gap(x, y).gap - VERGE);
      up[k] = Math.round(up[k]! + by);
    }
  }

  /** Metres from the edge of the road, of its rough or of another way round, less than 0 on it, and where along the lap that is. */
  gap(x: number, y: number): { gap: number; s: number; side: 1 | -1 } {
    let near = this.lapGap(x, y);
    for (const arm of this.arms) {
      const found = arm.gap(x, y, near.gap);
      if (found) near = { gap: found.gap, s: arm.way.outer(found.along), side: found.side };
    }
    return near;
  }

  private lapGap(x: number, y: number): { gap: number; s: number; side: 1 | -1 } {
    let [least, s, side]: [number, number, 1 | -1] = [Infinity, 0, 1];
    for (const [ax, ay, dx, dy, long, along] of this.closeTo(x, y)) {
      const t = clamp(((x - ax) * dx + (y - ay) * dy) / (long * long), 0, 1);
      const ex = x - ax - dx * t;
      const ey = y - ay - dy * t;
      const far = ex * ex + ey * ey;
      if (far >= least) continue;
      least = far;
      s = along + long * t;
      side = dx * ey - dy * ex >= 0 ? 1 : -1;
    }
    s = this.road.wrap(s);
    let gap = Math.sqrt(least) - this.road.at(s).width / 2;
    // A track with no fence keeps everything that bit further off, so there's room to run wide.
    if (gap > VERGE) gap = Math.max(VERGE, gap - this.road.verge(s) + VERGE);
    for (const ring of this.road.rings) {
      const out = Math.hypot(x - ring.x, y - ring.y) - ring.outer;
      if (out >= gap) continue;
      const far = this.road.roundTo(ring, x, y); // island and all
      return { gap: out, s: far ?? s, side: far === null ? side : ring.turn };
    }
    return { gap, s, side };
  }

  /** The only bits of road that could be the nearest one to here. This gets asked a lot. */
  private closeTo(x: number, y: number): Site["pieces"] {
    const [i, j] = [Math.floor(x / PATCH), Math.floor(y / PATCH)];
    const key = i * 100003 + j;
    let list = this.close.get(key);
    if (!list) {
      const [mx, my] = [(i + 0.5) * PATCH, (j + 0.5) * PATCH];
      const far = new Float64Array(this.pieces.length);
      let least = Infinity;
      for (const [k, [ax, ay, dx, dy, long]] of this.pieces.entries()) {
        const t = clamp(((mx - ax) * dx + (my - ay) * dy) / (long * long), 0, 1);
        far[k] = Math.sqrt((mx - ax - dx * t) ** 2 + (my - ay - dy * t) ** 2);
        least = Math.min(least, far[k]!);
      }
      list = this.pieces.filter((_, k) => far[k]! <= least + PATCH * 1.42);
      this.close.set(key, list);
    }
    return list;
  }

  beside(s: number, side: 1 | -1, gap: number): { x: number; y: number; heading: number } {
    return this.road.edge(s, side, gap);
  }

  /** Whether the lap is on a bridge or in a tunnel here, or close to one. */
  spanned(s: number, room = 0): boolean {
    return this.reaches.some((r) => Math.abs(this.road.between(r.s, s)) < r.half + room);
  }

  /** Room for something `r` metres across its middle, off the road and off everything else. */
  free(x: number, y: number, r: number): boolean {
    return holds(this.box, x, y, -r) && !this.taken.near(x, y, r);
  }

  private bankAt(x: number, y: number): number {
    const { across, down, cell, box } = this.lines;
    const [i, j] = [Math.floor((x - box[0]) / cell), Math.floor((y - box[1]) / cell)];
    return i < 0 || j < 0 || i >= across || j >= down ? Infinity : (this.bank[j * across + i] ?? Infinity);
  }

  /** The land with a bed cut for the road and a beach run down into the water. */
  private lie = (x: number, y: number): number => {
    const { survey, base, beach } = this;
    const { gap, s } = this.lapGap(x, y);
    let out = gap - VERGE;
    let bed = this.up(s) - 0.16;
    // Two roads side by side share the ground between them, and the closer one has more say.
    let say = 1 / (Math.max(0, out) + 0.4) ** 2;
    for (const arm of this.arms) {
      const found = arm.deep ? null : arm.gap(x, y, 40);
      if (!found) continue;
      const more = 1 / (Math.max(0, found.gap - VERGE) + 0.4) ** 2;
      bed = (bed * say + (arm.up(found.along) - 0.16) * more) / (say + more);
      say += more;
      out = Math.min(out, found.gap - VERGE);
    }
    let up = survey.land(x, y) - base;
    if (survey.sea) up = Math.max(up, 0.15);
    up = bed + (up - bed) * ease(7, 25, out);
    const bank = this.bankAt(x, y);
    if (bank < BANK) up = Math.max(up - DEEP * (1 - ease(0, BANK, bank)), survey.sea ? -0.5 : -Infinity);
    if (survey.sea) {
      const sea = survey.seaward(x, y);
      const under = Math.max(SEA - 4, SEA - (sea + 1.5) * 0.16);
      if (sea > -20) up = under + (up - under) * ease(0.5, beach.near(x, y, 14) ? 16 : 7, -sea);
    }
    const keep = ease(5, 9, out);
    const flat = bed * (1 - keep) + up * keep;
    if (out > 60) return flat;
    return this.reaches.reduce((now, r) => dug(r, r.half - Math.abs(this.road.between(r.s, s)), out, this.up(s), up, now, x, y), flat);
  };
}

/** Smoothed so a kart never leaves the ground, and shaved to a slope one can climb. */
function profile(raw: number[], each: number, closed: boolean, low: number): number[] {
  const n = raw.length;
  const soften = (v: number[], spread: number) => {
    const reach = Math.ceil(spread * 3);
    return v.map((_, i) => {
      let [sum, total] = [0, 0];
      for (let d = -reach; d <= reach; d++) {
        const w = Math.exp((-d * d) / (2 * spread * spread));
        sum += w * v[closed ? (i + d + n * 9) % n : clamp(i + d, 0, n - 1)]!;
        total += w;
      }
      return sum / total;
    });
  };
  const up = soften(raw.map((v) => Math.max(v, low)), 3);
  const most = STEEPEST * each;
  for (let go = 0, moved = true; moved && go < 4000; go++) {
    moved = false;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const j = (i + 1) % n;
      const over = Math.abs(up[j]! - up[i]!) - most;
      if (over <= 1e-4) continue;
      const push = (Math.sign(up[j]! - up[i]!) * over) / 2;
      up[i]! += push;
      up[j]! -= push;
      moved = true;
    }
  }
  return soften(up, 2.2);
}

/** The parts of a line inside a box, a little over the edge at each end. */
export function within(line: readonly Point[], box: Box, room = 12): Point[][] {
  const out: Point[][] = [];
  let run: Point[] = [];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    const clear =
      Math.max(a[0], b[0]) < box[0] - room || Math.min(a[0], b[0]) > box[2] + room || Math.max(a[1], b[1]) < box[1] - room || Math.min(a[1], b[1]) > box[3] + room;
    if (clear) {
      if (run.length) out.push(run);
      run = [];
    } else run.length ? run.push(b) : run.push(a, b);
  }
  if (run.length) out.push(run);
  return out;
}

/** A shape cut off at the edge of a box (Sutherland and Hodgman). */
export function clip(ring: readonly Point[], [w, s, e, n]: Box): Point[] {
  let shape = [...ring];
  const cut = (axis: 0 | 1, at: number, way: 1 | -1) => {
    const keep = (p: Point) => way * (p[axis] - at) >= 0;
    shape = shape.flatMap((p, i) => {
      const q = shape[(i + shape.length - 1) % shape.length]!;
      if (keep(p) === keep(q)) return keep(p) ? [p] : [];
      const t = (at - q[axis]) / (p[axis] - q[axis]);
      const edge: Point = [q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t];
      return keep(p) ? [edge, p] : [edge];
    });
  };
  cut(0, w, 1);
  cut(0, e, -1);
  cut(1, s, 1);
  cut(1, n, -1);
  return shape;
}
