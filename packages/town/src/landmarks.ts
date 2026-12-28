// The few things everybody knows a place by. Each one has a model of its own in the game, so all
// a town keeps is which ones they are, where they stand and which way they face. Where every
// number comes from is in docs/regions.

import { Flat, area, clamp, inside, middle, round, walk } from "./geo";
import type { Site } from "./site";
import { bridged } from "./spans";
import { EDGE, type Survey } from "./survey";
import type { Famed, Outline, Point, TownFile } from "./types";

/** Its middle is 0, 0. Along is the way it faces, and across is to the left of that. */
interface Known {
  at: [lat: number, lon: number];
  turn: number; // degrees anticlockwise from east
  high: number; // to the very top
  level: number; // metres above the sea it stands at, for when it's off the edge of the map
  feet: Array<[along: number, across: number, long: number, wide: number]>; // where nobody can drive
  deck?: { wide: number; thick: number; line: Array<[along: number, across: number, top: number]> }; // of a bridge, from the sea up
}

export const LANDMARKS: Record<Famed, Known> = {
  harbourbridge: {
    at: [-33.852287, 151.210699], turn: 62.3, high: 134, level: 0,
    feet: [[-280, 0, 56, 62], [280, 0, 56, 62]],
    deck: { wide: 48.8, thick: 4, line: [[-700, 0, 44], [-300, 0, 53], [0, 0, 57], [300, 0, 53], [430, 0, 50]] },
  },
  operahouse: { at: [-33.85712, 151.21516], turn: 0, high: 67, level: 4, feet: [[-4, 5, 112, 165]] },
  sydneytower: { at: [-33.87049, 151.208941], turn: 0, high: 309, level: 20, feet: [[0, 0, 11, 11]] },
  storybridge: {
    at: [-27.463705, 153.03575], turn: 91.7, high: 74, level: 0,
    feet: [[-141, 0, 16, 32], [141, 0, 16, 32], [-222, 0, 8, 28], [222, 0, 8, 28]],
    deck: { wide: 24, thick: 2.4, line: [[-540, 0, 22], [-222, 0, 33], [0, 0, 35], [222, 0, 33], [290, 0, 31]] },
  },
  brisbanewheel: { at: [-27.475323, 153.020895], turn: 121, high: 60, level: 5, feet: [[0, 0, 32, 14]] },
  q1: { at: [-28.006235, 153.429706], turn: 129, high: 322.5, level: 6, feet: [[0, 0, 49, 38]] },
  flindersstreet: { at: [-37.817848, 144.967132], turn: 20.2, high: 45, level: 6, feet: [[-161, 9.3, 266, 13], [-7, 0, 45, 32]] },
  artsspire: { at: [-37.821496, 144.968426], turn: 0, high: 162, level: 8, feet: [[0, 0, 44, 44]] },
  mcg: { at: [-37.820017, 144.983347], turn: 90, high: 85, level: 10, feet: [[0, 0, 300, 290]] },
  tasmanbridge: {
    at: [-42.864885, 147.34381], turn: 6.7, high: 60.5, level: 0,
    feet: [],
    deck: {
      wide: 17.5, thick: 2.6,
      // Up over the ships and down again, then round to the left at the far end.
      line: [[-520, 0, 15], [-475, 0, 18], [-300, 0, 36], [-150, 0, 46.5], [0, 0, 50], [150, 0, 46.5], [300, 0, 37], [475, 0, 25], [560, 9, 20], [650, 36, 15], [749, 89, 11]],
    },
  },
  kiamalight: { at: [-34.671811, 150.862589], turn: 0, high: 15.5, level: 17, feet: [[0, 0, 9, 9]] },
};

const SEEN = 14; // times its own height away, and it's just a dot over the roofs
const FURTHEST = 2300;
const HEAD = 6.7; // over our road, for a camera that rides high. The same as any other bridge
const SHIFT = 10; // metres one can be moved to get it off the road

type Where = [what: Famed, x: number, y: number, turn: number];

/** Everything famous that could be seen from the lap, the same few whatever the map has drawn there. */
function around({ facts }: Survey, line: readonly (readonly number[])[]): Where[] {
  const flat = new Flat(...facts.where);
  return (Object.keys(LANDMARKS) as Famed[]).flatMap((what): Where[] => {
    const { at, turn, high } = LANDMARKS[what];
    const [x, y] = flat.xy(at[1], at[0]);
    const far = Math.min(...line.map(([a, b]) => Math.hypot(a! - x, b! - y)));
    return far < Math.min(FURTHEST, Math.max(700, high * SEEN)) ? [[what, x, y, (turn * Math.PI) / 180]] : [];
  });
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
  LANDMARKS[where[0]].feet.map(([a, b, long, wide]) =>
    ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => to(where, a + (i * long) / 2, b + (j * wide) / 2)));

/** Nothing of it on the road, and plenty of room to drive under it. */
function clear(site: Site, where: Where): boolean {
  const { feet, deck } = LANDMARKS[where[0]];
  return site.lap.course.centreline.every(([x, y, width]) => {
    const [along, across] = from(where, [x, y]);
    const room = width / 2 + 1.7;
    if (feet.some(([a, b, long, wide]) => Math.abs(along - a) < long / 2 + room && Math.abs(across - b) < wide / 2 + room)) return false;
    const here = deck && deckAt(deck, along);
    if (!here || Math.abs(across - here.across) > deck.wide / 2 + room) return true;
    return here.top - deck.thick - site.base - site.up(site.gap(x, y).s) > HEAD;
  });
}

/** The famous things in sight of a lap, each standing on the ground and out of the way. */
export function famed(site: Site): Array<{ put: NonNullable<TownFile["landmarks"]>[number]; shapes: Point[][] }> {
  return around(site.survey, site.lap.course.centreline).flatMap((where) => {
    const [what, x, y, turn] = where;
    const { deck, level } = LANDMARKS[what];
    // A bridge has to meet both banks where it does. Anything else can budge up a little.
    const tries: Where[] = [where];
    for (let r = 2; r <= SHIFT && !deck; r += 2) for (let k = 0; k < 8; k++) tries.push([what, x + r * Math.cos((k * Math.PI) / 4), y + r * Math.sin((k * Math.PI) / 4), turn]);
    const put = tries.find((t) => clear(site, t));
    if (!put) return [];
    const flat = level - site.base;
    // Where the map has a hole or runs out, this is what the ground ought to be.
    const up = deck ? flat : Math.max(Math.abs(put[1]), Math.abs(put[2])) < EDGE ? clamp(site.ground(put[1], put[2]), flat - 12, flat + 12) : flat;
    return [{ put: [what, round(put[1], 2), round(put[2], 2), round(up, 2), round(turn, 4)], shapes: footprints(put) }];
  });
}

/** The survey with whatever the map had there taken out, so nothing gets built twice. */
export function without(survey: Survey, found: ReturnType<typeof famed>): Survey {
  const { facts } = survey;
  const shapes = found.flatMap((f) => f.shapes);
  const ours = ({ shape }: Pick<Outline, "shape">) => {
    const at = middle(shape);
    return shapes.some((s) => inside(...at, s) || (inside(...middle(s), shape) && Math.abs(area(shape)) < 1.8 * Math.abs(area(s))));
  };
  const decks = found.flatMap(({ put: [what, x, y, , turn] }): Array<(p: Point) => boolean> => {
    const { deck } = LANDMARKS[what];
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
