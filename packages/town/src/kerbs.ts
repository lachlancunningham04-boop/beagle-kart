// Hardly any street on the map says how wide it is. The buildings do: measure between the shop
// fronts, take off the footpaths, and what's left is the road.

import { clamp } from "./geo";
import { Mask } from "./mask";
import { onFoot, paved, widthOf } from "./streets";
import type { Facts, Point, Way } from "./types";

const LOOK = 6; // metres between one measurement and the next
const REACH = 18; // how far out to look for a wall
const PATH = 3.1; // footpath between a wall and the kerb
const KERB = 1.7; // from the middle of a footpath on the map to the kerb beside it
const CELL = 2;

// The widest each sort gets out among the houses, where nothing stands close enough to measure.
const MOST: Record<string, number> = { primary: 13, secondary: 12, tertiary: 11, residential: 9, unclassified: 9, living_street: 8 };
const MAIN = 22; // and anywhere there are shops, angle parking and all
const MALL = 16;

/** The same ways, with a width on every street and mall that hasn't got one. */
export function kerbed(facts: Facts): Way[] {
  const { ways, outlines, dots } = facts;
  const built = new Mask([-1100, -1100, 1100, 1100], 1);
  for (const { shape } of outlines) built.fill([shape]);
  const shops = new Mask([-1100, -1100, 1100, 1100], 4);
  for (const { tags, at } of dots) if (tags.shop || /^(restaurant|cafe|fast_food|pub|bar|bank|pharmacy)$/.test(tags.amenity ?? "")) shops.disc(...at, 26);
  const key = (x: number, y: number) => Math.floor(x / CELL) * 100003 + Math.floor(y / CELL);
  const lines = new Map<number, Array<{ way: Way; along: number }>>();
  for (const way of ways) {
    if (!way.tags.highway || way.tags.area === "yes" || way.tags.tunnel) continue;
    for (const [x, y, along] of steps(way.line, 1)) {
      const k = key(x, y);
      const list = lines.get(k);
      if (!list) lines.set(k, [{ way, along }]);
      else if (!list.some((l) => l.way === way)) list.push({ way, along });
    }
  }

  return ways.map((way) => {
    const { highway = "", width = "", bridge } = way.tags;
    const mall = highway === "pedestrian" && way.tags.area !== "yes";
    if (Number.parseFloat(width) > 0 || bridge || !(mall || (paved(way) && highway in MOST))) return way;
    const spots = [...steps(way.line, LOOK)];
    const sides = [1, -1].map((side) => {
      const found = spots.flatMap(([x, y, along]) => {
        const [ox, oy] = [-Math.sin(along) * side, Math.cos(along) * side];
        for (let d = 1.5; d < REACH; d += 0.5) {
          const [px, py] = [x + ox * d, y + oy * d];
          if (built.at(px, py)) return [d - (mall ? 0.6 : PATH)];
          const beside = lines.get(key(px, py))?.find((l) => l.way !== way && Math.abs(Math.sin(l.along - along)) < 0.3 && !l.way.nodes.some((n) => way.nodes.includes(n)));
          if (beside) return [onFoot(beside.way) ? (mall ? d : d - KERB) : d / 2 - 0.6]; // the other half of a divided road
        }
        return [];
      });
      // One porch sticking out doesn't make it a narrow street, but a row of them does.
      return found.length < spots.length * 0.35 ? Infinity : found.sort((a, b) => a - b)[Math.floor(found.length * 0.2)]!;
    });
    const half = Math.min(...sides);
    if (half === Infinity) return way;
    const busy = spots.filter(([x, y]) => shops.at(x, y)).length > spots.length * 0.4;
    const most = mall ? MALL : busy ? MAIN : MOST[highway]!;
    const usual = widthOf(way);
    const wide = clamp(half * 2, usual, Math.max(usual, most));
    return { ...way, tags: { ...way.tags, width: wide.toFixed(1) } };
  });
}

function* steps(line: readonly Point[], every: number): Generator<[x: number, y: number, along: number]> {
  let left = every / 2;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const along = Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (; left < long; left += every) yield [a[0] + ((b[0] - a[0]) * left) / long, a[1] + ((b[1] - a[1]) * left) / long, along];
    left -= long;
  }
}
