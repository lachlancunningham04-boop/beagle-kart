/** What sets one dog and van apart from the next. The server hands out slots 0 to 7. */
export interface Livery {
  van: string;
  trim: string;
  scarf: string;
  coat: { tan: string; dark: string; ear: string };
}

const TRICOLOUR = { tan: "#ec9440", dark: "#5a4142", ear: "#c26a2c" };
const LEMON = { tan: "#f7cf7e", dark: "#eab75c", ear: "#e3a548" };
const CHOCOLATE = { tan: "#b0693c", dark: "#6b3d28", ear: "#7d4526" };
const BLUE = { tan: "#e2a262", dark: "#6d7f9c", ear: "#7d8fae" };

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
