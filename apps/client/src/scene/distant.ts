// Only draws what is worth drawing. Blocks of town past a certain distance are left out, and the
// ones on the way there swap to a plainer copy, made here on the phone so there is nothing extra
// to download.

import * as THREE from "three";

export const SMALL_THINGS = 120; // metres away that chairs, flowers and bushes stop being drawn
export const TOWERS = 900; // for anything that sticks up over the rest of town
export const BUILDINGS = 320; // the same for a block of town, which has other blocks in front of it by then
const PLAIN = 80; // where the plainer copy takes over
const CHUNK = 0.5; // metres: how rough that copy is. About one block of the picture from there.

export interface Piece {
  mesh: THREE.Mesh;
  far: number;
}

/** Call the answer every frame. `everything` shows the lot, for when the shadows are drawn. */
export function inView(pieces: Piece[]): (eye: THREE.Vector3, everything: boolean) => void {
  const all = pieces.map(({ mesh, far }) => {
    mesh.geometry.computeBoundingSphere();
    return { mesh, far, near: mesh.geometry, plain: null as THREE.BufferGeometry | null };
  });
  return (eye, everything) => {
    let busy = false;
    for (const piece of all) {
      const { center, radius } = piece.near.boundingSphere!;
      const away = center.distanceTo(eye);
      piece.mesh.visible = everything || away < piece.far + radius / 2;
      if (piece.far < BUILDINGS) continue;
      // A little slack, so nothing flickers between the two on the line.
      const rough = !everything && away > (PLAIN + radius / 4) * (piece.mesh.geometry === piece.plain ? 0.92 : 1);
      // One a frame, so nobody feels it.
      if (rough && !piece.plain && !busy && piece.mesh.visible) [piece.plain, busy] = [plainer(piece.near), true];
      piece.mesh.geometry = rough && piece.plain ? piece.plain : piece.near;
    }
  };
}

/**
 * Pulls corners that are close together into one place. Rounded edges, sills and door handles close
 * up to nothing and are dropped, and since neighbours move together no gaps open. Everything but the
 * positions is shared with the original.
 */
export function plainer(shape: THREE.BufferGeometry): THREE.BufferGeometry {
  const from = shape.getAttribute("position") as THREE.BufferAttribute;
  const cells = new Map<number, number>();
  const cell = new Uint32Array(from.count);
  const sums: number[] = [];
  shape.computeBoundingBox();
  const { min } = shape.boundingBox!;
  for (let i = 0; i < from.count; i++) {
    const [x, y, z] = [from.getX(i), from.getY(i), from.getZ(i)];
    const key = (Math.round((x - min.x) / CHUNK) * 4096 + Math.round((y - min.y) / CHUNK)) * 4096 + Math.round((z - min.z) / CHUNK);
    let k = cells.get(key);
    if (k === undefined) {
      cells.set(key, (k = cells.size));
      sums.push(0, 0, 0, 0);
    }
    cell[i] = k;
    sums[k * 4]! += x;
    sums[k * 4 + 1]! += y;
    sums[k * 4 + 2]! += z;
    sums[k * 4 + 3]!++;
  }
  const places = new Float32Array(from.count * 3);
  for (let i = 0; i < from.count; i++) for (let j = 0; j < 3; j++) places[i * 3 + j] = sums[cell[i]! * 4 + j]! / sums[cell[i]! * 4 + 3]!;

  const edges = shape.index;
  const kept: number[] = [];
  for (let i = 0, n = edges?.count ?? from.count; i < n; i += 3) {
    const [a, b, c] = edges ? [edges.getX(i), edges.getX(i + 1), edges.getX(i + 2)] : [i, i + 1, i + 2];
    if (cell[a] !== cell[b] && cell[b] !== cell[c] && cell[c] !== cell[a]) kept.push(a, b, c);
  }
  const out = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(shape.attributes)) out.setAttribute(name, attribute);
  out.setAttribute("position", new THREE.BufferAttribute(places, 3));
  out.setIndex(kept);
  out.boundingSphere = shape.boundingSphere;
  return out;
}
