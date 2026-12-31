// The side of the street: the kerb, then grass, then a footpath. The map only has footpaths where
// somebody has gone and drawn them, so those are used first and the rest are worked out.

import { walk, holds, simplify } from "./geo";
import { Mask } from "./mask";
import { within, type Site } from "./site";
import { surfaceOf, widthOf } from "./streets";
import type { Building, Paint, Point, Way } from "./types";

export interface Footpaths {
  sides: Array<{ paint: Paint; line: readonly Point[]; width: number }>; // under the tar, and a bit wider
  paths: Array<{ paint: Paint; line: Point[]; width: number }>;
  strip: Point[]; // where the council would put a tree
}

const LIVED = 34; // metres from somebody's door, or nobody bothers

export function footpaths(site: Site, buildings: Building[], streets: Way[], ways: Way[]): Footpaths {
  const { survey, box, solid } = site;
  const { environment } = survey;
  const leafy = /coast|bush|tropics/.test(environment);
  const out: Footpaths = { sides: [], paths: [], strip: [] };

  const drawn = new Mask(box, 1);
  for (const w of ways) {
    if (w.tags.footway !== "sidewalk") continue;
    for (const run of within(w.line, box)) drawn.line(run, 1.5);
    out.paths.push(...clear(site, w.line, 3).map((line) => ({ paint: leafy ? "path" : "kerb", line, width: 1.7 }) as const));
  }
  const tar = new Mask(box, 1);
  for (const w of streets) for (const run of within(w.line, box)) tar.line(run, widthOf(w));
  const lived = new Mask(box, 4);
  for (const b of buildings) if (!/shed|garage|works/.test(b.kind)) for (const [x, y] of b.parts) lived.disc(x, y, LIVED);

  for (const way of streets) {
    const { highway = "", sidewalk = "", "sidewalk:both": both = "" } = way.tags;
    if (highway === "service") continue;
    const wide = widthOf(way);
    if (!leafy) {
      const dusty = environment === "outback" && !/primary|secondary|trunk/.test(highway);
      out.sides.push(dusty ? { paint: "dirt", line: way.line, width: wide + 2.6 } : { paint: "kerb", line: way.line, width: wide + 3.4 });
      continue;
    }
    const spots = [...walk(way.line, 5, 1)].filter(([x, y]) => holds(box, x, y));
    const beside = ([x, y, along]: readonly [number, number, number], side: number, far: number): Point => [x - Math.sin(along) * side * (wide / 2 + far), y + Math.cos(along) * side * (wide / 2 + far)];
    const share = (far: number) => spots.filter((s) => [1, -1].some((side) => solid.near(...beside(s, side, far), 0.6))).length / Math.max(1, spots.length);
    // No room for grass where the houses come right up to the street.
    if (spots.length < 3 || share(3.6) > 0.2 || /living_street|_link|motorway/.test(highway)) {
      out.sides.push({ paint: "kerb", line: way.line, width: wide + 3.4 });
      continue;
    }
    out.sides.push(/dirt|sand/.test(surfaceOf(way)) ? { paint: surfaceOf(way) as "dirt" | "sand", line: way.line, width: wide + 1.8 } : { paint: "kerb", line: way.line, width: wide + 0.8 });
    const far = share(6.4) > 0.2 ? 2.3 : 3.1;
    const quiet = /residential|unclassified/.test(highway);
    for (const side of [1, -1] as const) {
      const mapped = spots.filter((s) => drawn.near(...beside(s, side, 3), 3)).length > spots.length * 0.25;
      // A quiet street only gets one, and it's on the same side all the way along.
      const [x, y, along] = spots[0]!;
      const sunny = -Math.sin(along) * side * 0.6 + Math.cos(along) * side * 0.8 > 0;
      const none = /^(no|none|separate)$/.test(sidewalk || both) || (sidewalk === "left" && side < 0) || (sidewalk === "right" && side > 0);
      if (!mapped && !none && !/dirt|sand/.test(surfaceOf(way)) && (sunny || !quiet || /left|right|both|yes/.test(sidewalk || both)) && lived.at(x, y)) {
        const line = [...walk(way.line, 2.5, 0.1)].map((s) => beside(s, side, far));
        for (const run of clear(site, line, 3.4, (a, b) => !tar.near(a, b, 0.4) && !solid.near(a, b, 0.7))) out.paths.push({ paint: "path", line: run, width: 1.5 });
      }
      for (const [i, s] of spots.entries()) {
        const p = beside(s, side, far > 3 ? 1.5 : 1.2);
        if (i % 3 === 1 && lived.at(...p) && !tar.near(...p, 0.9) && !drawn.near(...p, 1)) out.strip.push(p);
      }
    }
  }
  return out;
}

/** The bits of a line that aren't under the lap or its fence, and where `ok` says so. */
function clear(site: Site, line: readonly Point[], room: number, ok: (x: number, y: number) => boolean = () => true): Point[][] {
  const out: Point[][] = [];
  for (const run of within(line, site.box)) {
    let now: Point[] = [];
    const end = () => {
      if (now.length > 2) out.push(simplify(now, 0.2));
      now = [];
    };
    for (const [x, y] of [...walk(run, 2.5, 0.1)]) site.gap(x, y).gap > room && ok(x, y) ? now.push([x, y]) : end();
    end();
  }
  return out;
}
