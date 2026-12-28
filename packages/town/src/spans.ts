// Anything that goes over or under something else: bridges over the lap, the bridges and tunnels
// it goes along itself, and the ends of tunnels nobody races through. The race is run on the
// flat, so a bridge is only ever a matter of heights.
//
// Heights off the map are of the tops of things, a bridge included, and too coarse to show the
// road underneath. So how high one is comes from what has to fit below it.

import type { Road } from "@beagle/kart";
import { clamp, holds, lengthOf, round, walk } from "./geo";
import type { Lap } from "./lap";
import type { Site } from "./site";
import { onFoot, paved, subway, widthOf } from "./streets";
import type { Survey } from "./survey";
import type { Carries, Point, Span, Way } from "./types";

/** A street, a path or a railway up on a bridge. */
export const bridged = ({ tags }: Way) =>
  !!tags.bridge && tags.bridge !== "no" && !tags.tunnel && tags.area !== "yes" && (!!tags.highway || /^(rail|light_rail|narrow_gauge|preserved|disused|tram)$/.test(tags.railway ?? ""));

/** Where two lines cross, and how far along each: 0 to 1 of the piece `i` or `j`. */
export function meet(a: readonly Point[], b: readonly Point[]): Array<{ at: Point; i: number; t: number; j: number; u: number }> {
  const out: Array<{ at: Point; i: number; t: number; j: number; u: number }> = [];
  for (let i = 1; i < a.length; i++) {
    const [[px, py], [qx, qy]] = [a[i - 1]!, a[i]!];
    const [rx, ry] = [qx - px, qy - py];
    for (let j = 1; j < b.length; j++) {
      const [[cx, cy], [dx, dy]] = [b[j - 1]!, b[j]!];
      const [sx, sy] = [dx - cx, dy - cy];
      const k = rx * sy - ry * sx;
      if (!k) continue;
      const t = ((cx - px) * sy - (cy - py) * sx) / k;
      const u = ((cx - px) * ry - (cy - py) * rx) / k;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) out.push({ at: [px + rx * t, py + ry * t], i, t, j, u });
    }
  }
  return out;
}

/** Everywhere a way goes over or under one of the others, and doesn't just join on to it. */
export const crossings = (way: Way, others: readonly Way[]): Point[] =>
  others.flatMap((o) => (o === way || o.nodes.some((n) => way.nodes.includes(n)) ? [] : meet(way.line, o.line).map(({ at }) => at)));

const STEP = 1.5;
const LONGEST = 170; // metres of bridge. Any more is a causeway
const ROOF = 6.3; // from the road in a tunnel to the grass on top
const HEAD = 6.7; // from our road to the top of one going over it, for a camera that rides high
const OTHERS = 5.4; // and over anybody else's

/** A stretch of the lap that's on a bridge or in a tunnel: its middle, and how far it goes each way. */
export interface Reach {
  sort: "deck" | "tunnel";
  s: number;
  half: number;
  below: Below[];
}

/** A street or a railway our bridge goes over, dug out as deep as it has to be. */
interface Below {
  at: Point;
  line: Point[];
  half: number;
  floor: number;
}

const carries = (way: Way): Carries => (way.tags.railway && !way.tags.highway ? "rail" : paved(way) && !onFoot(way) ? "road" : "path");
const track = ({ tags }: Way) => /^(rail|light_rail|narrow_gauge|preserved|disused|tram)$/.test(tags.railway ?? "");
const walked = ({ tags }: Way) => /^(footway|path|cycleway|pedestrian|steps|track)$/.test(tags.highway ?? "") && tags.area !== "yes" && !/sidewalk|crossing/.test(tags.footway ?? "");
const wideOf = (way: Way) => (carries(way) === "rail" ? 4.6 : carries(way) === "road" ? widthOf(way) + 1.6 : clamp(widthOf(way) + 0.6, 2.8, 5));

/** The bridges and tunnels the lap goes along, with the road and the land changed to suit. */
export function reaches({ facts, land, water, sea }: Survey, lap: Lap, road: Road, creek: (x: number, y: number) => boolean, heights: number[], base: number): Reach[] {
  const steps = Math.floor(road.length / STEP);
  const kinds = Array.from({ length: steps }, (_, i): Reach["sort"] | null => {
    const way = lap.under(i * STEP);
    if (way && subway(way)) return "tunnel";
    const { x, y } = road.at(i * STEP);
    return (way && bridged(way)) || creek(x, y) || water.at(x, y) ? "deck" : null;
  });
  if (!lap.course.closed) kinds[0] = kinds[steps - 1] = null; // nothing goes on over the join
  const first = kinds.indexOf(null);
  const out: Reach[] = [];
  if (first < 0) return out;
  for (let k = 1, run = 0; k <= steps; k++) {
    const [was, now] = [kinds[(first + k - 1) % steps]!, kinds[(first + k) % steps]!];
    if (was) run++;
    if (was === now || !was) continue;
    const half = (run * STEP) / 2;
    const s = road.wrap((first + k - 0.5) * STEP - half);
    run = 0;
    const last = out.at(-1);
    // A few dry metres in between are still the one bridge.
    if (last?.sort === was && road.between(last.s, s) - last.half - half < 9 && road.between(last.s, s) > 0) {
      const [from, to] = [-last.half, road.between(last.s, s) + half];
      Object.assign(last, { s: road.wrap(last.s + (from + to) / 2), half: (to - from) / 2 });
    } else out.push({ sort: was, s, half, below: [] });
  }
  const each = road.length / (lap.course.closed ? heights.length : heights.length - 1);
  const bend = (r: Reach, to: (off: number, had: number) => number) =>
    heights.forEach((had, i) => (heights[i] = to(Math.max(0, Math.abs(road.between(r.s, i * each)) - r.half), had)));
  const up = (s: number) => heights[road.among(s + each / 2, heights.length)[0]]!;
  return out.filter((r) => {
    if (r.half < 2.5 || r.half * 2 > LONGEST) return false;
    r.half += r.sort === "tunnel" ? 1 : 3;
    if (r.sort === "tunnel") {
      r.half = Math.max(r.half, 9);
      const over = Math.max(...[-0.5, -0.25, 0, 0.25, 0.5].map((t) => { const p = road.at(road.wrap(r.s + t * r.half)); return land(p.x, p.y) - base; }));
      const ends = (up(r.s - r.half) + up(r.s + r.half)) / 2;
      const floor = Math.max(over - ROOF, ends - 5, sea ? 0.9 : -Infinity);
      bend(r, (off, had) => Math.min(had, floor + Math.max(0, off - 4) * 0.12));
      return true;
    }
    const along = Array.from({ length: Math.ceil(r.half) + 1 }, (_, i): Point => { const p = road.at(road.wrap(r.s - r.half + i * 2)); return [p.x, p.y]; });
    const ours = new Set(Array.from({ length: Math.ceil(r.half * 2) }, (_, i) => lap.under(road.wrap(r.s - r.half + i))?.nodes ?? []).flat());
    for (const w of facts.ways) {
      if (!(paved(w) || walked(w) || track(w)) || w.tags.tunnel || bridged(w) || w.nodes.some((n) => ours.has(n))) continue;
      for (const { at } of meet(along, w.line)) r.below.push({ at, line: w.line, half: wideOf(w) / 2 + 0.6, floor: 0 });
    }
    // Half of the room comes from going up over it, and the rest from digging.
    if (r.below.length) {
      const top = Math.max(up(r.s), Math.min(up(r.s) + 3.2, Math.max(...r.below.map(({ at }) => land(...at) - base)) + OTHERS));
      bend(r, (off, had) => Math.max(had, top - off * 0.11));
      for (const b of r.below) b.floor = top - OTHERS;
    }
    return true;
  });
}

/** What the land does round one of those, given what it would have done. `into` is how far inside the end of it this is, and `out` how far off the road. */
export function dug({ sort, below }: Reach, into: number, out: number, up: number, land: number, had: number, x: number, y: number): number {
  const ease = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  if (sort === "tunnel") {
    const top = Math.max(up + ROOF - 0.3, land);
    const hill = top + (land - top) * ease(14, 30, out);
    return had + (hill - had) * ease(5, 10, out) * ease(3, 5, into);
  }
  const low = Math.min(land, up - 2.6);
  let now = had + (low - had) * ease(0.5, 5, into) * (1 - ease(8, 25, out));
  const clear = Math.max(ease(0.5, 4, into), ease(3, 9, out)); // but not from under the road at either end
  for (const { at, line, half, floor } of below) {
    const far = Math.hypot(x - at[0], y - at[1]);
    if (far > 70) continue;
    const cut = floor + Math.max(0, far - 14) * 0.12 + Math.max(0, awayFrom(x, y, line) - half - 2) * 0.8;
    if (cut < now) now += (cut - now) * clear;
  }
  return now;
}

const awayFrom = (x: number, y: number, line: readonly Point[]) => {
  let least = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [[ax, ay], [bx, by]] = [line[i - 1]!, line[i]!];
    const [dx, dy] = [bx - ax, by - ay];
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    least = Math.min(least, Math.hypot(x - ax - dx * t, y - ay - dy * t));
  }
  return least;
};

/** Where the last of them is, or -1. */
const last = <T>(list: readonly T[], is: (one: T, i: number) => boolean) => list.reduce((at, one, i) => (is(one, i) ? i : at), -1);

const GRADE: Record<Carries, number> = { rail: 0.05, road: 0.11, path: 0.16, creek: 0 };
const STEEPEST = 0.3;
const RUN = 150; // metres of ramp to look along
const PIERS: Record<Carries, number> = { rail: 13, road: 16, path: 14, creek: 0 }; // metres from one to the next
const NEAR = 110; // from the lap
const MOST = 14;

export interface Raised {
  spans: Span[];
  under: Array<[s: number, reach: number]>;
  ways: Set<Way>; // the ones that aren't on the ground any more
  lines: Array<{ line: Point[]; wide: number; rail: boolean }>;
}

/** Everything that goes over our heads, or over a street close by, with a ramp up to it at each end. */
export function raise(site: Site): Raised {
  const { survey, road, box, reaches: ours, kit } = site;
  const { facts } = survey;
  const { centreline } = site.lap.course;
  const loop = [...centreline, centreline[0]!].map(([x, y]): Point => [x, y]);
  const out: Raised = { spans: [], under: [], ways: new Set(), lines: [] };
  const links = new Map<string, Array<{ to: number; at: Point; way: Way }>>();
  for (const way of facts.ways) {
    if (!(paved(way) || walked(way) || track(way)) || way.tags.tunnel) continue;
    const sort = carries(way);
    for (let i = 0; i < way.nodes.length; i++) for (const j of [i - 1, i + 1]) {
      if (way.nodes[j] === undefined) continue;
      const key = `${sort} ${way.nodes[i]}`;
      links.set(key, [...(links.get(key) ?? []), { to: way.nodes[j]!, at: way.line[j]!, way }]);
    }
  }
  /** On from the end of a line, as straight ahead as it goes. */
  const on = (sort: Carries, line: Point[], node: number, go: (way: Way) => boolean, most: number) => {
    const more: Point[] = [];
    let [before, here] = line.slice(-2) as [Point, Point];
    for (let long = 0; long < most; ) {
      const ahead = Math.atan2(here[1] - before[1], here[0] - before[0]);
      const next = (links.get(`${sort} ${node}`) ?? [])
        .filter(({ way }) => go(way))
        .map((l) => ({ ...l, straight: Math.cos(Math.atan2(l.at[1] - here[1], l.at[0] - here[0]) - ahead) }))
        .reduce<{ to: number; at: Point; way: Way; straight: number } | null>((a, b) => (b.straight > (a?.straight ?? 0.6) ? b : a), null);
      if (!next) break;
      long += Math.hypot(next.at[0] - here[0], next.at[1] - here[1]);
      more.push(next.at);
      [before, here, node] = [here, next.at, next.to];
      if (bridged(next.way)) used.add(next.way);
    }
    return { more, node };
  };
  const used = new Set<Way>();
  const found: Array<{ far: number; span: Span & { sort: "over" }; under: Raised["under"]; ways: Way[]; line: Point[]; wide: number }> = [];
  const whole = facts.ways.filter((w) => bridged(w) && !/sidewalk|crossing/.test(w.tags.footway ?? "") && w.line.some((p) => holds(box, ...p)));
  for (const way of whole.sort((a, b) => lengthOf(b.line) - lengthOf(a.line))) {
    if (used.has(way)) continue;
    used.add(way);
    const spots = [...walk(way.line, 2)];
    const same = spots.filter(([x, y, along]) => {
      const { gap, s } = site.gap(x, y);
      return gap < 0 && Math.abs(Math.cos(along - road.at(s).heading)) > 0.7;
    });
    if (same.length > spots.length * 0.6) continue; // that's the one we're on
    const sort = carries(way);
    const before = new Set(used);
    const start = on(sort, [...way.line].reverse(), way.nodes[0]!, (w) => bridged(w) && w !== way, 400);
    const end = on(sort, way.line, way.nodes[way.nodes.length - 1]!, (w) => bridged(w) && w !== way, 400);
    const core = [...start.more].reverse().concat(way.line, end.more);
    const ways = [way, ...[...used].filter((w) => !before.has(w))];
    const [left, right] = [on(sort, [...core].reverse(), start.node, (w) => !bridged(w), RUN), on(sort, core, end.node, (w) => !bridged(w), RUN)];
    const back = [...left.more].reverse();
    const line = [...back, ...core, ...right.more];
    const from = lengthOf([...back, core[0]!]);
    const to = from + lengthOf(core);
    const wide = wideOf(way);
    const lengths = line.map((_, i) => lengthOf(line.slice(0, i + 1)));
    const nodes = new Set(ways.flatMap((w) => w.nodes));
    const where = ({ i, t }: { i: number; t: number }) => lengths[i - 1]! + (lengths[i]! - lengths[i - 1]!) * t;
    const steep = (i: number, along: number) => Math.max(0.35, Math.abs(Math.sin(Math.atan2(line[i]![1] - line[i - 1]![1], line[i]![0] - line[i - 1]![0]) - along)));

    // What has to fit underneath, and how high that makes it.
    const over: Array<{ d: number; reach: number; need: number; lap: boolean }> = [];
    let tangled = false;
    for (const hit of meet(line, loop)) {
      const d = where(hit);
      if (d < from - 4 || d > to + 4) continue;
      const { s } = site.gap(...hit.at);
      const mine = ours.find((r) => Math.abs(road.between(r.s, s)) < r.half);
      if (mine?.sort === "deck") tangled = true;
      const reach = (road.at(s).width / 2 + 2.6) / steep(hit.i, road.at(s).heading) + wide / 4;
      over.push({ d, reach, need: site.up(s) + HEAD, lap: true });
    }
    if (tangled) continue;
    for (const w of facts.ways) {
      if (w.tags.tunnel || bridged(w) || !(paved(w) || walked(w) || track(w)) || w.nodes.some((n) => nodes.has(n))) continue;
      for (const hit of meet(core, w.line)) {
        const d = from + lengthOf(core.slice(0, hit.i)) + Math.hypot(hit.at[0] - core[hit.i - 1]![0], hit.at[1] - core[hit.i - 1]![1]);
        if (!holds(box, ...hit.at) || over.some((o) => o.lap && Math.abs(o.d - d) < o.reach)) continue;
        over.push({ d, reach: wideOf(w) / 2 + 1.5, need: site.ground(...hit.at) + (carries(w) === "path" ? 3.7 : OTHERS + 0.4), lap: false });
      }
    }
    const far = Math.min(...core.map((p) => site.gap(...p).gap));
    if (!over.length || (!over.some((o) => o.lap) && far > NEAR)) continue;

    // Up one side and down the other, and back on the ground before it meets the lap again.
    const all = [...walk(line, 3)].map(([x, y, along], i) => ({ x, y, along, d: i * 3, land: site.ground(x, y), gap: site.gap(x, y).gap }));
    const [low, high] = [Math.min(...over.map((o) => o.d - o.reach)), Math.max(...over.map((o) => o.d + o.reach))];
    const met = (p: (typeof all)[number]) => p.gap < 0.5 || !holds(box, p.x, p.y, -3);
    const a = last(all, (p) => p.d < low && met(p)) + 1;
    const z = all.findIndex((p) => p.d > high && met(p));
    const kept = all.slice(a, z < 0 ? all.length : z);
    if (kept.length < 3) continue;
    const slope = (side: 1 | -1) => {
      const edge = side < 0 ? kept[0]! : kept[kept.length - 1]!;
      const off = !holds(box, edge.x, edge.y, -8);
      return off ? GRADE[sort] : Math.max(GRADE[sort], ...over.map((o) => (o.need - edge.land) / Math.max(1, Math.abs(edge.d - o.d) - o.reach)));
    };
    const [down, back2] = [slope(1), slope(-1)];
    if (Math.max(down, back2) > STEEPEST) continue;
    let ups = kept.map((p) => Math.max(p.land, ...over.map((o) => o.need - (p.d > o.d ? down : back2) * Math.max(0, Math.abs(p.d - o.d) - o.reach))));
    // A railway doesn't go over a bump. It takes the whole bridge level.
    ups = ups.map((v, i) => { const held = over.filter((o) => Math.abs(o.d - kept[i]!.d) < o.reach); return held.length ? Math.max(v, ...held.map((o) => o.need)) : v; });
    for (let go = 0; go < 3; go++) ups = ups.map((v, i) => Math.max((ups[Math.max(0, i - 1)]! + v * 2 + ups[Math.min(ups.length - 1, i + 1)]!) / 4, over.some((o) => Math.abs(o.d - kept[i]!.d) < o.reach - 2) ? v : -Infinity));
    const [p, q] = [ups.findIndex((v, i) => v > kept[i]!.land + 0.12), last(ups, (v, i) => v > kept[i]!.land + 0.12)];
    if (p < 0 || q - p < 2) continue;
    const part = kept.map((k, i) => ({ ...k, up: ups[i]! })).slice(Math.max(0, p - 1), q + 2);
    const edges = (k: (typeof part)[number], more: number) => [1, -1].map((side): Point => [k.x - Math.sin(k.along) * side * (wide / 2 + more), k.y + Math.cos(k.along) * side * (wide / 2 + more)]);
    const how = (k: (typeof part)[number]): 0 | 1 | 2 => {
      const spot = site.gap(k.x, k.y);
      if (spot.gap < 12 && ours.some((r) => r.sort === "tunnel" && Math.abs(road.between(r.s, spot.s)) < r.half)) return 2;
      const close = Math.min(...[...edges(k, 0.4), [k.x, k.y] as Point].map((e) => site.gap(...e).gap)) < 2.6;
      return close || over.some((o) => Math.abs(o.d - k.d) < o.reach + 1) || (k.d > from && k.d < to && k.up - k.land > 2.2) ? 1 : 0;
    };
    const state = part.map(how);
    const piers: Array<[number, number, number, number]> = [];
    for (let i = 0; i < part.length; ) {
      if (state[i] !== 1) { i++; continue; }
      let j = i;
      while (state[j + 1] === 1) j++;
      const count = Math.ceil((part[j]!.d - part[i]!.d) / PIERS[sort]);
      for (let n = 1; n < count; n++) {
        const want = part[i]!.d + ((part[j]!.d - part[i]!.d) * n) / count;
        const spot = part.slice(i + 1, j)
          .filter((k) => over.every((o) => Math.abs(o.d - k.d) > o.reach - 0.8) && edges(k, 0.2).every((e) => site.gap(...e).gap > 2.2))
          .reduce<(typeof part)[number] | null>((m, k) => (Math.abs(k.d - want) < Math.min(7, m ? Math.abs(m.d - want) : 7) ? k : m), null);
        if (spot && piers.every((o) => Math.hypot(o[0] - spot.x, o[1] - spot.y) > 5)) piers.push([round(spot.x), round(spot.y), round(spot.up, 2), round(spot.along, 3)]);
      }
      i = j + 1;
    }
    found.push({
      far, ways, wide, line: part.map((k): Point => [k.x, k.y]),
      under: over.filter((o) => o.lap).map((o): [number, number] => { const k = all[Math.min(all.length - 1, Math.round(o.d / 3))]!; const { s } = site.gap(k.x, k.y); return [round(s), round(wide / 2 / 0.7 + 2)]; }),
      span: { sort: "over", build: kit.spans[sort as "rail" | "road" | "path"], carries: sort, wide: round(wide), line: part.map((k, i) => [round(k.x, 2), round(k.y, 2), round(k.up, 2), state[i]!]), piers },
    });
  }
  for (const f of found.sort((a, b) => a.far - b.far).slice(0, MOST)) {
    out.spans.push(f.span);
    out.under.push(...f.under);
    out.lines.push({ line: f.line, wide: f.wide, rail: f.span.carries === "rail" });
    for (const w of f.ways) out.ways.add(w);
  }
  for (const { sort, s, half, below } of ours) {
    if (sort === "tunnel") {
      // What goes over the top of it is lying on the hill, and the land there is down at the road.
      for (const way of facts.ways) {
        if (!(paved(way) || walked(way) || track(way)) || way.tags.tunnel || out.ways.has(way)) continue;
        const on: Array<[number, number, number, 2]> = [];
        let clear = true;
        for (const [x, y] of walk(way.line, 2)) {
          const spot = site.gap(x, y);
          const off = Math.abs(road.between(s, spot.s));
          if (spot.gap > 12 || off > half + 12) continue;
          if (spot.gap < 12 && off > half - 1) clear = false;
          on.push([round(x, 2), round(y, 2), round(Math.max(site.up(spot.s) + ROOF - 0.1, spot.gap > 11 ? site.ground(x, y) : 0), 2), 2]);
        }
        if (!clear || on.length < 6) continue;
        const what = carries(way) as "rail" | "road" | "path";
        out.spans.push({ sort: "over", build: kit.spans[what], carries: what, wide: round(wideOf(way)), line: on, piers: [] });
        out.lines.push({ line: on.map(([x, y]): Point => [x, y]), wide: wideOf(way), rail: what === "rail" });
      }
      out.spans.push({ sort, face: kit.spans.portal, s: round(s), reach: round(half) });
      out.under.push([round(s), round(half + 3)]);
      continue;
    }
    const count = Math.ceil((half * 2) / 12);
    const busy = below.map((b) => road.between(s, site.gap(...b.at).s));
    const legs = Array.from({ length: count - 1 }, (_, i) => round(((i + 1) / count - 0.5) * half * 2)).filter((d) => below.every((b, i) => Math.abs(busy[i]! - d) > b.half + 1));
    out.spans.push({ sort, build: kit.spans.deck, s: round(s), reach: round(half), legs });
  }
  return out;
}

const MOUTHS = 10;

/** Where a railway, a street, a path or a creek goes underground somewhere you can see. */
export function mouths(site: Site, blocked: (x: number, y: number) => boolean): Span[] {
  const { survey, box, kit } = site;
  const deepest: Record<Carries, number> = { rail: 9, road: 9, path: 5, creek: 1.5 };
  const sort = (w: Way): Carries | null =>
    w.tags.tunnel === "building_passage" || w.tags.tunnel === "no" || !w.tags.tunnel ? null
      : /^(rail|light_rail|narrow_gauge|preserved|disused)$/.test(w.tags.railway ?? "") ? "rail"
        : /^(river|stream|canal|drain|ditch)$/.test(w.tags.waterway ?? "") ? "creek"
          : /^(motorway|trunk|primary|secondary|tertiary|residential|unclassified)(_link)?$/.test(w.tags.highway ?? "") ? "road" : walked(w) && w.tags.indoor !== "yes" ? "path" : null;
  const tunnels = survey.facts.ways.flatMap((way) => { const what = sort(way); return what ? [{ way, what }] : []; });
  const open = new Map<number, Set<string>>();
  for (const w of survey.facts.ways) if (!w.tags.tunnel) for (const n of w.nodes) open.set(n, (open.get(n) ?? new Set()).add(w.tags.waterway ? "creek" : w.tags.railway ? "rail" : "street"));
  const found: Array<{ far: number; span: Span & { sort: "mouth" } }> = [];
  for (const { way, what } of tunnels) {
    if (lengthOf(way.line) < 6) continue;
    for (const end of [0, 1]) {
      const line = end ? way.line : [...way.line].reverse();
      const [b, a] = [line[line.length - 1]!, line[line.length - 2]!];
      const node = way.nodes[end ? way.nodes.length - 1 : 0]!;
      if (!open.get(node)?.has(what === "creek" || what === "rail" ? what : "street") || !holds(box, ...b)) continue;
      const turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const wide = what === "rail" ? 5 : what === "creek" ? 1.8 : what === "path" ? 3 : clamp(widthOf(way) + 1, 6, 12);
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      const clear = (d: number) => [-1, 0, 1].every((side) => {
        const [x, y] = [b[0] - c * d - s * side * (wide / 2 + 1.4), b[1] - s * d + c * side * (wide / 2 + 1.4)];
        return site.gap(x, y).gap > 2.4 && !blocked(x, y);
      });
      let deep = 0;
      while (deep < deepest[what] && clear(deep + 0.5)) deep += 0.5;
      const { gap } = site.gap(...b);
      if (deep < Math.min(3, deepest[what]) || gap > NEAR || found.some(({ span }) => Math.hypot(span.x - b[0], span.y - b[1]) < 4)) continue;
      found.push({ far: gap, span: { sort: "mouth", face: kit.spans.portal, carries: what, x: round(b[0]), y: round(b[1]), turn: round(turn, 3), wide: round(wide), deep } });
    }
  }
  return found.sort((a, b) => a.far - b.far).slice(0, MOUTHS).map((f) => f.span);
}
