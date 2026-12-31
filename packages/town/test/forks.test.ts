import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, test } from "vitest";
import { CUT, DEEP } from "../src/forks";
import { cornersOf } from "../src/buildings";
import { geo, planTown, survey, type Facts, type Grid } from "../src/index";

function saved(town: string): Facts {
  const raw = JSON.parse(gunzipSync(readFileSync(new URL(`facts/${town}.json.gz`, import.meta.url))).toString()) as Omit<Facts, "height"> & { height: Grid };
  return { ...raw, height: (x, y) => geo.readGrid(raw.height, geo.clamp(x, -1100, 1100), geo.clamp(y, -1100, 1100))! };
}

const laps = ["nelson-bay", "temora", "walhalla"].flatMap((name) => {
  const town = survey(saved(name), name);
  return town.laps.map((lap, i) => ({ name: `${name} ${i + 1}`, town, lap }));
});
const forked = laps.filter(({ lap }) => lap.road.forks.length);

test("plenty of laps have another way round, and it's always shorter", () => {
  expect(forked.length).toBeGreaterThan(laps.length / 3);
  expect(forked.some(({ lap }) => lap.road.forks.some((f) => f.kind !== "street"))).toBe(true);
  for (const { lap } of forked) for (const f of lap.road.forks) expect(f.road.length).toBeLessThan(f.span + 1);
});

describe.each(forked.slice(0, 5))("$name", ({ town, lap }) => {
  const { road } = lap;
  const file = planTown(town, lap);
  const up = (s: number) => {
    const [i, j, t] = road.among(s, file.road.length);
    return file.road[i]! + (file.road[j]! - file.road[i]!) * t;
  };
  const ground = (x: number, y: number) => geo.readGrid(file.near, x, y)!;

  test("they start and finish level with the lap, with nothing too steep between", () => {
    expect(file.forks).toHaveLength(road.forks.length);
    for (const [i, way] of road.forks.entries()) {
      const ups = file.forks![i]!;
      const each = way.road.length / (ups.length - 1);
      expect(Math.abs(ups[0]! - up(way.from))).toBeLessThan(0.3);
      expect(Math.abs(ups.at(-1)! - up(road.wrap(way.from + way.span)))).toBeLessThan(0.3);
      for (let k = 1; k < ups.length; k++) expect(Math.abs(ups[k]! - ups[k - 1]!) / each).toBeLessThan(0.45);
    }
  });

  test("a tunnel's well under the ground, and a street's on it", () => {
    for (const [i, way] of road.forks.entries()) {
      const ups = file.forks![i]!;
      const each = way.road.length / (ups.length - 1);
      for (const [k, v] of ups.entries()) {
        const d = k * each;
        const { x, y } = way.road.at(d);
        if (way.kind === "street") expect(Math.abs(ground(x, y) - v)).toBeLessThan(0.6);
        else if (d > way.apart[0] + CUT + 2 && d < way.apart[1] - CUT - 2) expect(ground(x, y) - v).toBeGreaterThan(DEEP - 1.2);
      }
    }
  });

  test("nothing's in the way of anyone who goes down one", () => {
    for (const way of road.forks) {
      const open = (d: number) => way.kind === "street" || d < way.apart[0] + CUT || d > way.apart[1] - CUT;
      const spots = Array.from({ length: Math.floor(way.road.length / 2) }, (_, k) => k * 2).filter(open).map((d) => way.road.at(d));
      const clear = (x: number, y: number) => Math.min(...spots.map((p) => Math.hypot(p.x - x, p.y - y) - p.width / 2));
      for (const { turn, parts } of file.buildings) for (const part of parts) for (const [x, y] of cornersOf(part, turn)) expect(clear(x, y)).toBeGreaterThan(1);
      for (const [kind, all] of Object.entries(file.things)) {
        if (/^(tuft|flowers|yacht|cruiser|sailboat)$/.test(kind)) continue;
        for (const [x, y] of all) expect(clear(x, y), kind).toBeGreaterThan(0.6);
      }
    }
  });
});
