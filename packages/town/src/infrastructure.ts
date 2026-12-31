// What a town runs on: railways, creeks, power, silos, servos, parks and factory yards. The map
// says where the real ones are, and the rules here fill in what goes with them: a shelter on the
// platform, gates where a railway crosses the road, reeds down a creek, pallets round the back.
//
// Big things are put down first, in `lay`, so that nobody builds on them. Small things go in
// round the buildings afterwards, in `furnish`.

import { blocks } from "./blocks";
import { cornersOf, nearestOf } from "./buildings";
import { Dice, area, away, clamp, holds, inside, lengthOf, middle, round, simplify, walk } from "./geo";
import { Mask } from "./mask";
import { within, type Site } from "./site";
import { mouths, raise, type Raised } from "./spans";
import { paved, widthOf } from "./streets";
import { EDGE } from "./survey";
import type { Building, Lines, Outline, Paint, Point, Stroke, Way } from "./types";
import { pieces } from "./water";

const TRACK = 3.6; // metres of stones under one railway
const TRUCK = 14.6; // from the middle of one carriage to the middle of the next
const LONGEST = 7; // carriages
const BIN = 4.1; // the same for a bin of sugar cane
const MOST = 60; // of any one small thing
const VIEW = 130; // metres from the road that small things are worth having

export type Stand = [what: string, x: number, y: number, turn: number, scale: number, tint: number];
type Rail = { line: Point[]; sort: Lines["rails"][number]["sort"]; siding: boolean };

export interface Laid {
  lines: Lines;
  stands: Stand[];
  cover: Stroke[]; // under everything
  ground: Stroke[]; // over the grass and under the streets
  over: Stroke[]; // and over the streets
  stations: Set<Outline>;
  raised: Raised; // whatever has been lifted off the ground
  busy: Mask; // the streets, the railway and whatever else has been put down so far
}

const DRY = 14; // metres of dry land that still count as one stretch of water

/** Which way to turn something so its front looks along `heading`. */
const facing = (heading: number) => heading + Math.PI / 2;
const closed = ({ line }: Way) => line.length > 3;
const dot = ([x, y]: Point | readonly [number, number, ...number[]]): Point => [round(x), round(y)];
const ringOf = (x: number, y: number, r: number): Point[] => Array.from({ length: 12 }, (_, i) => dot([x + Math.cos(i * 0.5236) * r, y + Math.sin(i * 0.5236) * r]));

export function lay(site: Site): Laid {
  const { survey, box, taken, solid, lines: tracks } = site;
  const { facts } = survey;
  const dice = new Dice(site.dice.roll() * 2 ** 31);
  const laid: Laid = {
    lines: { rails: [], platforms: [], gaps: [], bridges: [], wires: [] },
    stands: [], cover: [], ground: [], over: [], stations: new Set(), raised: raise(site), busy: new Mask(box, 1),
  };
  const { lines, stands, cover, ground, busy } = laid;
  const put = (what: string, x: number, y: number, turn = 0, scale = 1, tint = 0) => stands.push([what, x, y, turn, scale, tint]);
  const fill = (paint: Paint, shape: Point[]) => ground.push({ paint, fill: [shape.map(dot)] });

  const streets = facts.ways.filter(paved);
  const street = nearestOf(streets);
  const tar = new Mask(box, 1);
  for (const w of streets) if (!laid.raised.ways.has(w)) for (const run of within(w.line, box)) tar.line(run, widthOf(w));
  const built = new Mask(box, 1);
  for (const { shape, kind } of facts.outlines) if (kind !== "roof") built.fill([shape]);
  const water = new Mask(box, 2); // lakes and wide rivers
  for (const a of facts.areas) if (/^(water:|land:riverbed)/.test(a.kind)) water.fill(a.rings);

  /** Marks somewhere as used, so nothing else goes there. */
  const keep = (x: number, y: number, r: number) => {
    solid.disc(x, y, r);
    taken.disc(x, y, r + 0.6);
    busy.disc(x, y, r + 0.6);
  };

  // Bridges come first, because whatever is up on one isn't in anybody's way down here.
  const { raised } = laid;
  lines.spans = raised.spans;
  lines.under = raised.under;
  const lifted = new Mask(box, 1);
  for (const { line, wide, rail } of raised.lines) {
    if (rail) lifted.line(line, 1.6);
    for (const mask of [solid, taken, busy]) mask.line(line, wide + 1.6);
  }
  for (const { sort, s, half } of site.reaches) {
    for (const side of [1, -1] as const) lines.gaps.push([round(s), side, round(half), "span"]);
    if (sort === "tunnel") for (let d = -half; d <= half; d += 3) { const p = site.road.at(site.road.wrap(s + d)); taken.disc(p.x, p.y, p.width / 2 + 12); solid.disc(p.x, p.y, p.width / 2 + 7); }
  }

  // Railways. Sugar cane goes on its own, half the width of the real one.
  const { kit } = site;
  const cane = ({ tags }: Way) => kit.cane && (tags.gauge ? Number.parseInt(tags.gauge) < 800 : tags.railway === "narrow_gauge");
  const rails: Rail[] = facts.ways
    .filter((w) => /^(rail|light_rail|narrow_gauge|preserved|disused|tram)$/.test(w.tags.railway ?? "") && !w.tags.tunnel)
    .flatMap((w) =>
      within(w.line, box).map((line): Rail => ({ line, sort: w.tags.railway === "tram" ? "tram" : w.tags.railway === "disused" ? "old" : cane(w) ? "cane" : "rail", siding: !!w.tags.service })),
    );
  const crossed: Array<{ s: number; side: 1 | -1; reach: number; gates: boolean }> = [];
  for (const { line, sort } of rails) {
    for (const part of pieces(line, 3, (x, y) => (lifted.near(x, y, 0.6) ? "up" : site.gap(x, y).gap < 0.9 ? "lap" : tar.at(x, y) ? "street" : "clear"))) {
      if (part.of === "up") continue;
      if (part.of === "lap") {
        const [a, b] = [part.line[0]!, part.line[part.line.length - 1]!];
        const [from, to] = [site.gap(...a), site.gap(...b)];
        // Straight over is a crossing. Along the middle of our road for a while is a tangle.
        if (from.side === to.side || lengthOf(part.line) > 50) continue;
        const steep = Math.abs(Math.sin(Math.atan2(b[1] - a[1], b[0] - a[0]) - site.road.at(from.s).heading));
        const reach = Math.min(9, 2.6 / Math.max(0.3, steep));
        for (const { s, side } of [from, to]) crossed.push({ s, side, reach, gates: sort === "rail" });
      }
      lines.rails.push({ line: simplify(part.line, 0.12).map(([x, y]) => [round(x, 2), round(y, 2)]), sort, ...(part.of !== "clear" && { over: part.of }) });
    }
    if (sort !== "tram") for (const { line: run } of pieces(line, 3, (x, y) => (lifted.near(x, y, 0.6) ? null : true))) ground.push({ paint: "ballast", line: simplify(run, 0.25).map(dot), width: TRACK });
    for (const mask of [tracks, taken, busy]) mask.line(line, TRACK + 1.4);
  }
  // Two tracks side by side only need the one hole in the fence.
  const holes: typeof crossed = [];
  for (const c of crossed.sort((a, b) => a.s - b.s)) {
    const last = holes.filter((h) => h.side === c.side).at(-1);
    if (!last || c.s - c.reach > last.s + last.reach + 5) holes.push({ ...c });
    else {
      const [from, to] = [Math.min(last.s - last.reach, c.s - c.reach), Math.max(last.s + last.reach, c.s + c.reach)];
      Object.assign(last, { s: (from + to) / 2, reach: (to - from) / 2, gates: last.gates || c.gates });
    }
  }
  for (const { s, side, reach, gates } of holes) {
    lines.gaps.push([round(site.road.wrap(s)), side, round(reach), "rail"]);
    if (gates) for (const way of [1, -1]) {
      const p = site.beside(site.road.wrap(s - way * (reach + 1.7)), side, 2);
      if (site.gap(p.x, p.y).gap < 1.5) continue;
      put("crossing", p.x, p.y, facing(p.heading + (way > 0 ? Math.PI : 0)), side * way); // the arm is on the road's side
      busy.disc(p.x, p.y, 1);
      taken.disc(p.x, p.y, 1);
    }
  }
  for (const { tags, at } of facts.dots) {
    if (tags.railway !== "level_crossing" || !holds(box, ...at) || site.gap(...at).gap < 5) continue;
    const on = street(...at);
    if (!on) continue;
    for (const way of [1, -1]) {
      const [along, out] = [-way * 4.5, -way * (Math.max(2, -on.gap) + 1.2)];
      const [c, s] = [Math.cos(on.along), Math.sin(on.along)];
      const [x, y] = [at[0] + c * along - s * out, at[1] + s * along + c * out];
      if (built.near(x, y, 0.6) || site.gap(x, y).gap < 2) continue;
      put("crossing", x, y, facing(on.along + (way > 0 ? Math.PI : 0)), -1);
      taken.disc(x, y, 1);
    }
  }

  // Platforms, and a station to go with them.
  const stops: Point[] = [
    ...facts.dots.filter((d) => /^(station|halt)$/.test(d.tags.railway ?? "")).map((d) => d.at),
    ...facts.ways.filter((w) => w.tags.railway === "station" && closed(w)).map((w) => middle(w.line.slice(1))),
  ].filter((p) => holds(box, ...p));
  const running = rails.filter((r) => r.sort === "rail");
  const platform = (x: number, y: number, w: number, d: number, turn: number) => {
    const slab: [number, number, number, number] = [x, y, w, d];
    if (w < 8 || d < 1.5 || d > 9 || [[x, y] as Point, ...cornersOf(slab, turn)].some((p) => !holds(box, ...p) || site.gap(...p).gap < 1.6)) return false;
    lines.platforms.push([round(x), round(y), round(w), round(d), round(turn, 3)]);
    const shape = cornersOf(slab, turn, 0.4);
    for (const mask of [tracks, solid, taken, busy]) mask.fill([shape]);
    return true;
  };
  for (const w of facts.ways) {
    if (w.tags.railway !== "platform") continue;
    if (closed(w)) {
      const { turn, parts } = blocks(w.line.slice(1), 3);
      for (const [x, y, across, deep] of parts) across > deep ? platform(x, y, across, deep, turn) : platform(x, y, deep, across, turn + Math.PI / 2);
    } else {
      for (let i = 1; i < w.line.length; i++) {
        const [a, b] = [w.line[i - 1]!, w.line[i]!];
        platform((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1]), 3, Math.atan2(b[1] - a[1], b[0] - a[0]));
      }
    }
  }
  for (const [x, y] of stops) {
    if (lines.platforms.some((p) => Math.hypot(p[0] - x, p[1] - y) < 90)) continue;
    const near = running.flatMap(({ line }) => [...walk(line, 4)]).map(([a, b, along]) => ({ a, b, along, far: Math.hypot(a - x, b - y) })).filter((p) => p.far < 45);
    for (const { a, b, along } of near.sort((p, q) => p.far - q.far).slice(0, 12)) {
      const side = Math.cos(along) * (y - b) - Math.sin(along) * (x - a) > 0 ? 1 : -1;
      const [mx, my] = [a - Math.sin(along) * 4.4 * side, b + Math.cos(along) * 4.4 * side];
      if (cornersOf([mx, my, 34, 3.4], along).concat([[mx, my]]).every(([u, v]) => !tracks.at(u, v) && !built.at(u, v)) && platform(mx, my, 34, 3.4, along)) break;
    }
  }
  // A platform with no dot on the map still has a station somewhere along it.
  for (const [x, y] of lines.platforms) if (!stops.some((p) => Math.hypot(p[0] - x, p[1] - y) < 120)) stops.push([x, y]);
  for (const [x, y] of stops) {
    const far = (o: Outline) => away(x, y, [...o.shape, o.shape[0]!]);
    const near = facts.outlines
      .filter((o) => o.kind !== "roof" && o.shape.some((p) => Math.hypot(p[0] - x, p[1] - y) < 200))
      .map((outline) => ({ outline, size: Math.abs(area(outline.shape)), gap: outline.kind === "train_station" ? 0 : far(outline) }))
      .filter(({ size, gap }) => size > 60 && size < 2500 && gap < 40);
    if (near.length) laid.stations.add(near.reduce((a, b) => (a.gap <= b.gap ? a : b)).outline);
  }

  // Trains, standing on whatever track you'll get the best look at.
  const grain = facts.ways.some((w) => w.tags.man_made === "silo") || facts.dots.some((d) => d.tags.man_made === "silo");
  const stock = new Mask(box, 1);
  const runs = running
    .flatMap(({ line, siding }) =>
      pieces(line, 3, (x, y) => (site.gap(x, y).gap > 6 && !lifted.near(x, y, 2) && !tar.near(x, y, 2) && holds(box, x, y, -4) ? true : null)).map((run) => ({ line: run.line, siding, long: lengthOf(run.line) })),
    )
    .filter((run) => run.long > 34)
    .map((run) => {
      const spots = run.line.map(([x, y]) => site.gap(x, y).gap);
      const least = Math.min(...spots);
      const stop = lines.platforms.some(([x, y, w]) => run.line.some((p) => Math.hypot(p[0] - x, p[1] - y) < Math.max(12, w / 3)));
      return { ...run, stop, best: spots.indexOf(least), marks: Math.min(run.long, LONGEST * TRUCK) - least * 0.6 + (stop ? 40 : 0) };
    })
    .sort((a, b) => b.marks - a.marks);
  let trains = 0;
  const park = (what: string, x: number, y: number, turn: number, tint: number, long: number, wide: number) => {
    put(what, x, y, turn, 1, tint);
    const shape = cornersOf([x, y, long, wide], turn);
    stock.fill([shape]);
    solid.fill([shape]);
  };
  /** `count` things in a row along a line, `pitch` apart, with the middle of them `at` metres along. */
  const string = (line: Point[], at: number, count: number, pitch: number) => {
    const all = [...walk(line, 1, 0.5)];
    return Array.from({ length: count }, (_, i) => {
      const d = at + (i - (count - 1) / 2) * pitch;
      const [a, b] = [all[clamp(Math.round(d - pitch * 0.31), 0, all.length - 1)]!, all[clamp(Math.round(d + pitch * 0.31), 0, all.length - 1)]!];
      return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, turn: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    });
  };
  for (const { line, siding, stop, best, long } of runs) {
    if (trains >= 3) break;
    const count = Math.min(stop ? 4 : LONGEST, Math.floor((long - 2) / TRUCK));
    const middleAt = clamp(best * 3, (count * TRUCK) / 2 + 1, long - (count * TRUCK) / 2 - 1);
    const cars = string(line, middleAt, count, TRUCK);
    if (count < 2 || cars.some((c) => stock.near(c.x, c.y, 1.9))) continue;
    const goods = grain ? "hopper" : "flatcar";
    const paint = dice.roll();
    for (const [i, { x, y, turn }] of cars.entries()) {
      const what = i === 0 && !(siding && trains) ? "engine" : stop && kit.carriages ? "carriage" : grain || dice.roll() < 0.7 ? goods : "hopper";
      park(what, x, y, turn + (i ? 0 : Math.PI), what === "flatcar" ? dice.roll() : paint, TRUCK, 3.2);
    }
    trains++;
  }
  // A little loco and a long string of bins, and a tram or two in the streets we don't race on.
  const closest = (sort: Rail["sort"], room: number, off: boolean) =>
    rails
      .filter((r) => r.sort === sort)
      .flatMap(({ line }) => pieces(line, 3, (x, y) => (site.gap(x, y).gap > 5 && !(off && tar.near(x, y, 2)) && holds(box, x, y, -4) ? true : null)))
      .map(({ line }) => {
        const spots = line.map(([x, y]) => site.gap(x, y).gap);
        const least = Math.min(...spots);
        return { line, least, best: spots.indexOf(least) * 3, long: lengthOf(line) };
      })
      .filter(({ long, least }) => long > room && least < VIEW)
      .sort((a, b) => a.least - b.least);
  for (const { line, best, long } of closest("cane", 26, true).slice(0, 2)) {
    const count = Math.min(16, Math.floor((long - 2) / BIN));
    const cars = string(line, clamp(best, (count * BIN) / 2 + 1, long - (count * BIN) / 2 - 1), count, BIN);
    if (cars.some((c) => stock.near(c.x, c.y, 1.5))) continue;
    // The loco takes up the first two places.
    const [a, b] = [cars[0]!, cars[1]!];
    park("caneloco", (a.x + b.x) / 2, (a.y + b.y) / 2, Math.atan2(b.y - a.y, b.x - a.x) + Math.PI, 0, BIN * 2, 2.4);
    for (const { x, y, turn } of cars.slice(2)) park("canebin", x, y, turn, dice.roll(), BIN, 2.2);
  }
  let trams = 0;
  for (const { line, best, long } of closest("tram", 24, false)) {
    if (trams >= 3) break;
    const [car] = string(line, clamp(best, 9, long - 9), 1, 14);
    if (!car || stock.near(car.x, car.y, 14)) continue;
    park("tram", car.x, car.y, car.turn, 0, 15, 3);
    taken.fill([cornersOf([car.x, car.y, 16, 3.6], car.turn)]);
    trams++;
  }

  // Creeks and drains, with a bridge wherever a street or a path goes over.
  const wet = new Mask(box, 1);
  for (const { line, width, sort } of site.creeks) {
    const path = line.map(dot);
    if (sort === "dry") cover.push({ paint: "sand", line: path, width: round(width + 1.5) });
    else if (sort === "drain") ground.push({ paint: "concrete", line: path, width: round(width + 1.2) }, { paint: "water", line: path, width: round(width * 0.45) });
    else cover.push({ paint: "scrub", line: path, width: round(width + 3.4) }, { paint: "water", line: path, width: round(width) });
    wet.line(line, width);
    taken.line(line, width + 1);
    busy.line(line, width + 1);
  }
  const over = (a: Point, b: Point, room: number, wide: number) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) + room;
    const [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
    if (long > 170 || long < 3 || [[x, y] as Point, ...cornersOf([x, y, long, wide], turn)].some((p) => !holds(box, ...p) || site.gap(...p).gap < 1.4)) return;
    if (lines.bridges.some((q) => Math.hypot(q[0] - x, q[1] - y) < 2.5)) return;
    lines.bridges.push([round(x), round(y), round(turn, 3), round(long), round(wide)]);
  };
  for (const w of facts.ways) {
    if (!w.tags.highway || w.tags.tunnel || w.tags.area === "yes" || w.tags.footway === "crossing" || raised.ways.has(w)) continue;
    const wide = paved(w) ? widthOf(w) + 1.2 : 2.6;
    for (const run of within(w.line, box, 0)) {
      if (w.tags.bridge && run.some((p, i) => i && [0.25, 0.5, 0.75].some((t) => water.at(run[i - 1]![0] + (p[0] - run[i - 1]![0]) * t, run[i - 1]![1] + (p[1] - run[i - 1]![1]) * t)))) {
        over(run[0]!, run[run.length - 1]!, 0, wide);
      } else if (site.creeks.length) {
        for (const { line } of pieces(run, 1.5, (x, y) => (wet.at(x, y) ? true : null))) over(line[0]!, line[line.length - 1]!, 4, wide);
      }
    }
  }
  // Where our own road goes over water, or right along the edge of it, there's a wall to lean on
  // and not a fence. A few dry metres in between don't break it up.
  for (const side of [1, -1] as const) {
    let [from, to] = [-1, -1];
    for (let s = 0; s <= site.road.length + DRY; s += 1.5) {
      const p = site.beside(s, side, 2.4);
      if (s < site.road.length && !site.spanned(s) && holds(box, p.x, p.y) && (wet.near(p.x, p.y, 0.8) || (water.at(p.x, p.y) && survey.seaward(p.x, p.y) < 0))) {
        if (from < 0) from = s;
        to = s + 1.5;
      } else if (from >= 0 && s - to >= DRY) {
        const reach = (to - from) / 2 + 1.5;
        if (reach < 60) lines.gaps.push([round(from + reach - 1.5), side, round(reach), "creek"]);
        from = -1;
      }
    }
  }

  for (const m of mouths(site, (x, y) => built.near(x, y, 0.6) || solid.at(x, y))) {
    lines.spans.push(m);
    if (m.sort !== "mouth") continue;
    const [c, s] = [Math.cos(m.turn), Math.sin(m.turn)];
    const shape = cornersOf([m.x - (c * m.deep) / 2, m.y - (s * m.deep) / 2, m.deep, m.wide + 3], m.turn, 0.6);
    for (const mask of [solid, taken, busy]) mask.fill([shape]);
  }

  // Power: big lines across country, and poles down the back lanes.
  for (const w of facts.ways) {
    if (!/^(line|minor_line)$/.test(w.tags.power ?? "")) continue;
    const big = w.tags.power === "line";
    for (const run of within(w.line, box, 40)) {
      const line = run.map(([x, y]): Point => {
        const { gap, s, side } = site.gap(x, y);
        if (gap > 2.6) return [x, y];
        const p = site.beside(s, side, 2.6);
        return [p.x, p.y];
      });
      lines.wires.push({ line: line.map(dot), high: big ? 17 : 8.6 });
      for (const [i, [x, y]] of line.entries()) {
        if (!holds(box, x, y, -2) || built.at(x, y) || tar.at(x, y) || site.gap(x, y).gap < 2) continue;
        const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
        if (stands.some((q) => q[0] === (big ? "pylon" : "powerpole") && Math.hypot(q[1] - x, q[2] - y) < 3)) continue;
        put(big ? "pylon" : "powerpole", x, y, Math.atan2(b[1] - a[1], b[0] - a[0]));
        keep(x, y, big ? 2.2 : 0.4);
      }
    }
  }
  for (const w of facts.ways) {
    if (w.tags.power !== "substation" || !closed(w)) continue;
    const { turn, parts } = blocks(w.line.slice(1), 1);
    const [x, y, across, deep] = parts[0] ?? [0, 0, 0, 0];
    if (!across || !holds(box, x, y) || cornersOf([x, y, across, deep], turn).some((p) => site.gap(...p).gap < 1.6)) continue;
    fill("concrete", cornersOf([x, y, across, deep], turn));
    const [cols, rows] = [clamp(Math.floor(across / 7), 1, 3), clamp(Math.floor(deep / 7), 1, 2)];
    for (let i = 0; i < cols * rows; i++) {
      const [u, v] = [((i % cols) - (cols - 1) / 2) * 7, (Math.floor(i / cols) - (rows - 1) / 2) * 7];
      const [px, py] = [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn)];
      if (!built.at(px, py)) put("transformer", px, py, turn, clamp(Math.min(across, deep) / 6, 0.5, 1));
    }
    solid.fill([w.line]);
    taken.fill([w.line]);
    busy.fill([w.line]);
  }

  // The tall things you see over the roofs. Drawn round on some maps and only a dot on others.
  const TALL: Record<string, [what: string, r: number]> = {
    silo: ["silo", 4], storage_tank: ["tank", 5], water_tower: ["watertower", 4], chimney: ["chimney", 1.4], mast: ["mast", 1.4], tower: ["mast", 1.4], lighthouse: ["lighthouse", 2.8],
  };
  for (const { tags, at, r } of [
    ...facts.ways.filter(closed).map((w) => ({ tags: w.tags, at: middle(w.line.slice(1)), r: Math.sqrt(Math.abs(area(w.line)) / Math.PI) })),
    ...facts.dots.map((d) => ({ ...d, r: 0 })),
    // Nobody lives in something four metres across and ten storeys high.
    ...facts.outlines.filter((o) => !o.kind && !o.floors && o.height > 14 && Math.abs(area(o.shape)) < 24)
      .map((o) => ({ tags: { man_made: "chimney" } as Record<string, string>, at: middle(o.shape), r: Math.sqrt(Math.abs(area(o.shape)) / Math.PI) })),
  ]) {
    const [what, usual] = TALL[tags.man_made!] ?? [];
    if (!what || !usual || !holds([-EDGE, -EDGE, EDGE, EDGE], ...at)) continue;
    const scale = r ? clamp(r / usual, 0.45, 1.8) : 1;
    if (site.gap(...at).gap < usual * scale + 1.6 || tracks.at(...at) || solid.near(...at, usual * scale * 0.6)) continue;
    put(what, ...at, dice.roll() * 6.28, scale, dice.roll());
    keep(...at, usual * scale);
  }

  // Anything further down needs a clear bit of ground to go on.
  const spare = new Mask(box, 1);
  spare.on.forEach((_, i) => (spare.on[i] = built.on[i] || tar.on[i] || solid.on[i] ? 1 : 0));
  for (const a of facts.areas) if (/^(water:|land:(riverbed|beach|sand)|land_use:(pitch|track|railway))/.test(a.kind)) spare.fill(a.rings);
  for (const w of facts.ways) if (w.tags.amenity === "parking" && closed(w)) spare.fill([w.line]);
  const clear = (x: number, y: number, r: number) => holds(box, x, y, -r) && !spare.near(x, y, r) && !busy.near(x, y, r) && site.gap(x, y).gap > r + 2.2 && survey.seaward(x, y) < -r;

  // Servos: pumps under a canopy, out the front.
  for (const { at, own } of [
    ...facts.ways.filter((w) => w.tags.amenity === "fuel" && closed(w)).map((w) => ({ at: middle(w.line.slice(1)), own: w.line })),
    ...facts.dots.filter((d) => d.tags.amenity === "fuel").map((d) => ({ at: d.at, own: null })),
  ]) {
    if (!holds(box, ...at) || stands.some((s) => s[0] === "servo" && Math.hypot(s[1] - at[0], s[2] - at[1]) < 40)) continue;
    const roof = facts.outlines.find((o) => o.kind === "roof" && Math.hypot(...minus(middle(o.shape), at)) < 25);
    const spot = [...(roof ? [middle(roof.shape)] : []), ...around(at, 28, 2.5)].find((p) => clear(...p, 5) && (!own || inside(...p, own) || p === at));
    if (!spot) continue;
    const [lane, on] = [site.gap(...spot), street(...spot)];
    const turn = on && on.gap < lane.gap ? on.along : site.road.at(lane.s).heading;
    fill("concrete", cornersOf([...spot, 17, 12], turn));
    put("servo", ...spot, turn, 1, dice.roll());
    keep(...spot, 5);
  }

  // Playing fields get lines, goals and floodlights to suit what is played there.
  for (const w of facts.ways) {
    if (w.tags.leisure !== "pitch" || !closed(w)) continue;
    const { turn, parts } = blocks(w.line.slice(1), 1);
    if (!parts[0]) continue;
    const [x, y, a, b] = parts[0];
    const [long, deep, way] = a >= b ? [a, b, turn] : [b, a, turn + Math.PI / 2];
    if (!holds(box, x, y) || site.gap(x, y).gap > 260) continue;
    const at = (u: number, v: number): Point => [x + u * Math.cos(way) - v * Math.sin(way), y + u * Math.sin(way) + v * Math.cos(way)];
    const set = (what: string, u: number, v: number, turn: number, scale = 1) => {
      const p = at(u, v);
      if (holds(box, ...p) && !built.near(...p, 0.5) && site.gap(...p).gap > 2) put(what, ...p, turn, scale);
    };
    const sport = w.tags.sport ?? "";
    const court = /tennis|basketball|netball|multi/.test(sport) || long * deep < 900;
    if (!/skateboard|bmx|cricket_nets|shooting|equestrian/.test(sport)) {
      const edge = [at(-long / 2 + 1, -deep / 2 + 1), at(long / 2 - 1, -deep / 2 + 1), at(long / 2 - 1, deep / 2 - 1), at(-long / 2 + 1, deep / 2 - 1)].map(dot);
      if (court) fill("concrete", w.line.slice(1));
      if (!/cricket|australian|baseball|softball/.test(sport)) ground.push({ paint: "line", line: [...edge, edge[0]!], width: court ? 0.3 : 0.4 }, { paint: "line", line: [at(0, -deep / 2 + 1), at(0, deep / 2 - 1)].map(dot), width: 0.3 });
    }
    const goal = /tennis/.test(sport) ? null : /basketball|netball/.test(sport) ? "hoop" : /rugby|australian|gaelic|american/.test(sport) ? "posts" : /soccer|football|hockey|multi/.test(sport) && !court ? "goal" : null;
    if (/tennis/.test(sport)) set("net", 0, 0, way + Math.PI / 2);
    if (goal) for (const end of [1, -1]) set(goal, end * (long / 2 - 1.2), 0, facing(way + (end > 0 ? Math.PI : 0)));
    if (long * deep > 3500) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) set("floodlight", i * long * 0.4, j * (deep / 2 + 3), facing(way - (j * Math.PI) / 2));
  }

  // Playgrounds, and in a big park without one, room for one.
  const swings: Point[] = [];
  const play = (x: number, y: number, r: number, shape: Point[]) => {
    fill("softfall", shape);
    put("playset", x, y, dice.roll() * 6.28, clamp(r / 6, 0.7, 1.1), dice.roll());
    if (r > 6 && clear(x + r * 0.7, y, 2)) put("swings", x + r * 0.7, y, Math.PI / 2, 1, dice.roll());
    keep(x, y, r * 0.9);
    swings.push([x, y]);
  };
  for (const w of facts.ways) {
    if (w.tags.leisure !== "playground" || !closed(w)) continue;
    const [at, r] = [middle(w.line.slice(1)), Math.sqrt(Math.abs(area(w.line)) / Math.PI)];
    if (r > 2.5 && r < 40 && clear(...at, 3)) play(...at, clamp(r, 4, 10), r > 13 ? ringOf(...at, 11) : w.line.slice(1));
  }
  for (const { tags, at } of facts.dots) if (tags.leisure === "playground" && clear(...at, 4) && !near(swings, at, 25)) play(...at, 6, ringOf(...at, 6.5));
  const parks = facts.areas.filter((a) => /^land_use:(park|recreation_ground|garden|green)$/.test(a.kind) && Math.abs(area(a.rings[0]!)) > 1500);
  for (const park of parks) {
    const ring = park.rings[0]!;
    // The best spots are the ones you'll see from the road.
    const spots: Array<{ p: Point; far: number }> = [];
    const [w, s, e, n] = [Math.max(box[0], Math.min(...ring.map((p) => p[0]))), Math.max(box[1], Math.min(...ring.map((p) => p[1]))), Math.min(box[2], Math.max(...ring.map((p) => p[0]))), Math.min(box[3], Math.max(...ring.map((p) => p[1])))];
    for (let y = s + 3; y < n; y += 6) for (let x = w + 3; x < e; x += 6) {
      const { gap } = site.gap(x, y);
      if (gap < VIEW && gap > 7 && inside(x, y, ring)) spots.push({ p: [x, y], far: Math.abs(gap - 16) });
    }
    spots.sort((a, b) => a.far - b.far);
    if (Math.abs(area(ring)) > 3000 && !near(swings, middle(ring), 140)) {
      const spot = spots.find(({ p }) => clear(...p, 7) && !near(swings, p, 140));
      if (spot) play(...spot.p, 7, ringOf(...spot.p, 7.5));
    }
    for (let i = 0; i < clamp(Math.abs(area(ring)) / 9000, 1, 3); i++) {
      const spot = spots.find(({ p }) => clear(...p, 4.5));
      if (!spot) break;
      const [x, y] = spot.p;
      const { s, side } = site.gap(x, y);
      const look = site.road.at(s).heading - (side * Math.PI) / 2;
      fill("concrete", cornersOf([x, y, 5.6, 4.6], look));
      put("shelter", x, y, facing(look), 1, dice.roll());
      put("bbq", x + Math.cos(look + 1.57) * 4, y + Math.sin(look + 1.57) * 4, facing(look));
      keep(x, y, 4);
    }
  }
  return laid;
}

/** The small things, once the buildings are up. */
export function furnish(site: Site, laid: Laid, buildings: Building[], bays: ReadonlyArray<readonly [number, number, number]>): Stand[] {
  const { survey, box, solid, taken, lines: tracks } = site;
  const { facts } = survey;
  const dice = new Dice(site.dice.roll() * 2 ** 31);
  const used = new Mask(box, 1);
  for (const w of facts.ways.filter(paved)) for (const run of within(w.line, box)) used.line(run, widthOf(w) + 0.6);
  for (const [x, y] of bays) used.disc(x, y, 2.6);
  const out: Stand[] = [];
  const count: Record<string, number> = {};
  const clear = (x: number, y: number, r: number) => holds(box, x, y, -r) && !solid.near(x, y, r) && !used.near(x, y, r) && !tracks.near(x, y, r) && site.gap(x, y).gap > r + 1.4 && survey.seaward(x, y) < -1;
  const put = (what: string, [x, y]: Point, r: number, turn: number, scale = 1, tint = dice.roll()) => {
    if ((count[what] ??= 0) >= MOST || !clear(x, y, r)) return false;
    count[what]!++;
    out.push([what, x, y, turn, scale, tint]);
    used.disc(x, y, r);
    taken.disc(x, y, r + 0.3);
    return true;
  };
  /** Towards the road if it's anywhere near, or else any old way. */
  const look = ([x, y]: Point) => {
    const { gap, s, side } = site.gap(x, y);
    return gap < 45 ? site.road.at(s).heading - (side * Math.PI) / 2 : dice.roll() * 6.28;
  };

  // Whatever the map says is really there, as close as it will go.
  const SMALL: Array<[tag: string, is: RegExp, what: string, r: number]> = [
    ["amenity", /^bench$/, "bench", 0.8], ["amenity", /^(waste_basket|recycling)$/, "bin", 0.5], ["amenity", /^bbq$/, "bbq", 0.8], ["amenity", /^drinking_water$/, "bubbler", 0.4],
    ["amenity", /^shelter$/, "shelter", 2.6], ["amenity", /^toilets$/, "toilets", 2.4], ["amenity", /^fountain$/, "fountain", 2.6], ["amenity", /^post_box$/, "postbox", 0.5],
    ["amenity", /^telephone$/, "phonebox", 0.6], ["amenity", /^bicycle_parking$/, "bikes", 1.2], ["leisure", /^picnic_table$/, "table", 1.6], ["leisure", /^bandstand$/, "rotunda", 3.4],
    ["historic", /^(memorial|monument)$/, "memorial", 1.4], ["historic", /^cannon$/, "cannon", 1.4], ["man_made", /^flagpole$/, "flagpole", 0.4],
    ["highway", /^bus_stop$/, "busstop", 1.6], ["highway", /^street_lamp$/, "lamp", 0.4],
  ];
  const real = [...facts.dots, ...facts.ways.filter((w) => closed(w) && /historic|leisure|amenity/.test(Object.keys(w.tags).join())).map((w) => ({ tags: w.tags, at: middle(w.line.slice(1)) }))];
  for (const { tags, at, far } of real.map((d) => ({ ...d, far: site.gap(...d.at).gap })).sort((a, b) => a.far - b.far)) {
    if (far > VIEW) break;
    const [, , what, r] = SMALL.find(([tag, is]) => is.test(tags[tag] ?? "")) ?? [];
    if (!what || !r) continue;
    const { gap, s, side } = site.gap(...at);
    const p = site.beside(s, side, r + 1.8);
    const from: Point = gap < r + 1.8 ? [p.x, p.y] : at;
    const spot = around(from, 6, 1.5).find((q) => clear(...q, r));
    if (spot) put(what, spot, r, facing(look(spot)), 1, what === "flagpole" && site.kit.flags.length ? 0 : undefined);
  }
  // Flags out the front of the big public halls, the nation's on the left as you look at them.
  const { flags } = site.kit;
  let flown = 0;
  for (const b of flags.length ? buildings : []) {
    const [x, y, w, d] = b.parts[0]!;
    if (b.kind !== "hall" || b.style || w * d < 260 || flown >= 4 || site.gap(x, y).gap > 90) continue;
    const { s, side } = site.gap(x, y);
    const p = site.beside(s, side, 4.5);
    const poles = flags.map((_, i): Point => {
      const along = (i - (flags.length - 1) / 2) * 3.4 * side;
      return [p.x + Math.cos(p.heading) * along, p.y + Math.sin(p.heading) * along];
    });
    if (!poles.every((q) => clear(...q, 0.5))) continue;
    for (const [i, q] of poles.entries()) put("flagpole", q, 0.4, facing(look(q)), 1, i / flags.length);
    flown++;
  }
  const lit: number[] = [];
  for (const { tags, at } of facts.dots) {
    if (tags.highway !== "traffic_signals" || site.gap(...at).gap > 3) continue;
    const { s } = site.gap(...at);
    if (lit.some((q) => Math.abs(site.road.between(q, s)) < 34)) continue;
    lit.push(s);
    for (const side of [1, -1] as const) {
      const p = site.beside(s, side, 2);
      if (site.gap(p.x, p.y).gap > 1.5) put("lights", [p.x, p.y], 0.4, facing(p.heading + Math.PI), side);
    }
  }

  // Round the back of the factories, and trolleys outside the supermarket.
  const YARD: Array<[what: string, r: number, often: number]> = [["container", 3.4, 4], ["pallets", 1.3, 4], ["drums", 1, 3], ["forklift", 1.5, 1], ["skip", 2, 2]];
  const often = YARD.flatMap((y) => Array<typeof y>(y[2]).fill(y));
  for (const b of buildings) {
    const [x, y, w, d] = b.parts[0]!;
    if (site.gap(x, y).gap > VIEW + Math.max(w, d) / 2) continue;
    const at = (u: number, v: number): Point => [x + u * Math.cos(b.turn) - v * Math.sin(b.turn), y + u * Math.sin(b.turn) + v * Math.cos(b.turn)];
    if (b.kind === "works") {
      const front = b.fronts.find((f) => f[0] === 0)?.[1];
      for (let i = 0; i < clamp((w * d) / 160, 3, 9); i++) {
        const side = dice.pick([0, 1, 2, 3].filter((k) => k !== front));
        const [what, r] = dice.pick(often);
        const [along, off] = [(dice.roll() - 0.5) * (side % 2 ? d : w), (side % 2 ? w : d) / 2 + r + 0.5];
        const p = side === 0 ? at(along, -off) : side === 1 ? at(off, along) : side === 2 ? at(along, off) : at(-off, along);
        put(what, p, r, b.turn + (side % 2 ? Math.PI / 2 : 0), 1);
      }
    } else if (b.kind === "market" && b.style !== "showroom") {
      for (const [part, side] of b.fronts) {
        const [px, py, pw, pd] = b.parts[part]!;
        const [wide, deep] = side % 2 ? [pd, pw] : [pw, pd];
        const out = b.turn + (side * Math.PI) / 2 - Math.PI / 2;
        const p: Point = [px + Math.cos(out) * (deep / 2 + 2.2) - Math.sin(out) * wide * 0.3, py + Math.sin(out) * (deep / 2 + 2.2) + Math.cos(out) * wide * 0.3];
        put("trolleys", p, 1.6, out + Math.PI / 2);
      }
    }
  }

  // Down the banks of anything wet.
  let ducks = 0;
  const bank = (line: Point[], width: number, dry: boolean) => {
    for (const [x, y, along] of walk(line, 2.6, 1)) {
      if (site.gap(x, y).gap > 90) continue;
      for (const side of [1, -1]) {
        const off = side * (width / 2 + dice.between(0.3, 1.3));
        const p: Point = [x - Math.sin(along) * off, y + Math.cos(along) * off];
        const roll = dice.roll();
        if (roll > 0.6 || used.near(...p, 0.4) || solid.near(...p, 0.4) || site.beach.near(...p, 3) || site.gap(...p).gap < 2) continue;
        const what = roll < (dry ? 0.3 : 0.14) ? "stone" : dry ? "tuft" : "reeds";
        if ((count[what] ??= 0) >= 220) continue;
        count[what]!++;
        out.push([what, ...p, dice.roll() * 6.28, dice.between(0.6, 1.2), dice.roll()]);
        used.disc(...p, 0.5);
      }
    }
  };
  for (const { line, width, sort } of site.creeks) if (sort !== "drain") bank(line, width, sort === "dry");
  for (const a of facts.areas) {
    if (!/^water:/.test(a.kind) || /pool|wastewater/.test(a.kind)) continue;
    const ring = a.rings[0]!;
    const at = middle(ring);
    if (survey.sea && survey.seaward(...at) > -5) continue;
    for (const run of within([...ring, ring[0]!], box, 0)) bank(run, 0, false);
    for (let go = 0; go < 60 && ducks < 24; go++) {
      const p: Point = [dice.between(box[0], box[2]), dice.between(box[1], box[3])];
      const q: Point = [at[0] + (p[0] - at[0]) * 0.06, at[1] + (p[1] - at[1]) * 0.06];
      if (!holds(box, ...q) || !a.rings.every((r, i) => inside(...q, r) === !i) || site.gap(...q).gap > 90 || site.gap(...q).gap < 3) continue;
      out.push(["duck", ...q, dice.roll() * 6.28, dice.between(0.8, 1.1), dice.roll()]);
      ducks++;
    }
  }
  return out;
}

const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];
const near = (list: Point[], [x, y]: Point, r: number) => list.some((p) => Math.hypot(p[0] - x, p[1] - y) < r);

/** Somewhere, then further and further out from it. */
function around([x, y]: Point, reach: number, step: number): Point[] {
  const out: Point[] = [[x, y]];
  for (let r = step; r <= reach; r += step) for (let i = 0; i < 10; i++) out.push([x + Math.cos(i * 0.628) * r, y + Math.sin(i * 0.628) * r]);
  return out;
}
