// The ground from above: grass, sand, streets and footpaths, as a list of brush strokes. The
// game does the painting, so a whole town of it is only a few kilobytes.

import { cornersOf } from "./buildings";
import { footpaths } from "./footpaths";
import type { Laid } from "./infrastructure";
import { area, away, inside, lengthOf, middle, round, simplify } from "./geo";
import type { Shores } from "./shore";
import { clip, within, type Site } from "./site";
import { painted, paved, surfaceOf, widthOf } from "./streets";
import type { Box, Building, Paint, Point, Stroke, Surface, Way } from "./types";
import { yards } from "./yards";
import { Mask } from "./mask";

export interface Painting {
  cover: Stroke[];
  ground: Stroke[];
  bays: Array<[x: number, y: number, turn: number]>; // to park a car in
  islands: Point[]; // a tree between the cars
  strip: Point[]; // room for a tree between the kerb and the footpath
  gardens: Mask; // round the back of the shops
}

/** What each sort of land is painted, the broadest first. Whatever is left is lawn. */
const COVER: Array<[RegExp, Paint]> = [
  [/^land_cover:forest$/, "scrub"],
  [/^land_cover:(crop|barren|shrub)$/, "dry"],
  [/^land_use:(farmland|meadow|vineyard|orchard|farmyard)$/, "dry"],
  [/^land:(scrub|heath|grassland)$/, "dry"],
  [/^land:(bare_rock|scree)$/, "slab"],
  [/^land_use:(residential|religious)$/, "lawn"],
  [/^land_use:(school|park|golf_course|cemetery|grave_yard|recreation_ground|grass|green|garden|playground)$/, "park"],
  [/^land:grass$/, "park"],
  [/^land:(wood|forest)$/, "scrub"],
  [/^land_use:pedestrian$/, "slab"],
  [/^land_use:(industrial|railway)$/, "dry"],
  [/^land:riverbed$/, "sand"],
];
const CARS = 340;
const PATCH = 6; // metres of our lap at a time

const STREET: Record<Surface, Paint> = { asphalt: "street", concrete: "concrete", setts: "setts", dirt: "dirt", sand: "sand" };

export function paintTown(site: Site, buildings: Building[], shores: Shores, laid: Laid): Painting {
  const { survey, box, road, taken, dice } = site;
  const { facts } = survey;
  const wide: Box = [box[0] - 24, box[1] - 24, box[2] + 24, box[3] + 24];
  const tidy = (rings: Point[][], slack = 1): Point[][] =>
    rings.map((r) => simplify([...clip(r, wide), ...clip(r, wide).slice(0, 1)], slack).map(dot)).filter((r) => r.length > 3);
  const fill = (to: Stroke[], paint: Paint, rings: Point[][], slack?: number) => {
    const shape = tidy(rings, slack);
    if (shape.length) to.push({ paint, fill: shape });
  };
  const line = (to: Stroke[], paint: Paint, path: readonly Point[], width: number, dash?: [number, number]) => {
    for (const run of within(path, wide)) to.push({ paint, line: simplify(run, 0.25).map(dot), width: round(width), ...(dash && { dash }) });
  };

  const cover: Stroke[] = [];
  for (const [words, paint] of COVER) {
    const bigFirst = facts.areas.filter((a) => words.test(a.kind)).sort((a, b) => Math.abs(area(b.rings[0]!)) - Math.abs(area(a.rings[0]!)));
    for (const a of bigFirst) fill(cover, paint, a.rings);
  }
  for (const a of facts.areas) {
    if (!a.kind.startsWith("water:") || /swimming_pool|wastewater/.test(a.kind)) continue;
    // Sand under the sea, which the game draws over the top. Anything inland is painted on.
    const salt = survey.sea && survey.seaward(...innermost(a.rings[0]!, survey.seaward)) > 0;
    fill(cover, salt ? "sand" : "water", a.rings);
  }
  cover.push(...laid.cover);
  for (const edge of shores.stone) line(cover, "slab", edge, 13);
  for (const edge of shores.beach) line(cover, "sand", edge, 24);
  for (const a of facts.areas) if (/^land:(beach|sand)$/.test(a.kind)) fill(cover, "sand", a.rings);

  const ground: Stroke[] = [];
  const bays: Painting["bays"] = [];
  const islands: Point[] = [];
  const ways = facts.ways.filter((w) => !/yes|building_passage/.test(w.tags.tunnel ?? "") && w.tags.area !== "yes" && !laid.raised.ways.has(w));
  const streets = ways.filter(paved);
  const { centreline, closed } = site.lap.course;
  const loop: Point[] = [...centreline, ...(closed ? [centreline[0]!] : [])].map(([x, y]) => [x, y]);

  for (const a of facts.areas) if (/^land_use:(pitch|track)$/.test(a.kind)) fill(ground, "pitch", a.rings, 0.5);
  ground.push(...laid.ground);
  const { sides, paths, strip } = footpaths(site, buildings, streets, ways);
  for (const side of [...sides, ...paths]) line(ground, side.paint, side.line, side.width);

  const lots = facts.ways.filter((w) => w.tags.amenity === "parking" && !/underground|multi-storey/.test(w.tags.parking ?? "") && w.line.length > 3).map((w) => w.line);
  const plan = yards(site, buildings, (full) => {
    full.on.forEach((v, i) => (full.on[i] = v | laid.busy.on[i]!));
    for (const lot of lots) full.fill([lot]);
    for (const w of ways) if (/^(pedestrian|footway|path|cycleway|steps|track|bridleway)$/.test(w.tags.highway ?? "")) full.line(w.line, Math.max(4, widthOf(w)));
    for (const a of facts.areas) if (/^(water:|land_use:(pitch|track|pedestrian|park|garden|playground)|land:(beach|sand|riverbed))/.test(a.kind)) full.fill(a.rings);
    for (const w of facts.ways) if (w.tags.highway === "pedestrian" && w.tags.area === "yes") full.fill([w.line]);
    for (const b of buildings) for (const [part, side, gap] of b.fronts) {
      const [a, c] = apron(b, part, side, gap > 16 ? 5 : gap + 0.6);
      full.fill([[...a, ...c]]);
    }
  });
  lots.push(...plan.lots.map((lot) => [...lot, lot[0]!]));

  // Paving outside anything with a shopfront, and right along the street wherever there are any.
  for (const { line: walk, width } of plan.walks) line(ground, "slab", walk, width);
  for (const b of buildings) {
    if (b.kind === "shop" || b.kind === "pub" || b.kind === "house" || b.kind === "station") continue;
    const [x, y] = b.parts[0]!;
    if (plan.works.at(x, y) || plan.trade.at(x, y)) for (const p of b.parts) ground.push({ paint: "lot", fill: [cornersOf(p, b.turn, 3).map(dot)] });
  }
  for (const b of buildings) {
    if (!/^(shop|pub|market|station)$/.test(b.kind)) continue;
    for (const p of b.parts) ground.push({ paint: "slab", fill: [cornersOf(p, b.turn, 2.6).map(dot)] });
    for (const [part, side, gap] of b.fronts) {
      const [a, c] = apron(b, part, side, gap > 16 ? 4 : gap + 0.6);
      ground.push({ paint: "slab", fill: [[...a, ...c].map(dot)] });
    }
  }
  for (const w of ways) {
    const { highway = "", surface = "" } = w.tags;
    if (highway === "pedestrian") line(ground, surfaceOf(w) === "setts" ? "setts" : "brick", w.line, widthOf(w));
    else if (/^(footway|path|cycleway|steps|track|bridleway)$/.test(highway) && w.tags.footway !== "crossing" && w.tags.footway !== "sidewalk") {
      line(ground, surface === "sand" ? "sand" : /^(dirt|ground|earth)$/.test(surface) || highway === "track" ? "dirt" : "path", w.line, widthOf(w));
    }
  }
  for (const w of facts.ways) if (w.tags.highway === "pedestrian" && w.tags.area === "yes") fill(ground, "brick", [w.line], 0.4);
  // Somewhere to get from the front door to the street.
  for (const b of buildings) {
    if (b.kind !== "house" && b.kind !== "garage") continue;
    const [front] = b.fronts;
    if (!front || front[2] > 24 || front[2] < 1.5) continue;
    const [[p, q], [r, s]] = apron(b, front[0], front[1], front[2] + 1.2) as [[Point, Point], [Point, Point]];
    const t = b.seed % 2 ? 0.22 : 0.78;
    const at = (m: Point, n: Point): Point => [m[0] + (n[0] - m[0]) * t, m[1] + (n[1] - m[1]) * t];
    ground.push({ paint: b.kind === "garage" || b.seed % 3 ? "lot" : "path", line: [dot(at(p, q)), dot(at(s, r))], width: 2.8 });
  }

  for (const drive of plan.drives) line(ground, "lot", drive, 4.6);
  for (const lot of lots) fill(ground, "lot", [lot], 0.3);
  for (const w of streets) if (w.tags.highway === "service") line(ground, "lot", w.line, widthOf(w));
  for (const w of streets) if (w.tags.highway !== "service") line(ground, STREET[surfaceOf(w)], w.line, widthOf(w));
  ground.push(...laid.over.filter((s) => s.paint === "street")); // a turning circle is just more street
  const tar = new Mask(box, 1);
  for (const w of streets) for (const run of within(w.line, box)) tar.line(run, widthOf(w));
  const free = (x: number, y: number) => !site.solid.near(x, y, 2.2) && !tar.near(x, y, 2.2) && site.gap(x, y).gap > 5;
  for (const lot of lots) {
    for (const row of park(lot, free)) {
      ground.push({ paint: "line", line: row.line.map(dot), width: 5, dash: [0.15, 2.55] });
      for (const [i, bay] of row.bays.entries()) {
        // Now and then a tree instead of a car.
        if (row.bays.length < 7 || i % 8 !== 3) bays.push(bay);
        else {
          islands.push([bay[0], bay[1]]);
          ground.push({ paint: "kerb", fill: [cornersOf([bay[0], bay[1], 5, 2.6], bay[2]).map(dot)] }, { paint: "park", fill: [cornersOf([bay[0], bay[1], 4.4, 2], bay[2]).map(dot)] });
        }
      }
    }
  }
  for (const w of streets) {
    if (!/^(primary|secondary|tertiary|residential|unclassified|trunk)$/.test(w.tags.highway!) || lengthOf(w.line) < 40 || surfaceOf(w) !== "asphalt") continue;
    // Not where the lap runs over the top of it.
    const clear = w.line.filter((p) => site.gap(...p).gap > 1);
    if (clear.length === w.line.length) line(ground, "line", w.line, 0.22, [2.5, 4]);
  }
  for (const { tags, at } of facts.dots) {
    if (tags.highway !== "crossing" || !/uncontrolled|traffic_signals|zebra|marked/.test(tags.crossing ?? "") || site.gap(...at).gap < 4) continue;
    const street = nearest(streets, at);
    if (!street || !insideBox(at, box)) continue;
    const [half, along] = [widthOf(street.way) / 2 - 0.4, street.along + Math.PI / 2];
    const [c, s] = [Math.cos(along) * half, Math.sin(along) * half];
    ground.push({ paint: "line", line: [dot([at[0] - c, at[1] - s]), dot([at[0] + c, at[1] + s])], width: 3, dash: [0.55, 0.45] });
  }
  ground.push(...laid.over.filter((s) => s.paint !== "street"));
  for (const a of facts.areas) {
    if (a.kind !== "water:swimming_pool") continue;
    const ring = tidy(a.rings.slice(0, 1), 0.2)[0];
    if (!ring || !insideBox(ring[0]!, box)) continue;
    ground.push({ paint: "slab", line: [...ring, ring[0]!], width: 2.4 }, { paint: "pool", fill: [ring] });
    taken.fill([ring]);
  }

  // Nothing grows or stands on any of it.
  for (const w of streets) for (const run of within(w.line, box)) taken.line(run, widthOf(w) + 1.4);
  taken.line(loop, 0.1);
  for (const [x, y, width] of site.lap.course.centreline) taken.disc(x, y, width / 2 + 2.9);
  for (const [x, y, , outer] of site.lap.course.rounds ?? []) taken.disc(x, y, outer + 2.9);
  for (const { way, open } of site.arms) for (let d = 0; d < way.road.length; d += 2) { const p = way.road.at(d); if (open(d)) taken.disc(p.x, p.y, p.width / 2 + 2.9); }
  for (const lot of lots) taken.fill([lot]);
  for (const s of ground) if (s.paint === "path" || s.paint === "brick" || s.paint === "sand" || s.paint === "dirt" || s.paint === "lot") "line" in s ? taken.line(s.line, s.width + 0.4) : taken.fill(s.fill);
  for (const a of facts.areas) if (/^land_use:(pitch|track|railway)$/.test(a.kind) || /^water:/.test(a.kind)) taken.fill(a.rings);
  // As many cars as a phone will draw, the ones you'll drive past first.
  const parked = bays.filter(() => dice.roll() < 0.42).map((bay) => ({ bay, far: site.gap(bay[0], bay[1]).gap }));
  return { cover, ground, bays: parked.sort((a, b) => a.far - b.far).slice(0, CARS).map((p) => p.bay), islands, strip, gardens: plan.spare };
}

const dot = ([x, y]: Point | readonly [number, number, ...number[]]): Point => [round(x), round(y)];
const insideBox = ([x, y]: Point, [w, s, e, n]: Box) => x > w && y > s && x < e && y < n;

/** The point of a shape furthest out to sea, near enough. */
function innermost(ring: Point[], seaward: (x: number, y: number) => number): Point {
  const near = ring.filter((p) => Math.max(Math.abs(p[0]), Math.abs(p[1])) < 1090);
  const spots = [middle(ring), ...near];
  return spots.reduce((a, b) => (seaward(...b) > seaward(...a) ? b : a));
}

/** The strip of ground in front of a wall: the foot of the wall, then its far edge going back. */
function apron(b: Building, part: number, side: number, deep: number): [Point[], Point[]] {
  const c = cornersOf(b.parts[part]!, b.turn);
  const [p, q] = [c[side]!, c[(side + 1) % 4]!];
  const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
  const [ox, oy] = [((q[1] - p[1]) / long) * deep, (-(q[0] - p[0]) / long) * deep];
  return [[p, q], [[q[0] + ox, q[1] + oy], [p[0] + ox, p[1] + oy]]];
}

function nearest(streets: Way[], [x, y]: Point): { way: Way; along: number } | null {
  let best: { way: Way; along: number } | null = null;
  let least = 3;
  for (const way of streets) {
    for (let i = 1; i < way.line.length; i++) {
      const [a, b] = [way.line[i - 1]!, way.line[i]!];
      const d = away(x, y, [a, b]);
      if (d < least) [least, best] = [d, { way, along: Math.atan2(b[1] - a[1], b[0] - a[0]) }];
    }
  }
  return best;
}

/** Rows of bays square to the longest side of a car park, with room to drive between them. */
function park(shape: Point[], free: (x: number, y: number) => boolean) {
  let [long, turn] = [0, 0];
  for (let i = 1; i < shape.length; i++) {
    const [dx, dy] = [shape[i]![0] - shape[i - 1]![0], shape[i]![1] - shape[i - 1]![1]];
    if (Math.hypot(dx, dy) > long) [long, turn] = [Math.hypot(dx, dy), Math.atan2(dy, dx)];
  }
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const flat = shape.map(([x, y]): Point => [x * c + y * s, y * c - x * s]);
  const back = (u: number, v: number): Point => [u * c - v * s, u * s + v * c];
  const [u0, u1] = [Math.min(...flat.map((p) => p[0])) + 1, Math.max(...flat.map((p) => p[0])) - 1];
  const [v0, v1] = [Math.min(...flat.map((p) => p[1])) + 0.6, Math.max(...flat.map((p) => p[1])) - 0.6];
  const rows: Array<{ line: Point[]; bays: Painting["bays"] }> = [];
  let v = v0;
  for (let row = 0; v + 5 <= v1 && rows.length < 60; row++) {
    let run: Array<[number, number]> = [];
    const end = () => {
      if (run.length > 1) {
        const [a, b] = [run[0]![0] - 1.35, run[run.length - 1]![0] + 1.5];
        rows.push({ line: [back(a, v + 2.5), back(b, v + 2.5)], bays: run.map(([u, m]) => [...back(u, m), turn + Math.PI / 2] as [number, number, number]) });
      }
      run = [];
    };
    for (let u = u0 + 1.35; u + 1.35 <= u1; u += 2.7) {
      const ok = ([[-1.3, 0.2], [1.3, 0.2], [-1.3, 4.8], [1.3, 4.8]] as const).every(([du, dv]) => inside(u + du, v + dv, flat)) && free(...back(u, v + 2.5));
      if (ok) run.push([u, v + 2.5]);
      else end();
    }
    end();
    v += row % 2 ? 5 : 11; // two rows nose to nose, then a lane
  }
  return rows;
}

/** Runs of the lap where `of` gives the same answer, leaving out the `usual` one. */
function runs<T>({ road, lap }: Site, of: (way: Way) => T, usual: T): Array<[from: number, to: number, of: T]> {
  const steps = Math.ceil(road.length / PATCH);
  const under = Array.from({ length: steps }, (_, i) => {
    const way = lap.under((i + 0.5) * PATCH);
    return way ? of(way) : usual;
  });
  // Not just where it crosses one.
  const now = under.map((v, i) => ((i || lap.course.closed) && under[(i + 1) % steps] !== v && under[(i + steps - 1) % steps] !== v ? under[(i + 1) % steps]! : v));
  const out: Array<[number, number, T]> = [];
  for (const [i, v] of now.entries()) {
    const [s, to] = [i * PATCH, Math.min((i + 1) * PATCH, round(road.length, 2))];
    const last = out.at(-1);
    if (last?.[2] === v && last[1] === s) last[1] = to;
    else if (v !== usual) out.push([s, to, v]);
  }
  return out;
}

/** What our own lap is made of, wherever that isn't asphalt. */
export const surfacesOf = (site: Site) => runs<Surface>(site, surfaceOf, "asphalt");

/** How many lanes there are to paint, wherever that isn't two. */
export const lanesOf = (site: Site) => runs(site, painted, 2);
