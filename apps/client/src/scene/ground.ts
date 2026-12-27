import * as THREE from "three";
import { place, type Grid } from "../courses";
import type { Land } from "./land";
import { painting } from "./skins";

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

const PIECE = 20; // squares along each side of one mesh, so the camera can skip what is behind it

/** The real lie of the land: a fine grid round the course, a coarse one out to the hills. */
export function ground(land: Land): THREE.Group {
  const root = new THREE.Group();
  const material = painting(land.picture);
  const { near, far } = place;
  const right = near.x + (near.across - 1) * near.cell;
  const top = near.y + (near.up.length / near.across - 1) * near.cell;
  const covered = (x: number, y: number) => x >= near.x && x <= right && y >= near.y && y <= top;

  const lay = (grid: Grid, keep: (x: number, y: number) => boolean) => {
    const { across, cell, up } = grid;
    const down = up.length / across;
    const normals = slopes(grid);
    for (let row = 0; row < down - 1; row += PIECE) {
      for (let column = 0; column < across - 1; column += PIECE) {
        const wide = Math.min(PIECE + 1, across - column);
        const high = Math.min(PIECE + 1, down - row);
        const cells = Array.from({ length: wide * high }, (_, k) => (row + Math.floor(k / wide)) * across + column + (k % wide));
        const index = gridIndex(wide, high, (corners) => {
          const [first] = corners as [number];
          const x = grid.x + (column + (first % wide)) * cell;
          const y = grid.y + (row + Math.floor(first / wide)) * cell;
          return keep(x, y) && corners.some((c) => up[cells[c]!]! > -170); // the sea hides the rest
        });
        if (!index.length) continue;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute(
          "position",
          new THREE.Float32BufferAttribute(
            cells.flatMap((c) => [grid.x + (c % across) * cell, up[c]! / 100, -(grid.y + Math.floor(c / across) * cell)]),
            3,
          ),
        );
        geo.setAttribute("normal", new THREE.Float32BufferAttribute(cells.flatMap((c) => normals.slice(c * 3, c * 3 + 3)), 3));
        geo.setIndex(index);
        const mesh = new THREE.Mesh(geo, material);
        mesh.receiveShadow = true;
        root.add(mesh);
      }
    }
  };
  lay(near, () => true);
  lay(far, (x, y) => !covered(x + far.cell / 2, y + far.cell / 2));
  return root;
}

function slopes({ across, cell, up }: Grid): number[] {
  const down = up.length / across;
  const at = (i: number, j: number) => up[Math.min(down - 1, Math.max(0, j)) * across + Math.min(across - 1, Math.max(0, i))]! / 100;
  return up.flatMap((_, k) => {
    const [i, j] = [k % across, Math.floor(k / across)];
    return new THREE.Vector3(at(i - 1, j) - at(i + 1, j), 2 * cell, at(i, j + 1) - at(i, j - 1)).normalize().toArray();
  });
}
