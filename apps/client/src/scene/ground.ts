import * as THREE from "three";
import type { Grid } from "../courses";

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
export function ground({ near, far }: { near: Grid; far: Grid }, material: THREE.Material, sea = true): THREE.Group {
  const root = new THREE.Group();
  const right = near.x + (near.across - 1) * near.cell;
  const top = near.y + (near.up.length / near.across - 1) * near.cell;
  const covered = (x: number, y: number) => x >= near.x && x <= right && y >= near.y && y <= top;

  const lay = (grid: Grid, keep: (x: number, y: number) => boolean) => {
    const { across, cell, up } = grid;
    const down = up.length / across;
    const normals = slopes(grid);
    const lit = hollows(grid);
    for (let row = 0; row < down - 1; row += PIECE) {
      for (let column = 0; column < across - 1; column += PIECE) {
        const wide = Math.min(PIECE + 1, across - column);
        const high = Math.min(PIECE + 1, down - row);
        const cells = Array.from({ length: wide * high }, (_, k) => (row + Math.floor(k / wide)) * across + column + (k % wide));
        const index = gridIndex(wide, high, (corners) => {
          const [first] = corners as [number];
          const x = grid.x + (column + (first % wide)) * cell;
          const y = grid.y + (row + Math.floor(first / wide)) * cell;
          return keep(x, y) && (!sea || corners.some((c) => up[cells[c]!]! > -170)); // the sea hides the rest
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
        geo.setAttribute("open", new THREE.Float32BufferAttribute(cells.map((c) => lit[c]!), 1));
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

/** How light the ground is for its lie: under 1 at the bottom of a gully, over it on a ridge. */
function hollows({ across, cell, up }: Grid): number[] {
  const down = up.length / across;
  const at = (i: number, j: number) => up[Math.min(down - 1, Math.max(0, j)) * across + Math.min(across - 1, Math.max(0, i))]! / 100;
  const reaches = [15, 60].map((metres) => Math.max(1, Math.round(metres / cell)));
  return up.map((high, k) => {
    const [i, j] = [k % across, Math.floor(k / across)];
    let dip = 0;
    for (const n of reaches) {
      const d = Math.round(n * 0.7);
      const round = at(i - n, j) + at(i + n, j) + at(i, j - n) + at(i, j + n) + at(i - d, j - d) + at(i + d, j - d) + at(i - d, j + d) + at(i + d, j + d);
      dip += (round / 8 - high / 100) / (n * cell);
    }
    return THREE.MathUtils.clamp(1 - dip * 2.6, 0.62, 1.16);
  });
}
