import type { CourseFile, Fork, ForkKind } from "@beagle/protocol";
import { atan2, cos, length, sin, wrapAngle } from "./math";

export interface RoadPose {
  x: number;
  y: number;
  heading: number;
  width: number;
}

export interface RoadSpot {
  s: number;
  lateral: number; // positive to the driver's left
}

const NEARBY = 14; // metres each way that a search near a kart looks
const VERGE = 1.2; // from the edge of the road to the fence
const FADE = 12; // metres it takes the fence to get out of the way, where a stretch without one starts
const RUN_UP = 20; // metres of road either side of a roundabout that belong to its long way round
const TURN = Math.PI * 2;

/** A scent line and where it runs along the road. */
export interface Scent {
  start: number;
  end: number;
  width: number;
  path: ReadonlyArray<readonly [number, number]>;
  spots: RoadSpot[]; // one for each point of the path
  needs: number; // metres to follow for all of it
  detour: Ring | null; // the roundabout it goes the long way round
}

/** A roundabout. The centreline goes one way round it and `detour` goes the other. */
export interface Ring {
  x: number;
  y: number;
  island: number;
  outer: number;
  from: number; // s where the road comes in
  span: number; // and metres along it to where it goes out
  turn: 1 | -1; // the way the centreline goes round: 1 is anticlockwise
  start: number; // angle it comes in at
  sweep: number; // and how far round it gets
  detour: Road;
}

/** The other way at a fork, as a road of its own. */
export interface Way {
  kind: ForkKind;
  from: number; // s where it leaves the lap
  span: number; // metres of lap it goes round
  road: Road;
  apart: [number, number]; // metres along it where it's clear of the lap, and where it isn't any more
  /** Metres along it for somewhere on the lap, and back. */
  inner: (s: number) => number;
  outer: (along: number) => number;
  /** Whether it and the lap are still side by side there. */
  mouth: (along: number) => boolean;
  /** Whether that part of the lap is next to one of its ends. */
  near: (s: number) => boolean;
}

/** One side of the road going past a roundabout: where its edge leaves the street for the ring. */
interface Rim {
  from: number; // metres from the ring's own `from`
  to: number;
  angle: number;
  arc: number; // radians, above 0 anticlockwise
  corner?: RoadPose; // where the two streets meet, if that's before they get to the ring
}

/** Something a kart has run into: where it should be, and which way the wall runs. */
export interface Wall {
  x: number;
  y: number;
  heading: number;
  side: number; // 1 with the wall on the left, -1 on the right
}

/** Distance-along-the-road maths for a course file. Build once per course. */
export class Road {
  readonly length: number;
  /** Metres from the start line to the finish, all laps included. */
  readonly raceLength: number;
  readonly scents: Scent[];
  readonly rings: Ring[];
  readonly forks: Way[];
  private leaves: [lap: Road, way: Way] | null = null; // what it comes off, on the road down a fork
  private readonly rims = new Map<string, Rim>();
  private readonly line: CourseFile["centreline"];
  private readonly s: number[] = [0];
  private readonly headings: number[] = [];

  constructor(readonly course: CourseFile) {
    const { centreline, closed, gates } = course;
    // A loop comes back to its first point, so the road is every piece in between.
    const line = (this.line = closed ? [...centreline, centreline[0]!] : centreline);
    const end = line.length - 1;
    for (let i = 1; i <= end; i++) {
      const [ax, ay] = line[i - 1]!;
      const [bx, by] = line[i]!;
      this.s.push(this.s[i - 1]! + length(bx - ax, by - ay));
    }
    this.length = this.s[end]!;
    // Heading at a point averages the pieces either side, so it turns smoothly.
    for (let i = 0; i <= end; i++) {
      const [ax, ay] = line[i > 0 ? i - 1 : closed ? end - 1 : 0]!;
      const [bx, by] = line[i < end ? i + 1 : closed ? 1 : end]!;
      this.headings.push(atan2(by - ay, bx - ax));
    }
    this.raceLength = closed ? this.length * course.laps : gates[gates.length - 1]! - gates[0]!;
    this.rings = [];
    for (const round of course.rounds ?? []) this.rings.push(this.ring(round));
    this.forks = (course.forks ?? []).map((fork) => this.way(fork));
    this.scents = course.scentLines.map(({ width, path }) => {
      const spots = path.map(([x, y]) => this.locate(x, y));
      const [mx, my] = path[path.length >> 1]!;
      const detour = this.rings.find((r) => length(mx - r.x, my - r.y) < r.outer && this.share(r, mx, my) >= 0) ?? null;
      const [start, end] = [spots[0]!.s, spots[spots.length - 1]!.s];
      const long = path.reduce((t, [x, y], i) => (i ? t + length(x - path[i - 1]![0], y - path[i - 1]![1]) : 0), 0);
      return { width, path, spots, start, end, needs: detour ? long : end - start, detour };
    });
  }

  /** The same place on the road, with laps taken off. */
  wrap(s: number): number {
    if (!this.course.closed) return s;
    const over = s % this.length;
    return over < 0 ? over + this.length : over;
  }

  /** Where `s` falls in a list of `count` things spread evenly along the road: the two either side of it, and how far from one to the other. */
  among(s: number, count: number): [i: number, j: number, t: number] {
    if (this.course.closed) {
      const t = (this.wrap(s) / this.length) * count;
      const i = Math.floor(t) % count;
      return [i, (i + 1) % count, t - Math.floor(t)];
    }
    const t = Math.min(1, Math.max(0, s / this.length)) * (count - 1); // a sprint has one at each end
    const i = Math.min(count - 2, Math.floor(t));
    return [i, i + 1, t - i];
  }

  /** Metres along the road from `a` to `b`, the short way round. Below 0 if `b` is behind. */
  between(a: number, b: number): number {
    if (!this.course.closed) return b - a;
    const ahead = this.wrap(b - a);
    return ahead > this.length / 2 ? ahead - this.length : ahead;
  }

  /** Position on the centreline. Past either end of a sprint the road carries on straight. */
  at(distance: number): RoadPose {
    const s = this.wrap(distance);
    const i = this.piece(s);
    const [ax, ay, aw] = this.line[i]!;
    const [bx, by, bw] = this.line[i + 1]!;
    const t = (s - this.s[i]!) / (this.s[i + 1]! - this.s[i]!);
    const inside = Math.min(1, Math.max(0, t));
    const turn = wrapAngle(this.headings[i + 1]! - this.headings[i]!);
    return {
      x: ax + (bx - ax) * t,
      y: ay + (by - ay) * t,
      heading: this.headings[i]! + turn * inside,
      width: aw + (bw - aw) * inside,
    };
  }

  /** The point `lateral` metres to the left of the centreline at `s`. */
  beside(s: number, lateral: number): RoadPose {
    const p = this.at(s);
    return { ...p, x: p.x - sin(p.heading) * lateral, y: p.y + cos(p.heading) * lateral };
  }

  /** Nearest spot on the road. `near` limits the search to pieces around that distance. */
  locate(x: number, y: number, near?: number): RoadSpot {
    const spot = this.nearest(x, y, near);
    const ring = this.ringAt(x, y, near, VERGE);
    if (!ring) return spot;
    const far = length(x - ring.x, y - ring.y);
    if (far > ring.outer && this.inArm(ring, spot, VERGE)) return spot;
    const share = this.share(ring, x, y);
    if (share < 0) return spot;
    // The long way round gets you just as far along the road, only slower.
    return { s: this.wrap(ring.from + ring.span * share), lateral: (far - (ring.island + ring.outer) / 2) * ring.turn };
  }

  /** Metres from the edge of the road to as far as a kart can go. There's a fence there, or on a dirt track the end of the rough. */
  verge(s: number): number {
    let most = VERGE;
    for (const [from, to, rough] of this.course.soft ?? []) {
      const half = (to - from) / 2;
      const inside = half - Math.abs(this.between(from + half, s));
      if (inside > 0) most = Math.max(most, VERGE + (rough - VERGE) * Math.min(1, inside / FADE));
    }
    return most;
  }

  /** Whether there's no fence here. */
  isSoft(s: number): boolean {
    return this.verge(s) > VERGE + 0.01;
  }

  /** Metres off the edge of the road, below 0 on it. A roundabout's island is off it too. */
  gap(x: number, y: number, near?: number): number {
    const gap = this.off(x, y, near);
    if (gap <= 0 || near === undefined) return gap;
    return Math.min(gap, ...this.beyond(near).map(([road, s]) => road.off(x, y, s)));
  }

  /** The same, of this road alone. */
  private off(x: number, y: number, near?: number): number {
    const spot = this.nearest(x, y, near);
    const arm = Math.abs(spot.lateral) - this.at(spot.s).width / 2;
    const ring = this.ringAt(x, y, near, Infinity);
    if (!ring) return arm;
    const far = length(x - ring.x, y - ring.y);
    const round = Math.max(far - ring.outer, ring.island - far);
    return far > ring.island && this.inArm(ring, spot, Infinity) ? Math.min(arm, round) : round;
  }

  /** The way the race goes here, which on the far side of a roundabout is not the way the centreline goes. */
  facing(x: number, y: number, near?: number): number {
    const ring = this.detourAt(x, y, near);
    return (ring ? ring.detour : this).at((ring ? ring.detour : this).locate(x, y, ring ? undefined : near).s).heading;
  }

  /** The roundabout this is the long way round, if it is one. */
  detourAt(x: number, y: number, near?: number): Ring | null {
    const ring = this.ringAt(x, y, near, VERGE);
    if (!ring || this.share(ring, x, y) < 0) return null;
    return length(x - ring.x, y - ring.y) > ring.outer && this.inArm(ring, this.nearest(x, y, near), VERGE) ? null : ring;
  }

  /** What's in the way of something `body` metres wide each side. Null if nothing is, or it's where a fork opens up. */
  wall(x: number, y: number, near: number, body: number): Wall | null {
    const wall = this.fence(x, y, near, body);
    return wall && this.beyond(near).some(([road, s]) => !road.fence(x, y, s, body)) ? null : wall;
  }

  /** The other ways there are to go from here, where they're still side by side. */
  private beyond(near: number): Array<[road: Road, s: number]> {
    if (this.leaves) {
      const [lap, way] = this.leaves;
      return way.mouth(near) ? [[lap, way.outer(near)]] : [];
    }
    return this.forks.filter((w) => w.near(near)).map((w) => [w.road, w.inner(near)]);
  }

  /** Whether the fence is open for a fork round about here. */
  isOpen(s: number): boolean {
    return this.beyond(s).length > 0;
  }

  /** Whether somewhere's in the middle of another way to go, so there's no fence there. */
  opens(x: number, y: number, near: number): boolean {
    return this.beyond(near).some(([road, s]) => !road.fence(x, y, s, 0.3));
  }

  /** What's in the way with no fork to go down. */
  fence(x: number, y: number, near: number, body: number): Wall | null {
    const spot = this.nearest(x, y, near);
    const here = this.at(spot.s);
    const limit = here.width / 2 + this.verge(spot.s) - body;
    const over = Math.abs(spot.lateral) - limit;
    const ring = this.ringAt(x, y, near, 8);
    if (ring) {
      const [ex, ey] = [x - ring.x, y - ring.y];
      const far = Math.max(0.01, length(ex, ey));
      const [least, most] = [ring.island + body, ring.outer + VERGE - body];
      if (far >= least && far <= most) return null;
      const arm = far > most && this.inArm(ring, spot, Infinity);
      if (arm && over <= 0) return null;
      if (!arm || far - most < over) {
        const to = far < least ? least : most;
        const out = atan2(ey, ex) + (far < least ? Math.PI : 0); // straight at the wall
        return { x: ring.x + (ex / far) * to, y: ring.y + (ey / far) * to, heading: out, side: 0 };
      }
    }
    if (over <= 0) return null;
    // Pulled straight in towards the road. Going by `beside` would put it back on the very same spot
    // each time round the outside of a kink, and it would be stuck there.
    const pull = limit / Math.abs(spot.lateral);
    return { x: here.x + (x - here.x) * pull, y: here.y + (y - here.y) * pull, heading: here.heading, side: Math.sign(spot.lateral) };
  }

  /** The point `out` metres past the edge of the road. Follows a roundabout all the way round. Where there's no fence, whatever would be past it goes past the rough. */
  edge(s: number, side: 1 | -1, out: number): RoadPose {
    const width = this.at(s).width;
    for (const ring of this.rings) {
      const { from, to, angle, arc, corner } = this.rim(ring, side, out);
      const along = this.between(ring.from, s);
      if (along < from || along > to) continue;
      if (corner) return corner;
      const a = angle + (arc * (along - from)) / (to - from);
      const r = ring.outer + out;
      return { x: ring.x + cos(a) * r, y: ring.y + sin(a) * r, heading: wrapAngle(a + (Math.sign(arc || 1) * Math.PI) / 2), width };
    }
    return this.beside(s, side * (width / 2 + out + (out >= VERGE ? this.verge(s) - VERGE : 0)));
  }

  /** The kerbs round the outside of a roundabout: the angle each starts at and how far round it goes. The gaps are the streets. */
  kerbs(ring: Ring): Array<[angle: number, arc: number]> {
    return ([ring.turn, -ring.turn] as Array<1 | -1>).map((side) => {
      const { angle, arc } = this.rim(ring, side, 0);
      return [angle, arc];
    });
  }

  /** How far along the road somewhere on the far side of a roundabout is, or null if it's on the near side. */
  roundTo(ring: Ring, x: number, y: number): number | null {
    const share = this.share(ring, x, y);
    return share < 0 ? null : this.wrap(ring.from + ring.span * share);
  }

  /** The s that is `step` metres further on by the edge of the road. A roundabout's is much longer than it looks. */
  next(s: number, side: 1 | -1, out: number, step: number): number {
    for (const ring of this.rings) {
      const { from, to, arc } = this.rim(ring, side, out);
      const along = this.between(ring.from, s);
      if (along >= to || along + step <= from) continue;
      if (along < from) return s + from - along + 1e-3;
      return s + Math.min(to - along + 1e-3, (step * (to - from)) / Math.max(0.5, Math.abs(arc) * (ring.outer + out)));
    }
    return s + step;
  }

  /** Works out the road down a fork, and where it's clear of this one. */
  private way({ kind, from, to, path }: Fork): Way {
    const road = this.other(path);
    const span = this.wrap(to - from);
    const { length: long } = road;
    const clear = (first: number, step: number) => {
      let along = first;
      for (; along > 0 && along < long; along += step) {
        const p = road.at(along);
        const { s, lateral } = this.nearest(p.x, p.y, from + (step > 0 ? along : span - (long - along)));
        if (Math.abs(lateral) > this.at(s).width / 2 + this.verge(s) + p.width / 2 + VERGE) break;
      }
      return along;
    };
    const apart: [number, number] = [clear(1, 0.5), clear(long - 1, -0.5)];
    // It keeps step with the lap at both ends, so nothing jumps, and makes up the difference in between.
    const [a, b] = [apart[0], Math.max(apart[0] + 1, apart[1])];
    const [near, far] = [a, span - (long - b)];
    const share = Math.max(1, far - near) / (b - a);
    const inner = (s: number) => {
      const d = this.between(from, s);
      return d <= near ? d : d >= far ? d - far + b : a + (d - near) / share;
    };
    const outer = (d: number) => this.wrap(from + (d <= a ? d : d >= b ? d - b + far : near + (d - a) * share));
    const mouth = (d: number) => (d > 0 && d < a) || (d > b && d < long);
    const way: Way = { kind, from, span, road, apart, inner, outer, mouth, near: (s) => mouth(inner(s)) };
    road.leaves = [this, way];
    return way;
  }

  /** An open bit of road with nothing on it, on the same course. */
  private other(centreline: CourseFile["centreline"]): Road {
    return new Road({ ...this.course, closed: false, laps: 1, centreline, gates: [0, centreline.length], scentLines: [], rounds: [], humps: [], soft: [], forks: [] });
  }

  /** Works out everything about a roundabout from the circle it is and the road through it. */
  private ring([x, y, island, outer]: readonly [number, number, number, number]): Ring {
    const away = (s: number) => {
      const p = this.at(s);
      return length(p.x - x, p.y - y);
    };
    const middle = this.nearest(x, y).s;
    let [back, on] = [0, 0];
    while (back < 60 && away(middle - back) < outer) back += 0.25;
    while (on < 60 && away(middle + on) < outer) on += 0.25;
    const from = this.wrap(middle - back);
    const span = back + on;
    const angle = (s: number) => {
      const p = this.at(s);
      return atan2(p.y - y, p.x - x);
    };
    const start = angle(from);
    let swept = 0;
    for (let d = 1, was = start; d < span + 1; d++) {
      const now = angle(from + Math.min(d, span));
      swept += wrapAngle(now - was);
      was = now;
    }
    const turn = swept < 0 ? -1 : 1;
    const sweep = Math.abs(swept);

    // The other way: up the street, right round the far side and out again, with the corners worn off.
    const ride = (island + outer) / 2;
    const rest = TURN - sweep;
    const path: Array<[number, number]> = [];
    const pass = (s: number) => {
      const p = this.at(s);
      path.push([p.x, p.y]);
    };
    for (let d = RUN_UP; d > 0; d--) pass(from - d);
    const count = Math.ceil(rest * ride);
    for (let i = 0; i <= count; i++) {
      const a = start - turn * ((rest * i) / count);
      path.push([x + cos(a) * ride, y + sin(a) * ride]);
    }
    for (let d = 1; d <= RUN_UP; d++) pass(from + span + d);
    for (let go = 0; go < 90; go++) {
      let [px, py] = path[0]!;
      for (let i = 1; i < path.length - 1; i++) {
        const [qx, qy] = path[i]!;
        const [nx, ny] = path[i + 1]!;
        let [mx, my] = [(px + 2 * qx + nx) / 4, (py + 2 * qy + ny) / 4];
        const r = length(mx - x, my - y);
        const push = Math.max(1, (island + 2) / Math.max(0.01, r));
        [mx, my] = [x + (mx - x) * push, y + (my - y) * push];
        [px, py] = [qx, qy];
        path[i] = [mx, my];
      }
    }
    const detour = this.other(path.map(([a, b]) => [a, b, outer - island]));
    return { x, y, island, outer, from, span, turn, start, sweep, detour };
  }

  /** Where the edge of the road turns into the edge of the roundabout, and back again. */
  private rim(ring: Ring, side: 1 | -1, out: number): Rim {
    const key = `${this.rings.indexOf(ring)} ${side} ${out.toFixed(2)}`;
    let rim = this.rims.get(key);
    if (rim) return rim;
    const r = ring.outer + out;
    const way = side === ring.turn ? -ring.turn : ring.turn;
    let missed = 0;
    const find = (first: number, way: 1 | -1) => {
      let [best, nearest, angle] = [first, Infinity, 0];
      for (let d = 0; d < 10 + ring.span / 3; d += 0.1) {
        const s = ring.from + first + way * d;
        const p = this.beside(s, side * (this.at(s).width / 2 + out));
        const far = length(p.x - ring.x, p.y - ring.y);
        if (far < nearest) [best, nearest, angle] = [first + way * d, far, atan2(p.y - ring.y, p.x - ring.x)];
        if (far <= r) return [best, angle] as const;
      }
      missed++;
      return [best, angle] as const;
    };
    const [from, angle] = find(-10, 1);
    const [to, last] = find(ring.span + 10, -1);
    let arc = way * (last - angle);
    arc -= TURN * Math.floor(arc / TURN);
    if (missed === 2) rim = { from: Infinity, to: -Infinity, angle, arc: 0 }; // a tight turn off can go by outside it, and then it's street all the way
    else rim = { from, to: Math.max(to, from + 0.5), angle, arc: way * arc };
    if (!missed && way === ring.turn && arc > ring.sweep + 0.6) rim = this.meeting(ring, side, out, angle); // the two streets meet before they get to it
    this.rims.set(key, rim);
    return rim;
  }

  /** The corner between the street in and the street out, where one edge runs into the other. */
  private meeting(ring: Ring, side: 1 | -1, out: number, angle: number): Rim {
    const edge = (along: number) => this.beside(ring.from + along, side * (this.at(ring.from + along).width / 2 + out));
    // The first place on one street's edge that's inside the other street.
    const reach = (first: number, way: 1 | -1, other: number) => {
      for (let d = 40; d > -ring.span / 2; d -= 0.1) {
        const p = edge(first + way * d);
        for (let o = -ring.span / 2; o < 46; o += 0.5) {
          const q = this.at(ring.from + other - way * o);
          if (length(p.x - q.x, p.y - q.y) < q.width / 2 + out) return first + way * d;
        }
      }
      return first;
    };
    const from = reach(0, -1, ring.span);
    const to = Math.max(from + 0.5, reach(ring.span, 1, 0));
    const [a, b] = [edge(from), edge(to)];
    return { from, to, angle, arc: 0, corner: { ...a, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, heading: a.heading + wrapAngle(b.heading - a.heading) / 2 } };
  }

  /** Whether a spot on the centreline is still out in the street, not in the ring. */
  private inArm(ring: Ring, { s, lateral }: RoadSpot, verge: number): boolean {
    const along = this.between(ring.from, s);
    const [left, right] = [this.rim(ring, 1, VERGE), this.rim(ring, -1, VERGE)];
    if (along > Math.max(left.from, right.from) && along < Math.min(left.to, right.to)) return false;
    return Math.abs(lateral) <= this.at(s).width / 2 + verge;
  }

  /** The roundabout something is in, or within `room` metres of the outside of. */
  private ringAt(x: number, y: number, near: number | undefined, room: number): Ring | null {
    for (const ring of this.rings) {
      if (near !== undefined && Math.abs(this.between(ring.from + ring.span / 2, near)) > ring.span / 2 + NEARBY) continue;
      const far = length(x - ring.x, y - ring.y);
      if (far < ring.outer + Math.min(room, 40)) return ring;
    }
    return null;
  }

  /** How much of the long way round is behind you, 0 to 1. Below 0 on the short way. */
  private share(ring: Ring, x: number, y: number): number {
    const turned = ring.turn * (atan2(y - ring.y, x - ring.x) - ring.start);
    const round = turned - TURN * Math.floor(turned / TURN);
    return round > ring.sweep ? (TURN - round) / (TURN - ring.sweep) : -1;
  }

  private nearest(x: number, y: number, near?: number): RoadSpot {
    const { line } = this;
    const { closed } = this.course;
    const pieces = line.length - 1;
    const first = near === undefined ? 0 : this.piece(this.wrap(near - NEARBY));
    let best = Infinity;
    let spot: RoadSpot = { s: 0, lateral: 0 };
    for (let n = 0; n < pieces; n++) {
      if (first + n >= pieces && !closed) break;
      const i = (first + n) % pieces;
      if (near !== undefined && n > 0 && this.between(near, this.s[i]!) > NEARBY) break;
      const [ax, ay] = line[i]!;
      const [bx, by] = line[i + 1]!;
      const dx = bx - ax;
      const dy = by - ay;
      const len = this.s[i + 1]! - this.s[i]!;
      let t = ((x - ax) * dx + (y - ay) * dy) / (len * len);
      if (i > 0 || closed) t = Math.max(0, t);
      if (i < pieces - 1 || closed) t = Math.min(1, t);
      const ex = x - (ax + dx * t);
      const ey = y - (ay + dy * t);
      const d = ex * ex + ey * ey;
      if (d < best) {
        best = d;
        const side = dx * ey - dy * ex >= 0 ? 1 : -1;
        spot = { s: this.wrap(this.s[i]! + len * t), lateral: Math.sqrt(d) * side };
      }
    }
    return spot;
  }

  /** Which piece of the centreline `s` is on. */
  private piece(s: number): number {
    let i = 0;
    let hi = this.line.length - 2;
    while (i < hi) {
      const mid = (i + hi + 1) >> 1;
      if (this.s[mid]! <= s) i = mid;
      else hi = mid - 1;
    }
    return i;
  }
}
