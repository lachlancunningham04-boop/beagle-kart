// Our own short cuts. Where there's open grass or a car park between two streets, somebody's dog
// has worn a track across it, whether or not the map knows.

import { area, walk } from "./geo";
import { Mask } from "./mask";
import { sandy } from "./sands";
import { OFF_LIMITS } from "./streets";
import type { Box, Facts, Point, Way } from "./types";

const OPEN = /^(land_use:(park|recreation_ground|grass|village_green|common|meadow|greenfield|brownfield|farmland|nature_reserve|plaza)|land:(grass|grassland|scrub|heath|beach|sand|wood))$/;
const ROOMY = 1500; // square metres
const MOST = 26;
const [SHORT, LONG] = [55, 240]; // metres
const REACH = 700;
const WHOLE: Box = [-1100, -1100, 1100, 1100];

export function shortCuts(facts: Facts, streets: Way[], water: Mask, built: Mask): Way[] {
  const shut = new Mask(WHOLE, 2);
  for (const a of facts.areas) if (OFF_LIMITS.test(a.kind) || /^land_use:garden$|^water:/.test(a.kind)) shut.fill(a.rings);
  for (const w of facts.ways) if (/^(swimming_pool|pitch|playground|garden|track|golf_course|sports_centre|dog_park)$/.test(w.tags.leisure ?? "")) shut.fill([w.line]);
  for (const w of facts.ways) if (w.tags.railway && !w.tags.tunnel) shut.line(w.line, 14);
  for (const w of facts.ways) if (w.tags.waterway && !w.tags.tunnel) shut.line(w.line, 10); // even the ones that are only there when it rains
  const roads = new Mask(WHOLE, 2); // a track that crossed one between junctions would need a corner there
  for (const w of streets) roads.line(w.line, 3);

  // Anywhere on a street or a path is somewhere to turn off it.
  const doors = new Map<number, Point>();
  for (const w of streets) w.nodes.forEach((n, i) => Math.hypot(...w.line[i]!) < REACH && doors.set(n, w.line[i]!));
  const lawns = [
    ...facts.areas.filter((a) => OPEN.test(a.kind)).map((a) => ({ rings: a.rings, surface: sandy(a.kind) ? "sand" : "dirt" })),
    ...facts.ways.filter((w) => w.tags.amenity === "parking" && !/underground|multi-storey/.test(w.tags.parking ?? "") && !/private|^no$/.test(w.tags.access ?? "")).map((w) => ({ rings: [w.line], surface: "dirt" })),
  ].filter(({ rings: [ring] }) => ring!.length > 3 && ring!.some((p) => Math.hypot(...p) < REACH) && Math.abs(area(ring!)) > ROOMY);

  const tracks: Array<{ way: Way; long: number }> = [];
  for (const { rings, surface } of lawns) {
    const grass = new Mask(boxOf(rings[0]!), 3).fill(rings);
    const near = [...doors].filter(([, p]) => grass.near(...p, 9));
    if (near.length < 2) continue;
    const step = Math.max(1, Math.floor(near.length / 40)); // a big park has hundreds
    const some = near.filter((_, i) => i % step === 0);
    const found: Array<{ way: Way; long: number }> = [];
    for (let i = 0; i < some.length; i++) {
      for (let j = i + 1; j < some.length; j++) {
        const [[from, a], [to, b]] = [some[i]!, some[j]!];
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (long < SHORT || long > LONG) continue;
        const line = [0.11, -0.11, 0.05, -0.05].map((bow) => wander(a, b, bow)).find((path) => {
          const spots = [...walk(path, 3)];
          const inside = spots.filter(([x, y]) => grass.at(x, y)).length;
          return inside > spots.length * 0.75 && spots.every(([x, y], k) => {
            if (built.near(x, y, 4) || water.near(x, y, 4) || shut.at(x, y)) return false;
            return k * 3 < 9 || k > spots.length - 4 || !roads.near(x, y, 5);
          });
        });
        if (line) found.push({ way: { tags: { highway: "path", surface, cut: "yes" }, nodes: line.map((_, k) => (k === 0 ? from : k === line.length - 1 ? to : 0)), line }, long });
      }
    }
    found.sort((a, b) => b.long - a.long);
    const kept: typeof found = [];
    for (const one of found) {
      if (kept.length === 3) break;
      const other = new Mask(WHOLE, 4);
      for (const k of kept) other.line(k.way.line, 20);
      if (!one.way.line.some((p) => other.at(...p))) kept.push(one);
    }
    tracks.push(...kept);
  }
  // Two lawns can overlap on the map, and the tracks across them mustn't.
  const worn = new Mask(WHOLE, 2);
  let next = -1;
  return tracks
    .sort((a, b) => b.long - a.long)
    .filter(({ way }) => {
      if ([...walk(way.line, 3)].some(([x, y]) => worn.near(x, y, 9))) return false;
      worn.line(way.line, 4);
      return true;
    })
    .slice(0, MOST)
    .map(({ way }) => ({ ...way, nodes: way.nodes.map((n) => n || next--) }));
}

/** From one place to another the way a dog goes, a bit left and then a bit right. */
function wander(a: Point, b: Point, bow: number): Point[] {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const steps = Math.max(6, Math.round(Math.hypot(dx, dy) / 9));
  return Array.from({ length: steps + 1 }, (_, i): Point => {
    const t = i / steps;
    const off = bow * Math.sin(t * Math.PI * 2);
    return [a[0] + dx * t - dy * off, a[1] + dy * t + dx * off];
  });
}

const boxOf = (ring: Point[]): Box => {
  const [xs, ys] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
  return [Math.max(-1100, Math.min(...xs)) - 6, Math.max(-1100, Math.min(...ys)) - 6, Math.min(1100, Math.max(...xs)) + 6, Math.min(1100, Math.max(...ys)) + 6];
};
