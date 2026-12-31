// Everything that is put down one at a time: trees, cars, beach umbrellas, boats and crowds.
// Each has its own rule for where it may go, and nothing goes where something already is.

import { GROWS, type Growing } from "./environment";
import { blocks } from "./blocks";
import { homes } from "./homes";
import { WOODS, wilds } from "./wilds";
import { furnish, type Laid } from "./infrastructure";
import { clamp, holds, round, walk } from "./geo";
import { Mask } from "./mask";
import type { Painting } from "./paint";
import type { Shores } from "./shore";
import { within, type Site } from "./site";
import { paved, widthOf } from "./streets";
import type { Building, Point, Spot, TownFile } from "./types";

const TREES = 1300; // as many as a phone will draw
const FENCE = 2.6; // clear of the road, and of the crowd behind the fence

type Things = Record<string, Spot[]>;

export function grow(site: Site, buildings: Building[], painting: Painting, shores: Shores, laid: Laid): { things: Things; fences: NonNullable<TownFile["fences"]> } {
  const things: Things = {};
  const put = (what: string, x: number, y: number, turn = 0, scale = 1, tint = 0) =>
    (things[what] ??= []).push([round(x), round(y), round(turn, 2), round(scale, 2), round(tint, 2)]);
  const { road, dice, taken } = site;

  // The van goes in the first good gap after the start, so there is something to smell early on.
  const van = firstRoom(site, 7, 5);
  if (van) {
    put("van", van.x, van.y, van.heading);
    taken.disc(van.x, van.y, 9);
  }
  landmarks(site, shores, put);
  seaside(site, shores, put);
  for (const stand of [...laid.stands, ...furnish(site, laid, buildings, painting.bays)]) put(...stand);
  const { stands, fences } = homes(site, buildings, painting);
  for (const stand of stands) put(...stand);

  const { environment } = site.survey;
  const kinds: Growing = { ...GROWS[environment], ...site.kit.grows[environment] };
  trees(site, kinds, buildings, painting, put);

  for (const [i, [x, y, turn]] of painting.bays.entries()) if (holds(site.box, x, y)) put("car", x, y, turn + (dice.roll() < 0.5 ? Math.PI : 0), 1, (i * 7) % 6);

  wilds(site, kinds, buildings, painting, put);

  // Flowers, bushes and somewhere to sit, on the grass beside the road.
  const paved = new Mask(site.box, 2);
  for (const s of [...painting.cover, ...painting.ground]) {
    const hard = /slab|brick|street|kerb|lot|path|sand|water|pool|pitch|concrete|setts|dirt|ballast|softfall/.test(s.paint);
    if ("fill" in s) hard ? paved.fill(s.fill) : (s.paint === "lawn" || s.paint === "park") && paved.fill(s.fill, 0);
    else if (hard && s.paint !== "sand") paved.line(s.line, s.width);
  }
  const verge = (r: number, reach: number, bias: number): Point | null => {
    const s = dice.roll() * road.length;
    const p = site.beside(s, dice.roll() < 0.5 ? 1 : -1, 3.3 + dice.roll() ** bias * reach);
    return !paved.at(p.x, p.y) && site.free(p.x, p.y, r) ? [p.x, p.y] : null;
  };
  for (let i = 0; i < 26; i++) {
    const p = verge(1.8, 16, 1);
    if (!p || (things.table?.length ?? 0) >= 8) continue;
    put("table", ...p, dice.roll() * 6);
    taken.disc(...p, 1.8);
  }
  for (let i = 0; i < road.length / 2.4; i++) {
    const p = verge(0.5, 22, 1.6);
    const what = kinds.low[i % kinds.low.length]!;
    if (p) put(what, ...p, dice.roll() * 6, what === "tuft" ? dice.between(0.5, 1) : dice.between(0.5, 1.2));
  }
  for (let i = 0; i < road.length / 2.8; i++) {
    const p = verge(0.3, 10, 2);
    if (p && i % 20 < kinds.blooms * 20) put("flowers", ...p, dice.roll() * 6, 1, i % 5);
  }
  return { things, fences };
}

type Put = (what: string, x: number, y: number, turn?: number, scale?: number, tint?: number) => void;

function firstRoom(site: Site, wide: number, deep: number) {
  for (let s = site.start + 25; s < site.start + site.road.length * 0.6; s += 3) {
    for (const side of [1, -1] as const) {
      const at = site.beside(s, side, 3.4 + deep / 2);
      if (site.free(at.x, at.y, wide * 0.62) && site.survey.seaward(at.x, at.y) < -6) return { ...at, heading: side > 0 ? at.heading : at.heading + Math.PI };
    }
  }
  return null;
}

function trees(site: Site, kinds: Growing, buildings: Building[], { islands, strip, gardens }: Painting, put: Put): void {
  const { survey, box, road, dice, taken } = site;
  const { facts } = survey;
  const spots: Array<{ x: number; y: number; kind: string; scale: number; far: number }> = [];
  const crowns = new Mask(box, 1); // so no two trees stand in each other
  const plant = (x: number, y: number, from: string[], size: [number, number], room = 1.6) => {
    const scale = dice.between(...size);
    if (!site.free(x, y, room) || crowns.near(x, y, 1.6)) return false;
    const { gap } = site.gap(x, y);
    if (gap < FENCE + scale * 1.5) return false;
    if (survey.seaward(x, y) > -3) return false;
    crowns.disc(x, y, 1.6);
    spots.push({ x, y, kind: dice.pick(from), scale, far: gap });
    return true;
  };

  // Surveyed crowns get first choice of safe positions, using the regional tree kit.
  for (const [x,y,h] of facts.crowns ?? []) {
    const size = clamp(h / 10, 0.55, 1.65);
    if (holds(box,x,y)) plant(x,y,kinds.wild,[size,size]);
  }
  for (const [x, y] of islands) {
    crowns.disc(x, y, 1.6);
    spots.push({ x, y, kind: dice.pick(kinds.street), scale: dice.between(0.6, 0.8), far: site.gap(x, y).gap });
  }

  // Street trees, on the grass by the kerb. `free` says no this close to a street.
  for (const [x, y] of strip) {
    const { gap } = site.gap(x, y);
    if (dice.roll() < 0.62 || gap < FENCE + 1.5 || site.solid.near(x, y, 2.4) || crowns.near(x, y, 3) || survey.seaward(x, y) > -3) continue;
    crowns.disc(x, y, 1.6);
    spots.push({ x, y, kind: dice.pick(kinds.street), scale: dice.between(0.55, 0.9), far: gap });
  }

  const needles = [kinds.wild.find((k) => k.endsWith("fir")) ?? "pine"];
  for (const { tags, at } of facts.dots) if (tags.natural === "tree") plant(...at, tags.leaf_type === "needleleaved" ? needles : kinds.wild, [0.8, 1.2], 0.8);
  for (const w of facts.ways) if (w.tags.natural === "tree_row") for (const [x, y] of walk(w.line, 8, 1)) plant(x, y, kinds.street, [0.8, 1.15], 0.8);

  const masks = (words: RegExp) => {
    const mask = new Mask(box, 4);
    for (const a of facts.areas) if (words.test(a.kind)) mask.fill(a.rings);
    return mask;
  };
  const woods = masks(WOODS);
  const parks = masks(/^land_use:(park|golf_course|cemetery|recreation_ground|garden|playground|school)$/);
  const homes = masks(/^land_use:residential$/);
  const bare = masks(/^(land_use:(farmland|industrial|retail|commercial|railway)|land:(sand|beach|bare_rock)|land_cover:(crop|barren))$/);
  const every = (gap: number, wanted: (x: number, y: number) => boolean, visit: (x: number, y: number) => void) => {
    for (let y = box[1]; y < box[3]; y += gap) {
      for (let x = box[0]; x < box[2]; x += gap) {
        const [a, b] = [x + dice.roll() * gap, y + dice.roll() * gap];
        if (wanted(a, b)) visit(a, b);
      }
    }
  };

  // Down both sides of the streets: thinner outside shops, where people want to see the window.
  const busy = new Mask(box, 4);
  for (const b of buildings) if (b.kind === "shop" || b.kind === "pub") busy.disc(b.parts[0]![0], b.parts[0]![1], 22);
  for (const side of [1, -1] as const) {
    for (let s = dice.roll() * 16; s < road.length; s += dice.between(12, 20)) {
      const p = site.beside(s, side, 5 + dice.roll());
      if (busy.at(p.x, p.y) && dice.roll() < 0.6) continue;
      plant(p.x, p.y, site.beach.near(p.x, p.y, 40) ? kinds.beach : kinds.street, [0.7, 1.05], 1.2);
    }
  }
  for (const w of facts.ways) {
    if (!paved(w) || w.tags.highway === "service") continue;
    for (const run of within(w.line, box, 0)) {
      for (const [x, y, along] of walk(run, 17, dice.between(6, 17))) {
        const out = widthOf(w) / 2 + 3.4;
        for (const side of [1, -1]) {
          if (dice.roll() < (busy.at(x, y) ? 0.75 : 0.35)) continue;
          plant(x - Math.sin(along) * out * side, y + Math.cos(along) * out * side, kinds.street, [0.6, 1], 1);
        }
      }
    }
  }
  every(6, (x, y) => woods.at(x, y), (x, y) => plant(x, y, kinds.forest, [0.8, 1.35], 1));
  const open = () => kinds.thick === 1 || dice.roll() < kinds.thick; // a dry place is mostly gaps
  every(15, (x, y) => parks.at(x, y), (x, y) => plant(x, y, kinds.wild, [0.8, 1.3]));
  every(13, (x, y) => homes.at(x, y) && !parks.at(x, y) && open(), (x, y) => plant(x, y, kinds.wild, [0.5, 0.95]));
  every(9, (x, y) => gardens.at(x, y) && open(), (x, y) => plant(x, y, kinds.wild, [0.6, 1], 1.8));
  every(24, (x, y) => !homes.at(x, y) && !parks.at(x, y) && !woods.at(x, y) && open() && (!bare.at(x, y) || dice.roll() < 0.12), (x, y) => plant(x, y, kinds.wild, [0.6, 1.15]));

  spots.sort((a, b) => a.far - b.far);
  for (const { x, y, kind, scale } of spots.slice(0, TREES)) {
    put(kind, x, y, dice.roll() * 6.28, scale, dice.between(0.86, 1.16));
    taken.disc(x, y, 0.6);
  }
}

/** What this part of the world puts on its beaches. It gets first pick of the sand. */
function landmarks(site: Site, shores: Shores, put: Put): void {
  const { survey, box, kit, taken } = site;
  if (!survey.sea) return;
  const { seaward } = survey;
  const has = (what: string) => kit.beach.includes(what);
  const spots = shores.beach
    .flatMap((line) => [...walk(line, 1)])
    .map(([x, y, along]) => {
      const inland = seaward(x - Math.sin(along) * 4, y + Math.cos(along) * 4) < seaward(x, y) ? 1 : -1;
      const back: Point = [-Math.sin(along) * inland, Math.cos(along) * inland];
      return { x, y, back, far: site.gap(x, y).gap, turn: Math.atan2(-back[1], -back[0]) + Math.PI / 2 }; // facing the sea
    })
    .filter(({ x, y }) => holds(box, x, y, -4));
  const behind = ({ x, y, back }: (typeof spots)[number], b: number): Point => [x + back[0] * b, y + back[1] * b];
  const sandy = (p: Point, r: number) => site.beach.near(...p, 1) && site.free(...p, r) && !taken.near(...p, r);
  const nearest = [...spots].sort((a, b) => a.far - b.far);

  if (has("guardtower")) {
    const up: Point[] = [];
    for (const spot of nearest) {
      if (up.length >= 3 || spot.far > 200) break;
      const p = behind(spot, 13);
      if (up.some(([x, y]) => Math.hypot(x - p[0], y - p[1]) < 220) || !sandy(p, 2.6)) continue;
      up.push(p);
      put("guardtower", ...p, spot.turn);
      taken.disc(...p, 3);
      const wet = behind(spot, 3);
      put("swimflags", ...wet, spot.turn);
    }
  }
  if (has("stingernet")) {
    // The corners have to be in the water, so not where the beach curls round.
    const spot = nearest.find((s) => {
      const out = (a: number, b: number): Point => [s.x - s.back[0] * b - s.back[1] * a, s.y - s.back[1] * b + s.back[0] * a];
      return s.far < 200 && [-17, 0, 17].every((a) => seaward(...out(a, 26)) > 12 && Math.abs(seaward(...out(a, 0))) < 7);
    });
    if (spot) {
      put("stingernet", spot.x, spot.y, spot.turn);
      const p = behind(spot, 12);
      if (sandy(p, 1)) put("stingersign", ...p, spot.turn + Math.PI); // for whoever is walking down to it
    }
  }
  if (has("bathingbox")) {
    // One long row at the top of the sand, as close together as they go.
    let count = 0;
    const row: Point[] = [];
    for (const spot of spots) {
      if (count >= 48) break;
      if (spot.far > 170) continue;
      const b = [22, 19, 16, 13].find((b) => sandy(behind(spot, b), 1.7));
      if (!b) continue;
      const p = behind(spot, b);
      if (row.some(([x, y]) => Math.hypot(x - p[0], y - p[1]) < 2.95)) continue;
      row.push(p);
      put("bathingbox", ...p, spot.turn, 1, ((count++ * 37) % 97) / 97);
    }
    for (const p of row) taken.disc(...p, 1.8);
  }
  if (has("oceanpool")) {
    // Only where the map has one: a pool right on the edge of the sea.
    for (const a of survey.facts.areas) {
      if (a.kind !== "water:swimming_pool") continue;
      const { turn, parts } = blocks(a.rings[0]!, 6);
      const [x, y, w, d] = parts[0] ?? [0, 0, 0, 0];
      const long = Math.max(w, d);
      if (long < 14 || long > 110 || !holds(box, x, y, -4) || seaward(x, y) < -12 || site.gap(x, y).gap < long / 2 + 4) continue;
      put("oceanpool", x, y, w >= d ? turn : turn + Math.PI / 2, long / 30);
      taken.disc(x, y, long / 2);
    }
  }
}

/** Umbrellas along the sand and boats on the water. */
function seaside(site: Site, shores: Shores, put: Put): void {
  const { survey, dice, box } = site;
  if (!survey.sea) return;
  const { seaward } = survey;
  let i = 0;
  for (const line of shores.beach) {
    for (const [x, y, along] of walk(line, 9)) {
      if (site.gap(x, y).gap > 110) continue;
      // `inland` is away from the water, whichever way round the line was drawn.
      const inland = seaward(x - Math.sin(along) * 4, y + Math.cos(along) * 4) < seaward(x, y) ? 1 : -1;
      const spot = (a: number, b: number): Point => [x + Math.cos(along) * a - Math.sin(along) * b * inland, y + Math.sin(along) * a + Math.cos(along) * b * inland];
      const face = inland > 0 ? along + Math.PI : along; // looking at the sea
      const set = (what: string, a: number, b: number, turn: number, tint = 0, scale = 1) => {
        const p = spot(a, b);
        if (site.free(...p, 0.8) && !site.taken.at(...p) && site.beach.near(...p, 3)) put(what, ...p, turn, scale, tint);
      };
      set("umbrella", 0, 10, dice.roll(), i % 6);
      set("chair", -1.6, 9, face + 0.3, i % 6);
      if (i % 2) set("chair", 1.7, 9.2, face - 0.2, i % 6);
      else set("towel", 2.2, 9.4, along + 0.2, (i + 2) % 6);
      if (i % 3 === 0) set("ball", 4.4, 7, 0);
      if (i % 4 === 2) for (let k = 0; k < 4; k++) set("board", 3.4 + k * 1.1, 12, along + 0.2, k);
      i++;
    }
  }
  // Moored along the jetties, and out sailing.
  const moored = new Mask(box, 2);
  const jetty = piersOf(site);
  for (const pier of jetty) moored.line(pier, 3);
  for (const pier of jetty) {
    for (const [x, y, along] of walk(pier, 7.5)) {
      for (const side of [1, -1]) {
        const [bx, by] = [x - Math.sin(along) * 5.4 * side, y + Math.cos(along) * 5.4 * side];
        if (dice.roll() < 0.3 || seaward(bx, by) < 7 || moored.near(bx, by, 3)) continue;
        const scale = dice.between(0.75, 1.25);
        moored.disc(bx, by, 4.5);
        put(dice.roll() < 0.62 ? "yacht" : "cruiser", bx, by, along + (dice.roll() < 0.5 ? Math.PI : 0), scale);
      }
    }
  }
  let sails = 0;
  for (let go = 0; go < 900 && sails < 14; go++) {
    const s = dice.roll() * site.road.length;
    const p = site.road.beside(s, (dice.roll() < 0.5 ? 1 : -1) * dice.between(40, 380));
    if (seaward(p.x, p.y) < 45 || moored.near(p.x, p.y, 14)) continue;
    moored.disc(p.x, p.y, 24);
    put("sailboat", p.x, p.y, dice.roll() * 6.28, 1, sails++ % 6);
  }
}

export function piersOf(site: Site): Point[][] {
  return site.survey.facts.ways
    .filter((w) => w.tags.man_made === "pier" && w.line.length > 1 && w.line.some(([x, y]) => holds(site.box, x, y, 40)))
    .map((w) => w.line.map(([x, y]): Point => [round(x), round(y)]));
}

/** What a race needs beside the road: people watching, power lines and flags. */
export function dress(site: Site, buildings: Building[], { raised }: Laid): Pick<TownFile, "poles" | "crowds" | "gates" | "bunting" | "hills"> {
  const { road, lap, start, solid, dice, survey } = site;
  const { corners } = lap;
  /** Room to put something over the road, or up beside it. */
  const sky = (s: number, room = 8) => !site.spanned(s, room) && !road.isOpen(road.wrap(s)) && raised.under.every(([at, reach]) => Math.abs(road.between(at, s)) > reach + room);
  const standing = (s: number, side: 1 | -1, count: number) => {
    if (site.spanned(s, count + 2)) return false;
    for (let i = -count; i <= count; i++) {
      const p = site.beside(s + i, side, 2.1);
      if (solid.near(p.x, p.y, 0.7) || road.opens(p.x, p.y, road.wrap(s + i))) return false;
    }
    return true;
  };
  const crowds: TownFile["crowds"] = [];
  const watch = (s: number, sides: Array<1 | -1>, count: number) => {
    for (const side of sides) {
      if (crowds.length >= 14 || crowds.some(([c, d]) => d === side && Math.abs(road.between(c, s)) < 24)) continue;
      const at = [0, 5, -5, 10, -10].map((d) => road.wrap(s + d)).find((v) => standing(v, side, count));
      if (at !== undefined) crowds.push([round(at), side, count]);
    }
  };
  watch(start - 12, [1], 5);
  watch(start + 8, [1, -1], 6);
  const finish = lap.course.closed ? null : lap.course.gates[lap.course.gates.length - 1]!;
  if (finish !== null) watch(finish - 6, [1, -1], 6);
  const tight = [...corners].filter((c) => Math.abs(c.turn) > 0.6).sort((a, b) => Math.abs(b.turn) - Math.abs(a.turn));
  for (const c of tight.slice(0, 6)) watch(c.s, [c.turn > 0 ? -1 : 1], 6); // on the outside, where the view is
  const shops = buildings
    .filter((b) => b.kind === "shop" || b.kind === "pub")
    .map((b) => ({ ...site.gap(b.parts[0]![0], b.parts[0]![1]) }))
    .filter((g) => g.gap < 30);
  for (const g of shops.sort((a, b) => a.s - b.s)) watch(g.s, [-g.side as 1 | -1], 5);

  // Power lines down the longest stretch with nothing in the way.
  const poles: number[] = [];
  let run: number[] = [];
  for (let s = 0; s < road.length; s += 29) {
    const p = site.beside(s, 1, 3.6);
    if (sky(s, 4) && site.free(p.x, p.y, 0.4) && survey.seaward(p.x, p.y) < -8) run.push(s);
    else run = [];
    if (run.length > poles.length && run.length < 13) poles.splice(0, poles.length, ...run);
  }

  const straights = [0.36, 0.7].map((part) => {
    const want = start + road.length * part;
    const free = (s: number) => sky(s) && corners.every((c) => Math.abs(road.between(c.s, s)) > 22);
    return [0, 10, -10, 20, -20, 30, -30, 40, -40].map((d) => want + d).find(free) ?? want;
  });
  const gates: TownFile["gates"] = [
    [round(start + 1), "#3aa0f2"],
    [round(road.wrap(straights[0]!)), "#ffbf2e"],
    [round(road.wrap(straights[1]!)), "#f4483f"],
  ];
  if (finish !== null) gates.push([round(finish + 1), "#3aa0f2"]);
  const bunting: number[] = [round(road.wrap(straights[1]!))];
  for (const g of shops) if (sky(g.s) && bunting.length < 5 && bunting.every((b) => Math.abs(road.between(b, g.s)) > 45)) bunting.push(round(g.s));

  const hills: TownFile["hills"] = [];
  const turn = dice.roll();
  for (let i = 0; i < 16; i++) {
    const a = ((i + turn) / 16) * Math.PI * 2;
    const far = dice.between(760, 900);
    const [x, y] = [Math.cos(a) * far, Math.sin(a) * far];
    if (survey.sea && survey.seaward(x, y) > -20 && dice.roll() < 0.62) continue; // leave most of the horizon to the sea
    const rough = Math.max(0, survey.land(x, y) - site.up(start)); // hilly places get hills
    hills.push([round(x, 0), round(y, 0), round(dice.between(110, 200), 0), round(clamp(18 + rough * 0.7 + dice.roll() * 14, 14, 90), 0)]);
  }
  return { poles, crowds, gates, bunting, hills };
}
