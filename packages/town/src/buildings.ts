// Works out what every outline on the map is, stands it back from the road and gives it a front.

import { blocks, type Slab } from "./blocks";
import { FINISH } from "./environment";
import { area, away, clamp, holds, inside, middle, round } from "./geo";
import { Mask } from "./mask";
import type { Names } from "./names";
import { COATS, pickStyle, worship } from "./regions";
import { VERGE, clip, type Site } from "./site";
import { fronted, paved, widthOf } from "./streets";
import type { Building, Kind, Outline, Point, Style, Way } from "./types";

const CLOSE = 32; // metres from the road that need all their small details
const TOWER = 7; // storeys from which it stops being a big building
const SET_BACK = 45; // as far as a shop can be from the street, with only its car park in front

const SHOP_WALLS = ["#fff3cf", "#bff0de", "#ffc2cb", "#c4e2ff", "#ffeaa0", "#ffffff", "#ffd3b0"];
const AWNINGS = ["#f4483f", "#3aa0f2", "#19b8ac", "#ff8b2b", "#ffbf2e", "#f56ba0"];
const ACCENTS = ["#7cc4ee", "#ffb27a", "#8fe0c8", "#ffc6d0", "#b9c8ea"];

/** What the maps call it, where they say. */
const KINDS: Array<[RegExp, Kind]> = [
  [/^(church|chapel|cathedral)$/, "church"],
  [/^(shed|hut|carport|greenhouse|roof|toilets|boathouse)$/, "shed"],
  [/^(garage|garages)$/, "garage"],
  [/^(house|detached|semidetached_house|terrace|bungalow|cabin|farm|static_caravan|houseboat)$/, "house"],
  [/^(apartments|hotel|dormitory|residential)$/, "flats"],
  [/^(train_station)$/, "station"],
  [/^(supermarket)$/, "market"],
  [/^(office)$/, "office"],
  [/^(industrial|warehouse|hangar|manufacture|factory)$/, "works"],
  [/^(commercial|retail|kiosk|bank)$/, "shop"],
  [/^(barn|school|university|college|kindergarten|hospital|civic|public|government|fire_station|religious|mosque|temple|synagogue|shrine|sports_hall|grandstand|service|transformer_tower|parking|transportation|outbuilding|agricultural|library|medical|entertainment|sports_centre|stadium)$/, "hall"],
];

/** Anything besides a shop that has its name up. */
const SIGNED: Partial<Record<Kind | Style, string>> = { mall: "mall", hotel: "tower", carpark: "parking", market: "supermarket", works: "works", office: "office", station: "station" };

interface Facing {
  gap: number; // metres of clear ground in front
  towards: number; // 1 when it looks straight at the street
}

interface Nearest {
  gap: number;
  x: number;
  y: number;
  along: number; // which way the street runs there
}

/** The nearest of some streets, not counting the lap. */
export function nearestOf(ways: Way[]): (x: number, y: number) => Nearest | null {
  const cell = 40;
  const near = new Map<string, Array<[Point, Point, number]>>();
  for (const way of ways) {
    const half = widthOf(way) / 2;
    for (let i = 1; i < way.line.length; i++) {
      const [a, b] = [way.line[i - 1]!, way.line[i]!];
      const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (cell / 2)) || 1;
      const seen = new Set<string>();
      for (let k = 0; k <= steps; k++) {
        const key = `${Math.floor((a[0] + ((b[0] - a[0]) * k) / steps) / cell)} ${Math.floor((a[1] + ((b[1] - a[1]) * k) / steps) / cell)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        near.set(key, [...(near.get(key) ?? []), [a, b, half]]);
      }
    }
  }
  return (x, y) => {
    let best: Nearest | null = null;
    const [i, j] = [Math.floor(x / cell), Math.floor(y / cell)];
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        for (const [[ax, ay], [bx, by], half] of near.get(`${i + di} ${j + dj}`) ?? []) {
          const [dx, dy] = [bx - ax, by - ay];
          const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
          const [px, py] = [ax + dx * t, ay + dy * t];
          const far = Math.hypot(px - x, py - y) - half;
          if (!best || far < best.gap) best = { gap: far, x: px, y: py, along: Math.atan2(dy, dx) };
        }
      }
    }
    return best;
  };
}

/** One thing to put up. */
interface Job {
  outline: Outline;
  size: number;
  at: Point;
  on?: Building; // what it stands on
}

const storeys = ({ floors, height }: Pick<Outline, "floors" | "height">) => floors || (height ? Math.round((height - 0.6) / 3.1) : 0);

/** How many storeys a building with bits on it has. A chimney, a clock tower or a lift shaft doesn't make the rest any taller. */
function reaches(outline: Outline, size: number): number {
  let under = 0;
  for (const p of [...(outline.pieces ?? [])].sort((a, b) => storeys(b) - storeys(a))) {
    under += Math.abs(area(p.shape));
    if (under > size * 0.2) return Math.max(storeys(outline), storeys(p));
  }
  return storeys(outline);
}

/** Whatever stands up out of an outline, and how many storeys are left of the rest. */
function towersOf(outline: Outline, size: number): { base: number; towers: Outline[] } | null {
  const all = (outline.pieces ?? []).map((p) => ({ ...p, kind: outline.kind, tall: storeys(p), size: Math.abs(area(p.shape)) }));
  const top = Math.max(0, ...all.map((p) => p.tall));
  const low = all.filter((p) => p.tall && p.tall < top / 2 && p.size > size * 0.1).map((p) => p.tall);
  const own = storeys(outline);
  const base = low.length ? Math.max(...low) : own && own < top - 2 ? own : Math.min(3, top);
  const towers = all.filter((p) => p.tall >= TOWER - 1 && p.tall > base + 2 && p.size > 60);
  return towers.length && towers.reduce((t, p) => t + p.size, 0) < size * 0.85 ? { base, towers } : null;
}

/** Pulls the walls of a block back off our road, which is wider than the real one in places. */
function trimmed(site: Site, turn: number, [x, y, w, d]: Slab): Slab | null {
  const reach = Math.hypot(w, d) / 2;
  if (site.gap(x, y).gap > reach + VERGE + 0.4) return [x, y, w, d];
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  for (let go = 0; go < 14; go++) {
    let worst = 0;
    let [wi, wj] = [0, 0];
    for (let i = 0; i <= 8; i++) {
      for (let j = 0; j <= 8; j++) {
        const [a, b] = [(i / 8 - 0.5) * w, (j / 8 - 0.5) * d];
        const over = VERGE + 0.35 - site.gap(x + a * c - b * s, y + a * s + b * c).gap;
        if (over > worst) [worst, wi, wj] = [over, i, j];
      }
    }
    if (!worst) return [x, y, w, d];
    const cut = Math.min(worst * 1.1 + 0.1, 4);
    if ((Math.min(wi, 8 - wi) / 8) * w < (Math.min(wj, 8 - wj) / 8) * d) {
      const way = wi < 4 ? 1 : -1;
      w -= cut;
      x += ((way * cut) / 2) * c;
      y += ((way * cut) / 2) * s;
    } else {
      const way = wj < 4 ? 1 : -1;
      d -= cut;
      x -= ((way * cut) / 2) * s;
      y += ((way * cut) / 2) * c;
    }
    if (Math.min(w, d) < 2.5) return null;
  }
  return null;
}

export const cornersOf = ([x, y, w, d]: Slab, turn: number, room = 0): Point[] => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => {
    const [a, b] = [i * (w / 2 + room), j * (d / 2 + room)];
    return [x + a * c - b * s, y + a * s + b * c];
  });
};

interface Wall {
  wide: number;
  mx: number; // the middle of it, and which way is out
  my: number;
  ox: number;
  oy: number;
  lap: Facing;
  other: Facing | null; // any street at all
  shops: Facing | null; // one with shops on it
}

/**
 * The walls of a shop that get windows and a sign. Right on a street, every wall that looks at
 * one. Further back, just the best of them. Failing that, whichever looks over a car park. A
 * back lane only counts for a shop the map says is really there.
 */
function shopWalls<W extends Wall>(walls: W[], real: boolean, parking: (x: number, y: number) => boolean) {
  const looks = walls.flatMap((wall) => {
    if (wall.lap.gap < SET_BACK && wall.lap.towards > 0.6) return [{ wall, gap: wall.lap.gap, ours: true }];
    if (wall.shops && wall.shops.gap < SET_BACK && wall.shops.towards > 0.75) return [{ wall, gap: wall.shops.gap, ours: false }];
    return [];
  });
  const close = looks.filter(({ gap, ours }) => gap < (ours ? 16 : 9));
  if (close.length) return close;
  const best = (from: typeof looks) => (from.length ? [from.reduce((a, b) => (b.wall.wide - b.gap > a.wall.wide - a.gap ? b : a))] : []);
  const ours = looks.filter((look) => look.ours);
  if (looks.length) return best(ours.length ? ours : looks); // the lap first, where you'll see it
  const lots = walls.filter(({ mx, my, ox, oy }) => [3, 6, 10].some((d) => parking(mx + ox * d, my + oy * d)));
  if (lots.length) return best(lots.map((wall) => ({ wall, gap: 12, ours: false })));
  return real ? best(walls.map((wall) => ({ wall, gap: Math.min(wall.other?.gap ?? 12, 12), ours: false }))) : [];
}

export function putBuildings(site: Site, names: Names, stations: Set<Outline>): Building[] {
  const { survey, dice, box, solid, taken } = site;
  const { facts } = survey;
  const finish = FINISH[survey.environment];
  const { kit } = site;
  const zones = (words: RegExp) => {
    const mask = new Mask(box, 2);
    for (const a of facts.areas) if (words.test(a.kind)) mask.fill(a.rings);
    return mask;
  };
  const trade = zones(/^land_use:(retail|commercial)$/);
  const works = zones(/^land_use:(industrial|school|hospital|military|farmyard)$/);
  const industry = zones(/^land_use:(industrial|railway)$/);
  const street = nearestOf(facts.ways.filter(paved));
  const parade = nearestOf(facts.ways.filter(fronted));
  const parking = new Mask(box, 2);
  for (const w of facts.ways) if (w.tags.amenity === "parking") parking.fill([w.line]);
  const built = new Mask(box, 1);
  for (const { shape, kind } of facts.outlines) if (kind !== "roof") built.fill([shape]);
  /** Whether you can see from one spot to another without somebody else's building in the way. */
  const sees = ([ax, ay]: Point, [bx, by]: Point, far: number, own: Point[]) => {
    const long = Math.hypot(bx - ax, by - ay) || 1;
    for (let d = 1.6; d < far; d += 1.5) {
      const [x, y] = [ax + ((bx - ax) * d) / long, ay + ((by - ay) * d) / long];
      if (built.at(x, y) && !inside(x, y, own)) return false;
    }
    return true;
  };
  const prayers = [...facts.dots, ...facts.ways.map(({ tags, line }) => ({ tags, at: middle(line) }))].filter(({ tags }) => tags.amenity === "place_of_worship");
  /** Who worships in a building, if anybody. */
  const faith = ({ shape, kind }: Outline): Style | "church" | null => {
    if (kind === "mosque") return "mosque";
    const [x, y] = middle(shape);
    const here = prayers.find(({ at }) => inside(...at, shape) || Math.hypot(at[0] - x, at[1] - y) < 4);
    return here ? worship(here.tags.religion, here.tags.denomination) : null;
  };
  const inWays = (is: (tags: Way["tags"]) => boolean) => facts.ways.filter((w) => w.line.length > 3 && is(w.tags)).map((w) => w.line);
  const decks = inWays((t) => t.parking === "multi-storey");
  const phones = [...inWays((t) => t.telecom === "exchange").map(middle), ...facts.dots.filter((d) => d.tags.telecom === "exchange").map((d) => d.at)];
  const pumps = inWays((t) => /^(pumping_station|water_works)$/.test(t.man_made ?? "")).map(middle);
  /** Where the cars, the telephones or the power go. */
  const utility = ({ shape, kind }: Outline, size: number, at: Point): Style | null => {
    if (size > 250 && (kind === "parking" || decks.some((d) => inside(...at, d)))) return "carpark";
    if (phones.some((p) => inside(...p, shape))) return "exchange";
    return (kind === "transformer_tower" || (kind === "service" && size < 400) || pumps.some((p) => inside(...p, shape))) ? "substation" : null;
  };
  const style = (kind: Kind, prays: ReturnType<typeof faith>, size: number, wide: number, tall: number): Style | null => {
    if (kind === "church") return prays && prays !== "church" ? prays : pickStyle(kit.churches, dice.roll());
    if (kind === "shop") return pickStyle(kit.shops, dice.roll());
    if (kind === "flats") return tall <= 4 ? pickStyle(kit.flats, dice.roll()) : tall >= TOWER ? pickStyle(kit.towers, dice.roll()) : null;
    if (kind === "office") return tall >= TOWER ? "glass" : null
    if (kind !== "house") return null;
    const picked = pickStyle(kit.houses, dice.roll());
    // A row of terraces needs a street to stand on, and nobody put a mansion on stumps.
    if (picked === "terrace" && wide < 4) return "cottage";
    return picked === "queenslander" && (size > 420 || tall > 2) ? "brick" : picked;
  };
  const waiting = new Set(survey.shops); // for a building to go in

  /** Whatever is sold in here, or right outside where the map has put it on the footpath. */
  const sold = (shape: Point[], reach: number) => {
    const [x, y] = middle(shape);
    const ring = [...shape, shape[0]!];
    const near = Math.max(...shape.map((p) => Math.hypot(p[0] - x, p[1] - y))) + reach;
    return [...waiting].filter(
      ({ at }) => Math.hypot(at[0] - x, at[1] - y) < near && (inside(...at, shape) || away(...at, ring) < reach),
    );
  };

  const kindOf = (outline: Outline, size: number, x: number, y: number, sells: string[]): Kind => {
    const { kind } = outline;
    const tall = storeys(outline);
    if (sells.some((s) => /^(pub|bar)$/.test(s))) return "pub";
    if (size > 700 && sells.some((s) => /^(supermarket|department_store|mall|wholesale|doityourself|hardware|furniture)$/.test(s))) return "market";
    if (size > 90 && sells.length && sells.every((s) => s === "office") && !/^(house|detached|apartments)$/.test(kind)) return "office";
    if (size > 90 && industry.at(x, y) && sells.every((s) => /^(workshop|car_repair|tyres|car_parts|trade|office)$/.test(s)) && !/^(house|detached|roof)$/.test(kind)) return "works";
    const known = KINDS.find(([words]) => words.test(kind))?.[1];
    if (known === "shop" && !sells.length && tall >= 4) return "office"; // nobody has that much to sell
    if (size > 5000 && (known === "shop" || known === "market" || (!known && sells.length > 3))) return "market"; // a shopping centre
    if (known === "flats" && sells.length && tall < TOWER && size > 90) return "shop"; // with the flats over it
    if (tall >= TOWER && sells.length && known !== "flats") return "office";
    if (sells.length && known !== "flats" && known !== "church") return size > 2600 && !known ? "market" : "shop";
    if (known === "shed" && size > 120) return "hall";
    if (known === "works" && size < 60) return "shed";
    if (known === "market" && size < 300) return "shop";
    if (known === "house" && tall >= 5 && size > 160) return "flats";
    if (known) return known;
    if (size < 42) return "shed";
    if (tall >= 4 && size > 160) return "flats";
    if (works.at(x, y)) return "hall";
    if (trade.at(x, y)) return size > 1500 ? (tall >= 3 ? "office" : "market") : "shop";
    // Built hard up against a street full of shops, it's another shop.
    const front = Math.min(site.gap(x, y).gap, street(x, y)?.gap ?? 99) - Math.sqrt(size) / 2;
    if (front < 2.5 && size > 70 && survey.shops.filter((p) => Math.hypot(p.at[0] - x, p.at[1] - y) < 45).length > 2) return "shop";
    return size > 620 ? "hall" : "house";
  };

  const out: Building[] = [];
  const list: Job[] = facts.outlines
    // A shopping centre can be bigger than everything we draw, so take the bit of it that's here.
    .map((o) => (Math.abs(area(o.shape)) > 5000 ? { ...o, shape: clip(o.shape, box) } : o))
    .filter((o) => o.shape.length > 2)
    .map((outline) => ({ outline, size: Math.abs(area(outline.shape)), at: middle(outline.shape) }))
    .filter(({ outline, size, at }) => outline.kind !== "roof" && size >= 16 && holds(box, ...at) && survey.seaward(...at) < -2)
    .sort((a, b) => b.size - a.size);
  site.terrace(list.map(({ outline }) => outline.shape), (x, y) => site.lines.near(x, y, 7) || survey.seaward(x, y) > -8);
  /** Puts something up on the roof of what is already there. */
  const raise = (outline: Outline, on: Building) => build({ outline, size: Math.abs(area(outline.shape)), at: middle(outline.shape), on });
  const build = ({ outline, size, at, on }: Job): void => {
    if (!on && solid.at(...at)) {
      // Two maps, one building. Unless it's a tower, with the shops round the bottom drawn first.
      const under = storeys(outline) >= TOWER && out.find((b) => !b.up && b.levels < storeys(outline) - 2 && b.parts.some((p) => inside(...at, cornersOf(p, b.turn))));
      if (under) raise(outline, under);
      return;
    }
    const stands = on ? null : towersOf(outline, size);
    if (stands) outline = { ...outline, floors: stands.base, height: 0 };
    else if (outline.pieces) outline = { ...outline, floors: reaches(outline, size) };
    if (site.lines.at(...at) && !stations.has(outline)) return; // it's a roof over the platform
    const here = site.gap(...at);
    const cut = blocks(outline.shape, on ? 3 : size > 9000 ? 9 : here.gap < 70 ? 5 : 2);
    const { turn } = cut;
    const parts = cut.parts.map((p) => trimmed(site, turn, p)).filter((p) => p !== null).map(([x, y, w, d]): Slab => (on ? [x, y, w - 1.2, d - 1.2] : [x, y, w, d]));
    const left = parts.reduce((t, p) => t + p[2] * p[3], 0);
    if (!parts.length || left < size * (on ? 0.6 : 0.3)) return; // our road goes through it
    const found = on ? [] : sold(outline.shape, 6);
    for (const shop of found) waiting.delete(shop);
    let tall = storeys(outline);
    const hotel = outline.kind === "hotel" || (tall > 3 && found.some((f) => f.sells === "hotel"));
    const sells = found.map((f) => f.sells).filter((s) => !(hotel && s === "hotel"));
    // Shops along the bottom of a tower get a building of their own for it to stand on.
    const towers = stands?.towers ?? (!on && tall >= TOWER && sells.length ? [{ ...outline, pieces: [] }] : []);
    if (towers.length && !stands) outline = { ...outline, floors: (tall = 2), height: 0 };
    const use = on || hotel || stations.has(outline) ? null : utility(outline, size, at);
    let kind = on ? (/^(office|commercial|retail|bank)$/.test(outline.kind) ? "office" : "flats") : stations.has(outline) ? "station" : use ? "hall" : kindOf(outline, size, ...at, sells);
    const prays = faith(outline);
    if (prays && !sells.length && size > 60 && size < 1800 && /^(house|hall|church)$/.test(kind)) kind = "church";

    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const near = parts.some((p) => site.gap(p[0], p[1]).gap < CLOSE + Math.max(p[2], p[3]) / 2);
    /** Every outside wall, with how it faces the lap and the nearest other street. */
    const walls = parts.flatMap(([x, y, w, d], part) =>
      ([[0, -1, w, d], [1, 0, d, w], [0, 1, w, d], [-1, 0, d, w]] as const).flatMap(([nx, ny, wide, deep], side) => {
        const [ox, oy] = [nx * c - ny * s, nx * s + ny * c];
        const [mx, my] = [x + (ox * deep) / 2, y + (oy * deep) / 2];
        const hidden = parts.some((q, k) => k !== part && inside(mx + ox * 0.7, my + oy * 0.7, cornersOf(q, turn)));
        if (hidden || wide < 3) return [];
        const facing = (px: number, py: number, gap: number): Facing => {
          const far = Math.hypot(px - mx, py - my) || 1;
          return { gap, towards: ((px - mx) * ox + (py - my) * oy) / far };
        };
        const lap = site.gap(mx, my);
        const on = site.road.at(lap.s);
        const other = street(mx, my);
        const shops = kind === "shop" || kind === "pub" ? parade(mx, my) : null;
        const open = (x: number, y: number, gap: number) => gap < SET_BACK && sees([mx, my], [x, y], gap, outline.shape);
        return [{
          part, side, wide, s: lap.s, mx, my, ox, oy,
          lap: facing(on.x, on.y, open(on.x, on.y, lap.gap) ? lap.gap : 99),
          other: other && facing(other.x, other.y, other.gap),
          shops: shops && facing(shops.x, shops.y, open(shops.x, shops.y, shops.gap) ? shops.gap : 99),
        }];
      }),
    );
    const feet = parts.flatMap((p) => [[p[0], p[1]] as Point, ...cornersOf(p, turn)]).map((p) => site.ground(...p)).sort((a, b) => a - b);
    const level = feet[feet.length >> 1]!;
    const fronts: Building["fronts"] = [];
    // How far out you can build before some bit of the wall's width is on the lap. Bends come closer at one end.
    const spare = ({ wide, mx, my, ox, oy, lap }: (typeof walls)[number], gap: number) => {
      if (lap.gap > gap + wide) return gap;
      for (let out = 0; out < gap; out += 0.4) {
        for (const t of [-0.5, -0.25, 0, 0.25, 0.5]) if (site.gap(mx + ox * out - oy * t * wide, my + oy * out + ox * t * wide).gap < 0) return Math.max(0, out - 0.4);
      }
      return gap;
    };
    const face = (wall: (typeof walls)[number], gap: number, signs: number[]) => fronts.push([wall.part, wall.side, round(spare(wall, gap)), signs]);
    let onRoad: number | null = null; // where it opens straight on to our footpath
    const cinema = size > 200 && sells.some((s) => /^(cinema|theatre)$/.test(s));
    const mall = kind === "market" && (size > 5000 || (size > 1500 && sells.includes("mall")));
    const showroom = kind === "market" && !mall && !sells.some((s) => /^(supermarket|department_store|mall)$/.test(s)) && (sells.length > 0 || size > 2600);
    if (mall) {
      // A way in on every side that has a street or a car park, and more on the long ones.
      const doors = walls.filter((w) => w.wide > 14 && (w.lap.gap < SET_BACK || (w.other?.gap ?? 99) < SET_BACK || parking.at(w.mx + w.ox * 8, w.my + w.oy * 8)));
      for (const wall of doors) face(wall, Math.min(wall.lap.gap, wall.other?.gap ?? 99, 12), Array.from({ length: clamp(Math.round(wall.wide / 60), 1, 4) }, () => names.sign("mall")));
    }
    if (kind === "shop" || kind === "pub") {
      const looks = shopWalls(walls, sells.length > 0, (x, y) => parking.at(x, y));
      // Nobody opens a shop where nobody can see it, so it must be somebody's workshop.
      if (!looks.length) kind = size > 90 ? "hall" : "shed";
      for (const { wall, gap, ours } of looks) {
        const count = kind === "pub" || cinema ? 1 : Math.max(1, Math.round(wall.wide / 7.5));
        // Everybody known to be in there gets a window, and whoever has the rest of the wall could be anyone.
        const first = fronts.length;
        const whose = (k: number) => (sells.length ? (k < sells.length ? sells[(first + k) % sells.length] : "") : kind === "pub" ? "pub" : "");
        face(wall, gap, Array.from({ length: count }, (_, k) => names.sign(whose(k))));
        if (ours && gap < 7) onRoad = onRoad === null ? wall.s : onRoad;
      }
    }
    if (kind !== "shop" && kind !== "pub" && !fronts.length && walls.length) {
      const called = mall ? SIGNED.mall : hotel && tall > 4 ? SIGNED.hotel : use ? SIGNED[use] : on ? "" : SIGNED[kind];
      // One front door, on the side nearest a street.
      const score = (w: (typeof walls)[number]) =>
        Math.max(w.lap.towards - w.lap.gap / 40, w.other ? w.other.towards - w.other.gap / 40 : -9) + Math.min(w.wide, 9) / 18 - Math.min(2, Math.abs(site.ground(w.mx + w.ox, w.my + w.oy) - level) / 2);
      const door = walls.reduce((a, b) => (score(b) > score(a) ? b : a));
      face(door, Math.min(door.lap.towards > 0.5 ? door.lap.gap : 99, door.other && door.other.towards > 0.5 ? door.other.gap : 99, 40), called && (sells.length || size > 260 || kind === "station") ? [names.sign((kind === "works" || showroom) && sells.length ? sells[0] : called)] : []);
    }

    const guess = { shop: dice.roll() < 0.35 ? 2 : 1, pub: 2, flats: 3, house: dice.roll() < 0.2 ? 2 : 1, hall: 1, shed: 1, garage: 1, church: 1, market: 1, office: 3, works: 1, station: 1 }[kind];
    const most = /^(flats|office)$/.test(kind) ? 80 : /^(shop|pub)$/.test(kind) ? 6 : mall ? 4 : use === "carpark" ? 10 : use ? 2 : 9;
    const levels = clamp(/^(shed|garage|church|works|station)$/.test(kind) || (kind === "market" && !mall) ? 1 : tall || (mall || use === "exchange" ? 2 : use === "carpark" ? 3 : use ? 1 : guess), 1, most);
    // You walk in off the ground, wherever the door is.
    const door = walls.find((w) => w.part === fronts[0]?.[0] && w.side === fronts[0][1]);
    const step = onRoad !== null ? site.up(onRoad) + 0.06 : (door ? site.ground(door.mx + door.ox, door.my + door.oy) : level) + 0.12;
    const homes = kind === "shop" && (KINDS.find(([words]) => words.test(outline.kind))?.[1] === "flats" || tall >= 3);
    const manner = use ?? (mall ? "mall" : showroom ? "showroom" : hotel && levels > 4 ? "hotel" : kind === "shop" && cinema ? "cinema" : homes && !towers.length && levels > 1 ? "shoptop"
      : style(kind, prays, size, Math.max(...fronts.map(([part, side]) => parts[part]![side % 2 ? 3 : 2]), 0), tall));
    const coat = (manner && COATS[manner]) || {};
    // On a hill the stumps are short at the top and long at the bottom.
    const lift = coat.lift ? clamp(coat.lift - (step - feet[0]!) * 0.6, 0.5, coat.lift) : 0;
    // The back can be dug into the hill, but not so far that it's a cellar: put another storey on, or
    // failing that go up some steps.
    const dug = feet.at(-1)! - 1.3 - (step + lift);
    const has = tall ? levels : (coat.levels ?? levels);
    const grows = !coat.levels && !use && !mall && /^(house|flats|shop|pub|office|hall)$/.test(kind);
    const high = grows && !on ? Math.min(Math.max(has, Math.ceil(dug / 2.8) + 1), has + 2) : has;
    const floor = on ? on.floor : Math.max(step, step + dug - (high - 1) * 2.8);
    // On a corner that falls away, the shopfront with a drop under it goes back to being a wall.
    const steps = fronts.filter(([part, side]) => {
      const w = walls.find((q) => q.part === part && q.side === side)!;
      return floor - site.ground(w.mx + w.ox, w.my + w.oy) < 1.2;
    });
    const flatRoof = /^(shop|flats|market|office)$/.test(kind) || !!use;
    const tin = kind !== "house" || dice.roll() < 0.4;
    const done: Building = {
      kind,
      ...(manner && { style: manner }),
      turn: round(turn, 4),
      parts: parts.map((p) => p.map((v) => round(v, 2)) as Slab),
      levels: high,
      ...(on && { up: on.levels }),
      floor: round(floor + lift, 2),
      low: round(feet[0]!, 2),
      roof: coat.roofs ? dice.pick(coat.roofs) : flatRoof ? dice.pick(finish.tin.slice(0, 3)) : kind === "station" ? dice.pick(finish.tin.slice(-2)) : dice.pick(tin ? finish.tin : finish.tiles),
      wall: coat.walls ? dice.pick(coat.walls) : kind === "shop" || kind === "market" ? dice.pick(SHOP_WALLS) : kind === "pub" || (kind === "house" && dice.roll() < 0.35) ? dice.pick(finish.bricks) : dice.pick(finish.homes),
      trim: dice.pick(kind === "flats" || kind === "office" ? ACCENTS : AWNINGS),
      seed: Math.floor(dice.roll() * 65536),
      near,
      fronts: on || !steps.length ? fronts : steps,
    };
    // Apply after the usual rolls so one known roof never changes its neighbours.
    if (outline.roofColor) done.roof = outline.roofColor;
    if (outline.facadeColor) done.wall = outline.facadeColor;
    out.push(done);
    for (const p of parts) {
      solid.fill([cornersOf(p, turn)]);
      taken.fill([cornersOf(p, turn, 0.6)]);
    }
    for (const tower of towers) raise(tower, done);
  };
  list.forEach((job) => build(job));

  // Shops the map knows about but has no building for: one goes up on the nearest street front.
  for (const { at } of [...waiting]) {
    if (!holds(box, ...at, -8)) continue;
    const ours = site.gap(...at);
    const on = site.road.at(ours.s);
    const other = parade(...at);
    const [px, py, gap] = other && other.gap < ours.gap ? [other.x, other.y, other.gap] : [on.x, on.y, ours.gap];
    const far = Math.hypot(px - at[0], py - at[1]);
    if (gap > 30 || far < 1) continue;
    const turn = Math.atan2(at[1] - py, at[0] - px) - Math.PI / 2; // its -y wall to the street
    const [wide, deep] = [round(dice.between(7, 10)), round(dice.between(10, 14))];
    const back = far - gap + Math.max(gap, 3.6) + deep / 2; // room for a footpath
    const mid: Point = [px - Math.sin(turn) * back, py + Math.cos(turn) * back];
    const shape = cornersOf([...mid, wide, deep], turn);
    const clear = [mid, ...shape].every(([x, y]) => !solid.near(x, y, 1.2) && site.gap(x, y).gap > 3 && (street(x, y)?.gap ?? 9) > 2 && survey.seaward(x, y) < -4);
    if (!clear) continue;
    build({ outline: { shape, kind: "retail", height: 0, floors: 0 }, size: wide * deep, at: mid });
  }
  return out;
}
