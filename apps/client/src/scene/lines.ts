// Everything that runs across a town: rails and their platforms, bridges over creeks, and the
// power. The file says where each one goes, and this lays it over the hills.

import * as THREE from "three";
import type { Road } from "@beagle/kart";
import { geo, type Point, type Spot as Put, type TownFile } from "@beagle/town";
import { TOYS } from "./bay";
import { Batch, PAINT } from "./kit";
import type { Look } from "./looks";
import { ground as height, under } from "./relief";
import { SEA_LEVEL } from "./sea";
import { HELD, LITTLE, TALL, pole } from "./works";

type Lines = NonNullable<TownFile["lines"]>;
type Things = (kind: string) => Put[];

const GAUGE = 1.435; // metres between the rails, where nobody says otherwise
const CANE = 0.61;
const SLEEPERS = 1.3; // metres apart: further than real ones, so they still read at speed
const HOP = 6; // metres of rail in one piece, to follow the hills
const STOCK = new Map([["engine", 4.6], ["carriage", 4.6], ["hopper", 4.6], ["flatcar", 4.6], ["tram", 3.9], ["caneloco", 2], ["canebin", 1]]); // and how far its wheels are from the middle
const AFLOAT = new Set(["stingernet", "oceanpool"]);

/** One of the toy colours, from a number between 0 and 1. */
const toy = (tint: number) => TOYS[Math.min(TOYS.length - 1, Math.floor(Math.abs(tint) * TOYS.length))]!;

/** A frame at (x, y) with x along `turn`, tipped to the lie of the land `reach` metres each way. */
function lying(x: number, y: number, turn: number, reach: number, lift = 0): THREE.Matrix4 {
  const [dx, dy] = [Math.cos(turn) * reach, Math.sin(turn) * reach];
  const [a, b] = [height(x - dx, y - dy), height(x + dx, y + dy)];
  return new THREE.Matrix4()
    .makeRotationFromEuler(new THREE.Euler(0, turn, Math.atan2(b - a, reach * 2), "YXZ"))
    .setPosition(x, (a + b) / 2 + lift, -y);
}

/** The big things and the small ones, each into the batch that suits how far off it matters. */
export function furniture(big: Batch, small: Batch, things: Things, region: TownFile["region"]): void {
  const livery: Partial<Record<string, string>> = region ? { engine: region.train, carriage: region.train, tram: region.tram } : {};
  const flags = region?.flags ?? [];
  for (const [batch, shapes] of [[big, TALL], [small, LITTLE]] as const) {
    for (const [kind, shape] of Object.entries(shapes)) {
      for (const [x, y, turn, scale, tint] of things(kind)) {
        const frame = STOCK.has(kind) ? lying(x, y, turn, STOCK.get(kind)!) : new THREE.Matrix4().makeRotationY(turn).setPosition(x, AFLOAT.has(kind) ? SEA_LEVEL : height(x, y), -y);
        const flown = kind === "flagpole" && flags[Math.floor(tint * flags.length)];
        batch.within(frame.scale(new THREE.Vector3(scale, scale, scale)), () => (flown ? pole(batch, flown) : shape(batch, livery[kind] ?? toy(tint), tint)));
      }
    }
  }
}

export function railways(big: Batch, small: Batch, { rails, platforms }: Lines, { paints }: Look, region: TownFile["region"]): void {
  for (const { line, sort, over } of rails) {
    const gauge = sort === "cane" ? CANE : (region?.gauge ?? GAUGE);
    const paint = sort === "old" ? "#b9785a" : "#c3ccdb";
    // Set in the road where there is one, so nothing trips over it.
    const flush = over !== undefined || sort === "tram";
    const level = (x: number, y: number) => (over === "lap" ? under(x, y) : height(x, y));
    const [high, lift] = flush ? [0.07, 0.03] : [0.16, 0.26];
    const stops: Point[] = [line[0]!];
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1]!, line[i]!];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / HOP));
      for (let k = 1; k <= n; k++) stops.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }
    for (let i = 1; i < stops.length; i++) {
      const [[ax, ay], [bx, by]] = [stops[i - 1]!, stops[i]!];
      const [from, to] = [level(ax, ay), level(bx, by)];
      const flat = Math.hypot(bx - ax, by - ay);
      if (flat < 0.05) continue;
      const frame = new THREE.Matrix4()
        .makeRotationFromEuler(new THREE.Euler(0, Math.atan2(by - ay, bx - ax), Math.atan2(to - from, flat), "YXZ"))
        .setPosition((ax + bx) / 2, (from + to) / 2 + lift, -(ay + by) / 2);
      big.within(frame, () => {
        for (const z of [-gauge / 2, gauge / 2]) big.box(Math.hypot(flat, to - from) + 0.08, high, 0.13, paint, { at: [0, 0, z] });
      });
    }
    if (flush) continue;
    const wood = sort === "old" ? PAINT.timberDark : "#9a6b4c";
    for (const [x, y, along] of geo.walk(line, SLEEPERS)) {
      small.within(lying(x, y, along, 1.5, 0.12), () => small.box(0.34, 0.16, gauge + 1.06, wood));
    }
  }
  for (const [x, y, w, d, turn] of platforms) {
    big.within(lying(x, y, turn, w / 2), () => {
      big.box(w, 2.4, d, paints.slab, { at: [0, -0.3, 0], skin: "paver" });
      for (const z of [-1, 1]) {
        big.box(w, 0.12, 0.22, PAINT.white, { at: [0, 0.92, z * (d / 2 - 0.11)] });
        big.box(w, 0.04, 0.3, PAINT.mustard, { at: [0, 0.91, z * (d / 2 - 0.55)] });
      }
    });
  }
}

/** Other streets and paths going over a creek, and rails where ours does. */
export function bridges(big: Batch, { bridges: decks, gaps }: Lines, road: Road, { paints }: Look): void {
  for (const [x, y, turn, long, wide] of decks) {
    big.within(lying(x, y, turn, long / 2), () => {
      const path = wide < 3;
      big.box(long, 0.4, wide, path ? PAINT.timber : paints.street, { at: [0, -0.13, 0], skin: path ? "plank" : "plain" });
      for (const z of [-1, 1]) {
        const at = z * (wide / 2 - 0.1);
        big.box(long, 0.16, 0.2, path ? PAINT.timber : PAINT.white, { at: [0, 1, at] });
        big.box(long, 0.1, 0.1, path ? PAINT.timber : PAINT.white, { at: [0, 0.55, at] });
        const posts = Math.max(2, Math.round(long / 2.4) + 1);
        for (let i = 0; i < posts; i++) big.box(0.2, 1, 0.2, path ? PAINT.timberDark : PAINT.white, { at: [(i / (posts - 1) - 0.5) * (long - 0.2), 0.5, at] });
      }
    });
  }
  for (const [s, side, reach, what] of gaps) {
    if (what !== "creek") continue;
    const n = Math.max(1, Math.round((reach * 2) / 3));
    const at = (i: number) => {
      const along = s - reach + (i * reach * 2) / n;
      const p = road.beside(along, side * (road.at(along).width / 2 + 1.3));
      return new THREE.Vector3(p.x, under(p.x, p.y, along), -p.y);
    };
    for (let i = 0; i < n; i++) {
      const [a, b] = [at(i), at(i + 1)];
      const flat = Math.hypot(b.x - a.x, b.z - a.z);
      const frame = new THREE.Matrix4()
        .makeRotationFromEuler(new THREE.Euler(0, Math.atan2(a.z - b.z, b.x - a.x), Math.atan2(b.y - a.y, flat), "YXZ"))
        .setPosition(a.clone().add(b).multiplyScalar(0.5));
      big.within(frame, () => {
        big.box(flat + 0.1, 1.5, 0.34, PAINT.cream, { at: [0, -0.1, 0], skin: "brick" });
        big.box(flat + 0.14, 0.16, 0.5, PAINT.white, { at: [0, 0.72, 0] });
      });
    }
  }
}

/** Sagging wires from pole to pole. The poles themselves are ordinary things. */
export function power({ wires }: Lines): THREE.LineSegments | null {
  const points: number[] = [];
  for (const { line, high } of wires) {
    const held = high > 12 ? HELD.big : HELD.small;
    const ends = line.map(([x, y], i) => {
      const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
      const turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const up = height(x, y);
      return held.map(([across, h]) => new THREE.Vector3(x + Math.sin(turn) * across, up + h, -y + Math.cos(turn) * across));
    });
    for (let i = 1; i < ends.length; i++) {
      for (const [k, to] of ends[i]!.entries()) {
        const from = ends[i - 1]![k]!;
        const long = from.distanceTo(to);
        const sag = Math.min(high > 12 ? 4 : 1.2, long * 0.025);
        for (let n = 0; n < 8; n++) {
          for (const t of [n / 8, (n + 1) / 8]) {
            const p = from.clone().lerp(to, t);
            points.push(p.x, p.y - 4 * t * (1 - t) * sag, p.z);
          }
        }
      }
    }
  }
  if (!points.length) return null;
  const shape = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  return new THREE.LineSegments(shape, new THREE.LineBasicMaterial({ color: "#4a5a86" }));
}
