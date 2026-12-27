// Chip Van Bend: road from the course file, everything else dressed around it.

import * as THREE from "three";
import type { Road } from "@beagle/kart";
import { Batch, PAINT, besideRoad, brush, paintedTexture, ribbon, seeded, toWorld } from "./kit";
import { SEA_LEVEL, buildSea } from "./sea";
import { glossy, lawnAndSand, type Skin } from "./skins";
import { sky } from "./sky";
import * as town from "./town";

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
  root.add(sea.root);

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
        g.fillStyle = (i + j) % 2 ? "#3b4668" : PAINT.line;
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

  const street = new Batch(11);
  fences(street, road, from, to, half);
  buildings(street, road, random);
  planting(street, road, random);
  street.within(besideRoad(road, apex - 4, 13.5), () => {
    street.within({ turn: [0, 0.35, 0] }, () => town.chipVan(street));
    street.within({ at: [-6.5, 0, 0.6], turn: [0, 0.5, 0] }, () => town.picnicTable(street));
    street.within({ at: [7.5, -0.1, -1], turn: [0, -0.4, 0] }, () => town.picnicTable(street));
  });
  beach(street, road, apex, random);
  gateway(street, road, startLine + 1, half, PAINT.blue);
  gateway(street, road, finish + 1, half, PAINT.red);
  root.add(street.blocks(75));

  const distance = new Batch(5);
  faraway(distance, road);
  root.add(distance.mesh(false));

  root.add(signs(road, apex), wires(road), bunting(road, startLine + 1, half));
  const banner = finishBanner(road, finish + 1, half);
  root.add(banner);

  const dogs = onlookers(road, startLine, apex, finish, half);
  root.add(dogs.mesh);
  const birds = gulls(road, apex);
  root.add(birds.mesh);
  const bone = blimp(road);
  root.add(bone.mesh);

  return {
    root,
    update(time) {
      sea.update(time);
      dogs.update(time);
      birds.update(time);
      bone.update(time);
    },
  };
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
  const grassy: number[] = [];
  const index: number[] = [];
  const sand = new THREE.Color(PAINT.sand);
  const wet = new THREE.Color(PAINT.wetSand);
  const mix = new THREE.Color();
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = west + i * cell;
      const y = south + j * cell;
      const d = seaward(road, x, y);
      positions.push(x, groundHeight(d, x, y), -y);
      mix.copy(sand).lerp(wet, THREE.MathUtils.smoothstep(d, 16, 21));
      grassy.push(THREE.MathUtils.clamp((-d - 3) / 11, 0, 1));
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
  geo.setAttribute("grassy", new THREE.Float32BufferAttribute(grassy, 1));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, lawnAndSand(PAINT.grass));
  mesh.receiveShadow = true;
  return mesh;
}

function tarmac(road: Road, from: number, to: number, half: (s: number) => number): THREE.Mesh[] {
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
      ribbon(road, from, to, (s) => ({ lateral: half(s), up: 0 }), (s) => ({ lateral: -half(s), up: 0 }), 12),
      new THREE.MeshLambertMaterial({ map }),
    ),
  ];
  // Verge between kerb and barrier: pavers on the town side, boardwalk on the beach side.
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
  const apex = road.course.gates[1]!;
  const kerb = (side: 1 | -1, a: number, b: number, material: THREE.Material) => {
    const inner = (s: number) => ({ lateral: side * half(s), up: 0.01 });
    const outer = (s: number) => ({ lateral: side * (half(s) + 0.55), up: 0.16 });
    out.push(receive(ribbon(road, a, b, side > 0 ? outer : inner, side > 0 ? inner : outer, 2.4, 0.6), material));
  };
  for (const side of [1, -1] as const) {
    const near = (s: number) => ({ lateral: side * (half(s) + 0.5), up: 0.02 });
    const far = (s: number) => ({ lateral: side * (half(s) + 2.6), up: 0.02 });
    out.push(receive(ribbon(road, from, to, side > 0 ? far : near, side > 0 ? near : far, 3.2), side > 0 ? boards : pavers));
    const [a, b] = side < 0 ? [apex - 26, apex + 26] : [apex + 20, apex + 52];
    kerb(side, from, a, plain);
    kerb(side, a, b, stripes);
    kerb(side, b, to, plain);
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
      const beachSide = side > 0;
      const along = { turn: [0, turn, 0] as [number, number, number] };
      const paint = beachSide ? PAINT.white : PAINT.timberDark;
      batch.add(new THREE.CylinderGeometry(0.15, 0.17, 1, 7, 1, true), paint, { at: [a.x, 0.45, a.z] });
      batch.add(new THREE.SphereGeometry(0.22, 8, 5), beachSide ? PAINT.blue : PAINT.mustard, { at: [a.x, 1.02, a.z] });
      for (const y of beachSide ? [0.36, 0.76] : [0.4, 0.78]) {
        const log = new THREE.CylinderGeometry(beachSide ? 0.09 : 0.14, beachSide ? 0.09 : 0.14, length + 0.05, 6, 1, true);
        batch.add(log.rotateZ(Math.PI / 2), beachSide ? PAINT.white : PAINT.timber, {
          at: [middle.x, y, middle.z],
          ...along,
          skin: beachSide ? "plain" : "plank",
        });
      }
    }
  }
}

function buildings(batch: Batch, road: Road, random: () => number): void {
  const shops: Array<[number, number, number, string, string]> = [
    [8, 8, 3.6, PAINT.pink, PAINT.red],
    [18, 9, 3.9, PAINT.lemon, PAINT.teal],
    [28.5, 8, 3.5, PAINT.mint, PAINT.blue],
    [39, 9, 4, PAINT.cream, PAINT.orange],
  ];
  for (const [s, w, h, wall, trim] of shops) {
    batch.within(besideRoad(road, s, -12.5), () => town.shop(batch, w, h, wall, trim));
  }
  const walls = [PAINT.cream, PAINT.mint, PAINT.pink, "#b9dcff", PAINT.lemon];
  const roofs = [PAINT.terracotta, "#4f8df0", PAINT.terracotta, "#25b7a6"];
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
  for (const s of [-70, -22, 78, 176, 230, 270, 320]) {
    plant(s, -10.6, () => town.norfolkPine(batch, 8 + random() * 4));
  }
  for (const s of [-58, -44, -33, 2, 13, 23, 34, 47, 60, 96, 192, 212, 246, 258, 291]) {
    plant(s, s > 0 && s < 40 ? -8.4 : -9.6, () => town.palm(batch, 5.4 + random() * 1.6, 0.5 + random() * 0.8));
  }
  for (const s of [-60, 62, 77, 94, 104, 190, 211, 236, 256, 310]) {
    plant(s, -24 - random() * 8, () => town.gumTree(batch, 7 + random() * 4));
  }
  plant(104, -14, () => town.gumTree(batch, 6.5, PAINT.lilac)); // jacaranda
  plant(174, -15, () => town.gumTree(batch, 6, PAINT.lilac));
  for (let i = 0; i < 70; i++) {
    const s = -80 + random() * 440;
    const nearShops = s > 0 && s < 46;
    plant(s, nearShops ? -22 - random() * 6 : -8.9 - random() * 26, () => town.bush(batch, 0.5 + random() * 0.8));
  }
  for (let i = 0; i < 40; i++) {
    plant(-80 + random() * 440, 8.8 + random() * 7, () => town.tuft(batch, 0.5 + random() * 0.6));
  }
  for (let i = 0; i < 26; i++) {
    plant(-60 + random() * 400, 9.5 + random() * 3, () => town.bush(batch, 0.35 + random() * 0.4, PAINT.scrub));
  }
  const petals = [PAINT.white, PAINT.pink, PAINT.white, PAINT.red, PAINT.lilac];
  for (let i = 0; i < 90; i++) {
    const s = -60 + random() * 400;
    if (s > -2 && s < 50) continue; // the shops have pavers
    const spread = random() ** 2 * 14;
    plant(s, -8.6 - spread, () => town.flowers(batch, petals[i % petals.length]!, random));
  }
}

/** Umbrellas, chairs, boards and palms down on the sand. */
function beach(batch: Batch, road: Road, apex: number, random: () => number): void {
  const put = (s: number, lateral: number, turn: number, build: () => void) => {
    const p = road.beside(s, lateral);
    batch.within(besideRoad(road, s, lateral, groundHeight(lateral, p.x, p.y)), () => batch.within({ turn: [0, turn, 0] }, build));
  };
  const paints = [PAINT.red, PAINT.blue, PAINT.mustard, PAINT.pink, PAINT.teal, PAINT.orange];
  const camps = [-34, -14, 6, 24, 42, 60, 78, 96, apex + 22, apex + 38, apex + 60, apex + 78, apex + 98, apex + 120];
  camps.forEach((s, i) => {
    const paint = paints[i % paints.length]!;
    const lateral = 12 + random() * 2.5;
    put(s, lateral, random(), () => town.umbrella(batch, paint, i % 3 === 1 ? PAINT.lemon : PAINT.white));
    put(s - 1.5, lateral + 0.9, Math.PI + 0.3, () => town.deckChair(batch, paint));
    if (i % 2) put(s + 1.7, lateral + 0.7, Math.PI - 0.2, () => town.deckChair(batch, paint));
    else put(s + 2.1, lateral + 0.6, 0.2, () => town.towel(batch, paints[(i + 2) % paints.length]!));
    if (i % 3 === 0) put(s + 4.4, lateral + 2, 0, () => town.beachBall(batch));
  });
  for (const s of [-48, -24, 15, 33, 69, 87, 105, apex + 30, apex + 50, apex + 69, apex + 110]) {
    put(s, 10 + random() * 1.5, random() * 6, () => town.palm(batch, 5 + random() * 2, 0.8 + random() * 0.9));
  }
  // Boards for hire: outside the shop, and stuck in the sand by the van.
  const boards = [[PAINT.mustard, PAINT.red], [PAINT.white, PAINT.blue], [PAINT.pink, PAINT.white], [PAINT.teal, PAINT.lemon]] as const;
  boards.forEach(([paint, stripe], i) => {
    batch.within(besideRoad(road, 28.5, -12.5), () =>
      batch.within({ at: [1.9 + i * 0.75, 0.1, 0.75] }, () => town.surfboard(batch, paint, stripe)),
    );
    put(apex - 15 + i * 1.1, 12.5, 0.2, () => town.surfboard(batch, stripe, paint));
  });
}

function gateway(batch: Batch, road: Road, s: number, half: (s: number) => number, paint: string): void {
  for (const side of [1, -1]) {
    const p = road.beside(s, side * (half(s) + 1.8));
    const at = toWorld(p.x, p.y, 3.2);
    batch.add(new THREE.CylinderGeometry(0.24, 0.3, 6.8, 12), PAINT.white, { at: [at.x, at.y, at.z] });
    batch.add(new THREE.SphereGeometry(0.5, 14, 10), paint, { at: [at.x, 6.8, at.z] });
  }
}

function faraway(batch: Batch, road: Road): void {
  const bend = road.at(road.length / 2);
  const mound = (x: number, y: number, sx: number, h: number, sy: number, paint: string, skin: Skin) =>
    batch.add(new THREE.IcosahedronGeometry(1, 3), paint, {
      at: [bend.x + x, SEA_LEVEL - 1, -(bend.y + y)],
      scale: [sx, h, sy],
      skin,
    });
  /** A green top on pale cliffs. */
  const island = (x: number, y: number, sx: number, h: number, sy: number, top: string = PAINT.grass) => {
    mound(x, y, sx, h * 0.72, sy, "#f2cfa0", "rock");
    mound(x, y, sx * 0.94, h, sy * 0.92, top, "meadow");
  };
  // Headland with the lighthouse, straight ahead on the way into the bend.
  island(215, 62, 52, 16, 30);
  island(168, 46, 15, 6, 11);
  for (const [x, y] of [[190, 50], [197, 74], [226, 48], [236, 60], [181, 60], [214, 78]] as const) {
    batch.within({ at: [bend.x + x, 8, -(bend.y + y)], scale: 1.3 }, () => town.norfolkPine(batch, 8));
  }
  batch.within({ at: [bend.x + 205, 14.4, -(bend.y + 62)] }, () => town.lighthouse(batch));
  // Islands across the bay, blue with distance, and hills behind the town.
  island(330, -150, 80, 30, 50, "#58c777");
  island(300, -290, 120, 44, 60, "#5abf96");
  island(120, 300, 60, 22, 36, "#58c777");
  island(20, 340, 150, 34, 50, "#5abf96");
  island(-190, 300, 120, 40, 50, "#58c777");
  mound(-190, -190, 90, 36, 80, PAINT.scrub, "meadow");
  mound(-120, -330, 110, 44, 90, "#4fba6d", "meadow");
  mound(-300, -60, 80, 34, 90, "#4fba6d", "meadow");
  const boats: Array<[number, number, number, string]> = [
    [52, 40, 0.4, PAINT.red], [70, 24, 1.1, PAINT.blue], [84, 52, -0.3, PAINT.mustard],
    [66, -30, 0.8, PAINT.teal], [92, -8, 0.2, PAINT.red], [58, -74, 1.4, PAINT.blue],
    [-10, 62, 0.1, PAINT.pink], [-48, 70, 0.6, PAINT.teal],
  ];
  for (const [x, y, turn, hull] of boats) {
    batch.within({ at: [bend.x + x, SEA_LEVEL, -(bend.y + y)], turn: [0, turn, 0] }, () => town.sailboat(batch, hull, hull));
  }
  // The jetty runs out from the beach, away from the road.
  const foot = road.beside(road.course.gates[1]! + 46, 20);
  batch.within({ at: [foot.x, SEA_LEVEL, -foot.y], turn: [0, foot.heading + Math.PI, 0] }, () => town.jetty(batch, 46));
}

const SIGNS = [
  { text: "MILK BAR", ink: PAINT.white, board: PAINT.red },
  { text: "BAIT & TACKLE", ink: PAINT.white, board: PAINT.teal },
  { text: "SURF HIRE", ink: PAINT.white, board: PAINT.blue },
  { text: "PIES", ink: PAINT.white, board: PAINT.orange },
  { text: "HOT CHIPS", ink: PAINT.red, board: PAINT.white },
];

function signs(road: Road, apex: number): THREE.Mesh {
  const map = paintedTexture(512, 512, (g) => {
    SIGNS.forEach((sign, i) => {
      g.fillStyle = sign.board;
      g.fillRect(0, i * 100, 512, 100);
      g.fillStyle = "rgba(255,255,255,.28)"; // a shiny top half
      g.fillRect(0, i * 100, 512, 44);
      g.fillStyle = sign.ink;
      g.strokeStyle = sign.ink === PAINT.white ? "rgba(30,40,90,.35)" : "rgba(0,0,0,0)";
      g.lineWidth = 10;
      g.lineJoin = "round";
      g.font = "64px 'Titan One', 'Arial Black', sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.strokeText(sign.text, 256, i * 100 + 54, 460);
      g.fillText(sign.text, 256, i * 100 + 52, 460);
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
  hang(0, besideRoad(road, 8, -12.5), 6.6, 1.05, 4.1, 0.27);
  hang(1, besideRoad(road, 18, -12.5), 7.4, 1.05, 4.4, 0.27);
  hang(2, besideRoad(road, 28.5, -12.5), 6.6, 1.05, 4, 0.27);
  hang(3, besideRoad(road, 39, -12.5), 5.4, 1.05, 4.5, 0.27);
  const van = besideRoad(road, apex - 4, 13.5).multiply(new THREE.Matrix4().makeRotationY(0.35));
  hang(4, van, 3.6, 0.75, 1.06, 1.27);
  hang(4, van.clone().multiply(new THREE.Matrix4().makeTranslation(1.1, 0, 0)), 3.2, 0.72, 3.66, 0.75);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }));
}

function wires(road: Road): THREE.Group {
  const group = new THREE.Group();
  const poles = new Batch(21);
  const points: THREE.Vector3[] = [];
  const spots = [-70, -40, -10, 22, 50, 76, 102];
  const later = [182, 210, 238, 266, 296, 326];
  for (const run of [spots, later]) {
    let last: THREE.Vector3[] | null = null;
    for (const s of run) {
      const frame = besideRoad(road, s, -8.7);
      poles.within(frame, () => {
        poles.add(new THREE.CylinderGeometry(0.15, 0.2, 8, 8), PAINT.timberDark, { at: [0, 4, 0], skin: "bark" });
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
    new THREE.LineBasicMaterial({ color: "#4a5a86" }),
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
    g.font = "72px 'Titan One', 'Arial Black', sans-serif";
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
  const batch = new Batch(17);
  town.onlooker(batch);
  const mesh = new THREE.InstancedMesh(
    batch.geometry(),
    glossy(0.35),
    spots.length,
  );
  const coats = ["#f2ab55", "#fff1d6", "#a5673c", "#e8924a", "#8b7468", "#ffd391"];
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
  const batch = new Batch(9);
  batch.add(new THREE.IcosahedronGeometry(0.22, 1), PAINT.white, { scale: [2.1, 0.8, 0.8] });
  batch.add(new THREE.ConeGeometry(0.07, 0.24, 4), PAINT.mustard, { at: [0.52, 0, 0], turn: [0, 0, -Math.PI / 2] });
  for (const side of [-1, 1]) {
    batch.box(0.34, 0.04, 0.8, PAINT.white, { at: [0, 0.05, side * 0.5] });
    batch.box(0.24, 0.04, 0.7, "#93a2bd", { at: [-0.05, 0.05, side * 1.2] });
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

function blimp(road: Road) {
  const batch = new Batch(33);
  town.boneBlimp(batch);
  const mesh = batch.mesh(false, glossy(0.9));
  const bend = road.at(road.length / 2);
  return {
    mesh,
    update(time: number) {
      mesh.position.set(bend.x + 95 + Math.sin(time * 0.05) * 22, 33 + Math.sin(time * 0.5) * 1.2, -(bend.y + 30));
      mesh.rotation.set(0, 0.9 + Math.sin(time * 0.11) * 0.3, Math.sin(time * 0.6) * 0.04);
    },
  };
}
