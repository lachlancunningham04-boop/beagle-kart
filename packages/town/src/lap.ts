// Turns a loop of real streets into a road worth racing: straights joined by round corners,
// a start with room for eight karts, and marks out of 100 so the best one can be picked.

import { Road, firstCorner, recovers, unfair } from "@beagle/kart";
import { courseFingerprint, type CourseFile, type Round, type Soft } from "@beagle/protocol";
import { forksOf, type Lie } from "./forks";
import { away, clamp, ease, lerp, peak, round, simplify, turned } from "./geo";
import { SLIMMEST, onFoot, surfaceOf, widthOf, type Roundabout, type Underfoot } from "./streets";
import type { Point, Way } from "./types";

const SPACING = 2;
const LEAD_IN = 44; // metres of road before the start line, room for four rows of karts
const RUN_OFF = 62; // and after the finish of a sprint, to pull up in
const STARTING = 7; // metres of road two karts want to line up on
const BROADEST = 22; // any wider and the race is only a car park
const VERGE = 1.2; // from the road's edge to the fence
const TIGHTEST = 9; // radius of the sharpest corner a kart gets round nicely
const HAIRPIN = 2.55; // radians. Anything sharper is a turn back the way you came
const GENTLE = 1 / 70; // anything straighter than this is as good as straight
const DOWNTOWN = 40; // marks out of 100 for being on the main streets
const ENOUGH = 2800; // laps to try
const APART = 14; // metres from the edge of one part of the lap to the edge of another
const FOOT = 5; // metres between looks at what's under us
const LANE = 8; // how wide the road is round a roundabout
const MOUTH = 9; // and the streets where they run into one
const RIDE = 9.5; // out from the middle of a roundabout to where you drive, at least
const STRAY = 15; // how far a corner may be cut from the real street

export interface Corner {
  s: number; // the middle of it
  turn: number; // radians, above 0 to the left
  radius: number;
}

/** A line made of straights and arcs, with no start yet. It comes back to where it began, unless it's `open`. */
export interface Loop {
  open: boolean;
  corners: Corner[];
  length: number;
  bend(s: number): number; // 1 / radius, above 0 to the left
  pose(s: number): [x: number, y: number, heading: number];
  under(s: number): Way | null; // the street or path it's on
  dots: ReadonlyArray<readonly [x: number, y: number, heading: number]>; // one every 10 metres
}

// Real streets are too tight for eight karts, so they're all let out to at least this.
const ROOM = { street: 9, dirt: 10, walk: 7 };
const ROUGH = 5.5; // metres each side of a dirt track to run wide on, and past that it's bush
const GRASS = 3.5; // and of a path through a park
const CHUNK = 12; // metres. How often that can change

/** Dirt or sand: anything with no kerb and no fence. */
const loose = (way: Way) => /dirt|sand/.test(surfaceOf(way));
const roadWidth = (way: Way | null) => (way ? Math.max(ROOM[loose(way) ? "dirt" : onFoot(way) ? "walk" : "street"], widthOf(way)) : ROOM.walk);

const FOOTPATH: Way = { tags: { highway: "footway" }, line: [], nodes: [] };

/** How much rough there'd be beside it with nothing in the way. */
const roughOf = (way: Way | null) => (!way || way.tags.bridge || way.tags.tunnel ? 0 : loose(way) ? ROUGH : /^(footway|cycleway|path)$/.test(way.tags.highway ?? "") && surfaceOf(way) !== "setts" ? GRASS : 0);

/** Corners that have to stay put, and how far they may be cut. */
type Pins = Map<Point, number>;

/**
 * Goes round the roundabouts the way a kart would: one sweep out past the middle, instead of
 * every little corner of the ring. Always the short way. The whole ring is open, so anybody who
 * wants the long way can have it.
 */
function rounded(street: readonly Point[], rounds: Roundabout[], open: boolean): { line: Point[]; pins: Pins } {
  let line = [...street];
  const pins: Pins = new Map();
  for (const { at: [cx, cy], r } of rounds) {
    const out = (p: Point) => Math.hypot(p[0] - cx, p[1] - cy);
    const on = line.map((p) => Math.abs(out(p) - r) < r * 0.3 + 0.5);
    const first = on.findIndex((v, i) => v && !on[(i + on.length - 1) % on.length]);
    if (first < 0 || on.filter(Boolean).length < 2) continue;
    line = [...line.slice(first), ...line.slice(0, first)];
    let last = 0;
    let sweep = 0;
    const angle = (p: Point) => Math.atan2(p[1] - cy, p[0] - cx);
    while (last + 1 < line.length && Math.abs(out(line[last + 1]!) - r) < r * 0.3 + 0.5) sweep += turned(angle(line[last + 1]!) - angle(line[last++]!));
    const from = angle(line[0]!);
    const across = turned(angle(line[last]!) - from);
    if (Math.abs(across) > 0.9) sweep = across;
    const wide = Math.max(r, Math.abs(sweep) > 3.6 ? 11 : RIDE);
    // Leave the arms alone until we're nearly there.
    const clear = wide * 2.2;
    let rest = line.slice(last + 1);
    const trim = (list: Point[]) => {
      const k = list.findIndex((p) => out(p) > clear);
      if (k < 0) return null;
      const [a, b] = [k ? list[k - 1]! : null, list[k]!];
      if (!a) return list;
      const t = (clear - out(a)) / (out(b) - out(a) || 1);
      return [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as Point, ...list.slice(k)];
    };
    const ahead = trim([line[last]!, ...rest]);
    const behind = ahead && trim([line[0]!, ...[...ahead].reverse()]);
    if (!behind || behind.length < 3) continue;
    rest = behind.reverse();
    const count = Math.abs(sweep) < 3.6 ? 1 : Math.ceil(Math.abs(sweep) / 1.65);
    const share = sweep / count;
    // Turning off at one, the corner gets cut anyway, so aim further in or you'd only clip the edge of it.
    let reach = count === 1 ? wide : wide / Math.cos(share / 2);
    const point = (out: number): Point => [cx + Math.cos(from + sweep / 2) * out, cy + Math.sin(from + sweep / 2) * out];
    const cutAt = (out: number) => {
      const [a, b, c] = [rest[rest.length - 1]!, point(out), rest[0]!];
      const turn = Math.abs(turned(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])));
      const most = Math.PI - Math.abs(sweep); // if the bends either side of it get ironed out
      return Math.max(1.2, (TIGHTEST + 0.5) * (1 / Math.cos((turn + Math.max(turn, most)) / 4) - 1));
    };
    if (count === 1) while (reach > 1 && reach + cutAt(reach) > wide + 0.6) reach -= 0.5;
    const apexes = Array.from({ length: count }, (_, k): Point => {
      const a = from + share * (k + 0.5);
      return [cx + Math.cos(a) * reach, cy + Math.sin(a) * reach];
    });
    for (const p of apexes) pins.set(p, count === 1 ? 1.2 : reach - wide);
    const was = line;
    line = [...rest, ...apexes];
    if (!open) continue;
    // Back to starting where it did, as long as that wasn't in the middle of one.
    const at = line.indexOf(street[0]!);
    if (at >= 0 && line[(at + line.length - 1) % line.length] === street[street.length - 1]) line = [...line.slice(at), ...line.slice(0, at)];
    else {
      const from = was.indexOf(street[0]!);
      line = [...was.slice(from), ...was.slice(0, from)];
    }
  }
  return { line, pins };
}

/** The street's own corners, without the wobbles in between. The finer it is, the more of them stay. */
function corners(street: readonly Point[], pins: Pins, fine: boolean, open: boolean): Point[] | null {
  const [slack, merge] = fine ? [1.6, 13] : [4, 24];
  const fewest = open ? 2 : 4;
  // Start somewhere that is certainly a corner: the point furthest from the first one.
  const far = open ? 0 : street.reduce((best, p, i) => {
    const d = Math.hypot(p[0] - street[0]![0], p[1] - street[0]![1]);
    return d > best[0] ? ([d, i] as const) : best;
  }, [0, 0] as readonly [number, number])[1];
  const round = [...street.slice(far), ...street.slice(0, far)];
  const ends = [0, ...(open ? [] : [Math.floor(round.length / 2)]), ...round.flatMap((p, i) => (pins.has(p) ? [i] : [])), open ? round.length - 1 : round.length];
  const cuts = [...new Set(ends)].sort((a, b) => a - b);
  const ring = [...round, round[0]!];
  const line = cuts.slice(1).flatMap((to, i) => simplify(ring.slice(cuts[i]!, to + 1), slack).slice(0, -1));
  if (open) line.push(round[round.length - 1]!);
  const inner = (i: number, room = 1) => !open || (i >= room && i < line.length - room); // the ends of a sprint stay where they are

  const get = (i: number) => line[(i + line.length) % line.length]!;
  const leg = (i: number) => Math.hypot(get(i + 1)[0] - get(i)[0], get(i + 1)[1] - get(i)[1]);
  const bend = (i: number) => {
    const [a, b, c] = [get(i - 1), get(i), get(i + 1)];
    return turned(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]));
  };
  // Where paths join they often double back a few metres. Nobody drives that: carry straight on.
  for (let go = 0; go < 40; go++) {
    const at = line.findIndex((p, i) => inner(i) && !pins.has(p) && Math.abs(bend(i)) > HAIRPIN && Math.min(leg(i - 1), leg(i)) < 60);
    if (at < 0) break;
    line.splice(at, 1);
    if (line.length < fewest) return null;
  }
  // Two corners on top of each other become one, where the streets either side would cross.
  for (let go = 0; go < 60; go++) {
    let shortest = merge;
    let at = -1;
    for (let i = 0; i < line.length; i++) {
      if (inner(i) && inner(i + 1) && leg(i) < shortest && !pins.has(get(i)) && !pins.has(get(i + 1))) [shortest, at] = [leg(i), i];
    }
    if (at < 0) break;
    const [a, b, c, d] = [get(at - 1), get(at), get(at + 1), get(at + 2)];
    const [ux, uy, vx, vy] = [b[0] - a[0], b[1] - a[1], c[0] - d[0], c[1] - d[1]];
    const cross = ux * vy - uy * vx;
    const t = ((d[0] - a[0]) * vy - (d[1] - a[1]) * vx) / cross;
    let meet: Point = [a[0] + ux * t, a[1] + uy * t];
    const mid: Point = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2];
    if (!(Math.hypot(meet[0] - mid[0], meet[1] - mid[1]) < 22)) meet = mid;
    line.splice(at, 1, meet);
    line.splice((at + 1) % line.length, 1);
    if (line.length < fewest) return null;
  }
  for (let i = line.length - 1; i >= 0; i--) if (inner(i) && !pins.has(line[i]!) && Math.abs(bend(i)) < 0.05) line.splice(i, 1);
  return line.length < fewest ? null : line;
}

/** Straights and arcs along the street, or null where a kart wouldn't fit. */
export function smooth(street: readonly Point[], ground: Underfoot, rounds: Roundabout[] = [], open = false): Loop | null {
  const { line, pins } = rounded(street, rounds, open);
  return along(line, pins, ground, true, open) ?? along(line, pins, ground, false, open);
}

function along(street: readonly Point[], pins: Pins, ground: Underfoot, fine: boolean, open: boolean): Loop | null {
  const line = corners(street, pins, fine, open);
  if (!line) return null;
  const n = line.length;
  const legs = line.map((p, i) => {
    const q = line[(i + 1) % n]!;
    return { length: Math.hypot(q[0] - p[0], q[1] - p[1]), way: Math.atan2(q[1] - p[1], q[0] - p[0]) };
  });
  // On a sprint the last leg would be the one back to the start. Nobody goes along it.
  if (open) legs[n - 1] = { length: 0, way: legs[n - 2]!.way };
  const turns = line.map((_, i) => (open && !i ? 0 : turned(legs[i]!.way - legs[(i + n - 1) % n]!.way)));
  if (turns.some((t) => Math.abs(t) > HAIRPIN)) return null;
  const tan = turns.map((t) => Math.tan(Math.abs(t) / 2));
  // As round as it can be without leaving the street, then squeezed to fit between its neighbours.
  // There's less room to cut a corner on a path than there is on a street.
  const cuts = line.map((p) => pins.get(p) ?? clamp(roadWidth(ground.at(...p)), 4, 9));
  const radius = turns.map((t, i) => clamp(cuts[i]! / (1 / Math.cos(t / 2) - 1), TIGHTEST + 0.5, 170));
  for (let go = 0; go < 6; go++) {
    legs.forEach(({ length }, i) => {
      if (open && i === n - 1) return;
      const j = (i + 1) % n;
      const need = radius[i]! * tan[i]! + radius[j]! * tan[j]! + 0.8;
      if (need <= length) return;
      // Take it from the wider of the two first.
      const k = radius[i]! > radius[j]! ? i : j;
      const other = k === i ? j : i;
      const left = (length - 0.8 - radius[other]! * tan[other]!) / tan[k]!;
      radius[k] = Math.max(left, Math.min(radius[k]!, radius[other]!, ((length - 0.8) * 0.5) / tan[k]!));
    });
  }
  if (radius.some((r) => r < TIGHTEST)) return null;

  const pieces: Array<[from: number, x: number, y: number, heading: number, bend: number]> = [];
  const out: Corner[] = [];
  const inner = (i: number) => !open || (i > 0 && i < n - 1);
  let s = 0;
  for (let i = 0; i < n; i++) {
    const [x, y] = line[i]!;
    const [come, go] = [legs[open && !i ? 0 : (i + n - 1) % n]!.way, legs[i]!.way];
    const cut = radius[i]! * tan[i]!;
    const arc = radius[i]! * Math.abs(turns[i]!);
    pieces.push([s, x - Math.cos(come) * cut, y - Math.sin(come) * cut, come, Math.sign(turns[i]!) / radius[i]!]);
    if (inner(i)) out.push({ s: s + arc / 2, turn: turns[i]!, radius: radius[i]! });
    s += arc;
    pieces.push([s, x + Math.cos(go) * cut, y + Math.sin(go) * cut, go, 0]);
    if (open && i === n - 1) break;
    const straight = legs[i]!.length - cut - radius[(i + 1) % n]! * tan[(i + 1) % n]!;
    if (straight < 0.3) return null;
    s += straight;
  }
  const length = s;
  const piece = (at: number) => {
    let k = pieces.length - 1;
    while (k && pieces[k]![0] > at) k--;
    return pieces[k]!;
  };
  const wrap = (at: number) => (open ? at : ((at % length) + length) % length);
  let feet: Array<Way | null> = [];
  const loop: Loop = {
    open,
    corners: out,
    length,
    bend: (at) => piece(wrap(at))[4],
    pose(at) {
      const [from, x, y, h, k] = piece(wrap(at));
      const d = wrap(at) - from;
      if (k === 0) return [x + Math.cos(h) * d, y + Math.sin(h) * d, h];
      return [x + (Math.sin(h + k * d) - Math.sin(h)) / k, y - (Math.cos(h + k * d) - Math.cos(h)) / k, h + k * d];
    },
    under: (at) => feet[clamp(Math.floor(wrap(at) / FOOT), 0, feet.length - 1)] ?? null,
    dots: [],
  };
  const whole = open ? street : [...street, street[0]!];
  if (out.some((c) => { const [x, y] = loop.pose(c.s); return away(x, y, whole) > STRAY; })) return null;
  const dots = (loop.dots = Array.from({ length: Math.floor(length / 10) }, (_, i) => loop.pose(i * 10)));
  let was: Way | null = null;
  feet = Array.from({ length: Math.ceil(length / FOOT) }, (_, i) => (was = ground.at(...loop.pose((i + 0.5) * FOOT)) ?? was));
  const half = dots.map((_, i) => roadWidth(loop.under(i * 10)) / 2 + APART / 2);
  for (let i = 0; i < dots.length; i++) {
    const [x, y] = dots[i]!;
    for (let j = i + 7; j < dots.length && (open || j < i + dots.length - 7); j++) {
      const [dx, dy] = [x - dots[j]![0], y - dots[j]![1]];
      if (dx * dx + dy * dy < (half[i]! + half[j]!) ** 2) return null;
    }
  }
  return loop;
}

/** The same road, driven the other way. */
export const backwards = (loop: Loop): Loop => ({
  open: loop.open,
  length: loop.length,
  corners: loop.corners.map((c) => ({ ...c, s: loop.length - c.s, turn: -c.turn })).reverse(),
  bend: (s) => -loop.bend(loop.length - s),
  pose(s) {
    const [x, y, h] = loop.pose(loop.length - s);
    return [x, y, h + Math.PI];
  },
  under: (s) => loop.under(loop.length - s),
  dots: [...loop.dots].reverse(),
});

/** A roundabout the lap goes through, and the part of the lap that does. */
interface Through {
  round: Round;
  from: number;
  to: number;
}

/** The roundabouts with room for the whole ring: nothing built on it, and nothing else of ours near it. */
export function ringsOf(loop: Loop, rounds: Roundabout[], built: Sights["built"]): Through[] {
  return rounds.flatMap(({ at: [cx, cy], r }): Through[] => {
    const ride = Math.max(r, RIDE);
    const outer = ride + LANE / 2;
    const far = (s: number) => { const [x, y] = loop.pose(s); return Math.hypot(x - cx, y - cy); };
    let [middle, least] = [0, Infinity];
    for (let s = 0; s < loop.length; s += 1) if (far(s) < least) [middle, least] = [s, far(s)];
    const island = Math.min(ride - LANE / 2, least - 1.6); // some turn off so sharply they'd clip it
    if (island < 3 || least > outer - 2) return [];
    let [from, to] = [middle, middle];
    while (far(from) < outer && middle - from < 60) from -= 0.5;
    while (far(to) < outer && to - middle < 60) to += 0.5;
    // In once and out once, and not back past it later on.
    for (let s = loop.open ? 0 : to + 24; s < (loop.open ? loop.length : from + loop.length - 24); s += 2) if ((!loop.open || s < from - 24 || s > to + 24) && far(s) < outer + roadWidth(loop.under(s)) / 2 + 4) return [];
    const angle = (s: number) => { const [x, y] = loop.pose(s); return Math.atan2(y - cy, x - cx); };
    if (Math.abs(turned(angle(to) - angle(from))) < 0.7) return []; // the way in and the way out are on top of each other
    for (let a = 0; a < 6.28; a += 0.1) for (const d of [island + 1, ride, outer, outer + VERGE]) {
      if (built(cx + Math.cos(a) * d, cy + Math.sin(a) * d)) return [];
    }
    return [{ round: [round(cx, 2), round(cy, 2), round(island, 2), round(outer, 2)], from, to }];
  }).filter((a, i, all) => all.every((b, j) => j >= i || Math.hypot(a.round[0] - b.round[0], a.round[1] - b.round[1]) > a.round[3] + b.round[3] + 20));
}

/** Stretches with nothing sharper than a gentle bend, longest first. */
function straights(loop: Loop): Array<{ from: number; length: number }> {
  const steps = Math.floor(loop.length / 2);
  const easy = Array.from({ length: steps }, (_, i) => Math.abs(loop.bend(i * 2)) < GENTLE);
  if (loop.open) easy[0] = false; // no run goes on over the join
  const first = easy.indexOf(false);
  if (first < 0) return [{ from: 0, length: loop.length }];
  const out: Array<{ from: number; length: number }> = [];
  let run = 0;
  for (let k = 1; k <= steps; k++) {
    if (easy[(first + k) % steps]) run++;
    else if (run) {
      out.push({ from: ((first + k - run) % steps) * 2, length: run * 2 });
      run = 0;
    }
  }
  return out.sort((a, b) => b.length - a.length);
}

/** What the marks are given for. */
export interface Sights {
  main(x: number, y: number, way: Way | null): number; // how much of a main street it is, 0 to 1
  shops: Point[];
  busy(x: number, y: number): boolean; // a shop close by
  water(x: number, y: number): boolean;
  wet: boolean; // a town with water, where a lap that never sees it is missing something
  built(x: number, y: number): boolean; // a building in the way
  height(x: number, y: number): number;
  landmarks: Landmark[];
  down: Lie["down"]; // what it's like underneath
  ways: Way[]; // everything there is to race on
}

/** Something worth driving past. */
export interface Landmark {
  what: string;
  worth: number; // marks
  ours?: true; // has a model of its own, so a lap past it goes to the front of the queue
  brief?: true; // gone in a moment, like a bridge overhead, so once past it is plenty
  near(x: number, y: number, way?: Way | null): boolean;
}

/** What sort of race a lap is. The four on offer are different sorts, if the town has them. */
export type Sort = "beach" | "rally" | "twisty" | "flat out" | "hilly" | "long" | "quick" | "sprint" | "main street" | "back streets";

export interface Lap {
  sort: Sort;
  sorts: Sort[]; // everything it could be called
  course: CourseFile;
  road: Road;
  corners: Array<Corner & { s: number }>; // measured from the start of the course file
  marks: number;
  why: Record<string, number>;
  passes: string[]; // the landmarks it goes by
  along: string[]; // and its main streets, the biggest first. Real, so only ever for the map
  under(s: number): Way | null; // the street or path it's on, measured the same way
}

/**
 * Marks for a loop. The table in docs/planning/edition-3.md was for wide roads and long straights.
 * These want more corners, more paths and a road that keeps changing size.
 */
function judge(loop: Loop, { main, busy, water, built, height, landmarks, wet: coast }: Sights) {
  const km = loop.length / 1000;
  const real = loop.corners.filter((c) => Math.abs(c.turn) > 0.3);
  const tight = real.filter((c) => c.radius < 45);
  const lefts = tight.filter((c) => c.turn > 0).length;
  const mean = real.reduce((t, c) => t + c.radius, 0) / (real.length || 1);
  const spread = Math.sqrt(real.reduce((t, c) => t + (c.radius - mean) ** 2, 0) / (real.length || 1)) / (mean || 1);
  const runs = straights(loop);
  const long = runs.reduce((t, r) => t + Math.max(0, r.length - 90), 0) / loop.length; // the part of it that's just going straight
  const { dots } = loop;
  const ways = dots.map((_, i) => loop.under(i * 10));
  const sizes = ways.map(roadWidth);
  const usual = sizes.reduce((t, w) => t + w, 0) / sizes.length;
  const share = (test: (x: number, y: number, h: number, i: number) => boolean) => dots.filter((d, i) => test(...d, i)).length / dots.length;
  const paths = share((_x, _y, _h, i) => ways[i] !== null && onFoot(ways[i]!));
  const shops = share(busy);
  const beside = share((x, y, h) => [-70, -35, 35, 70].some((d) => water(x - Math.sin(h) * d, y + Math.cos(h) * d)));
  const ups = dots.map(([x, y]) => height(x, y));
  const climb = ups.reduce((t, u, i) => t + (loop.open && !i ? 0 : Math.max(0, u - ups[(i + ups.length - 1) % ups.length]!)), 0);
  const lost = share((x, y, h, i) => [-1, 0, 1].some((d) => built(x - Math.sin(h) * d * Math.min(5.5, sizes[i]! / 2 + 1.5), y + Math.cos(h) * d * Math.min(5.5, sizes[i]! / 2 + 1.5))));
  const through = share((x, y) => built(x, y));
  const seen = landmarks.map((l) => ({ ...l, share: share((x, y, _h, i) => l.near(x, y, ways[i]!)) })).filter((l) => l.share > (l.brief ? 0 : 0.04));
  const fun = {
    landmarks: Math.min(16, seen.reduce((t, l) => t + l.worth * (l.brief ? 1 : clamp(l.share * 7, 0, 1)), 0)),
    rhythm: 20 * peak(real.length / km, 3, 13, 30) + 5 * clamp(spread / 0.6, 0, 1) + 4 * peak(lefts / (tight.length || 1), -0.35, 0.5, 1.35),
    winding: 22 * clamp(1 - long / 0.6, 0, 1),
    plain: real.length < 6 ? -8 : 0, // once round the block
    paths: 15 * peak(paths, -0.03, 0.4, 1),
    sizes: 7 * clamp(Math.sqrt(sizes.reduce((t, w) => t + (w - usual) ** 2, 0) / sizes.length) / 2.2, 0, 1),
    passing: 8 * clamp(runs.filter((r) => r.length > 55).length / 2, 0, 1),
    view: coast ? 6 * clamp(shops * 2.2, 0, 1) + 7 * clamp(beside * 3, 0, 1) : 12 * clamp(shops * 2.2, 0, 1),
    time: loop.open ? 24 * peak(loop.length, 900, 2300, 3200) : 8 * peak(loop.length, 850, 1350, 1900),
    hills: 5 * peak(climb, 0, 22, 90),
    demolition: -120 * lost - 400 * through,
  };
  // First of all it's down the main streets in the middle of town. Everything else only picks between those.
  const streets = new Map<string, number>();
  let known = 0;
  dots.forEach(([x, y], i) => {
    const grand = main(x, y, ways[i]!);
    known += grand / dots.length;
    const { name } = ways[i]?.tags ?? {};
    if (name && grand > 0.4) streets.set(name, (streets.get(name) ?? 0) + grand);
  });
  const along = [...streets].filter(([, much]) => much > 4).sort((a, b) => b[1] - a[1]).map(([name]) => name);
  const why: Record<string, number> = { downtown: DOWNTOWN * clamp(known / 0.5, 0, 1) };
  for (const [k, v] of Object.entries(fun)) why[k] = k === "demolition" ? v : v * (1 - DOWNTOWN / 100);
  const wide = runs.filter((r) => r.length > 130).length;
  const sorts: Sort[] = [];
  if (share((_x, _y, _h, i) => ways[i]?.tags.beach !== undefined) * loop.length > 150) sorts.push("beach");
  if (share((_x, _y, _h, i) => ways[i] !== null && surfaceOf(ways[i]!) === "dirt") > 0.2) sorts.push("rally");
  if (real.length / km > 11.5 && long < 0.45) sorts.push("twisty");
  if (climb > 34) sorts.push("hilly");
  if (wide > 1 && runs[0]!.length > 240 && usual > 9.5 && real.length / km < 9) sorts.push("flat out");
  if (loop.open) sorts.push("sprint");
  else if (loop.length > 1620) sorts.push("long");
  return { why, along, sorts, passes: seen.sort((a, b) => b.worth - a.worth).map((l) => l.what), marks: Object.values(why).reduce((a, b) => a + b, 0) };
}

/** Where the start line goes: a straight with a street of shops beside it if there is one. */
function start(loop: Loop, { shops, main }: Sights, rings: Through[]): { line: number; good: number } | null {
  let best: { line: number; good: number } | null = null;
  // A sprint starts near one end, so there's some of it left.
  const [from, last] = loop.open ? [LEAD_IN, Math.min(LEAD_IN + 300, loop.length - 900)] : [0, loop.length];
  const ahead = (s: number, line: number) => (loop.open ? s - line : (((s - line) % loop.length) + loop.length) % loop.length);
  const first = (line: number) => loop.corners.filter((c) => Math.abs(c.turn) > 0.5 && ahead(c.s, line) > 12).sort((a, b) => ahead(a.s, line) - ahead(b.s, line))[0];
  for (let line = from; line < last; line += 6) {
    const clear = (from: number, to: number) => {
      for (let d = from; d <= to; d += 3) if (Math.abs(loop.bend(line + d)) > GENTLE) return false;
      return true;
    };
    if (!clear(-24, 30)) continue;
    // Eight karts want a street under them, not a footpath. Out on the sand there's room for everybody.
    const beach = (way: Way) => way.tags.beach === "yes" && widthOf(way) >= STARTING;
    if ([-22, -12, 0, 12].some((d) => { const way = loop.under(line + d); return !way || (onFoot(way) && !beach(way)) || widthOf(way) < 5; })) continue;
    let run = 30;
    while (run < 130 && Math.abs(loop.bend(line + run)) < GENTLE) run += 4;
    const [x, y] = loop.pose(line);
    const busy = shops.filter((p) => Math.hypot(p[0] - x, p[1] - y) < 45).length;
    // They all get to the first corner together, so it wants to be a wide one.
    const bend = first(line);
    const slim = bend !== undefined && [-12, 0, 12].some((d) => roadWidth(loop.under(bend.s + d)) < 8);
    const good = peak(run, 30, 85, 190) * 2 - (slim ? 4 : 0) - (loop.under(line)?.tags.beach ? 4 : 0) + Math.min(1.5, busy / 6) + 1.5 * main(x, y, loop.under(line)) - (rings.some((r) => onGrid(loop, r, line)) ? 5 : 0);
    if (!best || good > best.good) best = { line, good };
  }
  return best;
}

/** Whether a roundabout is where the karts line up. */
function onGrid(loop: Loop, { from, to }: Through, line: number): boolean {
  const after = (s: number) => (loop.open ? s - line + LEAD_IN : (((s - line + LEAD_IN) % loop.length) + loop.length) % loop.length);
  return after(from) < LEAD_IN + 20 || after(to) < LEAD_IN + 20 || after(from) > after(to) || after(to) > lengthFrom(loop, line) - 24;
}

/** Metres of road there'll be with the start line there. */
const lengthFrom = (loop: Loop, line: number) => (loop.open ? loop.length - line + LEAD_IN : loop.length);

function build(loop: Loop, line: number, id: string, name: string, rings: Through[], { built, water }: Pick<Sights, "built" | "water">): CourseFile {
  const shift = line - LEAD_IN;
  const pose = (s: number) => loop.pose(s + shift);
  const { open } = loop;
  const long = lengthFrom(loop, line);
  const own = (s: number) => (open ? s - shift : (((s - shift) % long) + long) % long);
  const count = Math.round(long / SPACING);
  const points = open ? count + 1 : count;
  const nth = (i: number) => (open ? clamp(i, 0, count) : ((i % count) + count) % count);
  // As wide as whatever we're driving on, and no sudden steps between one and the next.
  const sizes = Array.from({ length: points }, (_, i) => {
    const s = (i * long) / count;
    const [x, y, h] = pose(s);
    // Keep the generous planning envelope for bends and separation. Use the
    // street itself for driving and kerb placement, leaving room to pass.
    const way = loop.under(s + shift);
    const street = way && !loose(way) && !onFoot(way);
    let wide = Math.min(BROADEST, street ? Math.max(6.5, widthOf(way)) : roadWidth(way));
    if (rings.some((r) => { const past = s + shift - r.from + 14; const along = open ? past : ((past % long) + long) % long; return along >= 0 && along < r.to - r.from + 28; })) wide = Math.min(wide, MOUTH);
    // No wider than it can be without folding over on the inside of a bend, or going through a wall.
    for (const d of [-10, -5, 0, 5, 10]) wide = Math.min(wide, 2 * (1 / Math.max(1e-6, Math.abs(loop.bend(s + shift + d))) - 3.2));
    const real = Math.max(SLIMMEST, widthOf(loop.under(s + shift) ?? FOOTPATH));
    const shore = !water(x, y); // or it's a bridge
    for (let out = 2.5; out < wide / 2 + 1.8; out += 0.5) {
      const [a, b] = [1, -1].map((side): Point => [x - Math.sin(h) * out * side, y + Math.cos(h) * out * side]) as [Point, Point];
      if (built(...a) || built(...b)) wide = 2 * (out - 2.3);
      else if (shore && out > real / 2 + 1 && (water(...a) || water(...b))) wide = Math.max(real, 2 * (out - 2.3));
    }
    return Math.max(SLIMMEST, wide, lerp(SLIMMEST, STARTING, ease(-LEAD_IN + 4, -LEAD_IN + 16, -Math.abs(s - LEAD_IN + 8))));
  });
  const eased = (list: number[]) => list.map((_, i) => [-3, -2, -1, 0, 1, 2, 3].reduce((t, d) => t + list[nth(i + d)]!, 0) / 7);
  const soft = eased(eased(sizes));
  const width = (s: number) => soft[nth(Math.round((s / long) * count))]!;
  const marks = loop.corners.map((c) => ({ ...c, s: own(c.s) })).filter((c) => c.s > 0).sort((a, b) => a.s - b.s);
  const offset = (s: number, lateral: number): Point => {
    const [x, y, h] = pose(s);
    return [round(x - Math.sin(h) * lateral, 2), round(y + Math.cos(h) * lateral, 2)];
  };
  const stops = Array.from({ length: points }, (_, i) => (i * long) / count);
  const finish = long - RUN_OFF; // of a sprint

  /** Everywhere with no fence, and how far it is to whatever's in the way of there being more of it. */
  function roughs(): Soft[] {
    const spare = stops.map((s) => {
      if (s < LEAD_IN + 30 || (open && s > finish)) return 0; // there's a crowd here
      if (rings.some((r) => { const past = s + shift - r.from + 30; const along = open ? past : ((past % long) + long) % long; return along >= 0 && along < r.to - r.from + 60; })) return 0;
      let most = roughOf(loop.under(s + shift));
      const [x, y, h] = pose(s);
      if (water(x, y)) return 0;
      const half = width(s) / 2;
      for (let out = 0; out < most + 1.5; out += 0.5) {
        for (const side of [1, -1]) {
          const at: Point = [x - Math.sin(h) * (half + out) * side, y + Math.cos(h) * (half + out) * side];
          if (built(...at) || water(...at)) most = out - 1.5;
        }
        // Past the middle of a bend it would fold over on itself.
        if (half + out > 1 / Math.max(1e-6, Math.abs(loop.bend(s + shift))) - 1.5) most = Math.min(most, out - 0.5);
      }
      return most;
    });
    const found: Soft[] = [];
    const each = long / count;
    const reach = Math.ceil((CHUNK * 1.5) / each);
    for (let from = 0; from < long - CHUNK / 2; from += CHUNK) {
      // They overlap, so one's all the way out before the last one starts coming in.
      const middle = Math.round((from + CHUNK / 2) / each);
      let least = Infinity;
      for (let i = middle - reach; i <= middle + reach; i++) least = Math.min(least, spare[nth(i)]!);
      const rough = Math.floor(least * 2) / 2;
      if (rough < VERGE + 1) continue;
      const last = found.at(-1);
      const [a, b] = [Math.max(0, round(from - CHUNK, 1)), round(Math.min(long, from + CHUNK * 2), 1)];
      if (last && last[2] === rough && last[1] >= a) last[1] = b;
      else found.push([a, b, rough]);
    }
    return found;
  }

  const file: CourseFile = {
    id,
    name,
    fingerprint: "",
    closed: !open,
    laps: open ? 1 : 3,
    centreline: stops.map((s) => [...offset(s, 0), round(width(s), 2)]),
    barriers: [],
    gates: [LEAD_IN, ...(open ? [1, 2, 3, 4] : [1, 2, 3]).map((k) => round(LEAD_IN + (((open ? finish : long) - LEAD_IN) * k) / 4, 2))],
    scentLines: [],
    grid: [0, 1, 2, 3].flatMap((row) =>
      [1, -1].map((side) => {
        const s = LEAD_IN - 3 - row * 6;
        const lateral = side * Math.min(2.6, width(s) / 2 - 1.1);
        return [...offset(s, lateral), round(turned(pose(s)[2]), 3)] as [number, number, number];
      }),
    ),
  };
  if (rings.length) file.rounds = rings.map((r) => r.round);
  const rough = roughs();
  if (rough.length) file.soft = rough;
  const road = new Road(file);
  // Not in the middle of a corner, because that's where a kart gets put back.
  file.gates = file.gates.map((gate, k) => {
    if (!k) return gate;
    const tries = Array.from({ length: 11 }, (_, i) => i * 6).flatMap((d) => [d, -d]);
    if (open && k === 4) {
      // A finish wants to be seen coming, so it goes back to where there's a straight before it.
      const seen = (at: number) => [15, 30, 45].every((d) => Math.abs(turned(road.at(at - d).heading - road.at(at).heading)) < 0.3);
      tries.splice(0, tries.length, ...Array.from({ length: 26 }, (_, i) => -i * 6));
      const best = tries.find((d) => seen(gate + d) && recovers(road, gate + d));
      if (best !== undefined) return round(gate + best, 2);
    }
    return round(gate + (tries.find((d) => recovers(road, gate + d)) ?? 0), 2);
  });

  // Scent lines cut across the good corners, never the first one: the pack is still together.
  const packed = firstCorner(road)?.to ?? LEAD_IN;
  const scents: Array<{ s: number; turn: number; reach: number }> = [];
  for (const c of [...marks].sort((a, b) => Math.abs(b.turn) - Math.abs(a.turn))) {
    const reach = Math.round(clamp(Math.abs(c.turn) * c.radius * 0.5 + 14, 24, 34));
    const room = c.s - reach > packed + 8 && c.s + reach < (open ? finish : long - 4) && !rings.some((r) => {
      const middle = own((r.from + r.to) / 2);
      const apart = Math.abs(middle - c.s);
      return (open ? apart : Math.min(apart, long - apart)) < reach + (r.to - r.from) / 2 + 6;
    });
    if (scents.length < 3 && c.radius < 45 && Math.abs(c.turn) > 0.8 && room && scents.every((o) => Math.abs(o.s - c.s) > 110)) {
      scents.push({ s: c.s, turn: c.turn, reach });
    }
  }
  scents.sort((a, b) => a.s - b.s);
  file.scentLines = scents.map(({ s: apex, turn, reach }) => ({
    width: 3.6,
    path: Array.from({ length: reach + 1 }, (_, i) => {
      const s = apex - reach + 2 * i;
      const out = Math.max(0, width(s) / 2 - 1.9);
      return offset(s, Math.sign(turn) * lerp(out * 0.75, -out * 0.95, ease(0, 1, Math.min(1, Math.abs(s - apex) / reach))));
    }),
  }));
  file.barriers = ([1, -1] as const).map((side) => {
    const fence: Point[] = [];
    for (let s = 0; s < road.length - 0.5; s = road.next(s, side, VERGE, SPACING)) {
      const { x, y } = road.edge(s, side, VERGE);
      fence.push([round(x, 2), round(y, 2)]);
    }
    if (open) { const { x, y } = road.edge(road.length, side, VERGE); fence.push([round(x, 2), round(y, 2)]); }
    return fence;
  });
  // Something to sniff out on the way round the far side, where that's a good bit further.
  for (const { detour, span, from } of road.rings) {
    if (detour.length - 40 < span * 1.3 || from < packed) continue;
    const spare = (detour.length - 40) * 0.1 + 20;
    const path: Point[] = [];
    for (let s = spare; s <= detour.length - spare; s += SPACING) {
      const { x, y } = detour.at(s);
      path.push([round(x, 2), round(y, 2)]);
    }
    if (path.length > 5) file.scentLines.push({ width: 3.6, path });
  }
  file.scentLines.sort((a, b) => road.locate(...a.path[0]!).s - road.locate(...b.path[0]!).s);
  return { ...file, fingerprint: courseFingerprint(file) };
}

/** How wide a street can be before it's into somebody's front room. */
function roomAt(x: number, y: number, h: number, most: number, { built, water }: Pick<Sights, "built" | "water">): number {
  for (let out = 2; out < most / 2 + 1.8; out += 0.5) {
    if ([1, -1].some((side) => { const at: Point = [x - Math.sin(h) * out * side, y + Math.cos(h) * out * side]; return built(...at) || water(...at); })) return Math.max(SLIMMEST, 2 * (out - 2.3));
  }
  return most;
}

/**
 * The best few laps in town, or sprints if they're `open`, the best one first and no two of them
 * much alike. The ones that stay inside a `square` this many metres across get in first.
 */
export function bestLaps(streets: Point[][], ground: Underfoot, rounds: Roundabout[], sights: Sights, name: string, id: string, most = 4, open = false, square = Infinity): Lap[] {
  // Thousands of them, and lots are nearly the same.
  const step = Math.max(1, streets.length / ENOUGH);
  const good = streets
    .filter((_, i) => Math.floor(i / step) !== Math.floor((i - 1) / step))
    .flatMap((street) => {
      const loop = smooth(street, ground, rounds, open);
      return loop ? [{ loop, ...judge(loop, sights) }] : [];
    })
    .sort((a, b) => b.marks - a.marks);
  // A roundabout you can go either way round is good fun, and one you can't is a let-down. Working that out is slow, so only for the front runners.
  for (const g of good.slice(0, 300)) {
    const met = rounds.filter(({ at, r }) => g.loop.dots.some(([x, y]) => Math.hypot(x - at[0], y - at[1]) < r + 7));
    if (!met.length) continue;
    const whole = ringsOf(g.loop, met, sights.built).length;
    g.marks += Math.min(10, 5 * whole) - 7 * (met.length - whole);
  }
  const ours = new Set(sights.landmarks.filter((l) => l.ours).map((l) => l.what));
  const rank = new Map(good.map((g) => {
    const over = Math.max(...g.loop.dots.map(([x, y]) => Math.max(Math.abs(x), Math.abs(y)))) - square / 2;
    return [g, g.marks + 12 * g.passes.filter((p) => ours.has(p)).length - clamp(over * 0.5, 0, 60)];
  }));
  good.sort((a, b) => rank.get(b)! - rank.get(a)!);
  const out: Array<Lap & { dots: Point[] }> = [];
  const add = ({ loop, marks, why, passes, along, sorts }: (typeof good)[number], anyhow = false, alike = 32) => {
    if (out.length === most) return;
    // Cutting a corner can still clip a building the street goes round.
    for (let s = 0; s < loop.length; s += 1.5) {
      const [x, y] = loop.pose(s);
      if (sights.built(x, y)) return;
    }
    const dots = Array.from({ length: 60 }, (_, i): Point => {
      const [x, y] = loop.pose((i * loop.length) / 60);
      return [x, y];
    });
    if (out.some((other) => dots.filter(([x, y]) => away(x, y, open ? other.dots : [...other.dots, other.dots[0]!]) < 14).length > alike)) return;
    const other = backwards(loop);
    const [ours, theirs] = [loop, other].map((l) => ringsOf(l, rounds, sights.built)) as [Through[], Through[]];
    const [here, there] = [start(loop, sights, ours), start(other, sights, theirs)];
    if (!here && !there) return;
    const flip = (there?.good ?? -Infinity) > (here?.good ?? -Infinity);
    const way = flip ? other : loop;
    const { line } = (flip ? there : here)!;
    let course = build(way, line, id, name, (flip ? theirs : ours).filter((r) => !onGrid(way, r, line)), sights);
    let road = new Road(course);
    if (!anyhow && unfair(road).length) return;
    const forks = forksOf(course, road, {
      ...sights,
      under: (s) => way.under(s + line - LEAD_IN),
      follow: (street) => smooth(street, ground, [], true),
      wide: (x, y, h) => roomAt(x, y, h, roadWidth(ground.at(x, y, h)), sights),
    });
    if (forks.length) {
      course = { ...course, forks };
      course.fingerprint = courseFingerprint(course);
      road = new Road(course);
    }
    const own = (s: number) => (open ? s - line + LEAD_IN : (((s - line + LEAD_IN) % way.length) + way.length) % way.length);
    out.push({
      sort: "back streets", // until they can be told apart
      sorts,
      course,
      road,
      corners: way.corners.map((c) => ({ ...c, s: own(c.s) })).filter((c) => c.s > 0).sort((a, b) => a.s - b.s),
      marks: clamp(Math.round(marks), 0, 100),
      why,
      passes,
      along,
      under: (s) => way.under(s + line - LEAD_IN),
      dots,
    });
  };
  // The best one first, and then each of the others is for something the ones so far haven't got.
  type Good = (typeof good)[number];
  const sorted = (sort: Sort) => (g: Good) => g.sorts.includes(sort) && !out.some((o) => o.sorts.includes(sort));
  const brief = new Set(sights.landmarks.filter((l) => l.brief).map((l) => l.what));
  const grand = new Set(sights.landmarks.filter((l) => l.worth > 2 && !l.brief).map((l) => l.what));
  const under = (g: Good) => g.passes.some((p) => brief.has(p)) && !out.some((o) => o.passes.some((p) => brief.has(p)));
  const sight = (g: Good) => g.passes.some((p) => grand.has(p) && !out.some((o) => o.passes.includes(p)));
  for (const g of good) if (!out.length) add(g);
  const missing: Array<[is: (g: Good) => boolean, below: number]> = [
    [sorted("beach"), Infinity], // nobody comes to the seaside to stay off the sand
    [under, 30],
    [sorted("rally"), 30],
    [sight, 30],
    [sorted("twisty"), 25],
    [sight, 30],
    [sorted("flat out"), 25],
    [sorted("hilly"), 25],
  ];
  for (const [is, below] of missing) {
    const before = out.length;
    for (const g of good) if (out.length === before && rank.get(g)! > rank.get(good[0]!)! - below && is(g)) add(g);
  }
  for (const alike of [32, 42]) for (const g of good) add(g, false, alike);
  // A town with no fair laps still gets one. It'll be a squeeze.
  for (const g of good) if (!out.length) add(g, true);
  return out.sort((a, b) => b.marks - a.marks);
}

/** Calls each lap something different. The ones that aren't any sort in particular are told apart by where they go and how long they are. */
export function named(laps: Lap[]): Lap[] {
  const called = new Map<Lap, Sort>();
  const free = (sort: Sort) => ![...called.values()].includes(sort);
  // The fewer things one could be called, the sooner it gets to pick.
  for (const lap of laps.filter((l) => l.sorts.length).sort((a, b) => a.sorts.length - b.sorts.length)) {
    const sort = lap.sorts.find(free);
    if (sort) called.set(lap, sort);
  }
  const usual = laps.reduce((t, l) => t + l.road.raceLength, 0) / laps.length;
  const most: Array<[Sort, (l: Lap) => number, least: number]> = [
    ["quick", (l) => usual / l.road.raceLength, 1.12],
    ["long", (l) => l.road.raceLength / usual, 1.08],
    ["main street", (l) => l.why.downtown!, 0],
    ["back streets", () => 0, 0],
    ["long", (l) => l.road.raceLength / usual, 1],
    ["quick", (l) => usual / l.road.raceLength, 0],
  ];
  for (const [sort, much, least] of most) {
    const [lap] = laps.filter((l) => !called.has(l) && much(l) >= least).sort((a, b) => much(b) - much(a));
    if (lap && free(sort)) called.set(lap, sort);
  }
  return laps.map((l) => ({ ...l, sort: called.get(l) ?? "back streets" }));
}
