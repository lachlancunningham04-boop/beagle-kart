// What slows everybody else down: roundabouts, speed humps, crossings, turning circles and slip
// lanes. Nearly all of it is where the map says. The race only bounces over it.

import { holds, lengthOf, round } from "./geo";
import type { Laid } from "./infrastructure";
import { Mask } from "./mask";
import { within, type Site } from "./site";
import { nearestOf } from "./buildings";
import { onFoot, paved, roundabouts, surfaceOf, widthOf } from "./streets";
import type { Bump, Point, TownFile, Way } from "./types";

const SPREAD = 24; // metres between one bump and the next
const CLEAR = 34; // metres either side of the start
const STRETCH = 64; // metres of quiet street that somebody will have put a hump in
const MOUNDS = 70; // metres of dirt track to each jump
const QUIET = /^(residential|living_street|service|unclassified)$/;
const CLOSED = 28; // side streets to put a barrier across

const dot = ([x, y]: Point): Point => [round(x), round(y)];
const ring = ([x, y]: Point, r: number): Point[] => Array.from({ length: 24 }, (_, i) => dot([x + Math.cos((i * Math.PI) / 12) * r, y + Math.sin((i * Math.PI) / 12) * r]));

export function calm(site: Site, { stands, over, busy, raised }: Laid): NonNullable<TownFile["bumps"]> {
  const { survey, lap, road, box, solid, taken } = site;
  const { facts } = survey;
  const streets = facts.ways.filter((w) => paved(w) && !raised.ways.has(w));
  const street = nearestOf(streets);
  const keep = (x: number, y: number, r: number) => {
    solid.disc(x, y, r);
    taken.disc(x, y, r + 0.6);
    busy.disc(x, y, r + 0.6);
  };

  // The lap goes round these, so whatever is in the middle has to leave it room.
  const ours = lap.course.rounds ?? [];
  for (const [x, y, island] of ours) {
    stands.push(["island", x, y, 0, 1, island]);
    keep(x, y, island + 0.4);
  }
  const rounds = roundabouts(facts.ways).filter(({ at }) => !ours.some(([x, y, , outer]) => Math.hypot(x - at[0], y - at[1]) < outer)).map(({ at, r }) => ({ at, r: r - 3.4 }));
  for (const { tags, at } of facts.dots) if (tags.highway === "mini_roundabout") rounds.push({ at, r: 1.6 });
  for (const { at, r } of rounds) {
    if (!holds(box, ...at)) continue;
    const size = Math.min(r, site.gap(...at).gap - 1.6);
    if (size < 1.2) continue;
    over.push({ paint: "kerb", fill: [ring(at, size + 0.4)] }, { paint: "park", fill: [ring(at, size)] });
    stands.push(["island", at[0], at[1], 0, 1, size]);
    keep(...at, size + 0.4);
  }
  for (const { tags, at } of facts.dots) {
    if (!/^turning_(circle|loop)$/.test(tags.highway ?? "") || !holds(box, ...at) || site.gap(...at).gap < 9) continue;
    over.push({ paint: "street", fill: [ring(at, 6.5)] });
    taken.disc(...at, 7.5);
    busy.disc(...at, 7.5);
  }

  const bumps: Array<[s: number, what: Bump]> = [];
  const add = (s: number, what: Bump) => {
    if (Math.abs(road.between(site.start, s)) < CLEAR || bumps.some(([other]) => Math.abs(road.between(other, s)) < SPREAD)) return;
    if (road.rings.some((r) => Math.abs(road.between(r.from + r.span / 2, s)) < r.span / 2 + 9)) return;
    if (site.spanned(s, 6) || [-8, 0, 8].some((d) => road.isOpen(road.wrap(s + d)))) return;
    if (site.creeks.length && site.lines.near(...at(s), 4)) return; // there's a bridge or a railway here already
    bumps.push([round(road.wrap(s)), what]);
  };
  const at = (s: number): Point => {
    const p = road.at(road.wrap(s));
    return [p.x, p.y];
  };
  const found = facts.dots.flatMap(({ tags, at }) => {
    const calming = tags.traffic_calming ?? "";
    const crossing = tags.highway === "crossing" && /uncontrolled|traffic_signals|zebra|marked/.test(tags.crossing ?? "") && tags.crossing !== "unmarked";
    const what: Bump | null = /table|hump|bump|cushion/.test(calming) && tags.highway === "crossing" ? "raised"
      : calming === "table" ? "table" : /hump|bump|cushion/.test(calming) ? "hump" : /rumble/.test(calming) ? "rumble" : crossing ? "zebra" : null;
    return what && holds(box, ...at) ? [{ at, what }] : [];
  });
  const order: Bump[] = ["raised", "hump", "table", "rumble", "zebra"];
  for (const { at, what } of found.sort((a, b) => order.indexOf(a.what) - order.indexOf(b.what))) {
    const { gap, s } = site.gap(...at);
    const way = lap.under(s);
    if (gap < 0) {
      // Only the ones across our own road, not across a street we go over the end of.
      const on = street(...at);
      if (way && !onFoot(way) && on && Math.abs(Math.sin(on.along - road.at(s).heading)) < 0.5) add(s, what);
      continue;
    }
    const on = street(...at);
    if (gap < 4 || what === "zebra" || !on || on.gap > 1) continue; // those are painted with the streets
    const [c, s2] = [Math.cos(on.along), Math.sin(on.along)];
    const half = Math.max(1.6, widthOfAt(streets, at) / 2 - 0.3);
    const across: Point[] = [dot([at[0] + s2 * half, at[1] - c * half]), dot([at[0] - s2 * half, at[1] + c * half])];
    over.push({ paint: "brick", line: across, width: what === "hump" ? 3 : 5 });
    over.push({ paint: "line", line: across, width: what === "raised" ? 3 : 1.4, dash: [0.55, 0.45] });
  }
  // Wherever we come off a path and on to a street, somebody has built a crossing.
  for (let s = 0; s < road.length; s += 4) {
    const [here, next] = [lap.under(s), lap.under(s + 4)];
    if (here && next && onFoot(here) !== onFoot(next)) add(s + (onFoot(next) ? -7 : 11), "raised");
  }

  // And nobody's street stays quiet for long without a hump in it.
  let from = 0;
  for (let s = 0; s < road.length; s += 4) {
    const way = lap.under(s);
    const straight = Math.abs(Math.sin(road.at(road.wrap(s + 6)).heading - road.at(road.wrap(s - 6)).heading)) < 0.06;
    if (!way || !QUIET.test(way.tags.highway ?? "") || !straight) from = s;
    else if (s - from >= STRETCH) {
      add(s - STRETCH / 2, "hump");
      from = s + STRETCH / 2;
    }
  }

  // Out on the dirt it's a pile of dirt, and there's one wherever there's a straight to land on.
  from = 0;
  for (let s = 0; s < road.length; s += 4) {
    const straight = [-8, 0, 12, 24].every((d) => Math.abs(Math.sin(road.at(road.wrap(s + d)).heading - road.at(road.wrap(s - 8)).heading)) < 0.12);
    const way = lap.under(s);
    if (!way || !/dirt|sand/.test(surfaceOf(way)) || !road.isSoft(s)) from = s;
    else if (straight && s - from >= MOUNDS / 2) {
      add(s, "mound");
      from = s + MOUNDS / 2;
    }
  }

  // The streets we don't go down are shut, and so are the slip lanes.
  const shut = new Mask(box, 2);
  const leaving = streets
    .filter((w) => w.tags.highway !== "service" && lengthOf(w.line) > 12)
    .sort((a, b) => Number(/_link/.test(b.tags.highway!)) - Number(/_link/.test(a.tags.highway!)))
    .flatMap((way) => within(way.line, box, 0).flatMap((line) => ends(line, way)));
  let count = 0;
  function ends(line: Point[], way: Way) {
    const out: Array<{ x: number; y: number; along: number; half: number }> = [];
    let was = Infinity;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1]!, line[i]!];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let d = 0; d < long; d++) {
        const [x, y] = [a[0] + ((b[0] - a[0]) * d) / long, a[1] + ((b[1] - a[1]) * d) / long];
        const { gap } = site.gap(x, y);
        if (was !== Infinity && was > 5 !== gap > 5) out.push({ x, y, along: Math.atan2(b[1] - a[1], b[0] - a[0]), half: widthOf(way) / 2 });
        was = gap;
      }
    }
    return out;
  }
  for (const { x, y, along, half } of leaving) {
    const [c, s] = [Math.cos(along), Math.sin(along)];
    const all = [-half, 0, half].every((d) => site.gap(x - s * d, y + c * d).gap > 2.9 && !solid.near(x - s * d, y + c * d, 0.6) && !site.lines.near(x - s * d, y + c * d, 2));
    if (count >= CLOSED || !all || shut.near(x, y, 9)) continue;
    stands.push(["roadclosed", x, y, along + Math.PI / 2, 1, half - 0.3]);
    shut.disc(x, y, 3);
    for (let d = -half; d <= half; d++) keep(x - s * d, y + c * d, 0.8);
    count++;
  }

  // A sign before each one, on the left like everything else.
  for (const [s, what] of bumps) {
    if (what === "zebra" || what === "rumble" || what === "mound") continue;
    const p = site.beside(road.wrap(s - 9), 1, 1.9);
    if (solid.near(p.x, p.y, 0.5) || busy.at(p.x, p.y) || road.opens(p.x, p.y, s - 9)) continue;
    stands.push(["bumpsign", p.x, p.y, p.heading - Math.PI / 2, 1, what === "raised" ? 1 : 0]);
    taken.disc(p.x, p.y, 0.6);
  }
  return bumps.sort((a, b) => a[0] - b[0]);
}

function widthOfAt(streets: Way[], [x, y]: Point): number {
  let [least, width] = [4, 6];
  for (const way of streets) for (const p of way.line) {
    const d = Math.hypot(p[0] - x, p[1] - y);
    if (d < least) [least, width] = [d, widthOf(way)];
  }
  return width;
}
