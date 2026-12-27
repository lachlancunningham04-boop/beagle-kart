import type { CourseFile, HotScent, RaceState } from "@beagle/protocol";
import { bump } from "./bump";
import { type Controls, coast, FEEL, NO_INPUT, type SimKart, STEP_HZ, spawn, step } from "./kart";
import { Road } from "./road";

export const COUNTDOWN_SECONDS = 3.4;

/** Karts on the grid in the order given, held until green. `tick` is the room's clock now. */
export function lineUp(road: Road, ids: readonly string[], tick = 0): RaceState {
  if (ids.length > road.course.grid.length) throw new Error("more karts than grid places");
  return {
    tick,
    phase: "countdown",
    greenTick: tick + Math.round(COUNTDOWN_SECONDS * STEP_HZ),
    ackTick: tick,
    hotScents: [],
    karts: ids.map((id, slot) => spawn(id, slot, road)),
  };
}

/**
 * Advance a race one tick. `controls` gives each kart's input, or null for one we can only
 * guess at, which is how a phone runs its rivals. With `mine`, only that kart's bumps count.
 */
export function stepRace(
  road: Road,
  race: RaceState,
  controls: (kart: SimKart) => Controls | null,
  mine?: string,
): void {
  race.tick++;
  race.hotScents = race.hotScents.filter((h) => h.untilTick > race.tick);
  if (race.phase === "waiting" || race.tick < race.greenTick) return;
  if (race.phase === "countdown") race.phase = "racing";
  // Trails lit on this tick count from the next, so the order of karts doesn't matter.
  const lit: HotScent[] = [];
  race.karts = race.karts.map((before) => {
    const input = before.finishTick >= 0 ? NO_INPUT : controls(before);
    if (!input) return coast(before, road);
    const result = step(before, input, road, race.tick, race.hotScents);
    for (const line of result.lit) {
      lit.push({ line, by: before.id, untilTick: race.tick + FEEL.hotFor * STEP_HZ });
    }
    return result.kart;
  });
  bump(road, race.karts, mine);
  race.hotScents.push(...lit);
  if (race.karts.every((k) => k.finishTick >= 0)) race.phase = "finished";
}

/** The karts from first to last. */
export function placings(race: RaceState): SimKart[] {
  const done = (k: SimKart) => (k.finishTick >= 0 ? k.finishTick : Infinity);
  return [...race.karts].sort((a, b) =>
    done(a) === done(b) ? b.lap - a.lap || b.s - a.s : done(a) - done(b),
  );
}

/** A whole race, stepped from each kart's controls. Used offline and by the server. */
export class Race {
  readonly road: Road;
  readonly state: RaceState;

  constructor(course: CourseFile, ids: readonly string[]) {
    this.road = new Road(course);
    this.state = lineUp(this.road, ids);
  }

  /** Advance one tick. A kart with no entry in `inputs` gets no input. */
  step(inputs: Readonly<Record<string, Controls>>): RaceState {
    stepRace(this.road, this.state, (kart) => inputs[kart.id] ?? NO_INPUT);
    this.state.ackTick = this.state.tick;
    return this.state;
  }
}
