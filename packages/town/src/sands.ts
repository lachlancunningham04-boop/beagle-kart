// Racing along the beach. Nobody draws a road down there, so this makes one: along the hard sand
// a little way up from the water, and up to the streets wherever there's a way through.

import { away, lengthOf, walk } from "./geo";
import { Mask } from "./mask";
import { contour } from "./shore";
import { OFF_LIMITS } from "./streets";
import type { Box, Facts, Point, Way } from "./types";

const REACH = 690; // metres from the middle of town, same as the laps
const WHOLE: Box = [-1100, -1100, 1100, 1100];
const BACK = 17; // up from the water's edge to the middle of the track
const WIDE = 15; // plenty of room to get past somebody
const GAP = 9; // and through the dunes
const STEP = 6;
const LEAST = 110; // anything shorter is over before you've noticed
const CLIMB = 190; // the furthest it is up to a street
const DOORS = 60; // metres of beach between one way up and the next
const FIRST = -100001; // nodes of our own, well clear of the ones for short cuts

/** Whether anything on the map says it's sand. */
export const sandy = (kind: string) => /^land:(beach|sand)$/.test(kind);

/** The beach as a mask, however the map has it. */
export function beachOf(facts: Facts, box: Box): Mask {
  const beach = new Mask(box, 2);
  for (const a of facts.areas) if (sandy(a.kind)) beach.fill(a.rings);
  for (const w of facts.ways) if (w.tags.natural === "beach") beach.fill([w.line]);
  return beach;
}

/** Our own ways along the beach, and the `streets` with a crossing wherever one of those goes over them. */
export function alongTheSand(facts: Facts, streets: Way[], seaward: (x: number, y: number) => number, water: Mask, built: Mask): { sand: Way[]; streets: Way[] } {
  const sand = beachOf(facts, WHOLE);
  if (!sand.on.includes(1)) return { sand: [], streets };
  const shut = new Mask(WHOLE, 2);
  for (const a of facts.areas) if (OFF_LIMITS.test(a.kind)) shut.fill(a.rings);
  for (const w of facts.ways) {
    if (/^(swimming_pool|pitch|playground|track|golf_course|sports_centre)$/.test(w.tags.leisure ?? "")) shut.fill([w.line]);
    if (w.tags.railway && !w.tags.tunnel) shut.line(w.line, 14);
  }
  const dry = (x: number, y: number) => sand.at(x, y) && !water.near(x, y, 9) && !built.near(x, y, WIDE / 2 + 2) && !shut.at(x, y);

  const runs = contour([-REACH, -REACH, REACH, REACH], (x, y) => seaward(x, y) + BACK).flatMap((line) => {
    const spots = [...walk(line, STEP)].map(([x, y]): Point => [x, y]);
    // The waves go in and out of every little bay. A kart goes straight past them.
    const eased = spots.map((_, i): Point => {
      const near = spots.slice(Math.max(0, i - 5), i + 6);
      return [near.reduce((t, p) => t + p[0], 0) / near.length, near.reduce((t, p) => t + p[1], 0) / near.length];
    });
    const out: Point[][] = [[]];
    for (const p of eased) dry(...p) ? out.at(-1)!.push(p) : out.at(-1)!.length && out.push([]);
    return out.filter((run) => run.length * STEP > LEAST);
  });
  const doors = doorsOf(streets);
  let next = FIRST;
  const ways: Way[] = [];
  let town = streets;
  for (const run of runs) {
    // Every way up off the sand, the shortest first.
    const ups = [...doors].flatMap(([node, { at: p, to }]) => {
      let [at, long] = [0, Infinity];
      run.forEach((q, i) => {
        const far = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (far < long) [at, long] = [i, far];
      });
      if (long < 12 || long > CLIMB) return [];
      // Best of all is straight across the promenade from a street or a path that comes down to it.
      const [dx, dy] = [run[at]![0] - p[0], run[at]![1] - p[1]];
      const straight = to.some(([x, y]) => (x - p[0]) * dx + (y - p[1]) * dy < -0.6 * long * Math.hypot(x - p[0], y - p[1]));
      return [{ node, p, at, cost: long + (straight ? 0 : 50 + 4 * Math.max(0, 32 - long)) }];
    }).sort((a, b) => a.cost - b.cost);
    const taken: Array<{ node: number; at: number; line: Point[] }> = [];
    for (const { node, p, at } of ups) {
      if (taken.some((t) => t.node === node || Math.abs(t.at - at) * STEP < DOORS)) continue;
      const line = [p, run[at]!];
      const spots = [...walk(line, 3, 0)];
      const clear = spots.every(([x, y]) => !built.near(x, y, 5) && !water.near(x, y, 6) && !shut.at(x, y));
      if (clear && taken.every((t) => away(...p, t.line) > 25)) taken.push({ node, at, line });
    }
    if (taken.length < 2) continue;
    taken.sort((a, b) => a.at - b.at);
    const [from, to] = [taken[0]!.at, taken.at(-1)!.at];
    const line = run.slice(from, to + 1);
    if (lengthOf(line) < LEAST) continue;
    const nodes = line.map(() => next--);
    ways.push({ tags: { highway: "path", surface: "sand", beach: "yes", width: `${WIDE}` }, nodes, line });
    for (const up of taken) {
      const over = crossings(town, up.line as [Point, Point], () => next--);
      town = over.ways;
      ways.push({ tags: { highway: "path", surface: "sand", beach: "yes", width: `${GAP}` }, nodes: [up.node, ...over.nodes, nodes[up.at - from]!], line: [up.line[0]!, ...over.at, up.line[1]!] });
    }
  }
  return { sand: ways, streets: town };
}

/** Puts a node in everything the line from `a` to `b` goes across, so you can turn off there. */
function crossings(ways: Way[], [a, b]: [Point, Point], node: () => number): { ways: Way[]; nodes: number[]; at: Point[] } {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const met: Array<{ t: number; node: number; at: Point }> = [];
  const out = ways.map((way) => {
    const [line, nodes]: [Point[], number[]] = [[way.line[0]!], [way.nodes[0]!]];
    for (let i = 1; i < way.line.length; i++) {
      const [p, q] = [way.line[i - 1]!, way.line[i]!];
      const [ex, ey] = [q[0] - p[0], q[1] - p[1]];
      const cross = dx * ey - dy * ex;
      const t = ((p[0] - a[0]) * ey - (p[1] - a[1]) * ex) / cross;
      const u = ((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / cross;
      if (t > 0.01 && t < 0.99 && u > 0 && u < 1) {
        const [n, at]: [number, Point] = [node(), [a[0] + dx * t, a[1] + dy * t]];
        met.push({ t, node: n, at });
        line.push(at);
        nodes.push(n);
      }
      line.push(q);
      nodes.push(way.nodes[i]!);
    }
    return line.length > way.line.length ? { ...way, line, nodes } : way;
  });
  met.sort((m, n) => m.t - n.t);
  return { ways: out, nodes: met.map((m) => m.node), at: met.map((m) => m.at) };
}

interface Door {
  at: Point;
  to: Point[]; // where you can go from there
}

/** Everywhere to turn off a street or a path, as long as it isn't cut off from the rest of town. */
function doorsOf(streets: Way[]): Map<number, Door> {
  const doors = new Map<number, Door>();
  const links = new Map<number, number[]>();
  for (const { nodes, line } of streets) {
    nodes.forEach((n, i) => {
      if (Math.hypot(...line[i]!) > REACH) return;
      const door = doors.get(n) ?? { at: line[i]!, to: [] };
      doors.set(n, door);
      for (const k of [i - 1, i + 1]) {
        if (!line[k]) continue;
        door.to.push(line[k]!);
        links.set(n, [...(links.get(n) ?? []), nodes[k]!]);
      }
    });
  }
  let most = new Set<number>();
  const seen = new Set<number>();
  for (const start of doors.keys()) {
    if (seen.has(start)) continue;
    const found = new Set([start]);
    for (const n of found) for (const other of links.get(n) ?? []) if (doors.has(other)) found.add(other);
    for (const n of found) seen.add(n);
    if (found.size > most.size) most = found;
  }
  return new Map([...doors].filter(([n]) => most.has(n)));
}
