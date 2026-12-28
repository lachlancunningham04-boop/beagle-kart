import { FEEL } from "./kart";
import { cos, length, sin, wrapAngle } from "./math";
import type { Road } from "./road";

/** Two karts side by side, and what it takes for one to get past the other. */
const ABREAST = FEEL.kartHalfWidth * 4;
const ROOMY = 6;
const PASSING = 35; // metres of it to get past in
const APART = 60; // metres from one passing spot to the next
const CORNER = 0.5; // radians. Less than that is only a bend
const STEP = 2;

/** Where the first corner starts and stops, or null if there isn't one. */
export function firstCorner(road: Road): { from: number; to: number } | null {
  const line = road.course.gates[0]!;
  const turn = (s: number) => Math.abs(wrapAngle(road.at(s + 12).heading - road.at(s - 12).heading));
  const end = road.course.closed ? line + road.length - 40 : road.course.gates[road.course.gates.length - 1]!;
  for (let from = line + 12; from < end; from += STEP) {
    if (turn(from) < CORNER) continue;
    let to = from;
    while (to < end && turn(to) >= CORNER) to += STEP;
    return { from, to };
  }
  return null;
}

/** Stretches wide and straight enough to get past somebody. */
export function passingSpots(road: Road): number[] {
  const { gates, closed } = road.course;
  const [from, to] = [gates[0]!, closed ? gates[0]! + road.length - 40 : gates[gates.length - 1]!];
  const spots: number[] = [];
  let run = 0;
  for (let s = from; s <= to; s += STEP) {
    const p = road.at(s);
    const easy = p.width >= ROOMY && Math.abs(wrapAngle(road.at(s + 5).heading - road.at(s - 5).heading)) < 0.2;
    run = easy ? run + STEP : 0;
    const last = spots[spots.length - 1];
    if (run >= PASSING && (last === undefined || s - last >= APART + PASSING)) spots.push(s - PASSING / 2);
  }
  // Going opposite ways round a roundabout is as good as passing.
  for (const ring of road.rings) spots.push(ring.from);
  return spots;
}

/** Whether there's somewhere to put a kart back down behind a gate: on the road, pointing the right way, with the gate in front of it. */
export function recovers(road: Road, gate: number): boolean {
  const [a, b] = [road.at(gate - 10), road.at(gate)];
  const off = length(b.x - a.x - cos(a.heading) * 10, b.y - a.y - sin(a.heading) * 10);
  return off < 3.5 && !road.rings.some((r) => road.between(r.from, gate) > -2 && road.between(r.from, gate) < r.span + 12);
}

/**
 * What stops a course being fair for eight karts at once, in words. Nothing means it's fine.
 * These are the rules for live packs in docs/planning/edition-3.md, on streets as wide as real ones.
 */
export function unfair(road: Road): string[] {
  const { course } = road;
  const { gates, grid, scentLines } = course;
  const line = gates[0]!;
  const out: string[] = [];
  const need = (ok: boolean, what: string) => { if (!ok) out.push(what); };

  const places = grid.map(([x, y]) => ({ ...road.locate(x, y), x, y }));
  need(places.length === 8, "the grid isn't eight karts");
  need(places.every(({ x, y }) => road.gap(x, y) <= -FEEL.kartHalfWidth), "a kart lines up off the road");
  need(places.every((a, i) => places.slice(i + 1).every((b) => Math.abs(a.s - b.s) >= FEEL.kartLength || Math.abs(a.lateral - b.lateral) >= FEEL.kartHalfWidth * 2)), "two karts line up on top of each other");
  need(places.every(({ s }) => road.between(s, line) > 0), "a kart lines up past the start");
  const back = Math.max(0, ...places.map(({ s }) => road.between(s, line)));
  let swing = 0;
  for (let s = line - back; s < line + 20; s += STEP) swing = Math.max(swing, Math.abs(wrapAngle(road.at(s).heading - road.at(line).heading)));
  need(swing < 0.35, "the start isn't straight");

  const corner = firstCorner(road);
  if (corner) {
    let slim = Infinity;
    for (let s = corner.from; s <= corner.to; s += STEP) slim = Math.min(slim, road.at(s).width);
    need(slim >= ROOMY, "the first corner is too narrow");
    need(road.scents.every(({ start }) => road.wrap(start - line) > corner.to - line), "there's a scent before the first corner is over");
  }

  need(passingSpots(road).length >= 2, "there aren't two places to pass");
  need(scentLines.every(({ width }) => width >= ABREAST), "a scent is too thin for two karts");
  need(scentLines.every(({ path }) => path.every(([x, y]) => road.gap(x, y) < 0)), "a scent goes off the road");
  need(gates.every((gate) => recovers(road, gate)), "there's nowhere to put a kart back behind a gate");
  return out;
}
