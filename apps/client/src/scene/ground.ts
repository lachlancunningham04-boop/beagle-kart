import * as THREE from "three";
import type { Land } from "./land";
import { PAINT } from "./kit";
import { lawnAndSand } from "./skins";

/** Grid lines that are close together in the middle and spread out towards the haze. */
export function gridLines(from: number, near: number, far: number, to: number, fine: number, coarse: number): number[] {
  const lines: number[] = [];
  for (let v = from; v < near; v += coarse) lines.push(v);
  for (let v = near; v < far; v += fine) lines.push(v);
  for (let v = far; v <= to; v += coarse) lines.push(v);
  return lines;
}

/** Two triangles for every square of the grid that `keep` wants. */
export function gridIndex(across: number, up: number, keep: (corners: number[]) => boolean): number[] {
  const index: number[] = [];
  for (let j = 0; j + 1 < up; j++) {
    for (let i = 0; i + 1 < across; i++) {
      const a = j * across + i;
      const b = a + across;
      if (keep([a, a + 1, b, b + 1])) index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  return index;
}

export function ground(land: Land): THREE.Mesh {
  const xs = gridLines(-700, -180, 460, 900, 5, 26);
  const ys = gridLines(-600, -240, 340, 640, 5, 26);
  const positions: number[] = [];
  const colours: number[] = [];
  const grassy: number[] = [];
  const outs: number[] = [];
  const sand = new THREE.Color(PAINT.sand);
  const wet = new THREE.Color(PAINT.wetSand);
  const mix = new THREE.Color();
  for (const y of ys) {
    for (const x of xs) {
      const out = land.seaward(x, y);
      outs.push(out);
      positions.push(x, out > 40 ? -4 : land.height(x, y, out), -y);
      mix.copy(sand).lerp(wet, THREE.MathUtils.smoothstep(out, 16, 21));
      colours.push(mix.r, mix.g, mix.b);
      grassy.push(THREE.MathUtils.clamp((21.5 - land.beach(x) - out) / 9 + 0.5, 0, 1));
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  geo.setAttribute("grassy", new THREE.Float32BufferAttribute(grassy, 1));
  geo.setIndex(gridIndex(xs.length, ys.length, (corners) => corners.some((c) => outs[c]! < 30)));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, lawnAndSand(PAINT.grass));
  mesh.receiveShadow = true;
  return mesh;
}

/** The other streets in town, as plain grey strips lying on the ground. */
export function streets(land: Land): THREE.Mesh {
  const positions: number[] = [];
  const index: number[] = [];
  for (const { width, line } of land.around.streets) {
    let last = false;
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1]!;
      const [bx, by] = line[i]!;
      const length = Math.hypot(bx - ax, by - ay);
      const pieces = Math.max(1, Math.ceil(length / 2.5));
      const [nx, ny] = [(-(by - ay) / length) * (width / 2), ((bx - ax) / length) * (width / 2)];
      for (let k = i === 1 ? 0 : 1; k <= pieces; k++) {
        const x = ax + ((bx - ax) * k) / pieces;
        const y = ay + ((by - ay) * k) / pieces;
        const clear = [0, 1, -1].every((side) => {
          const spot = land.road.locate(x + nx * side, y + ny * side);
          const out = Math.abs(spot.lateral);
          return out < 260 && out > land.road.at(spot.s).width / 2 + 2.4;
        });
        if (clear) {
          for (const side of [1, -1]) {
            const [px, py] = [x + nx * side, y + ny * side];
            positions.push(px, land.height(px, py) + 0.1, -py);
          }
          const n = positions.length / 3;
          if (last) index.push(n - 4, n - 3, n - 2, n - 3, n - 1, n - 2);
        }
        last = clear;
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({ color: "#9aa4b8", polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
  );
  mesh.receiveShadow = true;
  return mesh;
}
