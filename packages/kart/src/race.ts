import type { CourseFile, HotScent, RaceState } from "@beagle/protocol";
import { type Controls, FEEL, NO_INPUT, type SimKart, STEP_HZ, spawn, step } from "./kart";
import { Road } from "./road";

export const COUNTDOWN_SECONDS = 3.4;

export interface SimRaceState extends RaceState {
  karts: SimKart[];
}

/** A whole race, stepped from each kart's controls. Used offline and by the server. */
export class Race {
  readonly road: Road;
  readonly state: SimRaceState;

  constructor(course: CourseFile, ids: readonly string[]) {
    if (ids.length > course.grid.length) throw new Error("more karts than grid places");
    this.road = new Road(course);
    this.state = {
      tick: 0,
      phase: "countdown",
      greenTick: Math.round(COUNTDOWN_SECONDS * STEP_HZ),
      ackTick: 0,
      hotScents: [],
      karts: ids.map((id, slot) => spawn(id, slot, this.road)),
    };
  }

  /** Advance one tick. A kart with no entry in `inputs` gets no input. */
  step(inputs: Readonly<Record<string, Controls>>): SimRaceState {
    const race = this.state;
    race.tick++;
    race.ackTick = race.tick;
    race.hotScents = race.hotScents.filter((h) => h.untilTick > race.tick);
    if (race.tick < race.greenTick) return race;
    if (race.phase === "countdown") race.phase = "racing";
    // Trails lit on this tick count from the next, so the order of karts doesn't matter.
    const lit: HotScent[] = [];
    race.karts = race.karts.map((before) => {
      const result = step(before, inputs[before.id] ?? NO_INPUT, this.road, race.tick, race.hotScents);
      for (const line of result.lit) {
        lit.push({ line, by: before.id, untilTick: race.tick + FEEL.hotFor * STEP_HZ });
      }
      return result.kart;
    });
    race.hotScents.push(...lit);
    if (race.karts.every((k) => k.finishTick >= 0)) race.phase = "finished";
    return race;
  }
}
