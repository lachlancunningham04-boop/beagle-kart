// Creeks, rivers and drains: the ones the map draws as a line. Lakes and wide rivers are shapes
// already, and come with the rest of the land.

import { holds, round, simplify, walk } from "./geo";
import { Mask } from "./mask";
import type { Survey } from "./survey";
import type { Box, Point } from "./types";

export interface Creek {
  line: Point[];
  width: number;
  sort: "creek" | "dry" | "drain"; // a dry one only has water in it after a storm
}

const WIDE: Record<string, number> = { river: 9, canal: 7, stream: 3, drain: 2.4, ditch: 1.6 };

export function creeksOf({ facts, seaward, environment }: Survey, box: Box): Creek[] {
  const lines = facts.ways.filter((w) => w.tags.waterway! in WIDE && !w.tags.tunnel);
  if (!lines.length) return [];
  // The map often runs one straight through somebody's shop. It's in a pipe down there.
  const skip = new Mask(box, 2);
  for (const { shape } of facts.outlines) skip.fill([shape]);
  for (const a of facts.areas) if (/^(water:|land:riverbed)/.test(a.kind)) skip.fill(a.rings); // drawn already
  const parched = environment === "outback" || environment === "desert";
  return lines.flatMap(({ tags, line }): Creek[] => {
    const kind = tags.waterway!;
    const width = Math.min(18, Number.parseFloat(tags.width ?? "") || WIDE[kind]!);
    const sort = kind === "drain" || kind === "ditch" ? "drain" : tags.intermittent === "yes" || parched ? "dry" : "creek";
    return pieces(line, 4, (x, y) => (holds(box, x, y, 20) && !skip.at(x, y) && seaward(x, y) < 0 ? sort : null))
      .filter(({ line }) => line.length > 3)
      .map(({ line }) => ({ line: simplify(line, 0.4), width, sort }));
  });
}

/** Cuts a line up into the bits that are the same all along, leaving out any that are nothing. */
export function pieces<T>(line: readonly Point[], step: number, of: (x: number, y: number) => T | null): Array<{ line: Point[]; of: T }> {
  const out: Array<{ line: Point[]; of: T }> = [];
  let run: Point[] = [];
  let now: T | null = null;
  const end = () => {
    if (now !== null && run.length > 1) out.push({ line: run, of: now });
  };
  const spots: Point[] = [line[0]!, ...[...walk(line, step, step)].map(([x, y]): Point => [round(x, 2), round(y, 2)]), line[line.length - 1]!];
  for (const [i, p] of spots.entries()) {
    const what = of(...p);
    if (what === now) run.push(p);
    else {
      end();
      run = i ? [spots[i - 1]!, p] : [p]; // starts where the last one stopped
      now = what;
    }
  }
  end();
  return out;
}
