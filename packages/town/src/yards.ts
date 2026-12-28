// What goes in the gaps round the shops and the workshops. The map only says "this whole block is
// shops", so left alone it comes out as one big slab. People pave where they walk, park wherever
// there's room to get a car in and out, and let something grow on the rest.

import { cornersOf, nearestOf } from "./buildings";
import { clamp } from "./geo";
import { Mask } from "./mask";
import type { Site } from "./site";
import { fronted, paved, widthOf } from "./streets";
import type { Building, Point } from "./types";

const NARROWEST = 14; // metres: any smaller and it isn't worth marking bays
const SHALLOWEST = 17; // two rows and a lane
const WIDEST = 58;
const DEEPEST = 34;
const DRIVE = 45; // the longest driveway anybody bothers with
const DRIVE_WIDE = 4.6;

export interface Yards {
  walks: Array<{ line: Point[]; width: number }>; // the wide footpaths outside shops
  lots: Point[][]; // new car parks
  drives: Point[][]; // the ways in to them
  trade: Mask;
  works: Mask;
  spare: Mask; // room for a garden
}

export function yards(site: Site, buildings: Building[], blocked: (mask: Mask) => void): Yards {
  const { survey, box, road } = site;
  const { facts } = survey;
  const zone = (words: RegExp) => {
    const mask = new Mask(box, 1);
    for (const a of facts.areas) if (words.test(a.kind)) mask.fill(a.rings);
    return mask;
  };
  const trade = zone(/^land_use:(retail|commercial)$/);
  const works = zone(/^land_use:industrial$/);
  const streets = facts.ways.filter(paved);

  const walks: Yards["walks"] = [];
  const stroll = (points: Array<[x: number, y: number, width: number]>) => {
    let run: Point[] = [];
    const end = (width: number) => {
      if (run.length > 1) walks.push({ line: run, width });
      run = [];
    };
    for (const [x, y, width] of points) trade.near(x, y, width / 2 + 3) ? run.push([x, y]) : end(width);
    end(points[0]?.[2] ?? 0);
  };
  for (const w of facts.ways) if (fronted(w)) stroll(w.line.flatMap((p, i) => between(w.line[i - 1], p)).map(([x, y]) => [x, y, widthOf(w) + 8]));
  const { centreline, closed } = site.lap.course;
  const lap = [...centreline, ...(closed ? [centreline[0]!] : [])];
  stroll(lap.map(([x, y, width]) => [x, y, width + 10]));

  // Everything that has to stay clear.
  const full = new Mask(box, 1);
  blocked(full);
  const tar = new Mask(box, 1); // somewhere a driveway can lead
  for (const w of streets) tar.line(w.line, widthOf(w));
  const ours = new Mask(box, 1);
  for (const [x, y, width] of lap) ours.disc(x, y, width / 2 + 2);
  for (const [x, y, , outer] of site.lap.course.rounds ?? []) ours.disc(x, y, outer + 2);
  for (const { line, width } of walks) full.line(line, width);
  for (const w of streets) full.line(w.line, widthOf(w) + 3);
  for (const [x, y, width] of lap) full.disc(x, y, width / 2 + 4);
  for (const [x, y, , outer] of site.lap.course.rounds ?? []) full.disc(x, y, outer + 4);
  for (const b of buildings) for (const p of b.parts) full.fill([cornersOf(p, b.turn, 3)]);

  const lots: Point[][] = [];
  const drives: Point[][] = [];
  const wayIn = (sides: Array<[from: Point, out: Point]>): Point[] | null => {
    let best: Point[] | null = null;
    let least = DRIVE;
    for (const [[x, y], [ox, oy]] of sides) {
      for (let d = 1; d < least; d++) {
        const [px, py] = [x + ox * d, y + oy * d];
        if (site.solid.near(px, py, DRIVE_WIDE / 2 + 0.6)) break;
        // A side street if there is one: ours has a fence along it.
        const cost = tar.at(px, py) && !ours.at(px, py) ? d : ours.at(px, py) ? d + 20 : Infinity;
        if (cost === Infinity) continue;
        if (cost < least) [best, least] = [[[x - ox * 2, y - oy * 2], [px + ox, py + oy]], cost];
        break;
      }
    }
    return best;
  };
  const lay = (x: number, y: number, turn: number): boolean => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const at = (u: number, v: number): Point => [x + u * c - v * s, y + u * s + v * c];
    const clear = (u: number, v: number) => {
      const [px, py] = at(u, v);
      return !full.at(px, py) && (trade.at(px, py) || works.at(px, py));
    };
    const strip = (from: Point, to: Point) => {
      const n = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]));
      for (let i = 0; i <= n; i++) if (!clear(from[0] + ((to[0] - from[0]) * i) / n, from[1] + ((to[1] - from[1]) * i) / n)) return false;
      return true;
    };
    // Starts small and pushes each side out until it meets something.
    let [w, e, n, f] = [-3, 3, 3, -3];
    for (let v = f; v <= n; v++) if (!strip([w, v], [e, v])) return false;
    for (let moved = true; moved; ) {
      moved = false;
      if (n - f < DEEPEST && strip([w, n + 1], [e, n + 1])) [n, moved] = [n + 1, true];
      if (n - f < DEEPEST && strip([w, f - 1], [e, f - 1])) [f, moved] = [f - 1, true];
      if (e - w < WIDEST && strip([e + 1, f], [e + 1, n])) [e, moved] = [e + 1, true];
      if (e - w < WIDEST && strip([w - 1, f], [w - 1, n])) [w, moved] = [w - 1, true];
    }
    if (e - w < NARROWEST || n - f < SHALLOWEST) return false;
    const [mu, mv] = [(w + e) / 2, (f + n) / 2];
    const drive = wayIn([[at(mu, f), [s, -c]], [at(mu, n), [-s, c]], [at(e, mv), [c, s]], [at(w, mv), [-c, -s]]]);
    if (!drive) return false;
    const shape = [at(w, f), at(e, f), at(e, n), at(w, n)];
    lots.push(shape);
    drives.push(drive);
    full.fill([shape]);
    full.line([shape[0]!, shape[1]!, shape[2]!, shape[3]!, shape[0]!], 5); // room for a hedge between two
    full.line(drive, DRIVE_WIDE + 1);
    return true;
  };

  // The emptiest places first.
  const shut = new Mask(box, 1);
  shut.on.forEach((_, i) => (shut.on[i] = full.on[i] || !(trade.on[i] || works.on[i]) ? 1 : 0));
  const room = shut.distances(1);
  const street = nearestOf(streets);
  const middles: Array<[room: number, x: number, y: number]> = [];
  for (let j = 2; j < shut.down; j += 4) {
    for (let i = 2; i < shut.across; i += 4) {
      const r = room[j * shut.across + i]!;
      if (r > 6) middles.push([r, box[0] + i + 0.5, box[1] + j + 0.5]);
    }
  }
  for (const [, x, y] of middles.sort((a, b) => b[0] - a[0])) {
    if (full.near(x, y, 5)) continue;
    const on = street(x, y);
    const lane = site.gap(x, y);
    lay(x, y, on && on.gap < lane.gap ? on.along : road.at(lane.s).heading);
  }

  const spare = new Mask(box, 1);
  spare.on.forEach((_, i) => (spare.on[i] = !full.on[i] && (trade.on[i] || works.on[i]) ? 1 : 0));
  return { walks, lots, drives, trade, works, spare };
}

/** A line's next point, with more in between if it is a long way off. */
function between(a: Point | undefined, b: Point): Point[] {
  if (!a) return [b];
  const n = clamp(Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6), 1, 200);
  return Array.from({ length: n }, (_, i): Point => [a[0] + ((b[0] - a[0]) * (i + 1)) / n, a[1] + ((b[1] - a[1]) * (i + 1)) / n]);
}
