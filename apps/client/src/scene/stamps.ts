// For things a town has hundreds of: each is made once in a few colours and stamped out from there.

import type * as THREE from "three";
import { Batch } from "./kit";

export type Shape = (batch: Batch, tint: number) => void;

const TINTS = 6; // colours each thing comes in

/** Makes a shape once, then hands out copies of it. */
export class Stamps {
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
