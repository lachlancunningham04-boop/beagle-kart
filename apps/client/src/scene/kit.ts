import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Road } from "@beagle/kart";
import { Slab } from "./lowpoly";
import { rise } from "./relief";
import { painted, skinLayer, skinMetres, type Skin } from "./skins";
import { lightUp } from "./windows";

/** Bright seaside colours. The look is recorded in docs/decisions.md (29 Dec 2026). */
export const PAINT = {
  skyTop: "#1a56d6",
  sky: "#3f93f4",
  haze: "#c4ebff",
  sun: "#fff4d8",
  asphalt: "#8d97ad",
  line: "#ffffff",
  sand: "#ffe9b4",
  wetSand: "#e3c58c",
  grass: "#62cf45",
  grassDark: "#35a63f",
  scrub: "#4fbf4a",
  pine: "#1f9a5b",
  lilac: "#b795ff",
  bark: "#b98154",
  timber: "#e0a468",
  timberDark: "#a86f45",
  terracotta: "#ff8a4f",
  cream: "#fff3cf",
  pink: "#ffa6b8",
  mint: "#a4efd2",
  lemon: "#ffe682",
  teal: "#19b8ac",
  red: "#f4483f",
  blue: "#3aa0f2",
  navy: "#27408c",
  mustard: "#ffbf2e",
  orange: "#ff8b2b",
  white: "#ffffff",
  rubber: "#3a3d4d",
  chrome: "#d3dae6",
  glass: "#7cc4ee",
} as const;

/** Race coordinates (x east, y north) to Three.js (y up). */
export function toWorld(x: number, y: number, up = 0): THREE.Vector3 {
  return new THREE.Vector3(x, up, -y);
}

/** Repeatable random numbers for scenery, so every phone draws the same town. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Place {
  at?: [number, number, number] | undefined;
  turn?: [number, number, number] | undefined;
  scale?: [number, number, number] | number;
  skin?: Skin | undefined;
}

function placeMatrix({ at = [0, 0, 0], turn = [0, 0, 0], scale = 1 }: Place): THREE.Matrix4 {
  const s = typeof scale === "number" ? [scale, scale, scale] : scale;
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...at),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),
    new THREE.Vector3(s[0], s[1], s[2]),
  );
}

const town = painted();

/** Collects painted shapes and merges them into one mesh, so a whole street is one draw. */
export class Batch {
  private readonly parts: THREE.BufferGeometry[] = [];
  private frame = new THREE.Matrix4();
  private readonly random: () => number;

  constructor(seed = 7) {
    this.random = seeded(seed);
  }

  /** Everything added inside `build` is placed relative to `matrix`. */
  within(matrix: THREE.Matrix4 | Place, build: () => void): void {
    const outer = this.frame;
    this.frame = outer.clone().multiply(matrix instanceof THREE.Matrix4 ? matrix : placeMatrix(matrix));
    build();
    this.frame = outer;
  }

  add(shape: THREE.BufferGeometry, paint: string, place: Place = {}): this {
    const geo = shape.index ? shape.toNonIndexed() : shape.clone();
    for (const name of Object.keys(geo.attributes)) {
      if (name !== "position" && name !== "normal") geo.deleteAttribute(name);
    }
    geo.setAttribute("skin", wrap(geo, place));
    geo.applyMatrix4(placeMatrix(place));
    geo.applyMatrix4(this.frame);
    // Hand-painted look: each piece a slightly different shade, darker towards the bottom.
    geo.computeBoundingBox();
    const { min, max } = geo.boundingBox!;
    const position = geo.getAttribute("position");
    const colour = new THREE.Color(paint);
    const shade = 1 + (this.random() - 0.5) * 0.06;
    const colours = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const up = (position.getY(i) - min.y) / Math.max(0.001, max.y - min.y);
      const k = shade * (0.84 + 0.16 * up);
      colours.set([colour.r * k, colour.g * k, colour.b * k], i * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    this.parts.push(geo);
    return this;
  }

  /** Something already painted, wrapped and standing where it belongs. */
  give(geo: THREE.BufferGeometry): this {
    geo.computeBoundingBox();
    this.parts.push(geo);
    return this;
  }

  box(w: number, h: number, d: number, paint: string, place?: Place): this {
    return this.add(new THREE.BoxGeometry(w, h, d), paint, place);
  }

  /** A box with its corners planed off, which is most of the look. */
  soft(w: number, h: number, d: number, paint: string, place?: Place, r = 0.14): this {
    return this.add(new Slab(w, h, d, Math.min(r, w / 2, h / 2, d / 2)), paint, place);
  }

  geometry(): THREE.BufferGeometry {
    return merge(this.parts.splice(0));
  }

  /** One mesh for each block of town, so the camera can skip the blocks behind it. */
  blocks(size: number): THREE.Group {
    const sorted = new Map<string, THREE.BufferGeometry[]>();
    for (const part of this.parts.splice(0)) {
      const middle = part.boundingBox!.getCenter(new THREE.Vector3());
      const key = `${Math.floor(middle.x / size)} ${Math.floor(middle.z / size)}`;
      const block = sorted.get(key);
      block ? block.push(part) : sorted.set(key, [part]);
    }
    const group = new THREE.Group();
    for (const parts of sorted.values()) {
      const block = merge(parts);
      lightUp(block);
      const mesh = new THREE.Mesh(block, town);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }

  mesh(shadows = true, material: THREE.Material = town): THREE.Mesh {
    const mesh = new THREE.Mesh(this.geometry(), material);
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    return mesh;
  }
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts);
  if (!merged) throw new Error("nothing to merge");
  for (const part of parts) part.dispose();
  return merged;
}

/** Lays a skin over a shape at its real size, from whichever side each triangle faces. */
function wrap(geo: THREE.BufferGeometry, { scale = 1, skin = "plain" }: Place): THREE.BufferAttribute {
  const [sx, sy, sz] = typeof scale === "number" ? [scale, scale, scale] : scale;
  const position = geo.getAttribute("position");
  const out = new Float32Array(position.count * 3);
  const layer = skinLayer(skin);
  const metres = skinMetres(skin);
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
  const normal = new THREE.Vector3();
  const triangle = new THREE.Triangle(...corners);
  // The grain in a piece of timber runs along it, whichever way up it is.
  const along = skin === "plank" ? longest(geo, sx, sy, sz) : null;
  for (let i = 0; i < position.count; i += 3) {
    corners.forEach((c, k) => c.fromBufferAttribute(position, i + k).multiply(new THREE.Vector3(sx, sy, sz)));
    triangle.set(...corners).getNormal(normal);
    const [nx, ny, nz] = [Math.abs(normal.x), Math.abs(normal.y), Math.abs(normal.z)];
    corners.forEach((c, k) => {
      const [u, v] = ny > nx && ny > nz ? [c.x, c.z] : nx > nz ? [c.z, c.y] : [c.x, c.y];
      if (along && along !== (ny > nx && ny > nz ? "y" : nx > nz ? "x" : "z")) {
        out.set([c[along] / metres, (u + v - c[along]) / metres, layer], (i + k) * 3);
        return;
      }
      out.set([u / metres, v / metres, layer], (i + k) * 3);
    });
  }
  return new THREE.BufferAttribute(out, 3);
}

function longest(geo: THREE.BufferGeometry, sx: number, sy: number, sz: number): "x" | "y" | "z" {
  geo.computeBoundingBox();
  const { x, y, z } = geo.boundingBox!.getSize(new THREE.Vector3()).multiply(new THREE.Vector3(sx, sy, sz));
  return y > x && y > z ? "y" : z > x ? "z" : "x";
}

/** Frame for something beside the road: +z faces the road, +x runs along it. */
export function besideRoad(road: Road, s: number, lateral: number, up = 0): THREE.Matrix4 {
  // Off the road, a roundabout pushes it out to the rim.
  const out = Math.abs(lateral) - road.at(s).width / 2;
  const p = out > 0 ? road.edge(s, lateral < 0 ? -1 : 1, out) : road.beside(s, lateral);
  const facing = p.heading + (lateral < 0 ? Math.PI : 0);
  return new THREE.Matrix4().makeRotationY(facing).setPosition(toWorld(p.x, p.y, rise(s, road) + up));
}

export interface RibbonEdge {
  lateral: number;
  up: number; // from the road surface
}

/** A strip that follows the road: tarmac, kerbs, painted lines. */
export function ribbon(
  road: Road,
  from: number,
  to: number,
  left: (s: number) => RibbonEdge,
  right: (s: number) => RibbonEdge,
  repeat = 1,
  step = 1.5,
): THREE.BufferGeometry {
  const count = Math.max(1, Math.ceil((to - from) / step));
  const rows = Array.from({ length: count + 1 }, (_, i): Row => {
    const s = from + ((to - from) * i) / count;
    const at = ({ lateral, up }: RibbonEdge) => {
      const p = road.beside(s, lateral);
      return new THREE.Vector3(p.x, rise(s, road) + up, -p.y);
    };
    return [at(left(s)), at(right(s)), s / repeat];
  });
  return strip(rows);
}

/** One that follows the edge of the road instead, all the way round the outside of a roundabout. Each edge is metres out from the road, and up. */
export function skirting(road: Road, side: 1 | -1, from: number, to: number, near: Rim, far: Rim, repeat = 1, step = 1.5): THREE.BufferGeometry {
  const rows: Row[] = [];
  let along = from / repeat;
  let last: THREE.Vector3 | null = null;
  for (let s = from; ; s = Math.min(to, road.next(s, side, near[0], step))) {
    const [a, b] = [near, far].map(([out, up]) => {
      const p = road.edge(s, side, out);
      return new THREE.Vector3(p.x, rise(s, road) + (typeof up === "number" ? up : up(s)), -p.y);
    }) as [THREE.Vector3, THREE.Vector3];
    if (last) along += last.distanceTo(a) / repeat;
    last = a;
    rows.push(side > 0 ? [b, a, along] : [a, b, along]);
    if (s >= to) return strip(rows);
  }
}

type Rim = [out: number, up: number | ((s: number) => number)];
type Row = [left: THREE.Vector3, right: THREE.Vector3, along: number];

function strip(rows: Row[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  rows.forEach(([left, right, along], i) => {
    positions.push(...left, ...right);
    uvs.push(0, along, 1, along);
    const a = i * 2;
    if (i < rows.length - 1) index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

export function paintedTexture(
  width: number,
  height: number,
  draw: (g: CanvasRenderingContext2D) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** A picture from the build, or null if it won't come. */
export function picked(url: string): Promise<HTMLImageElement | null> {
  const image = new Image();
  image.src = url;
  return image.decode().then(() => image, () => null);
}

/** Soft overlapping strokes, tiled, for tarmac and ground. */
export function brush(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  strokes: number,
  colours: string[],
  alpha: number,
  seed: number,
): void {
  const random = seeded(seed);
  g.globalAlpha = alpha;
  for (let i = 0; i < strokes; i++) {
    g.fillStyle = colours[Math.floor(random() * colours.length)]!;
    const x = random() * w;
    const y = random() * h;
    const rx = 4 + random() * 26;
    const ry = 6 + random() * 50;
    for (const ox of [-w, 0, w]) {
      for (const oy of [-h, 0, h]) {
        g.beginPath();
        g.ellipse(x + ox, y + oy, rx, ry, 0, 0, 7);
        g.fill();
      }
    }
  }
  g.globalAlpha = 1;
}
