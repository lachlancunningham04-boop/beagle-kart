// Everything borrowed from kart racers: the start, arrows, tails, bags and knockout.

import type { Item, Rules } from "@beagle/protocol";
import { expect, test } from "vitest";
import { BOTS, FEEL, NO_INPUT, Road, STEP_HZ, botDrives, botId, botOf, dogDrives, extras, followRoad, lineUp, nextCut, placings, rummage, spawn, stepRace, survivors } from "../src/index";
import { chipVanBend, nelsonBay } from "./courses";

const bay = new Road(nelsonBay);
const party: Rules = { items: true, knockout: false, bots: 0 };

/** Karts already under way on the first straight, one every `apart` metres, the first in front. */
function underWay(ids: string[], apart: number, rules = party, speed = 20) {
  const race = lineUp(bay, ids, 0, rules);
  race.phase = "racing";
  race.tick = race.greenTick;
  race.karts.forEach((kart, i) => {
    const at = bay.at(nelsonBay.gates[0]! + 45 - i * apart);
    Object.assign(kart, { x: at.x, y: at.y, heading: at.heading, s: bay.locate(at.x, at.y).s, speed, nextGate: 1, lap: 1 });
  });
  return race;
}

test("pressing drift just after the 2 gets the best start, and too early gets none", () => {
  const boost = (held: number) => {
    const race = lineUp(bay, ["a"]);
    while (race.phase === "countdown") {
      const left = (race.greenTick - race.tick) / STEP_HZ;
      stepRace(bay, race, () => ({ ...NO_INPUT, drift: left <= held }));
    }
    for (let i = 0; i < 2 * STEP_HZ; i++) stepRace(bay, race, () => NO_INPUT);
    return bay.between(nelsonBay.gates[0]!, race.karts[0]!.s);
  };
  expect(boost(1.6)).toBeGreaterThan(boost(0.6));
  expect(boost(0.6)).toBeGreaterThan(boost(0));
  expect(boost(2.6)).toBeLessThan(boost(0));
});

test("arrows and bags are on the road, clear of the start, and the same for everyone", () => {
  const { pads, bags } = extras(bay);
  expect(pads.length).toBeGreaterThan(1);
  expect(bags.length).toBeGreaterThan(5);
  for (const { x, y, s } of [...pads, ...bags]) {
    expect(bay.gap(x, y, s)).toBeLessThan(0);
    expect(Math.abs(bay.between(nelsonBay.gates[0]!, s))).toBeGreaterThan(40);
  }
  expect(extras(new Road(nelsonBay))).toEqual({ pads, bags });
});

test("an arrow gives a boost to a kart going its way", () => {
  const pad = extras(bay).pads[0]!;
  const at = (heading: number) => {
    const race = underWay(["a"], 0);
    Object.assign(race.karts[0]!, { x: pad.x, y: pad.y, s: pad.s, heading });
    stepRace(bay, race, () => NO_INPUT);
    return race.karts[0]!.boostLeft;
  };
  expect(at(pad.heading)).toBeGreaterThan(0.5);
  expect(at(pad.heading + Math.PI)).toBe(0);
});

test("sitting on a tail earns a slingshot once you pull out", () => {
  const race = underWay(["front", "back"], 7);
  const lanes = (side: number) => (kart: { id: string; s: number }) => followRoad(bay, kart as never, kart.id === "back" ? side : 0);
  let most = 0;
  for (let i = 0; i < 2.5 * STEP_HZ && race.karts[1]!.tail < 1; i++) {
    stepRace(bay, race, (kart) => ({ ...lanes(0)(kart), brake: kart.id === "back" && kart.speed > race.karts[0]!.speed }));
    most = Math.max(most, race.karts[1]!.tail);
  }
  expect(most).toBe(1);
  for (let i = 0; i < STEP_HZ && !race.karts[1]!.boostLeft; i++) {
    stepRace(bay, race, lanes(4));
  }
  expect(race.karts[1]!.boostLeft).toBeGreaterThan(0.5);
  expect(race.karts[0]!.boostLeft).toBe(0);
});

test("the back of the pack gets the zoomies and the front never does", () => {
  const share = (behind: number, item: Item) => {
    let n = 0;
    for (let seed = 0; seed < 1000; seed++) if (rummage(seed, spawn("a", 0, bay), behind) === item) n++;
    return n / 1000;
  };
  expect(share(0, "zoomies")).toBe(0);
  expect(share(8, "zoomies")).toBeGreaterThan(0.5);
  expect(share(0, "mud")).toBeGreaterThan(0.3);
  expect(share(8, "mud")).toBe(0);
});

test("a ball finds the kart in front and spins it, unless it has a cone on", () => {
  for (const cone of [0, 5]) {
    const race = underWay(["front", "back"], 14);
    race.karts[1]!.item = "ball";
    race.karts[0]!.cone = cone;
    for (let i = 0; i < 2 * STEP_HZ && !race.karts[0]!.dizzy; i++) {
      stepRace(bay, race, (kart) => ({ ...followRoad(bay, kart, 0), item: i === 0 }));
    }
    const [front, back] = race.karts;
    expect(back!.item).toBe(null);
    expect(front!.dizzy > FEEL.dizzyFor - FEEL.spinFor).toBe(!cone); // spinning
    expect(front!.cone).toBe(0);
    expect(race.loose).toHaveLength(0);
  }
});

test("mud waits on the road for whoever comes next", () => {
  const race = underWay(["front", "back"], 20);
  race.karts[0]!.item = "mud";
  for (let i = 0; i < 2 * STEP_HZ && !race.karts[1]!.dizzy; i++) {
    stepRace(bay, race, (kart) => ({ ...followRoad(bay, kart, 0), item: i === 0 }));
  }
  expect(race.karts[1]!.dizzy).toBeGreaterThan(0);
  expect(race.karts[0]!.dizzy).toBe(0);
});

test("a bag goes to one kart, then comes back", () => {
  const race = underWay(["a"], 0);
  const bag = extras(bay).bags[0]!;
  Object.assign(race.karts[0]!, { x: bag.x, y: bag.y, s: bag.s });
  stepRace(bay, race, () => NO_INPUT);
  expect(race.karts[0]!.item).not.toBe(null);
  expect(race.bags[0]).toBeGreaterThan(race.tick);
});

test("knockout leaves fewer after each cut, and never puts a finished kart out", () => {
  expect(survivors(8)).toEqual([5, 3]);
  expect(survivors(2)).toEqual([2, 2]);
  const bots = BOTS.map(botId);
  const race = lineUp(bay, [...bots, "a", "b", "c"], 0, { items: true, knockout: true, bots: 5 }, 42);
  expect(nextCut(bay, race)!.keep).toBe(5);
  for (let i = 0; i < 300 * STEP_HZ && race.phase !== "finished"; i++) {
    stepRace(bay, race, (kart) => {
      const bot = botOf(kart.id);
      return bot ? botDrives(bay, race, kart, bot) : dogDrives(bay, kart);
    });
  }
  expect(race.phase).toBe("finished");
  expect(race.karts.filter((k) => k.finishTick >= 0)).toHaveLength(3);
  expect(race.karts.every((k) => k.finishTick < 0 || k.outTick < 0)).toBe(true);
  const last = placings(bay, race).slice(3).map((k) => k.outTick);
  expect(last).toEqual([...last].sort((a, b) => b - a));
});

test("the same seed and buttons run the same race twice", () => {
  const road = new Road(chipVanBend);
  const run = () => {
    const race = lineUp(road, BOTS.map(botId), 0, party, 99);
    for (let i = 0; i < 20 * STEP_HZ; i++) stepRace(road, race, (kart) => botDrives(road, race, kart, botOf(kart.id)!));
    return race;
  };
  expect(run()).toEqual(run());
});
