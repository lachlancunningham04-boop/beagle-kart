// Every lap a town has to offer. Streets cut a town into blocks, and going round any clump of
// blocks that touch is a lap, so this grows clumps outwards from every block.

import { area, clamp, lengthOf, walk } from "./geo";
import { Mask } from "./mask";
import type { Facts, Point, Surface, Way } from "./types";

const DRIVEN = new Set(["primary", "secondary", "tertiary", "unclassified", "residential", "living_street"]);
const SHORTEST = 850;
const LONGEST = 1900;
const KEPT = 350; // clumps carried on from each size to the next
const LANE = 3.2;
export const SLIMMEST = 4; // two karts side by side. Anything narrower on the map is let out to this

// How wide each sort of road is where nobody has measured it.
const WIDTHS: Record<string, number> = {
  motorway: 11, trunk: 10, primary: 9, secondary: 8.5, tertiary: 8, residential: 7, unclassified: 7, living_street: 6.5, service: 4.6,
  motorway_link: 4.4, trunk_link: 4.4, primary_link: 4.4, secondary_link: 4.2, tertiary_link: 4.2,
};
const WALKS: Record<string, number> = { pedestrian: 5, track: 3, cycleway: 2.6, footway: 2, path: 1.8, bridleway: 2, steps: 2 };

/** Anything with tarmac on it that shows from above. */
export const paved = ({ tags }: Way) => tags.highway! in WIDTHS && !/yes|building_passage/.test(tags.tunnel ?? "") && tags.area !== "yes";

/** Shops open on to these. Nobody puts a shop window on a driveway, a slip lane or a back lane. */
export const fronted = (way: Way) => way.tags.highway === "pedestrian" ? way.tags.area !== "yes" : paved(way) && !/service|motorway|_link/.test(way.tags.highway!);

/** Whether it's for feet, or paws, and not for cars. */
export const onFoot = ({ tags }: Way) => tags.highway! in WALKS;

const lanesOf = ({ tags }: Way) => clamp(Number.parseInt(tags.lanes ?? "") || 0, 0, 8);

/** Kerb to kerb: measured if somebody has, then by its lanes, then by what sort of road it is. */
export function widthOf(way: Way): number {
  const { highway = "", width = "", oneway } = way.tags;
  const metric = /^([0-9]+(?:[.][0-9]+)?) *(?:m)?$/i.exec(width.trim());
  const feet = /^([0-9]+(?:[.][0-9]+)?) *(?:ft|' *(?:(\d+)")?)$/i.exec(width.trim());
  const said = metric ? Number(metric[1]) : feet ? (Number(feet[1]) + Number(feet[2] ?? 0) / 12) * 0.3048 : 0;
  if (said >= (onFoot(way) ? 1.2 : 2.5) && said <= 30) return said;
  const usual = WIDTHS[highway] ?? WALKS[highway] ?? 5;
  if (onFoot(way)) return usual;
  const lanes = lanesOf(way);
  if (lanes) return lanes * LANE + 0.6;
  if (way.tags.service) return way.tags.service === "alley" ? 3.8 : Math.min(usual, 4.2);
  return oneway === "yes" && !/service|_link/.test(highway) ? usual * 0.65 : usual;
}

/** How many lanes to paint on it. A walk has none, and neither does anything a car just fits down. */
export function painted(way: Way): number {
  if (onFoot(way)) return 0;
  const wide = widthOf(way);
  return Math.min(lanesOf(way), Math.floor(wide / 2.6)) || (wide < 5.4 ? 1 : wide < 12 ? 2 : 4);
}

/** What the map says a street is made of. Most of them don't say, and most of those are asphalt. */
export function surfaceOf({ tags: { surface = "", highway = "" } }: Way): Surface {
  if (/^concrete/.test(surface)) return "concrete";
  if (/cobble|^sett|^paving_stones|^brick/.test(surface)) return "setts";
  if (surface === "sand") return "sand";
  if (/^(unpaved|dirt|earth|ground|mud|clay|gravel|fine_gravel|compacted|pebblestone|grass|woodchips)$/.test(surface)) return "dirt";
  if (surface) return "asphalt";
  return highway === "pedestrian" ? "setts" : /^(footway|steps)$/.test(highway) ? "concrete" : /^(path|track|bridleway)$/.test(highway) ? "dirt" : "asphalt";
}

const LONGEST_TUBE = 160; // metres

/** A tunnel short enough to see the end of. Not a drain, and not a way through a building. */
export const subway = ({ tags, line }: Way) => !!tags.highway && tags.tunnel === "yes" && tags.area !== "yes" && tags.indoor !== "yes" && lengthOf(line) < LONGEST_TUBE;

const barred = ({ tags }: Way) => /private|^no$/.test(tags.access ?? "") || (/private|^no$/.test(tags.foot ?? "") && onFoot({ tags } as Way));

/** Whether a kart could race along it. A back lane will do, but not somebody's driveway. */
const driven = (way: Way) => {
  const { highway, service } = way.tags;
  if (!(paved(way) || (subway(way) && highway! in WIDTHS)) || barred(way)) return false;
  return DRIVEN.has(highway!) || (highway === "service" && (service === undefined || service === "alley"));
};

/** Places with a fence round them, or where it wouldn't be right. */
export const OFF_LIMITS = /^land_use:(school|kindergarten|college|university|hospital|military|prison|railway|landfill|quarry|construction|cemetery|grave_yard|zoo|theme_park|water_park|camp_site|depot|pitch|track|golf_course|green|fairway|tee|bunker|playground)$/;

/**
 * Streets, plus the walks, trails and bike paths wide enough apart from them to be worth racing:
 * that is how a lap gets through a park or along a foreshore. A footpath beside a street is not one.
 */
export function raceable(ways: Way[], areas: Facts["areas"] = []): Way[] {
  const shut = new Mask([-1000, -1000, 1000, 1000], 4);
  for (const a of areas) if (OFF_LIMITS.test(a.kind)) shut.fill(a.rings);
  const mostly = (line: Point[], mask: Mask, share: number) => {
    const spots = [...walk(line, 5)];
    return spots.length > 3 && spots.filter(([x, y]) => mask.at(x, y)).length > spots.length * share;
  };
  const streets = ways.filter((w) => driven(w) && !(w.tags.highway === "service" && mostly(w.line, shut, 0.5)));
  const beside = new Mask([-1000, -1000, 1000, 1000], 4);
  for (const { line } of streets) beside.line(line, 24);
  // Down a mall, the lap goes up the middle and not along the footpath at the side.
  const malls = new Mask([-1000, -1000, 1000, 1000], 4);
  for (const { tags, line } of ways) if (tags.highway === "pedestrian" && tags.area !== "yes" && !tags.tunnel && lengthOf(line) > 40) malls.line(line, 24);
  const walks = ways.filter((way) => {
    const { tags, line } = way;
    if (!/^(cycleway|pedestrian|footway|path|track)$/.test(tags.highway ?? "") || barred(way)) return false;
    if ((tags.tunnel && !subway(way)) || tags.area === "yes" || tags.indoor === "yes" || /sidewalk|crossing/.test(tags.footway ?? "")) return false;
    if (tags.highway !== "pedestrian" && mostly(line, malls, 0.6)) return false;
    return subway(way) || (!mostly(line, beside, 0.4) && !mostly(line, shut, 0.3));
  });
  // A zebra crossing only matters where it's how you get to one of those.
  const ends = new Set(walks.flatMap((w) => (lengthOf(w.line) > 40 ? w.nodes : [])));
  const zebras = ways.filter(({ tags, nodes }) => tags.footway === "crossing" && nodes.some((n) => ends.has(n)));
  return [...streets, ...walks, ...zebras];
}

/** The same ways without the lengths that go through a building, like an arcade or a covered walk. */
export function outdoors(ways: Way[], built: Mask): Way[] {
  return ways.flatMap((way) => {
    const { line, nodes } = way;
    const out: Way[] = [];
    let from = 0;
    for (let i = 1; i <= line.length; i++) {
      if (i < line.length && ![...walk([line[i - 1]!, line[i]!], 1)].some(([x, y]) => built.at(x, y))) continue;
      if (i - from > 1) out.push(i - from === line.length ? way : { ...way, line: line.slice(from, i), nodes: nodes.slice(from, i) });
      from = i;
    }
    return out;
  });
}

/** Finds the way under a spot. Quick, because it gets asked all the way round every lap there is. */
export class Underfoot {
  private readonly cells = new Map<number, Array<{ way: Way; a: Point; b: Point; along: number }>>();
  private static readonly CELL = 16;
  private static readonly REACH = 9;

  constructor(ways: Way[]) {
    const { CELL, REACH } = Underfoot;
    for (const way of ways) {
      for (let k = 1; k < way.line.length; k++) {
        const [a, b] = [way.line[k - 1]!, way.line[k]!];
        const piece = { way, a, b, along: Math.atan2(b[1] - a[1], b[0] - a[0]) };
        for (let i = Math.floor((Math.min(a[0], b[0]) - REACH) / CELL); i * CELL < Math.max(a[0], b[0]) + REACH; i++) {
          for (let j = Math.floor((Math.min(a[1], b[1]) - REACH) / CELL); j * CELL < Math.max(a[1], b[1]) + REACH; j++) {
            const key = i * 10007 + j;
            const list = this.cells.get(key);
            list ? list.push(piece) : this.cells.set(key, [piece]);
          }
        }
      }
    }
  }

  /** `heading` is which way we're going, so a street we cross isn't taken for the one we're on. */
  at(x: number, y: number, heading?: number): Way | null {
    let best: Way | null = null;
    let least = Underfoot.REACH;
    for (const { way, a, b, along } of this.cells.get(Math.floor(x / Underfoot.CELL) * 10007 + Math.floor(y / Underfoot.CELL)) ?? []) {
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      const off = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) + (heading === undefined ? 0 : 5 * Math.abs(Math.sin(along - heading)));
      if (off < least) [least, best] = [off, way];
    }
    return best;
  }
}

export interface Roundabout {
  at: Point;
  r: number; // out to the middle of the road round it
}

/** Some are one way drawn right round, and some are in bits. */
export function roundabouts(ways: Way[]): Roundabout[] {
  const rings: Array<{ nodes: Set<number>; line: Point[] }> = [];
  for (const { tags, nodes, line } of ways) {
    if (!/^(roundabout|circular)$/.test(tags.junction ?? "") || !(tags.highway! in WIDTHS)) continue;
    const touching = rings.filter((ring) => nodes.some((n) => ring.nodes.has(n)));
    const joined = { nodes: new Set([...nodes, ...touching.flatMap((t) => [...t.nodes])]), line: [...line, ...touching.flatMap((t) => t.line)] };
    for (const t of touching) rings.splice(rings.indexOf(t), 1);
    rings.push(joined);
  }
  return rings.flatMap(({ line }) => {
    const [xs, ys] = [line.map((p) => p[0]), line.map((p) => p[1])];
    const at: Point = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    const out = line.map((p) => Math.hypot(p[0] - at[0], p[1] - at[1]));
    const r = out.reduce((t, v) => t + v, 0) / out.length;
    return r > 3 && r < 32 && out.every((v) => Math.abs(v - r) < r * 0.3) ? [{ at, r }] : []; // or it's a square with a one way system
  });
}

export interface Edge {
  from: number;
  to: number;
  line: Point[];
  length: number;
}

/** Junctions and the raceable ways between them, with every dead end trimmed off unless they're wanted. */
export function network(ways: Way[], reach: number, ended = false): Edge[] {
  const at = new Map<number, Point>();
  const links = new Map<number, Set<number>>();
  const link = (a: number, b: number) => links.set(a, (links.get(a) ?? new Set()).add(b));
  for (const way of ways) {
    way.nodes.forEach((n, i) => at.set(n, way.line[i]!));
    for (let i = 1; i < way.nodes.length; i++) {
      const [a, b] = [way.nodes[i - 1]!, way.nodes[i]!];
      if (a === b || ![a, b].every((n) => Math.hypot(...at.get(n)!) < reach)) continue;
      link(a, b);
      link(b, a);
    }
  }
  const ends = ended ? [] : [...links.keys()].filter((n) => links.get(n)!.size === 1);
  for (let n = ends.pop(); n !== undefined; n = ends.pop()) {
    for (const other of links.get(n) ?? []) {
      links.get(other)!.delete(n);
      if (links.get(other)!.size === 1) ends.push(other);
    }
    links.delete(n);
  }
  const edges: Edge[] = [];
  for (const [n, next] of links) {
    if (next.size === 2) continue;
    for (const first of next) {
      const path = [n, first];
      while (links.get(path[path.length - 1]!)!.size === 2) {
        const [last, before] = [path[path.length - 1]!, path[path.length - 2]!];
        path.push([...links.get(last)!].find((k) => k !== before)!);
      }
      // Each one gets walked from both ends: keep one of them.
      const end = path[path.length - 1]!;
      if (n > end || (n === end && first > path[path.length - 2]!)) continue;
      const line = path.map((k) => at.get(k)!);
      edges.push({ from: n, to: end, line, length: lengthOf(line) });
    }
  }
  return edges;
}

/** Which edges go round each block. */
function blocks(edges: Edge[]): number[][] {
  // Half edge 2e runs along edge e, and 2e+1 back again.
  const heads = new Map<number, Array<{ half: number; angle: number }>>();
  edges.forEach(({ from, to, line }, e) => {
    const leave = (node: number, half: number, a: Point, b: Point) =>
      heads.set(node, [...(heads.get(node) ?? []), { half, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) }]);
    leave(from, e * 2, line[0]!, line[1]!);
    leave(to, e * 2 + 1, line[line.length - 1]!, line[line.length - 2]!);
  });
  for (const list of heads.values()) list.sort((a, b) => a.angle - b.angle);
  const after = (half: number): number => {
    const edge = edges[half >> 1]!;
    const list = heads.get(half % 2 ? edge.from : edge.to)!;
    const i = list.findIndex((h) => h.half === (half ^ 1));
    return list[(i + list.length - 1) % list.length]!.half; // sharpest left, so the block stays on the left
  };
  const seen = new Set<number>();
  const out: number[][] = [];
  for (let start = 0; start < edges.length * 2; start++) {
    if (seen.has(start)) continue;
    const round: number[] = [];
    for (let h = start; !seen.has(h); h = after(h)) {
      seen.add(h);
      round.push(h);
    }
    const shape = round.flatMap((h) => (h % 2 ? [...edges[h >> 1]!.line].reverse() : edges[h >> 1]!.line).slice(0, -1));
    if (area(shape) > 60) out.push(round.map((h) => h >> 1)); // the outside of town comes out clockwise
  }
  return out;
}

/** The edges as one closed line, or null if they don't make a single loop. */
function trace(edges: Edge[], ring: ReadonlySet<number>): Point[] | null {
  const meets = new Map<number, number[]>();
  for (const e of ring) for (const node of [edges[e]!.from, edges[e]!.to]) meets.set(node, [...(meets.get(node) ?? []), e]);
  for (const list of meets.values()) if (list.length !== 2) return null;
  const first = ring.values().next().value!;
  const line: Point[] = [];
  let e = first;
  let node = edges[e]!.from;
  let used = 0;
  do {
    const edge = edges[e]!;
    const forward = edge.from === node;
    line.push(...(forward ? edge.line : [...edge.line].reverse()).slice(0, -1));
    node = forward ? edge.to : edge.from;
    const pair = meets.get(node)!;
    e = pair[0] === e ? pair[1]! : pair[0]!;
    used++;
  } while (e !== first && used <= ring.size);
  return used === ring.size ? line : null;
}

/**
 * Closed lines along real streets, each about the right length for a lap. One search spreads out
 * over the whole town, and then there's one more for each of the `sights`, which starts from the
 * blocks beside it: a railway is often right on the edge of town. One is after as much `main` street
 * as it can get, and the last is after corners, or a town on a grid would only ever go round the block.
 */
export function everyLap(ways: Way[], sights: Array<(x: number, y: number) => boolean> = [], main: (x: number, y: number, way: Way) => number = () => 0, reach = 700): Point[][] {
  const edges = network(ways, reach);
  const faces = blocks(edges);
  const beside = new Map<number, number[]>();
  faces.forEach((round, f) => round.forEach((e) => beside.set(e, [...(beside.get(e) ?? []), f])));

  interface Clump {
    faces: number[];
    ring: Set<number>;
    length: number;
  }
  const around = (list: number[]): Clump => {
    const ring = new Set<number>();
    for (const f of list) for (const e of faces[f]!) if (!ring.delete(e)) ring.add(e);
    return { faces: list, ring, length: [...ring].reduce((t, e) => t + edges[e]!.length, 0) };
  };
  const found = new Map<string, Point[]>();
  const search = (from: number[], kept: number, pull: (c: Clump) => number) => {
    let clumps = from.map((f) => around([f]));
    const seen = new Set(clumps.map((c) => c.faces.join()));
    for (let size = 1; size <= 18 && clumps.length; size++) {
      const next: Clump[] = [];
      const good: Clump[] = [];
      for (const clump of clumps) {
        const line = trace(edges, clump.ring);
        if (!line) continue;
        good.push(clump);
        if (clump.length > SHORTEST && clump.length < LONGEST) found.set(clump.faces.join(), line);
      }
      for (const clump of good) {
        for (const e of clump.ring) {
          for (const f of beside.get(e)!) {
            if (clump.faces.includes(f)) continue;
            const list = [...clump.faces, f].sort((a, b) => a - b);
            const key = list.join();
            if (seen.has(key)) continue;
            seen.add(key);
            const grown = around(list);
            if (grown.length < LONGEST * 1.2) next.push(grown);
          }
        }
      }
      // Prefer the ones nearly long enough, whatever shape they are.
      const off = new Map(next.map((c) => [c, Math.abs(c.length - 1350) - pull(c)]));
      clumps = next.sort((a, b) => off.get(a)! - off.get(b)! || (a.faces.join() < b.faces.join() ? -1 : 1)).slice(0, kept);
    }
  };
  search(faces.map((_, f) => f), KEPT, () => 0);
  for (const near of sights) {
    const close = edges.map((e) => [...walk(e.line, 12)].filter(([x, y]) => near(x, y)).length * 12);
    const from = faces.flatMap((round, f) => (round.some((e) => close[e]) ? [f] : []));
    search(from, KEPT / 5, (c) => 3 * Math.min(200, [...c.ring].reduce((t, e) => t + close[e]!, 0)));
  }
  const under = new Underfoot(ways);
  const grand = edges.map((e) => {
    const steps = [...walk(e.line, 12)].map(([x, y]) => { const way = under.at(x, y); return way ? main(x, y, way) : 0; });
    return (e.length * steps.reduce((t, v) => t + v, 0)) / (steps.length || 1);
  });
  search(faces.flatMap((round, f) => (round.some((e) => grand[e]! > 20) ? [f] : [])), KEPT, (c) => 1.5 * [...c.ring].reduce((t, e) => t + grand[e]!, 0));
  // How far you turn at each junction and along each street. Once round is 2π, and the rest is left and right.
  const bends = edges.map(({ line }) => turning(line));
  const leaving = edges.map(({ line }) => [heading(line), heading([...line].reverse())]);
  const twist = (c: Clump): number => {
    const met = new Map<number, number>(); // the way we left each junction
    let turned = 0;
    for (const e of c.ring) {
      turned += bends[e]!;
      for (const [k, node] of [edges[e]!.from, edges[e]!.to].entries()) {
        const [out, other] = [leaving[e]![k]!, met.get(node)];
        if (other === undefined) met.set(node, out);
        else turned += sharp(Math.PI - Math.abs(turn(out - other)));
      }
    }
    return clamp(turned - Math.PI * 2, 0, 14);
  };
  search(faces.map((_, f) => f), KEPT, (c) => 45 * twist(c));
  search(faces.flatMap((round, f) => (round.some((e) => grand[e]! > 20) ? [f] : [])), KEPT / 2, (c) => 45 * twist(c) + [...c.ring].reduce((t, e) => t + grand[e]!, 0));
  return [...found.values()];
}

const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const sharp = (a: number) => (a > 0.35 ? a : 0); // anything less isn't a corner

/** Which way a line sets off. */
function heading(line: Point[]): number {
  const [a, b] = [line[0]!, line.find((p) => Math.hypot(p[0] - line[0]![0], p[1] - line[0]![1]) > 12) ?? line[line.length - 1]!];
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

/** All the turning there is along a line, whichever way, in radians. */
function turning(line: Point[]): number {
  const steps = [...walk(line, 14)];
  return steps.reduce((t, [, , h], i) => (i ? t + sharp(Math.abs(turn(h - steps[i - 1]![2]))) : t), 0);
}

const LEAST = 1000; // metres of a sprint
const MOST = 2600;
const PIECE = 250; // long roads are cut up this fine, so a sprint can start part of the way along
const STARTS = 60;

/**
 * Lines from one place to another, for a town with nothing to go round. They're the quickest way
 * between two spots a long way apart, or the way that keeps to `main` streets. `each` is
 * how many to keep from each start.
 */
export function everySprint(ways: Way[], main: (x: number, y: number, way: Way) => number, each = 24, reach = 960): Point[][] {
  let extra = 0;
  const under = new Underfoot(ways);
  const edges = network(ways, reach, true).flatMap((edge) => {
    const pieces: Edge[] = [];
    let line = [edge.line[0]!];
    let from = edge.from;
    const cut = (to: number) => {
      pieces.push({ from, to, line, length: lengthOf(line) });
      line = [line[line.length - 1]!];
      from = to;
    };
    const parts = Math.ceil(edge.length / PIECE);
    let along = 0;
    for (let i = 1; i < edge.line.length; i++) {
      const [a, b] = [edge.line[i - 1]!, edge.line[i]!];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      while (pieces.length + 1 < parts && along + long > ((pieces.length + 1) * edge.length) / parts) {
        const t = (((pieces.length + 1) * edge.length) / parts - along) / long;
        line.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        cut(--extra);
      }
      line.push(b);
      along += long;
    }
    cut(edge.to);
    return pieces;
  }).map((edge) => {
    const steps = [...walk(edge.line, 12)].map(([x, y]) => { const way = under.at(x, y); return way ? main(x, y, way) : 0; });
    return { ...edge, grand: steps.reduce((t, v) => t + v, 0) / (steps.length || 1) };
  });
  const heads = new Map<number, number[]>();
  edges.forEach(({ from, to }, e) => { for (const n of [from, to]) heads.set(n, [...(heads.get(n) ?? []), e]); });
  const best = (n: number) => Math.max(...heads.get(n)!.map((e) => edges[e]!.grand));
  const starts = [...heads.keys()].sort((a, b) => best(b) - best(a) || a - b).slice(0, STARTS);
  const out: Point[][] = [];
  for (const keen of [0, 0.6]) {
    for (const start of starts) {
      const known = new Map<number, { cost: number; length: number; grand: number; by: number; done: boolean }>([[start, { cost: 0, length: 0, grand: 0, by: -1, done: false }]]);
      const queue = new Set([start]);
      while (queue.size) {
        let n = start;
        let least = Infinity;
        for (const k of queue) if (known.get(k)!.cost < least) [n, least] = [k, known.get(k)!.cost];
        queue.delete(n);
        const here = known.get(n)!;
        here.done = true;
        for (const e of heads.get(n)!) {
          const { from, to, length, grand } = edges[e]!;
          const other = from === n ? to : from;
          const cost = here.cost + length * (1 - keen * grand);
          const had = known.get(other);
          if (had?.done || (had && had.cost <= cost) || here.length + length > MOST) continue;
          known.set(other, { cost, length: here.length + length, grand: here.grand + length * grand, by: e, done: false });
          queue.add(other);
        }
      }
      const ends = [...known].filter(([, k]) => k.length > LEAST).sort((a, b) => b[1].grand + b[1].length / 2 - a[1].grand - a[1].length / 2 || a[0] - b[0]);
      for (const [end] of ends.slice(0, each)) {
        const line: Point[] = [];
        for (let n = end; n !== start; ) {
          const edge = edges[known.get(n)!.by]!;
          const back = edge.to === n;
          line.push(...(back ? [...edge.line].reverse() : edge.line).slice(0, -1));
          n = back ? edge.from : edge.to;
          if (n === start) line.push((back ? edge.line[0] : edge.line[edge.line.length - 1])!);
        }
        out.push(line.reverse());
      }
    }
  }
  return out;
}
