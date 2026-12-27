// Puts up any building from a town file: a few boxes with a roof, then windows, awnings, signs
// and balconies on the walls that show. Ported from tools/map-builder, so a town made in the
// browser is built the same way as Nelson Bay was in Blender.

import * as THREE from "three";
import type { Building } from "@beagle/town";
import { PAINT, seeded } from "./kit";
import { skinLayer, skinMetres, type Skin } from "./skins";

type V = readonly [x: number, y: number, z: number]; // z is up in here, as it was in Blender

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

const { cos, sin, floor, max, min, round, hypot } = Math;

const colours = new Map<string, THREE.Color>();
const colour = (paint: string) => {
  let c = colours.get(paint);
  if (!c) colours.set(paint, (c = new THREE.Color(paint)));
  return c;
};

/** Flat painted faces, piled up in plain lists. Quick enough for a whole town in a blink. */
class Heap {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly paint: number[] = [];
  private readonly skin: number[] = [];
  private frame = [0, 0, 0, 1, 0] as [x: number, y: number, z: number, c: number, s: number];
  /** Walls get darker down to this height, where the light doesn't reach. */
  foot = 0;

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
      const k = shade * under * low;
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

  /** A sheet stuck on a wall, facing out. */
  panel(wall: Wall, t: number, z: number, off: number, w: number, h: number, paint: string, skin: Skin, times = 1): void {
    const [a, b] = [wall.spot(t - w / 2, z, off), wall.spot(t + w / 2, z, off)];
    const at = ([x, y, up]: V, dz: number): V => [x, y, up + dz];
    this.face([at(a, -h / 2), at(b, -h / 2), at(b, h / 2), at(a, h / 2)], paint, skin, [[0, 0], [times, 0], [times, 1], [0, 1]]);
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
  roof(w: number, d: number, z: number, rise: number, eave: number, paint: string, skin: Skin, gable: string | null): void {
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
    this.six(p, [[5, 6, 9], [7, 4, 8]], gable ?? paint, gable ? "board" : skin);
    this.six(p, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], PAINT.white, "plain");
    this.six(p, [[3, 2, 1, 0]], "#f4efe8", "plain");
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
class Wall {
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
const spread = (length: number, every: number): number[] => {
  const count = floor(length / every);
  return Array.from({ length: count }, (_, i) => ((i + 0.5) / count - 0.5) * length);
};

class Builder {
  readonly signs: Hung[] = [];
  readonly pots: Pot[] = [];
  private readonly heap = new Heap();
  private readonly random: () => number;
  private readonly centres: Array<readonly [number, number]>; // of the parts, in the building's own axes

  constructor(private readonly b: Building, private readonly ground: (x: number, y: number) => number) {
    this.random = seeded(b.seed);
    const [c, s] = [cos(b.turn), sin(b.turn)];
    this.centres = b.parts.map(([x, y]) => [x * c + y * s, y * c - x * s]);
    this.heap.foot = b.low;
  }

  build(): THREE.BufferGeometry | null {
    this[this.b.kind]();
    return this.heap.geometry();
  }

  /** Goes round the boxes, each with its own middle for a zero and the ground floor for a height. */
  private each(visit: (w: number, d: number, n: number) => void): void {
    const { parts, floor: up, turn } = this.b;
    parts.forEach(([x, y, w, d], n) => {
      this.heap.stand(x, y, up, turn);
      visit(w, d, n);
    });
  }

  private walls(n: number): Wall[] {
    const [, , w, d] = this.b.parts[n]!;
    return [0, 1, 2, 3].map((side) => new Wall(n, side, w, d));
  }

  private front(wall: Wall) {
    return this.b.fronts.find(([part, side]) => part === wall.part && side === wall.side) ?? null;
  }

  /** Whether a spot on a wall is outside every other box. */
  private bare(wall: Wall, t: number, off = 0.3): boolean {
    const [x, y] = wall.spot(t, 0, off);
    const [cx, cy] = this.centres[wall.part]!;
    return this.b.parts.every(([, , w, d], k) => {
      if (k === wall.part) return true;
      const [ox, oy] = this.centres[k]!;
      return Math.abs(cx + x - ox) > w / 2 || Math.abs(cy + y - oy) > d / 2;
    });
  }

  /** The same spot out in the world. */
  private world(wall: Wall, t: number, off: number): readonly [number, number] {
    const [x, y] = wall.spot(t, 0, off);
    const [px, py] = this.b.parts[wall.part]!;
    const [c, s] = [cos(this.b.turn), sin(this.b.turn)];
    return [px + x * c - y * s, py + x * s + y * c];
  }

  private body(w: number, d: number, h: number, skin: Skin, paint = this.b.wall, top = false): void {
    const base = min(0, this.b.low - this.b.floor) - 0.4;
    this.heap.box(w, d, h - base, [0, 0, base], paint, skin, { top });
  }

  private windows(wall: Wall, z: number, w = 1.3, h = 1.35, every = 3, sill = this.b.near): void {
    for (const t of spread(wall.length - 0.8, every)) {
      if (!this.bare(wall, t - w / 2) || !this.bare(wall, t + w / 2)) continue;
      if (this.ground(...this.world(wall, t, 0.4)) > this.b.floor + z - 0.4 * h) continue;
      this.heap.panel(wall, t, z, 0.05, w, h, PAINT.white, "window");
      if (sill) this.heap.shelf(wall, t, z - h / 2 - 0.13, 0, w + 0.35, 0.2, 0.12, PAINT.white);
    }
  }

  private flatRoof(w: number, d: number, h: number, n: number): void {
    const { heap, b } = this;
    const [x, y, z] = [w / 2 - 0.3, d / 2 - 0.3, h - 0.42];
    heap.face([[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]], b.roof, "metal");
    for (const wall of this.walls(n)) heap.shelf(wall, 0, h - 0.45, -0.3, wall.length + 0.14, 0.37, 0.5, b.trim);
    if (!b.near || w * d < 70) return;
    for (let i = 0; i < (w * d > 200 ? 2 : 1); i++) {
      const [px, py] = [(this.random() - 0.5) * (w - 4), (this.random() - 0.5) * (d - 4)];
      heap.box(1.7, 1.2, 1, [px, py, z], "#dfe6f2", "metal");
    }
  }

  private pitched(w: number, d: number, z: number, steep: number, eave: number, gable: boolean, skin: Skin): void {
    this.heap.roof(w, d, z, min(w, d) * steep, eave, this.b.roof, skin, gable ? this.b.wall : null);
  }

  private hang(wall: Wall, row: number, t: number, z: number, wide: number, off = 0): void {
    const [x, y] = this.world(wall, t, off);
    const [nx, ny] = wall.normal;
    this.signs.push({ row, x, y, up: this.b.floor + z, facing: Math.atan2(ny, nx) + this.b.turn, width: wide });
  }

  private pot(wall: Wall, t: number, off: number, big: number): void {
    const [x, y] = this.world(wall, t, off);
    this.pots.push({ x, y, up: this.ground(x, y), big });
  }

  /** The ground floor of a shop: glass, a striped awning and a sign over it. */
  private shopfront(wall: Wall, gap: number, names: number[], awning: boolean): void {
    const { heap, b } = this;
    const count = max(1, names.length);
    const wide = wall.length / count;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) * wide - wall.length / 2;
      if (!this.bare(wall, t)) continue;
      heap.panel(wall, t, 1.42, 0.06, wide - 0.7, 2.5, PAINT.white, "shopfront", max(1, round(wide / 3)));
      heap.shelf(wall, t, 0, 0, wide - 0.5, 0.16, 0.42, b.trim);
      if (awning) {
        const bands = b.near ? max(4, round(wide / 0.75)) : 1;
        const band = (wide - 0.3) / bands;
        const reach = min(2.3, max(0.8, gap - 1.9));
        for (let k = 0; k < bands; k++) {
          heap.shelf(wall, t + (k + 0.5 - bands / 2) * band, 2.95, 0, band, reach, 0.14, k % 2 ? PAINT.white : b.trim, "plain", 0.55);
        }
      }
      const name = names[i];
      if (name !== undefined) this.hang(wall, name, t, 3.62, min(wide - 0.5, 6.4));
      if (b.near && gap > 3.2) for (const side of [-1, 1]) this.pot(wall, t + side * (wide / 2 - 0.75), 0.6, 0.48);
    }
  }

  shop(): void {
    const { b } = this;
    this.each((w, d, n) => {
      const h = 4.1 + (b.levels - 1) * 3.2 - n * 0.13;
      this.body(w, d, h, "plaster");
      this.flatRoof(w, d, h, n);
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        if (front) this.shopfront(wall, front[2], front[3], true);
        else this.windows(wall, 1.9, 1.3, 1.35, 4.2, false);
        for (let level = 1; level < b.levels; level++) {
          if (front) this.windows(wall, 2.05 + level * 3.2, 1.35, 1.5, 2.6);
          else this.windows(wall, 1.9 + level * 3.2, 1.3, 1.35, 4.2, false);
        }
      }
    });
  }

  /** Two storeys with a verandah round the street sides, the way they are on every country corner. */
  pub(): void {
    const { heap, b } = this;
    const levels = max(2, b.levels);
    this.each((w, d, n) => {
      const h = 3.9 + (levels - 1) * 3.4 - n * 0.13;
      this.body(w, d, h, "plaster");
      if (min(w, d) < 16) this.pitched(w, d, h, 0.2, 0.4, false, "metal");
      else this.flatRoof(w, d, h, n);
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        for (let level = front ? 1 : 0; level < levels; level++) this.windows(wall, 1.9 + level * 3.4, 1.35, 1.7, front ? 2.6 : 3.8);
        if (!front) continue;
        const [, , gap, names] = front;
        const reach = min(2.5, gap - 1.7);
        this.shopfront(wall, 0, names.length ? names.slice(0, 1) : [], false);
        if (reach < 0.9) continue;
        const wide = wall.length + (n ? 0 : 0.3);
        heap.shelf(wall, 0, 3.05, 0, wide, reach, 0.22, PAINT.white, "plank");
        heap.shelf(wall, 0, 6.5, 0, wide, reach + 0.3, 0.16, b.roof, "metal", 0.6);
        heap.shelf(wall, 0, 4.15, reach - 0.14, wide, 0.12, 0.12, b.trim);
        const posts = max(2, round(wide / 3.4) + 1);
        const low = this.ground(...this.world(wall, 0, reach)) - b.floor - 0.3;
        for (let i = 0; i < posts; i++) {
          const [x, y] = wall.spot((i / (posts - 1) - 0.5) * (wide - 0.3), 0, reach - 0.15);
          heap.box(0.17, 0.17, 6 - low, [x, y, low], PAINT.white);
        }
        if (b.near) for (const t of spread(wide - 0.4, 0.45)) heap.panel(wall, t, 3.7, reach - 0.08, 0.1, 0.9, PAINT.white, "plain");
      }
    });
  }

  flats(): void {
    const { heap, b } = this;
    // The best view: the front first, then whatever is longest.
    const views = b.parts
      .flatMap((_, n) => this.walls(n))
      .filter((wall) => wall.length >= 5 && this.bare(wall, 0))
      .sort((p, q) => Number(!!this.front(q)) - Number(!!this.front(p)) || q.length - p.length)
      .slice(0, 2);
    this.each((w, d, n) => {
      const h = b.levels * 3 + 0.5 - n * 0.13;
      this.body(w, d, h, "plaster");
      this.flatRoof(w, d, h, n);
      for (const wall of this.walls(n)) {
        const open = views.some((v) => v.part === n && v.side === wall.side);
        for (let level = 0; level < b.levels; level++) {
          if (!open) {
            this.windows(wall, level * 3 + 1.75, 1.4, 1.4, 3.1);
            continue;
          }
          const count = max(1, round(wall.length / 4.6));
          const wide = wall.length / count;
          const reach = min(1.5, (this.front(wall)?.[2] ?? 4) - 0.5);
          for (let i = 0; i < count; i++) {
            const t = (i + 0.5) * wide - wall.length / 2;
            if (!this.bare(wall, t)) continue;
            const z = level * 3;
            heap.panel(wall, t, z + 1.3, 0.06, wide - 1.1, 2.2, PAINT.white, "shopfront");
            if (!level || reach < 0.7) continue;
            heap.shelf(wall, t, z - 0.02, 0, wide - 0.3, reach, 0.2, PAINT.white);
            heap.panel(wall, t, z + 0.65, reach - 0.08, wide - 0.4, 0.85, b.trim, "plain");
            heap.shelf(wall, t, z + 1.06, reach - 0.16, wide - 0.3, 0.12, 0.08, PAINT.white);
          }
        }
      }
    });
  }

  private frontDoor(wall: Wall, z = 1.05): void {
    this.heap.panel(wall, 0, z, 0.09, 1.05, 2.1, this.b.trim, "plain");
    this.heap.panel(wall, 0, z + 0.55, 0.11, 0.6, 0.6, PAINT.white, "glass");
  }

  house(): void {
    const { heap, b, random } = this;
    const skin = (["board", "board", "plaster", "brick"] as const)[floor(random() * 4)]!;
    const gabled = random() < 0.4;
    const steep = 0.2 + random() * 0.07;
    this.each((w, d, n) => {
      if (n && w * d < 12) return;
      const h = b.levels * 2.8 + 0.25 - n * 0.16;
      this.body(w, d, h, skin);
      this.pitched(w, d, h, steep, 0.5, gabled, gabled ? "metal" : "roof");
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        for (let level = 0; level < b.levels; level++) {
          if (!front || level) this.windows(wall, level * 2.8 + 1.6, 1.3, 1.35, 3.3);
          // The door has the middle, so the windows go either side.
          else for (const side of [-1, 1]) this.beside(wall, side * (wall.length / 4 + 0.5));
        }
        if (!front) continue;
        this.frontDoor(wall);
        const wide = min(4.4, wall.length - 0.6);
        heap.shelf(wall, 0, 2.45, 0, wide, 1.7, 0.16, b.roof, "metal", 0.35);
        const low = min(0, this.ground(...this.world(wall, 0, 1.6)) - b.floor) - 0.3;
        heap.shelf(wall, 0, low, 0, wide, 1.7, -low, "#e0a468", "plank");
        for (const side of [-1, 1]) {
          const [x, y] = wall.spot(side * (wide / 2 - 0.2), 0, 1.55);
          heap.box(0.16, 0.16, 2.5, [x, y, -0.1], PAINT.white);
          if (b.near && front[2] > 4) this.pot(wall, side * (wide / 2 + 0.8), 0.8, 0.8);
        }
      }
    });
  }

  private beside(wall: Wall, t: number): void {
    if (wall.length < 6 || !this.bare(wall, t - 0.7) || !this.bare(wall, t + 0.7)) return;
    if (this.ground(...this.world(wall, t, 0.4)) > this.b.floor + 1) return;
    this.heap.panel(wall, t, 1.6, 0.05, 1.7, 1.35, PAINT.white, "window");
    if (this.b.near) this.heap.shelf(wall, t, 0.8, 0, 2, 0.2, 0.12, PAINT.white);
  }

  private roller(wall: Wall, wide: number, high: number, t = 0): void {
    this.heap.panel(wall, t, high / 2, 0.07, wide, high, this.b.trim, "board");
    this.heap.shelf(wall, t, high, 0, wide + 0.3, 0.14, 0.18, PAINT.white);
  }

  shed(): void {
    this.each((w, d, n) => {
      const small = w * d < 45;
      const h = (small ? 2.5 : 4.4) - n * 0.3;
      this.body(w, d, h, "board");
      this.pitched(w, d, h, 0.16, 0.25, true, "metal");
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        if (front && wall.length > 3) this.roller(wall, min(wall.length - 0.8, small ? 2.4 : 4), small ? 2 : 3.4);
        else if (!small) this.windows(wall, 2.6, 2.2, 1.7, 4.6, false);
      }
    });
  }

  garage(): void {
    this.shed();
  }

  /** Anything big: a school, a supermarket, a hall, a factory. */
  hall(): void {
    const { b } = this;
    this.each((w, d, n) => {
      const h = max(1, b.levels) * 3.4 + 1.2 - n * 0.2;
      this.body(w, d, h, b.seed % 3 ? "brick" : "plaster");
      const gabled = min(w, d) < 24;
      if (gabled) this.pitched(w, d, h, 0.15, 0.4, true, "metal");
      else this.flatRoof(w, d, h, n);
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        for (let level = 0; level < b.levels; level++) {
          if (front && !level) continue;
          this.windows(wall, 2 + level * 3.4, 2, 1.6, 3.7);
        }
        if (!front) continue;
        const wide = min(6.5, wall.length - 1);
        this.heap.panel(wall, 0, 1.45, 0.07, wide, 2.7, PAINT.white, "shopfront", max(1, round(wide / 3)));
        this.heap.shelf(wall, 0, 3.05, 0, wide + 1, min(2.2, max(0.6, front[2] - 1.5)), 0.26, b.trim);
      }
    });
  }

  /** A long tin shed with a row of roller doors, and light let in under the eaves. */
  works(): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      const h = max(5.4, b.levels * 3.6 + 1.6) - n * 0.4;
      this.body(w, d, h, "metal");
      if (min(w, d) < 34) this.pitched(w, d, h, 0.1, 0.3, true, "metal");
      else this.flatRoof(w, d, h, n);
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        heap.panel(wall, 0, 0.55, 0.04, wall.length, 1.1, "#c9ced8", "brick");
        if (!front) {
          for (const t of spread(wall.length - 2, 6)) if (this.bare(wall, t)) heap.panel(wall, t, h - 1.1, 0.05, 4, 0.8, PAINT.white, "window");
          continue;
        }
        heap.panel(wall, 0, h - 0.75, 0.05, wall.length - 0.1, 0.7, b.trim, "plain");
        const doors = spread(wall.length - 1, 6.4).filter((t) => this.bare(wall, t - 2) && this.bare(wall, t + 2));
        doors.forEach((t, i) => {
          // The office is at one end, and the rest are for lorries.
          if (i || doors.length < 2) return this.roller(wall, min(4.2, wall.length - 1), 3.7, t);
          heap.panel(wall, t - 0.9, 1.05, 0.09, 1.05, 2.1, b.trim, "plain");
          heap.panel(wall, t + 0.9, 1.6, 0.07, 1.6, 1.2, PAINT.white, "window");
          heap.shelf(wall, t, 2.5, 0, 4.2, 1.2, 0.14, b.trim, "metal", 0.2);
        });
        const name = front[3][0];
        if (name !== undefined) this.hang(wall, name, 0, h - 0.8, min(wall.length - 1, 8), 0.04);
      }
    });
  }

  /** A supermarket or a big store: one storey, a long glass front and a sign to be seen from the road. */
  market(): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      const h = 5.6 + (b.levels - 1) * 3.4 - n * 0.3;
      this.body(w, d, h, "plaster");
      this.flatRoof(w, d, h, n);
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        heap.panel(wall, 0, h - 1.15, 0.05, wall.length - 0.1, 0.5, b.trim, "plain");
        if (!front) continue;
        const wide = wall.length * 0.72;
        const [, , gap, names] = front;
        heap.panel(wall, 0, 1.5, 0.07, wide, 2.8, PAINT.white, "shopfront", max(1, round(wide / 3)));
        heap.shelf(wall, 0, 3.2, 0, wide + 1.2, min(3, max(0.6, gap - 1.6)), 0.3, b.trim);
        // The bit over the doors stands up above the roof to hold the sign.
        const name = names[0];
        if (name === undefined || wall.length < 7) continue;
        const board = min(wall.length - 1, 11);
        heap.panel(wall, 0, h - 0.2, 0.16, board + 0.8, 3, b.trim, "plain");
        this.hang(wall, name, 0, h - 0.1, board, 0.04);
      }
    });
  }

  /** Bands of glass all the way up. */
  office(): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      const h = 3.8 + (max(1, b.levels) - 1) * 3.3 - n * 0.2;
      this.body(w, d, h, "plaster");
      this.flatRoof(w, d, h, n);
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        const panes = max(1, round(wall.length / 2.6));
        for (let level = 0; level < b.levels; level++) {
          const z = level * 3.3 + 1.95;
          if (!level && this.ground(...this.world(wall, 0, 0.4)) > b.floor + 1) continue;
          heap.panel(wall, 0, front && !level ? 1.5 : z, 0.05, wall.length - 1, front && !level ? 2.8 : 1.7, PAINT.white, "shopfront", panes);
          if (b.near && level) heap.shelf(wall, 0, z - 1.05, 0, wall.length - 0.6, 0.16, 0.16, b.trim);
        }
        if (!front) continue;
        heap.shelf(wall, 0, 3.05, 0, min(5, wall.length - 1), min(2, max(0.5, front[2] - 1.6)), 0.24, b.trim);
        const name = front[3][0];
        if (name !== undefined) this.hang(wall, name, 0, 3.62, min(wall.length - 0.6, 6));
      }
    });
  }

  /** Brick with a verandah along the platform side and the other one, and its name over the doors. */
  station(): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      const h = 4 + (b.levels - 1) * 3.2 - n * 0.2;
      this.body(w, d, h, "brick");
      this.pitched(w, d, h, 0.24, 0.5, true, "metal");
      const long = max(w, d);
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        for (let level = 1; level < b.levels; level++) this.windows(wall, 1.9 + level * 3.2, 1.2, 1.6, 3);
        if (wall.length < long - 0.1) {
          this.windows(wall, 1.9, 1.1, 1.7, 3);
          continue;
        }
        this.frontDoor(wall);
        for (const t of spread(wall.length - 1, 3.2)) if (Math.abs(t) > 1.4 && this.bare(wall, t)) heap.panel(wall, t, 1.8, 0.05, 1.1, 1.7, PAINT.white, "window");
        const reach = min(2.4, (front?.[2] ?? 4) - 1.4);
        if (reach > 0.9) {
          heap.shelf(wall, 0, 3.15, 0, wall.length + 0.6, reach, 0.18, b.roof, "metal", 0.4);
          const posts = max(2, round(wall.length / 3.6) + 1);
          const low = this.ground(...this.world(wall, 0, reach)) - b.floor - 0.3;
          for (let i = 0; i < posts; i++) {
            const [x, y] = wall.spot((i / (posts - 1) - 0.5) * (wall.length - 0.3), 0, reach - 0.15);
            heap.box(0.16, 0.16, 2.9 - low, [x, y, low], PAINT.white);
          }
        }
        const name = front?.[3][0] ?? b.fronts[0]?.[3][0];
        if (name !== undefined && !n) this.hang(wall, name, 0, reach > 0.9 ? 3.3 : 3.72, min(wall.length - 1, 5.4), max(0, reach > 0.9 ? reach : 0));
      }
    });
  }

  church(): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      const h = (n ? 3.6 : 5.4) - n * 0.1;
      this.body(w, d, h, "brick");
      this.pitched(w, d, h, 0.55, 0.35, true, "roof");
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        if (!front) this.windows(wall, 2.7, 0.9, 2.5, 2.8);
        else this.frontDoor(wall);
      }
      if (n) return;
      // The tower goes at one end of the longer way, half in and half out.
      const long = w >= d;
      const [x, y] = long ? [-w / 2 + 1.2, 0] : [0, -d / 2 + 1.2];
      const base = min(0, b.low - b.floor) - 0.4;
      const wide = min(4, max(2.6, min(w, d) * 0.4));
      const high = h + min(w, d) * 0.55 + 3.4;
      heap.box(wide, wide, high - base, [x, y, base], b.wall, "brick");
      heap.box(wide + 0.4, wide + 0.4, 0.35, [x, y, high], b.trim, "plain", { bottom: true });
      heap.box(wide + 0.1, wide + 0.1, wide * 1.7, [x, y, high + 0.35], b.roof, "roof", { taper: 0.03 });
    });
  }
}

export function putUp(b: Building, ground: (x: number, y: number) => number): { geo: THREE.BufferGeometry | null; signs: Hung[]; pots: Pot[] } {
  const builder = new Builder(b, ground);
  const geo = builder.build();
  return { geo, signs: builder.signs, pots: builder.pots };
}

