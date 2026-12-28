// Where the middle of town is, and which streets there everybody knows. Laps go along these
// first, and anything else that makes a lap good only counts after that.

import { clamp, ease } from "./geo";
import type { Dot, Point, Way } from "./types";

const ACROSS = 170; // metres from the middle of a knot of shops to its edge
const WHOLE = 330; // everything this close to the middle is downtown
const GONE = 850; // and nothing this far out is

/** How big a road each sort is, from 0 to 1. A highway is only any fun once it's lined with shops. */
const SORTS: Record<string, number> = {
  primary: 0.45, secondary: 0.45, tertiary: 0.4, pedestrian: 0.4, trunk: 0.3, living_street: 0.25, unclassified: 0.2, residential: 0.1,
};

/** What people call the street you'd meet somebody on. */
const GRAND =
  /\b(main|high|boulevard|boulevarde|blvd|esplanade|parade|promenade|broadway|strand|corso|mall|avenue|marine|ocean|beach|central|market|george|king|queen|elizabeth|collins|bourke|swanston|flinders|front|grand)\b|gran v[ií]a|rambla|^(calle mayor|plaza mayor|paseo|avenida|avenue|boulevard|via|corso)\b/i;

/** What a middle of town has and a shopping centre by the highway hasn't. */
const CIVIC = /^(townhall|post_office|bank|pub|theatre|cinema|library|courthouse)$/;

export interface Downtown {
  at: Point;
  /** How much of a main street this is, just here: 0 to 1. */
  main(x: number, y: number, way: Way | null): number;
}

/**
 * The busiest spot there is. A knot of shops `far` metres off has to be much bigger to win, and
 * shops on top of each other count once or twice, or every arcade would beat the street outside.
 */
export function heart(dots: Dot[], far: number): Point {
  const cells = new Map<string, number>();
  const spots = dots.flatMap(({ tags, at }) => {
    const cell = at.map((v) => Math.round(v / 25)).join();
    const full = cells.get(cell) ?? 0;
    cells.set(cell, full + 1);
    return full < 2 ? [{ at, worth: CIVIC.test(tags.amenity ?? "") ? 3 : 1 }] : [];
  });
  let best = 0;
  let middle: Point = [0, 0];
  for (const { at: [x, y] } of spots) {
    const close = spots.filter(({ at }) => Math.hypot(at[0] - x, at[1] - y) < ACROSS);
    const total = close.reduce((t, p) => t + p.worth, 0);
    const pull = total * (1 - Math.hypot(x, y) / (far * 1.6));
    if (pull <= best) continue;
    best = pull;
    middle = [close.reduce((t, p) => t + p.at[0] * p.worth, 0) / total, close.reduce((t, p) => t + p.at[1] * p.worth, 0) / total];
  }
  return middle;
}

export function downtownOf(dots: Dot[], shops: Point[]): Downtown {
  const at = heart(dots, 900);
  const near = new Map<string, number>();
  const beside = (x: number, y: number) => {
    const [i, j] = [Math.round(x / 10), Math.round(y / 10)];
    const key = `${i},${j}`;
    let count = near.get(key);
    if (count === undefined) near.set(key, (count = shops.filter((p) => Math.hypot(p[0] - i * 10, p[1] - j * 10) < 45).length));
    return count;
  };
  return {
    at,
    main(x, y, way) {
      const sort = SORTS[way?.tags.highway?.replace("_link", "") ?? ""];
      if (!sort) return 0;
      const known = GRAND.test(way!.tags.name ?? "") ? 0.2 : 0;
      const middle = 1 - ease(WHOLE, GONE, Math.hypot(x - at[0], y - at[1]));
      return clamp(sort + known + 0.4 * clamp(beside(x, y) / 6, 0, 1), 0, 1) * middle;
    },
  };
}
