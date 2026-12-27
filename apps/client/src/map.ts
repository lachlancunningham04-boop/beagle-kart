import type { Road } from "@beagle/kart";

const STEP = 4;

/**
 * A little map drawn from the real road, so it is right for every course. One unit is a
 * metre with y pointing down, so a kart at (x, y) sits at (x, -y).
 */
export function roadMap(road: Road, from: number, to: number, scenery: boolean): string {
  const trace = (a: number, b: number, lateral = 0) => {
    const points: Array<[number, number]> = [];
    const count = Math.ceil(Math.abs(b - a) / STEP);
    for (let i = 0; i <= count; i++) {
      const p = road.beside(a + ((b - a) * i) / count, lateral);
      points.push([p.x, -p.y]);
    }
    return points;
  };
  const line = (points: Array<[number, number]>) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`;

  const lap = trace(from, to);
  const xs = lap.map((p) => p[0]);
  const ys = lap.map((p) => p[1]);
  const margin = scenery ? 34 : 22;
  const left = Math.min(...xs) - margin;
  const top = Math.min(...ys) - margin;
  const width = Math.max(...xs) + margin - left;
  const height = Math.max(...ys) + margin - top;

  const whole = line(trace(from - 400, to + 400));
  const land = `${line(trace(from - 400, to + 400, 10))}L${line(trace(to + 400, from - 400, -260)).slice(1)}Z`;
  const finish = road.at(to);
  const [fx, fy] = [finish.x, -finish.y];
  const flag = `<g transform="translate(${fx.toFixed(1)} ${fy.toFixed(1)}) rotate(${((-finish.heading * 180) / Math.PI).toFixed(1)})"><path class="flag" d="M0-11V11" /></g>`;
  const back = scenery ? `<path class="shallows" d="${whole}" /><path class="land" d="${land}" /><path class="beach" d="${line(trace(from - 400, to + 400, 13))}" />` : "";
  return (
    `<svg viewBox="${[left, top, width, height].map((n) => n.toFixed(1)).join(" ")}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">` +
    `${back}<path class="kerb" d="${scenery ? whole : line(lap)}" /><path class="road" d="${scenery ? whole : line(lap)}" />` +
    `${scenery ? `<path class="lap" d="${line(lap)}" />` : ""}${flag}${scenery ? `<circle class="me" r="8" cx="${lap[0]![0].toFixed(1)}" cy="${lap[0]![1].toFixed(1)}" />` : ""}</svg>`
  );
}
