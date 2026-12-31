// The other ways round, once they're part of the land. A street lies on it like the lap does.
// A tunnel leaves it alone, apart from a cut at each end where it's on its way down.

import type { Road } from "@beagle/kart";
import { CUT, DEEP } from "./forks";
import { clamp, ease, round } from "./geo";

type Way = Road["forks"][number];

export const EACH = 2; // metres from one height to the next, near enough
const STEEP = 0.14;
const DOWN = 0.24; // how steep it is on the way down a tunnel
const HOLD = 4; // metres clear of the lap before a street goes its own way
const LET_GO = 16;

/** One other way round, with the part of it you can see from above. */
export class Arm {
  readonly deep: boolean;
  readonly open: (along: number) => boolean;
  private readonly spots: Array<[x: number, y: number, half: number, along: number]> = [];
  private readonly box: [number, number, number, number];
  heights: number[] = []; // of the road down it, evenly spaced

  constructor(readonly way: Way) {
    const { kind, road, apart: [a, b] } = way;
    this.deep = kind !== "street";
    this.open = (d) => !this.deep || d < a + CUT + 3 || d > b - CUT - 3;
    for (let i = 0; i <= Math.ceil(road.length); i++) {
      const d = Math.min(i, road.length);
      const { x, y, width } = road.at(d);
      if (this.open(d)) this.spots.push([x, y, width / 2, d]);
    }
    const [xs, ys] = [this.spots.map((p) => p[0]), this.spots.map((p) => p[1])];
    this.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }

  get count(): number {
    return Math.max(2, Math.round(this.way.road.length / EACH) + 1);
  }

  /** Metres off the edge of it, and how far along that is. Null if there's something closer than `least`. */
  gap(x: number, y: number, least: number): { gap: number; along: number; side: 1 | -1 } | null {
    const [w, s, e, n] = this.box;
    const from = Math.hypot(Math.max(0, w - x, x - e), Math.max(0, s - y, y - n));
    if (from - 6 > least) return null;
    let [best, found] = [least, -1];
    for (let i = 0; i < this.spots.length; i++) {
      const [px, py, half] = this.spots[i]!;
      const far = Math.hypot(px - x, py - y) - half;
      if (far < best) [best, found] = [far, i];
      else if (!this.deep) i += Math.max(0, Math.floor((far - best) * 0.8) - 1); // they're a metre apart, so the next few can't be closer
    }
    if (found < 0) return null;
    const along = this.spots[found]![3];
    const p = this.way.road.at(along);
    return { gap: best, along, side: Math.cos(p.heading) * (y - p.y) - Math.sin(p.heading) * (x - p.x) >= 0 ? 1 : -1 };
  }

  /** Height of the road that far along it. */
  up = (along: number): number => {
    const { heights, way: { road } } = this;
    const at = clamp((along / road.length) * (heights.length - 1), 0, heights.length - 1);
    const i = Math.min(heights.length - 2, Math.floor(at));
    return heights[i]! + (heights[i + 1]! - heights[i]!) * (at - i);
  };

  /** Puts a street on the land, and level with the lap wherever they're side by side. */
  street(lap: Road, up: (s: number) => number, land: (x: number, y: number) => number): void {
    const { way, count } = this;
    const { length } = way.road;
    const held: boolean[] = [];
    const raw = Array.from({ length: count }, (_, i) => {
      const d = (i * length) / (count - 1);
      const { x, y, width } = way.road.at(d);
      const { s, lateral } = lap.locate(x, y, way.outer(d));
      const off = Math.abs(lateral) - lap.at(s).width / 2 - width / 2;
      const close = 1 - ease(HOLD, LET_GO, off);
      held.push(off < HOLD || i === 0 || i === count - 1);
      return up(s) * close + land(x, y) * (1 - close);
    });
    const soft = raw.map((v, i) => (held[i] ? v : mean(raw, i, 4)));
    const each = length / (count - 1);
    // As steep as it has to be to get from one end to the other, and no more.
    const [a, b] = [held.indexOf(false), held.lastIndexOf(false)];
    const most = a < 0 ? STEEP : Math.max(STEEP, (Math.abs(soft[b + 1]! - soft[a - 1]!) / (each * (b - a + 2))) * 1.15);
    for (let go = 0, moved = true; moved && go < 3000; go++) {
      moved = false;
      for (let i = 0; i + 1 < count; i++) {
        const over = Math.abs(soft[i + 1]! - soft[i]!) - most * each;
        if (over <= 1e-3 || (held[i] && held[i + 1])) continue;
        const push = Math.sign(soft[i + 1]! - soft[i]!) * over;
        const share = held[i] ? 0 : held[i + 1] ? 1 : 0.5;
        soft[i]! += push * share;
        soft[i + 1]! -= push * (1 - share);
        moved = true;
      }
    }
    this.heights = soft.map((v, i) => round(held[i] ? v : mean(soft, i, 1), 2));
  }

  /** Digs a tunnel under whatever the land's ended up as. */
  dig(lap: Road, up: (s: number) => number, ground: (x: number, y: number) => number): void {
    const { way, count } = this;
    const { road, apart: [a, b] } = way;
    const { length } = road;
    const at = (i: number) => (i * length) / (count - 1);
    const lapUp = (d: number) => { const p = road.at(d); return up(lap.locate(p.x, p.y, way.outer(d)).s); };
    const [first, last] = [lapUp(a), lapUp(b)];
    const floors: Array<[d: number, up: number]> = [];
    for (let d = a + CUT; d <= b - CUT; d += 2) {
      const { x, y } = road.at(d);
      floors.push([d, ground(x, y) - DEEP]);
    }
    const down = Math.max(DOWN, ...floors.flatMap(([d, v]) => [(first - v) / (d - a - 3), (last - v) / (b - d - 3)]));
    const raw = Array.from({ length: count }, (_, i) => {
      const d = at(i);
      if (d <= a || d >= b) return lapUp(d);
      const flat = first + ((last - first) * (d - a)) / (b - a);
      return Math.min(flat, ...floors.map(([f, v]) => v + down * Math.max(0, Math.abs(f - d) - 0.5)));
    });
    this.heights = raw.map((v, i) => round(at(i) <= a || at(i) >= b ? v : mean(raw, i, 2), 2));
  }
}

/** The middling height of a few either side. */
function mean(v: number[], i: number, reach: number): number {
  let sum = 0;
  for (let d = -reach; d <= reach; d++) sum += v[clamp(i + d, 0, v.length - 1)]!;
  return sum / (reach * 2 + 1);
}
