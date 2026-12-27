// Reads the raw facts for what matters to a race: where the water is, where the shops are and
// which laps are any good. One survey does for every lap somebody might pick.

import { clamp, makeGrid, readGrid } from "./geo";
import { environmentOf } from "./environment";
import { bestLaps, type Lap, type Sights } from "./lap";
import { Mask } from "./mask";
import { everyLap } from "./streets";
import type { Box, Environment, Facts, Grid, Point } from "./types";

export const EDGE = 1080; // how far the land goes each way, on whole squares of the far grid
const WHOLE: Box = [-1100, -1100, 1100, 1100];

const SELLS = /^(restaurant|cafe|fast_food|pub|bar|ice_cream|bank|pharmacy|post_office|cinema|theatre|veterinary|ferry_terminal|community_centre|library|police|fuel)$/;

export interface Shop {
  at: Point;
  sells: string; // the kind of shop. Never its name
}

export interface Survey {
  facts: Facts;
  environment: Environment;
  shops: Shop[];
  sea: boolean; // whether there is any
  water: Mask; // salt or fresh
  seaward(x: number, y: number): number; // metres out from the waterline, below 0 on land
  land(x: number, y: number): number; // smoothed, above the sea
  laps: Lap[]; // the best first
}

export function survey(facts: Facts, id: string): Survey {
  const land = lieOfTheLand(facts);
  const wet = facts.areas.filter((a) => a.kind.startsWith("water:") && !/swimming_pool|wastewater|fountain/.test(a.kind));
  const salt = new Mask(WHOLE, 2);
  for (const a of wet) if (/:(ocean|sea|bay|strait)$/.test(a.kind)) salt.fill(a.rings);
  const sea = salt.on.includes(1);
  // A harbour or a river mouth is often its own shape, joined on to the sea at sea level.
  if (sea) for (const a of wet) if (level(a.rings[0]!, land) < 1.5) salt.fill(a.rings);
  const water = new Mask(WHOLE, 2);
  for (const a of wet) water.fill(a.rings);
  water.on.forEach((v, i) => { if (!v && salt.on[i]) water.on[i] = 1; });

  const shops = facts.dots.flatMap(({ tags, at }): Shop[] => {
    if (tags.shop && tags.shop !== "vacant") return [{ at, sells: tags.shop }];
    if (SELLS.test(tags.amenity ?? "")) return [{ at, sells: tags.amenity! }];
    if (/^(hotel|museum|gallery)$/.test(tags.tourism ?? "")) return [{ at, sells: tags.tourism! }];
    return [];
  });
  const busy = new Mask(WHOLE, 2);
  for (const { at } of shops) busy.disc(...at, 28);
  const built = new Mask(WHOLE, 2);
  for (const { shape } of facts.outlines) built.fill([shape]);
  const sights: Sights = {
    shops: shops.map((p) => p.at),
    busy: (x, y) => busy.at(x, y),
    built: (x, y) => built.at(x, y),
    water: (x, y) => water.at(x, y),
    wet: sea,
    height: land,
  };
  return { facts, environment: environmentOf(facts, sea), shops, sea, water, seaward: sea ? shoreline(salt) : () => -Infinity, land, laps: bestLaps(everyLap(facts.ways), sights, facts.name, id) };
}

/** The middling height round the edge of something. */
function level(ring: Point[], land: Survey["land"]): number {
  const ups = ring.filter(([x, y]) => Math.max(Math.abs(x), Math.abs(y)) < 1000).map((p) => land(...p)).sort((a, b) => a - b);
  return ups[ups.length >> 1] ?? Infinity;
}

/** Heights with the roofs and hedges the satellites saw ironed out of them. */
function lieOfTheLand({ height, coarse }: Facts): Survey["land"] {
  const cell = 10;
  const grid: Grid = makeGrid(WHOLE, cell, height);
  grid.up = blur(grid.up, grid.across, Math.max(6, coarse * 1.4) / cell);
  return (x, y) => readGrid(grid, clamp(x, WHOLE[0], WHOLE[2]), clamp(y, WHOLE[1], WHOLE[3]))!;
}

function blur(values: number[], across: number, spread: number): number[] {
  const reach = Math.ceil(spread * 2.5);
  const weights = Array.from({ length: reach * 2 + 1 }, (_, i) => Math.exp(-((i - reach) ** 2) / (2 * spread * spread)));
  const total = weights.reduce((a, b) => a + b, 0);
  const down = values.length / across;
  const pass = (from: number[], dx: number, dy: number) =>
    from.map((_, k) => {
      const [i, j] = [k % across, Math.floor(k / across)];
      let sum = 0;
      for (let d = -reach; d <= reach; d++) {
        sum += weights[d + reach]! * from[clamp(j + d * dy, 0, down - 1) * across + clamp(i + d * dx, 0, across - 1)]!;
      }
      return sum / total;
    });
  return pass(pass(values, 1, 0), 0, 1);
}

function shoreline(salt: Mask): Survey["seaward"] {
  const { across, down, cell, box } = salt;
  const [out, back] = [salt.distances(0), salt.distances(1)];
  const at = (i: number, j: number) => {
    const k = clamp(j, 0, down - 1) * across + clamp(i, 0, across - 1);
    return out[k]! - back[k]!;
  };
  return (x, y) => {
    const [u, v] = [(x - box[0]) / cell - 0.5, (y - box[1]) / cell - 0.5];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [a, b] = [u - i, v - j];
    return (1 - b) * ((1 - a) * at(i, j) + a * at(i + 1, j)) + b * ((1 - a) * at(i, j + 1) + a * at(i + 1, j + 1));
  };
}
