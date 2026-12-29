// Puts the real things from icons.ts round a town, and a big silly one from bigthings.ts by the
// start line of everywhere that hasn't got one right there. All a town keeps is which ones they
// are, where they stand and which way they face.

import { obvious, placeBigThing } from "./bigthings";
import { Flat, area, clamp, inside, middle, round, walk } from "./geo";
import { LANDMARKS, known, type Famed, type Known } from "./icons";
import type { Site } from "./site";
import { bridged } from "./spans";
import { EDGE, type Survey } from "./survey";
import type { Outline, Point, TownFile } from "./types";

const SEEN = 14; // times its own height away, and it's just a dot over the roofs
const FURTHEST = 2300;
const SKYLINE = 2200; // where the ones too far off to be there get stood instead, the same way from town but a lot closer
const FAR = 2300; // how far off most of them can be and still turn up
const LOOM = 0.065; // how much taller each metre away makes one, so a lighthouse up the coast can still be picked out
const LOCAL = 3000; // a lighthouse this close still belongs to the town
const POSTCARD = 2400; // and one of these goes first from this far, however tall the towers are
const REAL = 7; // how many can be there for real
const SPARE = 2; // and how many more on the skyline
const HEAD = 6.7; // over our road, for a camera that rides high. The same as any other bridge
const SHIFT = 10; // metres one can be moved to get it off the road

/** Whatever else is about, these are the ones on the tea towel. */
const POSTCARDS = new Set<Famed>(["harbourbridge", "operahouse", "q1", "storybridge", "flindersstreet", "mcg", "tasmanbridge", "byronlight"]);

type Where = [what: Famed, x: number, y: number, turn: number];
type Put = NonNullable<TownFile["landmarks"]>[number];
interface Seen {
  where: Where;
  high: number; // how tall to draw it
  off: number; // metres from the lap
  sky: boolean; // whether it's further away than it looks
}

/** Everything famous that could be seen from the lap, the same few whatever the map has drawn there. */
function around({ facts }: Survey, line: readonly (readonly number[])[]): Seen[] {
  const flat = new Flat(...facts.where);
  const [cx, cy] = [0, 1].map((k) => line.reduce((n, p) => n + p[k]!, 0) / line.length) as [number, number];
  const all = (Object.keys(LANDMARKS) as Famed[]).flatMap((what): Array<Seen & { real: boolean; marks: number }> => {
    const { at, turn, high, far = FAR, near = 0, as } = known(what);
    const [x, y] = flat.xy(at[1], at[0]);
    if (Math.max(Math.abs(x), Math.abs(y)) > far + 1500) return [];
    const off = Math.min(...line.map(([a, b]) => Math.hypot(a! - x, b! - y)));
    if (off < near || off > Math.max(far, 700)) return [];
    const facing = (turn * Math.PI) / 180;
    const real = off < Math.min(FURTHEST - 100, Math.max(700, high * SEEN));
    if (off < SKYLINE && Math.hypot(x, y) < SKYLINE + 60) {
      // Only the ones that borrow a model come in more than one size.
      const tall = as && off > high * SEEN ? high + LOOM * (off - high * SEEN) : high;
      return real || as ? [{ where: [what, x, y, facing], high: tall, off, sky: !real, real, marks: high / Math.max(60, off) }] : [];
    }
    const way = Math.atan2(y - cy, x - cx);
    const tall = as ? Math.min(Math.max(150, ((high * SKYLINE) / off) * 1.6), high + LOOM * SKYLINE) : high;
    return [{ where: [what, SKYLINE * Math.cos(way), SKYLINE * Math.sin(way), facing], high: tall, off, sky: true, real: false, marks: 1 - off / far }];
  });
  const best = (list: typeof all, count: number) => list.sort((a, b) => b.marks - a.marks).slice(0, count);
  return [...best(all.filter((a) => a.real), REAL), ...best(all.filter((a) => !a.real), SPARE)];
}

const from = ([, x, y, turn]: Where, [px, py]: Point): Point => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [(px - x) * c + (py - y) * s, (py - y) * c - (px - x) * s];
};

const to = ([, x, y, turn]: Where, along: number, across: number): Point => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [x + along * c - across * s, y + along * s + across * c];
};

/** Height of a bridge at some point along it, and how far off the middle its line has gone by then. */
export function deckAt({ line }: NonNullable<Known["deck"]>, along: number): { across: number; top: number } | null {
  if (along < line[0]![0] || along > line[line.length - 1]![0]) return null;
  const next = Math.max(1, line.findIndex(([d]) => d >= along));
  const [[a, a1, a2], [b, b1, b2]] = [line[next - 1]!, line[next]!];
  const t = (along - a) / (b - a);
  return { across: a1 + (b1 - a1) * t, top: a2 + (b2 - a2) * t };
}

const footprints = (where: Where): Point[][] =>
  known(where[0]).feet.map(([a, b, long, wide]) =>
    ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => to(where, a + (i * long) / 2, b + (j * wide) / 2)));

/** Nothing of it on the road, and plenty of room to drive under it. */
function clear(site: Site, where: Where): boolean {
  const { feet, deck, level } = known(where[0]);
  return site.lap.course.centreline.every(([x, y, width]) => {
    const [along, across] = from(where, [x, y]);
    const room = width / 2 + 1.7;
    if (feet.some(([a, b, long, wide]) => Math.abs(along - a) < long / 2 + room && Math.abs(across - b) < wide / 2 + room)) return false;
    const here = deck && deckAt(deck, along);
    if (!here || Math.abs(across - here.across) > deck.wide / 2 + room) return true;
    return level + here.top - deck.thick - site.base - site.up(site.gap(x, y).s) > HEAD;
  });
}

/** Everything famous in sight of a lap, each standing on the ground and out of the way, and the town's own big thing if there's none close by. */
export function famed(site: Site): Array<{ what: Famed | null; put: Put; shapes: Point[][] }> {
  const { centreline } = site.lap.course;
  const found = around(site.survey, centreline).flatMap(({ where, high, off, sky }) => {
    const [what, x, y, turn] = where;
    const { deck, level, as } = known(what);
    // A bridge has to meet both banks where it does. Anything else can budge up a little.
    const tries: Where[] = [where];
    for (let r = 2; r <= SHIFT && !deck; r += 2) for (let k = 0; k < 8; k++) tries.push([what, x + r * Math.cos((k * Math.PI) / 4), y + r * Math.sin((k * Math.PI) / 4), turn]);
    const put = sky ? where : tries.find((t) => clear(site, t));
    if (!put) return [];
    const flat = level - site.base;
    const there = Math.max(Math.abs(put[1]), Math.abs(put[2])) < EDGE;
    // Where the map has a hole or runs out, this is what the ground ought to be. Out past the edge there's no headland under it, so that comes with the model.
    const up = deck ? flat : there ? clamp(site.ground(put[1], put[2]), flat - 12, flat + 12) : sky ? Math.min(flat, site.survey.sea ? 0 : 5) : flat;
    const model = as ? `${sky && !there && level > 25 && as.startsWith("lighthouse") ? as.replace(/.(.)$/, "5$1") : as}${Math.round(high)}` : what;
    return [{ what, off, size: ((as ? 1 : 2) * high) / Math.max(40, off), card: off < POSTCARD && POSTCARDS.has(what), put: [model, round(put[1], 2), round(put[2], 2), round(up, 2), round(turn, 4)] as Put, shapes: sky ? [] : footprints(put) }];
  }).sort((a, b) => +b.card - +a.card || b.size - a.size);
  // One of the real ones is plenty when it's right there. A whole mountain or a bridge out the window counts from further off.
  const plenty = found.some(({ what, off }) => off < clamp(known(what).high * 2.5, 90, 380));
  const own = plenty ? null : placeBigThing(site, found.flatMap((f) => f.shapes));
  const real = found.map(({ what, put, shapes }) => ({ what, put, shapes }));
  if (!own) return real;
  // A lighthouse out on the point is still what a place is known for, unless it's a town like Bowen where everybody would say the mango.
  const first = found[0] && (found[0].card || (!obvious(site.survey.facts.where) && found[0].off < LOCAL)) ? 1 : 0;
  return [...real.slice(0, first), { what: null, ...own }, ...real.slice(first)];
}

/** The survey with whatever the map had there taken out, so nothing gets built twice. */
export function without(survey: Survey, found: ReturnType<typeof famed>): Survey {
  const { facts } = survey;
  const shapes = found.flatMap((f) => f.shapes);
  const ours = ({ shape }: Pick<Outline, "shape">) => {
    const at = middle(shape);
    return shapes.some((s) => inside(...at, s) || (inside(...middle(s), shape) && Math.abs(area(shape)) < 1.8 * Math.abs(area(s))));
  };
  const decks = found.flatMap(({ what, put: [, x, y, , turn] }): Array<(p: Point) => boolean> => {
    const deck = what && known(what).deck;
    if (!deck) return [];
    return [(p) => {
      const [along, across] = from([what, x, y, turn], p);
      const here = deckAt(deck, along);
      return here !== null && Math.abs(across - here.across) < deck.wide / 2 + 6;
    }];
  });
  return {
    ...survey,
    shops: survey.shops.filter(({ at }) => !shapes.some((s) => inside(...at, s))),
    facts: {
      ...facts,
      outlines: facts.outlines.filter((o) => !ours(o)).map((o) => (o.pieces?.some(ours) ? { ...o, pieces: o.pieces.filter((p) => !ours(p)) } : o)),
      ways: facts.ways.filter((way) => {
        if (!bridged(way) || !decks.length) return true;
        const spots = [...walk(way.line, 5)];
        return !decks.some((on) => spots.filter(([a, b]) => on([a, b])).length > spots.length / 2);
      }),
    },
  };
}
