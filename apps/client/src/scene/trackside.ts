// What's along the sides of the lap: which fence, what's under it, and everything somebody has put
// out for the race. It goes by what is beside the road there, so no two towns have the same edges.

import * as THREE from "three";
import type { Road } from "@beagle/kart";
import type { Environment, TownFile } from "@beagle/town";
import { colours, festoon, occasion, tubes } from "./events";
import { Batch, PAINT, besideRoad, toWorld } from "./kit";
import { Ball, Cone, Drum } from "./lowpoly";
import { rise } from "./relief";
import type { Bay } from "./street";
import { feather, onSand, patrol, rack } from "./surf";

/** What there is just over the fence. */
export type Beside = "water" | "shops" | "homes" | "bush" | "open";
export type Sides = (s: number, side: 1 | -1) => Beside;

const STEP = 4;
const TREES = /gum|forest|wattle|banksia|mulga|birch|fir|oak|pine|treefern|fig|olive/;

/** Looks over the fence every few metres, and evens it out so it doesn't chop and change. */
export function surroundings(road: Road, file: TownFile, bay: Bay): Sides {
  const count = Math.ceil(road.length / STEP);
  const cell = 24;
  const grid = new Map<string, Array<[x: number, y: number, r: number, what: Beside]>>();
  const put = (x: number, y: number, r: number, what: Beside) => {
    const key = `${Math.floor(x / cell)} ${Math.floor(y / cell)}`;
    grid.set(key, [...(grid.get(key) ?? []), [x, y, r, what]]);
  };
  for (const { kind, parts } of file.buildings) {
    if (kind === "shed" || kind === "garage") continue;
    for (const [x, y, w, d] of parts) put(x, y, Math.min(w, d) / 2, kind === "house" || kind === "flats" ? "homes" : "shops");
  }
  for (const [kind, spots] of Object.entries(file.things)) if (TREES.test(kind)) for (const [x, y] of spots) put(x, y, 0, "bush");

  const seen = ([1, -1] as const).map((side) =>
    Array.from({ length: count }, (_, i): Beside => {
      const { x, y } = road.edge(i * STEP, side, 9);
      let [trees, near, what] = [0, 26, "open" as Beside];
      for (let a = -2; a <= 2; a++) {
        for (let b = -2; b <= 2; b++) {
          for (const [px, py, r, is] of grid.get(`${Math.floor(x / cell) + a} ${Math.floor(y / cell) + b}`) ?? []) {
            const away = Math.hypot(px - x, py - y) - r;
            if (is === "bush") trees += Number(away < 13);
            else if (away < near) [near, what] = [away, is];
          }
        }
      }
      return trees > 4 && near > 9 ? "bush" : what;
    }),
  );
  const even = seen.map((list) =>
    list.map((_, i) => {
      const votes = new Map<Beside, number>();
      for (let d = -5; d <= 5; d++) {
        const is = list[road.course.closed ? (i + d + count) % count : Math.min(count - 1, Math.max(0, i + d))]!;
        votes.set(is, (votes.get(is) ?? 0) + 1);
      }
      return [...votes].sort((a, b) => b[1] - a[1])[0]![0];
    }),
  );
  return (s, side) => (bay(s, side) ? "water" : even[side > 0 ? 0 : 1]![road.among(s, count)[0]]!);
}

// --- Fences ---------------------------------------------------------------------------------

export type Rail = "timber" | "white" | "steel" | "rope" | "yard" | "wall" | "stone" | "crowd" | "snowy" | "cane" | "tyres";

const RAILS: Record<Environment, Record<Exclude<Beside, "water">, Rail>> = {
  coast: { shops: "crowd", homes: "timber", bush: "steel", open: "rope" },
  bush: { shops: "crowd", homes: "timber", bush: "steel", open: "steel" },
  outback: { shops: "crowd", homes: "yard", bush: "yard", open: "yard" },
  desert: { shops: "crowd", homes: "wall", bush: "yard", open: "yard" },
  tropics: { shops: "crowd", homes: "rope", bush: "cane", open: "cane" },
  sunny: { shops: "wall", homes: "wall", bush: "stone", open: "stone" },
  green: { shops: "crowd", homes: "stone", bush: "stone", open: "stone" },
  snow: { shops: "crowd", homes: "snowy", bush: "snowy", open: "snowy" },
};

export const railOf = (environment: Environment, beside: Beside): Rail => (beside === "water" ? "white" : RAILS[environment][beside]);

export const LONG = 3; // metres of fence in one piece

/** One piece, from x = 0 to LONG with the road on the +z side if `face` is 1. `n` counts along. */
type Panel = (b: Batch, n: number, face: 1 | -1, paint: readonly [string, string], last: boolean) => void;

const bar = (b: Batch, r: number, y: number, paint: string, skin?: "plank" | "bark" | "metal", z = 0) =>
  b.add(new Drum(r, r, LONG + 0.05, 5, 1, true).rotateZ(Math.PI / 2), paint, { at: [LONG / 2, y, z], skin });

export const PANELS: Record<Rail, Panel> = {
  timber(b, _, __, ___, last) {
    b.add(new Drum(0.15, 0.17, 1, 6, 1, true), PAINT.timberDark, { at: [0, 0.45, 0], skin: "plank" });
    b.add(new Ball(0.22, 7, 4), PAINT.mustard, { at: [0, 1.02, 0] });
    if (!last) for (const y of [0.4, 0.78]) bar(b, 0.14, y, PAINT.timber, "plank");
  },
  white(b, _, __, ___, last) {
    b.add(new Drum(0.15, 0.17, 1, 6, 1, true), PAINT.white, { at: [0, 0.45, 0] });
    b.add(new Ball(0.22, 7, 4), PAINT.blue, { at: [0, 1.02, 0] });
    if (!last) for (const y of [0.36, 0.76]) bar(b, 0.09, y, PAINT.white);
  },
  /** The rail beside a highway, folded so it has a dent along the middle. */
  steel(b, n, face, _, last) {
    b.box(0.13, 0.95, 0.16, "#8d97a8", { at: [0, 0.4, -0.12 * face] });
    b.box(0.1, 0.12, 0.03, n % 2 ? PAINT.red : PAINT.white, { at: [0, 0.94, 0.02 * face] });
    if (last) return;
    for (const [y, paint] of [[0.48, "#dfe5ee"], [0.76, "#f1f5fb"]] as const) b.add(new Drum(0.13, 0.13, LONG + 0.06, 6, 1, true).rotateZ(Math.PI / 2), paint, { at: [LONG / 2, y, 0.02 * face], scale: [1, 1, 0.55], skin: "metal" });
    b.box(LONG + 0.05, 0.16, 0.06, "#a3adbd", { at: [LONG / 2, 0.62, 0], skin: "metal" });
  },
  /** Bollards with a fat rope slung between them. */
  rope(b, _, __, [one], last) {
    b.add(new Drum(0.19, 0.23, 0.95, 7), "#e9cda4", { at: [0, 0.42, 0], skin: "bark" });
    b.add(new Drum(0.21, 0.21, 0.16, 7), one, { at: [0, 0.8, 0] });
    if (last) return;
    for (const [low, high] of [[0.3, 0.42], [0.62, 0.78]] as const) {
      for (const [x0, y0, x1, y1] of [[0, high, 1, low], [1, low, 2, low], [2, low, LONG, high]] as const) {
        b.add(new Drum(0.075, 0.075, Math.hypot(x1 - x0, y1 - y0) + 0.05, 5, 1, true).rotateZ(Math.PI / 2), "#fff3d8", { at: [(x0 + x1) / 2, (y0 + y1) / 2, 0], turn: [0, 0, Math.atan2(y1 - y0, x1 - x0)] });
      }
    }
  },
  /** Cattle yards: rusty pipe, and plenty of it. */
  yard(b, n, _, __, last) {
    b.add(new Drum(0.11, 0.11, 1.35, 6), "#a5593c", { at: [0, 0.6, 0], skin: "metal" });
    b.add(new Ball(0.13, 6, 4), n % 3 ? "#c4714c" : PAINT.white, { at: [0, 1.3, 0] });
    if (!last) for (const y of [0.32, 0.68, 1.04]) bar(b, 0.07, y, "#c4714c", "metal");
  },
  wall(b, n, _, __, last) {
    if (n % 4 === 0) b.box(0.5, 1.12, 0.5, "#fffaf0", { at: [0, 0.48, 0], skin: "plaster" }).add(new Cone(0.4, 0.26, 4), "#e08a5c", { at: [0, 1.16, 0], turn: [0, Math.PI / 4, 0] });
    if (last) return;
    b.box(LONG + 0.04, 0.85, 0.32, "#fff6e6", { at: [LONG / 2, 0.35, 0], skin: "plaster" });
    b.box(LONG + 0.04, 0.09, 0.44, "#e5956a", { at: [LONG / 2, 0.82, 0] });
  },
  stone(b, n, _, __, last) {
    if (last) return;
    b.box(LONG + 0.05, 0.8, 0.42, "#c3c0b8", { at: [LONG / 2, 0.32, 0], skin: "rock" });
    for (let i = 0; i < 6; i++) b.box(0.42, 0.24 + ((i + n) % 3) * 0.05, 0.4, ["#d2cec4", "#b4b2ae", "#c9c2b4"][(i + n) % 3]!, { at: [0.25 + i * 0.5, 0.8, 0], turn: [0, 0, 0.1 - ((i * 7 + n) % 5) * 0.05], skin: "rock" });
  },
  /** What the council puts out for a street race, with some of it dressed up. */
  crowd(b, n, face, [one, two], last) {
    b.box(0.07, 1.1, 0.07, "#c9d2e0", { at: [0.04, 0.52, 0] });
    b.box(0.09, 0.05, 0.6, "#a3adbd", { at: [0.04, 0.03, 0] });
    if (last) return;
    b.box(0.07, 1.1, 0.07, "#c9d2e0", { at: [LONG - 0.08, 0.52, 0] });
    for (const y of [0.2, 1.06]) b.box(LONG - 0.1, 0.07, 0.07, "#dfe6f0", { at: [LONG / 2, y, 0] });
    if (n % 6 < 3) {
      const paint = n % 2 ? one : two;
      b.box(LONG - 0.16, 0.78, 0.05, paint, { at: [LONG / 2, 0.63, 0.05 * face] });
      paw(b, paint === PAINT.white ? one : PAINT.white, [LONG / 2, 0.58, 0.085 * face], 0.62);
      return;
    }
    for (let x = 0.3; x < LONG - 0.15; x += 0.3) b.box(0.035, 0.84, 0.035, "#c9d2e0", { at: [x, 0.63, 0] });
  },
  snowy(b, n, _, __, last) {
    b.add(new Drum(0.15, 0.17, 1, 6, 1, true), "#8a5f48", { at: [0, 0.45, 0], skin: "bark" });
    b.add(new Ball(0.27, 7, 4), "#ffffff", { at: [0, 1.0, 0], scale: [1, 0.7, 1] });
    if (n % 4 === 0) b.add(new Drum(0.05, 0.05, 2.3, 5), PAINT.orange, { at: [0.25, 1.1, 0] }); // so the plough can find it
    if (last) return;
    for (const y of [0.4, 0.76]) bar(b, 0.12, y, "#a3725a", "plank");
    b.box(LONG, 0.1, 0.24, "#ffffff", { at: [LONG / 2, 0.89, 0] });
  },
  /** Bamboo, tied in crosses. */
  cane(b, n, _, [one], last) {
    const poles = ["#d9c46a", "#c4bb58", "#e6d27c"];
    b.add(new Drum(0.11, 0.12, 1.25, 6), poles[n % 3]!, { at: [0, 0.55, 0] });
    b.add(new Drum(0.14, 0.14, 0.12, 6), one, { at: [0, 0.98, 0] });
    if (last) return;
    bar(b, 0.085, 0.98, poles[(n + 1) % 3]!);
    bar(b, 0.07, 0.2, poles[(n + 2) % 3]!);
    for (const way of [1, -1]) b.add(new Drum(0.055, 0.055, 1.68, 5, 1, true).rotateZ(Math.PI / 2), poles[1]!, { at: [LONG / 2, 0.58, 0.04 * way], turn: [0, 0, way * 0.5], scale: [1.02, 1, 1] });
    b.add(new Ball(0.11, 6, 4), "#9a7a4c", { at: [LONG / 2, 0.58, 0] });
  },
  /** Stacks of old ones round the outside of a bend, painted so you can't say you didn't see them. */
  tyres(b, n, _, [one, two], last) {
    if (last) return;
    for (let i = 0; i < 4; i++) {
      const paint = [one, two][(i + n * 4) >> 1 & 1]!;
      const x = (i + 0.5) * (LONG / 4);
      for (const [k, y] of [0.13, 0.41, 0.69].entries()) b.add(new Drum(0.38, 0.38, 0.25, 9, 1, true), k === 1 ? PAINT.rubber : paint, { at: [x + (k - 1) * 0.02, y, 0] });
      b.add(new Drum(0.36, 0.38, 0.05, 9), paint, { at: [x + 0.02, 0.84, 0] });
      b.add(new Drum(0.18, 0.18, 0.02, 7), PAINT.rubber, { at: [x + 0.02, 0.875, 0] });
    }
  },
};

/** A paw print lying flat against something that faces +z. */
function paw(b: Batch, paint: string, [x, y, z]: readonly [number, number, number], size: number): void {
  const blob = (dx: number, dy: number, r: number) => b.add(new Drum(r * size, r * size, 0.03, 7).rotateX(Math.PI / 2), paint, { at: [x + dx * size, y + dy * size, z] });
  blob(0, -0.12, 0.3);
  for (const [dx, dy] of [[-0.38, 0.2], [-0.14, 0.4], [0.14, 0.4], [0.38, 0.2]] as const) blob(dx, dy, 0.13);
}

// --- Bends ----------------------------------------------------------------------------------

/** The middle of a tight corner and which way it goes: above 0 is left. */
export interface Bend {
  s: number;
  turn: number;
}

/** The tight corners, tightest first. */
export function bends(road: Road): Bend[] {
  const turns = Array.from({ length: Math.floor(road.length / STEP) }, (_, i) => {
    const d = road.at(i * STEP + 11).heading - road.at(i * STEP - 11).heading;
    return { s: i * STEP, turn: Math.atan2(Math.sin(d), Math.cos(d)) };
  });
  const out: Bend[] = [];
  for (const bend of turns.sort((a, b) => Math.abs(b.turn) - Math.abs(a.turn))) {
    if (Math.abs(bend.turn) < 0.6) break;
    if (out.every((c) => Math.abs(road.between(c.s, bend.s)) > 30)) out.push(bend);
  }
  return out;
}

const outside = ({ turn }: Bend): 1 | -1 => (turn > 0 ? -1 : 1);

/** Whether this bit of fence is where people miss the corner. */
export const missed = (road: Road, corners: Bend[]) => (s: number, side: 1 | -1) =>
  corners.some((bend) => {
    const past = road.between(bend.s, s);
    return side === outside(bend) && past > -11 && past < 19;
  });

/** Boards, cones, flags and bales, and whatever else people have put out for this sort of race. `glow` is for lamps, `free` says if there's room on the ground, `busy` if something's on the fence there. */
export function props(road: Road, file: TownFile, corners: Bend[], glow: Batch, free: (x: number, y: number, r: number) => boolean, busy: (s: number, side: number) => boolean, bay: Bay = () => false) {
  const b = new Batch(37);
  const [one, two] = colours(file);
  const placed: Array<[x: number, y: number, r: number]> = [];
  const half = (s: number) => road.at(s).width / 2;
  const sand = onSand(file);
  const crowded = (s: number, side: number) => file.crowds.some(([at, on, count]) => on === side && Math.abs(road.between(at, s)) < count * 1.2 + 1.5);
  /** Puts something `out` metres off the edge if there's room for it. The fence is at 1.3, and dirt's rough is added on. */
  const stand = (s: number, side: 1 | -1, out: number, r: number, build: (frame: THREE.Matrix4) => void, among = false): boolean => {
    const at = road.wrap(s);
    if (!road.course.closed && (s < 0 || s > road.length)) return false;
    const p = road.edge(at, side, out);
    if (busy(at, side) || (!among && crowded(at, side)) || !free(p.x, p.y, r) || road.rings.some((ring) => Math.hypot(ring.x - p.x, ring.y - p.y) < ring.outer + 3)) return false;
    // Not on some other part of the lap that comes back past here.
    if (road.gap(p.x, p.y) < out - 1) return false;
    const frame = besideRoad(road, at, side * (half(at) + out));
    b.within(frame, () => glow.within(frame, () => build(frame)));
    placed.push([p.x, p.y, r]);
    return true;
  };
  const post = (x: number, high: number, paint: string = PAINT.white) => b.add(new Drum(0.06, 0.07, high, 6), paint, { at: [x, high / 2 - 0.1, -0.08] });

  for (const bend of corners) {
    const out = outside(bend);
    const soft = road.isSoft(bend.s);
    // Big arrows, turned to whoever's coming.
    for (const past of [-3, 5, 13]) {
      const [s, behind] = [bend.s + past, crowded(road.wrap(bend.s + past), out)];
      const build = () =>
        b.within({ at: [0, behind ? 1.15 : 0, 0], turn: [0, -out * 0.55, 0] }, () => {
          for (const x of [-0.8, 0.8]) b.add(new Drum(0.06, 0.07, behind ? 3.2 : 1.9, 6), PAINT.white, { at: [x, behind ? 0.2 : 0.75, -0.08] });
          b.box(2.5, 1.05, 0.08, one, { at: [0, 1.62, 0] });
          b.box(2.62, 1.17, 0.05, PAINT.white, { at: [0, 1.62, -0.03] });
          for (const x of [-0.72, 0, 0.72]) for (const up of [1, -1]) b.box(0.62, 0.2, 0.04, two, { at: [x, 1.62 + up * 0.19, 0.05], turn: [0, 0, -out * up * 0.72] });
        });
      stand(s, out, behind ? 3.8 : 2.3, 0.7, build, true); // over the heads of anyone watching
    }
    // Three paws, two paws, one paw, brake.
    for (const paws of [3, 2, 1]) {
      const s = bend.s - 13 - paws * 11;
      if (corners.some((other) => other !== bend && Math.abs(road.between(other.s, road.wrap(s))) < 14)) continue;
      stand(s, out, 2.1, 0.5, () =>
        b.within({ turn: [0, -out * 0.7, 0] }, () => {
          post(0, 1.2);
          b.box(0.74, 0.3 + paws * 0.5, 0.07, PAINT.white, { at: [0, 1.1 + paws * 0.25, 0] });
          for (let i = 0; i < paws; i++) paw(b, one, [0, 1.24 + i * 0.5, 0.045], 0.46);
        }),
      );
    }
    // Somebody to wave at you on the way out.
    stand(bend.s + 22, out, 1.9, 0.4, () => {
      post(0, 3.1);
      for (const [i, [x, y]] of [[0.35, 2.75], [0.35, 2.3], [1.05, 2.7], [1.05, 2.25], [1.75, 2.62], [1.75, 2.17]].entries()) b.box(0.71, 0.46, 0.03, (i + (i >> 1)) % 2 ? "#3b4668" : PAINT.white, { at: [x!, y!, i < 2 ? 0 : i < 4 ? 0.07 : -0.03], turn: [0, i < 2 ? -0.2 : i < 4 ? 0.15 : 0.25, 0] });
    });
    if (soft && sand(bend.s)) {
      for (let i = -4; i <= 6; i++) stand(bend.s + i * 1.6, out, 1.5, 0.4, () => rack(b, i + 4, [one, two]), true);
    } else if (soft) {
      // Bales along the outside of the dirt, stacked like bricks.
      for (let i = -3; i <= 5; i++) {
        const s = bend.s + i * 1.9;
        stand(s, out, 1.4, 0.5, () => {
          for (const y of i % 2 ? [0.4] : [0.4, 1.15]) {
            b.soft(1.6, 0.75, 0.85, y > 1 ? "#ffdf7a" : "#f3cd62", { at: [0, y, 0], turn: [0, i * 0.13, 0] }, 0.1);
            for (const x of [-0.4, 0.4]) b.box(0.05, 0.78, 0.88, one, { at: [x, y, 0], turn: [0, i * 0.13, 0] });
          }
        }, true);
      }
    } else {
      // Little cones on the inside, where everyone cuts it.
      for (const past of [-5, -2, 1, 4]) {
        stand(bend.s + past, out === 1 ? -1 : 1, 0.8, 0, () => {
          b.box(0.42, 0.06, 0.42, PAINT.orange, { at: [0, 0.18, 0] });
          b.add(new Cone(0.17, 0.62, 7), PAINT.orange, { at: [0, 0.5, 0] });
          b.add(new Drum(0.075, 0.115, 0.15, 7), PAINT.white, { at: [0, 0.52, 0], scale: 1.08 });
        });
      }
    }
  }
  // Down on the sand there's nothing to say where the edge is, so there's a flag every so often: ours up the beach, and the lifesavers' by the water.
  for (let s = 0; s < road.length; s += 16) {
    if (![-6, 0, 6].every((d) => sand(road.wrap(s + d))) || road.at(s).width < 9) continue;
    for (const side of [1, -1] as const) stand(s, side, 1.5, 0.3, () => (bay(s, side) ? patrol(b) : feather(b, one, two)));
  }
  // Bendy flags either side of a mound, so you know where to aim.
  for (const [s, what] of file.bumps ?? []) {
    if (what !== "mound") continue;
    for (const side of [1, -1] as const) {
      const p = road.edge(s - 4, side, 1.7);
      b.within({ at: toWorld(p.x, p.y, rise(s - 4)).toArray() as [number, number, number], turn: [0, p.heading, 0] }, () => {
        b.add(new Drum(0.03, 0.05, 2.6, 5), PAINT.white, { at: [0, 1.3, 0] });
        b.add(new Cone(0.42, 1.15, 3), side > 0 ? one : two === PAINT.white ? one : two, { at: [0.55, 2.2, 0], turn: [0, 0, -Math.PI / 2], scale: [1, 1, 0.08] });
      });
    }
  }

  // What people have brought along. It keeps off the outside of the corners, which have enough going on.
  const event = occasion(file);
  if (!event) return { stands: b.blocks(75), lights: null, floppy: null };
  const start = road.course.gates[0]!;
  const corner = (s: number, side: number) => corners.some((bend) => side === outside(bend) && Math.abs(road.between(bend.s - 12, s)) < 38);
  const bits: Array<(frame: THREE.Matrix4, n: number) => void> = event.bits.map((bit) => (_, n) => bit(b, n, [one, two], glow));
  const fans: THREE.Matrix4[] = [];
  if (event.tubes) bits.splice(2, 0, (frame) => fans.push(frame));
  const strung: number[] = [];
  let [n, next] = [0, 9];
  for (let s = next; s < road.length - 8; s += 2) {
    if (s < next) continue;
    const at = road.wrap(start + s);
    if (event.bulbs && n % 2 && (strung.length === 0 || s - strung.at(-1)! > 30) && ([1, -1] as const).every((side) => !busy(at, side) && !busy(road.wrap(at + 3), side) && !busy(road.wrap(at - 3), side)) && road.rings.every((ring) => Math.abs(road.between(ring.from + ring.span / 2, at)) > ring.span / 2 + 8)) strung.push(s);
    const side = ([1, -1] as const).map((k) => (n % 2 ? k : -k) as 1 | -1).find((side) => {
      if (corner(at, side)) return false;
      const { x, y } = road.edge(at, side, 3);
      if (placed.some(([a, c, r]) => Math.hypot(a - x, c - y) < r + 1.5)) return false;
      return stand(at, side, 3, 1.15, (frame) => bits[n % bits.length]!(frame, Math.floor(n / bits.length)));
    });
    if (!side) continue;
    n++;
    next = s + event.apart;
  }
  const lights = event.bulbs ? festoon(b, road, strung.map((s) => road.wrap(start + s)), event.bulbs) : null;
  return { stands: b.blocks(75), lights, floppy: fans.length ? tubes(fans, one) : null };
}
