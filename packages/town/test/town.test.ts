import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { STEP_HZ, Road, dogDrives, lineUp, placings, stepRace, unfair } from "@beagle/kart";
import { courseFingerprint } from "@beagle/protocol";
import { describe, expect, test } from "vitest";
import { GROWS, LANDMARKS, Names, bigThing, figure, knownFor, nameOf, titleOf, downtownOf, environmentOf, heart, winterOf, geo, planTown, regionFile, regionOf, survey, worship, type Facts, type Famed, type Grid, type Survey } from "../src/index";
import { cornersOf } from "../src/buildings";
import { kerbed } from "../src/kerbs";
import { Mask } from "../src/mask";

/** What the internet said about a real town, saved so the tests don't have to ask it again. */
function saved(town: string): Facts {
  const raw = JSON.parse(gunzipSync(readFileSync(new URL(`facts/${town}.json.gz`, import.meta.url))).toString()) as Omit<Facts, "height"> & { height: Grid };
  return { ...raw, height: (x, y) => geo.readGrid(raw.height, geo.clamp(x, -1100, 1100), geo.clamp(y, -1100, 1100))! };
}

const towns: Record<string, Survey> = { "nelson-bay": survey(saved("nelson-bay"), "nelson-bay"), temora: survey(saved("temora"), "temora") };

describe.each(Object.keys(towns))("%s", (name) => {
  const town = towns[name]!;

  test("has a few laps to pick from, the best first", () => {
    expect(town.laps.length).toBeGreaterThan(2);
    const marks = town.laps.map((l) => l.marks);
    expect(marks).toEqual([...marks].sort((a, b) => b - a));
    expect(marks[0]).toBeGreaterThan(55);
  });

  test("every lap follows the plan's rules for a pack of karts", () => {
    for (const { course } of town.laps) {
      const road = new Road(course);
      const line = course.gates[0]!;
      expect(unfair(road)).toEqual([]);
      expect(courseFingerprint(course)).toBe(course.fingerprint);
      const [before, after] = [road.at(road.length - 0.01), road.at(0.01)];
      expect(Math.hypot(before.x - after.x, before.y - after.y)).toBeLessThan(0.05);
      let wide = 0;
      let longest = 0;
      for (let s = 0; s < road.length; s += 2) {
        const { width } = road.at(s);
        expect(width).toBeGreaterThan(3.9); // room for two karts, even down an alley
        expect(width).toBeLessThan(22.1); // a main street with angle parking
        wide = width >= 6.5 ? wide + 2 : 0;
        longest = Math.max(longest, wide);
        expect(Math.abs(Math.sin(road.at(s + 2).heading - road.at(s - 2).heading)) / 4).toBeLessThan(1 / 9);
      }
      expect(longest).toBeGreaterThan(60);
      expect(road.scents.length).toBeGreaterThan(1);
      for (const { start } of road.scents) {
        expect(start).toBeGreaterThan(line + 60);
      }
      for (const { path, width } of course.scentLines) for (const [x, y] of path) expect(road.gap(x, y) + width / 2).toBeLessThan(0.05);
      for (const [x, y] of course.grid) expect(road.between(road.locate(x, y).s, line)).toBeGreaterThan(0);
    }
  });

  test("the laps are different sorts of race, on different roads", () => {
    expect(new Set(town.laps.map((l) => l.sort)).size).toBe(town.laps.length);
    town.laps.forEach(({ road }, i) => {
      for (const other of town.laps.slice(0, i)) {
        let same = 0;
        for (let s = 0; s < road.length; s += 10) {
          const { x, y } = road.at(s);
          if (other.road.gap(x, y) < 0) same += 10;
        }
        expect(same / road.length).toBeLessThan(0.75);
      }
    });
  });

  test("hardly any of them just go round the block", () => {
    expect(town.laps.filter((l) => l.corners.length < 6).length).toBeLessThan(2);
  });

  test("eight dogs can race the best lap", { timeout: 30_000 }, () => {
    const { road } = town.laps[0]!;
    const race = lineUp(road, [..."abcdefgh"]);
    for (let i = 0; i < 300 * STEP_HZ && race.phase !== "finished"; i++) {
      stepRace(road, race, (kart) => dogDrives(road, kart));
      for (const k of race.karts) {
        const way = road.forks[k.fork - 1]; // some go the other way round
        if (!way) expect(road.gap(k.x, k.y, k.s)).toBeLessThan(1.2);
        else expect(Math.min(way.road.gap(k.x, k.y), road.gap(k.x, k.y))).toBeLessThan(1.2);
      }
    }
    expect(race.phase).toBe("finished");
    const times = placings(road, race).map((k) => (k.finishTick - race.greenTick) / STEP_HZ);
    expect(times[0]).toBeGreaterThan(90);
    expect(times[0]).toBeLessThan(200);
    expect(times[7]! - times[0]!).toBeLessThan(25);
  });

  test("the plan is the same every time, small, and leaves the road clear", { timeout: 20_000 }, () => {
    const lap = town.laps[0]!;
    const file = planTown(town, lap);
    const text = JSON.stringify(file);
    expect(JSON.stringify(planTown(town, lap))).toBe(text);
    expect(text.length).toBeLessThan(700_000);
    expect(file.buildings.length).toBeGreaterThan(80);
    const clear = (x: number, y: number) => lap.road.gap(x, y);
    for (const { turn, parts } of file.buildings) {
      const [c, n] = [Math.cos(turn), Math.sin(turn)];
      for (const [x, y, w, d] of parts) {
        for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [1, 0], [0, 1], [-1, 0], [0, 0]] as const) {
          const [across, along] = [(i * w) / 2, (j * d) / 2];
          expect(clear(x + across * c - along * n, y + across * n + along * c)).toBeGreaterThan(1.2);
        }
      }
    }
    for (const [kind, spots] of Object.entries(file.things)) {
      if (/^(tuft|flowers|yacht|cruiser|sailboat)$/.test(kind)) continue;
      for (const [x, y] of spots) expect(clear(x, y), kind).toBeGreaterThan(0.8);
    }
  });
});

describe("a town with one road", () => {
  const town = survey(saved("walhalla"), "walhalla");
  const best = town.laps[0]!;

  test("gets sprints, as fair as any lap", () => {
    expect(town.laps.length).toBeGreaterThan(1);
    for (const { course, road } of town.laps) {
      expect(course.closed).toBe(false);
      expect(course.laps).toBe(1);
      expect(unfair(road)).toEqual([]);
      expect(road.raceLength).toBeGreaterThan(800);
      expect(road.length - course.gates.at(-1)!).toBeGreaterThan(50); // to pull up in
    }
  });

  test("eight dogs race it and stop before the road runs out", () => {
    const { road } = best;
    const race = lineUp(road, [..."abcdefgh"]);
    for (let i = 0; i < 200 * STEP_HZ && race.phase !== "finished"; i++) stepRace(road, race, (kart) => dogDrives(road, kart));
    expect(race.phase).toBe("finished");
    for (let i = 0; i < 10 * STEP_HZ; i++) stepRace(road, race, (kart) => dogDrives(road, kart));
    for (const k of race.karts) {
      expect(k.speed).toBe(0);
      expect(road.length - k.s).toBeGreaterThan(3);
    }
  });

  test("its hills don't join one end to the other", () => {
    const file = planTown(town, best);
    const each = best.road.length / (file.road.length - 1);
    file.road.slice(1).forEach((up, i) => expect(Math.abs(up - file.road[i]!) / each).toBeLessThan(0.25));
    expect(Math.abs(file.road[0]! - file.road.at(-1)!)).toBeGreaterThan(5);
    expect(file.gates.length).toBe(4); // and one over the finish
  });
});

describe.each(Object.keys(towns))("the ways through %s", (name) => {
  const town = towns[name]!;

  test("no lap goes through a building", () => {
    const built = new Mask([-900, -900, 900, 900], 1);
    for (const { shape } of town.facts.outlines) built.fill([shape]);
    for (const { road } of town.laps) {
      for (let s = 0; s < road.length; s += 2) {
        const { x, y } = road.at(s);
        expect(built.at(x, y), `a building ${s} m round`).toBe(false);
      }
    }
  });

  test("bumps are spread out, clear of the start, and somewhere on the lap", { timeout: 60_000 }, () => {
    for (const lap of town.laps) {
      const bumps = planTown(town, lap).bumps!;
      expect(bumps.length).toBeGreaterThan(0);
      bumps.forEach(([s], i) => {
        expect(s).toBeGreaterThanOrEqual(0);
        expect(s).toBeLessThan(lap.road.length);
        expect(Math.abs(lap.road.between(lap.course.gates[0]!, s))).toBeGreaterThan(30);
        for (const [other] of bumps.slice(i + 1)) expect(Math.abs(lap.road.between(s, other))).toBeGreaterThan(23);
      });
    }
  });
});

test("roundabouts get something in the middle, and it stays off the lap", () => {
  const town = towns["nelson-bay"]!;
  const lap = town.laps[0]!;
  const { things } = planTown(town, lap);
  expect(things["island"]!.length).toBeGreaterThan(0);
  for (const [x, y, , , r] of things["island"]!) {
    if (lap.road.rings.some((ring) => Math.hypot(ring.x - x, ring.y - y) < 1)) continue; // this one's meant to be in the road
    const { s, lateral } = lap.road.locate(x, y);
    expect(Math.abs(lateral) - lap.road.at(s).width / 2 - r!).toBeGreaterThan(1.2);
  }
});

test("every lap is a lap of downtown, along its main streets", () => {
  for (const [name, town] of Object.entries(towns)) {
    const { at, main } = town.downtown;
    expect(Math.hypot(...at), name).toBeLessThan(200);
    town.laps.forEach(({ road, under, why }, i) => {
      let [far, known, count] = [0, 0, 0];
      for (let s = 0; s < road.length; s += 10, count++) {
        const { x, y } = road.at(s);
        far += Math.hypot(x - at[0], y - at[1]);
        if (main(x, y, under(s)) > 0.4) known++;
      }
      expect(far / count, `${name} lap ${i}`).toBeLessThan(400);
      expect(known / count, `${name} lap ${i}`).toBeGreaterThan(0.25);
      expect(why["downtown"]!, `${name} lap ${i}`).toBeGreaterThan(18);
    });
    // The one it picks for you most of all.
    expect(town.laps[0]!.why["downtown"]!, name).toBeGreaterThan(30);
  }
});

test("a street counts as a main one for its size, its name and its shops, and only in the middle of town", () => {
  const street = (highway: string, name = "") => ({ line: [], nodes: [], tags: { highway, name } });
  const shops: Array<[number, number]> = Array.from({ length: 12 }, (_, i) => [i * 12, 10]);
  const { at, main } = downtownOf(shops.map((p) => ({ tags: { shop: "bakery" }, at: p })), shops);
  expect(Math.hypot(at[0] - 66, at[1] - 10)).toBeLessThan(30);
  expect(main(60, 0, street("primary"))).toBeGreaterThan(main(60, 0, street("residential")));
  expect(main(60, 0, street("tertiary", "Surfers Paradise Boulevard"))).toBeGreaterThan(main(60, 0, street("tertiary", "Smith Street")));
  expect(main(60, 0, street("tertiary"))).toBeGreaterThan(main(60, 200, street("tertiary")));
  expect(main(60, 200, street("primary"))).toBeGreaterThan(main(60, 1000, street("primary")));
  expect(main(60, 0, street("footway", "Main Street"))).toBe(0);
});

test("a big shopping centre doesn't pass for the middle of town", () => {
  const dot = (x: number, y: number, tags: Record<string, string>) => ({ tags, at: [x, y] as [number, number] });
  const mall = Array.from({ length: 80 }, (_, i) => dot(700 + (i % 9) * 6, Math.floor(i / 9) * 6, { shop: "clothes" }));
  const town = Array.from({ length: 20 }, (_, i) => dot(i * 15, 0, i % 5 ? { shop: "bakery" } : { amenity: "pub" }));
  expect(heart([...mall, ...town], 1800)[0]).toBeLessThan(300);
});

test("a roundabout on the lap can be driven either way round, and only left where the lap goes", () => {
  for (const [name, town] of Object.entries(towns)) {
    const rings = town.laps.flatMap(({ road }) => road.rings.map((ring) => ({ road, ring })));
    expect(rings.length, name).toBeGreaterThan(4);
    for (const { road, ring } of rings) {
      const middle = (ring.island + ring.outer) / 2;
      let open = 0;
      for (let a = 0; a < 360; a++) {
        const at = (r: number) => [ring.x + Math.cos((a * Math.PI) / 180) * r, ring.y + Math.sin((a * Math.PI) / 180) * r] as const;
        expect(road.gap(...at(middle)), `${name} ${a} degrees round`).toBeLessThan(0);
        expect(road.gap(...at(ring.island - 1))).toBeGreaterThan(0);
        if (road.gap(...at(ring.outer + 2)) < 0) open++; // turning off at the last way out runs a bit wide
      }
      expect(open).toBeGreaterThan(20);
      expect(open).toBeLessThan(150); // a way in and a way out, and the rest is kerb
    }
  }
});

test("streets and malls are as wide as the gap between the buildings", () => {
  const block = (y: number): Facts["outlines"][number] => ({ shape: [[-60, y], [60, y], [60, y + 12], [-60, y + 12]], holes: [], tags: { building: "retail" } }) as unknown as Facts["outlines"][number];
  const street = (highway: string, apart: number) => {
    const way = { line: [[-50, 0], [50, 0]], nodes: [1, 2], tags: { highway } } as unknown as Facts["ways"][number];
    return Number(kerbed({ ways: [way], outlines: [block(apart / 2), block(-apart / 2 - 12)], dots: [] } as unknown as Facts)[0]!.tags.width);
  };
  expect(street("pedestrian", 14)).toBeCloseTo(12.8, 0); // a mall goes nearly wall to wall
  expect(street("tertiary", 17)).toBeCloseTo(10, 0); // a street has footpaths
  expect(street("residential", 40)).toBeNaN(); // nothing near enough to measure
});

describe("placement rules", () => {
  const town = towns["temora"]!; // a country town with a big main street
  const lap = town.laps[0]!;
  const file = planTown(town, lap);
  const near = (x: number, y: number) => Math.abs(lap.road.locate(x, y).lateral) < 110;

  test.each(Object.keys(towns))("every shop in %s has a front", (name) => {
    const { buildings } = planTown(towns[name]!, towns[name]!.laps[0]!);
    const shops = buildings.filter((b) => b.kind === "shop" || b.kind === "pub");
    expect(shops.length).toBeGreaterThan(30);
    expect(shops.filter((b) => !b.fronts.length)).toEqual([]);
  });

  test("a block of shops isn't one big slab", () => {
    const [cover, paint] = [new Mask(file.box, 2), new Mask(file.box, 2)];
    for (const a of town.facts.areas) if (/^land_use:(retail|commercial)$/.test(a.kind)) cover.fill(a.rings);
    for (const s of [...file.cover, ...file.ground]) if (s.paint === "slab") "fill" in s ? paint.fill(s.fill) : paint.line(s.line, s.width);
    let [trade, slab] = [0, 0];
    cover.on.forEach((v, i) => {
      if (!v || !near(file.box[0] + ((i % cover.across) + 0.5) * 2, file.box[1] + (Math.floor(i / cover.across) + 0.5) * 2)) return;
      trade++;
      slab += paint.on[i]!;
    });
    expect(trade).toBeGreaterThan(5000);
    expect(slab / trade).toBeLessThan(0.75); // that counts what is under the shops and streets
  });

  test("cars are parked off the road and out of the buildings", () => {
    const solid = new Mask(file.box, 1);
    for (const { turn, parts } of file.buildings) for (const p of parts) solid.fill([cornersOf(p, turn)]);
    expect(file.things.car!.length).toBeGreaterThan(60);
    for (const [x, y] of file.things.car!) {
      expect(solid.at(x, y)).toBe(false);
      const { s, lateral } = lap.road.locate(x, y);
      expect(Math.abs(lateral) - lap.road.at(s).width / 2).toBeGreaterThan(3);
    }
  });
});

describe("infrastructure", () => {
  const town = towns["temora"]!; // wheat silos beside a railway on the edge of town
  const past = town.laps.find((l) => l.passes.includes("silos"))!;
  const file = planTown(town, past);
  const { things, lines } = file;

  test("one of the laps goes past the silos, with the railway behind them", () => {
    expect(past).toBeDefined();
    expect(lines!.rails.length).toBeGreaterThan(0);
    expect(things.silo?.length ?? 0).toBeGreaterThan(0);
  });

  test("trains stand on the tracks", () => {
    const track = new Mask(file.box, 0.5);
    for (const { line } of lines!.rails) track.line(line, 1.5);
    const train = ["engine", "carriage", "hopper", "flatcar"].flatMap((kind) => things[kind] ?? []);
    expect(train.length).toBeGreaterThan(1);
    for (const [x, y] of train) expect(track.at(x, y)).toBe(true);
  });

  test("nothing is built on the tracks", () => {
    const solid = new Mask(file.box, 0.5);
    for (const { turn, parts } of file.buildings) for (const p of parts) solid.fill([cornersOf(p, turn)]);
    for (const [kind, spots] of Object.entries(things)) if (/^(car|silo|tank|bench|gum|gum2|oak)$/.test(kind)) for (const [x, y] of spots) solid.disc(x, y, 0.5);
    const over = lines!.rails.filter((r) => r.sort === "rail").flatMap(({ line }) => line).filter(([x, y]) => geo.holds(file.box, x, y) && solid.at(x, y));
    expect(over).toEqual([]);
  });

  test("a railway over the lap gets a level crossing and a hole in the fence", () => {
    const facts = saved("temora");
    const { road } = town.laps[0]!;
    // Straight across wherever the lap runs straightest.
    const bend = (s: number) => [-20, -10, 10, 20].reduce((t, d) => t + Math.abs(Math.sin(road.at(s + d).heading - road.at(s).heading)), 0);
    const s = Array.from({ length: Math.floor(road.length / 5) }, (_, i) => i * 5).reduce((a, b) => (bend(b) < bend(a) ? b : a));
    const { x, y, heading } = road.at(s);
    const line = [-300, -40, 0, 40, 300].map((d): [number, number] => [x + Math.cos(heading + 1.4) * d, y + Math.sin(heading + 1.4) * d]);
    const crossed = survey({ ...facts, ways: [...facts.ways.filter((w) => !w.tags.railway), { tags: { railway: "rail" }, line, nodes: [-1, -2, -3, -4, -5] }] }, "temora");
    const over = crossed.laps.map((l) => planTown(crossed, l)).filter((f) => f.lines!.rails.some((r) => r.over === "lap"));
    expect(over.length).toBeGreaterThan(0);
    for (const f of over) {
      const gaps = f.lines!.gaps.filter(([, , , what]) => what === "rail");
      expect(new Set(gaps.map(([, side]) => side)).size).toBe(2);
      expect(f.things.crossing!.length).toBeGreaterThan(1);
    }
  }, 90_000);
});

test("nobody's real shop name gets into the game", () => {
  const facts = saved("temora");
  for (const { tags } of [...facts.dots, ...facts.ways]) expect(Object.keys(tags).filter((k) => /name|brand|operator/.test(k))).toEqual([]);
});

test("the best lap of Nelson Bay runs beside the water", () => {
  const { laps, seaward } = towns["nelson-bay"]!;
  const beside = laps[0]!.course.centreline.filter(([x, y]) => seaward(x, y) > -90);
  expect(beside.length / laps[0]!.course.centreline.length).toBeGreaterThan(0.2);
});

describe("environments", () => {
  const at = (lat: number, lon: number, high = 50, sea = false) => environmentOf({ where: [lat, lon], height: () => high }, sea);

  test("places are what you'd say they are", () => {
    expect(towns["nelson-bay"]!.environment).toBe("coast");
    expect(towns["temora"]!.environment).toBe("bush");
    expect(at(-23.7, 133.88, 577)).toBe("outback"); // Alice Springs
    expect(at(38.57, -109.55, 1227)).toBe("desert"); // Moab
    expect(at(-16.48, 145.46, 5, true)).toBe("tropics"); // Port Douglas
    expect(at(36.75, -3.88, 26, true)).toBe("sunny"); // Nerja
    expect(at(54.49, -0.61, 20, true)).toBe("green"); // Whitby
    expect(at(51.18, -115.57, 1388)).toBe("snow"); // Banff
    expect(at(-36.5, 148.3, 1365)).toBe("snow"); // Thredbo, which is only cold because it's high
  });

  test("the whole world makes sense", () => {
    const world: Array<[name: string, lat: number, lon: number, high: number, sea: boolean, is: string]> = [
      ["Jamestown, St Helena", -15.93, -5.72, 40, true, "sunny mild"], // it only rains on the hills, not the sea round it
      ["St Helena, Melbourne", -37.69, 145.13, 100, false, "bush mild"],
      ["St Helena, California", 38.51, -122.47, 78, false, "sunny mild"],
      ["Madrid", 40.42, -3.7, 650, false, "sunny mild"],
      ["Lisbon", 38.71, -9.14, 20, true, "sunny mild"],
      ["Las Palmas", 28.12, -15.43, 10, true, "sunny mild"],
      ["Perth", -31.95, 115.86, 10, true, "coast mild"],
      ["Hobart", -42.88, 147.33, 20, true, "green cool"],
      ["London", 51.5, -0.12, 15, false, "green cool"],
      ["Berlin", 52.52, 13.4, 35, false, "green snowy"],
      ["New York", 40.71, -74, 10, true, "green snowy"],
      ["Denver", 39.74, -104.99, 1609, false, "green snowy"], // snows some winters, but not a ski town
      ["Beijing", 39.9, 116.4, 45, false, "green snowy"],
      ["Tokyo", 35.68, 139.76, 10, true, "green mild"], // no gum trees
      ["Bogota", 4.71, -74.07, 2600, false, "green mild"], // too high for jungle
      ["Mexico City", 19.43, -99.13, 2240, false, "green mild"],
      ["Quito", -0.18, -78.47, 2850, false, "green mild"],
      ["Singapore", 1.35, 103.82, 15, true, "tropics mild"],
      ["Honolulu", 21.31, -157.86, 5, true, "tropics mild"],
      ["Dubai", 25.2, 55.27, 5, true, "desert mild"], // by the sea, and still a desert
      ["Lima", -12.05, -77.04, 150, true, "desert mild"],
      ["Moscow", 55.75, 37.62, 150, false, "snow snowy"],
    ];
    const got = world.map(([name, lat, lon, high, sea]) => `${name}: ${at(lat, lon, high, sea)} ${winterOf({ where: [lat, lon] })}`);
    expect(got).toEqual(world.map(([name, , , , , is]) => `${name}: ${is}`));
  });

  test("only what grows there gets planted", () => {
    const town = towns["temora"]!;
    const file = planTown(town, town.laps[0]!);
    const grown = (g: (typeof GROWS)["bush"]) => [...g.wild, ...g.street, ...g.beach, ...g.forest, ...g.under, ...g.scrub, ...g.plain, g.crop];
    const all = new Set(Object.values(GROWS).flatMap(grown));
    const here = Object.keys(file.things).filter((kind) => all.has(kind));
    expect(here.length).toBeGreaterThan(2);
    for (const kind of here) expect([...grown(GROWS[file.environment!]), "pine"]).toContain(kind);
  });

  test("the woods are thick, and none of it is growing in the road", { timeout: 20_000 }, () => {
    const town = towns["nelson-bay"]!;
    const file = planTown(town, town.laps[0]!);
    const { forest, under, scrub } = GROWS["coast"];
    const spots = [...new Set([...forest, ...under, ...scrub])].flatMap((kind) => file.things[kind] ?? []);
    expect(spots.length).toBeGreaterThan(900);
    const road = new Road(file.course);
    expect(spots.filter(([x, y]) => road.gap(x, y) < 1)).toEqual([]);
  });

  test("houses have fences and people's things out the front, all of it clear of the lap", { timeout: 30_000 }, () => {
    for (const town of Object.values(towns)) {
      const file = planTown(town, town.laps[0]!);
      const road = new Road(file.course);
      expect(file.fences!.length).toBeGreaterThan(20);
      for (const [, , line] of file.fences!) for (const [x, y] of line) expect(road.gap(x, y)).toBeGreaterThan(1);
      expect(file.things["letterbox"]!.length).toBeGreaterThan(5);
      expect(file.things["car"]!.length).toBeGreaterThan(30);
    }
  });

  test("side streets have a footpath, and nobody has built on it or raced over it", { timeout: 30_000 }, () => {
    for (const name of ["nelson-bay", "temora"] as const) {
      const file = planTown(towns[name]!, towns[name]!.laps[0]!);
      const road = new Road(file.course);
      const walks = file.ground.flatMap((s) => (s.paint === "path" && "line" in s && s.width === 1.5 ? [s.line] : []));
      expect(walks.reduce((sum, line) => sum + geo.lengthOf(line), 0)).toBeGreaterThan(1000);
      for (const line of walks) for (const [x, y] of line) expect(road.gap(x, y)).toBeGreaterThan(3);
    }
  });

  test("a shop's sign says what goes in its window, and what's on the board out the front", { timeout: 30_000 }, () => {
    const file = planTown(towns["temora"]!, towns["temora"]!.laps[0]!);
    const hung = file.buildings.filter((b) => b.kind === "shop").flatMap((b) => b.fronts.flatMap(([, , , signs]) => signs));
    expect(hung.length).toBeGreaterThan(20);
    const trades = new Set(hung.map((row) => file.names[row]!.sells));
    expect(trades.size).toBeGreaterThan(8);
    for (const row of hung) for (const line of file.names[row]!.chalk ?? []) expect(file.names[line]!.text).toMatch(/^[A-Z$0-9 ]+$/);
  });

  test("a potato in batter goes by its local name", () => {
    const chalked = (...path: string[]) => {
      const names = new Names(new geo.Dice(1), path);
      return names.list[names.sign("fast_food")]!.chalk!.map((row) => names.list[row]!.text);
    };
    expect(chalked("australasia", "australia", "new-south-wales")).toContain("POTATO SCALLOPS");
    expect(chalked("australasia", "australia", "victoria", "melbourne")).toContain("POTATO CAKES");
    expect(regionOf([-34.93, 138.6]).path).toContain("south-australia");
    expect(chalked("europe")).toContain("HOT CHIPS");
  });

  test("the lap is made of what the map says the street is", { timeout: 30_000 }, () => {
    const facts = saved("temora");
    const dirt = survey({ ...facts, ways: facts.ways.map((w) => ({ ...w, tags: { ...w.tags, surface: "unpaved" } })) }, "temora");
    expect(dirt.laps.length).toBeGreaterThan(0);
    const file = planTown(dirt, dirt.laps[0]!);
    const covered = file.surfaces!.filter(([, , of]) => of === "dirt").reduce((sum, [from, to]) => sum + to - from, 0);
    expect(covered / dirt.laps[0]!.road.length).toBeGreaterThan(0.9);
  });
});

describe("regions", () => {
  test.each<[string, number, number, string]>([
    ["Cairns", -16.92, 145.77, "far-north"], ["Innisfail", -17.524, 146.03, "innisfail"], ["Mackay", -21.14, 149.19, "north-queensland"],
    ["Paddington, Brisbane", -27.46, 152.998, "brisbane"], ["Woolgoolga", -30.11, 153.2, "new-south-wales"], ["Glebe", -33.88, 151.187, "inner-sydney"],
    ["Brighton", -37.905, 144.99, "melbourne"], ["Fitzroy", -37.8, 144.978, "inner-melbourne"], ["Battery Point", -42.892, 147.333, "battery-point"],
    // Towns that face each other over a border.
    ["Coolangatta", -28.168, 153.537, "gold-coast"], ["Goondiwindi", -28.547, 150.307, "queensland"], ["Stanthorpe", -28.66, 151.93, "queensland"],
    ["Tenterfield", -29.05, 152.02, "new-south-wales"], ["Albury", -36.075, 146.92, "new-south-wales"], ["Wodonga", -36.121, 146.888, "victoria"],
    ["Eden", -37.065, 149.905, "new-south-wales"], ["Mallacoota", -37.56, 149.75, "victoria"], ["Mildura", -34.19, 142.16, "victoria"],
  ])("%s", (_, lat, lon, last) => {
    const { path } = regionOf([lat, lon]);
    expect(path.slice(0, 2)).toEqual(["australasia", "australia"]);
    expect(path.at(-1)).toBe(last);
  });

  test("somewhere we haven't been yet is left as it was", () => {
    expect(regionFile([43.37, -8.4])).toBe(null); // A Coruña, Galicia
    expect(regionOf([43.37, -8.4]).kit.houses).toEqual([]);
  });

  test("a town is built the way its region builds", { timeout: 20_000 }, () => {
    const styles = (name: string) => new Set(planTown(towns[name]!, towns[name]!.laps[0]!).buildings.map((b) => b.style).filter(Boolean));
    expect(styles("nelson-bay").size).toBeGreaterThan(2);
    for (const style of [...styles("nelson-bay"), ...styles("temora")]) expect(style).not.toMatch(/queenslander|creambrick|georgian/);
  });

  /** A saved town, picked up and put down somewhere else. */
  const moved = (name: string, where: [number, number], ways: Facts["ways"] = []) => {
    const town = towns[name]!;
    const facts = { ...town.facts, where, ways: [...town.facts.ways, ...ways] };
    return planTown({ ...town, facts, environment: environmentOf(facts, !!town.sea) }, town.laps[0]!);
  };

  test("a beach has what its region puts on one", { timeout: 20_000 }, () => {
    const beach = (where: [number, number]) => {
      const { things } = moved("nelson-bay", where);
      return ["stingernet", "guardtower", "bathingbox"].filter((what) => things[what]?.length);
    };
    expect(beach([-16.74, 145.67])).toEqual(["stingernet"]); // Palm Cove
    expect(beach([-33.9, 151.26])).toEqual(["guardtower"]); // Bronte
    expect(beach([-37.91, 144.99])).toEqual(["bathingbox"]); // Brighton
    expect(beach([-42.88, 147.33])).toEqual([]); // Hobart
  });

  test("bathing boxes stand apart from each other", () => {
    const boxes = moved("nelson-bay", [-37.91, 144.99]).things["bathingbox"]!;
    expect(boxes.length).toBeGreaterThan(5); // how many depends on how much of the lap is by the beach
    boxes.forEach(([x, y], i) => boxes.slice(i + 1).forEach(([u, v]) => expect(Math.hypot(x - u, y - v)).toBeGreaterThan(2.9)));
  });

  test("a narrow railway only carries sugar cane where cane grows", { timeout: 60_000 }, () => {
    const line: Facts["ways"] = [{ tags: { railway: "narrow_gauge", gauge: "610" }, nodes: [], line: [[-900, -30], [900, 30]] }];
    const sorts = (where: [number, number]) => new Set(moved("temora", where, line).lines!.rails.map((r) => r.sort));
    expect(sorts([-17.09, 145.79])).toContain("cane"); // Gordonvale
    expect(sorts([-37.8, 145])).not.toContain("cane");
  });

  test("Tasmania is as cool as England and still full of gum trees", () => {
    const { environment, things } = moved("temora", [-42.88, 147.33]);
    expect(environment).toBe("green");
    expect(things["gum"]!.length).toBeGreaterThan(50);
    expect(things["fir"]).toBeUndefined();
  });

  test("worship goes by who worships there", () => {
    expect([worship("sikh"), worship("muslim"), worship("buddhist"), worship("christian"), worship("jewish"), worship()]).toEqual(["gurdwara", "mosque", "temple", "church", null, null]);
  });
});

describe("bigger places", () => {
  const town = towns["nelson-bay"]!;
  const before = planTown(town, town.laps[0]!);
  const spot = before.buildings.filter((b) => b.near).sort((a, b) => b.parts[0]![2] * b.parts[0]![3] - a.parts[0]![2] * a.parts[0]![3])[0]!;
  const [x, y] = spot.parts[0]!;
  const square = (half: number): Facts["outlines"][number]["shape"] => [[x - half, y - half], [x + half, y - half], [x + half, y + half], [x - half, y + half]];
  /** The town with everything round one spot cleared away for something new. */
  const withOne = (outline: Facts["outlines"][number], more: Partial<Facts> = {}) => {
    const outlines = [outline, ...town.facts.outlines.filter((o) => o.shape.every((p) => Math.hypot(p[0] - x, p[1] - y) > 60))];
    const file = planTown({ ...town, shops: [], facts: { ...town.facts, outlines, ...more } }, town.laps[0]!);
    return { file, here: file.buildings.filter((b) => b.parts.some((q) => Math.hypot(q[0] - x, q[1] - y) < 25)) };
  };

  test("a tower stands on its shops, as tall as the map says", () => {
    const { here } = withOne({ shape: square(20), kind: "apartments", height: 93, floors: 30, pieces: [{ shape: square(20), height: 0, floors: 3 }, { shape: square(9), height: 93, floors: 30 }] });
    const tower = here.find((b) => b.up);
    expect(tower).toMatchObject({ kind: "flats", levels: 30, up: 3 });
    expect(here.find((b) => !b.up)!.levels).toBe(3);
  });

  test("a chimney doesn't turn the house under it into a tower", () => {
    const stack: Facts["outlines"][number]["shape"] = [[x, y], [x + 3, y], [x + 3, y + 3], [x, y + 3]];
    const { file, here } = withOne({ shape: square(9), kind: "", height: 6, floors: 2, pieces: [{ shape: stack, height: 36, floors: 0 }] });
    expect(Math.max(...here.map((b) => b.levels))).toBe(2);
    expect(file.buildings.some((b) => b.up)).toBe(false);
  });

  test("on a steep hill you still walk in off the ground, and nobody's lounge room is underground", { timeout: 20_000 }, () => {
    for (const lean of [0.12, 0.25]) {
      const file = planTown({ ...town, facts: { ...town.facts, height: (px, py) => 60 + px * lean + py * 0.05 } }, town.laps[0]!);
      const up = (px: number, py: number) => geo.readGrid(file.near, px, py) ?? geo.readGrid(file.far, px, py) ?? 0;
      const homes = file.buildings.filter((b) => b.kind === "house" && b.fronts.length && !/^(queenslander|timber)$/.test(b.style ?? ""));
      expect(homes.length).toBeGreaterThan(10);
      const steps = homes.map((b) => {
        const [part, side] = b.fronts[0]!;
        const [px, py, w, d] = b.parts[part]!;
        const a = b.turn + (side - 1) * (Math.PI / 2);
        const out = (side % 2 ? w : d) / 2 + 1;
        return b.floor - up(px + Math.cos(a) * out, py + Math.sin(a) * out);
      }).sort((a, b) => a - b);
      expect(steps[Math.floor(steps.length * 0.95)]).toBeLessThan(1.2);
      for (const b of homes) {
        const top = Math.max(...b.parts.flatMap((q) => cornersOf(q, b.turn)).map(([px, py]) => up(px, py)));
        expect(top).toBeLessThan(b.floor + b.levels * 2.8 - 1);
      }
    }
  });

  test("a car park for cars, a hotel for people", { timeout: 20_000 }, () => {
    expect(withOne({ shape: square(14), kind: "parking", height: 0, floors: 4 }).here.map((b) => b.style)).toContain("carpark");
    expect(withOne({ shape: square(14), kind: "hotel", height: 0, floors: 12 }).here.map((b) => b.style)).toContain("hotel");
  });

  test("a shopping centre bigger than the map still gets the bit that fits", () => {
    const { file } = withOne({ shape: [[x - 30, y - 4000], [x + 30, y - 4000], [x + 30, y + 20], [x - 30, y + 20]], kind: "retail", height: 0, floors: 0 });
    const mall = file.buildings.find((b) => b.style === "mall")!;
    expect(mall).toBeDefined();
    for (const [, py] of mall.parts) expect(py).toBeGreaterThan(-1500);
  });

  test("famous places are saved for the map, and a lap can go past one", { timeout: 30_000 }, () => {
    const [px, py] = town.laps[0]!.course.centreline[0]!;
    const facts = { ...town.facts, famous: [{ name: "The Big Prawn", at: [px, py] as [number, number], height: 0, floors: 0, known: 9 }] };
    const again = survey(facts, "nelson-bay");
    expect(again.laps.some((l) => l.passes.includes("The Big Prawn"))).toBe(true);
    expect(planTown({ ...town, facts }, town.laps[0]!).famous).toContainEqual(["The Big Prawn", expect.any(Number), expect.any(Number)]);
    expect(before.famous?.map(([name]) => name)).not.toContain("The Big Prawn");
  });
});

describe("bridges and tunnels", () => {
  /** The best lap of Temora, with something new halfway along a long straight bit of it. */
  const town = towns["temora"]!;
  const lap = town.laps[0]!;
  const { road } = lap;
  const straight = (s: number) => [-30, -15, 15, 30].every((d) => Math.cos(road.at(s + d).heading - road.at(s).heading) > 0.995);
  const quiet = (s: number) => town.facts.ways.every((w) => w.line.every(([x, y]) => Math.hypot(x - road.at(s).x, y - road.at(s).y) > 14));
  const middle = Array.from({ length: Math.floor(road.length / 3) }, (_, i) => i * 3).find((s) => s > 60 && straight(s) && quiet(s))!;
  const p = road.at(middle);
  const up = (file: ReturnType<typeof planTown>, s: number) => file.road[Math.round((road.wrap(s) / road.length) * file.road.length) % file.road.length]!;
  /** The street there with something else said about it. */
  const tagged = (tags: Record<string, string>) => {
    const under = (s: number) => {
      const way = lap.under(s);
      return way && Math.abs(road.between(middle, s)) < 11 ? { nodes: [-1, -2], line: [[p.x, p.y], [p.x + 20, p.y]] as Facts["ways"][number]["line"], tags: { ...way.tags, ...tags } } : way;
    };
    return planTown(town, { ...lap, under });
  };

  test("a railway bridge goes over the lap, high enough for the camera, with nothing standing in the road", { timeout: 20_000 }, () => {
    const across = (d: number): [number, number] => [p.x - Math.sin(p.heading) * d, p.y + Math.cos(p.heading) * d];
    const rail = (a: number, b: number, tags = {}): Facts["ways"][number] => ({ tags: { railway: "rail", ...tags }, nodes: [a, b], line: [across(a), across(b)] });
    const file = planTown({ ...town, facts: { ...town.facts, ways: [...town.facts.ways, rail(-220, -14), rail(-14, 14, { bridge: "yes" }), rail(14, 220)] } }, lap);
    const bridge = file.lines!.spans!.find((s) => s.sort === "over" && s.line.some(([x, y]) => Math.hypot(x - p.x, y - p.y) < 4));
    if (bridge?.sort !== "over") throw new Error("no bridge");
    expect(bridge.carries).toBe("rail");
    const above = bridge.line.filter(([x, y]) => road.gap(x, y) < 1.3);
    expect(above.length).toBeGreaterThan(0);
    for (const [, , high, how] of above) {
      expect(how).toBe(1);
      expect(high - up(file, middle)).toBeGreaterThan(6);
    }
    for (const [x, y] of bridge.piers) expect(road.gap(x, y)).toBeGreaterThan(1.8);
    // It's up there, so there's nothing to stop for down here.
    expect(file.lines!.gaps.filter(([s]) => Math.abs(road.between(s, middle)) < 10)).toEqual([]);
  });

  test("the ground drops away under a bridge on the lap", { timeout: 20_000 }, () => {
    const file = tagged({ bridge: "yes" });
    expect(file.lines!.spans!.filter((s) => s.sort === "deck")).toHaveLength(1);
    expect(up(file, middle) - geo.readGrid(file.near, p.x, p.y)!).toBeGreaterThan(2);
  });

  test("a tunnel has a hill over it, and nothing on the road through", { timeout: 20_000 }, () => {
    const file = tagged({ tunnel: "yes" });
    expect(file.lines!.spans!.filter((s) => s.sort === "tunnel")).toHaveLength(1);
    const [x, y] = [p.x - Math.sin(p.heading) * (p.width / 2 + 13), p.y + Math.cos(p.heading) * (p.width / 2 + 13)];
    expect(geo.readGrid(file.near, x, y)! - up(file, middle)).toBeGreaterThan(3);
    const inside = (s: number) => Math.abs(road.between(s, middle)) < 9;
    expect([...(file.bumps ?? []).map(([s]) => s), ...file.bunting, ...file.gates.map(([s]) => s)].filter(inside)).toEqual([]);
  });
});

describe("landmarks", () => {
  const town = towns["temora"]!;
  const lap = town.laps[0]!;
  /** Temora, picked up and put down so that a landmark comes out at x, y. */
  const beside = (what: Famed, x: number, y: number): Survey => {
    const [lat, lon] = LANDMARKS[what].at;
    const where: [number, number] = [lat - y / 111_132, lon - x / (111_320 * Math.cos((lat * Math.PI) / 180))];
    return { ...town, facts: { ...town.facts, where } };
  };
  const plain = planTown(town, lap);
  const edge = (x: number, y: number) => {
    const spot = lap.road.locate(x, y);
    return Math.abs(spot.lateral) - lap.road.at(spot.s).width / 2;
  };

  /** What stands within a few metres of here, by its biggest part. */
  const standing = (file: typeof plain, x: number, y: number) => file.buildings.map(({ parts }) => parts[0]!).filter(([a, b]) => Math.hypot(a - x, b - y) < 8);
  const pick = (fits: (floor: number) => boolean) =>
    plain.buildings.find(({ parts }) => {
      const [x, y, w, d] = parts[0]!;
      return edge(x, y) > 45 && edge(x, y) < 120 && fits(w * d);
    })!.parts[0]!;

  test("a town with nothing famous gets a big silly thing by the start line", () => {
    expect(plain.landmarks).toHaveLength(1);
    const [what, x, y, , turn] = plain.landmarks![0]!;
    expect(figure(what)).not.toBeNull();
    expect(plain.famous![0]).toEqual([titleOf(figure(what)!), Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
    expect(edge(x, y)).toBeGreaterThan(2);
    expect(edge(x, y)).toBeLessThan(40);
    expect(standing(plain, x, y).filter(([a, b]) => Math.hypot(a - x, b - y) < 3)).toEqual([]);
    expect(Math.abs(turn)).toBeLessThanOrEqual(2 * Math.PI);
  });

  test("and it goes with where the town is", () => {
    expect(bigThing([-20.013, 148.247], true, "tropics").model).toBe("mango"); // Bowen
    expect(bigThing([-28.865, 153.565], true, "sunny").model).toBe("prawn"); // Ballina
    const at = (lat: number, lon: number, sea = false) => bigThing([lat, lon], sea, "town");
    expect(at(-34.4, 147.5)).toEqual(at(-34.4, 147.5));
    const next = new Set(Array.from({ length: 40 }, (_, k) => nameOf(at(-34.4 + k * 0.03, 147.5))));
    expect(next.size).toBeGreaterThan(36);
  });

  test("something famous close by is plenty on its own", { timeout: 60_000 }, () => {
    const [x, y] = pick((floor) => floor < 150);
    const file = planTown(beside("sydneytower", x, y), lap);
    const silly = knownFor([-33.87, 151.21], true, "town");
    expect(file.landmarks!.filter(([what]) => silly.includes(figure(what)?.model ?? ""))).toEqual([]);
  });

  test("one takes the place of a small building, the same every time", { timeout: 60_000 }, () => {
    const [east, north] = pick((floor) => floor < 150);
    const moved = beside("sydneytower", east, north);
    const file = planTown(moved, lap);
    expect(file.landmarks!.map(([what]) => what)).toContain("sydneytower");
    const [, x, y] = file.landmarks!.find(([what]) => what === "sydneytower")!;
    expect(Math.hypot(x - east, y - north)).toBeLessThan(12);
    expect(standing(file, x, y)).toEqual([]);
    expect(JSON.stringify(planTown(moved, lap))).toBe(JSON.stringify(file));
  });

  test("but a big building stays, and it comes up through the roof", { timeout: 60_000 }, () => {
    const [x, y] = pick((floor) => floor > 1000);
    const file = planTown(beside("sydneytower", x, y), lap);
    expect(file.landmarks!.map(([what]) => what)).toContain("sydneytower");
    expect(standing(file, x, y)).not.toEqual([]);
  });

  test("none of them ever stands on the road", { timeout: 60_000 }, () => {
    for (const s of [100, 400, 700]) {
      const at = lap.road.at(s);
      const file = planTown(beside("sydneytower", at.x, at.y), lap);
      for (const [what, x, y] of file.landmarks ?? []) if (what === "sydneytower") expect(edge(x, y)).toBeGreaterThan(6);
    }
  });
});
