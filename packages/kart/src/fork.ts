// Where the road splits in two and joins up again. The other way might be a side street, or it
// might go underground. A kart's `s` is always the lap's, whichever way it went, so gates, laps
// and places take care of themselves; `aside` swaps it for metres down the fork and back.

import type { KartState } from "@beagle/protocol";
import { FEEL } from "./kart";
import { roll } from "./rng";
import type { Road, Way } from "./road";

/** Does something to a kart on whichever road it's really on, with `s` to match. */
export function aside<T>(kart: KartState, road: Road, go: (road: Road) => T): T {
  const way = road.forks[kart.fork - 1];
  if (!way) return go(road);
  kart.s = way.inner(kart.s);
  const out = go(way.road);
  kart.s = way.outer(kart.s);
  return out;
}

/** Takes a kart off the lap once it's all the way out of it, and puts it back on when it's back. Changes the kart. */
export function choose(kart: KartState, road: Road): void {
  const body = FEEL.kartHalfWidth;
  const way = road.forks[kart.fork - 1];
  if (way) {
    const along = way.road.locate(kart.x, kart.y, way.inner(kart.s)).s;
    if (!way.mouth(along) || road.fence(kart.x, kart.y, way.outer(along), body)) return;
    kart.fork = 0;
    kart.s = road.locate(kart.x, kart.y, way.outer(along)).s;
    return;
  }
  const i = road.forks.findIndex((w) => w.near(kart.s) && road.fence(kart.x, kart.y, kart.s, body) && !w.road.fence(kart.x, kart.y, w.inner(kart.s), body));
  if (i < 0) return;
  const { road: other, inner, outer } = road.forks[i]!;
  kart.fork = i + 1;
  kart.s = outer(other.locate(kart.x, kart.y, inner(kart.s)).s);
}

/** Which level it's on: 0 out in the open, or the number of the fork it's down underneath. */
export function storey(road: Road, { fork, s }: Pick<KartState, "fork" | "s">): number {
  const way = road.forks[fork - 1];
  return !way || way.kind === "street" || way.mouth(way.inner(s)) ? 0 : fork;
}

/** Something down there that comes and goes, across one side of the way through. */
export interface Peril {
  along: number; // metres down the fork
  side: 1 | -1;
  x: number;
  y: number;
  heading: number;
  offset: number; // ticks
}
const PERIL = { apart: 25, every: 156, on: 78, soon: 42, deep: 1.1, over: 0.35 };

const known = new WeakMap<Way, Peril[]>();

/** Everything to watch out for down a fork. Goes by its shape, so it's the same for everybody. */
export function perils(way: Way): Peril[] {
  let found = known.get(way);
  if (found) return found;
  found = [];
  if (way.kind !== "street") {
    const [from, to] = [way.apart[0] + 20, way.apart[1] - 16];
    const count = Math.max(1, Math.floor((to - from) / PERIL.apart));
    for (let i = 0; i < count; i++) {
      const along = from + ((to - from) * (i + 0.5)) / count;
      const [first, second] = [roll(Math.round(way.from) * 31 + i)[0], roll(Math.round(way.span) * 17 + i * 7)[0]];
      const side = i && first < 0.7 ? (-found[i - 1]!.side as 1 | -1) : first < 0.5 ? 1 : -1; // mostly the other side to the last one
      const { x, y, heading } = way.road.beside(along, (side * way.road.at(along).width) / 4);
      found.push({ along, side, x, y, heading, offset: Math.floor(second * PERIL.every) });
    }
  }
  known.set(way, found);
  return found;
}

/** What one's up to: 0 is nothing, up to 1 is about to go off, and 2 is right now. */
export function goingOff({ offset }: Peril, tick: number): number {
  const at = (((tick + offset) % PERIL.every) + PERIL.every) % PERIL.every;
  if (at < PERIL.on) return 2;
  return Math.max(0, 1 - (PERIL.every - at) / PERIL.soon);
}

/** Whether a kart's in the middle of one. */
export function caught(road: Road, kart: KartState, tick: number): boolean {
  const way = road.forks[kart.fork - 1];
  if (!way || way.kind === "street") return false;
  const { s, lateral } = way.road.locate(kart.x, kart.y, way.inner(kart.s));
  return perils(way).some((p) => Math.abs(p.along - s) < PERIL.deep && lateral * p.side > -PERIL.over && goingOff(p, tick) === 2);
}
