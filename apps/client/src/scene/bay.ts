// Nelson Bay: what stands where around the lap. The road, the coast, the marina and the big
// buildings are the real ones; the shops, houses and gardens are made up to fill the gaps.

import * as THREE from "three";
import type { Road } from "@beagle/kart";
import type { Point, Surroundings } from "../courses";
import { blimp, crowd, gulls } from "./alive";
import { ground, streets } from "./ground";
import { Batch, PAINT, besideRoad, seeded, toWorld } from "./kit";
import { Land, away } from "./land";
import { SEA_LEVEL, buildSea } from "./sea";
import { CHIPS, SHOPS, signs, wires, type Sign } from "./signs";
import { sky } from "./sky";
import { painted, type Skin } from "./skins";
import { banner, bunting, fences, gateway, halfWidth, roadPaint, tarmac } from "./street";
import * as town from "./town";

export interface Scenery {
  root: THREE.Group;
  update(time: number, eye: THREE.Vector3): void;
}

const SMALL_THINGS = 150; // metres away that chairs, flowers and bushes stop being drawn
const BUILDINGS = 320; // the same for a block of town, which has other blocks in front of it by then
const BOATS = 290; // and for the marina, seen from its middle
const NEAR = 260; // metres from the road that buildings are worth standing up

const PASTELS = [PAINT.cream, PAINT.mint, PAINT.pink, "#b9dcff", PAINT.lemon];
const ROOFS = [PAINT.terracotta, "#4f8df0", "#25b7a6", PAINT.terracotta, "#f2606a"];
const TRIMS = [PAINT.blue, PAINT.teal, PAINT.orange, PAINT.red];
const CAPS = [PAINT.white, PAINT.terracotta, "#d5dcec"]; // flat roofs, seen from up the hill
const TOYS = [PAINT.red, PAINT.blue, PAINT.mustard, PAINT.pink, PAINT.teal, PAINT.orange];
const CARS = [PAINT.red, "#6fc3ff", PAINT.mustard, PAINT.white, PAINT.teal, "#ff9cb0"];

type Side = 1 | -1; // 1 is the driver's left, the bay side; -1 is inside the lap

export function buildBay(road: Road, around: Surroundings): Scenery {
  const root = new THREE.Group();
  const land = new Land(road, around);
  const startLine = road.course.gates[0]!;
  const corner = around.corners;
  /** Where the left hand fence has the water behind it. */
  const bay = (s: number) => road.wrap(s - 1196) < road.wrap(232 - 1196);

  const sea = buildSea(land);
  root.add(sky(), ground(land), streets(land), sea.root, roadPaint(road, startLine));
  root.add(...tarmac(road, Object.values(corner), bay));

  const big = new Batch(11);
  const small = new Batch(13);
  fences(big, road, bay);
  gateway(big, road, startLine + 1, PAINT.blue);
  gateway(big, road, corner.park! + 26, PAINT.mustard);
  gateway(big, road, corner.bakery! - 26, PAINT.red);

  const layout = new Layout(land, big, small);
  layout.landmarks();
  const names = layout.shops();
  layout.homes();
  layout.beach();
  layout.gardens();
  const blocks = big.blocks(75);
  const harbour = marina(land);
  root.add(blocks);
  const clutter = small.blocks(50);
  root.add(clutter, signs(names), harbour);

  const distance = new Batch(5);
  faraway(distance, land);
  root.add(distance.mesh(false));

  const poles: number[] = [];
  for (let s = 372; s < 690; s += 29) poles.push(s);
  root.add(wires(road, poles));
  root.add(bunting(road, corner.bakery! - 26), bunting(road, 860), bunting(road, 910));
  root.add(banner(road, startLine + 1, "NELSON BAY"));

  const dogs = crowd(onlookers(road, startLine, corner));
  const birds = [gulls(120, 62), gulls(236, 128)];
  const bone = blimp(60, 55);
  root.add(dogs.root, bone.mesh, ...birds.map((b) => b.mesh));

  const pieces = [
    ...clutter.children.map((mesh) => ({ mesh: mesh as THREE.Mesh, far: SMALL_THINGS })),
    ...blocks.children.map((mesh) => ({ mesh: mesh as THREE.Mesh, far: BUILDINGS })),
  ];
  for (const { mesh } of pieces) mesh.geometry.computeBoundingSphere();
  let drawn = false; // everything shows in the first frame, which is when shadows are drawn
  return {
    root,
    update(time, eye) {
      sea.update(time);
      dogs.update(time, eye);
      for (const flock of birds) flock.update(time);
      bone.update(time);
      for (const { mesh, far } of pieces) {
        const { center, radius } = mesh.geometry.boundingSphere!;
        mesh.visible = !drawn || center.distanceTo(eye) < far + radius / 2;
      }
      harbour.visible = !drawn || Math.hypot(eye.x - 20, eye.z + 120) < BOATS;
      drawn = true;
    },
  };
}

/**
 * One shadow map for the whole lap. It is long and thin like the course, and lined up with
 * it, so every texel lands on something worth shading.
 */
export function sunlight(road: Road, sun: THREE.DirectionalLight): void {
  const points = Array.from({ length: 80 }, (_, i) => {
    const p = road.at((road.length * i) / 80);
    return toWorld(p.x, p.y);
  });
  const middle = new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3());
  const long = points.reduce((far, p) => (p.distanceTo(middle) > far.distanceTo(middle) ? p : far)).clone().sub(middle).normalize();
  sun.target.position.copy(middle);
  sun.position.set(-120, 230, -190).add(middle); // over the bay, north-west, mid afternoon
  const { camera, mapSize } = sun.shadow;
  camera.up.crossVectors(sun.position.clone().sub(middle), long).normalize();
  camera.position.copy(sun.position);
  camera.lookAt(middle);
  camera.updateMatrixWorld();
  const seen = new THREE.Box3().setFromPoints(points.map((p) => p.applyMatrix4(camera.matrixWorldInverse)));
  const room = 22; // metres either side of the road
  Object.assign(camera, {
    left: seen.min.x - room,
    right: seen.max.x + room,
    bottom: seen.min.y - room,
    top: seen.max.y + room,
    near: Math.max(1, -seen.max.z - 60),
    far: -seen.min.z + 40,
  });
  mapSize.set(4096, 2048);
}

/** Knots of dogs where there is something to see. */
function onlookers(road: Road, start: number, corner: Record<string, number>): THREE.Matrix4[][] {
  const half = halfWidth(road);
  const knots: Array<[number, Side, number]> = [
    [start - 12, 1, 5], [start + 8, 1, 6], [start + 6, -1, 5], [corner.ferry!, 1, 4], [corner.park! + 10, 1, 6],
    [corner["Magnus Street"]! - 6, 1, 6], [corner.hill!, 1, 4], [corner.shops! + 4, 1, 6], [872, -1, 5],
    [corner["Stockton Street"]!, 1, 6], [corner.bakery!, 1, 5], [corner.roundabout! + 6, -1, 5],
  ];
  return knots.map(([middle, side, count]) =>
    Array.from({ length: count }, (_, i) => {
      const s = middle + (i - (count - 1) / 2) * (2.1 + (i % 2) * 0.35);
      return besideRoad(road, s, side * (half(s) + 2.1 + (i % 3) * 0.12)).scale(new THREE.Vector3(1.15, 1.15, 1.15));
    }),
  );
}

/** Puts things down where there is room for them. */
class Layout {
  private readonly random = seeded(2026);
  private readonly road: Road;
  private readonly half: (s: number) => number;

  constructor(
    private readonly land: Land,
    private readonly big: Batch,
    private readonly small: Batch,
  ) {
    this.road = land.road;
    this.half = halfWidth(land.road);
  }

  landmarks(): void {
    const { big, land } = this;
    const [ix, iy, ir] = land.around.island;
    big.within({ at: [ix, 0, -iy] }, () => {
      town.goldenBone(big, ir);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        big.within({ at: [Math.cos(a) * ir * 0.62, 0.3, Math.sin(a) * ir * 0.62] }, () => town.palm(big, 4.6, 0.6));
      }
    });
    land.around.buildings.forEach((outline, i) => {
      const [x, y] = outline[0]!;
      const far = land.fromRoad(x, y);
      if (far > NEAR) return;
      let area = 0;
      outline.forEach(([ax, ay], k) => {
        const [bx, by] = outline[(k + 1) % outline.length]!;
        area += (ax * by - bx * ay) / 2;
      });
      const shape = area > 0 ? outline : [...outline].reverse();
      const floors = Math.abs(area) > 900 ? 3 : Math.abs(area) > 250 ? 2 : 1;
      big.within({ at: [0, land.height(x, y), 0] }, () =>
        town.footprint(big, shape, floors, PASTELS[i % PASTELS.length]!, CAPS[i % CAPS.length]!, far < 120),
      );
    });
    // The van has the best spot on the beach, with its tables beside it.
    const s = 118;
    const p = this.road.beside(s, this.half(s) + 7);
    this.stand(p.x, p.y, p.heading, 6, 4, () => {
      town.chipVan(big);
      big.within({ at: [-6.5, 0, -0.6], turn: [0, 0.5, 0] }, () => town.picnicTable(big));
      big.within({ at: [7, 0, -1], turn: [0, -0.4, 0] }, () => town.picnicTable(big));
    });
  }

  /** Both sides of the main street, wherever the real buildings and side streets leave a gap. */
  shops(): Sign[] {
    const { big } = this;
    const names: Sign[] = [];
    let count = 0;
    const row = (from: number, to: number, side: Side) =>
      this.row(from, to, side, () => 7.5 + this.random() * 2, 6.5, 4.6, (w, frame) => {
        const h = 3.5 + this.random() * 0.6;
        const row = (count * 4 + (side > 0 ? 0 : 6)) % SHOPS.length;
        const wall = PASTELS[(count * 2 + 1) % PASTELS.length]!;
        town.shop(big, w, h, wall, SHOPS[row]!.board);
        this.small.within(frame, () => town.pots(this.small, w));
        if (count % 3 !== 1) town.upstairs(big, w, h, wall, ROOFS[count % ROOFS.length]!);
        names.push({ row, frame, size: [w - 0.3, 1.2], up: h + 0.5, out: 0.27 });
        count++;
      });
    row(706, 1000, -1);
    row(712, 1016, 1);
    row(1030, 1118, -1);
    row(1034, 1100, 1);
    const s = 118;
    names.push({
      row: CHIPS,
      frame: besideRoad(this.road, s, this.half(s) + 7),
      size: [2.7, 0.55],
      up: 1.3,
      out: 1.28,
    });
    return names;
  }

  homes(): void {
    const { big, random, road } = this;
    let n = 0;
    // Holiday flats looking over the parade at the water.
    for (const [from, to] of [[1142, 1265], [0, 226]] as const) {
      this.row(from, to, -1, () => 13 + random() * 6, 10, 6.5, (w) =>
        town.flats(big, w, 3 + (n++ % 2), PASTELS[n % PASTELS.length]!, TRIMS[n % TRIMS.length]!),
      );
    }
    // Weatherboards up Magnus Street, front gardens and all.
    for (const side of [1, -1] as const) {
      this.row(368, 700, side, () => 8 + random() * 2.5, 9, 7.5, (w) =>
        town.house(big, w, PASTELS[n % PASTELS.length]!, ROOFS[n++ % ROOFS.length]!), 4,
      );
    }
    // The back streets, which you only see over the fence.
    for (const { name, line, width } of this.land.around.streets) {
      if (!name) continue;
      for (let i = 1; i < line.length; i++) {
        const [ax, ay] = line[i - 1]!;
        const [bx, by] = line[i]!;
        const length = Math.hypot(bx - ax, by - ay);
        const along = Math.atan2(by - ay, bx - ax);
        for (let d = 7; d < length - 5; d += 15) {
          for (const side of [1, -1]) {
            const out = width / 2 + 5;
            const x = ax + Math.cos(along) * d - Math.sin(along) * out * side;
            const y = ay + Math.sin(along) * d + Math.cos(along) * out * side;
            const near = road.locate(x, y);
            // Nothing between the parade and the water, or in the park.
            if (Math.abs(near.lateral) > 170 || (near.lateral > 0 && (near.s < 350 || near.s > 1140) && near.lateral < 75)) continue;
            this.stand(x, y, along + (side < 0 ? Math.PI : 0), 9, 7.5, () =>
              town.cottage(big, 7.5 + random() * 1.5, PASTELS[n % PASTELS.length]!, ROOFS[n++ % ROOFS.length]!),
            );
          }
        }
      }
    }
    for (let s = 20; s < road.length; s += 31 + random() * 30) {
      const side: Side = random() < 0.5 ? 1 : -1;
      const p = road.beside(s, side * (this.half(s) + 4.4));
      this.stand(p.x, p.y, p.heading, 3.8, 1.6, () => town.car(big, CARS[Math.floor(random() * CARS.length)]!));
    }
  }

  /** Umbrellas, chairs, boards and palms down on the sand. */
  beach(): void {
    const { small, big, random } = this;
    const put = (x: number, y: number, turn: number, build: () => void) =>
      small.within({ at: [x, this.land.height(x, y), -y], turn: [0, turn, 0] }, build);
    this.shore(66, 250, 9, (x, y, along, i) => {
      const paint = TOYS[i % TOYS.length]!;
      const spot = (a: number, b: number): Point => [
        x + Math.cos(along) * a - Math.sin(along) * b,
        y + Math.sin(along) * a + Math.cos(along) * b,
      ];
      put(...spot(0, -10), random(), () => town.umbrella(small, paint, i % 3 === 1 ? PAINT.lemon : PAINT.white));
      put(...spot(-1.6, -9), along + Math.PI + 0.3, () => town.deckChair(small, paint));
      if (i % 2) put(...spot(1.7, -9.2), along + Math.PI - 0.2, () => town.deckChair(small, paint));
      else put(...spot(2.2, -9.4), along + 0.2, () => town.towel(small, TOYS[(i + 2) % TOYS.length]!));
      if (i % 3 === 0) put(...spot(4.4, -7), 0, () => town.beachBall(small));
      if (i % 4 === 2) {
        for (let k = 0; k < 4; k++) {
          put(...spot(3.4 + k * 1.1, -12), along + 0.2, () => town.surfboard(small, TOYS[k]!, TOYS[(k + 3) % 6]!));
        }
      }
      const [px, py] = spot(4.5, -16);
      if (i % 2 && this.land.free(px, py, 1)) this.plant(px, py, 1.6, big, () => town.palm(big, 5.4 + random() * 2, 0.7 + random() * 0.8));
    });
  }

  gardens(): void {
    const { big, small, random, road } = this;
    const leaves = [PAINT.scrub, PAINT.grassDark, PAINT.pine, PAINT.scrub];
    const near = (s: number, lateral: number, r: number, batch: Batch, build: () => void) => {
      const p = road.beside(s, lateral);
      this.plant(p.x, p.y, r, batch, build);
    };
    // Norfolk pines and palms down the parade, close enough to flash past.
    for (let s = 1200; s < 1265 + 236; s += 15) {
      near(s, this.half(s) + 4.6, 1.2, big, () =>
        s % 2 ? town.norfolkPine(big, 8 + random() * 4) : town.palm(big, 5.6 + random() * 1.6, 0.5 + random() * 0.8),
      );
    }
    for (let i = 0; i < 70; i++) {
      const s = 232 + random() * 116;
      const side = random() < 0.6 ? 1 : -1;
      near(s, side * (this.half(s) + 5 + random() * 42), 2, big, () =>
        [town.norfolkPine, town.gumTree, town.gumTree][i % 3]!(big, 7 + random() * 4),
      );
    }
    for (const s of [246, 262, 282, 306]) {
      near(s, this.half(s) + 8, 1.6, small, () => town.picnicTable(small));
    }
    for (let i = 0; i < 70; i++) {
      const s = 350 + random() * 860;
      const side = random() < 0.5 ? 1 : -1;
      const r = random();
      near(s, side * (this.half(s) + 4.6 + r * 22), 1.7, big, () =>
        i % 7 === 0 ? town.gumTree(big, 6.5, PAINT.lilac) : i % 3 ? town.gumTree(big, 6 + random() * 4) : town.palm(big, 5.4 + random(), 0.6),
      );
    }
    for (let i = 0; i < 260; i++) {
      const s = random() * road.length;
      const side = random() < 0.5 ? 1 : -1;
      near(s, side * (this.half(s) + 3.4 + random() ** 1.6 * 22), 0.6, small, () =>
        i % 3 ? town.bush(small, 0.5 + random() * 0.7) : town.tuft(small, 0.5 + random() * 0.5),
      );
    }
    const petals = [PAINT.white, PAINT.pink, PAINT.white, PAINT.red, PAINT.lilac];
    for (let i = 0; i < 230; i++) {
      const s = random() * road.length;
      const side = random() < 0.5 ? 1 : -1;
      near(s, side * (this.half(s) + 3.2 + random() ** 2 * 10), 0.4, small, () => town.flowers(small, petals[i % 5]!, random));
    }
    // Trees out to the hills, thicker the further back they are.
    for (let i = 0; i < 1500; i++) {
      const x = -260 + random() * 760;
      const y = -330 + random() * 560;
      const far = this.land.fromRoad(x, y);
      if (far < 18 || random() > 0.2 + far / 260) continue;
      this.plant(x, y, 2.6, big, () => town.tree(big, 6 + random() * 5, leaves[i % leaves.length]!));
    }
  }

  /** Walks the waterline between two points east, `gap` metres at a time. */
  private shore(from: number, to: number, gap: number, visit: (x: number, y: number, along: number, i: number) => void): void {
    const line = this.land.coast.filter(([x, y]) => x > from - 20 && x < to + 20 && y < 131);
    let owed = 0;
    let i = 0;
    for (let k = line.length - 1; k > 0; k--) {
      const [ax, ay] = line[k]!;
      const [bx, by] = line[k - 1]!;
      const length = Math.hypot(bx - ax, by - ay);
      const along = Math.atan2(by - ay, bx - ax);
      for (; owed < length; owed += gap) {
        const x = ax + Math.cos(along) * owed;
        const y = ay + Math.sin(along) * owed;
        if (x > from && x < to) visit(x, y, along, i++);
      }
      owed -= length;
    }
  }

  /** A run of buildings along one side of the road, fronts to the street. */
  private row(
    from: number,
    to: number,
    side: Side,
    width: () => number,
    deep: number,
    setback: number,
    build: (w: number, frame: THREE.Matrix4) => void,
    gap = 0.9,
  ): void {
    let w = width();
    for (let s = from; s + w < to; ) {
      const p = this.road.beside(s + w / 2, side * (this.half(s) + setback));
      if (this.stand(p.x, p.y, p.heading + (side < 0 ? Math.PI : 0), w, deep, (frame) => build(w, frame))) {
        s += w + gap;
        w = width();
      } else s += 1.5;
    }
  }

  /** Builds something facing the street, if its whole block is clear. */
  private stand(x: number, y: number, face: number, w: number, deep: number, build: (frame: THREE.Matrix4) => void): boolean {
    const spots: Point[] = [];
    const across = Math.ceil(w / 3);
    const back = Math.ceil(deep / 3);
    for (let i = 0; i <= across; i++) {
      for (let j = 0; j <= back; j++) {
        const a = (i / across - 0.5) * (w - 0.6);
        const b = 0.3 + (j / back) * (deep - 0.6);
        spots.push([x + a * Math.cos(face) - b * Math.sin(face), y + a * Math.sin(face) + b * Math.cos(face)]);
      }
    }
    if (!spots.every(([px, py]) => this.land.free(px, py, 0.3))) return false;
    for (const [px, py] of spots) this.land.take(px, py, 1.2);
    const up = Math.min(...spots.map(([px, py]) => this.land.height(px, py)));
    const frame = new THREE.Matrix4().makeRotationY(face).setPosition(x, up, -y);
    this.big.within(frame, () => build(frame));
    return true;
  }

  private plant(x: number, y: number, r: number, batch: Batch, build: () => void): void {
    if (!this.land.free(x, y, r)) return;
    this.land.take(x, y, r);
    batch.within({ at: [x, this.land.height(x, y), -y], turn: [0, this.random() * 6, 0] }, build);
  }
}

/** Pontoons, moored boats and the rock walls that keep the swell out. */
function marina(land: Land): THREE.Group {
  const group = new THREE.Group();
  const random = seeded(77);
  const decks = new Batch(19);
  const berths: THREE.Matrix4[][] = [[], []];
  const { piers, breakwaters } = land.around;
  piers.forEach((line, i) => {
    if (away(60, 60, line) > 330) return;
    for (let k = 1; k < line.length; k++) {
      const [ax, ay] = line[k - 1]!;
      const [bx, by] = line[k]!;
      const length = Math.hypot(bx - ax, by - ay);
      const along = Math.atan2(by - ay, bx - ax);
      const walkway = length > 20;
      decks.box(length, 0.35, walkway ? 2.4 : 1.1, walkway ? PAINT.timber : PAINT.cream, {
        at: [(ax + bx) / 2, SEA_LEVEL + 0.45, -(ay + by) / 2],
        turn: [0, along, 0],
        skin: "plank",
      });
      if (walkway || length < 6) continue;
      for (const side of [1, -1]) {
        if (random() < 0.3) continue;
        const [x, y] = [(ax + bx) / 2 - Math.sin(along) * side * 2.3, (ay + by) / 2 + Math.cos(along) * side * 2.3];
        const scale = Math.min(1.5, length / 6.5) * (0.85 + random() * 0.2);
        berths[(i + (side > 0 ? 1 : 0)) % 2]!.push(
          new THREE.Matrix4()
            .makeRotationY(along + (random() < 0.5 ? Math.PI : 0))
            .scale(new THREE.Vector3(scale, scale, Math.min(scale, 1.25)))
            .setPosition(x, SEA_LEVEL, -y),
        );
      }
    }
  });
  [town.mooredYacht, town.cruiser].forEach((boat, i) => {
    const batch = new Batch(23 + i);
    boat(batch);
    group.add(instanced(batch.geometry(), berths[i]!));
  });
  // The breakwaters and the harbour wall, piled with rocks.
  const rocks: THREE.Matrix4[] = [];
  const pile = (x: number, y: number, up: number) => {
    const size = 0.8 + random() * 1.1;
    rocks.push(
      new THREE.Matrix4()
        .makeRotationFromEuler(new THREE.Euler(random() * 6, random() * 6, 0))
        .scale(new THREE.Vector3(size, size * 0.8, size * 1.2))
        .setPosition(x + random() - 0.5, up, -y + random() - 0.5),
    );
  };
  const edge = (line: Point[], up: number) => {
    for (let k = 1; k < line.length; k++) {
      const [ax, ay] = line[k - 1]!;
      const [bx, by] = line[k]!;
      const count = Math.ceil(Math.hypot(bx - ax, by - ay) / 1.9);
      for (let n = 0; n < count; n++) pile(ax + ((bx - ax) * n) / count, ay + ((by - ay) * n) / count, up - random() * 0.5);
    }
  };
  for (const outline of breakwaters) {
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    decks.add(new THREE.ExtrudeGeometry(shape, { depth: 2, bevelEnabled: false }).rotateX(-Math.PI / 2), "#d9cdb6", {
      at: [0, SEA_LEVEL - 0.7, 0],
      skin: "rock",
    });
    edge([...outline, outline[0]!], 0.1);
  }
  edge(land.coast.filter(([x, y]) => x > -210 && x < 62 && y < 175), -0.3);
  edge(land.coast.filter(([x, y]) => x > 205 && x < 258 && y > 129 && y < 235), -0.2);
  const stone = new Batch(29);
  stone.add(new THREE.IcosahedronGeometry(1, 0), "#cbbfae", { skin: "rock" });
  group.add(instanced(stone.geometry(), rocks), decks.mesh(false));
  return group;
}

function instanced(geo: THREE.BufferGeometry, frames: THREE.Matrix4[]): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, painted(), frames.length);
  frames.forEach((frame, i) => mesh.setMatrixAt(i, frame));
  mesh.computeBoundingSphere();
  return mesh;
}

/** Across the water: the lighthouse, the headland, the islands and the boats out sailing. */
function faraway(batch: Batch, land: Land): void {
  const mound = (x: number, y: number, sx: number, h: number, sy: number, paint: string, skin: Skin) =>
    batch.add(new THREE.IcosahedronGeometry(1, 3), paint, { at: [x, SEA_LEVEL - 1, -y], scale: [sx, h, sy], skin });
  /** A green top on pale cliffs. */
  const island = (x: number, y: number, sx: number, h: number, sy: number, top: string = PAINT.grass) => {
    mound(x, y, sx, h * 0.72, sy, "#f2cfa0", "rock");
    mound(x, y, sx * 0.94, h, sy * 0.92, top, "meadow");
  };
  batch.within({ at: [182, SEA_LEVEL + 1, -316], scale: 0.62 }, () => town.lighthouse(batch));
  // Tomaree and Yacaaba, the two heads that guard the bay, and the far shore between them.
  island(640, 640, 130, 74, 70);
  island(560, 560, 60, 26, 40);
  island(330, 760, 110, 58, 60, "#58c777");
  island(120, 800, 170, 26, 60, "#5abf96");
  island(-140, 780, 190, 40, 70, "#5abf96");
  island(-430, 640, 170, 34, 70, "#58c777");
  // Hills behind the town.
  mound(-420, -160, 150, 40, 130, PAINT.scrub, "meadow");
  mound(-180, -520, 190, 52, 130, "#4fba6d", "meadow");
  mound(170, -560, 210, 60, 140, PAINT.scrub, "meadow");
  mound(540, -330, 170, 50, 170, "#4fba6d", "meadow");
  mound(640, -20, 130, 38, 150, PAINT.scrub, "meadow");
  const boats: Array<[number, number, number, string]> = [
    [150, 168, 0.4, PAINT.red], [116, 128, 1.1, PAINT.blue], [205, 176, -0.3, PAINT.mustard], [232, 330, 0.8, PAINT.teal],
    [320, 268, 0.2, PAINT.red], [380, 350, 1.4, PAINT.blue], [90, 350, 0.1, PAINT.pink], [-60, 370, 0.6, PAINT.teal],
    [290, 420, 2.2, PAINT.mustard], [20, 420, 1.9, PAINT.red],
  ];
  for (const [x, y, turn, hull] of boats) {
    if (land.around.piers.some((line) => away(x, y, line) < 8)) continue;
    batch.within({ at: [x, SEA_LEVEL, -y], turn: [0, turn, 0] }, () => town.sailboat(batch, hull, hull));
  }
}
