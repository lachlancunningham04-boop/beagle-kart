import type { CourseFile } from "@beagle/protocol";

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

export function wrapAngle(a: number): number {
  return a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));
}

/** Distance-along-the-road maths for a course file. Plain numbers, no Three.js. */
export class Road {
  readonly length: number;
  private readonly s: number[] = [0];
  private readonly headings: number[] = [];

  constructor(readonly course: CourseFile) {
    const line = course.centreline;
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1]!;
      const [bx, by] = line[i]!;
      this.s.push(this.s[i - 1]! + Math.hypot(bx - ax, by - ay));
    }
    this.length = this.s[line.length - 1]!;
    // Heading at a point averages the pieces either side, so it turns smoothly.
    for (let i = 0; i < line.length; i++) {
      const [ax, ay] = line[Math.max(0, i - 1)]!;
      const [bx, by] = line[Math.min(line.length - 1, i + 1)]!;
      this.headings.push(Math.atan2(by - ay, bx - ax));
    }
  }

  /** Position on the centreline. Past either end the road carries on straight. */
  at(s: number): RoadPose {
    const line = this.course.centreline;
    let i = 0;
    let hi = line.length - 2;
    while (i < hi) {
      const mid = (i + hi + 1) >> 1;
      if (this.s[mid]! <= s) i = mid;
      else hi = mid - 1;
    }
    const [ax, ay, aw] = line[i]!;
    const [bx, by, bw] = line[i + 1]!;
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
    return {
      ...p,
      x: p.x - Math.sin(p.heading) * lateral,
      y: p.y + Math.cos(p.heading) * lateral,
    };
  }

  /** Nearest spot on the road. `near` limits the search to pieces around that distance. */
  locate(x: number, y: number, near?: number): RoadSpot {
    const line = this.course.centreline;
    let best = Infinity;
    let spot: RoadSpot = { s: 0, lateral: 0 };
    for (let i = 0; i < line.length - 1; i++) {
      if (near !== undefined && Math.abs(this.s[i]! - near) > 14) continue;
      const [ax, ay] = line[i]!;
      const [bx, by] = line[i + 1]!;
      const dx = bx - ax;
      const dy = by - ay;
      const len = this.s[i + 1]! - this.s[i]!;
      let t = ((x - ax) * dx + (y - ay) * dy) / (len * len);
      if (i > 0) t = Math.max(0, t);
      if (i < line.length - 2) t = Math.min(1, t);
      const ex = x - (ax + dx * t);
      const ey = y - (ay + dy * t);
      const d = ex * ex + ey * ey;
      if (d < best) {
        best = d;
        const side = dx * ey - dy * ex >= 0 ? 1 : -1;
        spot = { s: this.s[i]! + len * t, lateral: Math.sqrt(d) * side };
      }
    }
    return spot;
  }
}
