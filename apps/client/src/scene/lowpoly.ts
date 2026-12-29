// Round things, with as few sides as they can get away with. Same names and numbers as the
// three.js ones, which ask for smooth: whatever is asked for, this is the most anyone gets.

import * as THREE from "three";

const TURN = Math.PI * 2;

/** Sides for this much of a full turn. Something big gets a few more. */
const sides = (asked: number, size: number, part = TURN, most = 8) =>
  Math.max(1, Math.min(asked, Math.round(((size > 2.5 ? most * 1.5 : most) * part) / TURN)));

export class Ball extends THREE.SphereGeometry {
  constructor(r = 1, across = 8, up = 6, from = 0, round = TURN, top = 0, down = Math.PI) {
    super(r, round < TURN ? sides(across, r, round) : Math.max(3, sides(across, r)), Math.max(2, sides(up, r, down * 2, 10) >> (down > 2 ? 1 : 0)), from, round, top, down);
  }
}

export class Pill extends THREE.CapsuleGeometry {
  constructor(r = 1, h = 1, _cap = 2, around = 6) {
    super(r, h, 2, Math.max(4, sides(around, r, TURN, 6)));
  }
}

export class Hoop extends THREE.TorusGeometry {
  constructor(r = 1, thick = 0.4, around = 4, along = 10, arc = TURN) {
    super(r, thick, Math.min(around, 4), Math.max(arc < TURN ? 2 : 6, sides(along, r, arc, 10)), arc);
  }
}

export class Drum extends THREE.CylinderGeometry {
  constructor(top = 1, bottom = 1, h = 1, around = 8, rows = 1, open = false, from = 0, round = TURN) {
    super(top, bottom, h, Math.max(round < TURN ? 1 : 3, sides(around, Math.max(top, bottom), round)), rows, open, from, round);
  }
}

export class Cone extends THREE.ConeGeometry {
  constructor(r = 1, h = 1, around = 8, rows = 1, open = false, from = 0, round = TURN) {
    super(r, h, Math.max(3, sides(around, r, round, 7)), rows, open, from, round);
  }
}

export class Lump extends THREE.IcosahedronGeometry {
  constructor(r = 1, detail = 0) {
    super(r, Math.min(detail, r > 2.5 ? 2 : 1));
  }
}

/** A box with its edges planed off flat. */
export class Slab extends THREE.BufferGeometry {
  constructor(w: number, h: number, d: number, edge: number) {
    super();
    const half = [w / 2, h / 2, d / 2];
    const r = Math.min(edge * 0.8, ...half.map((v) => v * 0.98));
    // Each corner of the box is three points, one on each face that meets there.
    const at = (s: readonly number[], face: number) => half.map((v, k) => s[k]! * (k === face ? v : v - r));
    const points: number[] = [];
    const face = (corners: number[][]) => {
      const [a, b, c] = corners as [number[], number[], number[]];
      const n = [0, 1, 2].map((k) => {
        const [i, j] = [(k + 1) % 3, (k + 2) % 3];
        return (b[i]! - a[i]!) * (c[j]! - a[j]!) - (b[j]! - a[j]!) * (c[i]! - a[i]!);
      });
      const out = n.reduce((sum, v, k) => sum + v * corners.reduce((s, p) => s + p[k]!, 0), 0) > 0;
      const round = out ? corners : [...corners].reverse();
      for (let k = 2; k < round.length; k++) points.push(...round[0]!, ...round[k - 1]!, ...round[k]!);
    };
    const signs = [-1, 1];
    for (let k = 0; k < 3; k++) {
      const [i, j] = [(k + 1) % 3, (k + 2) % 3];
      const corner = (sk: number, si: number, sj: number) => { const s = [0, 0, 0]; s[k] = sk; s[i] = si; s[j] = sj; return s; };
      for (const s of signs) face([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => at(corner(s, a!, b!), k)));
      // The four edges that run along this way.
      for (const a of signs) for (const b of signs) face([at(corner(-1, a, b), i), at(corner(1, a, b), i), at(corner(1, a, b), j), at(corner(-1, a, b), j)]);
    }
    for (const a of signs) for (const b of signs) for (const c of signs) face([0, 1, 2].map((k) => at([a, b, c], k)));
    this.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    this.computeVertexNormals();
  }
}
