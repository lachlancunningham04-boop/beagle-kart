// What goes in the model of the town, picked out in the worker. Drawing it is in model.ts.

import type { Facts, Point } from "@beagle/town";

export const REACH = 620; // metres from the middle to the edge of the table

export interface Model {
  blocks: Array<{ shape: Point[]; high: number; paint: number }>;
  ground: Array<{ paint: string; rings: Point[][] }>;
  streets: Array<{ line: Point[]; wide: number }>;
  names: Array<{ name: string; at: Point }>;
}

const FILLS: Array<[kind: RegExp, paint: string]> = [
  [/^(land_use:(park|recreation_ground|pitch|golf_course|garden|grass|nature_reserve)|land:(wood|forest|scrub|grass))$/, "#8edb74"],
  [/^land:(beach|sand)$/, "#ffe9b4"],
  [/^water:(?!swimming_pool)/, "#6fd3f0"],
];
const WIDE: Record<string, number> = { motorway: 16, trunk: 14, primary: 13, secondary: 12, tertiary: 10, residential: 8, unclassified: 8, living_street: 7, pedestrian: 6, service: 4 };

/** Just enough of the facts to make one, small enough to post across from the worker. */
export function modelOf({ outlines, areas, ways, famous = [] }: Facts): Model {
  const near = ([x, y]: Point) => Math.hypot(x, y) < REACH;
  const tall = (o: { height: number; floors: number }) => (o.floors ? o.floors * 3.1 + 1 : o.height);
  const blocks = outlines.filter((o) => near(o.shape[0]!) && o.kind !== "roof").flatMap((o) => {
    const paint = /^(apartments|hotel|residential|dormitory)$/.test(o.kind) ? 1 : /^(retail|commercial|office|supermarket|kiosk)$/.test(o.kind) ? 2 : /^(industrial|warehouse|factory|hangar)$/.test(o.kind) ? 3 : 0;
    const top = Math.max(0, ...(o.pieces ?? []).map(tall));
    // The map gives a tower's height to whatever it stands on as well.
    const own = tall(o) || 4.5;
    return [{ shape: o.shape, high: top && own >= top ? Math.min(own, 10) : own, paint }, ...(o.pieces ?? []).filter((p) => tall(p) > 6).map((p) => ({ shape: p.shape, high: tall(p), paint }))];
  });
  return {
    blocks,
    ground: FILLS.flatMap(([kind, paint]) => areas.filter((a) => kind.test(a.kind)).map(({ rings }) => ({ paint, rings }))),
    streets: ways.flatMap(({ tags, line }) => (WIDE[tags.highway ?? ""] && !tags.tunnel ? [{ line, wide: WIDE[tags.highway!]! }] : [])),
    names: famous.filter(({ at }) => near(at)).slice(0, 7).map(({ name, at }) => ({ name, at })),
  };
}
