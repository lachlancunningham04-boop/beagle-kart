import type { InputPacket, KartState } from "@beagle/protocol";

export const STEP_HZ = 60;

/** Advance one kart by one fixed step. Stage 1 task (Track A): make it drive. */
export function step(kart: KartState, _input: InputPacket): KartState {
  return kart;
}
