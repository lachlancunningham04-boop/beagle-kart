// The road itself and everything bolted to it: paint, kerbs, fences and the start line.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Road } from "@beagle/kart";
import { rise } from "./relief";
import { PAINT, brush, paintedTexture, ribbon, seeded, toWorld, type Batch } from "./kit";

export const halfWidth = (road: Road) => (s: number) => road.at(s).width / 2;

/** Whether there is water just over the fence: 1 is the left hand side and -1 the right. */
export type Bay = (s: number, side: 1 | -1) => boolean;

/** The road, its kerbs and its verges. */
export function tarmac(road: Road, corners: number[], bay: Bay): THREE.Mesh[] {
  const half = halfWidth(road);
  const end = road.length;
  const whole = (metres: number) => end / Math.round(end / metres); // so nothing jumps at the join
  // One tile is 12 m of road: a 3 m dash and a 9 m gap.
  const map = paintedTexture(256, 512, (g) => {
    g.fillStyle = PAINT.asphalt;
    g.fillRect(0, 0, 256, 512);
    brush(g, 256, 512, 240, ["#99a3b8", "#838da4", "#a3acc0", "#7f89a0"], 0.2, 3);
    const random = seeded(19);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = i % 2 ? "rgba(255,255,255,.22)" : "rgba(60,70,100,.2)";
      g.fillRect(random() * 256, random() * 512, 1.6, 1.6);
    }
    g.fillStyle = "rgba(80,90,120,.1)";
    for (const x of [59, 98, 150, 189]) g.fillRect(x, 0, 11, 512); // tyre wear
    g.fillStyle = PAINT.line;
    g.beginPath();
    g.roundRect(124, 2, 8, 124, 4);
    g.fill();
    g.fillRect(8, 0, 5, 512);
    g.fillRect(243, 0, 5, 512);
  });
  const receive = (geo: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = new THREE.Mesh(geo, material);
    mesh.receiveShadow = true;
    return mesh;
  };
  const out: THREE.Mesh[] = [
    receive(
      ribbon(road, 0, end, (s) => ({ lateral: half(s), up: 0 }), (s) => ({ lateral: -half(s), up: 0 }), whole(12)),
      new THREE.MeshLambertMaterial({ map }),
    ),
  ];
  // Verge between kerb and barrier: pavers in town, boardwalk along the bay.
  const pavers = new THREE.MeshLambertMaterial({
    map: paintedTexture(64, 128, (g) => {
      for (let j = 0; j < 4; j++) {
        for (let i = 0; i < 2; i++) {
          g.fillStyle = "#f7e6e4";
          g.fillRect(i * 32, j * 32, 32, 32);
          g.fillStyle = (i + j) % 2 ? "#ffb3b9" : "#b9f0da";
          g.beginPath();
          g.roundRect(i * 32 + 1.5, j * 32 + 1.5, 29, 29, 5);
          g.fill();
          g.fillStyle = "rgba(255,255,255,.4)";
          g.fillRect(i * 32 + 6, j * 32 + 5, 19, 3);
        }
      }
    }),
  });
  const boards = new THREE.MeshLambertMaterial({
    map: paintedTexture(64, 128, (g) => {
      const random = seeded(23);
      for (let j = 0; j < 8; j++) {
        g.fillStyle = ["#f3c48c", "#e8b57b", "#f7cd99", "#e2ac72"][j % 4]!;
        g.fillRect(0, j * 16, 64, 16);
        g.fillStyle = "rgba(150,95,50,.25)";
        for (let i = 0; i < 4; i++) g.fillRect(random() * 40, j * 16 + 3 + random() * 10, 10 + random() * 20, 1);
        g.fillStyle = "#a9754a";
        g.fillRect(0, j * 16, 64, 2);
      }
    }),
  });
  const plain = new THREE.MeshLambertMaterial({ color: "#eef1f8" });
  const stripes = new THREE.MeshLambertMaterial({
    map: paintedTexture(8, 64, (g) => {
      g.fillStyle = PAINT.red;
      g.fillRect(0, 0, 8, 32);
      g.fillStyle = PAINT.white;
      g.fillRect(0, 32, 8, 32);
    }),
  });
  const strips = new Map<THREE.Material, THREE.BufferGeometry[]>([[plain, []], [stripes, []], [pavers, []], [boards, []]]);
  const tight = (s: number) => corners.some((c) => Math.abs(road.between(c, s)) < 26);
  for (const side of [1, -1] as const) {
    /** A strip with its left edge first, whichever side of the road it is on. */
    const strip = (a: number, b: number, from: [number, number], to: [number, number], repeat: number, step: number) => {
      const edge = ([out, up]: [number, number]) => (s: number) => ({ lateral: side * (half(s) + out), up });
      return ribbon(road, a, b, edge(side > 0 ? to : from), edge(side > 0 ? from : to), repeat, step);
    };
    for (const [a, b, striped] of stretches(end, tight)) {
      strips.get(striped ? stripes : plain)!.push(strip(a, b, [0, 0.01], [0.55, 0.16], 2.4, striped ? 0.6 : 1.5));
    }
    for (const [a, b, wet] of stretches(end, (s) => bay(s, side))) {
      strips.get(wet ? boards : pavers)!.push(strip(a, b, [0.5, 0.02], [2.6, 0.02], 3.2, 1.5));
      strips.get(wet ? boards : plain)!.push(strip(a, b, [2.6, 0.02], [2.75, -0.8], 3.2, 1.5)); // down to the ground
    }
  }
  for (const [material, parts] of strips) if (parts.length) out.push(receive(mergeGeometries(parts), material));
  return out;
}

/** Cuts the lap into runs where `test` gives the same answer. */
function stretches(end: number, test: (s: number) => boolean): Array<[number, number, boolean]> {
  const out: Array<[number, number, boolean]> = [];
  let from = 0;
  for (let s = 1; s <= end; s++) {
    const now = test(s - 1);
    if (s + 1 <= end && test(s) === now) continue;
    const to = s + 1 > end ? end : s;
    out.push([from, to, now]);
    from = to;
    if (to === end) break;
  }
  return out;
}

/** The chequered line and the grid boxes, just above the tarmac. */
export function roadPaint(road: Road, startLine: number): THREE.Group {
  const half = halfWidth(road);
  const group = new THREE.Group();
  const paint = (geo: THREE.BufferGeometry, map: THREE.Texture | null = null) => {
    const material = new THREE.MeshLambertMaterial({
      color: map ? "#ffffff" : PAINT.line,
      map,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const mesh = new THREE.Mesh(geo, material);
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  const checks = paintedTexture(256, 64, (g) => {
    for (let i = 0; i < 12; i++) {
      for (let j = 0; j < 3; j++) {
        g.fillStyle = (i + j) % 2 ? "#3b4668" : PAINT.line;
        g.fillRect((i * 256) / 12, (j * 64) / 3, 22, 22);
      }
    }
  });
  const edge = (side: 1 | -1) => (s: number) => ({ lateral: side * (half(s) - 0.5), up: 0.03 });
  const flag = ribbon(road, startLine, startLine + 2.4, edge(1), edge(-1), 1, 1);
  const uv = flag.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) - startLine) / 2.4);
  paint(flag, checks);
  const boxes = road.course.grid.flatMap(([x, y]) => {
    const { s, lateral } = road.locate(x, y);
    const line = (from: number, to: number, a: number, b: number) =>
      ribbon(road, s + from, s + to, () => ({ lateral: lateral + a, up: 0.03 }), () => ({ lateral: lateral + b, up: 0.03 }));
    return [line(1.55, 1.75, 1.2, -1.2), line(0.5, 1.6, 1.2, 1.02), line(0.5, 1.6, -1.02, -1.2)];
  });
  paint(mergeGeometries(boxes));
  return group;
}

/** Post and rail all the way round: white along the bay, timber in town. */
export function fences(batch: Batch, road: Road, bay: Bay): void {
  const half = halfWidth(road);
  const count = Math.round(road.length / 3);
  for (const side of [1, -1] as const) {
    const post = (i: number) => {
      const s = (i / count) * road.length;
      const p = road.beside(s, side * (half(s) + 1.3));
      return toWorld(p.x, p.y, rise(s));
    };
    for (let i = 0; i < count; i++) {
      const a = post(i);
      const b = post(i + 1);
      const middle = a.clone().add(b).multiplyScalar(0.5);
      const turn = Math.atan2(-(b.z - a.z), b.x - a.x);
      const tilt = Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z));
      const white = bay((i / count) * road.length, side);
      batch.add(new THREE.CylinderGeometry(0.15, 0.17, 1, 6, 1, true), white ? PAINT.white : PAINT.timberDark, { at: [a.x, a.y + 0.45, a.z] });
      batch.add(new THREE.SphereGeometry(0.22, 7, 4), white ? PAINT.blue : PAINT.mustard, { at: [a.x, a.y + 1.02, a.z] });
      for (const y of white ? [0.36, 0.76] : [0.4, 0.78]) {
        const r = white ? 0.09 : 0.14;
        const rail = new THREE.CylinderGeometry(r, r, a.distanceTo(b) + 0.05, 4, 1, true).rotateZ(Math.PI / 2);
        batch.add(rail, white ? PAINT.white : PAINT.timber, {
          at: [middle.x, middle.y + y, middle.z],
          turn: [0, turn, tilt],
          skin: white ? "plain" : "plank",
        });
      }
    }
  }
}

export function gateway(batch: Batch, road: Road, s: number, paint: string): void {
  const half = halfWidth(road);
  for (const side of [1, -1]) {
    const p = road.beside(s, side * (half(s) + 1.8));
    const at = toWorld(p.x, p.y, rise(s) + 3.2);
    batch.add(new THREE.CylinderGeometry(0.24, 0.3, 6.8, 12), PAINT.white, { at: [at.x, at.y, at.z] });
    batch.add(new THREE.SphereGeometry(0.5, 14, 10), paint, { at: [at.x, at.y + 3.6, at.z] });
  }
}

export function bunting(road: Road, s: number): THREE.Mesh {
  const reach = halfWidth(road)(s) + 1.8;
  const positions: number[] = [];
  const colours: number[] = [];
  const paints = [PAINT.mustard, PAINT.blue, PAINT.white, PAINT.red, PAINT.teal].map((c) => new THREE.Color(c));
  for (const [row, drop] of [[0, 1.1], [7, 1.5]] as const) {
    for (let i = 0; i < 18; i++) {
      const t = (i + 0.5) / 18;
      const p = road.beside(s + row, reach * (1 - 2 * t));
      const up = rise(s + row) + 6.2 - 4 * t * (1 - t) * drop;
      const along = (reach / 18) * 0.8;
      const a = road.beside(s + row, reach * (1 - 2 * t) + along);
      const b = road.beside(s + row, reach * (1 - 2 * t) - along);
      positions.push(a.x, up, -a.y, b.x, up, -b.y, p.x, up - 0.85, -p.y);
      const c = paints[i % paints.length]!;
      for (let k = 0; k < 3; k++) colours.push(c.r, c.g, c.b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
}

export function banner(road: Road, s: number, text: string): THREE.Mesh {
  const reach = halfWidth(road)(s) + 1.6;
  const frame = road.at(s);
  const geo = new THREE.PlaneGeometry(reach * 2, 1.7, 28, 3);
  const position = geo.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const sag = 0.45 * (1 - (x / reach) ** 2);
    position.setY(i, position.getY(i) - sag);
    position.setZ(i, Math.sin(x * 1.4) * 0.16);
  }
  geo.computeVertexNormals();
  const map = paintedTexture(1024, 128, (g) => {
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 ? PAINT.white : PAINT.red;
      g.fillRect(i * 64, 0, 64, 128);
    }
    g.fillStyle = PAINT.white;
    g.fillRect(256, 0, 512, 128);
    g.fillStyle = PAINT.navy;
    g.font = "72px 'Titan One', 'Arial Black', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, 512, 68, 420);
  });
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }));
  mesh.position.copy(toWorld(frame.x, frame.y, rise(s) + 5.5));
  mesh.rotation.y = frame.heading - Math.PI / 2; // reads the right way to a driver arriving
  mesh.castShadow = true;
  return mesh;
}
