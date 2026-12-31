// The bricks every building is put up with: flat painted faces, walls to find places on, and the
// roofs, windows and shopfronts most of them share. buildings.ts has what's the same all over
// the world, and local.ts has what isn't.

import * as THREE from "three";
import type { Building, TownFile, Trade } from "@beagle/town";
import { PAINT, seeded } from "./kit";
import { skinLayer, skinMetres, type Skin } from "./skins";

export type V = readonly [x: number, y: number, z: number]; // z is up in here, as it was in Blender

export interface Hung {
  row: number; // which name
  x: number;
  y: number;
  up: number;
  facing: number;
  width: number;
}

export interface Pot {
  x: number;
  y: number;
  up: number;
  big: number;
}

/** The front of a shop, for wares.ts to put things outside of. */
export interface Stall {
  row: number; // which name
  sells: Trade;
  x: number; // the middle of it, at the wall
  y: number;
  up: number; // the floor inside
  facing: number;
  wide: number;
  room: number; // metres out to the road
  big: number; // which end the big one goes over, 0 for none
  seed: number;
}

/** These have something enormous over the awning. */
const HUNG = new Set<Trade>([
  "bread", "meat", "coffee", "dinner", "chips", "sweets", "bottles", "corner", "fish", "chemist", "hair", "secondhand", "books", "records", "toys", "clothes", "hardware", "sports", "home", "cars", "pets", "post", "flowers",
]);

export const { cos, sin, floor, max, min, round, hypot } = Math;

const colours = new Map<string, THREE.Color>();
const colour = (paint: string) => {
  let c = colours.get(paint);
  if (!c) colours.set(paint, (c = new THREE.Color(paint)));
  return c;
};

/** Flat painted faces, piled up in plain lists. Quick enough for a whole town in a blink. */
export class Heap {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly paint: number[] = [];
  private readonly skin: number[] = [];
  private frame = [0, 0, 0, 1, 0] as [x: number, y: number, z: number, c: number, s: number];
  /** Walls get darker down to this height, where the light doesn't reach. */
  foot = 0;
  /** And just under this one, where the roof is in the way of it. */
  eave = Infinity;

  stand(x: number, y: number, z: number, turn: number): void {
    this.frame = [x, y, z, cos(turn), sin(turn)];
  }

  /** Three or four corners, anticlockwise from outside. */
  face(points: readonly V[], paint: string, skin: Skin = "plain", uv: readonly (readonly [number, number])[] | null = null, shade = 1): void {
    const [a, b, c] = points as [V, V, V];
    const d = points[3];
    const [p, q] = d ? [[c[0] - a[0], c[1] - a[1], c[2] - a[2]], [d[0] - b[0], d[1] - b[1], d[2] - b[2]]] : [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]];
    let [nx, ny, nz] = [p[1]! * q[2]! - p[2]! * q[1]!, p[2]! * q[0]! - p[0]! * q[2]!, p[0]! * q[1]! - p[1]! * q[0]!];
    const size = hypot(nx, ny, nz) || 1;
    [nx, ny, nz] = [nx / size, ny / size, nz / size];
    const flat = hypot(nx, ny) < 0.28;
    const across: V = flat ? [1, 0, 0] : [-ny / hypot(nx, ny), nx / hypot(nx, ny), 0];
    const up: V = flat ? [0, 1, 0] : [ny * across[2] - nz * across[1], nz * across[0] - nx * across[2], nx * across[1] - ny * across[0]];
    const metres = skinMetres(skin);
    const layer = skinLayer(skin);
    const [fx, fy, fz, cs, sn] = this.frame;
    const { r, g, b: blue } = colour(paint);
    const under = nz < -0.5 ? 0.7 : 1;
    for (const i of d ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) {
      const [x, y, z] = points[i]!;
      const height = fz + z;
      this.position.push(fx + x * cs - y * sn, height, -(fy + x * sn + y * cs));
      this.normal.push(nx * cs - ny * sn, nz, -(nx * sn + ny * cs));
      const low = nz > 0.5 ? 1 : 0.76 + 0.24 * min(1, max(0, (height - this.foot) / 2.6));
      const tucked = nz > 0.5 ? 1 : 1 - 0.3 * max(0, 1 - Math.abs(this.eave - height) / 0.75);
      const k = shade * under * low * tucked;
      this.paint.push(r * k, g * k, blue * k);
      if (uv) this.skin.push(uv[i]![0], uv[i]![1], layer);
      else this.skin.push((x * across[0] + y * across[1]) / metres, (x * up[0] + y * up[1] + z * up[2]) / metres, layer);
    }
  }

  private six(p: readonly V[], sides: readonly (readonly number[])[], paint: string, skin: Skin): void {
    for (const side of sides) this.face(side.map((i) => p[i]!), paint, skin);
  }

  /** Stands on `at`, which is the middle of its underside. `taper` is how wide the top is. */
  box(w: number, d: number, h: number, at: V, paint: string, skin: Skin = "plain", { top = true, bottom = false, taper = 1 } = {}): void {
    const ring = (z: number, k: number): V[] =>
      ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => [at[0] + (i * w * k) / 2, at[1] + (j * d * k) / 2, at[2] + z]);
    const sides = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
    if (top) sides.push([4, 5, 6, 7]);
    if (bottom) sides.push([3, 2, 1, 0]);
    this.six([...ring(0, 1), ...ring(h, taper)], sides, paint, skin);
  }

  /** A sheet stuck on a wall, facing out. The skin goes `times` across and `rows` up, starting `from` tiles in. */
  panel(wall: Wall, t: number, z: number, off: number, w: number, h: number, paint: string, skin: Skin, times = 1, rows = 1, from = 0): void {
    const [a, b] = [wall.spot(t - w / 2, z, off), wall.spot(t + w / 2, z, off)];
    const at = ([x, y, up]: V, dz: number): V => [x, y, up + dz];
    this.face([at(a, -h / 2), at(b, -h / 2), at(b, h / 2), at(a, h / 2)], paint, skin, [[from, 0], [from + times, 0], [from + times, rows], [from, rows]]);
  }

  /** A shelf sticking out of a wall. `drop` is how much lower its outside edge is. */
  shelf(wall: Wall, t: number, z: number, off: number, w: number, deep: number, h: number, paint: string, skin: Skin = "plain", drop = 0): void {
    const ring = (dz: number): V[] => {
      const [a, b, c, d] = [wall.spot(t - w / 2, z, off), wall.spot(t + w / 2, z, off), wall.spot(t + w / 2, z - drop, off + deep), wall.spot(t - w / 2, z - drop, off + deep)];
      return [a, b, c, d].map(([x, y, up]) => [x, y, up + dz]);
    };
    this.six([...ring(0), ...ring(h)], [[3, 2, 6, 7], [2, 1, 5, 6], [0, 3, 7, 4], [7, 6, 5, 4], [0, 1, 2, 3]], paint, skin);
  }

  /** A pitched roof with its ridge along the longer side. */
  roof(w: number, d: number, z: number, rise: number, eave: number, paint: string, skin: Skin, gable: string | null, end: Skin = "board"): void {
    const long = w >= d;
    const a = (long ? w : d) / 2 + eave;
    const b = (long ? d : w) / 2 + eave;
    const ridge = a - (gable ? 0 : min(a, b) * 0.95);
    const thick = 0.22;
    const lay = (x: number, y: number, up: number): V => (long ? [x, y, up] : [-y, x, up]);
    const p = [
      lay(-a, -b, z), lay(a, -b, z), lay(a, b, z), lay(-a, b, z),
      lay(-a, -b, z + thick), lay(a, -b, z + thick), lay(a, b, z + thick), lay(-a, b, z + thick),
      lay(-ridge, 0, z + thick + rise), lay(ridge, 0, z + thick + rise),
    ];
    this.six(p, [[4, 5, 9, 8], [6, 7, 8, 9]], paint, skin);
    this.six(p, [[5, 6, 9], [7, 4, 8]], gable ?? paint, gable ? end : skin);
    this.six(p, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], PAINT.white, "plain");
    this.six(p, [[3, 2, 1, 0]], "#f4efe8", "plain");
  }

  /** Round and closing in to a point: a ring at each `[how far out, how high]`. */
  turned(profile: readonly (readonly [number, number])[], at: V, paint: string, skin: Skin = "plain", sides = 10): void {
    const spot = ([r, z]: readonly [number, number], i: number): V => {
      const a = (i / sides) * Math.PI * 2;
      return [at[0] + r * cos(a), at[1] + r * sin(a), at[2] + z];
    };
    for (let k = 1; k < profile.length; k++) {
      const [low, high] = [profile[k - 1]!, profile[k]!];
      for (let i = 0; i < sides; i++) {
        const ring = [spot(low, i), spot(low, i + 1), spot(high, i + 1), spot(high, i)];
        this.face(high[0] < 0.02 ? ring.slice(0, 3) : low[0] < 0.02 ? [ring[0]!, ring[2]!, ring[3]!] : ring, paint, skin);
      }
    }
  }

  geometry(): THREE.BufferGeometry | null {
    if (!this.position.length) return null;
    const geo = new THREE.BufferGeometry();
    for (const [name, list] of [["position", this.position], ["normal", this.normal], ["color", this.paint], ["skin", this.skin]] as const) {
      geo.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
    }
    return geo;
  }
}

/** One side of one box: how to find places on it. */
export class Wall {
  readonly length: number;
  readonly normal: readonly [number, number];
  private readonly out: number;
  constructor(readonly part: number, readonly side: number, w: number, d: number) {
    this.normal = ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const)[side]!;
    [this.length, this.out] = side % 2 ? [d, w / 2] : [w, d / 2];
  }
  /** `t` metres along from the middle, `z` up, `off` out from the wall. */
  spot(t: number, z: number, off: number): V {
    const [nx, ny] = this.normal;
    return [nx * (this.out + off) - ny * t, ny * (this.out + off) + nx * t, z];
  }
}

/** Evenly spread places along something, no closer than `every`. */
export const spread = (length: number, every: number): number[] => {
  const count = floor(length / every);
  return Array.from({ length: count }, (_, i) => ((i + 0.5) / count - 0.5) * length);
};

export class Yard {
  readonly signs: Hung[] = [];
  readonly pots: Pot[] = [];
  readonly stalls: Stall[] = [];
  protected readonly heap = new Heap();
  protected readonly random: () => number;
  private readonly centres: Array<readonly [number, number]>; // of the parts, in the building's own axes

  constructor(protected readonly b: Building, protected readonly ground: (x: number, y: number) => number, protected readonly names: TownFile["names"] = []) {
    this.random = seeded(b.seed);
    const [c, s] = [cos(b.turn), sin(b.turn)];
    this.centres = b.parts.map(([x, y]) => [x * c + y * s, y * c - x * s]);
    this.heap.foot = b.low;
  }

  /** Goes round the boxes, each with its own middle for a zero and the ground floor for a height. */
  protected each(visit: (w: number, d: number, n: number) => void): void {
    const { parts, floor: up, turn } = this.b;
    parts.forEach(([x, y, w, d], n) => {
      this.heap.stand(x, y, up, turn);
      visit(w, d, n);
      if (!this.b.up && /^(house|flats|shop|pub|office|hall)$/.test(this.b.kind) && !/^(queenslander|timber)$/.test(this.b.style ?? "")) this.downstairs(n);
    });
  }

  /** Where the hill drops away a whole storey there are rooms under the front door, looking out the back. */
  private downstairs(n: number): void {
    for (const wall of this.walls(n)) {
      for (const t of spread(wall.length - 0.8, 3.3)) {
        if (!this.bare(wall, t - 0.65) || !this.bare(wall, t + 0.65)) continue;
        const low = this.ground(...this.world(wall, t, 0.4)) - this.b.floor;
        for (let z = -1.3; z - 0.9 > low; z -= 2.8) this.heap.panel(wall, t, z, 0.05, 1.3, 1.2, PAINT.white, "window");
      }
    }
  }

  protected walls(n: number): Wall[] {
    const [, , w, d] = this.b.parts[n]!;
    return [0, 1, 2, 3].map((side) => new Wall(n, side, w, d));
  }

  protected front(wall: Wall) {
    return this.b.fronts.find(([part, side]) => part === wall.part && side === wall.side) ?? null;
  }

  /** Whether a spot on a wall is outside every other box. */
  protected bare(wall: Wall, t: number, off = 0.3): boolean {
    const [x, y] = wall.spot(t, 0, off);
    const [cx, cy] = this.centres[wall.part]!;
    return this.b.parts.every(([, , w, d], k) => {
      if (k === wall.part) return true;
      const [ox, oy] = this.centres[k]!;
      return Math.abs(cx + x - ox) > w / 2 || Math.abs(cy + y - oy) > d / 2;
    });
  }

  /** The same spot out in the world. */
  protected world(wall: Wall, t: number, off: number): readonly [number, number] {
    const [x, y] = wall.spot(t, 0, off);
    const [px, py] = this.b.parts[wall.part]!;
    const [c, s] = [cos(this.b.turn), sin(this.b.turn)];
    return [px + x * c - y * s, py + x * s + y * c];
  }

  protected body(w: number, d: number, h: number, skin: Skin, paint = this.b.wall, top = false): void {
    const base = min(0, this.b.low - this.b.floor) - 0.4;
    const { heap, b } = this;
    if (!b.near || h < 2.4) return heap.box(w, d, h - base, [0, 0, base], paint, skin, { top });
    // Split just under the eaves, so the top of the wall can be in their shade.
    heap.box(w, d, h - 0.75 - base, [0, 0, base], paint, skin, { top: false });
    heap.eave = b.floor + h;
    heap.box(w, d, 0.75, [0, 0, h - 0.75], paint, skin, { top });
    heap.eave = Infinity;
  }

  protected windows(wall: Wall, z: number, w = 1.3, h = 1.35, every = 3, sill = this.b.near): void {
    for (const t of spread(wall.length - 0.8, every)) {
      if (!this.bare(wall, t - w / 2) || !this.bare(wall, t + w / 2)) continue;
      if (this.ground(...this.world(wall, t, 0.4)) > this.b.floor + z - 0.4 * h) continue;
      this.heap.panel(wall, t, z, 0.05, w, h, PAINT.white, "window");
      if (!sill) continue;
      this.heap.shelf(wall, t, z - h / 2 - 0.13, 0, w + 0.35, 0.2, 0.12, PAINT.white);
      this.heap.shelf(wall, t, z + h / 2, 0, w + 0.24, 0.15, 0.1, PAINT.white);
    }
  }

  protected flatRoof(w: number, d: number, h: number, n: number): void {
    const { heap, b } = this;
    const [x, y, z] = [w / 2 - 0.3, d / 2 - 0.3, h - 0.42];
    heap.face([[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]], b.roof, "metal");
    for (const wall of this.walls(n)) heap.shelf(wall, 0, h - 0.45, -0.3, wall.length + 0.44, 0.52, 0.5, b.trim);
    if (!b.near || w * d < 70) return;
    for (let i = 0; i < (w * d > 200 ? 2 : 1); i++) {
      const [px, py] = [(this.random() - 0.5) * (w - 4), (this.random() - 0.5) * (d - 4)];
      heap.box(1.7, 1.2, 1, [px, py, z], "#dfe6f2", "metal");
    }
  }

  protected pitched(w: number, d: number, z: number, steep: number, eave: number, gable: boolean, skin: Skin, end?: Skin): void {
    this.heap.roof(w, d, z, min(w, d) * steep, eave + 0.16, this.b.roof, skin, gable ? this.b.wall : null, end);
  }

  protected hang(wall: Wall, row: number, t: number, z: number, wide: number, off = 0): void {
    const [x, y] = this.world(wall, t, off);
    const [nx, ny] = wall.normal;
    this.signs.push({ row, x, y, up: this.b.floor + z, facing: Math.atan2(ny, nx) + this.b.turn, width: wide });
  }

  protected pot(wall: Wall, t: number, off: number, big: number): void {
    const [x, y] = this.world(wall, t, off);
    this.pots.push({ x, y, up: this.ground(x, y), big });
  }

  /** How high the walls of a shop go. One floor on its own needs room over the awning for a sign. */
  protected shopHigh(n: number): number {
    const { levels } = this.b;
    return (levels > 1 ? 4.1 + (levels - 1) * 3.2 : 4.75) - n * 0.13;
  }

  /** The ground floor of a shop: a door, a window with what they sell in it, an awning and a sign over it. */
  protected shopfront(wall: Wall, gap: number, names: number[], awning: boolean, room = gap): void {
    const { heap, b } = this;
    const count = max(1, names.length);
    const wide = wall.length / count;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) * wide - wall.length / 2;
      if (!this.bare(wall, t)) continue;
      const row = names[i];
      const { sells, board = b.trim } = (row !== undefined && this.names[row]) || {};
      const glass = wide - 0.7;
      const skin: Skin = sells ? `show-${sells}` : "shopfront";
      if (sells && glass > 2.6) {
        // The door is in the middle when there's room for a window either side, and otherwise at one end.
        const lean = glass > 5.4 && (b.seed + i) % 3 ? 0 : (b.seed + i) % 2 ? 1 : -1;
        const door = lean * (glass / 2 - 0.6);
        for (const side of lean ? [-lean] : [-1, 1]) {
          const w = lean ? glass - 1.35 : glass / 2 - 0.7;
          const mid = t + side * (lean ? 0.65 : glass / 4 + 0.3);
          heap.panel(wall, mid, 1.42, 0.06, w, 2.5, PAINT.white, skin, max(1, round(w / 3)));
          heap.shelf(wall, mid, 0, 0, w + 0.1, 0.16, 0.42, sells === "pub" ? "#2f8a5c" : board, "glaze");
        }
        heap.panel(wall, t + door, 1.22, 0.05, 1.15, 2.44, PAINT.white, "shopdoor");
        heap.panel(wall, t + door, 2.56, 0.05, 1.15, 0.24, board, "plain");
      } else {
        heap.panel(wall, t, 1.42, 0.06, glass, 2.5, PAINT.white, skin, max(1, round(wide / 3)));
        heap.shelf(wall, t, 0, 0, wide - 0.5, 0.16, 0.42, b.trim);
      }
      if (awning) {
        const bands = b.near ? max(4, round(wide / 0.75)) | 1 : 1;
        const band = (wide - 0.3) / bands;
        const reach = min(2.3, max(0.8, gap - 1.9));
        for (let k = 0; k < bands; k++) {
          heap.shelf(wall, t + (k + 0.5 - bands / 2) * band, 2.95, 0, band, reach, 0.14, k % 2 ? PAINT.white : board, "plain", 0.55);
        }
      }
      if (row === undefined) continue;
      // Something big stands over the end of the awning, and the sign makes way for it.
      const side = (b.seed + i) % 2 ? 1 : -1;
      const big = b.near && !!sells && HUNG.has(sells) && wide > 5.4 && room > 2.2;
      this.hang(wall, row, big ? t - side * 0.9 : t, 3.62, min(wide - (big ? 2.4 : 0.5), 6.4));
      if (b.near && sells) {
        const [x, y] = this.world(wall, t, 0);
        const [nx, ny] = wall.normal;
        this.stalls.push({ row, sells, x, y, up: b.floor, facing: Math.atan2(ny, nx) + b.turn, wide, room, big: big ? side : 0, seed: b.seed + i * 7 });
      } else if (b.near && gap > 3.2) for (const end of [-1, 1]) this.pot(wall, t + end * (wide / 2 - 0.75), 0.6, 0.48);
    }
  }

  protected frontDoor(wall: Wall, z = 1.05): void {
    this.heap.panel(wall, 0, z, 0.09, 1.05, 2.1, this.b.trim, "plain");
    this.heap.panel(wall, 0, z + 0.55, 0.11, 0.6, 0.6, PAINT.white, "glass");
  }

  protected beside(wall: Wall, t: number): void {
    if (wall.length < 6 || !this.bare(wall, t - 0.7) || !this.bare(wall, t + 0.7)) return;
    if (this.ground(...this.world(wall, t, 0.4)) > this.b.floor + 1) return;
    this.heap.panel(wall, t, 1.6, 0.05, 1.7, 1.35, PAINT.white, "window");
    if (this.b.near) this.heap.shelf(wall, t, 0.8, 0, 2, 0.2, 0.12, PAINT.white);
  }

  protected roller(wall: Wall, wide: number, high: number, t = 0): void {
    this.heap.panel(wall, t, high / 2, 0.07, wide, high, this.b.trim, "board");
    this.heap.shelf(wall, t, high, 0, wide + 0.3, 0.14, 0.18, PAINT.white);
  }
}
