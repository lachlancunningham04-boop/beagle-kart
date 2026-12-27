// Turns a loop of real streets into a road worth racing: straights joined by round corners,
// a start with room for eight karts, and marks out of 100 so the best one can be picked.

import { Road } from "@beagle/kart";
import { courseFingerprint, type CourseFile } from "@beagle/protocol";
import { away, clamp, ease, lerp, peak, round, simplify, turned } from "./geo";
import type { Point } from "./types";

const SPACING = 2;
const LEAD_IN = 44; // metres of road before the start line, room for four rows of karts
const TOWN = 10.5; // road widths
const WIDEST = 13;
const VERGE = 1.2; // from the road's edge to the fence
const TIGHTEST = 13; // radius of the sharpest corner a kart gets round nicely
const HAIRPIN = 2.55; // radians. Anything sharper is a turn back the way you came
const GENTLE = 1 / 70; // anything straighter than this is as good as straight
const CLOSEST = 27; // metres between two parts of the lap, so there is a block between them
const STRAY = 15; // how far a corner may be cut from the real street

export interface Corner {
  s: number; // the middle of it
  turn: number; // radians, above 0 to the left
  radius: number;
}

/** A line made of straights and arcs, with no start yet. */
export interface Loop {
  corners: Corner[];
  length: number;
  bend(s: number): number; // 1 / radius, above 0 to the left
  pose(s: number): [x: number, y: number, heading: number];
}

/** The street's own corners, without the wobbles in between. */
function corners(street: readonly Point[]): Point[] | null {
  // Start somewhere that is certainly a corner: the point furthest from the first one.
  const far = street.reduce((best, p, i) => {
    const d = Math.hypot(p[0] - street[0]![0], p[1] - street[0]![1]);
    return d > best[0] ? ([d, i] as const) : best;
  }, [0, 0] as readonly [number, number])[1];
  const round = [...street.slice(far), ...street.slice(0, far)];
  const half = Math.floor(round.length / 2);
  const line = [...simplify(round.slice(0, half + 1), 4).slice(0, -1), ...simplify([...round.slice(half), round[0]!], 4).slice(0, -1)];

  const get = (i: number) => line[(i + line.length) % line.length]!;
  const leg = (i: number) => Math.hypot(get(i + 1)[0] - get(i)[0], get(i + 1)[1] - get(i)[1]);
  const bend = (i: number) => {
    const [a, b, c] = [get(i - 1), get(i), get(i + 1)];
    return turned(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]));
  };
  // Where paths join they often double back a few metres. Nobody drives that: carry straight on.
  for (let go = 0; go < 40; go++) {
    const at = line.findIndex((_, i) => Math.abs(bend(i)) > HAIRPIN && Math.min(leg(i - 1), leg(i)) < 60);
    if (at < 0) break;
    line.splice(at, 1);
    if (line.length < 4) return null;
  }
  // Two corners on top of each other become one, where the streets either side would cross.
  for (let go = 0; go < 60; go++) {
    let shortest = 24;
    let at = -1;
    for (let i = 0; i < line.length; i++) {
      if (leg(i) < shortest) [shortest, at] = [leg(i), i];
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
    if (line.length < 4) return null;
  }
  for (let i = line.length - 1; i >= 0; i--) if (Math.abs(bend(i)) < 0.05) line.splice(i, 1);
  return line.length < 4 ? null : line;
}

/** Straights and arcs along the street, or null where a kart wouldn't fit. */
export function smooth(street: readonly Point[]): Loop | null {
  const line = corners(street);
  if (!line) return null;
  const n = line.length;
  const legs = line.map((p, i) => {
    const q = line[(i + 1) % n]!;
    return { length: Math.hypot(q[0] - p[0], q[1] - p[1]), way: Math.atan2(q[1] - p[1], q[0] - p[0]) };
  });
  const turns = line.map((_, i) => turned(legs[i]!.way - legs[(i + n - 1) % n]!.way));
  if (turns.some((t) => Math.abs(t) > HAIRPIN)) return null;
  const tan = turns.map((t) => Math.tan(Math.abs(t) / 2));
  // As round as it can be without leaving the street, then squeezed to fit between its neighbours.
  const radius = turns.map((t) => clamp(7.5 / (1 / Math.cos(t / 2) - 1), TIGHTEST + 1, 170));
  for (let go = 0; go < 6; go++) {
    legs.forEach(({ length }, i) => {
      const j = (i + 1) % n;
      const need = radius[i]! * tan[i]! + radius[j]! * tan[j]! + 2;
      if (need <= length) return;
      // Take it from the wider of the two first.
      const k = radius[i]! > radius[j]! ? i : j;
      const other = k === i ? j : i;
      const left = (length - 2 - radius[other]! * tan[other]!) / tan[k]!;
      radius[k] = Math.max(left, Math.min(radius[k]!, radius[other]!, ((length - 2) * 0.5) / tan[k]!));
    });
  }
  if (radius.some((r) => r < TIGHTEST)) return null;

  const pieces: Array<[from: number, x: number, y: number, heading: number, bend: number]> = [];
  const out: Corner[] = [];
  let s = 0;
  for (let i = 0; i < n; i++) {
    const [x, y] = line[i]!;
    const [come, go] = [legs[(i + n - 1) % n]!.way, legs[i]!.way];
    const cut = radius[i]! * tan[i]!;
    const arc = radius[i]! * Math.abs(turns[i]!);
    pieces.push([s, x - Math.cos(come) * cut, y - Math.sin(come) * cut, come, Math.sign(turns[i]!) / radius[i]!]);
    out.push({ s: s + arc / 2, turn: turns[i]!, radius: radius[i]! });
    s += arc;
    pieces.push([s, x + Math.cos(go) * cut, y + Math.sin(go) * cut, go, 0]);
    const straight = legs[i]!.length - cut - radius[(i + 1) % n]! * tan[(i + 1) % n]!;
    if (straight < 0.5) return null;
    s += straight;
  }
  const length = s;
  const piece = (at: number) => {
    let k = pieces.length - 1;
    while (pieces[k]![0] > at) k--;
    return pieces[k]!;
  };
  const wrap = (at: number) => ((at % length) + length) % length;
  const loop: Loop = {
    corners: out,
    length,
    bend: (at) => piece(wrap(at))[4],
    pose(at) {
      const [from, x, y, h, k] = piece(wrap(at));
      const d = wrap(at) - from;
      if (k === 0) return [x + Math.cos(h) * d, y + Math.sin(h) * d, h];
      return [x + (Math.sin(h + k * d) - Math.sin(h)) / k, y - (Math.cos(h + k * d) - Math.cos(h)) / k, h + k * d];
    },
  };
  const dots = Array.from({ length: Math.floor(length / 10) }, (_, i) => loop.pose(i * 10));
  for (let i = 0; i < dots.length; i++) {
    const [x, y] = dots[i]!;
    for (let j = i + 7; j < dots.length && j < i + dots.length - 7; j++) {
      const [dx, dy] = [x - dots[j]![0], y - dots[j]![1]];
      if (dx * dx + dy * dy < CLOSEST * CLOSEST) return null;
    }
  }
  const closed = [...street, street[0]!];
  return dots.some(([x, y], i) => i % 2 === 0 && away(x, y, closed) > STRAY) ? null : loop;
}

/** The same loop, driven the other way. */
export const backwards = (loop: Loop): Loop => ({
  length: loop.length,
  corners: loop.corners.map((c) => ({ ...c, s: loop.length - c.s, turn: -c.turn })).reverse(),
  bend: (s) => -loop.bend(loop.length - s),
  pose(s) {
    const [x, y, h] = loop.pose(loop.length - s);
    return [x, y, h + Math.PI];
  },
});

/** Stretches with nothing sharper than a gentle bend, longest first. */
function straights(loop: Loop): Array<{ from: number; length: number }> {
  const steps = Math.floor(loop.length / 2);
  const easy = Array.from({ length: steps }, (_, i) => Math.abs(loop.bend(i * 2)) < GENTLE);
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
  shops: Point[];
  busy(x: number, y: number): boolean; // a shop close by
  water(x: number, y: number): boolean;
  wet: boolean; // a town with water, where a lap that never sees it is missing something
  built(x: number, y: number): boolean; // a building in the way
  height(x: number, y: number): number;
  landmarks: Landmark[];
}

/** Something worth driving past. */
export interface Landmark {
  what: string;
  worth: number; // marks
  near(x: number, y: number): boolean;
}

export interface Lap {
  course: CourseFile;
  road: Road;
  corners: Array<Corner & { s: number }>; // measured from the start of the course file
  marks: number;
  why: Record<string, number>;
  passes: string[]; // the landmarks it goes by
}

/** Marks for a loop, by the table in docs/planning/edition-3.md. */
function judge(loop: Loop, { busy, water, built, height, landmarks, wet: coast }: Sights) {
  const km = loop.length / 1000;
  const real = loop.corners.filter((c) => Math.abs(c.turn) > 0.35);
  const tight = real.filter((c) => c.radius < 45);
  const lefts = tight.filter((c) => c.turn > 0).length;
  const mean = real.reduce((t, c) => t + c.radius, 0) / (real.length || 1);
  const spread = Math.sqrt(real.reduce((t, c) => t + (c.radius - mean) ** 2, 0) / (real.length || 1)) / (mean || 1);
  const runs = straights(loop);
  const passing = runs.filter((r) => r.length > 65).length;
  const dots = Array.from({ length: Math.floor(loop.length / 10) }, (_, i) => loop.pose(i * 10));
  const share = (test: (x: number, y: number, h: number) => boolean) => dots.filter((d) => test(...d)).length / dots.length;
  const shops = share(busy);
  const beside = share((x, y, h) => [-70, -35, 35, 70].some((d) => water(x - Math.sin(h) * d, y + Math.cos(h) * d)));
  const ups = dots.map(([x, y]) => height(x, y));
  const climb = ups.reduce((t, u, i) => t + Math.max(0, u - ups[(i + ups.length - 1) % ups.length]!), 0);
  const lost = share((x, y, h) => [-6, 0, 6].some((d) => built(x - Math.sin(h) * d, y + Math.cos(h) * d)));
  const seen = landmarks.map((l) => ({ ...l, share: share((x, y) => l.near(x, y)) })).filter((l) => l.share > 0.04);
  const why = {
    landmarks: Math.min(16, seen.reduce((t, l) => t + l.worth * clamp(l.share * 7, 0, 1), 0)),
    rhythm: 13 * peak(real.length / km, 2, 8, 15) + 6 * clamp(spread / 0.6, 0, 1) + 6 * peak(lefts / (tight.length || 1), -0.35, 0.5, 1.35),
    passing: 25 * clamp(passing / 3, 0, 1),
    view: coast ? 7 * clamp(shops * 2.2, 0, 1) + 8 * clamp(beside * 3, 0, 1) : 15 * clamp(shops * 2.2, 0, 1),
    time: 10 * peak(loop.length, 850, 1250, 1750),
    sight: 10 * clamp(1.15 - tight.reduce((t, c) => t + Math.abs(c.turn) * c.radius, 0) / loop.length, 0, 1),
    choices: 10 * clamp(tight.filter((c) => Math.abs(c.turn) > 0.9).length / 4, 0, 1),
    hills: 5 * peak(climb, 0, 22, 90),
    demolition: -120 * lost,
  };
  return { why, passes: seen.sort((a, b) => b.worth - a.worth).map((l) => l.what), marks: Object.values(why).reduce((a, b) => a + b, 0) };
}

/** Where the start line goes: a straight with a street of shops beside it if there is one. */
function start(loop: Loop, shops: Point[]): { line: number; good: number } | null {
  let best: { line: number; good: number } | null = null;
  for (let line = 0; line < loop.length; line += 6) {
    const clear = (from: number, to: number) => {
      for (let d = from; d <= to; d += 3) if (Math.abs(loop.bend(line + d)) > GENTLE) return false;
      return true;
    };
    if (!clear(-26, 42)) continue;
    let run = 42;
    while (run < 130 && Math.abs(loop.bend(line + run)) < GENTLE) run += 4;
    const [x, y] = loop.pose(line);
    const busy = shops.filter((p) => Math.hypot(p[0] - x, p[1] - y) < 45).length;
    const good = peak(run, 30, 85, 190) * 2 + Math.min(1.5, busy / 6);
    if (!best || good > best.good) best = { line, good };
  }
  return best;
}

function build(loop: Loop, line: number, id: string, name: string): CourseFile {
  const shift = line - LEAD_IN;
  const pose = (s: number) => loop.pose(s + shift);
  const own = (s: number) => (((s - shift) % loop.length) + loop.length) % loop.length;
  const count = Math.round(loop.length / SPACING);
  const bump = (s: number, middle: number, reach: number) => {
    const d = Math.abs(((((s - middle + loop.length / 2) % loop.length) + loop.length) % loop.length) - loop.length / 2);
    return 1 - ease(reach, reach + 25, d);
  };
  // Room to get past: off the start, into the first corner, and on the two longest straights.
  const marks = loop.corners.map((c) => ({ ...c, s: own(c.s) })).sort((a, b) => a.s - b.s);
  const first = marks.find((c) => c.s > LEAD_IN + 30 && Math.abs(c.turn) > 0.5);
  const wide: Array<[number, number]> = [[LEAD_IN, 30], ...(first ? [[first.s, 24] as [number, number]] : [])];
  for (const { from, length } of straights(loop).slice(0, 3)) if (length > 60) wide.push([own(from + length / 2), length / 2 - 20]);
  const width = (s: number) => lerp(TOWN, WIDEST, Math.max(...wide.map(([middle, reach]) => bump(s, middle, reach))));
  const offset = (s: number, lateral: number): Point => {
    const [x, y, h] = pose(s);
    return [round(x - Math.sin(h) * lateral, 2), round(y + Math.cos(h) * lateral, 2)];
  };
  const stops = Array.from({ length: count }, (_, i) => (i * loop.length) / count);

  // Scent lines cut across the good corners, never the first one: the pack is still together.
  const scents: Array<{ s: number; turn: number; reach: number }> = [];
  for (const c of [...marks].sort((a, b) => Math.abs(b.turn) - Math.abs(a.turn))) {
    const reach = Math.round(clamp(Math.abs(c.turn) * c.radius * 0.5 + 14, 24, 34));
    const room = c.s - reach > (first?.s ?? 0) + 30 && c.s + reach < loop.length - 4;
    if (scents.length < 3 && c.radius < 45 && Math.abs(c.turn) > 0.8 && room && scents.every((o) => Math.abs(o.s - c.s) > 110)) {
      scents.push({ s: c.s, turn: c.turn, reach });
    }
  }
  scents.sort((a, b) => a.s - b.s);
  const file: CourseFile = {
    id,
    name,
    fingerprint: "",
    closed: true,
    laps: 3,
    centreline: stops.map((s) => [...offset(s, 0), round(width(s), 2)]),
    barriers: [1, -1].map((side) => stops.map((s) => offset(s, side * (width(s) / 2 + VERGE)))),
    gates: [LEAD_IN, ...[1, 2, 3].map((k) => round(LEAD_IN + ((loop.length - LEAD_IN) * k) / 4, 2))],
    scentLines: scents.map(({ s: apex, turn, reach }) => ({
      width: 3.6,
      path: Array.from({ length: reach + 1 }, (_, i) => {
        const s = apex - reach + 2 * i;
        const out = width(s) / 2 - 1.9;
        return offset(s, Math.sign(turn) * lerp(out * 0.75, -out * 0.95, ease(0, 1, Math.min(1, Math.abs(s - apex) / reach))));
      }),
    })),
    grid: [0, 1, 2, 3].flatMap((row) =>
      [2.6, -2.6].map((lateral) => {
        const s = LEAD_IN - 3 - row * 6;
        return [...offset(s, lateral), round(turned(pose(s)[2]), 3)] as [number, number, number];
      }),
    ),
  };
  return { ...file, fingerprint: courseFingerprint(file) };
}

/** The best few laps in town, the best one first and no two of them much alike. */
export function bestLaps(streets: Point[][], sights: Sights, name: string, id: string, most = 4): Lap[] {
  const good = streets
    .flatMap((street) => {
      const loop = smooth(street);
      return loop ? [{ loop, ...judge(loop, sights) }] : [];
    })
    .sort((a, b) => b.marks - a.marks);
  if ((globalThis as any).PEEK) (globalThis as any).PEEK(good);
  const out: Array<Lap & { dots: Point[] }> = [];
  const add = ({ loop, marks, why, passes }: (typeof good)[number]) => {
    if (out.length === most) return;
    const dots = Array.from({ length: 60 }, (_, i): Point => {
      const [x, y] = loop.pose((i * loop.length) / 60);
      return [x, y];
    });
    if (out.some((other) => dots.filter(([x, y]) => away(x, y, [...other.dots, other.dots[0]!]) < 14).length > 42)) return;
    const other = backwards(loop);
    const [here, there] = [start(loop, sights.shops), start(other, sights.shops)];
    if (!here && !there) return;
    const flip = (there?.good ?? -1) > (here?.good ?? -1);
    const way = flip ? other : loop;
    const { line } = (flip ? there : here)!;
    const course = build(way, line, id, name);
    const own = (s: number) => (((s - line + LEAD_IN) % way.length) + way.length) % way.length;
    out.push({
      course,
      road: new Road(course),
      corners: way.corners.map((c) => ({ ...c, s: own(c.s) })).sort((a, b) => a.s - b.s),
      marks: clamp(Math.round(marks), 0, 100),
      why,
      passes,
      dots,
    });
  };
  // One of them goes past something, if anything does and it's still a good race.
  const sight = (g: { passes: string[] }) => g.passes.some((p) => sights.landmarks.some((l) => l.what === p && l.worth > 2));
  for (const g of good) if (out.length < most - 1) add(g);
  if (!out.some(sight)) for (const g of good) if (!out.some(sight) && sight(g) && g.marks > good[0]!.marks - 30) add(g);
  good.forEach(add);
  return out.sort((a, b) => b.marks - a.marks);
}
