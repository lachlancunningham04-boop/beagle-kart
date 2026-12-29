// High rises, shopping centres and the plain useful buildings between them. A tower is a box in a
// skin with one tile to each window, so fifty storeys cost no more than five, and only the
// balconies are really there. What each one is modelled on is in docs/regions.

import { PAINT } from "./kit";
import { Local } from "./local";
import type { Skin } from "./skins";
import { Wall, floor, max, min, round, spread } from "./yard";

const STOREY = 3.1;
const LOBBY = 4; // the ground floor is a bit taller

export class Tall extends Local {
  /** A tower with nothing stuck on it yet. `visit` gets every wall that shows, and how high the first whole storey is. */
  private tower(skin: Skin, bay: number, visit: (wall: Wall, from: number, h: number) => void = () => {}): void {
    const { heap, b } = this;
    const from = max(1, b.up ?? 0); // anything lower is inside what it stands on
    const luck = b.seed % 97;
    this.each((w, d, n) => {
      const h = LOBBY + (b.levels - 1) * STOREY - n * 0.13;
      this.body(w, d, h + 0.9, "plaster");
      this.flatRoof(w, d, h + 0.9, n);
      // Where the lifts and the air conditioning are.
      if (!n) heap.box(w * 0.42, d * 0.46, 3.4, [0, 0, h], b.wall, "plaster");
      for (const wall of this.walls(n)) {
        const rows = b.levels - from;
        const z = LOBBY + (from - 1) * STOREY;
        if (rows > 0) heap.panel(wall, 0, z + (rows * STOREY) / 2, 0.04, wall.length - 0.5, rows * STOREY, b.wall, skin, max(1, round(wall.length / bay)), rows, luck + wall.side * 31 + n * 7);
        if (!b.up) this.lobby(wall);
        if (this.bare(wall, 0)) visit(wall, from, h);
      }
    });
  }

  /** The way in: glass right along the street side, and a canopy to get out of a taxi under. */
  private lobby(wall: Wall): void {
    const { heap, b } = this;
    const front = this.front(wall);
    if (!front) return this.windows(wall, 1.9, 2, 1.8, 4, false);
    heap.panel(wall, 0, 1.6, 0.07, wall.length - 1.2, 3, PAINT.white, "shopfront", max(1, round(wall.length / 3)));
    heap.shelf(wall, 0, 3.35, 0, min(8, wall.length - 1), min(3.4, max(0.6, front[2] - 1.4)), 0.32, b.trim);
  }

  /** Every flat with its own balcony and a view: the Gold Coast, more or less. */
  balcony(): void {
    const { heap, b } = this;
    const sort = b.seed % 3;
    const rail = b.seed % 2 ? PAINT.white : b.trim;
    this.tower("balcony", 3.4, (wall, from, h) => {
      const long = wall.length >= max(...this.b.parts[wall.part]!.slice(2)) - 0.1;
      if (!long && sort !== 0) return;
      // Right across, in pairs, or one block of them with the corners left bare.
      const count = sort === 1 ? max(1, round(wall.length / 11)) : 1;
      const every = wall.length / count;
      const wide = sort === 0 ? wall.length + (wall.side % 2 ? 0 : 2.6) : sort === 1 ? every * 0.62 : wall.length * 0.7;
      const reach = 1.3;
      for (let level = from; level < b.levels; level++) {
        const z = LOBBY + (level - 1) * STOREY;
        for (let i = 0; i < count; i++) {
          const t = (i + 0.5) * every - wall.length / 2;
          if (count > 1 && !this.bare(wall, t)) continue;
          heap.shelf(wall, t, z - 0.12, 0, wide, reach, b.near ? 0.22 : 1, b.near ? PAINT.white : rail);
          if (b.near) heap.shelf(wall, t, z + 0.1, reach - 0.12, wide, 0.12, 0.85, rail);
        }
      }
      heap.shelf(wall, 0, h + 0.3, 0, wide, reach + 0.2, 0.3, PAINT.white);
    });
  }

  /** Twenty storeys of concrete panels, all the same, with the lifts up the middle. */
  slab(): void {
    const { heap, b } = this;
    this.tower("precast", 3.6, (wall, _, h) => {
      if (wall.length < 16) return;
      for (const t of wall.length > 44 ? [-wall.length / 4, wall.length / 4] : [0]) {
        heap.shelf(wall, t, 0, 0, 3.4, 0.7, h + 3, b.trim, "plaster");
        for (const side of [-1, 1]) heap.shelf(wall, t + side * 2, 0, 0, 0.5, 1, h + 3.4, PAINT.white);
      }
    });
  }

  /** Glass all over, for offices and for flats that wish they were. */
  glass(): void {
    const { heap, b } = this;
    const [, , w, d] = b.parts[0]!;
    this.tower("curtain", 3, (wall, from, h) => {
      const z = b.up ? LOBBY + (from - 1) * STOREY : LOBBY - 0.4;
      const fins = b.seed % 2 ? spread(wall.length, max(6, wall.length / 5)) : [-wall.length / 2 + 0.4, wall.length / 2 - 0.4];
      for (const t of fins) heap.shelf(wall, t, z, 0, 0.45, 0.4, h - z + (b.levels > 15 ? 3.2 : 0.9), PAINT.white);
    });
    if (b.levels < 16) return;
    const [x, y] = b.parts[0]!;
    heap.stand(x, y, b.floor + LOBBY + (b.levels - 1) * STOREY, b.turn);
    // Something to know it by from the other side of town.
    if (b.seed % 3 === 0) heap.box(0.9, 0.9, 16, [0, 0, 3], PAINT.white, "plain", { taper: 0.2 });
    else if (b.seed % 3 === 1) heap.box(w * 0.7, d * 0.7, 7, [0, 0, 0.4], b.wall, "curtain", { taper: 0.72 });
    else heap.box(w * 0.75, 0.8, 9, [0, 0, 0.4], b.trim, "plain", { taper: 0.6 });
  }

  /** Rows of the same window, a stripe round the top and its name up there in lights. */
  hotel(): void {
    const { heap, b } = this;
    this.tower("precast", 3.2, (wall, from, h) => {
      heap.shelf(wall, 0, h - 0.5, 0, wall.length + 0.5, 0.35, 2.6, b.trim);
      const name = this.front(wall)?.[3][0];
      if (name !== undefined) this.hang(wall, name, 0, h + 0.8, min(wall.length - 1, 14), 0.4);
      if (!b.near || wall.length < 9) return;
      const z = LOBBY + (from - 1) * STOREY;
      for (const side of [-1, 1]) heap.shelf(wall, side * (wall.length / 2 - 0.5), z, 0, 0.9, 0.35, h - z, b.trim);
    });
  }

  /** Shops on the street and people living over them. */
  shoptop(): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      const h = 4.1 + (b.levels - 1) * STOREY + 0.5 - n * 0.13;
      this.body(w, d, h, b.seed % 2 ? "brick" : "plaster");
      this.flatRoof(w, d, h, n);
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        if (front) this.shopfront(wall, front[2], front[3], true);
        else this.windows(wall, 1.9, 1.3, 1.35, 4.2, false);
        const reach = front ? min(1.4, front[2] - 0.6) : 0;
        for (let level = 1; level < b.levels; level++) {
          const z = 4.1 + (level - 1) * STOREY;
          if (!front) {
            this.windows(wall, z + 1.7, 1.3, 1.4, 3.6, false);
            continue;
          }
          spread(wall.length - 0.4, 3.8).forEach((t, i) => {
            if (!this.bare(wall, t)) return;
            // Every second one is a balcony, and they swap over on the way up.
            if ((i + (b.seed % 4 ? 0 : level)) % 2) return heap.panel(wall, t, z + 1.6, 0.05, 1.5, 1.6, PAINT.white, "window");
            heap.panel(wall, t, z + 1.35, 0.06, 2.7, 2.2, PAINT.white, "shopfront");
            if (reach < 0.7) return;
            heap.shelf(wall, t, z, 0, 3.3, reach, 0.18, PAINT.white);
            heap.shelf(wall, t, z + 0.18, reach - 0.1, 3.3, 0.1, 0.85, b.trim);
          });
        }
      }
    });
  }

  /** Streamlined, with a fin up the front and a canopy covered in bulbs. */
  cinema(): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      const h = max(8.5, 4.1 + b.levels * 3) - n * 0.6;
      this.body(w, d, h, "plaster");
      this.flatRoof(w, d, h, n);
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        if (!front) continue;
        const wide = min(wall.length - 0.8, 16);
        const reach = min(3, max(0.8, front[2] - 1.4));
        heap.panel(wall, 0, 1.5, 0.06, wide, 2.7, PAINT.white, "shopfront", max(1, round(wide / 3)));
        heap.shelf(wall, 0, 3.1, 0, wide, reach, 0.9, b.trim);
        heap.shelf(wall, 0, 3.02, reach, wide, 0.08, 0.16, PAINT.lemon);
        heap.shelf(wall, 0, 3.92, reach, wide, 0.08, 0.16, PAINT.lemon);
        for (const z of [5.4, 6.1, 6.8]) heap.shelf(wall, 0, z, 0, wall.length, 0.14, 0.24, b.trim);
        heap.shelf(wall, 0, 4, 0, 1.6, 1.1, h + 0.6, b.trim);
        for (const side of [-1, 1]) heap.shelf(wall, side * 1.2, 4, 0, 0.5, 0.8, h - 1, PAINT.white);
        const name = front[3][0];
        if (name !== undefined) this.hang(wall, name, 0, 3.55, min(wide - 0.6, 9), reach);
      }
    });
  }

  // Bigger shops

  /** Big blank walls, cars on the roof, and a glass way in that you can find from the far end of the car park. */
  mall(): void {
    const { heap, b, random } = this;
    const stripes = [b.trim, "#19b8ac", "#ffbf2e", "#f56ba0", "#3aa0f2"];
    this.each((w, d, n) => {
      const h = 5.4 + (b.levels - 1) * 4.6 - n * 0.25;
      this.body(w, d, h, "plaster");
      heap.face([[-w / 2, -d / 2, h - 0.5], [w / 2, -d / 2, h - 0.5], [w / 2, d / 2, h - 0.5], [-w / 2, d / 2, h - 0.5]], b.roof, "plain");
      for (const wall of this.walls(n)) {
        heap.shelf(wall, 0, h - 0.6, -0.3, wall.length + 0.1, 0.4, 1.2, PAINT.white);
        heap.panel(wall, 0, 0.5, 0.04, wall.length, 1, "#b9a9ae", "brick");
        const front = this.front(wall);
        const doors = front?.[3] ?? [];
        const ways = doors.map((_, i) => ((i + 0.5) / doors.length - 0.5) * wall.length);
        // Coloured panels, so there is something on all that wall.
        spread(wall.length - 2, 9).forEach((t, i) => {
          if (!this.bare(wall, t - 2.5) || !this.bare(wall, t + 2.5) || ways.some((at) => Math.abs(at - t) < 13)) return;
          heap.panel(wall, t, h * 0.52, 0.05, i % 3 ? 5.4 : 7, h * 0.56, i % 3 ? "#ffffff" : stripes[(floor(i / 3) + b.seed) % 5]!, i % 3 === 1 ? "metal" : "plaster");
        });
        ways.forEach((t, i) => {
          if (!this.bare(wall, t)) return;
          const wide = min(wall.length - 1, 14);
          const reach = min(3.4, max(0.8, front![2] - 1.5));
          heap.shelf(wall, t, 0, 0, wide, min(1.2, reach), h + 2.4, b.trim, "plain");
          const out = min(1.2, reach);
          heap.panel(wall, t, h * 0.5 + 0.2, out + 0.04, wide - 1.6, h - 0.4, PAINT.white, "curtain", round(wide / 2.4), max(2, round(h / 3)));
          heap.panel(wall, t, 1.5, out + 0.08, 5.6, 2.8, PAINT.white, "shopfront", 2);
          heap.shelf(wall, t, 3.1, out, wide * 0.7, reach, 0.3, PAINT.white);
          this.hang(wall, doors[i]!, t, h + 1.2, wide - 1, out + 0.04);
        });
      }
      if (n || !b.near) return;
      // The top level of the car park is the roof.
      const car = (x: number, y: number) => {
        const paint = stripes[floor(random() * 5)]!;
        heap.box(1.8, 4, 0.8, [x, y, h - 0.2], paint);
        heap.box(1.6, 2.1, 0.6, [x, y - 0.1, h + 0.6], "#5b7aa8", "plain", { taper: 0.8 });
      };
      for (const y of [-d * 0.3, d * 0.3]) for (const x of spread(min(w, 90) - 6, 3).slice(0, 26)) if (random() < 0.45) car(x, y);
    });
  }

  /** One enormous room full of sofas, and a coloured frame for a front. */
  showroom(): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      const h = 7 - n * 0.35;
      this.body(w, d, h, "metal");
      this.flatRoof(w, d, h, n);
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        if (!front) {
          heap.panel(wall, 0, h - 1.4, 0.05, wall.length - 0.1, 1.2, b.trim, "plain");
          continue;
        }
        const wide = min(wall.length - 0.8, 22);
        const glass = max(1, round((wall.length - 1) / 3));
        heap.panel(wall, 0, 1.9, 0.05, wall.length - 1, 3.4, PAINT.white, "shopfront", glass);
        const reach = min(1.8, max(0.5, front[2] - 1.6));
        for (const side of [-1, 1]) heap.shelf(wall, side * (wide / 2 - 0.6), 0, 0, 1.2, reach, h + 1.4, b.trim);
        heap.shelf(wall, 0, h - 2.6, 0, wide, reach, 4, b.trim);
        const name = front[3][0];
        if (name !== undefined) this.hang(wall, name, 0, h - 0.6, wide - 1.6, reach + 0.04);
      }
    });
  }

  // Where the cars, the telephones and the power go

  /** Decks with the dark between them. */
  carpark(): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      const h = b.levels * 2.9 - n * 0.13;
      this.body(w - 0.8, d - 0.8, h - 1, "plain", "#4d5672", true);
      for (let level = 0; level <= b.levels; level++) {
        const z = level * 2.9 - (level ? 0.35 : 0.6);
        heap.box(w, d, level ? 1.25 : 0.7, [0, 0, z - n * 0.05], b.wall, "concrete", { bottom: level > 0, top: level === b.levels });
      }
      for (const wall of this.walls(n)) {
        for (const t of spread(wall.length, 7.5)) heap.shelf(wall, t, 0, -0.4, 0.5, 0.45, h, b.wall);
        const front = this.front(wall);
        if (!front) continue;
        // The ramp in, and the stairs up the corner.
        heap.panel(wall, 0, 1.25, 0.06, min(6, wall.length - 1), 2.4, "#363d56", "plain");
        heap.shelf(wall, 0, 2.55, 0, min(6.6, wall.length - 0.6), 0.5, 0.35, "#ffd23c");
        const t = wall.length / 2 - 2;
        if (wall.length > 14) {
          heap.shelf(wall, t, 0, 0, 3.6, 0.8, h + 3, b.trim, "plaster");
          heap.panel(wall, t, h / 2 + 1, 0.84, 1.6, h - 1, PAINT.white, "curtain", 1, b.levels);
        }
        const name = front[3][0];
        if (name !== undefined) this.hang(wall, name, 0, min(4.9, h - 0.4), min(wall.length - 1, 7), 0.55);
      }
    });
  }

  /** A telephone exchange: solid brick, everything in its place, and more important than it looks. */
  exchange(): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      const h = 4.6 + (b.levels - 1) * 3.8 - n * 0.4;
      this.body(w, d, h, "brick");
      this.flatRoof(w, d, h + 0.5, n);
      for (const wall of this.walls(n)) {
        heap.shelf(wall, 0, h - 0.7, 0, wall.length + 0.5, 0.35, 0.35, PAINT.white);
        heap.panel(wall, 0, 0.35, 0.04, wall.length, 0.9, PAINT.cream, "ashlar");
        const front = this.front(wall);
        const bays = spread(wall.length - 0.6, 2.9);
        for (let level = 0; level < b.levels; level++) {
          for (const t of bays) {
            if (!this.bare(wall, t) || (front && !level && Math.abs(t) < 1.8)) continue;
            heap.panel(wall, t, level * 3.8 + 2.3, 0.05, 1.15, 2.2, PAINT.white, "window");
            if (b.near) heap.shelf(wall, t, level * 3.8 + 3.45, 0, 1.6, 0.2, 0.25, PAINT.white);
          }
        }
        if (!front) continue;
        // A bit of a temple front, for the telephones.
        for (const side of [-1, 1]) heap.shelf(wall, side * 1.35, 0, 0, 0.45, 0.45, 3.2, PAINT.white);
        heap.shelf(wall, 0, 3.2, 0, 3.7, 0.65, 0.5, PAINT.white);
        this.frontDoor(wall, 1.2);
      }
      if (n) return;
      heap.box(0.25, 0.25, 9, [w * 0.25, d * 0.2, h], "#dfe6f2");
      for (const [z, r] of [[5, 0.9], [7, 0.7]] as const) heap.box(r * 2, 0.3, 0.9, [w * 0.25, d * 0.2, h + z], PAINT.white);
    });
  }

  /** The little brick building that hums. */
  substation(): void {
    const { heap, b } = this;
    this.each((w, d, n) => {
      const h = (w * d > 60 ? 4.4 : 3) + (b.levels - 1) * 3.4 - n * 0.2;
      this.body(w, d, h, "brick");
      this.flatRoof(w, d, h, n);
      for (const wall of this.walls(n)) {
        const front = this.front(wall);
        if (!front) {
          for (const t of spread(wall.length - 1, 3)) if (this.bare(wall, t)) heap.panel(wall, t, h - 1.1, 0.05, 1.3, 0.8, "#aeb8c8", "batten");
          continue;
        }
        const wide = min(2.6, wall.length - 0.8);
        heap.panel(wall, 0, 1.2, 0.07, wide, 2.4, "#3f8f6a", "batten");
        heap.shelf(wall, 0, 2.4, 0, wide + 0.5, 0.25, 0.22, PAINT.white);
        heap.panel(wall, 0, 1.55, 0.1, 0.6, 0.6, "#ffd23c", "plain"); // keep out
      }
    });
  }
}
