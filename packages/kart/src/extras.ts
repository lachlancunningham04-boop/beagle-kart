// What's lying about on the road: arrows to drive over and snack bags to grab. A course file
// doesn't mention them. They go by the shape of the road, so every phone and the server put
// them in the same places, on towns built before there were any too.

import { storey } from "./fork";
import { FEEL, type SimKart } from "./kart";
import { cos, length, sin, wrapAngle } from "./math";
import type { Road } from "./road";

export const PAD = { long: 4.6, wide: 2.6 };
export const BAG_REACH = 1.7;

export interface Pad {
  s: number;
  lateral: number;
  x: number;
  y: number;
  heading: number;
}
export type Bag = Omit<Pad, "heading">;

export interface Extras {
  pads: Pad[];
  bags: Bag[];
}

const known = new WeakMap<Road, Extras>();

export function extras(road: Road): Extras {
  let found = known.get(road);
  if (!found) known.set(road, (found = lay(road)));
  return found;
}

function lay(road: Road): Extras {
  const start = road.course.gates[0]!;
  const finish = road.course.closed ? road.length : road.raceLength;
  // How bent the next bit of road is, every 5 m from the start line.
  const bent = (d: number, from: number, to: number) => {
    let most = 0;
    for (let a = from; a < to; a += 6) most = Math.max(most, Math.abs(wrapAngle(road.at(start + d + a + 6).heading - road.at(start + d + a).heading)));
    return most;
  };
  const free = (d: number, room: number) =>
    d > 90 &&
    d < finish - 50 &&
    !road.forks.some((f) => [f.from, f.from + f.span - 24].some((s) => near(road, start + d, s - room, s + 24 + room))) &&
    !road.rings.some((r) => near(road, start + d, r.from - room - 12, r.from + r.span + room)) &&
    !road.scents.some((t) => near(road, start + d, t.start - room, t.end + room));

  const pads: Pad[] = [];
  const taken: number[] = [];
  const clear = (d: number, apart: number) => taken.every((t) => Math.abs(t - d) > apart);
  // The arrows are off to one side, just before a straight, so they're worth going out of your way for.
  const straights: Array<[d: number, bend: number]> = [];
  for (let d = 90; d < finish - 90; d += 5) if (free(d, 8)) straights.push([d, bent(d, -6, 48)]);
  straights.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  for (const [d, bend] of straights) {
    if (pads.length >= 4 || bend > 0.16) break;
    if (!clear(d, 130)) continue;
    taken.push(d);
    const s = road.wrap(start + d);
    const side = Math.round(d / 5) % 2 ? 1 : -1;
    const p = road.beside(s, side * Math.max(0, road.at(s).width / 2 - PAD.wide / 2 - 0.5));
    pads.push({ s, lateral: road.locate(p.x, p.y, s).lateral, x: p.x, y: p.y, heading: p.heading });
  }

  const bags: Bag[] = [];
  const rows = Math.max(2, Math.min(4, Math.round(finish / 420)));
  for (let row = 0; row < rows; row++) {
    const ideal = 130 + ((finish - 220) * row) / rows;
    let best = -1;
    let least = Infinity;
    for (let d = ideal - 60; d <= ideal + 100; d += 5) {
      const cost = Math.abs(d - ideal) / 200 + bent(d, -12, 12);
      if (cost < least && free(d, 6) && clear(d, 22)) [best, least] = [d, cost];
    }
    if (best < 0) continue;
    taken.push(best);
    const s = road.wrap(start + best);
    const { width } = road.at(s);
    const across = Math.max(2, Math.min(5, Math.floor(width / 2.4)));
    for (let i = 0; i < across; i++) {
      const lateral = (i - (across - 1) / 2) * Math.min(2.6, (width - 1.6) / across);
      const { x, y } = road.beside(s, lateral);
      bags.push({ s, lateral, x, y });
    }
  }
  return { pads, bags };
}

function near(road: Road, s: number, from: number, to: number): boolean {
  const middle = (from + to) / 2;
  return Math.abs(road.between(road.wrap(middle), road.wrap(s))) < (to - from) / 2;
}

/** Whether a kart is on an arrow, and going the way it points. */
export function onPad(road: Road, kart: SimKart): boolean {
  if (storey(road, kart)) return false;
  return extras(road).pads.some(({ x, y, heading }) => {
    const [dx, dy] = [kart.x - x, kart.y - y];
    if (length(dx, dy) > 6) return false;
    const [c, s] = [cos(heading), sin(heading)];
    return (
      Math.abs(dx * c + dy * s) < PAD.long / 2 &&
      Math.abs(dy * c - dx * s) < PAD.wide / 2 + FEEL.kartHalfWidth * 0.6 &&
      Math.abs(wrapAngle(kart.heading - heading)) < 1.2
    );
  });
}
