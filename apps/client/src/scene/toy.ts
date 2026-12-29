// For the landmarks that come in lots of sizes. Each one is drawn ten high, and everything is
// blown up to the real size on the way out, so a brick is always the size of a brick.

import * as THREE from "three";
import type { Batch } from "./kit";
import { Drum } from "./lowpoly";
import { DEEP, SIDES, at, bar, block, pot, skin4, stack, type Coat, type Spot } from "./parts";

export type Plan = Array<[along: number, across: number]>;
export type Template = (t: Toy, look: number) => void;

/** A box from above, anticlockwise. */
export const ring = (x: number, y: number, long: number, wide = long): Plan => [[x - long / 2, y - wide / 2], [x + long / 2, y - wide / 2], [x + long / 2, y + wide / 2], [x - long / 2, y + wide / 2]];
/** Half a ball for a lathe: `r` out at `from`, and closed `high` above it. */
export const domed = (r: number, from: number, high = r, count = 6): Array<[number, number]> =>
  Array.from({ length: count + 1 }, (_, i) => [i === count ? 0 : r * Math.cos((i / count) * (Math.PI / 2)), from + high * Math.sin((i / count) * (Math.PI / 2))]);

export class Toy {
  /** As far down as it has to go, so a hill can't leave it in the air. */
  readonly low: number;

  constructor(readonly batch: Batch, readonly k: number) {
    this.low = -DEEP / k;
  }

  block(x: number, y: number, long: number, wide: number, from: number, to: number, coat: Coat, turn = 0): this {
    const k = this.k;
    block(this.batch, x * k, y * k, long * k, wide * k, from * k, to * k, coat, turn);
    return this;
  }

  pot(sides: Array<[out: number, up: number]>, coat: Coat, x = 0, y = 0, count = 14): this {
    const k = this.k;
    pot(this.batch, sides.map(([a, b]) => [a * k, b * k]), coat, x * k, y * k, count);
    return this;
  }

  bar(a: Spot, b: Spot, thick: number, coat: Coat, deep = thick): this {
    const k = this.k;
    const big = (p: Spot) => p.map((n) => n * k) as Spot;
    bar(this.batch, big(a), big(b), thick * k, coat, deep * k);
    return this;
  }

  /** Straight up, one after another along a path. */
  path(spots: Spot[], thick: number, coat: Coat, deep = thick): this {
    for (let i = 1; i < spots.length; i++) this.bar(spots[i - 1]!, spots[i]!, thick, coat, deep);
    return this;
  }

  stack(rows: Array<[up: number, outline: Plan]>, coat: Coat, lid: Coat = coat): this {
    const k = this.k;
    stack(this.batch, rows.map(([up, o]) => [up * k, o.map(([x, y]) => [x * k, y * k])]), coat, lid);
    return this;
  }

  /** Sheets between rows of spots. */
  skin(rows: Spot[][], coat: Coat, closed = false, both = false): this {
    const k = this.k;
    skin4(this.batch, rows.map((row) => row.map((p) => at(p).multiplyScalar(k))), coat, closed, both);
    return this;
  }

  /** A pitched roof with its ridge down the long way, or across with `turn`, and the ends filled in. */
  gable(x: number, y: number, long: number, wide: number, from: number, to: number, roof: Coat, wall: Coat, turn = false, over = 0.12): this {
    const spot = (a: number, b: number, up: number): Spot => (turn ? [x - b, y + a, up] : [x + a, y + b, up]);
    const [l, w] = [long / 2, wide / 2];
    const drop = (over * (to - from)) / w;
    this.skin([[spot(-l - over, -w - over, from - drop), spot(l + over, -w - over, from - drop)], [spot(-l - over, 0, to), spot(l + over, 0, to)], [spot(-l - over, w + over, from - drop), spot(l + over, w + over, from - drop)]], roof, false, true);
    for (const s of SIDES) this.skin([[spot(s * l, -w, from), spot(s * l, w, from)], [spot(s * l, 0, to), spot(s * l, 0, to)]], wall, false, true);
    return this;
  }

  /** Four sides up to a point. */
  spire(x: number, y: number, long: number, from: number, to: number, coat: Coat, wide = long): this {
    return this.stack([[from, ring(x, y, long, wide)], [to, ring(x, y, 0.02)]], coat);
  }

  /** A flat round thing on a wall, `out` along or across from the middle of a tower. */
  face(x: number, y: number, up: number, r: number, coat: Coat, facing: "along" | "across", thick = 0.08): this {
    const k = this.k;
    const turned = new Drum(r * k, r * k, thick * k, 14);
    this.batch.add(facing === "across" ? turned.rotateX(Math.PI / 2) : turned.rotateZ(Math.PI / 2), coat[0], { at: [x * k, up * k, -y * k], skin: coat[1] });
    return this;
  }

  /** Clocks on all four sides of a tower `wide` across. Ten past ten, like in the shop. */
  clocks(x: number, y: number, wide: number, up: number, r: number, white: Coat = ["#fff9ea", "plain"]): this {
    const w = wide / 2;
    const dark: Coat = ["#2b2f3a", "plain"];
    for (const s of SIDES) {
      this.face(x, y + s * w, up, r, white, "across").face(x + s * w, y, up, r, white, "along");
      for (const [a, long] of [[-0.95, 0.55], [0.95, 0.8]] as const) {
        const [i, j] = [Math.sin(a) * r * long, Math.cos(a) * r * long];
        this.bar([x, y + s * (w + 0.06), up], [x - s * i, y + s * (w + 0.06), up + j], r * 0.13, dark);
        this.bar([x + s * (w + 0.06), y, up], [x + s * (w + 0.06), y + s * i, up + j], r * 0.13, dark);
      }
    }
    return this;
  }

  /** The same thing over and over, evenly between two places. */
  row(count: number, from: number, to: number, put: (at: number, i: number) => void): this {
    for (let i = 0; i < count; i++) put(count > 1 ? from + ((to - from) * i) / (count - 1) : (from + to) / 2, i);
    return this;
  }

  ball(x: number, y: number, up: number, r: number, coat: Coat, squash: [number, number, number] = [1, 1, 1]): this {
    const k = this.k;
    this.batch.add(new THREE.IcosahedronGeometry(r * k, 1), coat[0], { at: [x * k, up * k, -y * k], scale: squash, skin: coat[1] });
    return this;
  }
}
