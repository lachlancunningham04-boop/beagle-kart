// How one part of the world builds and the next one doesn't. packages/town/src/regions.ts picks
// which of these a building is, and docs/regions says where each one comes from. Everything is
// a bit fatter and rounder than the real thing, so you can tell them apart from a kart.

import { PAINT } from "./kit";
import type { Skin } from "./skins";
import { Wall, Yard, floor, max, min, round, spread, type V } from "./yard";

const BRICK = "#c96f52";

interface Porch {
  z?: number; // its floor
  wide?: number;
  reach?: number;
  high?: number; // from its floor to the underside of its roof
  drop?: number;
  every?: number; // between posts
  post?: number;
  deck?: boolean;
  rail?: Skin | null; // what's between the posts
  frieze?: Skin | null; // and along the top of them
  gate?: boolean; // whether to leave a way in through the middle
  roof?: string;
}

/** What a region adds to the buildings found everywhere. */
export class Local extends Yard {
  /** A verandah along one wall. Says how far it came out, or 0 if there was no room for one. */
  private porch(wall: Wall, room: number, v: Porch): number {
    const { heap, b } = this;
    const { z = 0, wide = wall.length, high = 2.6, drop = 0.35, every = 2.6, post = 0.15, deck = true, rail = null, frieze = null, gate = true, roof = b.roof } = v;
    const reach = min(v.reach ?? 2, room);
    if (reach < 0.8 || wide < 2) return 0;
    const edge = reach - post / 2 - 0.05;
    const low = this.ground(...this.world(wall, 0, reach)) - b.floor - 0.3;
    if (deck) heap.shelf(wall, 0, z - 0.16, 0, wide, reach, 0.18, "#d9a06c", "plank");
    heap.shelf(wall, 0, z + high + drop, 0, wide + 0.4, reach + 0.25, 0.14, roof, "metal", drop);
    const posts = max(2, round(wide / every) + 1);
    const step = (wide - post) / (posts - 1);
    for (let i = 0; i < posts; i++) {
      const [x, y] = wall.spot(i * step - (wide - post) / 2, 0, edge);
      const foot = z > 1 ? z : min(low, z);
      heap.box(post, post, z + high + 0.1 - foot, [x, y, foot], PAINT.white);
      if (i === posts - 1) continue;
      const t = (i + 0.5) * step - (wide - post) / 2;
      if (frieze) heap.shelf(wall, t, z + high - 0.34, edge - 0.03, step - post, 0.06, 0.4, PAINT.white, frieze);
      if (!rail || (gate && Math.abs(t) < step * 0.6)) continue;
      heap.shelf(wall, t, z + 0.1, edge - 0.03, step - post, 0.06, 0.75, PAINT.white, rail);
      heap.shelf(wall, t, z + 0.85, edge - 0.07, step, 0.14, 0.09, PAINT.white);
    }
    return reach;
  }

  /** Steps from somewhere up in the air down to the grass. */
  private steps(wall: Wall, from: number, room: number, wide = 1.5): void {
    const { heap, b } = this;
    const drop = b.floor - this.ground(...this.world(wall, 0, from + 1));
    if (drop < 0.35) return;
    const run = min(room, drop * 1.15);
    const count = min(b.near ? 9 : 4, max(2, round(drop / 0.24)));
    if (run < 0.7) return;
    for (let i = 0; i < count; i++) {
      heap.shelf(wall, 0, -((i + 1) * drop) / (count + 1) - 0.12, from + (i * run) / count, wide, run / count + 0.04, 0.14, "#e0a468", "plank");
    }
    if (b.near) for (const side of [-1, 1]) heap.shelf(wall, side * (wide / 2 + 0.04), -0.05, from, 0.09, run, 0.24, PAINT.white, "plain", drop - 0.15);
  }

  private chimney(x: number, y: number, z: number, paint = BRICK): void {
    this.heap.box(0.75, 0.75, 1.9, [x, y, z], paint, "brick");
    this.heap.box(0.95, 0.95, 0.16, [x, y, z + 1.9], PAINT.white);
    this.heap.box(0.32, 0.32, 0.42, [x, y, z + 2.06], "#d9774f", "plain", { taper: 0.8 });
  }

  /** The windows of an ordinary house, with the door in the middle of the front. */
  private openings(wall: Wall, levels = this.b.levels, storey = 2.8, w = 1.25, h = 1.4): void {
    const front = this.front(wall);
    for (let level = 0; level < levels; level++) {
      if (!front || level) this.windows(wall, level * storey + 1.6, w, h, 3.3);
      else for (const side of [-1, 1]) this.beside(wall, side * (wall.length / 4 + 0.5));
    }
    if (front) this.frontDoor(wall);
  }

  /** The bit out the back or down the side that everybody adds later. */
  private leanTo(w: number, d: number, n: number, skin: Skin): boolean {
    if (!n) return false;
    if (w * d < 12) return true;
    this.body(w, d, 2.5, skin);
    this.pitched(w, d, 2.5, 0.12, 0.25, false, "metal");
    for (const wall of this.walls(n)) {
      this.windows(wall, 1.5, 1.1, 1.2, 3.6);
      if (this.front(wall)) this.frontDoor(wall);
    }
    return true;
  }

  // Houses

  /** Timber and tin up on stumps, with a verandah to catch the breeze and room for the car under it. */
  queenslander(): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      const h = 3.1 - n * 0.14;
      const ground = min(-0.6, b.low - b.floor) - 0.3;
      heap.box(w, d, h + 0.3, [0, 0, -0.3], b.wall, "board", { bottom: true });
      heap.box(max(1, w - 0.7), max(1, d - 0.7), -0.3 - ground, [0, 0, ground], PAINT.white, "batten", { top: false });
      if (b.near) for (const wall of this.walls(n)) for (const t of spread(wall.length, 2.8)) {
        const [x, y] = wall.spot(t, 0, -0.16);
        heap.box(0.28, 0.28, -0.3 - ground, [x, y, ground], "#8a7f86", "plain", { top: false });
      }
      this.pitched(w, d, h, n ? 0.2 : 0.36, 0.35, false, "metal");
      if (!n) heap.box(0.7, 0.7, 0.7, [0, 0, h + min(w, d) * 0.36 + 0.1], b.roof, "metal", { taper: 0.7 }); // lets the heat out
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        this.openings(wall, 1);
        if (!front) {
          // A tin hood over each window, for the sun.
          if (b.near) for (const t of spread(wall.length - 0.8, 3.3)) if (this.bare(wall, t)) heap.shelf(wall, t, 2.36, 0, 1.7, 0.65, 0.08, b.roof, "metal", 0.3);
          continue;
        }
        const reach = this.porch(wall, front[2] - 1.2, { reach: 2.3, high: 2.45, drop: 0.35, rail: b.near ? "batten" : "board", frieze: b.near ? "batten" : null });
        this.steps(wall, reach, front[2] - reach - 0.4);
      }
    });
  }

  /** Flat cement sheet and a low tin roof: a beach house from the fifties. */
  fibro(): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      if (n && w * d < 12) return;
      const h = 2.65 - n * 0.14;
      this.body(w, d, h, "fibro");
      this.pitched(w, d, h, 0.15, 0.45, true, "metal");
      for (const wall of this.walls(n)) {
        this.openings(wall, 1, 2.8, 1.7, 1.2);
        heap.panel(wall, 0, 0.1, 0.03, wall.length, 0.5, b.trim, "plain"); // painted along the bottom to match the door
        const front = this.front(wall);
        if (!front) continue;
        const wide = min(3.4, wall.length * 0.5);
        const reach = min(1.8, front[2] - 1);
        if (reach < 0.7) continue;
        heap.shelf(wall, 0, 2.4, 0, wide, reach, 0.12, b.trim, "metal", -0.25);
        heap.shelf(wall, 0, -0.3, 0, wide, reach, 0.34, "#d7d3cf");
        const low = min(0, this.ground(...this.world(wall, 0, reach)) - b.floor) - 0.3;
        for (const side of [-1, 1]) {
          const [x, y] = wall.spot(side * (wide / 2 - 0.15), 0, reach - 0.15);
          heap.box(0.1, 0.1, 2.6 - low, [x, y, low], PAINT.white);
        }
      }
    });
  }

  /** A door, a window each side, a bullnose verandah and a chimney at each end. */
  cottage(): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      if (this.leanTo(w, d, n, "board")) return;
      const h = 3;
      this.body(w, d, h, "board");
      const steep = 0.34;
      this.pitched(w, d, h, steep, 0.25, b.seed % 2 > 0, "metal");
      const long = w >= d;
      for (const side of [-1, 1]) {
        const along = side * (max(w, d) / 2 - 1);
        this.chimney(long ? along : 0.5, long ? 0.5 : along, h + (b.seed % 2 ? min(w, d) * steep * 0.55 : 0.3), b.seed % 3 ? BRICK : "#ecd19c");
      }
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        this.openings(wall, 1, 2.8, 1.05, 1.6);
        if (!front) continue;
        this.porch(wall, front[2] - 0.8, { reach: 1.7, high: 2.35, drop: 0.4, frieze: "lace", post: 0.13, roof: b.seed % 4 ? b.roof : PAINT.white });
        if (b.near && front[2] > 2.6) {
          // Barley sugar stripes on the tin.
          for (const t of spread(wall.length, 1.2)) heap.shelf(wall, t, 2.77, 0.02, 0.5, 1.95, 0.13, b.trim, "metal", 0.4);
        }
      }
    });
  }

  /** Convict-cut sandstone, everything in its place on either side of the door. */
  georgian(): void {
    const { heap, b } = this;
    const levels = max(b.levels, b.parts[0]![2] * b.parts[0]![3] > 70 ? 2 : 1);
    this.each((w, d, n) => {
      if (this.leanTo(w, d, n, "ashlar")) return;
      const h = levels * 3 + 0.3;
      this.body(w, d, h, "ashlar");
      this.pitched(w, d, h, 0.3, 0.22, false, "roof");
      const long = w >= d;
      for (const side of [-1, 1]) {
        const along = side * (max(w, d) / 2 - 0.5);
        this.chimney(long ? along : 0, long ? 0 : along, h - 0.3, b.wall);
      }
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        for (let level = 0; level < levels; level++) {
          const z = level * 3 + 1.65;
          const count = max(1, floor((wall.length - 0.6) / 2.4) | 1); // always an odd number, with the door in the middle
          for (let i = 0; i < count; i++) {
            const t = ((i + 0.5) / count - 0.5) * (wall.length - 0.4);
            if ((front && !level && Math.abs(t) < 0.4) || !this.bare(wall, t)) continue;
            heap.panel(wall, t, z, 0.05, 0.95, 1.65, PAINT.white, "window");
            if (b.near) {
              heap.shelf(wall, t, z + 0.84, 0, 1.3, 0.09, 0.26, "#fff0cf");
              heap.shelf(wall, t, z - 0.98, 0, 1.2, 0.18, 0.14, "#fff0cf");
              if (front) for (const side of [-1, 1]) heap.panel(wall, t + side * 0.7, z, 0.07, 0.4, 1.6, b.trim, "board");
            }
          }
          if (level) heap.shelf(wall, 0, level * 3 + 0.12, 0, wall.length + 0.1, 0.1, 0.18, "#fff0cf");
        }
        if (!front) continue;
        this.frontDoor(wall);
        heap.panel(wall, 0, 2.38, 0.09, 1.4, 0.5, PAINT.white, "glass");
        for (const side of [-1, 1]) heap.shelf(wall, side * 0.75, 0, 0, 0.2, 0.22, 2.65, PAINT.white);
        heap.shelf(wall, 0, 2.65, 0, 1.9, 0.4, 0.2, PAINT.white);
      }
    });
  }

  /** A row of them, each with two storeys of iron lace and a bit of a show along the top. */
  terrace(): void {
    const { heap, b } = this;
    const levels = max(2, b.levels);
    this.each((w, d, n) => {
      const h = levels * 3.2 - n * 0.4;
      this.body(w, d, h, n % 2 ? "brick" : "plaster");
      this.flatRoof(w, d, h, n);
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        if (!front) {
          for (let level = 0; level < levels; level++) this.windows(wall, 1.8 + level * 3.2, 1, 1.6, 4);
          continue;
        }
        const homes = max(1, round(wall.length / 5.2));
        const wide = wall.length / homes;
        const reach = min(1.7, front[2] - 0.6);
        for (let i = 0; i < homes; i++) {
          const t = (i + 0.5) * wide - wall.length / 2;
          if (!this.bare(wall, t)) continue;
          for (let level = 0; level < levels; level++) {
            const z = level * 3.2;
            heap.panel(wall, t - wide * 0.24, z + 1.2, 0.07, 1, 2.3, level ? PAINT.white : b.trim, level ? "window" : "plain");
            heap.panel(wall, t + wide * 0.18, z + 1.45, 0.06, wide * 0.36, 1.8, PAINT.white, "window");
            if (reach < 0.7) continue;
            if (level) heap.shelf(wall, t, z - 0.1, 0, wide, reach, 0.18, PAINT.white, "plank");
            heap.shelf(wall, t, z + 2.45, reach - 0.12, wide - 0.2, 0.07, 0.42, PAINT.white, "lace");
            if (level) heap.shelf(wall, t, z + 0.08, reach - 0.12, wide - 0.2, 0.08, 0.9, PAINT.white, "lace");
          }
          if (reach > 0.7) heap.shelf(wall, t, levels * 3.2 - 0.12, 0, wide, reach + 0.15, 0.13, b.roof, "metal", 0.35);
          // The parapet, with its curly bit in the middle and an urn on each party wall.
          heap.shelf(wall, t, h - 0.05, -0.2, wide, 0.32, 0.75, b.wall);
          heap.shelf(wall, t, h + 0.65, -0.25, wide, 0.45, 0.14, PAINT.white);
          heap.shelf(wall, t, h + 0.79, -0.15, wide * 0.44, 0.24, 0.55, b.wall);
          heap.shelf(wall, t, h + 1.3, -0.2, wide * 0.5, 0.34, 0.12, PAINT.white);
        }
        for (let i = 0; i <= homes; i++) {
          const t = (i * wide - wall.length / 2) * (1 - 0.24 / wall.length);
          if (reach > 0.7) heap.shelf(wall, t, -0.6, 0, 0.24, reach, levels * 3.2 + 0.5, b.wall, "plaster");
          const [x, y] = wall.spot(t, 0, -0.03);
          heap.box(0.36, 0.36, 1.2, [x, y, h], PAINT.white);
          if (b.near) heap.turned([[0.12, 0], [0.24, 0.22], [0.1, 0.46], [0, 0.6]], [x, y, h + 1.2], PAINT.white, "plain", 6);
        }
        for (let i = 0; i < homes; i += 1) {
          const [x, y] = wall.spot(i * wide - wall.length / 2 + 0.5, 0, -min(d, w) * 0.35);
          this.chimney(x, y, h - 0.4);
        }
      }
    });
  }

  /** Cream brick with a stepped front, a window round the corner and a low fence to match. */
  creambrick(): void {
    this.veneer("creambrick");
  }

  /** The brick house in every street since the seventies: tiles, big windows and a double garage. */
  brick(): void {
    this.veneer("brick");
  }

  private veneer(which: "creambrick" | "brick"): void {
    const { heap, b } = this;
    const cream = which === "creambrick";
    const [band, storey] = [cream ? "#9c5a48" : PAINT.white, 2.75];
    this.each((w, d, n) => {
      if (n && w * d < 12) return;
      const h = b.levels * storey + 0.1 - n * 0.16;
      this.body(w, d, h, "brick");
      this.pitched(w, d, h, 0.27, 0.6, false, "roof");
      if (cream && !n) this.chimney(w * 0.28, d * 0.12, h + 0.4, b.wall);
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        if (cream) for (const z of [0.55, 0.85]) heap.panel(wall, 0, z, 0.03, wall.length, 0.13, band, "plain");
        for (let level = front ? 1 : 0; level < b.levels; level++) this.windows(wall, level * storey + 1.5, 1.6, 1.25, 3.6);
        if (!front) continue;
        const side = b.seed % 2 ? 1 : -1;
        const room = front[2];
        const roomy = wall.length > 9;
        // One end steps out towards the street with a big window in it. The other end has the car.
        const out = min(1.4, room - 1.5);
        const wide = wall.length * (roomy ? 0.36 : 0.45);
        const t = -side * (wall.length / 2 - wide / 2);
        if (out > 0.5) {
          const low = min(0, b.low - b.floor) - 0.4;
          heap.shelf(wall, t, low, 0, wide, out, storey - low, b.wall, "brick");
          heap.shelf(wall, t, storey - 0.02, 0, wide + 0.9, out + 0.5, 0.2, b.roof, "roof", -0.02);
          heap.shelf(wall, t, storey + 0.7, 0, wide * 0.9, out + 0.3, 0.12, b.roof, "roof", 0.62);
        }
        heap.panel(wall, t, 1.45, max(0, out > 0.5 ? out : 0) + 0.06, min(3, wide - 0.8), 1.5, PAINT.white, "shopfront", 2);
        if (cream && b.near) heap.shelf(wall, t, 2.24, max(0, out > 0.5 ? out : 0), min(3.2, wide - 0.6), 0.7, 0.08, b.trim, "metal", 0.3);
        const door = t + side * (wide / 2 + 1);
        heap.panel(wall, door, 1.05, 0.09, 1.05, 2.1, b.trim, "plain");
        heap.shelf(wall, door, -0.4, 0, 1.9, 1.1, 0.42, "#d7d3cf");
        if (roomy) this.roller(wall, min(4.6, wall.length * 0.36), 2.2, side * (wall.length / 2 - min(4.6, wall.length * 0.36) / 2 - 0.5));
        // The front fence is the same brick as the house.
        if (b.near && cream && room > 4.5) {
          const low = this.ground(...this.world(wall, 0, room - 1)) - b.floor;
          heap.shelf(wall, -side * wall.length * 0.2, low - 0.2, room - 1.1, wall.length * 0.55, 0.24, 0.75, b.wall, "brick");
          heap.shelf(wall, -side * wall.length * 0.2, low + 0.55, room - 1.16, wall.length * 0.56, 0.36, 0.12, band);
        }
      }
    });
  }

  /** Between the wars: dark brick, a big gable to the street and a porch on fat stubby piers. */
  bungalow(): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      if (n && w * d < 12) return;
      const h = 2.85 - n * 0.15;
      this.body(w, d, h, "brick");
      this.pitched(w, d, h, 0.3, 0.7, false, "roof");
      if (!n) this.chimney(-w * 0.28, d * 0.15, h + 0.5);
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        this.openings(wall, 1);
        if (!front) continue;
        const reach = min(2.2, front[2] - 1.2);
        const wide = min(5.4, wall.length * 0.62);
        if (reach < 0.9) continue;
        const side = b.seed % 2 ? 0.5 : -0.5;
        const t = side * (wall.length - wide) * 0.8;
        const low = min(0, this.ground(...this.world(wall, 0, reach)) - b.floor) - 0.3;
        heap.shelf(wall, t, low, 0, wide, reach, 0.05 - low, "#d9774f", "paver");
        this.gable(wall, t, 2.65, wide + 0.9, wide * 0.24, reach + 0.45);
        for (const end of [-1, 1]) {
          const [x, y] = wall.spot(t + end * (wide / 2 - 0.35), 0, reach - 0.35);
          heap.box(0.72, 0.72, 1.15 - low, [x, y, low], b.wall, "brick");
          heap.box(0.62, 0.62, 1.55, [x, y, 1.15], PAINT.white, "plain", { taper: 0.66 });
        }
        for (const end of [-1, 1]) heap.shelf(wall, t + end * (wide / 4 + 0.2), 0.05, reach - 0.42, wide / 2 - 1.4, 0.24, 0.72, b.wall, "brick");
      }
    });
  }

  /** A gable sticking out over something, facing the street. */
  private gable(wall: Wall, t: number, z: number, wide: number, rise: number, reach: number, skin: Skin = "roof"): void {
    const { heap, b } = this;
    const at = (side: number, up: number, off: number): V => wall.spot(t + side, z + up, off);
    const back = -wide * 0.5;
    const half = wide / 2;
    heap.face([at(-half, 0, reach), at(half, 0, reach), at(0, rise, reach)], "#fff4dc", "board");
    heap.face([at(half, 0, reach + 0.12), at(half, 0, back), at(0, rise, back), at(0, rise, reach + 0.12)], b.roof, skin);
    heap.face([at(-half, 0, back), at(-half, 0, reach + 0.12), at(0, rise, reach + 0.12), at(0, rise, back)], b.roof, skin);
    heap.shelf(wall, t, z - 0.2, 0, wide, reach + 0.05, 0.2, PAINT.white);
  }

  // Flats

  /** Three floors of brick around a stairwell, no lift, every window the same. */
  walkup(): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      const h = b.levels * 2.9 + 0.3 - n * 0.14;
      this.body(w, d, h, "brick");
      this.pitched(w, d, h, 0.17, 0.4, false, "roof");
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        if (!front || wall.length < 7) {
          for (let level = 0; level < b.levels; level++) this.windows(wall, level * 2.9 + 1.6, 1.5, 1.25, 3.2);
          if (front) this.frontDoor(wall);
          continue;
        }
        // Glass blocks up the stairs, over the door.
        heap.panel(wall, 0, h / 2 + 1.1, 0.06, 1.3, h - 2.9, PAINT.white, "glass");
        this.frontDoor(wall);
        heap.shelf(wall, 0, 2.4, 0, 2.6, min(1.3, max(0.5, front[2] - 1)), 0.16, b.trim);
        const reach = min(1.2, front[2] - 0.6);
        const half = wall.length / 2 - 1.1;
        const each = max(1, round(half / 5));
        for (const side of [-1, 1]) for (let i = 0; i < each; i++) {
          const t = side * (1.1 + ((i + 0.5) * half) / each);
          if (!this.bare(wall, t)) continue;
          for (let level = 0; level < b.levels; level++) {
            const z = level * 2.9;
            heap.panel(wall, t, z + 1.35, 0.06, min(2.6, half / each - 0.7), 1.9, PAINT.white, "shopfront");
            if (!level || reach < 0.6) continue;
            const wide = half / each - 0.6;
            heap.shelf(wall, t, z - 0.05, 0, wide, reach, 0.18, PAINT.white);
            heap.shelf(wall, t, z + 0.13, reach - 0.1, wide, 0.1, 0.8, level % 2 ? "#ffe9b4" : b.trim, "batten");
          }
        }
      }
    });
  }

  // Shops

  /** The walls of a shop, and whatever goes on over the footpath. */
  private trade(top: number, face: (wall: Wall, h: number, gap: number, names: number[]) => void, skin: Skin = "plaster"): void {
    const { b } = this;
    this.each((w, d, n) => {
      const h = 4.1 + (b.levels - 1) * 3.2 - n * 0.13;
      this.body(w, d, h, skin);
      this.flatRoof(w, d, h, n);
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        for (let level = front ? 1 : 0; level < b.levels; level++) this.windows(wall, 2 + level * 3.2, 1.25, 1.55, front ? 2.5 : 4.2, !!front && b.near);
        if (!front) continue;
        this.shopfront(wall, 0, front[3], false);
        face(wall, h + top, front[2], front[3]);
      }
    });
  }

  /** Each shop's own false front, standing up higher than the roof behind it. */
  private fronts(wall: Wall, h: number, count: number, draw: (t: number, wide: number, i: number) => void): void {
    const shops = max(1, count, round(wall.length / 9));
    const wide = wall.length / shops;
    for (let i = 0; i < shops; i++) {
      const t = (i + 0.5) * wide - wall.length / 2;
      this.heap.shelf(wall, t, h - 0.1, -0.24, wide, 0.32, 0.9, this.b.wall, "plaster");
      this.heap.shelf(wall, t, h + 0.78, -0.3, wide, 0.46, 0.15, this.b.trim);
      draw(t, wide, i + (this.b.seed % 3));
    }
  }

  /** A country main street: posts at the kerb, a tin roof over the footpath and a false front. */
  verandah(): void {
    const { heap, b } = this;
    this.trade(0, (wall, h, gap, names) => {
      const reach = this.porch(wall, gap - 1.2, { reach: 3, high: 2.9, drop: 0.35, deck: false, every: 3.4, frieze: b.near ? "batten" : null, post: 0.18 });
      if (reach && b.near) for (const t of spread(wall.length, 1.6)) heap.shelf(wall, t, 3.27, 0.02, 0.75, reach + 0.24, 0.13, b.trim, "metal", 0.35);
      this.fronts(wall, h, names.length, (t, wide, i) => {
        if (i % 3 === 1) return;
        heap.shelf(wall, t, h + 0.9, -0.2, wide * (i % 3 ? 0.4 : 0.62), 0.26, 0.7, b.wall);
        heap.shelf(wall, t, h + 1.6, -0.26, wide * (i % 3 ? 0.46 : 0.68), 0.4, 0.13, b.trim);
      });
    });
  }

  /** A suburban strip: a flat awning hung off the wall on rods, and a parapet with the date on it. */
  parapet(): void {
    const { heap, b } = this;
    this.trade(0, (wall, h, gap, names) => {
      const reach = min(2.8, gap - 1.3);
      if (reach > 0.8) {
        heap.shelf(wall, 0, 2.95, 0, wall.length - 0.05, reach, 0.34, PAINT.white);
        heap.shelf(wall, 0, 2.98, reach, wall.length - 0.05, 0.06, 0.28, b.trim);
        if (b.near) for (const t of spread(wall.length, 3)) heap.shelf(wall, t, 4.6, 0, 0.07, reach - 0.2, 0.07, "#8890a6", "plain", 1.3);
      }
      this.fronts(wall, h, names.length, (t, wide, i) => {
        if (i % 3 === 0) {
          // A gable cut off at the shoulders.
          for (const [k, share] of [0.7, 0.46, 0.22].entries()) heap.shelf(wall, t, h + 0.9 + k * 0.36, -0.2, wide * share, 0.26, 0.4, b.wall, "plaster");
        } else if (i % 3 === 1) {
          const [x, y] = wall.spot(t, 0, -0.05);
          heap.box(1.5, 1.5, 0.3, [x, y, h + 0.9], b.trim);
          heap.turned([[0.12, 0], [0.42, 0.3], [0.42, 0.62], [0, 1.05]], [x, y, h + 1.2], PAINT.white, "plain", 8);
        }
        heap.panel(wall, t, h + 0.32, 0.1, min(2.4, wide * 0.4), 0.42, PAINT.white, "plain");
      });
    });
  }

  /** Concrete and paint: speed lines, a fin up the middle and nothing with a corner if it can help it. */
  deco(): void {
    const { heap, b } = this;
    this.trade(0, (wall, h, gap, names) => {
      const reach = min(2.8, gap - 1.3);
      if (reach > 0.8) {
        heap.shelf(wall, 0, 2.95, 0, wall.length - 0.3, reach, 0.4, PAINT.white);
        for (const z of [3.02, 3.2]) heap.shelf(wall, 0, z, reach, wall.length - 0.3, 0.05, 0.08, b.trim);
      }
      this.fronts(wall, h, names.length, (t, wide) => {
        for (const z of [0.1, 0.34, 0.58]) heap.shelf(wall, t, h + z - 0.2, 0.05, wide * 0.94, 0.09, 0.1, b.trim);
        const fin = min(1.5, wide * 0.2);
        const foot = 4.45;
        const top = h + 2.2;
        heap.shelf(wall, t, foot, 0, fin, 0.4, top - foot, PAINT.white);
        for (const [k, share] of [1.9, 2.9].entries()) heap.shelf(wall, t, foot, 0, fin * share, 0.3 - k * 0.1, top - foot - 0.6 * (k + 1), k ? b.wall : b.trim, "plaster");
        heap.shelf(wall, t, foot + 0.2, 0.4, fin * 0.3, 0.12, top - foot + 0.5, b.trim);
        // Portholes.
        for (const side of [-1, 1]) {
          const eye = wide * 0.36;
          if (eye < fin * 1.45 + 0.6) continue;
          heap.panel(wall, t + side * eye, h + 0.42, 0.16, 0.7, 0.7, PAINT.white, "glass");
        }
      });
    });
  }

  // Places of worship. Built with the same care as each other, and nothing silly done to any of them.

  /** A cross on top of something. */
  private cross(x: number, y: number, z: number, along: boolean, paint: string = PAINT.white): void {
    this.heap.box(0.16, 0.16, 1.3, [x, y, z], paint);
    this.heap.box(along ? 0.16 : 0.75, along ? 0.75 : 0.16, 0.16, [x, y, z + 0.75], paint);
  }

  /** The end wall that faces the street, or one of them if neither does. */
  private endWall(n: number): Wall {
    const walls = this.walls(n);
    const short = min(...walls.map((wall) => wall.length)) + 0.1;
    const ends = walls.filter((wall) => wall.length < short);
    return ends.find((wall) => this.front(wall)) ?? ends[0]!;
  }

  private nave(n: number, w: number, d: number, h: number, skin: Skin, steep: number, tiles: Skin): void {
    this.body(w, d, h, skin);
    this.pitched(w, d, h, steep, 0.35, true, tiles, skin);
    for (const wall of this.walls(n)) {
      if (this.front(wall) || (!n && wall.side === this.endWall(n).side)) continue;
      this.windows(wall, h * 0.52, 0.8, h * 0.46, 2.6);
      if (this.b.near && skin === "brick") for (const t of spread(wall.length, 2.6).slice(1)) this.heap.shelf(wall, t - (wall.length / floor(wall.length / 2.6)) / 2, -0.6, 0, 0.45, 0.6, h * 0.75 + 0.6, this.b.wall, "brick");
    }
  }

  /** Brick, with the porch and the round window on the end. */
  chapel(): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      const h = n ? 3.4 : 5;
      this.nave(n, w, d, h, "brick", 0.55, "roof");
      if (n) return;
      const wall = this.endWall(n);
      const rise = min(w, d) * 0.55;
      const [x, y] = wall.spot(0, 0, 0.2);
      this.cross(x, y, h + rise + 0.2, wall.side % 2 > 0);
      this.rose(wall, h + rise * 0.3, 0.42, min(1.3, wall.length * 0.14));
      const wide = min(3.4, wall.length * 0.5);
      heap.shelf(wall, 0, -0.5, 0, wide, 1.6, 3.2, b.wall, "brick");
      this.gable(wall, 0, 2.7, wide + 0.5, wide * 0.42, 1.8);
      heap.panel(wall, 0, 1.15, 1.66, 1.5, 2.3, b.trim, "plank");
      for (const side of [-1, 1]) heap.panel(wall, side * min(wall.length / 2 - 0.9, wide / 2 + 1), 2.5, 0.06, 0.7, 2.4, PAINT.white, "window");
    });
  }

  private rose(wall: Wall, z: number, off: number, r: number): void {
    const ring = (k: number, out: number) => Array.from({ length: 10 }, (_, i): V => {
      const a = (i / 10) * Math.PI * 2;
      return wall.spot(Math.cos(a) * r * k, z + Math.sin(a) * r * k, out);
    });
    for (const [k, out, paint, skin] of [[1.2, off, PAINT.white, "plain"], [1, off + 0.03, "#7fb6f0", "glass"]] as const) {
      const p = ring(k, out);
      for (let i = 1; i < 9; i++) this.heap.face([p[0]!, p[i]!, p[i + 1]!], paint, skin);
    }
  }

  /** A little white timber one on stumps, with a bell out the front. */
  timber(): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      const h = n ? 2.8 : 3.7;
      this.nave(n, w, d, h, "board", 0.5, "metal");
      if (n) return;
      const wall = this.endWall(n);
      const [x, y] = wall.spot(0, 0, 0.1);
      this.cross(x, y, h + min(w, d) * 0.5 + 0.2, wall.side % 2 > 0, b.trim);
      const wide = min(2.8, wall.length * 0.5);
      heap.shelf(wall, 0, -0.2, 0, wide, 1.7, 2.7, b.wall, "board");
      this.gable(wall, 0, 2.5, wide + 0.4, wide * 0.4, 1.8, "metal");
      heap.panel(wall, 0, 1.1, 1.76, 1.3, 2.2, b.trim, "plank");
      this.steps(wall, 1.8, 2, 1.8);
      for (const side of [-1, 1]) if (wall.length > 5.5) heap.panel(wall, side * (wide / 2 + 0.8), 2, 0.06, 0.6, 1.7, PAINT.white, "window");
      const front = this.front(wall);
      if (!b.near || !front || front[2] < 4) return;
      const [bx, by] = wall.spot(wall.length / 2 + 0.6, 0, 1.6);
      const low = this.ground(...this.world(wall, wall.length / 2 + 0.6, 1.6)) - b.floor;
      for (const side of [-0.5, 0.5]) heap.box(0.16, 0.16, 2.8, [bx + side, by, low - 0.2], PAINT.white);
      heap.box(1.5, 0.9, 0.5, [bx, by, low + 2.6], b.roof, "metal", { taper: 0.2 });
      heap.turned([[0.36, 0], [0.24, 0.3], [0, 0.5]], [bx, by, low + 1.9], "#f0bc3c", "plain", 8);
    });
  }

  private readonly onion = (r: number) => [[r * 0.94, 0], [r * 1.12, r * 0.35], [r * 1.05, r * 0.75], [r * 0.7, r * 1.2], [r * 0.25, r * 1.55], [0, r * 1.9]] as const;
  private readonly bowl = (r: number) => [[r, 0], [r * 0.97, r * 0.3], [r * 0.8, r * 0.64], [r * 0.48, r * 0.9], [0, r * 1.02]] as const;

  /** A pointed doorway, standing up past the roof. */
  private archway(wall: Wall, wide: number, high: number, off: number, paint: string, inside: string): void {
    const { heap } = this;
    heap.shelf(wall, 0, -0.5, 0, wide, off, high + 0.5, paint, "plaster");
    const half = wide * 0.3;
    const p = ([[-half, 0], [half, 0], [half, high * 0.52], [half * 0.7, high * 0.68], [0, high * 0.84], [-half * 0.7, high * 0.68], [-half, high * 0.52]] as const).map(([t, z]) => wall.spot(t, z, off + 0.04));
    for (let i = 1; i < p.length - 1; i++) heap.face([p[0]!, p[i]!, p[i + 1]!], inside);
    heap.panel(wall, 0, 1.1, off + 0.07, half * 1.4, 2.2, "#a9693f", "plank");
  }

  /** A hall under a dome, and a minaret beside the door. */
  mosque(): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      const h = n ? 4 : 5.4;
      this.body(w, d, h, "plaster");
      this.flatRoof(w, d, h, n);
      for (const wall of this.walls(n)) if (!this.front(wall)) this.windows(wall, 2.5, 0.9, 2.5, 2.8);
      if (n) return;
      const r = min(5, min(w, d) * 0.3);
      heap.turned([[r * 1.08, 0], [r * 1.08, 1.2], [r, 1.2]], [0, 0, h - 0.5], b.wall, "plaster", 12);
      heap.turned(this.bowl(r), [0, 0, h + 0.7], b.roof, "plain", 12);
      heap.box(0.12, 0.12, 1.2, [0, 0, h + 0.6 + r], "#f0bc3c");
      const wall = this.walls(n).find((one) => this.front(one)) ?? this.endWall(n);
      this.archway(wall, min(5, wall.length * 0.5), h + 0.9, 0.7, b.wall, b.roof);
      const [x, y] = wall.spot(wall.length / 2 - 0.9, 0, 0.2);
      const [base, top] = [min(0, b.low - b.floor) - 0.4, h + r + 4];
      heap.box(1.7, 1.7, h + 0.8 - base, [x, y, base], b.wall, "plaster");
      heap.turned([[0.75, 0], [0.62, top - h - 0.8]], [x, y, h + 0.8], b.wall, "plaster", 8);
      heap.turned([[0.62, 0], [1.1, 0.25], [1.1, 0.7], [0.6, 0.7]], [x, y, top - 1.6], b.wall, "plain", 8);
      heap.turned([[0.62, 0], [0.62, 1.2]], [x, y, top - 0.9], b.wall, "plaster", 8);
      heap.turned(this.onion(0.68), [x, y, top + 0.3], b.roof, "plain", 8);
    });
  }

  /** White with golden domes, and the flag that says everyone is welcome to eat. */
  gurdwara(): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      const h = n ? 4 : 6.2;
      this.body(w, d, h, "plaster");
      this.flatRoof(w, d, h, n);
      for (const wall of this.walls(n)) {
        this.windows(wall, 2, 1.1, 1.9, 2.8);
        if (!n) this.windows(wall, 4.8, 1.1, 1.2, 2.8, false);
      }
      if (n) return;
      const r = min(3.6, min(w, d) * 0.22);
      heap.turned([[r, 0], [r, 0.9]], [0, 0, h - 0.4], b.wall, "plaster", 12);
      heap.turned(this.onion(r), [0, 0, h + 0.5], b.roof, "plain", 12);
      heap.box(0.12, 0.12, 0.9, [0, 0, h + 0.4 + r * 1.9], b.roof);
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        const at = [i * (w / 2 - 0.9), j * (d / 2 - 0.9)] as const;
        heap.box(1.5, 1.5, 1.7, [...at, h - 0.2], b.wall, "plaster");
        heap.turned(this.onion(0.75), [...at, h + 1.5], b.roof, "plain", 8);
      }
      const wall = this.walls(n).find((one) => this.front(one)) ?? this.endWall(n);
      this.archway(wall, min(4.6, wall.length * 0.5), 5.4, 0.8, b.wall, "#ffe2a0");
      const [x, y] = wall.spot(wall.length / 2 + 1, 0, 1);
      const low = this.ground(...this.world(wall, wall.length / 2 + 1, 1)) - b.floor;
      const top = h + 5.5;
      heap.box(0.7, 0.7, 1.1, [x, y, low - 0.2], b.wall);
      heap.box(0.24, 0.24, top - low, [x, y, low], "#f58a1f"); // the pole is wrapped in the same cloth
      const flag: V[] = [[x, y, top - 1.6], [x + 2.4, y, top - 0.7], [x, y, top - 0.1]];
      heap.face(flag, "#f58a1f");
      heap.face([flag[2]!, flag[1]!, flag[0]!], "#f58a1f");
    });
  }

  /** Red posts under a roof that turns up at the corners, and a smaller one on top of that. */
  temple(): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      const h = n ? 3.2 : 4.2;
      this.body(w, d, h + 0.35, "plaster", n ? "#fff0d8" : b.wall);
      this.swept(w, d, h, 1.1, min(w, d) * 0.22);
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        if (!front) this.windows(wall, 2, 1.2, 1.2, 3);
        else {
          heap.panel(wall, 0, 1.45, 0.07, min(3, wall.length * 0.4), 2.7, "#8c2a22", "plank");
          for (const t of spread(wall.length - 0.4, 2.4)) {
            const [x, y] = wall.spot(t, 0, 0.75);
            const low = min(0, this.ground(...this.world(wall, t, 0.75)) - b.floor) - 0.3;
            if (front[2] > 2.2) heap.box(0.36, 0.36, h - low, [x, y, low], b.wall);
          }
          heap.panel(wall, 0, h - 0.45, 0.09, min(4, wall.length * 0.5), 0.7, "#2f6f5a", "plain");
        }
      }
      if (n) return;
      const rise = min(w, d) * 0.22;
      const [w2, d2] = [w * 0.56, d * 0.56];
      heap.box(w2, d2, rise + 1.5, [0, 0, h], b.wall, "plaster");
      this.swept(w2, d2, h + rise + 1.5, 0.9, min(w2, d2) * 0.3);
    });
  }

  /** A hipped roof with a lift at each corner. */
  private swept(w: number, d: number, z: number, eave: number, rise: number): void {
    const { heap, b } = this;
    const long = w >= d;
    const [x, y] = [w / 2 + eave, d / 2 + eave];
    const lift = 0.6;
    const ridge = Math.abs(w - d) / 2 + 0.6;
    const tops: V[] = long ? [[-ridge, 0, z + rise + 0.4], [ridge, 0, z + rise + 0.4]] : [[0, -ridge, z + rise + 0.4], [0, ridge, z + rise + 0.4]];
    const corners: V[] = [[-x, -y, z + lift], [x, -y, z + lift], [x, y, z + lift], [-x, y, z + lift]];
    corners.forEach((from, i) => {
      const to = corners[(i + 1) % 4]!;
      const mid = (k: number): V => [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, z];
      const over = (p: V) => tops.reduce((a, c) => (Math.hypot(c[0] - p[0], c[1] - p[1]) < Math.hypot(a[0] - p[0], a[1] - p[1]) - 0.01 ? c : a));
      const [p, q] = [mid(0.25), mid(0.75)];
      const [s, t] = [over(from), over(to)];
      heap.face([from, p, s], b.roof, "roof");
      heap.face(s === t ? [p, q, s] : [p, q, t, s], b.roof, "roof");
      heap.face([q, to, t], b.roof, "roof");
      heap.face([[0, 0, z - 0.02], p, from], "#8c2a22");
      heap.face([[0, 0, z - 0.02], q, p], "#8c2a22");
      heap.face([[0, 0, z - 0.02], to, q], "#8c2a22");
    });
    const [a, c] = tops as [V, V];
    heap.box(long ? c[0] - a[0] + 0.6 : 0.3, long ? 0.3 : c[1] - a[1] + 0.6, 0.35, [0, 0, z + rise + 0.3], "#fff0b8");
  }
}
