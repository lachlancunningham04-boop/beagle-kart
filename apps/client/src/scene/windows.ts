// Decides which windows have a light on at night. It is worked out from where they are, so every
// phone lights the same ones, and kept in the skin's layer number, a quarter up from the real one.

import type * as THREE from "three";
import { skinLayer } from "./skins";

const HOME = 0.5; // of houses have anyone in
const HOUSE = 13; // metres: near enough one house
const ODDS = { window: 0.38, glass: 0.36, shopfront: 0.5 } as const; // of the ones there being lit

export function lightUp(shape: THREE.BufferGeometry): void {
  const odds = new Map(Object.entries(ODDS).map(([skin, chance]) => [skinLayer(skin as keyof typeof ODDS), chance]));
  const [place, skin, edges] = [shape.getAttribute("position"), shape.getAttribute("skin"), shape.index];
  // Triangles that touch are the same window.
  const panes: number[] = [];
  const top = (k: number): number => (panes[k] === k ? k : (panes[k] = top(panes[k]!)));
  const corners = new Map<string, number>();
  const found: Array<[pane: number, corner: number]> = [];
  for (let i = 0, n = edges?.count ?? place.count; i < n; i += 3) {
    const trio = [i, i + 1, i + 2].map((k) => (edges ? edges.getX(k) : k));
    if (!odds.has(skin.getZ(trio[0]!))) continue;
    const pane = panes.push(panes.length) - 1;
    for (const corner of trio) {
      const key = [place.getX(corner), place.getY(corner), place.getZ(corner)].map((v) => Math.round(v * 20)).join();
      const other = corners.get(key);
      if (other === undefined) corners.set(key, pane);
      else panes[top(pane)] = top(other);
      found.push([pane, corner]);
    }
  }
  const on = new Map<number, boolean>();
  for (const [pane, corner] of found) {
    const window = top(pane);
    let lit = on.get(window);
    if (lit === undefined) {
      const [x, y, z] = [place.getX(corner), place.getY(corner), place.getZ(corner)];
      const home = luck(Math.floor(x / HOUSE), 7, Math.floor(z / HOUSE)) < HOME;
      lit = home && luck(Math.round(x * 4), Math.round(y * 4), Math.round(z * 4)) < odds.get(skin.getZ(corner))!;
      on.set(window, lit);
    }
    if (lit) skin.setZ(corner, Math.floor(skin.getZ(corner)) + 0.25);
  }
}

/** The same number from 0 to 1 for the same place, every time. */
function luck(x: number, y: number, z: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 58);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
