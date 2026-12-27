import type { CourseFile } from "@beagle/protocol";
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

/** A scent line and where it runs along the road. */
export interface Scent {
  start: number;
  end: number;
  width: number;
  path: ReadonlyArray<readonly [number, number]>;
  spots: RoadSpot[]; // one for each point of the path
}

/** Distance-along-the-road maths for a course file. Build once per course. */
export class Road {
  readonly length: number;
  /** Metres from the start line to the finish, all laps included. */
  readonly raceLength: number;
  readonly scents: Scent[];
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
    this.scents = course.scentLines.map(({ width, path }) => {
      const spots = path.map(([x, y]) => this.locate(x, y));
      return { width, path, spots, start: spots[0]!.s, end: spots[spots.length - 1]!.s };
    });
  }

  /** The same place on the road, with laps taken off. */
  wrap(s: number): number {
    if (!this.course.closed) return s;
    const over = s % this.length;
    return over < 0 ? over + this.length : over;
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
