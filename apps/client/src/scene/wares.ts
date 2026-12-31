// What a shop puts outside: one enormous thing over the awning that says what it sells, some of
// the stock on the footpath, and a board with today's specials on it. The window is in displays.ts.

import * as THREE from "three";
import type { TownFile, Trade } from "@beagle/town";
import { TOYS } from "./bay";
import type { Stall } from "./buildings";
import { Batch, PAINT } from "./kit";
import { Ball, Cone, Drum, Hoop, Lump, Pill } from "./lowpoly";
import { ground as height } from "./relief";
import type { Sign } from "./signs";
import { Stamps, type Shape } from "./stamps";

const HALF = Math.PI / 2;
const STEEL = "#c3ccd6";
const DARK = "#3a3d4d";
const CRUST = "#e39a45";
const pick = <T>(list: readonly T[], tint: number): T => list[Math.floor(Math.abs(tint) * list.length) % list.length]!;

/** Up over the awning, standing on y = 0 and facing +z. About as big as a person, or a bit more. */
const BIG: Partial<Record<Trade, Shape>> = {
  bread(b) {
    // A pie, tipped forward so you can see the sauce.
    b.within({ at: [0, 0.72, 0], turn: [0.62, 0, 0] }, () => {
      b.add(new Drum(0.98, 0.72, 0.5, 9), "#d98f3e");
      b.add(new Drum(1.06, 1.06, 0.13, 9), "#f2b45e", { at: [0, 0.3, 0] });
      b.add(new Ball(0.94, 9, 6), CRUST, { at: [0, 0.32, 0], scale: [1, 0.32, 1] });
      b.add(new Lump(0.44, 1), "#e2352b", { at: [0, 0.6, 0.05], scale: [1.1, 0.3, 0.9] });
      b.add(new Drum(0.13, 0.13, 0.4, 6), "#e2352b", { at: [0.2, 0.55, 0.42], turn: [0.9, 0, 0.2] });
    });
  },
  meat(b) {
    b.within({ at: [0, 0.78, 0], turn: [0, 0, 0.32] }, () => {
      b.add(new Drum(0.2, 0.2, 1.5, 7), "#fff8ee", { turn: [0, 0, HALF] });
      for (const x of [-0.8, 0.8]) for (const y of [-0.21, 0.21]) b.add(new Ball(0.31, 7, 6), "#ffffff", { at: [x, y, 0] });
    });
  },
  coffee(b, tint) {
    b.add(new Drum(0.62, 0.46, 1.3, 9), "#ffffff", { at: [0, 0.65, 0] });
    b.add(new Drum(0.6, 0.53, 0.55, 9), pick(TOYS, tint), { at: [0, 0.68, 0], scale: [1.03, 1, 1.03] });
    b.add(new Drum(0.68, 0.68, 0.16, 9), "#5a3a28", { at: [0, 1.36, 0] });
    b.add(new Drum(0.54, 0.6, 0.14, 9), "#5a3a28", { at: [0, 1.5, 0] });
    b.add(new Ball(0.17, 6, 5), "#fff8ee", { at: [0, 0.6, 0.55], scale: [1.2, 1, 0.5] }); // a paw on the cup
    for (const x of [-0.19, 0, 0.19]) b.add(new Ball(0.08, 5, 4), "#fff8ee", { at: [x, 0.83 - Math.abs(x) * 0.3, 0.57], scale: [1, 1, 0.5] });
  },
  dinner(b, tint) {
    b.add(new Drum(0.7, 1, 0.56, 9), pick([PAINT.red, PAINT.teal, PAINT.blue], tint), { at: [0, 0.28, 0] });
    b.add(new Drum(0.62, 0.62, 0.06, 9), DARK, { at: [0, 0.56, 0] });
    for (const [x, y, z] of [[-0.28, 0.68, 0.12], [0.24, 0.68, 0.2], [0, 0.72, -0.2], [0.05, 0.86, 0.05]] as const) b.add(new Lump(0.27, 0), "#a8662f", { at: [x, y, z] });
    b.box(0.72, 0.2, 0.04, "#fff8ee", { at: [0, 0.27, 0.86], turn: [-0.49, 0, 0] });
  },
  chips(b) {
    b.within({ at: [0, 0, 0], turn: [0.12, 0, 0] }, () => {
      b.add(new Drum(0.86, 0.62, 1.05, 4), PAINT.red, { at: [0, 0.52, 0], turn: [0, Math.PI / 4, 0], scale: [1, 1, 0.8] });
      b.add(new Drum(0.8, 0.74, 0.28, 4), "#ffffff", { at: [0, 0.6, 0], turn: [0, Math.PI / 4, 0], scale: [1.02, 1, 0.84] });
      for (let i = 0; i < 12; i++) {
        const [across, back] = [(i % 6) - 2.5, i < 6 ? 0.2 : -0.18];
        b.box(0.17, 1.05, 0.17, i % 3 ? "#ffcf4a" : "#ffbf2e", { at: [across * 0.19, 1.2 + ((i * 7) % 5) * 0.09, back], turn: [((i * 5) % 7) * 0.05 - 0.15, 0, -across * 0.07] });
      }
    });
  },
  sweets(b, tint) {
    b.add(new Cone(0.5, 1.35, 7), "#e8a552", { at: [0, 0.68, 0], turn: [Math.PI, 0, 0] });
    b.add(new Ball(0.6, 8, 6), pick(["#ffa6b8", "#a4efd2", "#b795ff"], tint), { at: [0, 1.5, 0] });
    b.add(new Ball(0.48, 8, 6), "#fff3cf", { at: [0.06, 2.05, 0] });
    b.add(new Ball(0.16, 6, 5), PAINT.red, { at: [0.08, 2.55, 0] });
    b.box(0.17, 0.9, 0.17, "#8a5a3c", { at: [-0.42, 2.15, 0], turn: [0, 0, 0.45] });
  },
  bottles(b, tint) {
    const glass = pick(["#8a4a2c", "#3f9a5c"], tint);
    b.add(new Drum(0.4, 0.4, 1.2, 8), glass, { at: [0, 0.6, 0] });
    b.add(new Drum(0.15, 0.4, 0.45, 8), glass, { at: [0, 1.42, 0] });
    b.add(new Drum(0.14, 0.14, 0.42, 7), glass, { at: [0, 1.82, 0] });
    b.add(new Drum(0.19, 0.19, 0.13, 7), PAINT.mustard, { at: [0, 2.06, 0] });
    b.add(new Drum(0.42, 0.42, 0.6, 8), "#fff3cf", { at: [0, 0.62, 0] });
    b.add(new Ball(0.17, 6, 5), PAINT.red, { at: [0, 0.62, 0.38], scale: [1, 1, 0.4] });
  },
  corner(b, tint) {
    // An icy pole with a bite out of it.
    b.box(0.2, 0.7, 0.12, "#e8c48a", { at: [0, 0.3, 0] });
    b.soft(0.92, 1.25, 0.4, pick([PAINT.red, "#ff8b2b", "#6fc24a"], tint), { at: [0, 1.2, 0] }, 0.3);
    b.soft(0.94, 0.42, 0.42, "#fff3cf", { at: [0, 1.2, 0] }, 0.1);
    for (const x of [-0.2, 0.2]) b.box(0.11, 0.85, 0.44, "#ffffff", { at: [x, 1.2, 0] });
  },
  fish(b) {
    b.within({ at: [0, 0.75, 0], turn: [0, 0, 0.16] }, () => {
      b.add(new Ball(0.6, 8, 6), "#7fb4d8", { scale: [1.5, 0.82, 0.6] });
      b.add(new Cone(0.55, 0.7, 4), "#4f8fc0", { at: [1.05, 0, 0], turn: [0, 0, HALF], scale: [1, 1, 0.3] });
      b.add(new Cone(0.3, 0.5, 4), "#4f8fc0", { at: [0.05, 0.62, 0], turn: [0, 0, -0.4], scale: [1.3, 1, 0.3] });
      for (const z of [-0.27, 0.27]) b.add(new Ball(0.15, 6, 5), "#ffffff", { at: [-0.56, 0.14, z], scale: [1, 1, 0.6] }), b.add(new Ball(0.08, 5, 4), DARK, { at: [-0.6, 0.14, z * 1.28], scale: [1, 1, 0.6] });
      b.add(new Hoop(0.16, 0.06, 4, 7), "#f2917a", { at: [-0.9, -0.06, 0], turn: [0, HALF, 0] });
    });
  },
  chemist(b) {
    for (const [w, h] of [[1.5, 0.52], [0.52, 1.5]] as const) b.box(w, h, 0.36, "#1f9a5b", { at: [0, 0.8, 0] });
    for (const [w, h] of [[1.2, 0.22], [0.22, 1.2]] as const) b.box(w, h, 0.4, "#c9ffe0", { at: [0, 0.8, 0] });
  },
  hair(b) {
    b.add(new Drum(0.34, 0.34, 1.35, 8), "#ffffff", { at: [0, 0.95, 0] });
    for (let i = 0; i < 4; i++) b.add(new Hoop(0.35, 0.07, 4, 8), i % 2 ? PAINT.blue : PAINT.red, { at: [0, 0.42 + i * 0.35, 0], turn: [HALF - 0.36, 0, 0] });
    for (const y of [0.16, 1.7]) b.add(new Drum(0.42, 0.42, 0.18, 8), STEEL, { at: [0, y, 0] });
    b.add(new Ball(0.32, 8, 6), PAINT.mustard, { at: [0, 1.98, 0] });
  },
  secondhand(b, tint) {
    const paint = pick([PAINT.mint, "#ffb3c4", "#9fc9f5"], tint);
    b.add(new Ball(0.68, 8, 6), paint, { at: [0, 0.66, 0], scale: [1.1, 0.9, 1] });
    b.add(new Ball(0.36, 8, 5), "#ffffff", { at: [0, 1.2, 0], scale: [1, 0.45, 1] });
    b.add(new Ball(0.13, 6, 5), PAINT.red, { at: [0, 1.42, 0] });
    b.add(new Hoop(0.36, 0.1, 4, 8), paint, { at: [-0.85, 0.7, 0] });
    b.add(new Drum(0.1, 0.19, 0.85, 6), paint, { at: [0.95, 0.85, 0], turn: [0, 0, -0.75] });
    for (const x of [-0.25, 0.15, 0.42]) b.add(new Ball(0.13, 5, 4), "#f56ba0", { at: [x, 0.62 + x * 0.3, 0.62 - Math.abs(x) * 0.25], scale: [1, 1, 0.4] });
  },
  books(b, tint) {
    b.within({ at: [0, 0.72, 0], turn: [-0.35, 0, 0] }, () => {
      for (const side of [-1, 1]) {
        b.box(0.98, 1.25, 0.08, pick([PAINT.red, "#1f9a5b", PAINT.navy], tint), { at: [side * 0.47, 0, 0], turn: [0, -side * 0.3, 0] });
        b.box(0.88, 1.12, 0.14, "#fff8e4", { at: [side * 0.44, 0.01, 0.1], turn: [0, -side * 0.3, 0] });
        for (const y of [-0.3, -0.05, 0.2, 0.4]) b.box(0.6, 0.06, 0.02, "#8f93a8", { at: [side * 0.45, y, 0.19], turn: [0, -side * 0.3, 0] });
      }
    });
  },
  records(b, tint) {
    b.within({ at: [0, 0.95, 0], turn: [HALF, 0, 0] }, () => {
      b.add(new Drum(0.95, 0.95, 0.1, 12), "#23262f");
      b.add(new Drum(0.7, 0.7, 0.12, 12), "#4a4e63");
      b.add(new Drum(0.64, 0.64, 0.13, 12), "#23262f");
      b.add(new Drum(0.34, 0.34, 0.16, 8), pick(TOYS, tint));
      b.add(new Drum(0.07, 0.07, 0.2, 5), "#ffffff");
    });
  },
  toys(b, tint) {
    for (const [x, y, turn, k] of [[-0.43, 0.4, 0.1, 0], [0.45, 0.4, -0.14, 1], [0.02, 1.2, 0.3, 2]] as const) {
      const paint = TOYS[(k + Math.floor(tint * 6)) % TOYS.length]!;
      b.soft(0.8, 0.8, 0.8, paint, { at: [x, y, 0], turn: [0, turn, 0] }, 0.1);
      b.within({ at: [x, y, 0], turn: [0, turn, 0] }, () => {
        b.box(0.52, 0.52, 0.02, "#fff8ee", { at: [0, 0, 0.41] });
        if (k === 1) b.add(new Ball(0.18, 6, 4), paint, { at: [0, 0, 0.42], scale: [1, 1, 0.2] });
        else b.box(k ? 0.12 : 0.34, k ? 0.36 : 0.12, 0.03, paint, { at: [0, 0, 0.425] });
      });
    }
  },
  clothes(b, tint) {
    // A collar, with a name on it.
    b.add(new Hoop(0.68, 0.13, 4, 10), pick([PAINT.red, PAINT.blue, "#f56ba0"], tint), { at: [0, 1.2, 0], turn: [0.25, 0, 0], scale: [1, 0.85, 1.6] });
    b.add(new Drum(0.36, 0.36, 0.1, 8), PAINT.mustard, { at: [0, 0.38, 0.2], turn: [HALF, 0, 0] });
    b.add(new Hoop(0.12, 0.04, 4, 6), STEEL, { at: [0, 0.7, 0.18] });
    b.add(new Ball(0.13, 5, 4), "#b5802a", { at: [0, 0.32, 0.26], scale: [1.2, 1, 0.3] });
  },
  hardware(b, tint) {
    b.within({ at: [0, 0.95, 0], turn: [0, 0, 0.5] }, () => {
      b.add(new Drum(0.12, 0.15, 1.7, 7), pick([PAINT.timber, PAINT.red, PAINT.mustard], tint), { at: [0, -0.1, 0] });
      b.box(0.55, 0.42, 0.42, "#7c8798", { at: [-0.28, 0.8, 0] });
      b.add(new Drum(0.27, 0.27, 0.2, 7), "#98a3b4", { at: [-0.62, 0.8, 0], turn: [0, 0, HALF] });
      b.add(new Cone(0.24, 0.75, 4), "#7c8798", { at: [0.36, 0.82, 0], turn: [0, 0, -HALF - 0.18], scale: [1, 1, 0.8] });
    });
  },
  sports(b, tint) {
    b.within({ at: [0, 0.62, 0], turn: [0, 0, 1.2] }, () => {
      const paint = pick([PAINT.lemon, PAINT.pink, "#ffffff"], tint);
      b.add(new Ball(0.42, 7, 6), paint, { scale: [1, 3.1, 0.24] });
      b.box(0.1, 2.3, 0.2, PAINT.red, {});
      b.box(0.8, 0.16, 0.2, PAINT.teal, { at: [0, -0.35, 0] });
      for (const x of [-0.17, 0.17]) b.add(new Cone(0.11, 0.3, 4), DARK, { at: [x, -0.95, -0.18], turn: [-HALF, 0, 0] });
    });
  },
  home(b, tint) {
    const paint = pick(["#ff7a5c", PAINT.teal, "#8b6cf0"], tint);
    b.soft(1.9, 0.5, 0.75, paint, { at: [0, 0.42, 0] }, 0.14);
    b.soft(1.9, 0.75, 0.26, paint, { at: [0, 0.85, -0.3] }, 0.12);
    for (const x of [-0.95, 0.95]) b.soft(0.28, 0.75, 0.8, paint, { at: [x, 0.5, 0] }, 0.12);
    for (const x of [-0.42, 0.42]) b.soft(0.78, 0.2, 0.62, "#fff3cf", { at: [x, 0.72, 0.06] }, 0.08);
  },
  cars(b) {
    b.within({ at: [0, 0.9, 0] }, () => {
      b.add(new Hoop(0.66, 0.27, 4, 10), "#2f3240");
      b.add(new Drum(0.46, 0.46, 0.26, 8), STEEL, { turn: [HALF, 0, 0] });
      b.add(new Drum(0.15, 0.15, 0.32, 6), PAINT.red, { turn: [HALF, 0, 0] });
      for (let i = 0; i < 5; i++) b.add(new Ball(0.07, 4, 4), DARK, { at: [Math.cos(i * 1.257) * 0.3, Math.sin(i * 1.257) * 0.3, 0.14] });
    });
  },
  pets(b) {
    b.add(new Ball(0.55, 8, 6), "#8a5a3c", { at: [0, 0.52, 0], scale: [1.15, 0.9, 0.5] });
    for (const [x, y] of [[-0.68, 0.98], [-0.25, 1.32], [0.25, 1.32], [0.68, 0.98]] as const) b.add(new Ball(0.24, 7, 5), "#8a5a3c", { at: [x, y, 0], scale: [0.85, 1.1, 0.8] });
    b.add(new Ball(0.36, 7, 5), "#ffa6b8", { at: [0, 0.5, 0.17], scale: [1.1, 0.85, 0.5] });
  },
  post(b) {
    b.within({ at: [0, 0.7, 0], turn: [0, 0, 0.12] }, () => {
      b.box(1.7, 1.1, 0.16, "#ffffff");
      for (const side of [-1, 1]) b.box(1, 0.07, 0.03, "#8f93a8", { at: [side * 0.42, 0.2, 0.09], turn: [0, 0, side * 0.62] });
      b.add(new Ball(0.18, 6, 5), PAINT.red, { at: [0, -0.02, 0.1], scale: [1, 1, 0.4] });
      for (let i = 0; i < 6; i++) b.box(0.16, 0.08, 0.02, i % 2 ? PAINT.blue : PAINT.red, { at: [-0.68 + i * 0.27, -0.49, 0.085] });
    });
  },
  flowers(b, tint) {
    const paint = pick(["#f56ba0", PAINT.mustard, "#ffffff", PAINT.red], tint);
    b.add(new Drum(0.07, 0.09, 1, 5), "#2f8a4a", { at: [0, 0.4, 0] });
    for (const side of [-1, 1]) b.add(new Ball(0.3, 6, 4), "#3fae55", { at: [side * 0.32, 0.4, 0], scale: [1.2, 0.4, 0.6], turn: [0, 0, side * 0.5] });
    for (let i = 0; i < 7; i++) b.add(new Ball(0.3, 6, 4), paint, { at: [Math.cos(i * 0.898) * 0.5, 1.3 + Math.sin(i * 0.898) * 0.5, 0], scale: [1, 1, 0.45] });
    b.add(new Ball(0.32, 7, 5), paint === PAINT.mustard ? "#8a5a3c" : PAINT.mustard, { at: [0, 1.3, 0.08], scale: [1, 1, 0.6] });
  },
};

// --- On the footpath --------------------------------------------------------------------------
// The back of each is about the middle of it, and they face +z like the shop does.

const table: Shape = (b, tint) => {
  const paint = pick(TOYS, tint);
  b.add(new Drum(0.4, 0.4, 0.06, 7), "#ffffff", { at: [0, 0.74, 0] });
  b.add(new Drum(0.05, 0.05, 0.74, 5), DARK, { at: [0, 0.37, 0] });
  b.add(new Drum(0.24, 0.27, 0.05, 6), DARK, { at: [0, 0.03, 0] });
  for (const side of [-1, 1]) {
    b.box(0.4, 0.06, 0.4, paint, { at: [side * 0.78, 0.45, 0] });
    b.box(0.05, 0.5, 0.4, paint, { at: [side * 0.97, 0.7, 0], turn: [0, 0, -side * 0.12] });
    for (const z of [-0.16, 0.16]) b.box(0.05, 0.45, 0.05, STEEL, { at: [side * 0.64, 0.22, z] }), b.box(0.05, 0.45, 0.05, STEEL, { at: [side * 0.94, 0.22, z] });
  }
  b.add(new Drum(0.07, 0.05, 0.11, 6), "#ffffff", { at: [0.18, 0.82, 0.05] });
};
const umbrella: Shape = (b, tint) => {
  b.add(new Drum(0.035, 0.035, 2.2, 5), "#ffffff", { at: [0, 1.1, 0] });
  for (let i = 0; i < 6; i++) b.add(new Cone(1.45, 0.55, 3, 1, true, (i * Math.PI) / 3, Math.PI / 3), i % 2 ? "#ffffff" : pick(TOYS, tint), { at: [0, 2.2, 0] });
};
/** A sloped stand with boxes of fruit on it. */
const crates: Shape = (b, tint) => {
  const kinds = [["#ff8b2b", 0.11], ["#6fc24a", 0.11], ["#e2352b", 0.1], ["#ffd84a", 0.12], ["#7a4a9a", 0.1]] as const;
  for (const [row, y, z] of [[0, 0.42, 0.28], [1, 0.72, -0.2]] as const) {
    for (const x of [-0.62, 0, 0.62]) {
      const [paint, r] = kinds[(row * 3 + Math.round(x * 2) + 2 + Math.floor(tint * 5)) % 5]!;
      b.within({ at: [x, y, z], turn: [0.35, 0, 0] }, () => {
        b.box(0.58, 0.18, 0.46, "#d9a566");
        for (let i = 0; i < 6; i++) b.add(new Lump(r, 0), paint, { at: [(i % 3) * 0.17 - 0.17, 0.11, i < 3 ? 0.1 : -0.1] });
      });
    }
  }
  b.box(1.8, 0.34, 0.5, "#a86f45", { at: [0, 0.17, 0.25] });
  b.box(1.8, 0.62, 0.45, "#a86f45", { at: [0, 0.31, -0.22] });
};
const icechest: Shape = (b) => {
  b.soft(1.3, 1.05, 0.75, "#ffffff", { at: [0, 0.6, 0] }, 0.08);
  b.box(1.2, 0.42, 0.02, PAINT.blue, { at: [0, 0.6, 0.385] });
  for (let i = 0; i < 3; i++) b.box(0.22, 0.24, 0.02, "#ffffff", { at: [-0.35 + i * 0.35, 0.6, 0.4], turn: [0, 0, i * 0.4 - 0.4] });
  b.box(1.32, 0.09, 0.78, STEEL, { at: [0, 1.14, 0] });
  b.box(1.1, 0.12, 0.6, DARK, { at: [0, 0.05, 0] });
};
const rack: Shape = (b, tint) => {
  for (const x of [-0.8, 0.8]) b.box(0.05, 1.45, 0.05, STEEL, { at: [x, 0.74, 0] }), b.box(0.05, 0.05, 0.6, STEEL, { at: [x, 0.05, 0] });
  b.box(1.65, 0.05, 0.05, STEEL, { at: [0, 1.45, 0] });
  for (let i = 0; i < 8; i++) {
    const paint = [...TOYS, "#8b6cf0", "#fff3cf"][(i * 3 + Math.floor(tint * 8)) % 8]!;
    b.box(0.11, 0.62 + ((i * 5) % 4) * 0.09, 0.46, paint, { at: [-0.62 + i * 0.178, 1.08 - ((i * 5) % 4) * 0.045, 0], turn: [0, ((i * 3) % 5) * 0.06 - 0.12, 0] });
  }
};
const trestle = (stock: (b: Batch, tint: number) => void): Shape => (b, tint) => {
  b.box(1.7, 0.06, 0.7, "#d9b98a", { at: [0, 0.76, 0] });
  for (const x of [-0.65, 0.65]) for (const s of [-1, 1]) b.box(0.06, 0.8, 0.06, "#a86f45", { at: [x, 0.38, s * 0.2], turn: [-s * 0.3, 0, 0] });
  b.within({ at: [0, 0.79, 0] }, () => stock(b, tint));
};
const books = trestle((b, tint) => {
  const paints = [PAINT.red, PAINT.navy, "#1f9a5b", PAINT.mustard, "#8b6cf0", "#fff3cf"];
  for (let i = 0; i < 9; i++) b.box(0.11, 0.3 + ((i * 5) % 3) * 0.05, 0.24, paints[(i + Math.floor(tint * 6)) % 6]!, { at: [-0.72 + i * 0.125, 0.17, -0.15] });
  for (let i = 0; i < 4; i++) b.box(0.34, 0.07, 0.25, paints[(i * 2 + 1) % 6]!, { at: [0.6, 0.04 + i * 0.07, 0], turn: [0, i * 0.3 - 0.4, 0] });
});
const oddments = trestle((b, tint) => {
  b.add(new Drum(0.05, 0.14, 0.36, 6), "#6fae9a", { at: [-0.6, 0.18, 0] });
  b.add(new Drum(0.13, 0.25, 0.25, 7), pick(TOYS, tint), { at: [-0.6, 0.45, 0] });
  b.box(0.4, 0.32, 0.26, "#b98154", { at: [-0.05, 0.16, 0] });
  b.box(0.24, 0.2, 0.02, "#bfe6ff", { at: [-0.09, 0.17, 0.135] });
  b.add(new Ball(0.16, 7, 5), "#f2f6ff", { at: [0.42, 0.13, 0.08] });
  b.add(new Drum(0.09, 0.07, 0.3, 6), PAINT.mustard, { at: [0.68, 0.15, -0.1] });
});
const catch_ = trestle((b) => {
  b.box(1.6, 0.16, 0.62, "#eefaff", { at: [0, 0.08, 0] });
  for (let i = 0; i < 4; i++) {
    b.add(new Ball(0.12, 6, 5), i % 2 ? "#f2917a" : "#8fa3b8", { at: [-0.6 + i * 0.4, 0.2, 0], scale: [0.9, 0.6, 2.1] });
    b.add(new Cone(0.11, 0.16, 4), i % 2 ? "#f2917a" : "#8fa3b8", { at: [-0.6 + i * 0.4, 0.2, -0.27], turn: [HALF, 0, 0], scale: [1, 1, 0.4] });
  }
});
const tyres: Shape = (b, tint) => {
  const high = 3 + Math.floor(tint * 3);
  for (let i = 0; i < high; i++) b.add(new Hoop(0.27, 0.12, 4, 8), i % 2 ? "#2f3240" : "#3b3f50", { at: [((i * 3) % 4) * 0.03 - 0.04, 0.12 + i * 0.21, 0], turn: [HALF, 0, 0] });
  b.add(new Hoop(0.27, 0.12, 4, 8), "#2f3240", { at: [0.68, 0.37, -0.1], turn: [-0.2, 0.3, 0] });
};
const boards: Shape = (b, tint) => {
  for (const y of [0.35, 1.15]) b.box(1.9, 0.08, 0.1, PAINT.timber, { at: [0, y, -0.12] });
  for (const x of [-0.9, 0.9]) b.box(0.08, 1.3, 0.5, PAINT.timber, { at: [x, 0.6, -0.15] });
  for (let i = 0; i < 4; i++) {
    const paint = ["#ffd45e", "#ffffff", "#f56ba0", "#7fe0d4", "#ff8b2b"][(i + Math.floor(tint * 5)) % 5]!;
    b.within({ at: [-0.64 + i * 0.43, 1.02, 0.04], turn: [-0.12, 0, 0] }, () => {
      b.add(new Ball(0.19, 6, 6), paint, { scale: [1, 5.2 + (i % 2) * 0.5, 0.22] });
      b.box(0.05, 1.5, 0.1, TOYS[(i + 1) % 6]!, {});
    });
  }
};
const buckets: Shape = (b, tint) => {
  const paints = ["#f56ba0", PAINT.mustard, "#ffffff", PAINT.red, "#b795ff", PAINT.orange];
  for (let i = 0; i < 5; i++) {
    const [x, z, up] = i < 3 ? [i * 0.5 - 0.5, 0.25, 0] : [i * 0.5 - 1.75, -0.2, 0.3];
    if (up) b.box(0.5, up, 0.4, "#a86f45", { at: [x, up / 2, z] });
    b.add(new Drum(0.19, 0.14, 0.36, 7), STEEL, { at: [x, up + 0.18, z] });
    b.add(new Lump(0.24, 0), "#3f9a48", { at: [x, up + 0.45, z] });
    for (let k = 0; k < 5; k++) b.add(new Lump(0.09, 0), paints[(i + Math.floor(tint * 6)) % 6]!, { at: [x + Math.cos(k * 1.3) * 0.16, up + 0.6 + (k % 2) * 0.09, z + Math.sin(k * 1.3) * 0.16] });
  }
};
const barrow: Shape = (b, tint) => {
  b.within({ at: [-0.4, 0, 0] }, () => {
    b.add(new Drum(0.5, 0.3, 0.32, 4), pick(["#2f8a4a", PAINT.red, PAINT.blue], tint), { at: [0, 0.55, 0], turn: [0, Math.PI / 4, 0], scale: [1, 1, 1.2] });
    b.add(new Hoop(0.14, 0.07, 4, 7), DARK, { at: [0, 0.2, 0.5], turn: [0, HALF, 0] });
    for (const x of [-0.24, 0.24]) b.box(0.05, 0.05, 1.3, PAINT.timber, { at: [x, 0.42, -0.25], turn: [0.12, 0, 0] }), b.box(0.05, 0.42, 0.05, DARK, { at: [x, 0.2, -0.4] });
    b.add(new Lump(0.32, 0), "#8a5a3c", { at: [0, 0.68, 0], scale: [1.1, 0.5, 1.3] });
  });
  for (const [x, z] of [[0.5, 0], [0.92, -0.05]] as const) { // gas for the barbie
    b.add(new Pill(0.19, 0.32), "#dfe6ee", { at: [x, 0.36, z] });
    b.add(new Drum(0.12, 0.12, 0.12, 6), DARK, { at: [x, 0.74, z] });
  }
};
const kegs: Shape = (b) => {
  b.add(new Drum(0.36, 0.36, 0.95, 8), "#a86f45", { at: [0, 0.48, 0] });
  for (const y of [0.18, 0.78]) b.add(new Drum(0.38, 0.38, 0.08, 8), DARK, { at: [0, y, 0] });
  b.add(new Drum(0.46, 0.46, 0.06, 8), PAINT.timber, { at: [0, 0.98, 0] });
  for (const [x, z] of [[-0.12, 0.1], [0.18, -0.05]] as const) b.add(new Drum(0.07, 0.055, 0.19, 6), "#f2a83a", { at: [x, 1.1, z] }), b.add(new Drum(0.075, 0.07, 0.06, 6), "#ffffff", { at: [x, 1.22, z] });
  for (const x of [-0.8, 0.8]) b.add(new Drum(0.2, 0.2, 0.07, 7), PAINT.red, { at: [x, 0.7, 0] }), b.add(new Drum(0.04, 0.17, 0.68, 5), DARK, { at: [x, 0.34, 0] });
};
const cartons: Shape = (b, tint) => {
  for (const [x, y, k] of [[-0.45, 0.2, 0], [0.2, 0.2, 1], [-0.15, 0.6, 2]] as const) {
    b.box(0.6, 0.4, 0.42, "#d9a566", { at: [x, y, 0], turn: [0, k * 0.1 - 0.1, 0] });
    b.box(0.61, 0.15, 0.43, TOYS[(k + Math.floor(tint * 6)) % 6]!, { at: [x, y, 0], turn: [0, k * 0.1 - 0.1, 0] });
  }
};
const postbox: Shape = (b) => {
  b.soft(0.62, 1.15, 0.55, "#e2352b", { at: [0, 0.68, 0] }, 0.12);
  b.box(0.42, 0.07, 0.03, DARK, { at: [0, 1.02, 0.28] });
  b.box(0.42, 0.26, 0.03, "#ffffff", { at: [0, 0.72, 0.28] });
  b.box(0.5, 0.12, 0.42, DARK, { at: [0, 0.06, 0] });
};
const bench: Shape = (b, tint) => {
  const paint = pick([PAINT.timber, "#2f8a5c", PAINT.blue], tint);
  for (const z of [-0.12, 0.08, 0.28]) b.box(1.6, 0.06, 0.16, paint, { at: [0, 0.45, z] });
  for (const y of [0.68, 0.88]) b.box(1.6, 0.15, 0.05, paint, { at: [0, y, -0.24], turn: [-0.15, 0, 0] });
  for (const x of [-0.6, 0.6]) b.box(0.08, 0.45, 0.5, DARK, { at: [x, 0.22, 0.05] });
};
/** Twenty cents a go. A bone you can ride. */
const ride: Shape = (b, tint) => {
  b.soft(1.1, 0.35, 0.75, pick(TOYS, tint), { at: [0, 0.18, 0] }, 0.08);
  b.add(new Drum(0.09, 0.09, 0.4, 6), STEEL, { at: [0, 0.5, 0] });
  b.within({ at: [0, 0.82, 0], turn: [0, 0, 0.22] }, () => {
    b.add(new Drum(0.17, 0.17, 0.9, 6), "#fff8ee", { turn: [0, 0, HALF] });
    for (const x of [-0.5, 0.5]) for (const z of [-0.15, 0.15]) b.add(new Ball(0.22, 6, 5), "#ffffff", { at: [x, 0, z] });
    b.soft(0.4, 0.1, 0.36, PAINT.red, { at: [0, 0.18, 0] }, 0.04);
  });
  b.box(0.2, 0.7, 0.2, PAINT.mustard, { at: [0.75, 0.35, -0.2] });
};
/** Somebody's water bowl, which every shop has. */
const bowl: Shape = (b, tint) => {
  b.add(new Drum(0.17, 0.24, 0.13, 7), pick(TOYS, tint), { at: [0, 0.07, 0] });
  b.add(new Drum(0.15, 0.15, 0.02, 7), "#7fd0f2", { at: [0, 0.135, 0] });
};
const tub: Shape = (b, tint) => {
  b.add(new Drum(0.36, 0.27, 0.5, 8), pick([PAINT.terracotta, "#ffffff", PAINT.teal], tint), { at: [0, 0.25, 0] });
  b.add(new Lump(0.46, 1), "#4fae4f", { at: [0, 0.8, 0], skin: "leaf" });
};
/** Rubber, washed and hung out to dry. */
const wetsuits: Shape = (b, tint) => {
  for (const x of [-0.75, 0.75]) b.box(0.06, 1.7, 0.06, STEEL, { at: [x, 0.85, 0] });
  b.box(1.55, 0.05, 0.05, STEEL, { at: [0, 1.68, 0] });
  for (const [i, x] of [-0.45, 0, 0.45].entries()) {
    b.box(0.34, 0.6, 0.12, DARK, { at: [x, 1.32, 0] });
    b.box(0.35, 0.12, 0.13, TOYS[(i + Math.floor(tint * 6)) % 6]!, { at: [x, 1.3, 0] });
    for (const s of [-1, 1]) b.box(0.14, 0.6, 0.11, DARK, { at: [x + s * 0.09, 0.75, 0] });
  }
};

/** What each shop puts out, the first being what there's room for if there's only room for one. */
const OUTSIDE: Record<Trade, readonly string[]> = {
  bread: ["table", "bench"], meat: ["tub", "tub"], coffee: ["table", "table"], dinner: ["table", "table"], chips: ["table", "bench"],
  sweets: ["table", "ride"], pub: ["kegs", "kegs"], bottles: ["cartons", "icechest"], corner: ["icechest", "crates"], fish: ["catch", "icechest"],
  chemist: ["bench", "ride"], hair: ["bench", "tub"], secondhand: ["oddments", "rack"], books: ["books", "books"], records: ["books", "bench"],
  toys: ["ride", "cartons"], clothes: ["rack", "rack"], hardware: ["barrow", "cartons"], sports: ["boards", "wetsuits"], home: ["bench", "oddments"],
  cars: ["tyres", "tyres"], office: ["tub", "tub"], pets: ["cartons", "tub"], post: ["postbox", "bench"], flowers: ["buckets", "buckets"],
};
const SHAPES: Record<string, Shape> = {
  table, crates, icechest, rack, books, oddments, catch: catch_, tyres, boards, buckets, barrow, kegs, cartons, postbox, bench, ride, tub, wetsuits,
};

const BOARD = { wide: 0.95, high: 1.25, lean: 0.24, line: 0.27 };
/** A board that folds, with a face each way along the street. The writing goes on after. */
const folding: Shape = (b, tint) => {
  const paint = pick([PAINT.timber, "#ffffff", PAINT.red, PAINT.blue], tint);
  for (const side of [-1, 1]) {
    b.within({ at: [0, 0, side * 0.32], turn: [-side * BOARD.lean, 0, 0] }, () => {
      b.box(BOARD.wide + 0.14, BOARD.high, 0.05, paint, { at: [0, BOARD.high / 2, 0] });
      b.box(BOARD.wide, BOARD.high - 0.24, 0.06, "#34443f", { at: [0, BOARD.high / 2 + 0.05, 0] });
    });
  }
};

/** Everything outside the shops. Gives back the writing for the boards. */
export function wares(batch: Batch, stalls: Stall[], names: TownFile["names"], up: (x: number, y: number) => number = height): Sign[] {
  const stamps = new Stamps();
  const writing: Sign[] = [];
  for (const stall of stalls) {
    const { sells, wide, room, seed } = stall;
    const tint = ((seed * 37) % 97) / 97;
    const wall = new THREE.Matrix4().makeRotationY(stall.facing + HALF).setPosition(stall.x, 0, -stall.y);
    /** `across` the front from its middle, and `out` from the wall. */
    const spot = (across: number, out: number, turn = 0, lift?: number) => {
      const p = new THREE.Vector3(across, 0, out).applyMatrix4(wall);
      return new THREE.Matrix4().makeRotationY(stall.facing + HALF + turn).setPosition(p.x, lift ?? up(p.x, -p.z), p.z);
    };
    const put = (kind: string, across: number, out: number, turn = 0, k = tint) => stamps.put(batch, kind, SHAPES[kind]!, k, spot(across, out, turn));

    const big = stall.big && BIG[sells];
    if (big) {
      const at = stall.big * (wide / 2 - 1.15);
      const out = Math.min(1.25, room / 2);
      // On a stand, clear of the slope of the awning.
      stamps.put(batch, "stand", (b) => {
        for (const x of [-0.4, 0.4]) b.box(0.09, 0.8, 0.09, DARK, { at: [x, -0.4, 0] });
        b.box(1.2, 0.1, 0.6, DARK, { at: [0, -0.03, 0] });
      }, 0, spot(at, out, 0, stall.up + 3.2));
      stamps.put(batch, `big ${sells}`, big, tint, spot(at, out, 0, stall.up + 3.2));
    }

    if (room < 2) continue; // hardly room to walk
    const [first, second] = OUTSIDE[sells] as [string, string];
    const out = sells === "pub" || first === "table" ? Math.min(room - 1, 1.5) : 0.75;
    const end = wide / 2 - 1.25;
    const side = stall.big || (seed % 2 ? 1 : -1);
    if (wide > 3.4) {
      put(first, side * end, out);
      if (first === "table" && room > 3.6) stamps.put(batch, "umbrella", umbrella, tint, spot(side * end, out));
    }
    if (wide > 6.4) put(second, -side * end, second === "table" ? out : 0.75, 0, (tint + 0.4) % 1);
    if (wide > 9.5) put(first, -side * (end - 2.6), out, 0, (tint + 0.7) % 1);
    if (seed % 3 === 0) stamps.put(batch, "bowl", bowl, tint, spot(-side * 0.4, 0.45));

    const lines = names[stall.row]?.chalk;
    if (!lines?.length || room < 2.8) continue;
    const frame = spot(-side * Math.max(0.3, wide / 2 - 2.6), Math.min(room - 0.9, 2.3), HALF + (tint - 0.5) * 0.5);
    stamps.put(batch, "folding", folding, tint, frame);
    for (const way of [0, 1]) {
      const face = frame.clone().multiply(new THREE.Matrix4().makeRotationY(way * Math.PI)).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.32)).multiply(new THREE.Matrix4().makeRotationX(-BOARD.lean));
      lines.forEach((row, i) => writing.push({ row, frame: face, size: [BOARD.wide - 0.04, BOARD.line], up: BOARD.high / 2 + 0.05 + (1 - i) * (BOARD.line + 0.05), out: 0.04 }));
    }
  }
  return writing;
}
