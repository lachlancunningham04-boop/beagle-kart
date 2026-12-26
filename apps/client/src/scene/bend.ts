// Chip Van Bend: road from the course file, everything else dressed around it.

import * as THREE from "three";
import type { Road } from "../road";
import { Batch, PAINT, besideRoad, brush, paintedTexture, ribbon, seeded, toWorld } from "./kit";
import * as town from "./town";

const SEA_LEVEL = -0.75;
const PAST = 170; // metres of road drawn beyond each end, out into the haze

export interface Scenery {
  root: THREE.Group;
  update(time: number): void;
}

export function buildBend(road: Road): Scenery {
  const root = new THREE.Group();
  const random = seeded(2026);
  const [startLine, apex, finish] = road.course.gates as [number, number, number];
  const from = -PAST;
  const to = road.length + PAST;
  const half = (s: number) => road.at(s).width / 2;

  root.add(sky(), ground(road), ...tarmac(road, from, to, half));
  const sea = buildSea(road);
  root.add(sea.mesh);

  // Road paint sits just above the tarmac.
  const paint = (geo: THREE.BufferGeometry, map: THREE.Texture | null = null) => {
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshLambertMaterial({
        color: map ? "#ffffff" : PAINT.line,
        map,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    mesh.receiveShadow = true;
    root.add(mesh);
  };
  const across = (s: number, length: number) =>
    ribbon(road, s, s + length, (q) => ({ lateral: half(q) - 0.5, up: 0.03 }), (q) => ({ lateral: 0.5 - half(q), up: 0.03 }), 1, 1);
  paint(across(startLine, 0.5));
  const checks = paintedTexture(256, 64, (g) => {
    for (let i = 0; i < 12; i++) {
      for (let j = 0; j < 3; j++) {
        g.fillStyle = (i + j) % 2 ? "#4a4441" : PAINT.line;
        g.fillRect((i * 256) / 12, (j * 64) / 3, 22, 22);
      }
    }
  });
  const flag = across(finish, 2.4);
  const uv = flag.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) - finish) / 2.4);
  paint(flag, checks);
  for (const [x, y] of road.course.grid) {
    const spot = road.locate(x, y);
    const line = (s0: number, s1: number, a: number, b: number) =>
      paint(ribbon(road, s0, s1, () => ({ lateral: spot.lateral + a, up: 0.03 }), () => ({ lateral: spot.lateral + b, up: 0.03 })));
    line(spot.s + 1.55, spot.s + 1.75, 1.2, -1.2);
    line(spot.s + 0.5, spot.s + 1.6, 1.2, 1.02);
    line(spot.s + 0.5, spot.s + 1.6, -1.02, -1.2);
  }

  const street = new Batch(false, 11);
  fences(street, road, from, to, half);
  buildings(street, road, random);
  planting(street, road, random);
  street.within(besideRoad(road, apex - 4, 13.5), () => {
    street.within({ turn: [0, 0.35, 0] }, () => town.chipVan(street));
    street.within({ at: [-6.5, 0, 0.6], turn: [0, 0.5, 0] }, () => town.picnicTable(street));
    street.within({ at: [7.5, -0.1, -1], turn: [0, -0.4, 0] }, () => town.picnicTable(street));
  });
  gateway(street, road, startLine + 1, half, PAINT.timberDark);
  gateway(street, road, finish + 1, half, PAINT.timberDark);
  root.add(street.mesh());

  const distance = new Batch(false, 5);
  faraway(distance, road);
  root.add(distance.mesh(false));

  root.add(signs(road, apex), wires(road), bunting(road, startLine + 1, half));
  const banner = finishBanner(road, finish + 1, half);
  root.add(banner);

  const dogs = onlookers(road, startLine, apex, finish, half);
  root.add(dogs.mesh);
  const birds = gulls(road, apex);
  root.add(birds.mesh);

  return {
    root,
    update(time) {
      sea.update(time);
      dogs.update(time);
      birds.update(time);
    },
  };
}

function sky(): THREE.Mesh {
  const map = paintedTexture(1024, 512, (g) => {
    const fade = g.createLinearGradient(0, 0, 0, 512);
    fade.addColorStop(0, PAINT.skyTop);
    fade.addColorStop(0.2, PAINT.skyTop);
    fade.addColorStop(0.38, "#e9e4cf");
    fade.addColorStop(0.49, PAINT.haze);
    fade.addColorStop(1, PAINT.haze);
    g.fillStyle = fade;
    g.fillRect(0, 0, 1024, 512);
    const random = seeded(31);
    for (let c = 0; c < 15; c++) {
      const x = random() * 1024;
      const y = 120 + random() * 95;
      const size = 14 + random() * 22;
      for (let i = 0; i < 16; i++) {
        const px = x + (random() - 0.5) * size * 5;
        const py = y - random() * size * 0.7;
        const r = size * (0.35 + random() * 0.5);
        const puff = g.createRadialGradient(px, py - r * 0.2, 0, px, py, r);
        puff.addColorStop(0, "rgba(255,250,238,.62)");
        puff.addColorStop(1, "rgba(250,222,190,0)");
        g.fillStyle = puff;
        for (const wrap of [-1024, 0, 1024]) {
          g.setTransform(1, 0, 0, 1, wrap, 0);
          g.fillRect(px - r, py - r, r * 2, r * 2);
        }
        g.setTransform(1, 0, 0, 1, 0, 0);
      }
    }
  });
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(800, 32, 20),
    new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  mesh.position.set(120, 0, 100);
  mesh.renderOrder = -1;
  return mesh;
}

/** How far a point is outside the road, positive towards the sea. */
const seaward = (road: Road, x: number, y: number) => road.locate(x, y).lateral;

function groundHeight(d: number, x: number, y: number): number {
  if (d > 9) return -0.05 - Math.pow((d - 9) / 17, 1.6) * 1.1;
  if (d < -30) return -0.05 + Math.min(5, (-d - 30) * 0.05) * (0.6 + 0.4 * Math.sin(x * 0.05) * Math.cos(y * 0.043));
  return -0.05;
}

function ground(road: Road): THREE.Mesh {
  const west = -PAST - 60;
  const south = -PAST - 260;
  const east = 200;
  const north = 60;
  const cell = 5;
  const nx = Math.ceil((east - west) / cell);
  const ny = Math.ceil((north - south) / cell);
  const positions: number[] = [];
  const colours: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const random = seeded(4);
  const sand = new THREE.Color(PAINT.sand);
  const wet = new THREE.Color(PAINT.wetSand);
  const grass = new THREE.Color(PAINT.grass);
  const dark = new THREE.Color(PAINT.grassDark);
  const mix = new THREE.Color();
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = west + i * cell;
      const y = south + j * cell;
      const d = seaward(road, x, y);
      positions.push(x, groundHeight(d, x, y), -y);
      uvs.push(x / 14, y / 14);
      if (d > 5) mix.copy(sand).lerp(wet, THREE.MathUtils.smoothstep(d, 17, 24));
      else mix.copy(sand).lerp(grass, THREE.MathUtils.smoothstep(-d, 6, 13)).lerp(dark, random() * 0.3 * THREE.MathUtils.smoothstep(-d, 9, 20));
      colours.push(mix.r, mix.g, mix.b);
      if (i < nx && j < ny) {
        const a = j * (nx + 1) + i;
        const b = a + nx + 1;
        index.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const map = paintedTexture(512, 512, (g) => {
    g.fillStyle = "#f4f1ea";
    g.fillRect(0, 0, 512, 512);
    brush(g, 512, 512, 260, ["#ffffff", "#d9d2c2", "#e9e2d2", "#cfc9b4"], 0.22, 8);
  });
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, map }));
  mesh.receiveShadow = true;
  return mesh;
}

function tarmac(road: Road, from: number, to: number, half: (s: number) => number): THREE.Mesh[] {
  // One tile is 12 m of road: a 3 m dash and a 9 m gap.
  const map = paintedTexture(512, 1024, (g) => {
    g.fillStyle = PAINT.asphalt;
    g.fillRect(0, 0, 512, 1024);
    brush(g, 512, 1024, 420, ["#9b938b", "#847c77", "#a39a90", "#7d7672"], 0.16, 3);
    g.globalAlpha = 0.1;
    g.fillStyle = "#5e5854";
    for (const x of [118, 196, 300, 378]) g.fillRect(x, 0, 22, 1024); // tyre wear
    g.globalAlpha = 0.92;
    g.fillStyle = PAINT.line;
    g.fillRect(250, 0, 12, 256);
    g.fillRect(17, 0, 8, 1024);
    g.fillRect(487, 0, 8, 1024);
    g.globalAlpha = 1;
    brush(g, 512, 1024, 120, [PAINT.asphalt], 0.13, 12); // worn paint
  });
  const receive = (geo: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = new THREE.Mesh(geo, material);
    mesh.receiveShadow = true;
    return mesh;
  };
  const out: THREE.Mesh[] = [
    receive(
      ribbon(road, from, to, (s) => ({ lateral: half(s), up: 0 }), (s) => ({ lateral: -half(s), up: 0 }), 12),
      new THREE.MeshLambertMaterial({ map }),
    ),
  ];
  // Verge between kerb and barrier, then kerbs: plain concrete, painted at the corner.
  const verge = new THREE.MeshLambertMaterial({ color: "#dcc79e" });
  const concrete = new THREE.MeshLambertMaterial({ color: "#cfc5b2" });
  const stripes = new THREE.MeshLambertMaterial({
    map: paintedTexture(8, 64, (g) => {
      g.fillStyle = PAINT.red;
      g.fillRect(0, 0, 8, 32);
      g.fillStyle = PAINT.white;
      g.fillRect(0, 32, 8, 32);
    }),
  });
  const apex = road.course.gates[1]!;
  const kerb = (side: 1 | -1, a: number, b: number, material: THREE.Material) => {
    const inner = (s: number) => ({ lateral: side * half(s), up: 0.01 });
    const outer = (s: number) => ({ lateral: side * (half(s) + 0.55), up: 0.11 });
    out.push(receive(ribbon(road, a, b, side > 0 ? outer : inner, side > 0 ? inner : outer, 2.4, 0.6), material));
  };
  for (const side of [1, -1] as const) {
    const near = (s: number) => ({ lateral: side * (half(s) + 0.5), up: 0.02 });
    const far = (s: number) => ({ lateral: side * (half(s) + 2.6), up: 0.02 });
    out.push(receive(ribbon(road, from, to, side > 0 ? far : near, side > 0 ? near : far), verge));
    const [a, b] = side < 0 ? [apex - 26, apex + 26] : [apex + 20, apex + 52];
    kerb(side, from, a, concrete);
    kerb(side, a, b, stripes);
    kerb(side, b, to, concrete);
  }
  return out;
}

function fences(batch: Batch, road: Road, from: number, to: number, half: (s: number) => number): void {
  const gap = 2.6;
  const count = Math.round((to - from) / gap);
  for (const side of [1, -1] as const) {
    const post = (i: number) => {
      const s = from + i * gap;
      const p = road.beside(s, side * (half(s) + 1.3));
      return toWorld(p.x, p.y);
    };
    for (let i = 0; i < count; i++) {
      const a = post(i);
      const b = post(i + 1);
      const turn = Math.atan2(-(b.z - a.z), b.x - a.x);
      const length = a.distanceTo(b);
      const middle = a.clone().add(b).multiplyScalar(0.5);
      batch.box(0.22, side > 0 ? 0.95 : 1.05, 0.22, PAINT.timberDark, { at: [a.x, 0.45, a.z], turn: [0, turn, 0] });
      const rails: Array<[number, number]> = side > 0 ? [[0.72, 0.36]] : [[0.42, 0.15], [0.82, 0.15]];
      for (const [y, h] of rails) {
        batch.box(length + 0.05, h, 0.1, PAINT.timber, {
          at: [middle.x, y, middle.z],
          turn: [0, turn, 0],
        });
      }
    }
  }
}

function buildings(batch: Batch, road: Road, random: () => number): void {
  const shops: Array<[number, number, number, string, string]> = [
    [8, 8, 3.6, PAINT.cream, PAINT.red],
    [18, 9, 3.9, "#d9b58d", PAINT.teal],
    [28.5, 8, 3.5, "#c9d2c0", PAINT.blue],
    [39, 9, 4, PAINT.cream, PAINT.mustard],
  ];
  for (const [s, w, h, wall, trim] of shops) {
    batch.within(besideRoad(road, s, -12.5), () => town.shop(batch, w, h, wall, trim));
  }
  const walls = [PAINT.cream, "#c8d6cf", "#e6c9a4", "#d7dcd0", "#e9d3b9"];
  const roofs = [PAINT.rust, PAINT.tin, "#8f6f62", "#7f9490"];
  const homes: Array<[number, number]> = [
    [-14, -17], [-32, -16], [-52, -18], [54, -17], [70, -16], [86, -18],
    [184, -17], [201, -16], [219, -18], [262, -17], [280, -16], [300, -18],
    [60, -34], [24, -36], [206, -35], [250, -36],
  ];
  homes.forEach(([s, lateral], i) => {
    batch.within(besideRoad(road, s, lateral, groundHeight(lateral, 0, 0)), () =>
      town.house(batch, 7 + random() * 2.5, walls[i % walls.length]!, roofs[i % roofs.length]!),
    );
  });
}

function planting(batch: Batch, road: Road, random: () => number): void {
  const plant = (s: number, lateral: number, build: () => void) => {
    const p = road.beside(s, lateral);
    // Skip anything that would land on the other leg of the road inside the bend.
    if (Math.abs(road.locate(p.x, p.y).lateral) < Math.min(8, Math.abs(lateral)) - 0.5) return;
    batch.within(besideRoad(road, s, lateral, groundHeight(lateral, p.x, p.y)), () =>
      batch.within({ turn: [0, random() * 6, 0] }, build),
    );
  };
  for (const s of [-70, -44, -22, 47, 78, 96, 176, 192, 230, 246, 270, 291, 320]) {
    plant(s, -10.2, () => town.norfolkPine(batch, 8 + random() * 4));
  }
  for (const s of [-60, 62, 77, 94, 104, 190, 211, 236, 256, 310]) {
    plant(s, -24 - random() * 8, () => town.gumTree(batch, 7 + random() * 4));
  }
  plant(104, -14, () => town.gumTree(batch, 6.5, "#9a83b8")); // jacaranda
  plant(174, -15, () => town.gumTree(batch, 6, "#9a83b8"));
  for (let i = 0; i < 70; i++) {
    const s = -80 + random() * 440;
    const nearShops = s > 0 && s < 46;
    plant(s, nearShops ? -22 - random() * 6 : -8.9 - random() * 26, () => town.bush(batch, 0.5 + random() * 0.8));
  }
  for (let i = 0; i < 90; i++) {
    plant(-80 + random() * 440, 8.8 + random() * 7, () => town.tuft(batch, 0.5 + random() * 0.6));
  }
  for (let i = 0; i < 26; i++) {
    plant(-60 + random() * 400, 9.5 + random() * 3, () => town.bush(batch, 0.35 + random() * 0.4, PAINT.scrub));
  }
}

function gateway(batch: Batch, road: Road, s: number, half: (s: number) => number, paint: string): void {
  for (const side of [1, -1]) {
    const p = road.beside(s, side * (half(s) + 1.8));
    const at = toWorld(p.x, p.y, 3.2);
    batch.add(new THREE.CylinderGeometry(0.16, 0.22, 6.6, 7), paint, { at: [at.x, at.y, at.z] });
  }
}

function faraway(batch: Batch, road: Road): void {
  const bend = road.at(road.length / 2);
  const rock = (x: number, y: number, sx: number, h: number, sy: number, paint: string) =>
    batch.add(new THREE.IcosahedronGeometry(1, 2), paint, {
      at: [bend.x + x, SEA_LEVEL - 1, -(bend.y + y)],
      scale: [sx, h, sy],
    });
  // Headland with the lighthouse, straight ahead on the way into the bend.
  rock(215, 62, 52, 15, 30, "#b98f63");
  rock(218, 64, 46, 17, 25, PAINT.grassDark);
  rock(172, 48, 18, 6, 12, "#b98f63");
  batch.within({ at: [bend.x + 205, 14.4, -(bend.y + 62)] }, () => town.lighthouse(batch));
  // Hills across the bay and behind the town.
  rock(330, -150, 90, 24, 50, PAINT.scrub);
  rock(300, -290, 120, 30, 60, PAINT.scrub);
  rock(20, 330, 150, 26, 50, PAINT.scrub);
  rock(-190, 300, 120, 34, 50, PAINT.grassDark);
  rock(-190, -190, 90, 34, 80, PAINT.grassDark);
  rock(-120, -330, 110, 40, 90, PAINT.scrub);
  rock(-300, -60, 80, 30, 90, PAINT.scrub);
  const boats: Array<[number, number, number, string]> = [
    [52, 40, 0.4, PAINT.white], [70, 24, 1.1, PAINT.navy], [84, 52, -0.3, PAINT.teal],
    [66, -30, 0.8, PAINT.white], [92, -8, 0.2, PAINT.red], [58, -74, 1.4, PAINT.navy],
    [-10, 62, 0.1, PAINT.white], [-48, 70, 0.6, PAINT.teal],
  ];
  for (const [x, y, turn, hull] of boats) {
    batch.within({ at: [bend.x + x, SEA_LEVEL, -(bend.y + y)], turn: [0, turn, 0] }, () => town.sailboat(batch, hull));
  }
  // The jetty runs out from the beach, away from the road.
  const foot = road.beside(road.course.gates[1]! + 46, 20);
  batch.within({ at: [foot.x, SEA_LEVEL, -foot.y], turn: [0, foot.heading + Math.PI, 0] }, () => town.jetty(batch, 46));
}

const SIGNS = [
  { text: "MILK BAR", ink: PAINT.cream, board: PAINT.red },
  { text: "BAIT & TACKLE", ink: PAINT.cream, board: "#2f7f75" },
  { text: "SURF HIRE", ink: PAINT.white, board: "#47789a" },
  { text: "PIES", ink: "#6b3d1f", board: "#e8b750" },
  { text: "HOT CHIPS", ink: PAINT.red, board: PAINT.white },
];

function signs(road: Road, apex: number): THREE.Mesh {
  const map = paintedTexture(512, 512, (g) => {
    SIGNS.forEach((sign, i) => {
      g.fillStyle = sign.board;
      g.fillRect(0, i * 100, 512, 100);
      g.fillStyle = sign.ink;
      g.font = "64px 'Bowlby One', 'Arial Black', sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(sign.text, 256, i * 100 + 54, 470);
    });
  });
  const positions: number[] = [];
  const uvs: number[] = [];
  const normals: number[] = [];
  const hang = (row: number, frame: THREE.Matrix4, w: number, h: number, up: number, z: number) => {
    const normal = new THREE.Vector3(0, 0, 1).transformDirection(frame);
    const corners: Array<[number, number]> = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    for (const [cx, cy] of corners) {
      const p = new THREE.Vector3((cx * w) / 2, up + (cy * h) / 2, z).applyMatrix4(frame);
      positions.push(p.x, p.y, p.z);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push((cx + 1) / 2, 1 - ((row + (1 - cy) / 2) * 100) / 512);
    }
  };
  hang(0, besideRoad(road, 8, -12.5), 6.4, 0.95, 4.1, 0.2);
  hang(1, besideRoad(road, 18, -12.5), 7, 0.95, 4.4, 0.2);
  hang(2, besideRoad(road, 28.5, -12.5), 6.4, 0.95, 4, 0.2);
  hang(3, besideRoad(road, 39, -12.5), 5, 0.95, 4.5, 0.2);
  const van = besideRoad(road, apex - 4, 13.5).multiply(new THREE.Matrix4().makeRotationY(0.35));
  hang(4, van, 3.6, 0.75, 1.06, 1.23);
  hang(4, van.clone().multiply(new THREE.Matrix4().makeTranslation(1, 0, 0)), 3.4, 0.72, 3.55, 0.75);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }));
}

function wires(road: Road): THREE.Group {
  const group = new THREE.Group();
  const poles = new Batch(false, 21);
  const points: THREE.Vector3[] = [];
  const spots = [-70, -40, -10, 22, 50, 76, 102];
  const later = [182, 210, 238, 266, 296, 326];
  for (const run of [spots, later]) {
    let last: THREE.Vector3[] | null = null;
    for (const s of run) {
      const frame = besideRoad(road, s, -8.7);
      poles.within(frame, () => {
        poles.add(new THREE.CylinderGeometry(0.13, 0.19, 8, 6), PAINT.timberDark, { at: [0, 4, 0] });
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
  }
  const lines = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color: "#7a6a5c" }),
  );
  group.add(poles.mesh(), lines);
  return group;
}

function bunting(road: Road, s: number, half: (s: number) => number): THREE.Mesh {
  const reach = half(s) + 1.8;
  const positions: number[] = [];
  const colours: number[] = [];
  const paints = [PAINT.mustard, PAINT.blue, PAINT.white, PAINT.red, PAINT.teal].map((c) => new THREE.Color(c));
  for (const [row, drop] of [[0, 1.1], [7, 1.5]] as const) {
    for (let i = 0; i < 18; i++) {
      const t = (i + 0.5) / 18;
      const p = road.beside(s + row, reach * (1 - 2 * t));
      const up = 6.2 - 4 * t * (1 - t) * drop;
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

function finishBanner(road: Road, s: number, half: (s: number) => number): THREE.Mesh {
  const reach = half(s) + 1.6;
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
    g.fillRect(352, 0, 320, 128);
    g.fillStyle = PAINT.navy;
    g.font = "72px 'Bowlby One', 'Arial Black', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("FINISH", 512, 68, 290);
  });
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }));
  mesh.position.copy(toWorld(frame.x, frame.y, 5.5));
  mesh.rotation.y = frame.heading - Math.PI / 2; // reads the right way to a driver arriving
  mesh.castShadow = true;
  return mesh;
}

function onlookers(road: Road, start: number, apex: number, finish: number, half: (s: number) => number) {
  const spots: Array<[number, number]> = [];
  for (const s of [12, 14.4, 17, 23, 25.2, 33, 35.5]) spots.push([start - 10 + s - 12, -1]);
  for (const s of [-12, -9.5, 8, 10.5, 13]) spots.push([apex + s, 1]);
  for (const s of [-9, -6.8, -4, 2, 4.5, 7]) spots.push([finish + s, s % 2 ? -1 : 1]);
  const batch = new Batch(true, 17);
  town.onlooker(batch);
  const mesh = new THREE.InstancedMesh(
    batch.geometry(),
    new THREE.MeshLambertMaterial({ vertexColors: true }),
    spots.length,
  );
  const coats = ["#d9a25c", "#f2e6cf", "#8a5b3c", "#c98a4e", "#6d5a50", "#e9c48f"];
  const frames = spots.map(([s, side], i) => {
    mesh.setColorAt(i, new THREE.Color(coats[i % coats.length]!));
    return besideRoad(road, s, side * (half(s) + 2.1)).multiply(new THREE.Matrix4().makeScale(1.15, 1.15, 1.15));
  });
  const hop = new THREE.Matrix4();
  mesh.frustumCulled = false;
  return {
    mesh,
    update(time: number) {
      frames.forEach((frame, i) => {
        const beat = Math.abs(Math.sin(time * (3.2 + (i % 4) * 0.45) + i * 1.9));
        hop.makeRotationZ(Math.sin(time * 2.1 + i) * 0.07).setPosition(0, beat * beat * 0.24, 0);
        mesh.setMatrixAt(i, hop.premultiply(frame));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

function gulls(road: Road, apex: number) {
  const count = 6;
  const batch = new Batch(false, 9);
  batch.add(new THREE.IcosahedronGeometry(0.22, 1), PAINT.white, { scale: [2.1, 0.8, 0.8] });
  batch.add(new THREE.ConeGeometry(0.07, 0.24, 4), PAINT.mustard, { at: [0.52, 0, 0], turn: [0, 0, -Math.PI / 2] });
  for (const side of [-1, 1]) {
    batch.box(0.34, 0.04, 0.8, PAINT.white, { at: [0, 0.05, side * 0.5] });
    batch.box(0.24, 0.04, 0.7, "#8b8a88", { at: [-0.05, 0.05, side * 1.2] });
  }
  const geo = batch.geometry();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const flap = { value: 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.flap = flap;
    shader.vertexShader = `uniform float flap;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
       transformed.y += abs(position.z) * 0.45 * sin(flap * 7.0 + instanceMatrix[3][0] * 0.02);`,
    );
  };
  const mesh = new THREE.InstancedMesh(geo, material, count);
  mesh.frustumCulled = false;
  const centre = road.beside(apex, 17);
  const matrix = new THREE.Matrix4();
  return {
    mesh,
    update(time: number) {
      flap.value = time;
      for (let i = 0; i < count; i++) {
        const a = time * (0.25 + i * 0.03) + i * 1.3;
        const r = 7 + i * 3.5;
        matrix
          .makeRotationFromEuler(new THREE.Euler(0.3, a + Math.PI / 2, 0, "YXZ"))
          .setPosition(centre.x + Math.cos(a) * r, 7 + i * 1.3 + Math.sin(time + i) * 0.5, -centre.y - Math.sin(a) * r);
        mesh.setMatrixAt(i, matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

function buildSea(road: Road) {
  const west = -420;
  const east = 760;
  const south = -720;
  const north = 640;
  const cell = 14;
  const nx = Math.ceil((east - west) / cell);
  const ny = Math.ceil((north - south) / cell);
  const positions: number[] = [];
  const shore: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = west + i * cell;
      const y = south + j * cell;
      positions.push(x, SEA_LEVEL, -y);
      shore.push(seaward(road, x, y));
      if (i < nx && j < ny) {
        const a = j * (nx + 1) + i;
        const b = a + nx + 1;
        index.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("shore", new THREE.Float32BufferAttribute(shore, 1));
  geo.setIndex(index);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      time: { value: 0 },
      shallow: { value: new THREE.Color("#9fd3c6") },
      deep: { value: new THREE.Color("#4f97a8") },
      foam: { value: new THREE.Color("#fdf8ea") },
    },
    fog: true,
    vertexShader: /* glsl */ `
      attribute float shore;
      varying float vShore;
      varying vec2 vAt;
      #include <fog_pars_vertex>
      void main() {
        vShore = shore;
        vAt = position.xz;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform vec3 shallow, deep, foam;
      varying float vShore;
      varying vec2 vAt;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        float wobble = sin(vAt.x * 0.21 + time * 0.5) + sin(vAt.y * 0.17 - time * 0.4) + sin((vAt.x + vAt.y) * 0.09);
        float d = vShore + wobble * 0.8;
        vec3 colour = mix(shallow, deep, smoothstep(24.0, 85.0, d));
        // Swell lines rolling in, breaking near the sand.
        float swell = sin(d * 0.42 + time * 0.9);
        colour = mix(colour, foam, smoothstep(0.86, 0.98, swell) * (1.0 - smoothstep(30.0, 62.0, d)) * 0.85);
        colour = mix(colour, foam, (1.0 - smoothstep(20.5, 25.0, d + sin(time * 0.9) * 1.2)) * 0.9);
        float glint = sin(vAt.x * 0.9 + time * 1.3) * sin(vAt.y * 1.3 - time) * sin((vAt.x - vAt.y) * 0.37);
        colour += smoothstep(0.62, 0.8, glint) * 0.16 * smoothstep(34.0, 60.0, d);
        gl_FragColor = vec4(colour, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  return {
    mesh,
    update(time: number) {
      material.uniforms.time!.value = time;
    },
  };
}
