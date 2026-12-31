import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, test } from "vitest";
import { unfair } from "@beagle/kart";
import { geo, planTown, survey, type Facts, type Grid } from "../src/index";
import { beachOf } from "../src/sands";

function saved(town: string): Facts {
  const raw = JSON.parse(gunzipSync(readFileSync(new URL(`facts/${town}.json.gz`, import.meta.url))).toString()) as Omit<Facts, "height"> & { height: Grid };
  return { ...raw, height: (x, y) => geo.readGrid(raw.height, geo.clamp(x, -1100, 1100), geo.clamp(y, -1100, 1100))! };
}

const facts = saved("palm-cove");
const town = survey(facts, "palm-cove");
const sandOf = (lap: (typeof town.laps)[number]) => {
  const spots: number[] = [];
  for (let s = 0; s < lap.road.length; s += 3) if (lap.under(s)?.tags.beach) spots.push(s);
  return spots;
};
const ashore = town.laps.filter((lap) => sandOf(lap).length * 3 > 150);

test("a town by the sea gets a race along the beach", () => {
  expect(ashore.length).toBeGreaterThan(0);
  for (const lap of ashore) {
    expect(lap.passes).toContain("beach");
    expect(unfair(lap.road)).toEqual([]);
  }
});

test("it's on the sand, out of the water, with room to overtake", () => {
  const beach = beachOf(facts, [-1100, -1100, 1100, 1100]);
  for (const lap of ashore) {
    const along = sandOf(lap).filter((s) => lap.under(s)?.tags.width === "15");
    expect(along.length * 3).toBeGreaterThan(80);
    const wide = along.map((s) => lap.road.at(s).width).sort((a, b) => a - b);
    expect(wide[Math.floor(wide.length / 2)]).toBeGreaterThan(11);
    for (const s of along) {
      const { x, y } = lap.road.at(s);
      expect(beach.near(x, y, 6)).toBe(true);
    }
  }
});

test("there's no fence along it, and the ground is dry", () => {
  const lap = ashore[0]!;
  const file = planTown(town, lap);
  expect(file.surfaces?.some(([, , of]) => of === "sand")).toBe(true);
  for (const s of sandOf(lap).filter((s) => lap.under(s)?.tags.width === "15")) {
    const [i] = lap.road.among(s, file.road.length);
    expect(file.road[i]!).toBeGreaterThan(0.5);
    expect(lap.road.isSoft(s)).toBe(true);
  }
}, 60_000);

test("the same map always gives the same beach", () => {
  const again = survey(facts, "palm-cove");
  expect(again.laps.map((l) => l.course.fingerprint)).toEqual(town.laps.map((l) => l.course.fingerprint));
}, 60_000);
