// The ways underground: a ramp down out of the lap, a hole in a wall, and whatever's down there.
// Storm drains in town, old mines out west, caves up north and ice in the mountains. The race says
// when something falls or squirts (`goingOff`), and this only shows it.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { goingOff, perils, type Peril, type Road, type Way } from "@beagle/kart";
import { CUT, type TownFile } from "@beagle/town";
import { Batch, PAINT, seeded } from "./kit";
import type { Look } from "./looks";
import { Drum, Lump } from "./lowpoly";
import { ground, rise } from "./relief";
import { FACES, SIDES, beam, drop, edge, loft, ours, portal, steps, type Coat, type Corner, type Run } from "./spans";

type Kind = Exclude<Way["kind"], "street">;

const WALL = 1.35; // from the road to the wall
const [SPRING, CROWN] = [2.2, 4.3]; // where the walls start to lean in, and the top
const SEEN = 75; // metres away that anything moving down there starts being drawn

interface Style {
  wall: Coat;
  trim: string;
  floor: Coat;
  rough: number; // metres the walls go in and out
  light: string;
}
const STYLES: Record<Kind, Style> = {
  drain: { ...FACES.concrete, floor: ["#b9bfcc", "concrete"], rough: 0, light: "#ffe7a0" },
  mine: { wall: ["#b98a68", "rock"], trim: PAINT.timber, floor: ["#c79f74", "sand"], rough: 0.5, light: "#ffc46b" },
  cave: { wall: ["#d9c6a4", "rock"], trim: "#efe0c2", floor: ["#c9b490", "sand"], rough: 0.8, light: "#7df5e4" },
  ice: { wall: ["#a9dcf7", "rock"], trim: "#eefaff", floor: ["#d7f0fb", "plain"], rough: 0.6, light: "#9fe6ff" },
};

const tunnels = (road: Road) => road.forks.filter((w): w is Way & { kind: Kind } => w.kind !== "street");

/** The parts of a fork that are out in the open. */
export const outside = ({ kind, road, apart: [a, b] }: Way): Array<[from: number, to: number]> =>
  kind === "street" ? [[0, road.length]] : [[0, a + CUT + 2], [b - CUT - 2, road.length]];

/** Cuts the ramps out of the picture of the ground, which is where you can see through it. Says if there were any. */
export function dig(canvas: HTMLCanvasElement, road: Road, [west, , , north]: TownFile["box"], sharp: number): boolean {
  const g = canvas.getContext("2d")!;
  g.setTransform(sharp, 0, 0, -sharp, -west * sharp, north * sharp);
  g.globalCompositeOperation = "destination-out";
  for (const { road: own, apart: [a, b] } of tunnels(road)) {
    for (const [from, to] of [[a, a + CUT + 0.3], [b - CUT - 0.3, b]] as const) {
      const under = steps(from, to, 1).filter((d) => {
        const across = [own.at(d), own.edge(d, 1, WALL), own.edge(d, -1, WALL)]; // a bank can lean in from one side
        return across.some(({ x, y }) => ground(x, y) > rise(d, own) - 0.05);
      });
      const rim = [...under.map((d) => own.edge(d, 1, WALL + 0.1)), ...under.reverse().map((d) => own.edge(d, -1, WALL + 0.1))];
      g.beginPath();
      rim.forEach(({ x, y }, i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.fill();
    }
  }
  return tunnels(road).length > 0;
}

export interface Shortcuts {
  root: THREE.Group;
  /** Whether a tunnel goes under a building. */
  beneath(building: TownFile["buildings"][number]): boolean;
  /** `tick` is the race's own. */
  update(tick: number, eye: THREE.Vector3): void;
}

/** Everything that stands still goes in with the rest of the town. */
export function shortcuts(big: Batch, road: Road, { rock }: Look): Shortcuts {
  const root = new THREE.Group();
  const shown: Array<(tick: number, eye: THREE.Vector3) => void> = [];
  for (const way of tunnels(road)) {
    const { kind, road: own, apart: [a, b] } = way;
    const style = STYLES[kind];
    const run = ours(own, 0);
    const random = seeded(Math.round(way.from) * 7 + 3);
    const [into, out] = [a + CUT, b - CUT];
    const bright = new Bright(5);

    const sheet = (from: number, to: number, reach: number, up: number, coat: Coat) =>
      loft(big, steps(from, to, 2).map((d) => ([[-1, reach, up], [1, reach, up]] as Corner[]).map((c) => run.at(d, c))), coat, false);
    sheet(a - 1, b + 1, WALL + 0.1, 0.02, style.floor);
    for (const [from, to] of [[a + 0.8, into], [out, b - 0.8]] as const) ramp(big, run, from, to, style);
    for (const [d, turn] of [[into, -1], [out, 1]] as const) {
      const p = own.at(d);
      const half = p.width / 2;
      const high = Math.max(5.6, drop(run, d, 1, 1.5) + 1.5, drop(run, d, -1, 1.5) + 1.5);
      big.within(new THREE.Matrix4().makeRotationY(p.heading + (turn * Math.PI) / 2).setPosition(p.x, rise(d, own), -p.y), () => {
        portal(big, half + WALL, SPRING, CROWN, half + WALL + 0.6, high, style);
        doorway[kind](big, half + WALL, random, rock);
      });
    }
    tube(big, run, into - 0.2, out + 0.2, style, random);
    for (const d of steps(into + 3, out - 3, kind === "mine" ? 4 : 6)) inside[kind](big, bright, run, d, own.at(d).width / 2, random);
    nose(big, bright, road, way, style);

    const lit = bright.mesh(false, glowing);
    const glow = new THREE.Mesh(mergeGeometries(bright.pools), light);
    root.add(lit, glow);
    const moving = perils(way).map((peril) => danger(kind, peril, own, style));
    for (const each of moving) root.add(each.root);
    const middle = lit.geometry.boundingSphere ?? (lit.geometry.computeBoundingSphere(), lit.geometry.boundingSphere!);
    shown.push((tick, eye) => {
      lit.visible = glow.visible = middle.center.distanceTo(eye) < middle.radius + SEEN;
      for (const each of moving) each.update(tick, eye);
    });
  }
  const dug = tunnels(road).flatMap(({ road: own, apart: [a, b] }) => steps(a + CUT, b - CUT, 4).map((d) => own.at(d)));
  const beneath: Shortcuts["beneath"] = ({ parts }) => dug.some((p) => parts.some(([x, y, w, d]) => Math.hypot(p.x - x, p.y - y) < Math.hypot(w, d) / 2 + 5));
  return { root, beneath, update: (tick, eye) => shown.forEach((show) => show(tick, eye)) };
}

const glowing = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); // it's never dark next to a lamp
const light = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  vertexShader: "attribute vec3 color;\nvarying vec2 vAt;\nvarying vec3 vPaint;\nvoid main() { vAt = uv; vPaint = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: "varying vec2 vAt;\nvarying vec3 vPaint;\nvoid main() { float near = max(0.0, 1.0 - length(vAt)); gl_FragColor = vec4(vPaint * near * near * 0.6, 1.0); }",
});

/** Things that glow, and the light they throw on the walls and the floor. */
class Bright extends Batch {
  readonly pools: THREE.BufferGeometry[] = [];

  /** `side` is the wall it's on, or 0 for the middle of the roof, which lights up both. */
  shine(run: Run, d: number, side: number, paint: string, reach: number): void {
    const { r, g, b } = new THREE.Color(paint);
    const patch = (place: (along: number, over: number) => THREE.Vector3, low: number) => {
      const corners = [[-1, low], [1, low], [1, 1], [-1, low], [1, 1], [-1, 1]] as const;
      const shape = new THREE.BufferGeometry().setFromPoints(corners.map(([u, v]) => place(u * reach, v * reach)));
      shape.setAttribute("uv", new THREE.Float32BufferAttribute(corners.flat(), 2));
      shape.setAttribute("color", new THREE.Float32BufferAttribute(corners.flatMap(() => [r, g, b]), 3));
      this.pools.push(shape);
    };
    for (const wall of side ? [side] : SIDES) {
      patch((along, over) => run.at(d + along, [wall, WALL - 0.04, 0.4 + Math.min(over, SPRING)]), -0.4 / reach);
      patch((along, over) => run.at(d + along, [wall, (side ? WALL : -0.4) - over, 0.06]), side ? 0 : -(WALL + 0.4) / reach);
    }
  }
}

/** The walls down each side of a ramp, up to a bit over the ground so nobody drives in from the top. */
function ramp(batch: Batch, run: Run, from: number, to: number, { wall, trim }: Style): void {
  const ds = steps(from, to, 2);
  for (const side of SIDES) {
    const top = (d: number) => Math.max(0.75, drop(run, d, side, WALL + 0.3) + 0.75);
    const strip = ([near, far]: [number, number], low: (d: number) => number, high: (d: number) => number, coat: Coat) => {
      const [right, left] = side > 0 ? [near, far] : [far, near];
      loft(batch, ds.map((d) => ([[side, right, high(d)], [side, left, high(d)], [side, left, low(d)], [side, right, low(d)]] as Corner[]).map((c) => run.at(d, c))), coat);
    };
    strip([WALL, WALL + 0.45], () => -0.6, top, wall);
    strip([WALL - 0.1, WALL + 0.55], top, (d) => top(d) + 0.16, [trim, "plain"]);
  }
}

/** Seen from inside. The rough only ever goes outwards, so what you see is what you hit. */
function tube(batch: Batch, run: Run, from: number, to: number, { wall, trim, rough }: Style, random: () => number): void {
  const arch = Array.from({ length: 9 }, (_, i): [number, number] => [Math.cos((i / 8) * Math.PI), Math.sin((i / 8) * Math.PI)]);
  const ds = steps(from, to, rough ? 2.2 : 3);
  loft(
    batch,
    ds.map((d, i) => {
      const loose = i && i < ds.length - 1 ? rough : 0;
      const [low, high] = [random() * loose, random() * loose];
      return [
        run.at(d, [1, WALL, -0.3]),
        ...arch.map(([across, up]) => {
          const more = random() * loose;
          return run.at(d, [across, WALL + more, SPRING + up * (CROWN - SPRING + more * 0.7)]);
        }),
        run.at(d, [-1, WALL + Math.min(low, high) * 0.3, -0.3]),
      ];
    }),
    wall,
    false,
  );
  if (!rough) for (const side of SIDES) edge(batch, run, ds, side, [WALL - 0.25, WALL + 0.1], [-0.3, 0.4], [trim, "plain"]);
}

/** What's round the way in. It faces +z, with its feet at 0. */
const doorway: Record<Kind, (batch: Batch, half: number, random: () => number, rock: string) => void> = {
  drain(batch, half) {
    // The grate somebody left up.
    for (let i = -3; i <= 3; i++) batch.box(0.09, 0.9 - Math.abs(i) * 0.1, 0.09, PAINT.navy, { at: [(i / 3.6) * half * 0.8, CROWN - 0.55 - Math.abs(i) * 0.14, 0.1] });
    for (const side of SIDES) batch.box(0.5, 0.35, 0.12, PAINT.lemon, { at: [side * (half + 0.3), 1.6, 0.3] });
  },
  mine(batch, half) {
    for (const side of SIDES) batch.box(0.45, CROWN + 0.3, 0.5, PAINT.timberDark, { at: [side * (half - 0.1), CROWN / 2, 0.45], skin: "plank" });
    batch.box(half * 2 + 1.6, 0.55, 0.55, PAINT.timber, { at: [0, CROWN + 0.3, 0.5], skin: "plank" });
  },
  cave(batch, half, random, rock) {
    for (let i = 0; i < 9; i++) {
      const t = (i / 8) * Math.PI;
      batch.add(new Lump(0.65 + random() * 0.4, 0), rock, { at: [Math.cos(t) * (half + 0.55), Math.max(0.2, SPRING - 0.8 + Math.sin(t) * (CROWN - SPRING + 1.5)), 0.2], turn: [random() * 6, random() * 6, 0], skin: "rock" });
    }
  },
  ice(batch, half, random) {
    for (let i = -5; i <= 5; i++) {
      const long = 0.6 + random() * 1;
      const x = (i / 5.5) * half;
      batch.add(new Drum(0.17, 0.01, long, 5), "#e6f8ff", { at: [x, SPRING + Math.sqrt(1 - (x / half) ** 2) * (CROWN - SPRING) + 0.2 - long / 2, 0.35] });
    }
  },
};

/** One lot of what there is along the way. */
const inside: Record<Kind, (batch: Batch, bright: Bright, run: Run, d: number, half: number, random: () => number) => void> = {
  drain(batch, bright, run, d) {
    // Ribs, a pipe along the wall, and a trickle down the middle.
    const ring = Array.from({ length: 9 }, (_, i) => run.at(d + 2, [Math.cos((i / 8) * Math.PI), WALL - 0.08, SPRING + Math.sin((i / 8) * Math.PI) * (CROWN - SPRING - 0.05)]));
    for (let i = 1; i < ring.length; i++) beam(batch, ring[i - 1]!, ring[i]!, 0.3, [FACES.concrete.trim, "plain"]);
    beam(batch, run.at(d - 3, [1, WALL - 0.25, 1.9]), run.at(d + 3, [1, WALL - 0.25, 1.9]), 0.24, [PAINT.teal, "plain"]);
    beam(bright, run.at(d - 3.1, [0, 0, 0.03]), run.at(d + 3.1, [0, 0, 0.03]), 0.8, ["#5fc9c4", "plain"], 0.03);
    beam(bright, run.at(d - 0.7, [0, 0, CROWN - 0.12]), run.at(d + 0.7, [0, 0, CROWN - 0.12]), 0.4, [STYLES.drain.light, "plain"], 0.14);
    bright.shine(run, d, 0, STYLES.drain.light, 4);
  },
  mine(batch, bright, run, d, half, random) {
    const wood: Coat = [PAINT.timberDark, "plank"];
    for (const side of SIDES) {
      beam(batch, run.at(d, [side, WALL - 0.15, -0.2]), run.at(d, [side, WALL - 0.45, 3.5]), 0.36, wood);
      beam(batch, run.at(d - 2.1, [side * (0.72 / half), 0, 0.08]), run.at(d + 2.1, [side * (0.72 / half), 0, 0.08]), 0.1, ["#b9c0cc", "plain"], 0.12);
    }
    beam(batch, run.at(d, [1, WALL, 3.6]), run.at(d, [-1, WALL, 3.6]), 0.4, [PAINT.timber, "plank"]);
    for (const along of [-1.3, 0, 1.3]) beam(batch, run.at(d + along, [1.1 / half, 0, 0.03]), run.at(d + along, [-1.1 / half, 0, 0.03]), 0.28, wood, 0.06);
    const lamp = run.at(d + 0.35, [random() < 0.5 ? 0.45 : -0.45, 0, 3.05]);
    batch.box(0.26, 0.08, 0.26, PAINT.navy, { at: [lamp.x, lamp.y + 0.18, lamp.z] });
    bright.soft(0.2, 0.28, 0.2, STYLES.mine.light, { at: [lamp.x, lamp.y, lamp.z] }, 0.07);
    bright.shine(run, d, 0, STYLES.mine.light, 3.6);
    if (random() < 0.6) gems(bright, run, d + 2, "#ffd23f", 0.16, random);
  },
  cave(batch, bright, run, d, _, random) {
    hang(batch, run, d, "#e8d8b8", 5, random);
    gems(bright, run, d, random() < 0.5 ? "#4ff0dc" : "#ff8fe0", 0.3, random);
    gems(bright, run, d + 3, random() < 0.5 ? "#a58bff" : "#4ff0dc", 0.24, random);
  },
  ice(batch, bright, run, d, _, random) {
    hang(batch, run, d, "#e6f8ff", 7, random);
    gems(bright, run, d, "#c9f3ff", 0.3, random);
    gems(bright, run, d + 3, "#7fc4ff", 0.26, random);
  },
};

/** Spikes off the roof, short enough to drive under. */
function hang(batch: Batch, run: Run, d: number, paint: string, count: number, random: () => number): void {
  for (let i = 0; i < count; i++) {
    const across = random() * 1.7 - 0.85;
    const long = 0.4 + random() * 0.9;
    const { x, y, z } = run.at(d + random() * 5 - 2.5, [across, WALL, SPRING + Math.sqrt(1 - across * across) * (CROWN - SPRING) + 0.25 - long / 2]);
    batch.add(new Drum(0.12 + long * 0.16, 0.01, long, 5), paint, { at: [x, y, z], turn: [0, random() * 6, 0] });
  }
}

/** A few crystals growing out of the bottom of one wall. */
function gems(bright: Bright, run: Run, d: number, paint: string, size: number, random: () => number): void {
  const side = random() < 0.5 ? 1 : -1;
  bright.shine(run, d, side, paint, size * 13);
  for (let i = 0; i < 3; i++) {
    const long = size * (2 + random() * 2.4);
    const { x, y, z } = run.at(d + (i - 1) * size * 1.5, [side, WALL - 0.05, 0.1 + long * 0.3 + random() * 0.2]);
    bright.add(new Drum(size * 0.25, size * 0.6, long, 5), paint, { at: [x, y, z], turn: [random() - 0.5, random() * 6, random() - 0.5] });
  }
}

/** Where the two ways part: an arrow to the hole. */
function nose(big: Batch, bright: Batch, lap: Road, way: Way, { light }: Style): void {
  const { road: own, apart: [a] } = way;
  const { x, y, heading } = own.at(a);
  const side = lap.locate(x, y, way.outer(a)).lateral > 0 ? -1 : 1; // which side of the fork the lap's on
  const p = own.edge(a + 2.5, side, WALL + 0.9);
  if (lap.gap(p.x, p.y, way.outer(a + 2.5)) < 0.9) return; // no room
  const frame = new THREE.Matrix4().makeRotationY(heading - Math.PI / 2).setPosition(p.x, ground(p.x, p.y), -p.y);
  big.within(frame, () => {
    for (const x of [-0.55, 0.55]) big.box(0.14, 2.2, 0.14, PAINT.navy, { at: [x, 1.1, 0] });
    big.soft(1.7, 1.05, 0.16, PAINT.navy, { at: [0, 2.3, 0] }, 0.12);
  });
  bright.within(frame, () => {
    const arrow = new THREE.Shape([[0.6, 0], [0.05, 0.36], [0.05, 0.14], [-0.6, 0.14], [-0.6, -0.14], [0.05, -0.14], [0.05, -0.36]].map(([x, y]) => new THREE.Vector2(x, y)));
    bright.add(new THREE.ExtrudeGeometry(arrow, { depth: 0.03, bevelEnabled: false }), light, { at: [0, 2.3, 0.09], turn: [0, 0, side > 0 ? 0 : Math.PI] });
  });
}

const shadowy = new THREE.MeshBasicMaterial({ color: "#1b1420", transparent: true, opacity: 0.5, depthWrite: false });
const spray = new THREE.MeshBasicMaterial({ color: "#d8f8ff", transparent: true, opacity: 0.78, depthWrite: false });
const warned = new THREE.Color("#ff3b30");
const idle = new THREE.Color("#5a2030");

/** Something that goes off now and then: a jet of water, or something off the roof. */
function danger(kind: Kind, peril: Peril, own: Road, style: Style) {
  const root = new THREE.Group();
  root.position.set(peril.x, rise(peril.along, own), -peril.y);
  root.rotation.y = peril.heading; // x is along the road, and -z is off to the left
  const wide = own.at(peril.along).width / 2;
  const wall = -peril.side * (wide / 2 + WALL);

  const lamp = new THREE.Mesh(new Lump(0.2, 1), new THREE.MeshBasicMaterial({ color: idle, fog: false }));
  lamp.position.set(0, 2.5, wall + Math.sign(peril.side) * 0.3);
  const mark = new THREE.Mesh(new THREE.CircleGeometry(wide / 2 + 0.2, 16).rotateX(-Math.PI / 2), shadowy);
  mark.position.y = 0.07;
  root.add(lamp, mark);

  const batch = new Batch(peril.offset + 1);
  const wet = kind === "drain";
  if (wet) batch.add(new Drum(0.42, 0.6, 1, 10), "#d8f8ff", { at: [0, 0, 0] });
  else if (kind === "mine") batch.add(new Lump(0.95, 1), style.wall[0], { at: [0, 0.75, 0], skin: "rock" }).add(new Lump(0.4, 0), style.wall[0], { at: [0.9, 0.2, 0.5], skin: "rock" });
  else for (const [x, z, r] of [[0, 0, 0.55], [0.5, 0.35, 0.32], [-0.45, -0.35, 0.36]] as const) batch.add(new Drum(r, 0.02, r * 4.4, 6), kind === "ice" ? "#dff6ff" : "#e8d8b8", { at: [x, r * 2.1 - 0.2, z] });
  const thing = wet ? batch.mesh(false, spray) : batch.mesh(false);
  if (wet) thing.rotation.x = (peril.side * -Math.PI) / 2; // out of the wall
  const drops = Array.from({ length: wet ? 5 : 4 }, () => new THREE.Mesh(new Lump(wet ? 0.3 : 0.13, 0), wet ? spray : new THREE.MeshBasicMaterial({ color: style.wall[0] })));
  root.add(thing, ...drops);

  let since = 0; // the tick it went off
  let was = 0;
  return {
    root,
    update(tick: number, eye: THREE.Vector3) {
      root.visible = eye.distanceTo(root.position) < SEEN && eye.y < root.position.y + 7;
      const now = goingOff(peril, tick);
      if (now === 2 && was !== 2) since = tick;
      was = now;
      if (!root.visible) return;
      const on = now === 2;
      const soon = on ? 1 : now;
      lamp.material.color.lerpColors(idle, warned, on || (soon > 0 && tick % 12 < 7) ? 1 : 0);
      mark.scale.setScalar(Math.max(0.001, soon));
      if (wet) {
        const long = on ? Math.min(1, (tick - since) / 6) * (wide + WALL + 0.3) : 0.25 + soon * 0.35 * (tick % 4 < 2 ? 1 : 0.7);
        const fat = on ? 0.95 + 0.12 * Math.sin(tick * 1.7) : 0.22 + soon * 0.15;
        thing.scale.set(fat, long, fat);
        thing.position.set(0, 0.85, wall + peril.side * (long / 2));
        drops.forEach((drop, i) => {
          const t = ((tick * 0.07 + i * 0.37) % 1 + 1) % 1;
          drop.visible = on;
          drop.position.set((i - 2) * 0.5 * t, 0.85 + t * 1.2 - t * t * 1.7, wall + peril.side * (long - 0.2 + t * 0.5));
        });
        return;
      }
      // Off the roof, lies there, and goes to bits at the end.
      const fall = on ? Math.min(1, (tick - since) / 9) : 0;
      const shake = !on && soon > 0 ? Math.sin(tick * 2.1) * 0.09 * soon : 0;
      const left = on ? Math.min(1, Math.max(0.001, (78 - (tick - since)) / 8)) : 1;
      thing.position.set(shake, (CROWN - 1.1) * (1 - fall * fall) + (on ? 0 : 0.4 - soon * 0.4), shake * 0.6);
      thing.scale.setScalar(on ? left : Math.max(0.35, soon));
      drops.forEach((drop, i) => {
        drop.visible = soon > 0 && !on;
        const t = (tick * 0.045 + i * 0.29) % 1;
        drop.position.set(Math.sin(i * 2.4) * 0.8, (CROWN - 0.4) * (1 - t * t), Math.cos(i * 2.4) * 0.8);
      });
    },
  };
}
