import { lineUp, stepRace, type Controls, type Road } from "@beagle/kart";
import type { RaceState } from "@beagle/protocol";
import type { RaceSource } from "./source";

/** One kart against the clock, with no server. */
export class SoloRace implements RaceSource {
  readonly myId = "me";
  readonly pace = 1;
  readonly state: RaceState;

  constructor(private readonly road: Road) {
    this.state = lineUp(road, [this.myId]);
  }

  step(controls: Controls): RaceState {
    stepRace(this.road, this.state, () => controls);
    return this.state;
  }
}
