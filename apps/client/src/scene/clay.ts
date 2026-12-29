// For making big silly things out of simple shapes. Up is y, the front is +z, and it doesn't
// matter what size anything is, because it gets fitted to its spot when it's finished.

import * as THREE from "three";
import { Batch, PAINT, type Place } from "./kit";
import { Ball, Cone } from "./lowpoly";
import type { Skin } from "./skins";

export type Spot = [x: number, y: number, z: number];
type Flat = Array<[number, number]>;

const v = (p: Spot) => new THREE.Vector3(...p);

export class Clay {
  constructor(readonly batch: Batch) {}

  ball(paint: string, at: Spot, size: number | Spot, turn?: Spot, skin?: Skin): this {
    const [w, h, d] = typeof size === "number" ? [size, size, size] : size;
    // Bigger balls get more sides.
    const r = Math.max(w, h, d) > 0.9 ? 3 : 1;
    this.batch.add(new Ball(r, 12, 10), paint, { at, turn, scale: [w / r, h / r, d / r], skin });
    return this;
  }

  /** Half a ball, flat side down. */
  dome(paint: string, at: Spot, size: number | Spot, turn?: Spot): this {
    const [w, h, d] = typeof size === "number" ? [size, size, size] : size;
    this.batch.add(new THREE.SphereGeometry(1, 12, 4, 0, Math.PI * 2, 0, Math.PI / 2), paint, { at, turn, scale: [w, h, d] });
    return this;
  }

  drum(paint: string, at: Spot, top: number, bottom: number, high: number, turn?: Spot, around = 12, skin?: Skin): this {
    this.batch.add(new THREE.CylinderGeometry(top, bottom, high, around), paint, { at, turn, skin });
    return this;
  }

  cone(paint: string, at: Spot, r: number, high: number, turn?: Spot): this {
    this.batch.add(r > 0.8 ? new THREE.ConeGeometry(r, high, 10) : new Cone(r, high, 7), paint, { at, turn });
    return this;
  }

  hoop(paint: string, at: Spot, r: number, thick: number, turn?: Spot, arc?: number): this {
    this.batch.add(arc ? new THREE.TorusGeometry(r, thick, 5, Math.max(4, Math.round(arc * 3)), arc) : new THREE.TorusGeometry(r, thick, 6, 18), paint, { at, turn });
    return this;
  }

  box(paint: string, at: Spot, [w, h, d]: Spot, turn?: Spot, skin?: Skin): this {
    this.batch.box(w, h, d, paint, { at, turn, skin });
    return this;
  }

  soft(paint: string, at: Spot, [w, h, d]: Spot, round = 0.3, turn?: Spot): this {
    this.batch.soft(w, h, d, paint, { at, turn }, round);
    return this;
  }

  /** Turned on a lathe: how far out it is at each height. */
  pot(paint: string, sides: Flat, at?: Spot, turn?: Spot, around = 14, skin?: Skin): this {
    this.batch.add(new THREE.LatheGeometry(sides.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y)), around), paint, { at, turn, skin });
    return this;
  }

  /** An arm, a leg or a branch, thicker at one end if you like. */
  limb(paint: string, a: Spot, b: Spot, r: number, end = r): this {
    return this.hose(paint, [a, b], [r, end]);
  }

  /** Bends smoothly through every spot. `thick` is how fat it is along the way. */
  hose(paint: string | ((t: number) => string), spots: Spot[], thick: number | number[], rows = spots.length > 2 ? spots.length * 3 : 2, around = 8, squash = 1): this {
    const line = spots.length > 2 ? new THREE.CatmullRomCurve3(spots.map(v)) : new THREE.LineCurve3(v(spots[0]!), v(spots[1]!));
    const fat = Array.isArray(thick) ? thick : [thick, thick];
    const wide = (t: number) => {
      const k = t * (fat.length - 1);
      const i = Math.min(fat.length - 2, Math.floor(k));
      return fat[i]! + (fat[i + 1]! - fat[i]!) * (k - i);
    };
    // Never twists: each ring is turned from the last one by only as much as the line bends.
    let out = new THREE.Vector3(0, 0, 1);
    if (Math.abs(line.getTangent(0).z) > 0.9) out.set(1, 0, 0);
    const rings = Array.from({ length: rows + 1 }, (_, i) => {
      const t = i / rows;
      const on = line.getTangent(t);
      out = out.clone().addScaledVector(on, -out.dot(on)).normalize();
      const up = new THREE.Vector3().crossVectors(on, out);
      const p = line.getPoint(t);
      return Array.from({ length: around }, (_, k) => {
        const a = (k / around) * Math.PI * 2;
        return p.clone().addScaledVector(out, Math.cos(a) * wide(t) * squash).addScaledVector(up, Math.sin(a) * wide(t));
      });
    });
    const colour = typeof paint === "string" ? () => paint : paint;
    let from = 0;
    for (let i = 1; i <= rows; i++) {
      const now = colour((i - 0.5) / rows);
      if (i < rows && colour((i + 0.5) / rows) === now) continue;
      this.rings(now, rings.slice(from, i + 1), from === 0, i === rows);
      from = i;
    }
    return this;
  }

  private rings(paint: string, rings: THREE.Vector3[][], first: boolean, last: boolean): void {
    const around = rings[0]!.length;
    const points = rings.flat();
    const index: number[] = [];
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < around; k++) {
      const [a, b, c, d] = [(i - 1) * around + k, (i - 1) * around + ((k + 1) % around), i * around + k, i * around + ((k + 1) % around)];
      index.push(a, b, c, b, d, c);
    }
    const cap = (ring: THREE.Vector3[], way: boolean) => {
      const at = points.length;
      points.push(...ring, ring.reduce((n, p) => n.add(p), new THREE.Vector3()).divideScalar(around));
      for (let k = 0; k < around; k++) {
        const [a, b] = [at + k, at + ((k + 1) % around)];
        if (way) index.push(at + around, b, a);
        else index.push(at + around, a, b);
      }
    };
    if (first) cap(rings[0]!, true);
    if (last) cap(rings[rings.length - 1]!, false);
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    geo.setIndex(index);
    geo.computeVertexNormals();
    this.batch.add(geo, paint);
  }

  /** Cut out of a sheet, and as thick as you like. */
  sheet(paint: string, outline: Flat, thick: number, at?: Spot, turn?: Spot, holes: Flat[] = []): this {
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    shape.holes.push(...holes.map((h) => new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))));
    this.batch.add(new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2), paint, { at, turn });
    return this;
  }

  /** Big round goggly ones, looking the way +z goes. */
  eyes([x, y, z]: Spot, gap: number, r: number, white: string = PAINT.white): this {
    for (const side of [1, -1]) this.eye([x + side * gap, y, z], r, side * 0.12, white);
    return this;
  }

  eye([x, y, z]: Spot, r: number, look = 0, white: string = PAINT.white): this {
    this.ball(white, [x, y, z], r);
    this.ball("#20222e", [x - look * r, y, z + r * 0.52], [r * 0.6, r * 0.66, r * 0.6]);
    this.ball(PAINT.white, [x + r * 0.2, y + r * 0.28, z + r * 1.02], r * 0.17);
    return this;
  }

  /** The same again on the other side. */
  both(build: (side: 1 | -1) => void): this {
    build(1);
    build(-1);
    return this;
  }

  within(place: Place, build: () => void): this {
    this.batch.within(place, build);
    return this;
  }
}

/** A closed curve: how far out it goes at each angle, a full turn from the right. */
export const round = (out: (a: number) => number, count = 24): Flat =>
  Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return [out(a) * Math.cos(a), out(a) * Math.sin(a)];
  });

export const TAU = Math.PI * 2;
export type Hat = [x: number, y: number, z: number, wide: number]; // where one sits, and how wide the head is
export type Shape = (c: Clay, look: number) => Hat;
