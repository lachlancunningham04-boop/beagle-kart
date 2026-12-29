/** What sets one dog and van apart from the next. The server hands out slots 0 to 7. */
export interface Livery {
  van: string;
  trim: string;
  scarf: string;
  coat: { tan: string; dark: string; ear: string };
}

const TRICOLOUR = { tan: "#d08a4a", dark: "#3a2f2f", ear: "#5e3f2c" };
const LEMON = { tan: "#e9c382", dark: "#cf9f55", ear: "#b9853f" };
const CHOCOLATE = { tan: "#b5764a", dark: "#5a3626", ear: "#6b4029" };
const BLUE = { tan: "#d3a06c", dark: "#56637a", ear: "#6a7288" };

export const LIVERIES: readonly Livery[] = [
  { van: "#fffaea", trim: "#17b7ab", scarf: "#f4483f", coat: TRICOLOUR },
  { van: "#ffd447", trim: "#f4483f", scarf: "#3aa0f2", coat: LEMON },
  { van: "#ff9dbb", trim: "#8a5bd6", scarf: "#ffd23c", coat: CHOCOLATE },
  { van: "#8fd6ff", trim: "#2f63d8", scarf: "#ff8b2b", coat: BLUE },
  { van: "#b4f0a4", trim: "#2f9e4f", scarf: "#ff7fa8", coat: LEMON },
  { van: "#ffb070", trim: "#c94f1d", scarf: "#19b8ac", coat: TRICOLOUR },
  { van: "#d3bdff", trim: "#ff5fa2", scarf: "#62cf45", coat: BLUE },
  { van: "#ffffff", trim: "#3a3d6b", scarf: "#ffbf2e", coat: CHOCOLATE },
];

export const liveryOf = (slot: number): Livery => LIVERIES[slot % LIVERIES.length]!;
