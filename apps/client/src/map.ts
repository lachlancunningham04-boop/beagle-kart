import type { Road } from "@beagle/kart";
import type { Point } from "./courses";

const STEP = 4;

/**
 * A little map drawn from the real road, so it is right for every course. One unit is a
 * metre with y pointing down, so a kart at (x, y) sits at (x, -y). With a coastline (land
 * on its left) the sea is drawn in as well.
 */
export function roadMap(road: Road, coast?: Point[]): string {
  const { closed, gates } = road.course;
  const start = gates[0]!;
  const lap = closed ? road.length : road.raceLength;
  const count = Math.ceil(lap / STEP);
  const points = Array.from({ length: count }, (_, i): Point => {
    const p = road.at(start + (lap * i) / (closed ? count : count - 1));
    return [p.x, -p.y];
  });
  const line = (each: Point[]) => `M${each.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`;
  const forks = road.forks.map(({ kind, road: on }) => {
    const n = Math.ceil(on.length / STEP);
    return { kind, points: Array.from({ length: n + 1 }, (_, i): Point => [on.at((on.length * i) / n).x, -on.at((on.length * i) / n).y]) };
  });
  const all = [...points, ...forks.flatMap((f) => f.points)];
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const margin = coast ? 45 : 30;
  const left = Math.min(...xs) - margin;
  const top = Math.min(...ys) - margin;
  const width = Math.max(...xs) + margin - left;
  const height = Math.max(...ys) + margin - top;

  const rounds = road.rings.map(({ x, y, island, outer }) => {
    const r = (island + outer) / 2;
    return `M${(x - r).toFixed(1)} ${(-y).toFixed(1)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
  });
  const track = line(points) + (closed ? "Z" : "") + rounds.join("") + forks.filter((f) => f.kind === "street").map((f) => line(f.points)).join("");
  const under = forks.filter((f) => f.kind !== "street").map((f) => `<path class="under" d="${line(f.points)}" />`).join("");
  const flagAt = road.at(closed ? start : start + lap);
  const across = flagAt.width * 1.3;
  const flag = `<g transform="translate(${flagAt.x.toFixed(1)} ${(-flagAt.y).toFixed(1)}) rotate(${((-flagAt.heading * 180) / Math.PI).toFixed(1)})"><path class="flag" d="M0-${across}V${across}" /></g>`;
  let back = "";
  if (coast) {
    const shore = line(coast.map(([x, y]) => [x, -y]));
    const [first, last] = [coast[0]!, coast[coast.length - 1]!];
    back = `<path class="shallows" d="${shore}" /><path class="land" d="${shore}L${last[0]} 2000L${first[0]} 2000Z" /><path class="beach" d="${shore}" />`;
  }
  return (
    `<svg viewBox="${[left, top, width, height].map((n) => n.toFixed(1)).join(" ")}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">` +
    `${back}${under}<path class="kerb" d="${track}" /><path class="road" d="${track}" />${coast ? `<path class="lap" d="${track}" />` : ""}${flag}</svg>`
  );
}
