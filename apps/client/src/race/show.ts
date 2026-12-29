import { BOTS, STEP_HZ, botDrives, botId, botOf, lineUp, progress, stepRace, type Road } from "@beagle/kart";
import { RULES, type RaceState } from "@beagle/protocol";
import type { RaceSource } from "./source";

const RULED = { ...RULES, items: true, bots: BOTS.length };

/** All five dogs racing each other for the cameras, with nobody playing. Otto is on pole. */
export class ShowRace implements RaceSource {
  readonly myId = botId(BOTS[0]!);
  readonly pace = 1;
  state: RaceState;
  private seed = 1 + Math.floor(Math.random() * 1000);

  constructor(private readonly road: Road) {
    this.state = this.grid();
  }

  step(): RaceState {
    stepRace(this.road, this.state, (kart) => botDrives(this.road, this.state, kart, botOf(kart.id)!));
    return this.state;
  }

  /** What happens between two shots. A race that's nearly over starts again, already under way. */
  skip(seconds: number): void {
    const first = Math.max(...this.state.karts.map((k) => progress(this.road, k)));
    if (first > this.road.raceLength - 400) {
      this.state = this.grid();
      seconds = 12;
    }
    for (let i = 0; i < seconds * STEP_HZ; i++) this.step();
  }

  private grid(): RaceState {
    return lineUp(this.road, BOTS.map(botId), 0, RULED, this.seed++);
  }
}
