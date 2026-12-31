import { RULES, type CourseFile, type HotScent, type RaceState, type Rules } from "@beagle/protocol";
import { hopOver } from "./air";
import { bump } from "./bump";
import { extras, onPad } from "./extras";
import { caught } from "./fork";
import { hit, scramble, tail } from "./items";
import { type Controls, coast, FEEL, NO_INPUT, rev, type SimKart, STEP_HZ, spawn, step } from "./kart";
import { Road } from "./road";

export const COUNTDOWN_SECONDS = 3.4;

/** Karts on the grid in the order given, held until green. `tick` is the room's clock now. */
export function lineUp(road: Road, ids: readonly string[], tick = 0, rules: Rules = RULES, seed = 1): RaceState {
  if (ids.length > road.course.grid.length) throw new Error("more karts than grid places");
  return {
    tick,
    phase: "countdown",
    greenTick: tick + Math.round(COUNTDOWN_SECONDS * STEP_HZ),
    ackTick: tick,
    hotScents: [],
    karts: ids.map((id, slot) => spawn(id, slot, road)),
    rules,
    seed,
    bags: rules.items ? extras(road).bags.map(() => 0) : [],
    loose: [],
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
  if (race.phase === "waiting") return;
  if (race.phase === "countdown") {
    const green = race.tick >= race.greenTick;
    race.karts = race.karts.map((kart) => {
      const input = controls(kart);
      return input ? rev(kart, input, green) : kart;
    });
    if (!green) return;
    race.phase = "racing";
  }
  // Trails lit on this tick count from the next, so the order of karts doesn't matter.
  const lit: HotScent[] = [];
  const were = race.karts;
  const pressed = new Map<string, Controls>();
  race.karts = were.map((before) => {
    if (before.outTick >= 0) return { ...before, speed: 0, boostLeft: 0, turbo: 0, air: 0 };
    const input = before.finishTick >= 0 ? NO_INPUT : controls(before);
    if (!input) return coast(before, road);
    pressed.set(before.id, input);
    const result = step(before, input, road, race.tick, race.hotScents);
    for (const line of result.lit) {
      lit.push({ line, by: before.id, untilTick: race.tick + FEEL.hotFor * STEP_HZ });
    }
    const { kart } = result;
    if (kart.finishTick < 0) {
      tail(kart, road, were);
      hopOver(kart, road, were);
      if (kart.air <= 0 && onPad(road, kart)) kart.boostLeft = Math.max(kart.boostLeft, FEEL.dashBoost);
      if (caught(road, kart, race.tick)) hit(kart);
    }
    return kart;
  });
  bump(road, race.karts, mine);
  race.hotScents.push(...lit);
  if (race.rules.items) scramble(road, race, pressed);
  if (race.rules.knockout && mine === undefined) knockOut(road, race); // a phone waits to be told
  if (race.karts.every((k) => k.finishTick >= 0 || k.outTick >= 0)) race.phase = "finished";
}

/** How many are left after each of the two cuts, a third and two thirds of the way. */
export function survivors(started: number): [number, number] {
  const left = (share: number) => Math.min(started, Math.max(2, Math.ceil(started * share)));
  return [left(0.625), left(0.375)];
}

/** The cut coming up: how far into the race it is and how many get past it. Null after the last one. */
export function nextCut(road: Road, race: RaceState): { at: number; keep: number } | null {
  const keeps = survivors(race.karts.length);
  const left = race.karts.filter((k) => k.outTick < 0).length;
  const i = keeps.findIndex((keep) => left > keep);
  return i < 0 ? null : { at: (road.raceLength * (i + 1)) / 3, keep: keeps[i]! };
}

/** Once enough are past the cut, everybody else is out. */
function knockOut(road: Road, race: RaceState): void {
  const cut = nextCut(road, race);
  if (!cut) return;
  const order = placings(road, race).filter((k) => k.outTick < 0);
  if (progress(road, order[cut.keep - 1]!) < cut.at) return;
  for (const kart of order.slice(cut.keep)) if (kart.finishTick < 0) kart.outTick = race.tick;
}

/** Metres raced since the start line, over every lap so far. Below 0 on the grid. */
export function progress(road: Road, kart: SimKart): number {
  const { closed, gates } = road.course;
  if (!closed) return kart.s - gates[0]!;
  const lap = road.wrap(kart.s - gates[0]!);
  // A kart just over the line whose lap has not ticked over yet, or one that rolled back.
  const over = kart.nextGate === 0 && lap < road.length / 2 ? 1 : 0;
  const back = kart.nextGate === 1 && lap > road.length / 2 ? 1 : 0;
  return (kart.lap - 1 + over - back) * road.length + lap;
}

/** The karts from first to last. Out later beats out sooner. */
export function placings(road: Road, race: RaceState): SimKart[] {
  const rank = (k: SimKart) => (k.finishTick >= 0 ? k.finishTick : k.outTick < 0 ? 1e12 : 1e13 - k.outTick);
  return [...race.karts].sort((a, b) => rank(a) - rank(b) || progress(road, b) - progress(road, a));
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
