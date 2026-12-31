// What people have in their gardens: fences, letterboxes, bins, a shed, a clothes line, a boat they
// mean to fix up. Each one is made once in a few colours and stamped out from there, because a
// town has hundreds of them.

import * as THREE from "three";
import type { Fence, Spot, TownFile } from "@beagle/town";
import { TOYS } from "./bay";
import { Batch, PAINT } from "./kit";
import { Ball, Cone, Drum, Hoop, Lump } from "./lowpoly";
import { ground as height } from "./relief";

type Shape = (batch: Batch, tint: number) => void;

const HALF = Math.PI / 2;
const STEEL = "#aeb9cc";
const PANEL = 2.4; // metres of fence in one piece, to follow the hills
const TINTS = 6; // colours each thing comes in

const pick = (list: readonly string[], tint: number) => list[Math.floor(Math.abs(tint) * list.length) % list.length]!;

/** Makes a shape once, then hands out copies of it. */
class Stamps {
  private readonly made = new Map<string, THREE.BufferGeometry>();

  put(batch: Batch, key: string, shape: Shape, tint: number, frame: THREE.Matrix4): void {
    const nth = Math.floor(Math.abs(tint % 1) * TINTS);
    const name = `${key} ${nth}`;
    let geo = this.made.get(name);
    if (!geo) {
      const own = new Batch(nth + 5);
      shape(own, (nth + 0.5) / TINTS);
      this.made.set(name, (geo = own.geometry()));
    }
    batch.give(geo.clone().applyMatrix4(frame));
  }
}

// --- Fences ---------------------------------------------------------------------------------
// One panel each, from x = 0 to PANEL. Thin things are flat cards seen from both sides.

/** An upright with a pointed top, as four triangles and a bit. */
function pale(wide: number, high: number, tip: number): THREE.BufferGeometry {
  const w = wide / 2;
  const front = [-w, 0, 0, w, 0, 0, w, high - tip, 0, -w, 0, 0, w, high - tip, 0, -w, high - tip, 0, -w, high - tip, 0, w, high - tip, 0, 0, high, 0];
  const back: number[] = [];
  for (let i = 0; i < front.length; i += 9) back.push(...front.slice(i, i + 3), ...front.slice(i + 6, i + 9), ...front.slice(i + 3, i + 6));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute([...front, ...back], 3));
  geo.computeVertexNormals();
  return geo;
}

const HEDGES = ["#3f9a48", "#58ab45", "#2f8a55"];
const FENCES: Record<Fence, Shape> = {
  picket(b, tint) {
    const paint = pick([PAINT.white, PAINT.white, "#fff6e0", "#dfeef2"], tint);
    for (let x = 0.15; x < PANEL; x += 0.3) b.add(pale(0.17, 1.05, 0.12), paint, { at: [x, 0.04, 0.05] });
    for (const y of [0.32, 0.78]) b.box(PANEL, 0.09, 0.06, paint, { at: [PANEL / 2, y, 0] });
    b.box(0.13, 1.12, 0.13, paint, { at: [0, 0.56, 0] });
  },
  brick(b, tint) {
    const paint = pick(["#c96f52", "#d9805e", "#b9654c", "#f0d29a"], tint);
    b.box(PANEL + 0.05, 0.75, 0.24, paint, { at: [PANEL / 2, 0.36, 0], skin: "brick" });
    b.box(PANEL + 0.05, 0.09, 0.32, "#f0e4d2", { at: [PANEL / 2, 0.77, 0] });
    b.box(0.4, 1.02, 0.4, paint, { at: [0, 0.5, 0], skin: "brick" });
    b.box(0.5, 0.1, 0.5, "#f0e4d2", { at: [0, 1.05, 0] });
  },
  lace(b, tint) {
    const paint = pick(["#2f3a4d", "#2f3a4d", "#2f5a4a", "#f6f2e8"], tint);
    b.box(PANEL + 0.05, 0.3, 0.26, "#a9a7b2", { at: [PANEL / 2, 0.15, 0] }); // bluestone
    for (let x = 0.12; x < PANEL; x += 0.24) b.add(pale(0.06, 0.95, 0.16), paint, { at: [x, 0.3, 0] });
    for (const y of [0.42, 1.02]) b.box(PANEL, 0.05, 0.05, paint, { at: [PANEL / 2, y, 0] });
    b.box(0.12, 1.15, 0.12, paint, { at: [0, 0.7, 0] });
  },
  mesh(b, tint) {
    // Pipe and wire, with the wire drawn as a few strands.
    const paint = pick(["#c3ccd6", "#c3ccd6", PAINT.white, "#8fb59a"], tint);
    b.add(new Drum(0.035, 0.035, 1.05, 5), paint, { at: [0, 0.52, 0] });
    b.add(new Drum(0.03, 0.03, PANEL, 5), paint, { at: [PANEL / 2, 1.04, 0], turn: [0, 0, HALF] });
    for (const y of [0.15, 0.38, 0.61, 0.84]) b.box(PANEL, 0.018, 0.018, paint, { at: [PANEL / 2, y, 0] });
    for (let x = 0.3; x < PANEL; x += 0.3) b.box(0.018, 0.92, 0.018, paint, { at: [x, 0.52, 0] });
  },
  rail(b) {
    b.box(0.16, 1.15, 0.16, "#b08a68", { at: [0, 0.57, 0], skin: "bark" });
    for (const y of [0.45, 0.92]) b.box(PANEL, 0.13, 0.08, "#c09a76", { at: [PANEL / 2, y, 0.06], turn: [0, 0, 0.012], skin: "bark" });
  },
  hedge(b, tint) {
    const paint = pick(HEDGES, tint);
    b.soft(PANEL + 0.25, 1.1 + tint * 0.4, 0.75, paint, { at: [PANEL / 2, 0.5 + tint * 0.2, 0], skin: "leaf" }, 0.2);
    b.add(new Lump(0.42, 0), paint, { at: [0.7, 0.95 + tint * 0.4, 0.05], scale: [1.5, 0.6, 0.9], skin: "leaf" });
  },
  render(b, tint) {
    const paint = pick([PAINT.white, "#fff3dc", "#ffe6da", "#f6e4c4"], tint);
    b.box(PANEL + 0.05, 1.2, 0.2, paint, { at: [PANEL / 2, 0.58, 0], skin: "plaster" });
    b.box(PANEL + 0.05, 0.1, 0.3, pick(["#d98a5c", "#ffffff"], tint), { at: [PANEL / 2, 1.22, 0] });
  },
  drystone(b, tint) {
    const paint = pick(["#cfc3ae", "#b9b4ae", "#d9c49c"], tint);
    b.box(PANEL + 0.05, 0.8, 0.45, paint, { at: [PANEL / 2, 0.38, 0], skin: "ashlar" });
    for (let i = 0; i < 6; i++) b.add(new Lump(0.21, 0), paint, { at: [0.2 + i * 0.4, 0.82, 0], scale: [1, 0.7, 1.1], turn: [i, i * 2, 0] });
  },
  paling(b, tint) {
    const paint = pick(["#c9a27c", "#b8967a", "#a89a90", "#d2a878"], tint);
    b.box(PANEL + 0.02, 1.65, 0.05, paint, { at: [PANEL / 2, 0.8, 0], skin: "batten" });
    for (let x = 0.4; x < PANEL; x += 0.8) b.box(0.13, 0.12 + ((x * 7) % 1) * 0.06, 0.055, paint, { at: [x, 1.65, 0] }); // a few that were cut long
    b.box(0.1, 1.7, 0.14, "#9a7a60", { at: [0, 0.83, 0] });
  },
  sheet(b, tint) {
    const paint = pick(["#efe3c2", "#9db59c", "#a9bcc6", "#d9a184"], tint);
    b.box(PANEL + 0.02, 1.6, 0.05, paint, { at: [PANEL / 2, 0.8, 0], skin: "metal" });
    b.box(PANEL + 0.02, 0.08, 0.09, paint, { at: [PANEL / 2, 1.62, 0] });
    b.box(0.09, 1.66, 0.09, paint, { at: [0, 0.83, 0] });
  },
  wire(b) {
    b.box(0.13, 1.15, 0.13, "#a89a90", { at: [0, 0.55, 0], turn: [0, 0.3, 0.03], skin: "bark" });
    for (const y of [0.3, 0.62, 0.94]) b.box(PANEL, 0.022, 0.022, "#8e96a4", { at: [PANEL / 2, y, 0] });
  },
};
const SOLID = new Set<Fence>(["brick", "hedge", "render", "drystone", "paling", "sheet"]); // worth seeing from further off

export function fencing(big: Batch, small: Batch, fences: NonNullable<TownFile["fences"]>): void {
  const stamps = new Stamps();
  for (const [of, tint, line] of fences) {
    const shape = FENCES[of];
    if (!shape) continue; // from a newer game than this one
    for (let i = 1; i < line.length; i++) {
      const [[ax, ay], [bx, by]] = [line[i - 1]!, line[i]!];
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / PANEL));
      for (let k = 0; k < n; k++) {
        const [x0, y0, x1, y1] = [k, k + 1].flatMap((j) => [ax + ((bx - ax) * j) / n, ay + ((by - ay) * j) / n]) as [number, number, number, number];
        const [h0, h1] = [height(x0, y0), height(x1, y1)];
        // Leans along the slope and stays upright, as fences do.
        const along = new THREE.Vector3(x1 - x0, h1 - h0, -(y1 - y0)).multiplyScalar(1 / PANEL);
        const flat = Math.hypot(along.x, along.z);
        const frame = new THREE.Matrix4().makeBasis(along, new THREE.Vector3(0, 1, 0), new THREE.Vector3(-along.z / flat, 0, along.x / flat)).setPosition(x0, h0 - 0.04, -y0);
        stamps.put(SOLID.has(of) ? big : small, of, shape, tint, frame);
      }
    }
  }
}

// --- Belongings -----------------------------------------------------------------------------
// Standing on y = 0 with the front to +z, except for the cars, which face +x like the others.

const LIDS = [PAINT.red, PAINT.mustard, "#4fae4a"];
const CLOTHS = [PAINT.white, "#ffd9e2", "#bfe6ff", "#fff0b8", "#cdeed2", PAINT.red];

const wheels = (b: Batch, at: ReadonlyArray<readonly [x: number, z: number]>, r = 0.33) => {
  for (const [x, z] of at) {
    b.add(new Drum(r, r, 0.24, 8), PAINT.rubber, { at: [x, r, z], turn: [HALF, 0, 0] });
    b.add(new Drum(r * 0.5, r * 0.5, 0.26, 6), PAINT.chrome, { at: [x, r, z], turn: [HALF, 0, 0] });
  }
};

const BELONGINGS: Record<string, Shape> = {
  letterbox(b, tint) {
    const paint = pick(TOYS, tint);
    if (tint < 0.35) {
      b.box(0.5, 0.95, 0.42, "#c96f52", { at: [0, 0.47, 0], skin: "brick" });
      b.box(0.58, 0.09, 0.5, "#f0e4d2", { at: [0, 0.99, 0] });
      b.box(0.3, 0.07, 0.02, PAINT.rubber, { at: [0, 0.72, 0.22] });
      return;
    }
    b.box(0.1, 0.95, 0.1, PAINT.timber, { at: [0, 0.47, 0] });
    b.box(0.34, 0.26, 0.5, paint, { at: [0, 1.05, 0] });
    b.add(new Drum(0.17, 0.17, 0.5, 8, 1, false, HALF * 3, Math.PI), paint, { at: [0, 1.18, 0], turn: [HALF, 0, 0] });
    b.box(0.22, 0.05, 0.02, PAINT.rubber, { at: [0, 1.12, 0.26] });
    b.box(0.03, 0.22, 0.12, PAINT.red, { at: [0.19, 1.25, 0.05] });
  },
  wheelie(b, tint) {
    b.box(0.5, 0.82, 0.56, "#3f7d5a", { at: [0, 0.52, 0] });
    b.box(0.6, 0.1, 0.72, pick(LIDS, tint), { at: [0, 0.98, 0.02], turn: [0.07, 0, 0] });
    b.add(new Drum(0.12, 0.12, 0.6, 6), PAINT.rubber, { at: [0, 0.12, -0.28], turn: [0, 0, HALF] });
    b.box(0.5, 0.05, 0.08, "#3f7d5a", { at: [0, 0.92, -0.37] });
  },
  hoist(b, tint) {
    b.add(new Drum(0.05, 0.06, 2, 6), STEEL, { at: [0, 1, 0] });
    for (let i = 0; i < 4; i++) {
      const turn = i * HALF + 0.4;
      b.box(1.9, 0.045, 0.045, STEEL, { at: [Math.cos(turn) * 0.95, 2.02, -Math.sin(turn) * 0.95], turn: [0, turn, 0.05] });
      for (const r of [1, 1.8]) {
        const far = r * Math.SQRT1_2;
        b.box(far * 2, 0.02, 0.02, PAINT.white, { at: [Math.cos(turn + HALF / 2) * far, 2.03, -Math.sin(turn + HALF / 2) * far], turn: [0, turn + HALF / 2 + HALF, 0] });
      }
      if (i === 3 && tint < 0.5) continue; // this side's already in
      const [wide, long] = [0.55 + ((i * 3) % 2) * 0.4, 0.75 + (i % 2) * 0.35];
      const far = 1.8 * Math.SQRT1_2;
      b.box(wide, long, 0.03, CLOTHS[(i + Math.floor(tint * 6)) % CLOTHS.length]!, {
        at: [Math.cos(turn + HALF / 2) * far, 2.02 - long / 2, -Math.sin(turn + HALF / 2) * far],
        turn: [0, turn + HALF / 2 + HALF, 0],
      });
    }
  },
  shed(b, tint) {
    const paint = pick(["#a9bcc6", "#efe3c2", "#8fb59a", "#d9a184", STEEL], tint);
    b.box(2.6, 1.95, 2.2, paint, { at: [0, 0.97, 0], skin: "metal" });
    for (const way of [-1, 1]) b.box(1.45, 0.07, 2.4, "#dfe5ec", { at: [way * 0.68, 2.12, 0], turn: [0, 0, -way * 0.24], skin: "metal" });
    b.box(1.2, 1.65, 0.05, "#dfe5ec", { at: [0, 0.83, 1.12] });
    b.box(0.05, 1.65, 0.07, paint, { at: [0, 0.83, 1.13] });
  },
  trampoline(b, tint) {
    b.add(new Hoop(1.75, 0.09, 4, 12), pick([PAINT.blue, PAINT.teal, PAINT.navy], tint), { at: [0, 0.75, 0], turn: [HALF, 0, 0] });
    b.add(new Drum(1.68, 1.68, 0.03, 12), PAINT.rubber, { at: [0, 0.75, 0] });
    for (let i = 0; i < 6; i++) b.add(new Drum(0.035, 0.035, 2.3, 4), STEEL, { at: [Math.cos(i * 1.047) * 1.78, 1.15, Math.sin(i * 1.047) * 1.78] });
    b.add(new Hoop(1.78, 0.03, 3, 12), STEEL, { at: [0, 2.3, 0], turn: [HALF, 0, 0] });
  },
  rainwater(b, tint) {
    const paint = pick([STEEL, "#efe3c2", "#8fb59a", STEEL], tint);
    b.add(new Drum(1.05, 1.05, 2, 12), paint, { at: [0, 1, 0], skin: "metal" });
    b.add(new Cone(1.12, 0.3, 12), paint, { at: [0, 2.14, 0] });
    b.add(new Drum(0.06, 0.06, 0.3, 5), PAINT.mustard, { at: [0, 0.3, 1.1], turn: [HALF, 0, 0] });
  },
  veggies(b) {
    b.box(2.6, 0.3, 1.3, "#b08a68", { at: [0, 0.15, 0], skin: "plank" });
    b.box(2.4, 0.06, 1.1, "#8a5f45", { at: [0, 0.31, 0] });
    for (let i = 0; i < 10; i++) {
      const [x, z] = [-1 + (i % 5) * 0.5, i < 5 ? -0.28 : 0.28];
      b.add(new Lump(0.17, 0), i % 5 < 3 ? "#6fc24a" : "#3f9a48", { at: [x, 0.42, z], scale: [1, 0.8, 1], skin: "leaf" });
      if (i % 5 === 4) b.add(new Ball(0.08, 6, 4), PAINT.red, { at: [x + 0.12, 0.5, z] });
    }
    for (const x of [0.8, 1.15]) b.box(0.03, 1.1, 0.03, PAINT.timber, { at: [x, 0.8, 0] });
  },
  kennel(b, tint) {
    b.box(0.95, 0.75, 1.1, pick([PAINT.cream, "#d9a184", PAINT.mint], tint), { at: [0, 0.4, 0], skin: "plank" });
    for (const way of [-1, 1]) b.box(0.78, 0.07, 1.3, pick(TOYS, tint), { at: [way * 0.3, 0.98, 0], turn: [0, 0, -way * 0.6] });
    b.add(new Drum(0.27, 0.27, 0.03, 8), PAINT.rubber, { at: [0, 0.42, 0.55], turn: [HALF, 0, 0] });
    b.add(new Drum(0.2, 0.24, 0.13, 8), PAINT.blue, { at: [0.75, 0.07, 0.6] });
  },
  paddlepool(b, tint) {
    b.add(new Hoop(0.95, 0.16, 4, 10), pick(TOYS, tint), { at: [0, 0.16, 0], turn: [HALF, 0, 0] });
    b.add(new Drum(0.92, 0.92, 0.04, 10), "#7fdcf0", { at: [0, 0.2, 0] });
    b.add(new Hoop(0.24, 0.09, 4, 8), PAINT.lemon, { at: [0.3, 0.27, 0.2], turn: [HALF, 0, 0] });
  },
  firewood(b) {
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 6 - row; i++) b.add(new Drum(0.14, 0.14, 0.7, 6), i % 2 ? "#b98154" : "#a86f45", { at: [-0.72 + row * 0.14 + i * 0.29, 0.14 + row * 0.25, 0], turn: [HALF, 0, 0], skin: "bark" });
    }
    b.box(1.8, 0.05, 0.85, "#6f9fc0", { at: [0, 0.86, 0], turn: [0.05, 0, 0.04] }); // an old tarp
  },
  gnome(b, tint) {
    b.add(new Drum(0.14, 0.2, 0.38, 7), pick(TOYS, tint), { at: [0, 0.19, 0] });
    b.add(new Ball(0.15, 7, 5), "#ffd9b8", { at: [0, 0.48, 0] });
    b.add(new Cone(0.13, 0.24, 6), PAINT.white, { at: [0, 0.36, 0.1], turn: [Math.PI, 0, 0] });
    b.add(new Cone(0.17, 0.42, 7), PAINT.red, { at: [0, 0.76, 0] });
  },
  kidsbike(b, tint) {
    // Dropped wherever they got off it.
    const paint = pick(TOYS, tint);
    for (const x of [-0.42, 0.42]) b.add(new Hoop(0.25, 0.045, 4, 10), PAINT.rubber, { at: [x, 0.09, 0], turn: [HALF - 0.12, 0, 0] });
    b.box(0.7, 0.06, 0.06, paint, { at: [0, 0.14, -0.18] });
    b.box(0.45, 0.06, 0.06, paint, { at: [-0.12, 0.13, -0.05], turn: [0, 0.6, 0] });
    b.box(0.06, 0.06, 0.5, PAINT.chrome, { at: [0.34, 0.17, -0.42] });
    b.box(0.24, 0.07, 0.12, PAINT.rubber, { at: [-0.2, 0.15, -0.35] });
  },
  flamingo(b) {
    for (const [x, turn] of [[-0.35, 0.5], [0.35, -0.7]] as const) {
      b.within({ at: [x, 0, 0], turn: [0, turn, 0] }, () => {
        b.box(0.03, 0.55, 0.03, PAINT.rubber, { at: [0, 0.27, 0] });
        b.add(new Lump(0.2, 0), PAINT.pink, { at: [0, 0.65, 0], scale: [0.7, 0.75, 1.3] });
        b.box(0.07, 0.42, 0.07, PAINT.pink, { at: [0, 0.88, 0.22], turn: [0.25, 0, 0] });
        b.box(0.09, 0.1, 0.22, PAINT.pink, { at: [0, 1.08, 0.32], turn: [0.4, 0, 0] });
      });
    }
  },
  birdbath(b) {
    b.add(new Drum(0.12, 0.24, 0.7, 7), "#e6dfd2", { at: [0, 0.35, 0] });
    b.add(new Drum(0.46, 0.24, 0.16, 9), "#e6dfd2", { at: [0, 0.76, 0] });
    b.add(new Drum(0.38, 0.38, 0.03, 9), "#7fdcf0", { at: [0, 0.84, 0] });
  },
  tyreswan(b) {
    // An old tyre, cut and painted. There was one in every street.
    b.add(new Hoop(0.36, 0.13, 4, 10, Math.PI * 1.4), PAINT.white, { at: [0, 0.32, 0], turn: [0, HALF, -0.6] });
    b.box(0.11, 0.62, 0.11, PAINT.white, { at: [0, 0.78, 0.42], turn: [-0.2, 0, 0] });
    b.box(0.13, 0.13, 0.26, PAINT.white, { at: [0, 1.08, 0.46] });
    b.box(0.09, 0.07, 0.16, PAINT.orange, { at: [0, 1.05, 0.64] });
    b.add(new Lump(0.26, 0), "#58ab45", { at: [0, 0.4, 0], skin: "leaf" });
  },
  ute(b, tint) {
    const paint = pick([PAINT.white, "#d9483b", "#e8d9b0", PAINT.white, "#5f8fb8", "#7b8a72"], tint);
    wheels(b, [[-1.5, 0.82], [1.5, 0.82], [-1.5, -0.82], [1.5, -0.82]], 0.38);
    b.soft(4.9, 0.55, 1.85, paint, { at: [0, 0.78, 0], skin: "duco" }, 0.16);
    b.soft(1.75, 0.75, 1.65, paint, { at: [0.35, 1.35, 0], skin: "duco" }, 0.22);
    b.box(1.35, 0.46, 1.69, PAINT.white, { at: [0.35, 1.4, 0], skin: "glass" });
    b.box(1.82, 0.46, 1.4, PAINT.white, { at: [0.38, 1.4, 0], skin: "glass" });
    // The tray, and whatever was left in it.
    b.box(2, 0.1, 1.95, STEEL, { at: [-1.6, 1.02, 0] });
    for (const z of [-0.95, 0.95]) b.box(2, 0.34, 0.06, STEEL, { at: [-1.6, 1.22, z] });
    b.box(0.06, 0.34, 1.95, STEEL, { at: [-2.58, 1.22, 0] });
    b.box(0.06, 0.95, 1.7, PAINT.rubber, { at: [-0.64, 1.5, 0] });
    if (tint > 0.5) b.box(0.8, 0.5, 1.2, "#6fc24a", { at: [-1.7, 1.3, 0] }); // mown
    else b.add(new Drum(0.22, 0.22, 0.75, 8), PAINT.blue, { at: [-1.2, 1.45, 0.4] });
    for (const z of [-0.65, 0.65]) b.box(0.06, 0.16, 0.36, PAINT.lemon, { at: [2.45, 0.88, z] });
    for (const y of [0.55, 0.85]) b.box(0.07, 0.07, 1.6, PAINT.chrome, { at: [2.5, y, 0] });
  },
  caravan(b, tint) {
    wheels(b, [[-0.4, 1], [0.4, 1], [-0.4, -1], [0.4, -1]], 0.32);
    b.soft(4.4, 1.85, 2.1, PAINT.cream, { at: [0, 1.4, 0], skin: "metal" }, 0.4);
    b.box(4.42, 0.32, 2.14, pick([PAINT.teal, PAINT.orange, PAINT.blue], tint), { at: [0, 1.05, 0] });
    for (const z of [-1.07, 1.07]) for (const x of [-1.2, 0.5]) b.box(0.95, 0.55, 0.04, PAINT.white, { at: [x, 1.72, z], skin: "glass" });
    b.box(1.3, 0.1, 0.12, STEEL, { at: [2.7, 0.55, 0] });
    b.box(0.35, 0.35, 0.35, STEEL, { at: [2.4, 0.8, 0] });
  },
  tinny(b, tint) {
    wheels(b, [[-0.6, 0.85], [-0.6, -0.85]], 0.28);
    b.box(4.4, 0.08, 0.1, STEEL, { at: [0.6, 0.45, 0] });
    b.box(3, 0.5, 1.5, STEEL, { at: [-0.3, 0.85, 0], skin: "metal" });
    b.add(new Cone(0.75, 1.3, 4), STEEL, { at: [1.75, 0.86, 0], turn: [0, 0, -HALF], scale: [0.48, 1, 1.4] });
    b.box(3, 0.12, 1.62, pick(TOYS, tint), { at: [-0.3, 1.12, 0] });
    b.box(2.7, 0.06, 1.2, "#8a93a4", { at: [-0.3, 1.18, 0] });
    for (const x of [-0.9, 0.4]) b.box(0.3, 0.08, 1.4, PAINT.white, { at: [x, 1.24, 0] });
    b.box(0.35, 0.6, 0.35, PAINT.rubber, { at: [-1.95, 1.4, 0] });
    b.box(0.12, 0.7, 0.14, PAINT.rubber, { at: [-1.98, 0.85, 0] });
  },
};

export function belongings(small: Batch, things: (kind: string) => Spot[]): void {
  const stamps = new Stamps();
  for (const [kind, shape] of Object.entries(BELONGINGS)) {
    for (const [x, y, turn, scale, tint] of things(kind)) {
      stamps.put(small, kind, shape, tint, new THREE.Matrix4().makeRotationY(turn).scale(new THREE.Vector3(scale, scale, scale)).setPosition(x, height(x, y), -y));
    }
  }
}
