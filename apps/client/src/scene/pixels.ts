// Low-poly models with their paint done in pixels. Every flat side gets its own little patch of
// one shared picture, and each pixel is asked what colour it is from where it sits on the model.

import * as THREE from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { seeded } from "./kit";

export type Point = [x: number, y: number, z: number];
/** What colour a spot is. `v` runs 0 to 1 up the side it is on, `u` from edge to edge at that height. */
export type Paint = string | ((at: THREE.Vector3, u: number, v: number) => string);

type Flat = readonly [number, number];

const WIDE = 256;
const GAP = 1; // a spare pixel round each patch, so its neighbour never shows

interface Side {
  corners: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]; // round the edge, facing out
  paint: Paint;
  part: number;
  pixel: number;
}

export class PixelModel {
  private readonly sides: Side[] = [];
  private part = 0;

  /** `pixel` is how big one is, in metres. Turn it down for anything that needs a finer brush. */
  constructor(public pixel: number, private readonly seed = 5) {}

  /** Whatever comes next moves separately from what came before. */
  next(): number {
    return ++this.part;
  }

  /** A flat side, turned to face away from `inside`. */
  side(corners: [Point, Point, Point, Point], inside: Point, paint: Paint): this {
    const [a, b, c, d] = corners.map((p) => new THREE.Vector3(...p)) as Side["corners"];
    const out = new THREE.Vector3().subVectors(c, a).cross(new THREE.Vector3().subVectors(d, b));
    const middle = new THREE.Vector3().add(a).add(b).add(c).add(d).divideScalar(4);
    const facing = out.dot(middle.sub(new THREE.Vector3(...inside))) >= 0;
    // Bottom edge first either way, so `v` still goes up.
    this.sides.push({ corners: facing ? [a, b, c, d] : [b, a, d, c], paint, part: this.part, pixel: this.pixel });
    return this;
  }

  /** A skin stretched over rings with the same number of points, closed off at both ends. */
  loft(rings: Point[][], paint: Paint, ends: Paint | null = paint): this {
    const middle = (ring: Point[]) => [0, 1, 2].map((k) => ring.reduce((sum, p) => sum + p[k]!, 0) / ring.length) as Point;
    const mix = (a: Point, b: Point) => a.map((v, k) => (v + b[k]!) / 2) as Point;
    for (let i = 1; i < rings.length; i++) {
      const [low, high] = [rings[i - 1]!, rings[i]!];
      const inside = mix(middle(low), middle(high));
      low.forEach((p, k) => {
        const n = (k + 1) % low.length;
        this.side([p, low[n]!, high[n]!, high[k]!], inside, paint);
      });
    }
    if (ends === null) return this;
    for (const [ring, other] of [[rings[0]!, rings[1]!], [rings.at(-1)!, rings.at(-2)!]] as const) {
      const inside = middle(other);
      // Quads across the ring, like slicing it up.
      for (let k = 0; k < Math.floor(ring.length / 2) - 1; k++) {
        const n = ring.length;
        this.side([ring[k]!, ring[k + 1]!, ring[n - 2 - k]!, ring[n - 1 - k]!], inside, ends);
      }
      if (ring.length % 2) {
        const k = (ring.length - 1) / 2;
        this.side([ring[k - 1]!, ring[k]!, ring[k]!, ring[k + 1]!], inside, ends);
      }
    }
    return this;
  }

  /** A box, thinner at the top if `taper` says so. */
  box([x, y, z]: Point, [w, h, d]: Point, paint: Paint, taper = 1): this {
    const ring = (up: number, k: number): Point[] => ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([a, b]) => [x + (a * w * k) / 2, y + up, z + (b * d * k) / 2]);
    return this.loft([ring(-h / 2, 1), ring(h / 2, taper)], paint);
  }

  /** A box with its top edges planed off, so they catch the light. */
  chunk([x, y, z]: Point, [w, h, d]: Point, edge: number, paint: Paint): this {
    const ring = (up: number, less: number): Point[] => ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([a, b]) => [x + a * (w / 2 - less), y + up, z + b * (d / 2 - less)]);
    return this.loft([ring(-h / 2, 0), ring(h / 2 - edge, 0), ring(h / 2, edge)], paint);
  }

  /**
   * Paints the lot. One shape for each part, all sharing the picture. `gloss` is how shiny a colour is, from
   * 0 to 1, and parts in `round` keep their corners but have the light roll across them.
   */
  finish(gloss: (colour: string, part: number) => number = () => 1, round: number[] = []): { parts: THREE.BufferGeometry[]; material: THREE.MeshLambertMaterial } {
    const at: THREE.Vector3 & { top?: boolean } = new THREE.Vector3(); // `top` is for a bonnet or a roof
    const patches = this.sides.map((side) => {
      // Laid out flat, with the first edge along the bottom.
      const [a, b, c, d] = side.corners;
      const along = new THREE.Vector3().subVectors(b, a).normalize();
      const up = new THREE.Vector3().subVectors(c, a).cross(new THREE.Vector3().subVectors(d, b)).normalize().cross(along);
      const flat = side.corners.map((p) => {
        at.subVectors(p, a);
        return [at.dot(along), at.dot(up)] as const;
      });
      const [xs, ys] = [flat.map((p) => p[0]), flat.map((p) => p[1])];
      const from = [Math.min(...xs), Math.min(...ys)] as const;
      const size = [Math.max(...xs) - from[0], Math.max(...ys) - from[1]] as const;
      const [w, h] = size.map((s) => Math.min(WIDE - GAP * 2, Math.max(1, Math.round(s / side.pixel)))) as [number, number];
      return { side, along, up, flat, from, size, w, h, x: 0, y: 0 };
    });
    // Tallest first along shelves: quick, and tight enough.
    let [x, y, shelf] = [0, 0, 0];
    for (const p of [...patches].sort((a, b) => b.h - a.h)) {
      if (x + p.w + GAP * 2 > WIDE) [x, y, shelf] = [0, y + shelf, 0];
      [p.x, p.y] = [x + GAP, y + GAP];
      x += p.w + GAP * 2;
      shelf = Math.max(shelf, p.h + GAP * 2);
    }
    const high = THREE.MathUtils.ceilPowerOfTwo(y + shelf);
    const data = new Uint8Array(WIDE * high * 4);
    const random = seeded(this.seed);
    const pots: Array<Map<string, number[]>> = []; // the colours each part has used so far
    const colour = new THREE.Color();
    const position: number[][] = Array.from({ length: this.part + 1 }, () => []);
    const uv: number[][] = position.map(() => []);
    for (const { side, along, up, flat, from, size, w, h, x, y } of patches) {
      const [start, end, endTop, startTop] = flat as [Flat, Flat, Flat, Flat];
      const stride = Math.ceil(w / 4) + 1;
      const blocks = Array.from({ length: stride * (Math.ceil(h / 3) + 1) }, () => random());
      const slide = Math.floor(random() * 4);
      const { part, paint: colours } = side;
      const corner = side.corners[0];
      at.top = Math.abs(along.z * up.x - along.x * up.z) > 0.7;
      const mixed = (pots[part] ??= new Map<string, number[]>());
      const pixel = (i: number, j: number) => ((y + j) * WIDE + x + i) * 4;
      for (let j = 0; j < h; j++) {
        const v = (j + 0.5) / h;
        const rise = from[1] + v * size[1];
        const [left, right] = [start[0] + (startTop[0] - start[0]) * v, end[0] + (endTop[0] - end[0]) * v];
        for (let i = 0; i < w; i++) {
          let paint = colours;
          if (typeof paint !== "string") {
            const px = from[0] + ((i + 0.5) / w) * size[0];
            at.set(corner.x + along.x * px + up.x * rise, corner.y + along.y * px + up.y * rise, corner.z + along.z * px + up.z * rise);
            paint = paint(at, Math.min(1, Math.max(0, (px - left) / (right - left || 1))), v);
          }
          let pot = mixed.get(paint);
          if (!pot) mixed.set(paint, (pot = [...colour.set(paint).convertLinearToSRGB().toArray(), Math.round(gloss(paint, part) * 255)]));
          // Brushed on in blocks, no two quite the same.
          const k = (1 + (blocks[Math.floor(j / 3) * stride + Math.floor((i + slide) / 4)]! - 0.5) * 0.04) * 255;
          const spot = pixel(i, j);
          data[spot] = Math.min(255, pot[0]! * k);
          data[spot + 1] = Math.min(255, pot[1]! * k);
          data[spot + 2] = Math.min(255, pot[2]! * k);
          data[spot + 3] = pot[3]!;
        }
        // The spare ones round the outside are the same as whatever they're next to.
        data.copyWithin(pixel(-1, j), pixel(0, j), pixel(1, j));
        data.copyWithin(pixel(w, j), pixel(w - 1, j), pixel(w, j));
      }
      data.copyWithin(pixel(-1, -1), pixel(-1, 0), pixel(w + 1, 0));
      data.copyWithin(pixel(-1, h), pixel(-1, h - 1), pixel(w + 1, h - 1));
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const [u, v] = flat[k]!.map((p, axis) => (p - from[axis]!) / (size[axis]! || 1)) as [number, number];
        position[side.part]!.push(...side.corners[k]!);
        uv[side.part]!.push((x + u * w) / WIDE, (y + v * h) / high);
      }
    }
    const map = new THREE.DataTexture(data, WIDE, high);
    map.colorSpace = THREE.SRGBColorSpace;
    map.magFilter = map.minFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    const parts = position.map((points, i) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv[i]!, 2));
      geo.computeVertexNormals();
      return round.includes(i) ? toCreasedNormals(geo, 1.3) : geo;
    });
    return { parts, material: new THREE.MeshLambertMaterial({ map }) };
  }
}

/** Points round an oval that stands across the x axis, starting from the bottom. */
export function hoop(x: number, y: number, tall: number, wide: number, sides = 8, lean = 0): Point[] {
  return Array.from({ length: sides }, (_, k) => {
    const a = ((k + 0.5) / sides) * Math.PI * 2 - Math.PI / 2;
    return [x + Math.sin(a) * tall * lean, y + Math.sin(a) * tall, Math.cos(a) * wide];
  });
}

/** The same lying flat, for things that stand up. */
export function hoopFlat(y: number, x: number, z: number, long: number, wide: number, sides = 8): Point[] {
  return Array.from({ length: sides }, (_, k) => {
    const a = ((k + 0.5) / sides) * Math.PI * 2;
    return [x + Math.cos(a) * long, y, z + Math.sin(a) * wide];
  });
}

/** A ball, or an egg if the three sizes differ, as rings along the x axis. */
export function ball([x, y, z]: Point, [long, tall, wide]: Point, sides = 8, rings = 6): Point[][] {
  return Array.from({ length: rings }, (_, i) => {
    const a = (0.09 + (i / (rings - 1)) * 0.82) * Math.PI;
    return hoop(x - Math.cos(a) * long, y, Math.sin(a) * tall, Math.sin(a) * wide, sides).map(([px, py, pz]): Point => [px, py, pz + z]);
  });
}
