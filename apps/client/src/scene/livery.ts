// Colours. The server hands out slots 0 to 7, and each has its own trim, so there's always one
// thing that tells two karts apart. The rest is up to whoever's driving.

import type { Getup } from "@beagle/protocol";

export interface Livery {
  van: string;
  trim: string;
  scarf: string;
}

export const LIVERIES: readonly Livery[] = [
  { van: "#fffaea", trim: "#17b7ab", scarf: "#f4483f" },
  { van: "#ffd447", trim: "#f4483f", scarf: "#3aa0f2" },
  { van: "#ff9dbb", trim: "#8a5bd6", scarf: "#ffd23c" },
  { van: "#8fd6ff", trim: "#2f63d8", scarf: "#ff8b2b" },
  { van: "#b4f0a4", trim: "#2f9e4f", scarf: "#ff7fa8" },
  { van: "#ffb070", trim: "#c94f1d", scarf: "#19b8ac" },
  { van: "#d3bdff", trim: "#ff5fa2", scarf: "#62cf45" },
  { van: "#ffffff", trim: "#3a3d6b", scarf: "#ffbf2e" },
];

export const liveryOf = (slot: number): Livery => LIVERIES[slot % LIVERIES.length]!;

/** What you can have your clothes and your car in. As many as DYES says. */
export const COLOURS = ["#f4483f", "#ff8b2b", "#ffd23c", "#62cf45", "#1f8a4c", "#19b8ac", "#8fd6ff", "#2f63d8", "#8a5bd6", "#ff7fa8", "#fffaea", "#2e2c36"] as const;

/** The paints for doing your own, in the order of INKS. */
export const TIN = ["#fffaf0", "#b9bcc4", "#5d5f69", "#26242c", "#f4483f", "#a8281f", "#ff8b2b", "#ffd23c", "#62cf45", "#1f8a4c", "#19b8ac", "#8fd6ff", "#2f63d8", "#8a5bd6", "#ff7fa8", "#8a5a34"] as const;

/** The colours one kart ends up in. */
export function coloursOf({ dye, paint, mark }: Getup, slot: number) {
  const { van, trim } = liveryOf(slot);
  return { cloth: COLOURS[dye]!, paint: paint < 0 ? van : COLOURS[paint]!, mark: COLOURS[mark]!, trim };
}
