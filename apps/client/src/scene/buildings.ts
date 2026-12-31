// Puts up any building from a town file: a few boxes with a roof, then windows, awnings, signs
// and balconies on the walls that show. Ported from tools/map-builder, so a town made in the
// browser is built the same way as Nelson Bay was in Blender. A town that knows its region has
// its own ways of building, which are in local.ts, and anything big or useful is in tall.ts.

import type * as THREE from "three";
import type { Building, TownFile } from "@beagle/town";
import { PAINT } from "./kit";
import type { Skin } from "./skins";
import { Tall } from "./tall";
import { floor, max, min, round, spread, type Hung, type Pot, type Stall } from "./yard";

export type { Hung, Pot, Stall };

class Builder extends Tall {
  build(): THREE.BufferGeometry | null {
    this[this.b.style ?? this.b.kind]();
    return this.heap.geometry();
  }

  stone(): void {
    this.church("ashlar");
  }

  shop(): void {
    const { b } = this;
    this.each((w, d, n) => {
      const h = this.shopHigh(n);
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
        this.shopfront(wall, 0, names.length ? names.slice(0, 1) : [], false, gap);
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

  church(skin: Skin = "brick"): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      const h = (n ? 3.6 : 5.4) - n * 0.1;
      this.body(w, d, h, skin);
      this.pitched(w, d, h, 0.55, 0.35, true, "roof", skin);
      const long = w >= d;
      const wide = min(4, max(2.6, min(w, d) * 0.4));
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        const tower = !n && wall.side === (long ? 3 : 0);
        if (!front && !tower) this.windows(wall, 2.7, 0.9, 2.5, 2.8);
        else if (!tower) this.frontDoor(wall);
        else {
          heap.panel(wall, 0, 1.25, wide / 2 - 1.12, 1.6, 2.5, b.trim, "plank");
          heap.panel(wall, 0, 4.4, wide / 2 - 1.12, 1, 2.2, PAINT.white, "window");
        }
      }
      if (n) return;
      // The tower goes at one end of the longer way, half in and half out.
      const [x, y] = long ? [-w / 2 + 1.2, 0] : [0, -d / 2 + 1.2];
      const base = min(0, b.low - b.floor) - 0.4;
      const high = h + min(w, d) * 0.55 + 3.4;
      heap.box(wide, wide, high - base, [x, y, base], b.wall, skin);
      heap.box(wide + 0.4, wide + 0.4, 0.35, [x, y, high], b.trim, "plain", { bottom: true });
      heap.box(wide + 0.1, wide + 0.1, wide * 1.7, [x, y, high + 0.35], b.roof, "roof", { taper: 0.03 });
    });
  }
}

export function putUp(b: Building, ground: (x: number, y: number) => number, names?: TownFile["names"]): { geo: THREE.BufferGeometry | null; signs: Hung[]; pots: Pot[]; stalls: Stall[] } {
  const builder = new Builder(b, ground, names);
  const geo = builder.build();
  return { geo, signs: builder.signs, pots: builder.pots, stalls: builder.stalls };
}
