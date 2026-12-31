// The water's edge, as lines: marching squares over the distance to the sea.

import { lengthOf, simplify } from "./geo";
import type { Site } from "./site";
import type { Box, Point } from "./types";

const CELL = 4;

export interface Shores {
  beach: Point[][];
  stone: Point[][];
}

export function shores(site: Site): Shores {
  const out: Shores = { beach: [], stone: [] };
  if (!site.survey.sea) return out;
  for (const line of contour(site.box, site.survey.seaward)) {
    let run: Point[] = [];
    let sandy: boolean | null = null;
    const end = () => {
      if (run.length > 1 && lengthOf(run) > 6) out[sandy ? "beach" : "stone"].push(simplify(run, 0.8));
    };
    for (const p of line) {
      const now = site.beach.near(...p, 16);
      if (sandy !== null && now !== sandy) {
        run.push(p);
        end();
        run = [];
      }
      sandy = now;
      run.push(p);
    }
    end();
  }
  return out;
}

/** Where `out` goes from below 0 to above it, as lines. */
export function contour(box: Box, value: (x: number, y: number) => number): Point[][] {
  const across = Math.round((box[2] - box[0]) / CELL) + 1;
  const down = Math.round((box[3] - box[1]) / CELL) + 1;
  const out = Float32Array.from({ length: across * down }, (_, k) => value(box[0] + (k % across) * CELL, box[1] + Math.floor(k / across) * CELL) || 0.01);
  // Every cut is named after the side of a square it is on, so the ends of two pieces match.
  const links = new Map<number, number[]>();
  const at = new Map<number, Point>();
  const cut = (i: number, j: number, up: 0 | 1): number | null => {
    const k = j * across + i;
    const [a, b] = [out[k]!, out[up ? k + across : k + 1]!];
    if (a > 0 === b > 0) return null;
    const t = a / (a - b);
    const name = k * 2 + up;
    at.set(name, [box[0] + (i + (up ? 0 : t)) * CELL, box[1] + (j + (up ? t : 0)) * CELL]);
    return name;
  };
  const join = (a: number, b: number) => {
    links.set(a, [...(links.get(a) ?? []), b]);
    links.set(b, [...(links.get(b) ?? []), a]);
  };
  for (let j = 0; j + 1 < down; j++) {
    for (let i = 0; i + 1 < across; i++) {
      const cuts = [cut(i, j, 0), cut(i + 1, j, 1), cut(i, j + 1, 0), cut(i, j, 1)].filter((c) => c !== null);
      for (let c = 0; c + 1 < cuts.length; c += 2) join(cuts[c]!, cuts[c + 1]!);
    }
  }
  const lines: Point[][] = [];
  const done = new Set<number>();
  // Open ends first, then whatever is left goes round in rings.
  for (const from of [...links.keys()].sort((a, b) => links.get(a)!.length - links.get(b)!.length)) {
    if (done.has(from)) continue;
    const line: Point[] = [];
    let here: number | undefined = from;
    while (here !== undefined) {
      done.add(here);
      line.push(at.get(here)!);
      const next: number | undefined = links.get(here)!.find((n) => !done.has(n));
      if (next === undefined && line.length > 2 && links.get(here)!.includes(from)) line.push(at.get(from)!);
      here = next;
    }
    if (line.length > 3) lines.push(line);
  }
  return lines;
}
