// A big street is often two lines on the map, one for each way, and racing down one of them only
// ever used half of it. This does the street up like a zip, so both lines run up the middle.

import { away, inside } from "./geo";
import { paved, widthOf } from "./streets";
import type { Facts, Point, Way } from "./types";

const APART = 19; // metres between the two lines, at most. Any further and there's a park in the middle
const MOSTLY = 0.6; // share of it that has to have another half
const NEAR = 32; // metres: squares for looking things up in

const half = ({ tags }: Way) => tags.oneway === "yes" && !/service|_link|motorway/.test(tags.highway!) && !tags.junction && !tags.bridge && !tags.tunnel;

/** The same ways, with both halves of every divided road moved to its middle and as wide as all of it. */
export function zipped({ ways, outlines }: Pick<Facts, "ways" | "outlines">): Way[] {
  const halves = ways.filter((w) => paved(w) && half(w));
  if (halves.length < 2) return ways;
  const key = (x: number, y: number) => Math.floor(x / NEAR) * 100003 + Math.floor(y / NEAR);
  const bits = new Map<number, Array<{ way: Way; a: Point; b: Point }>>();
  for (const way of halves) {
    for (let i = 1; i < way.line.length; i++) {
      const [a, b] = [way.line[i - 1]!, way.line[i]!];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const squares = new Set<number>();
      for (let d = 0; d <= long + 8; d += 8) squares.add(key(a[0] + ((b[0] - a[0]) * Math.min(d, long)) / long, a[1] + ((b[1] - a[1]) * Math.min(d, long)) / long));
      for (const k of squares) bits.set(k, [...(bits.get(k) ?? []), { way, a, b }]);
    }
  }
  /** The closest spot on the other half, straight across from here. */
  const across = (way: Way, [x, y]: Point, [tx, ty]: Point): Point | null => {
    let best: Point | null = null;
    let least = APART;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const { way: other, a, b } of bits.get(key(x + i * NEAR, y + j * NEAR)) ?? []) {
      if (other === way || (other.tags.name ?? "") !== (way.tags.name ?? "") || (!way.tags.name && other.tags.highway !== way.tags.highway)) continue;
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const long = Math.hypot(dx, dy);
      if (!long || (dx * tx + dy * ty) / long > -0.88) continue; // it has to go the other way
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / long ** 2));
      const spot: Point = [a[0] + dx * t, a[1] + dy * t];
      const off = Math.hypot(spot[0] - x, spot[1] - y);
      if (off < 1.5 || off >= least || Math.abs((spot[0] - x) * tx + (spot[1] - y) * ty) > off * 0.45) continue;
      [best, least] = [spot, off];
    }
    return best;
  };

  const walls = outlines.map(({ shape }) => shape);
  const moved = new Map<number, Point[]>();
  const wide = new Map<Way, number>();
  for (const way of halves) {
    const { line, nodes } = way;
    const met = line.map((p, i) => {
      const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return across(way, p, [(b[0] - a[0]) / long, (b[1] - a[1]) / long]);
    });
    // By length, not by how many corners it has.
    let [all, both, gaps, count] = [0, 0, 0, 0];
    line.forEach((p, i) => {
      if (i) {
        const long = Math.hypot(p[0] - line[i - 1]![0], p[1] - line[i - 1]![1]);
        all += long;
        both += (long * (Number(!!met[i]) + Number(!!met[i - 1]))) / 2;
      }
      if (met[i]) gaps += Math.hypot(met[i]![0] - p[0], met[i]![1] - p[1]), count++;
    });
    if (both < all * MOSTLY) continue;
    // Anything built down the middle, and it's two streets after all.
    const built = (x: number, y: number) => walls.some((w) => away(x, y, w) < 1.5 || inside(x, y, w));
    if (met.some((spot, i) => spot && built((spot[0] + line[i]![0]) / 2, (spot[1] + line[i]![1]) / 2))) continue;
    wide.set(way, gaps / count + widthOf(way));
    met.forEach((spot, i) => {
      if (spot) moved.set(nodes[i]!, [...(moved.get(nodes[i]!) ?? []), [(spot[0] + line[i]![0]) / 2, (spot[1] + line[i]![1]) / 2]]);
    });
  }
  if (!wide.size) return ways;
  const rings = new Set(ways.filter((w) => w.tags.junction).flatMap((w) => w.nodes));
  return ways.map((way) => {
    const across = wide.get(way);
    if (!across && !way.nodes.some((n) => moved.has(n))) return way;
    const line = way.line.map((p, i): Point => {
      const to = rings.has(way.nodes[i]!) ? undefined : moved.get(way.nodes[i]!);
      return to ? [to.reduce((t, q) => t + q[0], 0) / to.length, to.reduce((t, q) => t + q[1], 0) / to.length] : p;
    });
    if (!across) return { ...way, line };
    const { oneway: _, ...tags } = way.tags;
    const lanes = Number.parseInt(tags.lanes ?? "") || Math.max(1, Math.round(widthOf(way) / 3.4));
    return { ...way, line, tags: { ...tags, lanes: String(Math.min(8, lanes * 2)), width: Math.min(22, across).toFixed(1) } };
  });
}
