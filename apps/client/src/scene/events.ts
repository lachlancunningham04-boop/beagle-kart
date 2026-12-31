// What sort of day out each race is. A town's four laps are different sorts of race, so each one
// has its own colours, arch over the road, time of day, odds on the weather, and its own clutter
// that people have put out along it. All of it is only looks.

import * as THREE from "three";
import type { Road } from "@beagle/kart";
import type { Sort, TownFile } from "@beagle/town";
import type { Hours } from "./hours";
import { Batch, PAINT, toWorld } from "./kit";
import { Ball, Cone, Drum, Hoop, Lump, Pill } from "./lowpoly";
import { rise } from "./relief";
import { feather, rack } from "./surf";
import { beachBall, deckChair, picnicTable, surfboard, umbrella } from "./town";
import type { Weather } from "./weather";

type Paints = readonly [string, string];
/** Something stood beside the road, facing it: +z is the road and +x runs along. `n` counts them. */
/** `glow` is for the parts that are lamps, which stay bright in the dark. */
type Bit = (b: Batch, n: number, paint: Paints, glow: Batch) => void;
/** Something over the road, facing whoever's coming. `w` is out to each side. */
type Arch = (b: Batch, w: number, paint: Paints, accent: string, glow: Batch) => void;

export interface Occasion {
  hours: Hours; // unless they've picked one
  weather: Weather[]; // more of these, wherever it does them
  arch: Arch;
  bits: Bit[]; // in turn
  apart: number; // metres from one to the next
  bulbs?: string[]; // strings of these over the road
  tubes?: true; // those tall ones with a fan underneath
}

// --- Over the road --------------------------------------------------------------------------

const both = (build: (side: 1 | -1) => void) => ([1, -1] as const).forEach(build);
const TOP = 7; // metres. The banner hangs under it

/** Boards as tall as a house, with their noses together. */
const boards: Arch = (b, w, [one, two], accent) =>
  both((side) => {
    for (const [i, [paint, stripe]] of ([[accent, PAINT.white], [one, two]] as const).entries()) b.within({ at: [side * (w + 0.3 + i * 1.3), 0, -i * 0.3], turn: [0, 0, side * (0.12 - i * 0.16)], scale: 2.9 - i * 0.5 }, () => surfboard(b, paint, stripe));
  });

const logs: Arch = (b, w, [one], accent) => {
  both((side) => {
    b.add(new Drum(0.3, 0.38, TOP + 0.6, 7), PAINT.bark, { at: [side * w, TOP / 2, 0], skin: "bark" });
    b.add(new Drum(0.17, 0.17, 2.6, 6), PAINT.bark, { at: [side * (w - 0.85), TOP - 0.85, 0], turn: [0, 0, side * 0.8], skin: "bark" });
    for (const [x, y] of [[0.9, 0.45], [2.1, 0.45], [1.5, 1.2]] as const) b.add(new Drum(0.42, 0.42, 1.5, 8).rotateX(Math.PI / 2), y > 1 ? "#ffdf7a" : "#f3cd62", { at: [side * (w + x), y, 0] });
    b.box(0.72, 0.5, 0.72, accent, { at: [side * w, 2.4, 0] });
  });
  b.add(new Drum(0.3, 0.3, w * 2 + 1.8, 7).rotateZ(Math.PI / 2), PAINT.bark, { at: [0, TOP, 0], skin: "bark" });
  // Tyres hung off it, because somebody had some.
  for (const x of [-0.5, 0, 0.5]) b.add(new Hoop(0.42, 0.17, 4, 10), x ? PAINT.rubber : one, { at: [x * w, TOP + 0.55, 0] });
};

/** Blown up with a fan, in fat stripes. `spots` puts a rash on it. */
const blown = (spots: boolean): Arch => (b, w, [one, two], accent) => {
  const [r, up, bend] = [0.62, TOP - 1.2, 1.5];
  const path: Array<[number, number]> = [[-w, 0], [-w, up / 3], [-w, (up * 2) / 3], [-w, up], [-w + bend, TOP + 0.4]];
  const across = 8;
  for (let i = 1; i < across; i++) path.push([-w + bend + ((w - bend) * 2 * i) / across, TOP + 0.4]);
  path.push([w - bend, TOP + 0.4], [w, up], [w, (up * 2) / 3], [w, up / 3], [w, 0]);
  for (let i = 1; i < path.length; i++) {
    const [[x0, y0], [x1, y1]] = [path[i - 1]!, path[i]!];
    const long = Math.hypot(x1 - x0, y1 - y0);
    const paint = spots ? PAINT.white : i % 2 ? one : two;
    const turn = Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2;
    const tube = (r: number, long: number) => new Drum(r, r, long, 8).rotateY(Math.PI / 8); // a flat side out front
    b.add(tube(r, long + 0.1), paint, { at: [(x0 + x1) / 2, (y0 + y1) / 2, 0], turn: [0, 0, turn] });
    const [x2, y2] = path[i + 1] ?? [x1, y1 - 1];
    const bent = Math.atan2(y2 - y1, x2 - x1) - Math.PI / 2;
    if (Math.abs(bent - turn) > 0.1) b.add(tube(r * 1.1, 0.7), spots ? one : accent, { at: [x1, y1, 0], turn: [0, 0, (turn + bent) / 2] });
    if (spots && i % 2) for (const z of [1, -1]) b.add(new Drum(0.34, 0.34, 0.08, 8).rotateX(Math.PI / 2), i % 4 > 1 ? one : accent, { at: [(x0 + x1) / 2, (y0 + y1) / 2, z * r * 0.93] });
  }
};

/** Scaffolding with a row of lights along it. */
const truss: Arch = (b, w, [one], accent, glow) => {
  const steel = "#c9d2e0";
  both((side) => {
    both((k) => both((z) => b.box(0.1, TOP + 0.6, 0.1, steel, { at: [side * w + k * 0.35, TOP / 2, z * 0.35] })));
    for (let y = 0.6; y < TOP; y += 1.1) b.box(0.07, 1.25, 0.07, "#a3adbd", { at: [side * w, y, 0.35], turn: [0, 0, y % 2.2 < 1.1 ? 0.62 : -0.62] });
    b.soft(1.5, 0.7, 1.5, one, { at: [side * w, 0.3, 0] });
  });
  both((k) => b.box(w * 2 + 0.8, 0.1, 0.1, steel, { at: [0, TOP + 0.3 + k * 0.42, 0.35] }));
  for (let x = -w + 0.6; x < w; x += 1.2) b.box(0.07, 1.1, 0.07, "#a3adbd", { at: [x, TOP + 0.3, 0.3], turn: [0, 0, Math.round((x + w) / 1.2) % 2 ? 0.8 : -0.8] });
  for (let i = 0; i < 6; i++) {
    b.soft(0.85, 0.85, 0.3, PAINT.navy, { at: [(i - 2.5) * w * 0.3, TOP + 0.3, 0.55] });
    glow.box(0.6, 0.6, 0.06, i % 2 ? accent : "#fff4c8", { at: [(i - 2.5) * w * 0.3, TOP + 0.3, 0.73] });
  }
};

/** One of ours, stood on end. */
const bone = (b: Batch, long: number, r: number, paint: string) => {
  b.add(new Drum(r, r, long, 8), paint);
  both((end) => both((side) => b.add(new Ball(r * 1.6, 9, 7), paint, { at: [side * r * 1.15, end * (long / 2 + r * 0.4), 0] })));
};

const bones: Arch = (b, w, [one], accent) => {
  both((side) => {
    b.within({ at: [side * w, TOP / 2, 0] }, () => bone(b, TOP - 1.4, 0.4, PAINT.white));
    for (const y of [2.2, 4.4]) b.add(new Drum(0.46, 0.46, 0.5, 8), y > 3 ? accent : one, { at: [side * w, y, 0] });
  });
  b.within({ at: [0, TOP + 0.5, 0], turn: [0, 0, Math.PI / 2] }, () => bone(b, w * 2 - 0.4, 0.36, PAINT.white));
};

const stacks: Arch = (b, w, [one, two], accent) => {
  both((side) => {
    for (let i = 0; i < 9; i++) {
      const r = 1.15 - i * 0.05;
      b.add(new Drum(r, r, 0.68, 11), [one, PAINT.rubber, two === PAINT.white ? two : accent, PAINT.rubber][i % 4]!, { at: [side * (w + 0.8 + ((i * 5) % 3) * 0.06), 0.34 + i * 0.7, 0] });
    }
    b.add(new Drum(0.06, 0.06, 2, 5), PAINT.white, { at: [side * (w + 0.8), 7.2, 0] });
    b.add(new Cone(0.5, 1.3, 3), accent, { at: [side * (w + 1.4), 7.7, 0], turn: [0, 0, -side * (Math.PI / 2)], scale: [1, 1, 0.1] });
  });
};

const balloons: Arch = (b, w, [one, two], accent) => {
  const paints = [one, accent, two, PAINT.pink, one, PAINT.lemon];
  const on = (a: number): [number, number] => [Math.cos(a) * (w + 0.3), Math.sin(a) ** 0.75 * (TOP + 0.6)];
  // Walked in small steps, so they're as close together going straight up as over the top.
  const walk: number[] = [];
  let far = 0.8;
  for (let a = 0; a < Math.PI; a += 0.004) {
    const [[x, y], [u, v]] = [on(a), on(a + 0.004)];
    far += Math.hypot(u - x, (v || 0) - y);
    if (far > 0.8) walk.push(a), (far = 0);
  }
  for (const [i, a] of walk.entries()) {
    for (const k of [0, 1, 2]) {
      const r = 0.5 + ((i * 7 + k * 5) % 4) * 0.07;
      b.add(new Lump(r), paints[(i + k * 2) % 6]!, { at: [on(a)[0] * (1 + k * 0.035), on(a)[1] + [0, 0.35, -0.1][k]!, [0.35, -0.05, -0.4][k]!] });
    }
  }
};

/** Two ladders and a plank, and the washing. Nobody asked the council. */
const ladders: Arch = (b, w, [one, two], accent) => {
  both((side) => {
    both((z) => {
      both((k) => b.box(0.12, TOP + 0.2, 0.09, "#d9dfe8", { at: [side * w + k * 0.42, TOP / 2, z * 0.75], turn: [-z * 0.17, 0, 0] }));
      if (z > 0) for (let y = 0.5; y < TOP - 0.3; y += 0.6) b.box(0.84, 0.09, 0.2, "#b9c2d2", { at: [side * w, y, 1.3 - y * 0.17] });
    });
    b.add(new Drum(0.24, 0.22, 0.42, 8), side > 0 ? one : accent, { at: [side * (w - 0.7), TOP + 0.46, 0] });
  });
  b.box(w * 2 + 2.2, 0.14, 0.5, PAINT.timber, { at: [0, TOP + 0.18, 0], skin: "plank" });
  const washing = [one, PAINT.white, accent, PAINT.pink, two, PAINT.mint, PAINT.lemon];
  for (let i = 0; i < 9; i++) if (i !== 4) b.box(0.7, 0.75 + (i % 3) * 0.22, 0.04, washing[i % 7]!, { at: [(i - 4) * w * 0.21, TOP + 0.75, -0.2], turn: [0.05, 0, (i % 2) * 0.06] });
  both((side) => b.box(0.07, 1.3, 0.07, PAINT.white, { at: [side * w * 0.95, TOP + 0.8, -0.2] }));
};

// --- Beside it ------------------------------------------------------------------------------

/** A little roof on four poles, in stripes. */
function tent(b: Batch, w: number, d: number, high: number, [one, two]: Paints): void {
  both((x) => both((z) => b.add(new Drum(0.05, 0.06, high, 5), PAINT.white, { at: [(x * w) / 2, high / 2, (z * d) / 2] })));
  for (let i = 0; i < 4; i++) b.add(new Cone(1, 0.75, 4, 1, true, (i * Math.PI) / 2, Math.PI / 2), i % 2 ? two : one, { at: [0, high + 0.35, 0], turn: [0, Math.PI / 4, 0], scale: [w * 0.76, 1, d * 0.76] });
  for (const [x, z, long, turn] of [[0, d / 2, w, 0], [0, -d / 2, w, 0], [w / 2, 0, d, Math.PI / 2], [-w / 2, 0, d, Math.PI / 2]] as const) {
    for (let i = 0; i < 4; i++) b.within({ at: [x, high - 0.08, z], turn: [0, turn, 0] }, () => b.box(long / 4, 0.3, 0.05, i % 2 ? two : one, { at: [((i - 1.5) * long) / 4, 0, 0] }));
  }
}

/** A table with a cloth on it. */
const counter = (b: Batch, w: number, paint: string) => b.box(w, 0.8, 0.75, paint, { at: [0, 0.4, 0] }).box(w + 0.12, 0.08, 0.87, PAINT.white, { at: [0, 0.84, 0] });

const tyre = (b: Batch, x: number, y: number, z: number, paint: string = PAINT.rubber, r = 0.42) => b.add(new Drum(r, r, 0.3, 9), paint, { at: [x, y, z] });

const shade: Bit = (b, n, [one, two]) => {
  umbrella(b, n % 2 ? one : PAINT.mustard, two === PAINT.white ? two : PAINT.white);
  both((side) => b.within({ at: [side * 0.95, 0, 0.35], turn: [0, side * 0.2, 0] }, () => deckChair(b, side > 0 ? one : PAINT.teal)));
  b.soft(0.75, 0.45, 0.45, PAINT.blue, { at: [0, 0.24, 0.8] }).soft(0.79, 0.14, 0.49, PAINT.white, { at: [0, 0.52, 0.8] });
};
const quiver: Bit = (b, n, paint) => {
  for (let i = 0; i < 3; i++) b.within({ at: [(i - 1) * 0.85, 0, 0] }, () => rack(b, n + i * 2, paint));
  b.box(2.8, 0.1, 0.1, PAINT.timber, { at: [0, 1.1, -0.2], skin: "plank" });
};
const icecream: Bit = (b, n, [one]) => {
  b.soft(1.5, 0.95, 0.85, PAINT.white, { at: [0, 0.72, 0] }).box(1.54, 0.2, 0.89, one, { at: [0, 0.72, 0] });
  for (const x of [-0.5, 0.5]) b.add(new Drum(0.28, 0.28, 0.1, 9).rotateX(Math.PI / 2), PAINT.rubber, { at: [x, 0.28, 0.45] });
  b.add(new Cone(0.36, 1.1, 8), "#e8b06a", { at: [0, 1.75, 0], turn: [Math.PI, 0, 0] });
  for (const [x, y, paint] of [[-0.2, 2.4, PAINT.pink], [0.22, 2.4, PAINT.mint], [0, 2.75, PAINT.cream]] as const) b.add(new Lump(0.38), n % 2 && x < 0 ? "#8a5a3c" : paint, { at: [x, y, 0] });
};
const castle: Bit = (b, n, [one]) => {
  for (const [x, z, h] of [[0, 0, 0.9], [-0.6, 0.2, 0.55], [0.6, 0.15, 0.55], [0.05, 0.6, 0.35]] as const) {
    b.add(new Drum(0.27, 0.38, h, 7), PAINT.wetSand, { at: [x, h / 2, z] });
    b.add(new Cone(0.3, 0.3, 7), PAINT.sand, { at: [x, h + 0.14, z] });
  }
  b.add(new Drum(0.02, 0.02, 0.6, 4), PAINT.white, { at: [0, 1.4, 0] }).box(0.32, 0.2, 0.02, one, { at: [0.17, 1.58, 0] });
  if (n % 2) b.within({ at: [1.2, 0, 0.3] }, () => beachBall(b));
};

const woodpile: Bit = (b) => {
  for (const [x, y] of [[-0.75, 0.33], [0, 0.33], [0.75, 0.33], [-0.38, 0.92], [0.38, 0.92], [0, 1.5]] as const) {
    b.add(new Drum(0.36, 0.36, 2.1, 8), PAINT.bark, { at: [x, y, 0], turn: [Math.PI / 2, 0, 0], skin: "bark" });
    both((z) => b.add(new Drum(0.28, 0.28, 0.03, 8), "#f0c890", { at: [x, y, z * 1.055], turn: [Math.PI / 2, 0, 0] }));
  }
};
const marshal: Bit = (b, _, paint) => {
  tent(b, 2.2, 1.7, 2.1, paint);
  counter(b, 1.5, paint[0]);
  b.box(0.42, 0.3, 0.3, PAINT.navy, { at: [-0.35, 1.03, 0] }).add(new Drum(0.015, 0.015, 0.9, 4), PAINT.navy, { at: [-0.5, 1.6, 0] }); // the two-way
  b.add(new Drum(0.1, 0.09, 0.24, 7), PAINT.red, { at: [0.35, 1, 0.1] });
};
const roller: Bit = (b, n, [one]) => {
  b.add(new Drum(0.85, 0.85, 1.35, 12), "#f3cd62", { at: [0, 0.83, 0], turn: [Math.PI / 2, 0, 0.3] });
  for (const z of [-0.4, 0, 0.4]) b.add(new Drum(0.87, 0.87, 0.07, 12, 1, true), n % 2 ? one : PAINT.white, { at: [0, 0.83, z], turn: [Math.PI / 2, 0, 0.3] });
};
const spares: Bit = (b, n) => {
  for (let i = 0; i < 4; i++) tyre(b, (i % 2) * 0.05, 0.16 + i * 0.31, 0);
  b.within({ at: [0.72, 0.4, 0.1], turn: [0, 0, -0.3] }, () => void tyre(b, 0, 0, 0));
  for (const x of [-0.8, -1.2]) b.soft(0.3, 0.55, 0.42, n % 2 ? PAINT.red : PAINT.mustard, { at: [x, 0.28, 0.1] }).box(0.24, 0.08, 0.1, PAINT.navy, { at: [x, 0.6, 0.1] });
};

const lolly: Bit = (b, n, [one, two]) => {
  const paint = n % 2 ? one : PAINT.teal;
  for (let i = 0; i < 7; i++) b.add(new Drum(0.1, 0.1, 0.36, 6), i % 2 ? PAINT.white : paint, { at: [0, 0.18 + i * 0.36, 0] });
  b.add(new Drum(0.72, 0.72, 0.18, 12).rotateX(Math.PI / 2), paint, { at: [0, 3.1, 0] });
  // Round and round it goes.
  for (let i = 0; i < 11; i++) b.add(new Lump(0.1), two === PAINT.white ? two : PAINT.white, { at: [Math.cos(i * 0.95) * (0.06 + i * 0.055), 3.1 + Math.sin(i * 0.95) * (0.06 + i * 0.055), 0.09] });
};
const cones: Bit = (b, n) => {
  for (let i = 0; i < 4; i++) b.within({ at: [(i - 1.5) * 0.7, 0, (i % 2) * 0.3], turn: [0, 0, i === n % 4 ? 1.35 : 0] }, () => {
    b.box(0.5, 0.07, 0.5, PAINT.orange, { at: [0, 0.04, 0] }).add(new Cone(0.21, 0.8, 7), PAINT.orange, { at: [0, 0.45, 0] }).add(new Drum(0.1, 0.14, 0.18, 7), PAINT.white, { at: [0, 0.48, 0], scale: 1.06 });
  });
};

const mast: Bit = (b, _, __, glow) => {
  b.add(new Drum(0.1, 0.16, 7.5, 6), "#c9d2e0", { at: [0, 3.75, 0] }).soft(1.2, 0.5, 1.2, PAINT.navy, { at: [0, 0.22, 0] });
  for (let i = 0; i < 6; i++) glow.box(0.6, 0.5, 0.25, i % 2 ? "#fff6c4" : "#ffffff", { at: [((i % 3) - 1) * 0.66, 7.4 + (i >> 1 > 0 ? (i > 2 ? 0.56 : 0) : 0), 0.1], turn: [0.3, 0, 0] });
};
const hoarding: Bit = (b, n, [one, two]) => {
  const [paint, on] = n % 2 ? [one, two] : [PAINT.navy, PAINT.mustard];
  b.box(3.4, 1.25, 0.1, paint, { at: [0, 1.35, 0] });
  both((side) => b.box(0.1, 1.5, 0.1, "#8d97a8", { at: [side * 1.4, 0.6, -0.1] }));
  if (n % 3 === 0) for (const x of [-0.95, 0, 0.95]) both((up) => b.box(0.75, 0.22, 0.05, on, { at: [x, 1.35 + up * 0.22, 0.07], turn: [0, 0, up * -0.7] }));
  else b.within({ at: [0, 1.35, 0.06], turn: [0, 0, Math.PI / 2 + 0.12], scale: [1, 1, 0.2] }, () => bone(b, 1.3, 0.19, on));
};
/** How quick you were going, more or less. */
const speedo: Bit = (b, n, [one]) => {
  b.box(0.12, 1.6, 0.12, "#8d97a8", { at: [0, 0.8, -0.08] }).add(new Drum(0.95, 0.95, 0.16, 14).rotateX(Math.PI / 2), PAINT.navy, { at: [0, 2.3, 0] });
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (1.12 - i * 0.207);
    b.box(0.26, 0.17, 0.05, i < 3 ? PAINT.mint : i < 5 ? PAINT.mustard : PAINT.red, { at: [Math.cos(a) * 0.7, 2.25 + Math.sin(a) * 0.7, 0.1], turn: [0, 0, a + Math.PI / 2] });
  }
  b.box(0.09, 0.72, 0.05, one === PAINT.red ? PAINT.white : one, { at: [0.2, 2.45, 0.12], turn: [0, 0, -0.75 - (n % 3) * 0.15] });
};
const pennants: Bit = (b, _, [one, two]) => {
  for (let i = 0; i < 4; i++) b.within({ at: [(i - 1.5) * 0.9, 0, 0], scale: 1.05 }, () => feather(b, i % 2 ? two : one, i % 2 ? one : two));
};

const spotty: Bit = (b, n, [one]) => {
  b.add(new Drum(0.05, 0.07, 3.8, 5), PAINT.white, { at: [0, 1.9, 0] }).box(1.7, 1.2, 0.05, PAINT.white, { at: [0.88, 3.1, 0], turn: [0, 0.1, 0] });
  for (const [x, y] of [[0.4, 3.4], [0.95, 3.4], [1.45, 3.4], [0.65, 3.0], [1.2, 3.0], [0.4, 2.7], [0.95, 2.7], [1.45, 2.7]] as const) b.add(new Drum(0.14, 0.14, 0.02, 7).rotateX(Math.PI / 2), n % 2 ? one : PAINT.red, { at: [x, y, 0.045 - (x - 0.88) * 0.1] });
};
const camp: Bit = (b, n, [one]) => {
  const paint = [one, PAINT.teal, PAINT.orange][n % 3]!;
  both((side) => b.box(1.75, 0.05, 2, paint, { at: [side * 0.5, 0.72, -0.2], turn: [0, 0, side * -0.98] }));
  b.add(new Cone(0.78, 1.3, 3), "#5b4a5e", { at: [0, 0.62, 0.55], scale: [1, 1, 0.1], turn: [0, Math.PI, 0] });
  b.within({ at: [1.65, 0, 0.5], turn: [0, 0.2, 0], scale: 0.85 }, () => deckChair(b, paint));
};
const cowbell: Bit = (b, _, [one]) => {
  both((side) => b.box(0.12, 2.5, 0.12, PAINT.timber, { at: [side * 0.8, 1.2, 0], turn: [0, 0, side * 0.12], skin: "plank" }));
  b.box(1.9, 0.14, 0.14, PAINT.timber, { at: [0, 2.35, 0], skin: "plank" });
  b.add(new Drum(0.3, 0.55, 1, 4), PAINT.mustard, { at: [0, 1.6, 0], turn: [0, Math.PI / 4, 0.18] }).box(0.35, 0.18, 0.12, one, { at: [0, 2.2, 0] }).add(new Ball(0.15, 6, 4), PAINT.navy, { at: [0.1, 1.02, 0] });
};
const cairn: Bit = (b, n) => {
  for (let i = 0; i < 5; i++) b.add(new Lump(0.55 - i * 0.09, 1), ["#c9c2b4", "#b4b2ae", "#d9d4c8"][(i + n) % 3]!, { at: [(((i * 3 + n) % 3) - 1) * 0.06, 0.2 + i * 0.42, 0], scale: [1.15, 0.52, 1], skin: "rock" });
};

const drinks: Bit = (b, _, paint) => {
  tent(b, 2.6, 1.6, 2.2, paint);
  counter(b, 2.2, paint[0]);
  for (let i = 0; i < 12; i++) b.add(new Drum(0.075, 0.055, 0.17, 6), i % 3 ? PAINT.white : PAINT.blue, { at: [-0.85 + (i % 6) * 0.22, 0.97, i > 5 ? 0.22 : -0.02] });
  b.add(new Drum(0.24, 0.24, 0.55, 8), PAINT.orange, { at: [0.75, 1.15, 0] }).add(new Drum(0.26, 0.26, 0.1, 8), PAINT.white, { at: [0.75, 1.45, 0] });
};
/** How far round it is, in bones. */
const tally: Bit = (b, n, [one]) => {
  b.box(0.14, 2.9, 0.14, PAINT.timber, { at: [0, 1.4, -0.08], skin: "plank" }).soft(1.3, 1.9, 0.12, one, { at: [0, 2.25, 0] });
  for (let i = 0; i <= n % 4; i++) b.within({ at: [0, 1.65 + i * 0.4, 0.08], turn: [0, 0, Math.PI / 2], scale: [1, 1, 0.3] }, () => bone(b, 0.55, 0.075, PAINT.white));
};
const snooze: Bit = (b, n, [one]) => {
  // It's a long one, so he's brought the kennel.
  b.box(1.35, 0.95, 1.3, n % 2 ? PAINT.cream : PAINT.mint, { at: [0, 0.5, 0], skin: "plank" });
  both((side) => b.box(1.1, 0.09, 1.55, one, { at: [side * 0.4, 1.27, 0], turn: [0, 0, side * -0.75] }));
  b.add(new Drum(0.36, 0.36, 0.05, 9).rotateX(Math.PI / 2), "#4b3f52", { at: [0, 0.55, 0.65] }).box(0.72, 0.45, 0.05, "#4b3f52", { at: [0, 0.27, 0.65] });
  b.add(new Drum(0.24, 0.3, 0.18, 9), PAINT.red, { at: [1.05, 0.1, 0.4] });
};

const bunch: Bit = (b, n, [one, two]) => {
  b.add(new Drum(0.3, 0.36, 0.4, 7), one, { at: [0, 0.2, 0] });
  for (let i = 0; i < 6; i++) {
    const [x, y, z] = [Math.cos(i * 1.3 + n) * 0.55, 2.5 + (i % 3) * 0.42, Math.sin(i * 1.3 + n) * 0.4];
    b.add(new Lump(0.38), [one, PAINT.mustard, two, PAINT.pink, PAINT.teal, PAINT.lilac][i]!, { at: [x, y, z], scale: [1, 1.18, 1] });
    b.box(0.02, y - 0.6, 0.02, PAINT.white, { at: [x / 2, (y + 0.2) / 2, z / 2], turn: [z / y, 0, -x / y] });
  }
};
const podium: Bit = (b, _, [one]) => {
  for (const [x, h, paint] of [[0, 1.05, PAINT.mustard], [-0.85, 0.75, "#d5dce8"], [0.85, 0.5, "#e29a5c"]] as const) {
    b.box(0.82, h, 0.8, one, { at: [x, h / 2, 0] }).box(0.86, 0.1, 0.84, PAINT.white, { at: [x, h, 0] });
    b.add(new Drum(0.05, 0.14, 0.3, 6), paint, { at: [x, h + 0.2, 0] }).add(new Drum(0.26, 0.12, 0.34, 8), paint, { at: [x, h + 0.5, 0] });
  }
};
const totem: Bit = (b, n, [one, two]) => {
  for (let i = 0; i < 6; i++) tyre(b, ((i * 5) % 3) * 0.04, 0.16 + i * 0.31, 0, [one, two, PAINT.mustard][(i + n) % 3]!, 0.5);
  b.add(new Ball(0.4, 8, 6), PAINT.mustard, { at: [0, 2.15, 0] });
};

const LIGHTS = ["#ff5a4a", "#ffc93c", "#ffc93c", "#5ff08a"];
const lights: Bit = (b, _, [one], glow) => {
  b.soft(1.3, 0.35, 0.8, one, { at: [0, 0.16, 0] }).box(0.2, 3.4, 0.2, PAINT.navy, { at: [0, 1.8, -0.1] }).soft(1.15, 2.4, 0.3, PAINT.navy, { at: [0, 2.6, 0] });
  both((side) => LIGHTS.forEach((paint, i) => glow.add(new Drum(0.22, 0.22, 0.1, 9).rotateX(Math.PI / 2), paint, { at: [side * 0.28, 3.45 - i * 0.55, 0.18] })));
};
const speakers: Bit = (b, n, [one]) => {
  for (const [x, y, s] of [[-0.6, 0.65, 1.2], [0.6, 0.65, 1.2], [-0.55, 1.8, 1], [0.6, 1.75, 0.95]] as const) {
    b.box(s, s * 1.05, s * 0.8, "#3f4560", { at: [x, y, 0] }).add(new Drum(s * 0.37, s * 0.37, 0.05, 10).rotateX(Math.PI / 2), n % 2 ? one : PAINT.mustard, { at: [x, y, s * 0.41] }).add(new Drum(s * 0.16, s * 0.16, 0.08, 8).rotateX(Math.PI / 2), PAINT.rubber, { at: [x, y, s * 0.43] });
  }
};

const FRUIT = [PAINT.orange, "#8bd14c", PAINT.red, PAINT.mustard, PAINT.lilac];
const stall: Bit = (b, n, [one, two]) => {
  tent(b, 2.5, 1.5, 2.25, n % 2 ? [one, two] : [PAINT.teal, PAINT.white]);
  counter(b, 2.2, n % 2 ? PAINT.teal : one);
  for (let i = 0; i < 4; i++) {
    b.within({ at: [-0.8 + i * 0.53, 0.95, 0.05], turn: [0.25, 0, 0] }, () => {
      b.box(0.48, 0.12, 0.6, PAINT.timber);
      for (let k = 0; k < 6; k++) b.add(new Ball(0.1, 6, 4), FRUIT[(i + n) % 5]!, { at: [((k % 3) - 1) * 0.15, 0.1, (k > 2 ? 1 : -1) * 0.14] });
    });
  }
};
const popcorn: Bit = (b, n, [one]) => {
  b.soft(1.1, 0.8, 0.85, one, { at: [0, 0.75, 0] });
  for (const x of [-0.42, 0.42]) b.add(new Drum(0.34, 0.34, 0.08, 9).rotateX(Math.PI / 2), PAINT.mustard, { at: [x, 0.34, 0.46] });
  b.box(0.95, 0.9, 0.7, "#eaf6ff", { at: [0, 1.6, 0] });
  for (let i = 0; i < 7; i++) b.add(new Lump(0.17, 0), n % 2 ? "#fff3b8" : PAINT.pink, { at: [((i % 4) - 1.5) * 0.24, 1.3 + (i >> 2) * 0.2, 0.33] });
  b.add(new Cone(0.85, 0.5, 6), one, { at: [0, 2.3, 0] }).add(new Ball(0.14, 6, 4), PAINT.mustard, { at: [0, 2.6, 0] });
};
const tub: Bit = (b, n, [one]) => {
  b.add(new Drum(0.62, 0.5, 0.65, 9), PAINT.timberDark, { at: [0, 0.33, 0], skin: "plank" }).add(new Drum(0.64, 0.6, 0.1, 9), PAINT.navy, { at: [0, 0.42, 0] });
  b.add(new Lump(0.6, 1), PAINT.grassDark, { at: [0, 0.8, 0], scale: [1, 0.6, 1], skin: "leaf" });
  for (let i = 0; i < 9; i++) b.add(new Ball(0.13, 6, 4), [one, PAINT.white, PAINT.pink, PAINT.mustard][(i + n) % 4]!, { at: [Math.cos(i * 2.4) * (0.15 + i * 0.045), 1.18 - i * 0.022, Math.sin(i * 2.4) * (0.15 + i * 0.045)] });
};

/** Best seats in the street. */
const couch: Bit = (b, n) => {
  const paint = ["#c98a5a", "#7fb3a6", "#d98c9a"][n % 3]!;
  b.soft(2.2, 0.5, 0.95, paint, { at: [0, 0.4, 0] }).soft(2.2, 0.8, 0.32, paint, { at: [0, 0.85, -0.4] });
  both((side) => b.soft(0.32, 0.55, 0.95, paint, { at: [side * 1.05, 0.68, 0] }).soft(0.88, 0.2, 0.7, PAINT.cream, { at: [side * 0.45, 0.7, 0.08] }));
  b.add(new Drum(0.03, 0.03, 1.9, 5), PAINT.navy, { at: [1.55, 0.95, -0.2] }).add(new Drum(0.18, 0.38, 0.42, 8), PAINT.lemon, { at: [1.55, 1.95, -0.2] });
};
const lemonade: Bit = (b, _, [one]) => {
  b.box(1.7, 0.95, 0.7, PAINT.timber, { at: [0, 0.48, 0], skin: "plank" }).box(1.85, 0.08, 0.85, PAINT.timberDark, { at: [0, 0.98, 0] });
  both((side) => b.box(0.08, 2.4, 0.08, PAINT.timberDark, { at: [side * 0.8, 1.2, 0.25] }));
  b.box(1.8, 0.5, 0.06, PAINT.lemon, { at: [0, 2.2, 0.28], turn: [0, 0, 0.04] });
  for (const x of [-0.5, 0, 0.5]) b.add(new Ball(0.16, 7, 5), "#ffd21f", { at: [x, 2.2, 0.32], scale: [1.25, 1, 0.4] });
  b.add(new Drum(0.2, 0.17, 0.42, 8), "#fff0a0", { at: [-0.4, 1.23, 0] });
  for (const x of [0.1, 0.35, 0.6]) b.add(new Drum(0.08, 0.06, 0.2, 6), one, { at: [x, 1.12, 0.1] });
};
/** The bin's the stumps. One hand, one bounce. */
const cricket: Bit = (b, n) => {
  b.soft(0.75, 1.15, 0.75, "#3f7d5a", { at: [0, 0.68, 0] }).soft(0.82, 0.14, 0.86, [PAINT.red, PAINT.mustard, "#8bd14c"][n % 3]!, { at: [0, 1.3, 0.02], turn: [0.06, 0, 0] });
  both((side) => b.add(new Drum(0.13, 0.13, 0.1, 8).rotateZ(Math.PI / 2), PAINT.rubber, { at: [side * 0.33, 0.13, -0.3] }));
  b.within({ at: [0.62, 0, 0.2], turn: [0, 0, 0.28] }, () => b.box(0.17, 0.75, 0.07, "#f2d29a", { at: [0, 0.38, 0] }).add(new Drum(0.04, 0.04, 0.42, 5), PAINT.navy, { at: [0, 0.95, 0] }));
  b.add(new Ball(0.09, 7, 5), "#d7f03c", { at: [-0.75, 0.09, 0.5] });
};
const pool: Bit = (b, n, [one]) => {
  b.add(new Hoop(0.95, 0.2, 4, 12).rotateX(Math.PI / 2), n % 2 ? PAINT.pink : one, { at: [0, 0.18, 0] }).add(new Hoop(0.95, 0.17, 4, 12).rotateX(Math.PI / 2), PAINT.white, { at: [0, 0.4, 0] });
  b.add(new Drum(0.92, 0.92, 0.04, 12), "#5fd6ee", { at: [0, 0.34, 0] });
  b.add(new Ball(0.2, 7, 5), PAINT.mustard, { at: [0.25, 0.48, 0.1] }).add(new Ball(0.13, 7, 5), PAINT.mustard, { at: [0.38, 0.7, 0.14] }).add(new Cone(0.05, 0.12, 5), PAINT.orange, { at: [0.52, 0.69, 0.18], turn: [0, 0, -Math.PI / 2] });
};
const barbie: Bit = (b, _, [one]) => {
  b.box(1.3, 0.35, 0.65, PAINT.navy, { at: [0, 0.95, 0] }).box(1.36, 0.05, 0.71, "#8d97a8", { at: [0, 1.14, 0] });
  both((x) => both((z) => b.box(0.07, 0.8, 0.07, "#8d97a8", { at: [x * 0.55, 0.4, z * 0.25] })));
  for (let i = 0; i < 5; i++) b.add(new Pill(0.055, 0.32, 2, 6).rotateX(Math.PI / 2), "#b9603c", { at: [-0.45 + i * 0.2, 1.21, 0] });
  b.add(new Drum(0.1, 0.1, 0.32, 7), PAINT.red, { at: [0.52, 1.32, 0.15] }).soft(0.8, 0.45, 0.5, one, { at: [1.3, 0.24, 0] }).soft(0.84, 0.13, 0.54, PAINT.white, { at: [1.3, 0.5, 0] });
};
const picnic: Bit = (b) => picnicTable(b);

const EVENTS: Record<Sort, Occasion> = {
  beach: { hours: "daytime", weather: ["sunny", "sunny", "sunny"], arch: boards, bits: [shade, quiver, icecream, castle], apart: 17 },
  rally: { hours: "daytime", weather: ["fog", "rain", "rain", "dust storm", "dust storm", "snow"], arch: logs, bits: [woodpile, marshal, roller, spares], apart: 20 },
  twisty: { hours: "day to night", weather: ["cloudy"], arch: blown(false), bits: [lolly, cones, lolly, totem], apart: 18, tubes: true },
  "flat out": { hours: "night to day", weather: ["sunny", "storm"], arch: truss, bits: [hoarding, pennants, speedo, hoarding, mast], apart: 22 },
  hilly: { hours: "sunrise", weather: ["fog", "fog", "snow"], arch: blown(true), bits: [spotty, camp, cowbell, spotty, cairn], apart: 18 },
  long: { hours: "day to night", weather: ["rain", "cloudy"], arch: bones, bits: [drinks, tally, snooze, picnic], apart: 22 },
  quick: { hours: "daytime", weather: ["sunny", "sunny"], arch: stacks, bits: [bunch, totem, podium], apart: 16 },
  sprint: { hours: "sunset", weather: ["storm", "sunny"], arch: truss, bits: [lights, pennants, speakers, hoarding], apart: 20 },
  "main street": { hours: "night", weather: ["sunny", "sunny", "rain"], arch: balloons, bits: [stall, tub, popcorn, tub], apart: 16, bulbs: ["#ffd98a", "#ffc061", "#ffe9b8"] },
  "back streets": { hours: "sunset", weather: ["sunny", "cloudy"], arch: ladders, bits: [couch, cricket, lemonade, barbie, pool], apart: 17, bulbs: ["#ff7a6b", "#ffd24a", "#6fe08c", "#6cb8ff"] },
};

/** Nothing for towns from before they said what sort of race it was. */
export const occasion = ({ sort }: Pick<TownFile, "sort">): Occasion | undefined => (sort && Object.hasOwn(EVENTS, sort) ? EVENTS[sort] : undefined);

/** What the weather could do: what the place gets, with a nudge towards what suits the race. */
export const weathers = (place: Weather[], file: Pick<TownFile, "sort">): Weather[] => [...place, ...(occasion(file)?.weather ?? []).filter((w) => place.includes(w))];

const SORTS = Object.keys(EVENTS);
const PAIRS: Paints[] = [
  [PAINT.red, PAINT.white], [PAINT.blue, PAINT.white], ["#1f9a5b", PAINT.mustard], [PAINT.orange, PAINT.navy], ["#8b6cf0", PAINT.white],
  [PAINT.teal, PAINT.white], [PAINT.red, PAINT.mustard], ["#f0569a", PAINT.white], [PAINT.navy, PAINT.lemon], ["#4fb83c", PAINT.white],
];

/** The two colours a race is painted in. It goes by the town, and no two sorts of race in one town get the same. */
export function colours({ course, sort }: Pick<TownFile, "course" | "sort">): [string, string] {
  let sum = 0;
  for (const letter of course.name) sum = (sum * 31 + letter.codePointAt(0)!) >>> 0;
  const [one, two] = PAIRS[((sum % PAIRS.length) + Math.max(0, SORTS.indexOf(sort!)) * 3) % PAIRS.length]!;
  return [one, two];
}

/** Puts up the arch that goes with this sort of race. */
export function arch(b: Batch, glow: Batch, { arch }: Occasion, road: Road, s: number, paint: Paints, accent: string): void {
  const [p, post] = [road.at(s), road.edge(s, 1, 1.9)];
  const frame = new THREE.Matrix4().makeRotationY(p.heading - Math.PI / 2).setPosition(toWorld(p.x, p.y, rise(s)));
  b.within(frame, () => glow.within(frame, () => arch(b, Math.hypot(post.x - p.x, post.y - p.y), paint, accent === paint[0] ? PAINT.mustard : accent, glow)));
}

// --- Strings of lights ----------------------------------------------------------------------

/** Zigzags of coloured bulbs over the road, on poles. They're always on, but it's at night you notice. */
export function festoon(b: Batch, road: Road, at: number[], paints: string[]): THREE.Mesh | null {
  const [positions, tints]: [number[], number[]] = [[], []];
  const shape = new THREE.OctahedronGeometry(0.17).toNonIndexed();
  const corners = shape.getAttribute("position");
  const inks = paints.map((p) => new THREE.Color(p));
  for (const [k, s] of at.entries()) {
    const ends = ([1, -1] as const).map((side) => {
      const along = s + side * (k % 2 ? 3.5 : -3.5);
      const p = road.edge(road.wrap(along), side, 1.75);
      const foot = toWorld(p.x, p.y, rise(along));
      b.add(new Drum(0.06, 0.08, 6, 5), PAINT.navy, { at: [foot.x, foot.y + 2.9, foot.z] });
      return foot.setY(foot.y + 5.8);
    }) as [THREE.Vector3, THREE.Vector3];
    const long = ends[0].distanceTo(ends[1]);
    const count = Math.max(6, Math.round(long / 1.05));
    const on = (t: number) => ends[0].clone().lerp(ends[1], t).add(new THREE.Vector3(0, -4 * t * (1 - t) * Math.min(1.1, long * 0.07), 0));
    for (let i = 0; i < count; i++) {
      const [from, to] = [on(i / count), on((i + 1) / count)];
      const ink = inks[i % inks.length]!;
      const bulb = from.clone().lerp(to, 0.5);
      for (let c = 0; c < corners.count; c++) positions.push(bulb.x + corners.getX(c), bulb.y - 0.2 + corners.getY(c) * 1.2, bulb.z + corners.getZ(c)), tints.push(ink.r, ink.g, ink.b);
      // The wire's two thin triangles, so it's all one mesh.
      const flat = [from.x, from.y, from.z, to.x, to.y, to.z, to.x, to.y + 0.05, to.z, from.x, from.y, from.z, to.x, to.y + 0.05, to.z, from.x, from.y + 0.05, from.z];
      positions.push(...flat);
      for (let c = 0; c < 6; c++) tints.push(0.04, 0.05, 0.12);
    }
  }
  if (!positions.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(tints, 3));
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
}

// --- Tube dogs ------------------------------------------------------------------------------

/** The tall floppy ones from outside a car yard, only they're dogs. A fan keeps them up, just about. */
export function tubes(at: THREE.Matrix4[], paint: string) {
  const b = new Batch(41);
  const skin = PAINT.white; // each gets its own colour over the top
  b.soft(0.9, 0.5, 0.9, "#4b5270", { at: [0, 0.25, 0] }, 0.12);
  for (let i = 0; i < 6; i++) b.add(new Drum(0.36, 0.36, 0.82, 8, 2, true), skin, { at: [0, 0.85 + i * 0.8, 0] });
  b.add(new Ball(0.46, 9, 7), skin, { at: [0, 5.6, 0], scale: [1, 1.1, 1] }).add(new Ball(0.26, 8, 6), PAINT.white, { at: [0, 5.45, 0.4] }).add(new Ball(0.1, 6, 4), "#2b2f45", { at: [0, 5.55, 0.65] });
  both((side) => {
    b.add(new Ball(0.09, 6, 4), "#2b2f45", { at: [side * 0.18, 5.78, 0.39] });
    b.add(new Pill(0.15, 0.6, 2, 6), PAINT.navy, { at: [side * 0.5, 5.45, 0], turn: [0, 0, side * 0.35] });
    for (let i = 0; i < 3; i++) b.add(new Drum(0.13, 0.15, 0.62, 6, 1, true), skin, { at: [side * (0.5 + i * 0.42), 4.2 + i * 0.36, 0], turn: [0, 0, side * -0.86] });
  });
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const now = { value: 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.now = now;
    shader.vertexShader = `uniform float now;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
       float tall = max(0.0, position.y - 0.5), beat = now * 3.1 + instanceMatrix[3][0];
       transformed.x += sin(beat - tall * 0.95) * tall * 0.13 + sin(beat * 0.37) * tall * tall * 0.035;
       transformed.z += cos(beat * 0.83 - tall * 0.7) * tall * 0.11;
       transformed.y -= (0.5 + 0.5 * sin(beat * 0.61)) * tall * 0.13;
       transformed.y += abs(position.x) > 0.55 ? sin(beat * 1.7 + sign(position.x)) * (abs(position.x) - 0.45) * 0.9 : 0.0;`,
    );
  };
  const mesh = new THREE.InstancedMesh(b.geometry(), material, at.length);
  const inks = [paint, PAINT.mustard, PAINT.teal, PAINT.pink].map((c) => new THREE.Color(c));
  at.forEach((frame, i) => (mesh.setMatrixAt(i, frame), mesh.setColorAt(i, inks[i % inks.length]!)));
  mesh.frustumCulled = false;
  return { mesh, update: (time: number) => void (now.value = time) };
}
