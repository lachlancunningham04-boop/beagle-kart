// The ones nobody built: mountains, headlands and rocks, drawn ten high like the rest.

import { oval, steps, type Coat, type Spot } from "./parts";
import type { Template, Toy } from "./toy";

const BUSH: Coat = ["#4f9f4a", "leaf"];
const GRASS: Coat = ["#74cf55", "meadow"];
const ROCK: Coat = ["#b3a08f", "rock"];
const GOLD: Coat = ["#e8a65a", "rock"];
const PALE: Coat = ["#f0cf94", "rock"];
const DARK: Coat = ["#8d8795", "rock"];

/** A lump that's the same every time: 0 to 1 for each corner. */
const rough = (i: number, j: number): number => {
  const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

type Ring = [out: number, up: number, coat: Coat];

/** Rings stacked into a lump of rock, each corner knocked about by `wild`. */
const lump = (t: Toy, x: number, y: number, rings: Ring[], { long = 1, wide = 1, wild = 0.16, count = 14, seed = 0, lean = 0 }: { long?: number; wide?: number; wild?: number; count?: number; seed?: number; lean?: number } = {}): void => {
  const rows = rings.map(([out, up], j) =>
    Array.from({ length: count }, (_, i): Spot => {
      const a = -((i + (j % 2) * 0.5) / count) * Math.PI * 2;
      const end = j === rings.length - 1 && out < 0.1;
      const k = out * (1 - wild + wild * rough(i + seed, j + seed));
      const lift = end || !j ? 0 : (rough(i + seed + 9, j + 5) - 1) * wild * 2.2;
      return [x + k * long * Math.cos(a) + lean * up, y + k * wide * Math.sin(a), Math.max(up + lift, j ? 0.1 : up)];
    }),
  );
  for (let j = 1; j < rows.length; j++) t.skin([rows[j - 1]!, rows[j]!], rings[j]![2], true);
};

const peak: Template = (t, look) => {
  if (look === 1) lump(t, 0, 0, [[15.8, t.low, BUSH], [12, 1.6, BUSH], [8, 4, BUSH], [4.4, 6.8, BUSH], [2, 8.7, ROCK], [0, 10, ROCK]], { count: 9, wild: 0.12 });
  else if (look === 2) {
    // Straight up on one side, with a flat bit to look out from.
    lump(t, 0, 0, [[15.6, t.low, BUSH], [13, 1.6, BUSH], [9.4, 3.2, BUSH], [8, 7.2, GOLD], [6.6, 9.4, GOLD], [4, 10, GRASS], [0, 10, GRASS]], { wild: 0.2, wide: 0.8 });
  } else if (look === 3) {
    lump(t, 0, 0, [[15.8, t.low, BUSH], [14, 2, BUSH], [11, 5, BUSH], [7.4, 7.8, GRASS], [3.6, 9.5, GRASS], [0, 10, GRASS]], { wild: 0.1 });
  } else if (look === 4) {
    // More of a finger than a mountain.
    lump(t, 0, 0, [[15.6, t.low, BUSH], [10, 1.2, BUSH], [5.6, 2.6, BUSH], [3.8, 4.4, ROCK], [3.2, 7.4, ROCK], [2, 9.2, DARK], [0, 10, DARK]], { wild: 0.18, count: 11 });
  } else {
    // A whole range, with the big one in the middle.
    lump(t, 0, 0, [[12, t.low, BUSH], [9.5, 2.4, BUSH], [6.4, 5.4, BUSH], [3.2, 8.2, BUSH], [0, 10, ROCK]], { long: 1.15, wide: 0.95 });
    lump(t, -9.4, 1, [[6.5, t.low, BUSH], [4.6, 2.6, BUSH], [2.4, 5, BUSH], [0, 6.4, BUSH]], { seed: 3 });
    lump(t, 9, -2, [[6.6, t.low, BUSH], [4.6, 2.2, BUSH], [2.4, 4.4, BUSH], [0, 5.6, BUSH]], { seed: 6 });
  }
};

const mesa: Template = (t, look) => {
  if (look === 1) {
    lump(t, -4, 0, [[8, t.low, DARK], [7.6, 2.4, ROCK], [6, 6.4, ROCK], [3.2, 9.4, ROCK], [0, 10, GRASS]], { wide: 0.8, wild: 0.2 });
    lump(t, 6.4, 1, [[6.2, t.low, DARK], [5.6, 2, ROCK], [3.6, 5.4, ROCK], [0, 6.6, ROCK]], { seed: 4, wild: 0.24 });
    lump(t, 2, -5.4, [[3.6, t.low, DARK], [3, 1.6, ROCK], [0, 3, ROCK]], { seed: 8, wild: 0.24, count: 9 });
  } else if (look === 2) {
    // A ring of them, one for each corner of the sky.
    lump(t, 0, 0, [[12.8, t.low, GRASS], [12.4, 0.3, GRASS], [0, 0.5, GRASS]], { wide: 0.72, wild: 0.04, count: 20 });
    for (const [i, [x, y]] of oval(20, 14, 12).entries()) lump(t, x, y, [[0.95, 0, ROCK], [0.9, 4 + rough(i, 1) * 2, ROCK], [0.7, 6 + rough(i, 2) * 2.6, ROCK], [0, 7 + (i % 4 ? rough(i, 3) * 2 : 3), DARK]], { seed: i, count: 6, wide: 0.7 });
    for (const x of [-1.6, 0, 1.6]) lump(t, x, 0, [[0.8, 0, ROCK], [0.7, 5, ROCK], [0, x ? 6.4 : 8.4, DARK]], { seed: x + 20, count: 6 });
  } else if (look === 3) {
    // A bush hill with grey towers all over the top.
    lump(t, 0, 0, [[13, t.low, BUSH], [11, 2.4, BUSH], [8.4, 4.6, BUSH], [6, 5.4, BUSH], [0, 5.8, GRASS]], { wide: 0.72 });
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4;
      const r = 0.7 + i * 0.5;
      lump(t, r * Math.cos(a), r * Math.sin(a) * 0.7, [[1.6, 3.4, DARK], [1.4, 6.4, DARK], [1.1, 8.2 - i * 0.12, DARK], [0, 10 - i * 0.2, ROCK]], { seed: i * 3, count: 7, wild: 0.26 });
    }
  } else {
    // Grass on top, straight down into the sea.
    lump(t, 0, 0, [[12.8, t.low, DARK], [12, 0.8, DARK], [10.6, 1.8, GOLD], [9.8, 4.4, PALE], [9.4, 7, GOLD], [8.8, 9, PALE], [7.4, 9.8, GRASS], [0, 10, GRASS]], { wide: 0.73, wild: 0.14, count: 18 });
  }
};

const sisters: Template = (t) => {
  // Three of them on one ledge, each a bit shorter than the last.
  lump(t, 0, 0, [[7.9, t.low, BUSH], [7.3, 1.4, BUSH], [6.4, 3, GOLD], [5.9, 4.6, GOLD], [0, 5, GRASS]], { wide: 0.37, count: 18 });
  for (const [i, x, top] of [[0, -4, 10], [1, 0.2, 9.2], [2, 4, 8.3]] as const) {
    lump(t, x, 0, [[2.2, 3.4, GOLD], [1.9, 5.2, PALE], [2, 5.8, GOLD], [1.5, 7, PALE], [1.45, top - 1.2, GOLD], [0.8, top - 0.2, GOLD], [0, top, BUSH]], { seed: i * 5 + 1, count: 9, wild: 0.2 });
  }
};

const apostle: Template = (t) => {
  // Sea stacks, in layers like a cake, with what's left of the cliff behind them.
  const pillar = (x: number, y: number, r: number, top: number, seed: number) => {
    const rings: Ring[] = [[r * 1.25, t.low, DARK], [r * 1.15, 0.5, DARK]];
    for (const [i, u] of steps(0.14, 0.94, 7).entries()) rings.push([r * (1.02 - u * 0.3 + (i % 2) * 0.09), u * top, i % 2 ? GOLD : PALE]);
    rings.push([0, top, GRASS]);
    lump(t, x, y, rings, { seed, count: 9, wild: 0.15 });
  };
  pillar(-1, 0.4, 2.1, 10, 1);
  pillar(4.4, -1.6, 1.8, 8.4, 5);
  pillar(8.8, 1, 1.5, 6.4, 9);
  pillar(-5.4, -1.2, 1.7, 7.6, 13);
  pillar(-9.2, 1.4, 1.9, 9, 17);
  pillar(2, 2.6, 0.9, 3.4, 21);
};

export const LANDS: Record<string, Template> = { peak, mesa, sisters, apostle };
