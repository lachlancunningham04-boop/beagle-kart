// Reads the raw facts for what matters to a race: where the water is, where the shops are and
// which laps are any good. One survey does for every lap somebody might pick.

import { zipped } from "./divided";
import { Flat, area, clamp, lengthOf, makeGrid, middle, readGrid } from "./geo";
import { downtownOf, type Downtown } from "./downtown";
import { environmentOf } from "./environment";
import { LANDMARKS, type Known } from "./icons";
import { bestLaps, named, type Landmark, type Lap, type Sights } from "./lap";
import { Mask } from "./mask";
import { shortCuts } from "./cuts";
import { alongTheSand } from "./sands";
import { kerbed } from "./kerbs";
import { bridged, crossings } from "./spans";
import { Underfoot, everyLap, everySprint, outdoors, raceable, roundabouts, subway } from "./streets";
import type { Box, Environment, Facts, Grid, Point, Way } from "./types";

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
  downtown: Downtown;
  laps: Lap[]; // the best first
}

export function survey(found: Facts, id: string): Survey {
  const facts = { ...found, ways: kerbed({ ...found, ways: zipped(found) }) };
  const land = lieOfTheLand(facts);
  const wet = facts.areas.filter((a) => a.kind.startsWith("water:") && !/swimming_pool|wastewater|fountain/.test(a.kind));
  const salt = new Mask(WHOLE, 2);
  for (const a of wet) if (/:(ocean|sea|bay|strait)$/.test(a.kind)) salt.fill(a.rings);
  const sea = salt.on.includes(1);
  // A harbour or a river mouth is often its own shape, joined on to the sea at sea level.
  if (sea) for (const a of wet) if (level(a.rings[0]!, land) < 1.5) salt.fill(a.rings);
  const water = new Mask(WHOLE, 2);
  for (const a of wet) water.fill(a.rings);
  for (const { tags, line } of facts.ways) if (/^(river|stream|canal)$/.test(tags.waterway ?? "") && !tags.tunnel && tags.intermittent !== "yes") water.line(line, 4);
  water.on.forEach((v, i) => { if (!v && salt.on[i]) water.on[i] = 1; });

  // Some are a dot on the map and some are drawn round.
  const round = facts.ways.flatMap(({ tags, line }) => (line.length > 3 && !tags.highway ? [{ tags, at: middle(line.slice(1)) }] : []));
  const shops = [...facts.dots, ...round].flatMap(({ tags, at }): Shop[] => {
    if (tags.shop && tags.shop !== "vacant") return [{ at, sells: tags.shop }];
    if (tags.craft) return [{ at, sells: "workshop" }];
    if (tags.office) return [{ at, sells: "office" }];
    if (SELLS.test(tags.amenity ?? "")) return [{ at, sells: tags.amenity! }];
    if (/^(hotel|museum|gallery)$/.test(tags.tourism ?? "")) return [{ at, sells: tags.tourism! }];
    return [];
  });
  const busy = new Mask(WHOLE, 2);
  for (const { at } of shops) busy.disc(...at, 28);
  const built = new Mask(WHOLE, 2);
  for (const { shape } of facts.outlines) built.fill([shape]);
  const seaward = sea ? shoreline(salt) : () => -Infinity;
  const downtown = downtownOf([...facts.dots, ...round].filter(({ tags }) => tags.shop || tags.office || SELLS.test(tags.amenity ?? "") || /^(townhall|courthouse)$/.test(tags.amenity ?? "")), shops.map((p) => p.at));
  const sights: Sights = {
    main: downtown.main,
    shops: shops.map((p) => p.at),
    busy: (x, y) => busy.at(x, y),
    built: (x, y) => built.at(x, y),
    water: (x, y) => water.at(x, y),
    wet: sea,
    height: land,
    down: "drain",
    ways: [],
    landmarks: [...(sea ? [{ what: "sea", worth: 9, near: (x: number, y: number) => seaward(x, y) > -90 }] : []), ...landmarks(facts, wet.filter((a) => !salt.at(...middle(a.rings[0]!))))],
  };
  let streets = outdoors(raceable(facts.ways, facts.areas), built);
  sights.landmarks.push(...levels(facts.ways, streets), ...icons(facts));
  let sand: Way[] = [];
  if (sea) ({ sand, streets } = alongTheSand(facts, streets, seaward, water, built));
  if (sand.length) {
    const track = new Mask(WHOLE, 4);
    for (const { line } of sand) track.line(line, 10);
    sights.landmarks.push({ what: "beach", worth: 12, ours: true, near: (x, y) => track.at(x, y) });
  }
  streets = [...streets, ...sand];
  const ways = [...streets, ...shortCuts(facts, streets, water, built)];
  sights.ways = ways;
  const environment = environmentOf(facts, sea);
  sights.down = environment === "snow" ? "ice" : environment === "outback" || environment === "desert" ? "mine" : shops.length > 90 ? "drain" : environment === "bush" ? "mine" : "cave";
  const { side = Infinity } = facts;
  const near = sights.landmarks.filter((l) => l.worth > 2).map((l) => l.near);
  const closed = side < 1200 ? everyLap(ways, near, downtown.main, side * 0.6) : [];
  if (closed.length < 200) closed.push(...everyLap(ways, near, downtown.main));
  const [under, rounds] = [new Underfoot(ways), roundabouts(facts.ways)];
  const laps = bestLaps(closed, under, rounds, sights, facts.name, id, 4, false, side);
  // A town with one road, or not many ways round it, gets a race from one end to the other.
  if (laps.length < 4) laps.push(...bestLaps(everySprint(ways, downtown.main, laps.length ? 12 : 24), under, rounds, sights, facts.name, id, 4 - laps.length, true, side));
  return { facts, environment, shops, sea, water, seaward, land, downtown, laps: named(laps) };
}

/** Things that make one lap more fun to look at than another, a little way off either side. */
function landmarks({ ways, dots, areas, famous = [] }: Facts, lakes: Facts["areas"]): Landmark[] {
  const all = [...ways, ...dots.map(({ tags, at }) => ({ tags, line: [at] }))];
  const mark = (what: string, worth: number, reach: number, is: (tags: Way["tags"]) => boolean, shapes: Facts["areas"] = []): Landmark => {
    const mask = new Mask(WHOLE, 5);
    for (const { tags, line } of all) if (is(tags)) mask.line(line, reach * 2);
    for (const { rings } of shapes) {
      mask.fill(rings);
      mask.line([...rings[0]!, rings[0]![0]!], reach * 2);
    }
    return { what, worth, near: (x, y) => mask.at(x, y) };
  };
  const zoned = (words: RegExp, most = 0) => areas.filter((a) => words.test(a.kind) && Math.abs(area(a.rings[0]!)) > most);
  return [
    // Known by its own name. Being written about in a few languages makes it worth going out of the way for.
    ...famous.slice(0, 5).map(({ name, at, known }): Landmark => ({ what: name, worth: known > 3 ? 4 : 2, near: (x, y) => Math.hypot(x - at[0], y - at[1]) < 90 })),
    mark("railway", 8, 65, (t) => /^(rail|light_rail|narrow_gauge|preserved)$/.test(t.railway ?? "") && !t.tunnel),
    mark("station", 4, 70, (t) => /^(station|halt|platform)$/.test(t.railway ?? "")),
    mark("silos", 3, 100, (t) => /^(silo|storage_tank|water_tower|lighthouse)$/.test(t.man_made ?? "")),
    mark("river", 5, 25, (t) => /^(river|canal|stream)$/.test(t.waterway ?? "") && !t.tunnel, lakes),
    mark("park", 2, 15, () => false, zoned(/^land_use:(park|recreation_ground)$/, 3000)),
    mark("factories", 2, 10, () => false, zoned(/^land_use:industrial$/)),
  ];
}

/** The ones with a model of their own are worth going right past, or seeing down the street if they're huge. */
function icons({ where }: Facts): Landmark[] {
  const flat = new Flat(...where);
  return Object.values(LANDMARKS).flatMap(({ name, at, high, near = 0 }: Known): Landmark[] => {
    const [x, y] = flat.xy(at[1], at[0]);
    const reach = clamp(high * 1.6, 70, 190);
    if (near || Math.max(Math.abs(x), Math.abs(y)) > EDGE) return [];
    return [{ what: name, worth: 9, ours: true, near: (a, b) => Math.hypot(a - x, b - y) < reach }];
  });
}

/** Bridges to go over or under, and tunnels short enough to go through. */
function levels(ways: Way[], streets: Way[]): Landmark[] {
  const [bridge, tunnel] = [new Mask(WHOLE, 2), new Mask(WHOLE, 2)];
  for (const w of streets) if (subway(w)) tunnel.line(w.line, 6);
  for (const w of ways) if (bridged(w)) for (const [x, y] of crossings(w, streets)) bridge.disc(x, y, 8);
  for (const w of streets) if (bridged(w) && lengthOf(w.line) > 8) bridge.line(w.line, 6);
  const sorts: Landmark[] = [
    { what: "bridge", worth: 6, brief: true, near: (x, y) => bridge.at(x, y) },
    // Over the top of one is only a road.
    { what: "tunnel", worth: 6, brief: true, near: (x, y, way) => tunnel.at(x, y) && (way === undefined || (!!way && subway(way))) },
  ];
  return sorts.filter((_, i) => [bridge, tunnel][i]!.on.includes(1));
}

/** The middling height round the edge of something. */
function level(ring: Point[], land: Survey["land"]): number {
  const ups = ring.filter(([x, y]) => Math.max(Math.abs(x), Math.abs(y)) < 1000).map((p) => land(...p)).sort((a, b) => a - b);
  return ups[ups.length >> 1] ?? Infinity;
}

/** Heights with the roofs and hedges the satellites saw ironed out of them. */
function lieOfTheLand({ height, coarse, surveyedGround }: Facts): Survey["land"] {
  const cell = surveyedGround ? 5 : 10;
  const grid: Grid = makeGrid(WHOLE, cell, height);
  grid.up = blur(grid.up, grid.across, (surveyedGround ? 4 : Math.max(6, coarse * 1.4)) / cell);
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
