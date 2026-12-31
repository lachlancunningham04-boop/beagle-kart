// Lettering for the shops, all on one texture, and the power lines over the street.

import * as THREE from "three";
import type { Road } from "@beagle/kart";
import { SLATE } from "@beagle/town";
import { dimmed } from "./hours";
import { Batch, PAINT, besideRoad, paintedTexture } from "./kit";
import { Drum } from "./lowpoly";

/** Made-up shops: nobody real gets a sign without asking. */
export const SHOPS = [
  { text: "MILK BAR", board: PAINT.red },
  { text: "BAIT & TACKLE", board: PAINT.teal },
  { text: "SURF HIRE", board: PAINT.blue },
  { text: "PIES", board: PAINT.orange },
  { text: "ICE CREAM", board: "#f56ba0" },
  { text: "BAKERY", board: PAINT.orange },
  { text: "OP SHOP", board: "#8b6cf0" },
  { text: "RECORDS", board: PAINT.navy },
  { text: "DOG WASH", board: PAINT.blue },
  { text: "TOYS", board: PAINT.red },
  { text: "BOOKS", board: "#1f9a5b" },
];
export const CHIPS = SHOPS.length; // the van has a white one of its own

export interface Sign {
  row: number;
  frame: THREE.Matrix4;
  size: [number, number];
  up: number;
  out: number;
}

/** `row` in each sign counts down `shops`, then the van's. */
export function signs(list: Sign[], shops: ReadonlyArray<{ text: string; board: string }> = SHOPS): THREE.Mesh {
  const rows = [...shops.map((s) => ({ ...s, ink: PAINT.white as string })), { text: "HOT CHIPS", board: PAINT.white, ink: PAINT.red as string }];
  // About a dozen to a column, side by side when there are more. Lots get taller columns, since
  // some phones won't take anything wider than 4096.
  const high = rows.length > 56 ? 2048 : 1024;
  const columns = Math.ceil(rows.length / (high / 73));
  const deep = Math.ceil(rows.length / columns);
  const tall = high / deep;
  const map = paintedTexture(512 * columns, high, (g) => {
    rows.forEach((sign, k) => {
      const i = k % deep;
      g.setTransform(1, 0, 0, 1, Math.floor(k / deep) * 512, 0);
      g.fillStyle = sign.board;
      g.fillRect(0, i * tall, 512, tall);
      g.fillStyle = sign.board === SLATE ? "rgba(0,0,0,0)" : "rgba(255,255,255,.28)"; // a shiny top half, except on a blackboard
      g.fillRect(0, i * tall, 512, tall * 0.44);
      g.fillStyle = sign.ink;
      g.strokeStyle = sign.ink === PAINT.white ? "rgba(30,40,90,.35)" : "rgba(0,0,0,0)";
      g.lineWidth = 9;
      g.lineJoin = "round";
      g.font = "56px 'Titan One', 'Arial Black', sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.strokeText(sign.text, 256, (i + 0.54) * tall, 460);
      g.fillText(sign.text, 256, (i + 0.52) * tall, 460);
    });
  });
  const positions: number[] = [];
  const uvs: number[] = [];
  const normals: number[] = [];
  for (const { row, frame, size, up, out } of list) {
    const normal = new THREE.Vector3(0, 0, 1).transformDirection(frame);
    for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) {
      const p = new THREE.Vector3((cx * size[0]) / 2, up + (cy * size[1]) / 2, out).applyMatrix4(frame);
      positions.push(p.x, p.y, p.z);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push((Math.floor(row / deep) + (cx + 1) / 2) / columns, 1 - ((row % deep) + (1 - cy) / 2) / deep);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }));
}

/** Power poles on the left of the road at each of `spots`, strung together. */
export function wires(road: Road, spots: number[]): THREE.Group {
  const group = new THREE.Group();
  const poles = new Batch(21);
  const points: THREE.Vector3[] = [];
  let last: THREE.Vector3[] | null = null;
  for (const s of spots) {
    const frame = besideRoad(road, s, road.at(s).width / 2 + 3.6);
    poles.within(frame, () => {
      poles.add(new Drum(0.15, 0.2, 8, 8), PAINT.timberDark, { at: [0, 4, 0], skin: "bark" });
      poles.box(0.14, 0.14, 2.2, PAINT.timberDark, { at: [0, 7.4, 0] });
    });
    const ends = [-0.95, 0.95].map((z) => new THREE.Vector3(0, 7.5, z).applyMatrix4(frame));
    if (last) {
      for (const [i, end] of ends.entries()) {
        for (let k = 0; k < 8; k++) {
          for (const t of [k / 8, (k + 1) / 8]) {
            const p = last[i]!.clone().lerp(end, t);
            p.y -= 4 * t * (1 - t) * 0.8;
            points.push(p);
          }
        }
      }
    }
    last = ends;
  }
  const lines = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(points),
    dimmed(new THREE.LineBasicMaterial({ color: "#4a5a86" })),
  );
  group.add(poles.mesh(), lines);
  return group;
}
