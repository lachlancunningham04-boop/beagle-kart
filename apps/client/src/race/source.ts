import type { Controls } from "@beagle/kart";
import type { RaceState } from "@beagle/protocol";

/**
 * Where the race comes from: this phone alone, or a live room. The scene, HUD and sound only
 * ever see this.
 */
export interface RaceSource {
  readonly state: RaceState;
  readonly myId: string;
  /** How fast to run this phone's clock, near 1. A live race nudges it to stay just ahead of the server. */
  readonly pace: number;
  /** Advance one tick with this phone's controls. */
  step(controls: Controls): RaceState;
}
