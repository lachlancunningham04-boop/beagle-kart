import type { InputPacket, RaceState } from "@beagle/protocol";

export const TICK_HZ = 60;

/**
 * Where the race comes from. The scene, HUD and sound only ever see this, so the stand-in
 * can be swapped for the kart module (checkpoint 1.1) and then a live room (1.2) without
 * touching them.
 */
export interface RaceSource {
  readonly state: RaceState;
  readonly myId: string;
  /** Advance one tick with this phone's controls. */
  step(controls: Omit<InputPacket, "tick">): RaceState;
}
