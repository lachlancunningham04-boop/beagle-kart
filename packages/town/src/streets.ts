// Every lap a town has to offer. Streets cut a town into blocks, and going round any clump of
// blocks that touch is a lap, so this grows clumps outwards from every block.

import { area, lengthOf, walk } from "./geo";
import { Mask } from "./mask";
import type { Point, Surface, Way } from "./types";

const DRIVEN = new Set(["primary", "secondary", "tertiary", "unclassified", "residential", "living_street"]);
const SHORTEST = 850;
const LONGEST = 1750;
const KEPT = 350; // clumps carried on from each size to the next

export const WIDTHS: Record<string, number> = {
  motorway: 11, trunk: 10, primary: 9, secondary: 8.5, tertiary: 8, residential: 7, unclassified: 7, living_street: 6.5, service: 4.6,
};

/** Anything with tarmac on it that shows from above. */
export const paved = ({ tags }: Way) => tags.highway! in WIDTHS && !/yes|building_passage/.test(tags.tunnel ?? "") && tags.area !== "yes";

/** Shops open on to these. Nobody puts a shop window on a driveway or a back lane. */
export const fronted = (way: Way) => way.tags.highway === "pedestrian" ? way.tags.area !== "yes" : paved(way) && !/service|motorway/.test(way.tags.highway!);

export const widthOf = ({ tags }: Way) => WIDTHS[tags.highway!] ?? 5;

/** What the map says a street is made of. Most of them don't say, and most of those are asphalt. */
export function surfaceOf({ tags: { surface = "" } }: Way): Surface {
  if (/^concrete/.test(surface)) return "concrete";
  if (/cobble|^sett|^paving_stones|^brick/.test(surface)) return "setts";
  if (/^(unpaved|dirt|earth|ground|sand|mud|clay|gravel|fine_gravel|compacted|pebblestone)$/.test(surface)) return "dirt";
  return "asphalt";
}

/** Whether a kart could race along it. A back lane will do, but not somebody's driveway. */
const driven = (way: Way) => {
  const { highway, service, access } = way.tags;
  if (!paved(way) || access === "private" || access === "no") return false;
  return DRIVEN.has(highway!) || (highway === "service" && (service === undefined || service === "alley"));
};

/**
 * Streets, plus the walks and bike paths wide enough apart from them to be worth racing: that is
 * how a lap gets through a park or along a foreshore. A footpath beside a street is not one.
 */
export function raceable(ways: Way[]): Way[] {
  const streets = ways.filter(driven);
  const beside = new Mask([-1000, -1000, 1000, 1000], 4);
  for (const { line } of streets) beside.line(line, 24);
  const walks = ways.filter(({ tags, line }) => {
    if (!/^(cycleway|pedestrian|footway|path)$/.test(tags.highway ?? "") || /private|no/.test(tags.access ?? "")) return false;
    if (tags.tunnel || tags.bridge || tags.area === "yes" || /sidewalk|crossing/.test(tags.footway ?? "")) return false;
    const spots = [...walk(line, 5)];
    return spots.length < 5 || spots.filter(([x, y]) => beside.at(x, y)).length < spots.length * 0.4;
  });
  // A zebra crossing only matters where it's how you get to one of those.
  const ends = new Set(walks.flatMap((w) => (lengthOf(w.line) > 40 ? w.nodes : [])));
  const zebras = ways.filter(({ tags, nodes }) => tags.footway === "crossing" && nodes.some((n) => ends.has(n)));
  return [...streets, ...walks, ...zebras];
}

interface Edge {
  from: number;
  to: number;
  line: Point[];
  length: number;
}

/** Junctions and the streets between them, with every dead end trimmed off. */
function network(ways: Way[], reach: number): Edge[] {
  const at = new Map<number, Point>();
  const links = new Map<number, Set<number>>();
  const link = (a: number, b: number) => links.set(a, (links.get(a) ?? new Set()).add(b));
  for (const way of raceable(ways)) {
    way.nodes.forEach((n, i) => at.set(n, way.line[i]!));
    for (let i = 1; i < way.nodes.length; i++) {
      const [a, b] = [way.nodes[i - 1]!, way.nodes[i]!];
      if (a === b || ![a, b].every((n) => Math.hypot(...at.get(n)!) < reach)) continue;
      link(a, b);
      link(b, a);
    }
  }
  const ends = [...links.keys()].filter((n) => links.get(n)!.size === 1);
  for (let n = ends.pop(); n !== undefined; n = ends.pop()) {
    for (const other of links.get(n) ?? []) {
      links.get(other)!.delete(n);
      if (links.get(other)!.size === 1) ends.push(other);
    }
    links.delete(n);
  }
  const edges: Edge[] = [];
  for (const [n, next] of links) {
    if (next.size < 3) continue;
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
 * blocks beside it: a railway is often right on the edge of town.
 */
export function everyLap(ways: Way[], sights: Array<(x: number, y: number) => boolean> = [], reach = 700): Point[][] {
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
    for (let size = 1; size <= 14 && clumps.length; size++) {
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
      const off = new Map(next.map((c) => [c, Math.abs(c.length - 1250) - pull(c)]));
      clumps = next.sort((a, b) => off.get(a)! - off.get(b)! || (a.faces.join() < b.faces.join() ? -1 : 1)).slice(0, kept);
    }
  };
  search(faces.map((_, f) => f), KEPT, () => 0);
  for (const near of sights) {
    const close = edges.map((e) => [...walk(e.line, 12)].filter(([x, y]) => near(x, y)).length * 12);
    const from = faces.flatMap((round, f) => (round.some((e) => close[e]) ? [f] : []));
    search(from, KEPT / 5, (c) => 3 * Math.min(200, [...c.ring].reduce((t, e) => t + close[e]!, 0)));
  }
  return [...found.values()];
}
