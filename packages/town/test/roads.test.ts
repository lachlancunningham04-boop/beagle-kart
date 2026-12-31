import { Road } from "@beagle/kart";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { withHumps } from "@beagle/protocol";
import { describe, expect, test } from "vitest";
import { geo, planTown, survey, type Facts, type Grid, type Point, type Way } from "../src/index";
import { zipped } from "../src/divided";

const street = (id: number, line: Point[], tags: Record<string, string>): Way => ({ id, line, nodes: line.map((_, i) => id * 100 + i), tags: { highway: "primary", ...tags } }) as Way;

describe("a divided road", () => {
  const up = street(1, [[0, 0], [100, 0], [200, 0]], { name: "Hunter Street", oneway: "yes", lanes: "2" });
  const down = street(2, [[200, 12], [100, 12], [0, 12]], { name: "Hunter Street", oneway: "yes", lanes: "2" });

  test("is one wide road up the middle", () => {
    for (const { line, tags } of zipped({ ways: [up, down], outlines: [] })) {
      for (const [, y] of line) expect(y).toBeCloseTo(6);
      expect(Number(tags.width)).toBeGreaterThan(16);
      expect(tags.lanes).toBe("4");
      expect(tags.oneway).toBeUndefined();
    }
  });

  test("is left alone when they're two streets, or something's built in between", () => {
    const other = street(3, down.line, { name: "King Street", oneway: "yes" });
    const same = street(4, [...down.line].reverse(), { name: "Hunter Street", oneway: "yes" });
    for (const pair of [[up, other], [up, same]]) expect(zipped({ ways: pair, outlines: [] })).toEqual(pair);
    const pub = { shape: [[80, 4], [120, 4], [120, 8], [80, 8]] } as Facts["outlines"][number];
    expect(zipped({ ways: [up, down], outlines: [pub] })).toEqual([up, down]);
  });
});

describe("a real town's dirt", () => {
  const raw = JSON.parse(gunzipSync(readFileSync(new URL("facts/nelson-bay.json.gz", import.meta.url))).toString()) as Omit<Facts, "height"> & { height: Grid };
  const town = survey({ ...raw, height: (x, y) => geo.readGrid(raw.height, geo.clamp(x, -1100, 1100), geo.clamp(y, -1100, 1100))! }, "nelson-bay");
  const lap = town.laps.find((l) => l.course.soft?.length);

  test("has soft sides you can run out onto, with nothing standing in them", () => {
    expect(lap).toBeDefined();
    const { course } = lap!;
    const road = new Road(course);
    const file = planTown(town, lap!);
    for (const [from, to, rough] of course.soft!) {
      expect(to).toBeGreaterThan(from);
      expect(rough).toBeGreaterThan(1);
      expect(road.isSoft((from + to) / 2)).toBe(true);
    }
    for (const [x, y] of Object.entries(file.things).filter(([kind]) => /^(tree|gum|pole|lamp)/.test(kind)).flatMap(([, spots]) => spots)) {
      const { s, lateral } = road.locate(x!, y!);
      if (road.isSoft(s)) expect(Math.abs(lateral)).toBeGreaterThan(road.at(s).width / 2 + road.verge(s) - 0.3);
    }
  });

  test("bumps in the road are something to jump off, on every phone and the server", () => {
    const file = planTown(town, lap!);
    const course = withHumps(lap!.course, file.bumps);
    const jumps = file.bumps!.filter(([, what]) => what !== "rumble").map(([s]) => s);
    expect(course.humps ?? []).toEqual(jumps);
    expect(withHumps(course, file.bumps)).toBe(course);
    if (jumps.length) expect(file.course.fingerprint).toBe(course.fingerprint);
  });
});
