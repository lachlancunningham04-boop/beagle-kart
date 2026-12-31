// Nelson Bay: what stands where around the lap. The land, the buildings, the trees and the
// boats are the real ones, from tools/map-builder; the shop names and beach toys are made up.

import * as THREE from "three";
import type { Road } from "@beagle/kart";
import { place, type Point, type Surroundings } from "../courses";
import { blimp, crowd, gulls } from "./alive";
import { apartFrom, garden } from "./garden";
import { ground } from "./ground";
import { BUILDINGS, SMALL_THINGS, inView } from "./distant";
import { aim } from "./sun";
import { Batch, PAINT, besideRoad, seeded, toWorld } from "./kit";
import { lamps } from "./lamps";
import { Land, TOWN, away } from "./land";
import { Lump } from "./lowpoly";
import type { Models } from "./models";
import { planted, type Spot } from "./planted";
import type { Sight } from "./portrait";
import { rise } from "./relief";
import { SEA_LEVEL, buildSea } from "./sea";
import { CHIPS, signs, wires, type Sign } from "./signs";
import { sky } from "./sky";
import { painted, painting, type Skin } from "./skins";
import { banner, bunting, fences, gateway, halfWidth, roadPaint, tarmac } from "./street";
import type { Surf } from "./surf";
import * as town from "./town";

export interface Scenery {
  root: THREE.Group;
  /** What everybody knows the place by. */
  sight?: Sight;
  /** The waves on the beach, if the race goes along one. */
  surf?: Surf;
  /** `everything` is for a frame when the shadows are drawn: nothing may be left out. `tick` is the race's own. */
  update(time: number, eye: THREE.Vector3, everything: boolean, tick: number): void;
}

export const BOATS = 290; // metres away that the marina stops being drawn, seen from its middle

export const TOYS = [PAINT.red, PAINT.blue, PAINT.mustard, PAINT.pink, PAINT.teal, PAINT.orange];
export const CARS = [PAINT.red, "#6fc3ff", PAINT.mustard, PAINT.white, PAINT.teal, "#ff9cb0"];

const VAN = 118; // where the chip van parks, metres round the lap

type Side = 1 | -1; // 1 is the driver's left, the bay side; -1 is inside the lap

export function buildBay(road: Road, around: Surroundings, models: Models): Scenery {
  const root = new THREE.Group();
  const land = new Land(road, around, models.picture);
  const startLine = road.course.gates[0]!;
  const corner = around.corners;
  /** Where the left hand fence has the water behind it. */
  const bay = (s: number, side: Side) => side > 0 && road.wrap(s - 1196) < road.wrap(232 - 1196);

  const sea = buildSea(land);
  root.add(sky(), ground(place, painting(models.picture, TOWN)), sea.root, roadPaint(road, startLine));
  root.add(...tarmac(road, Object.values(corner), (s, side) => (bay(s, side) ? "water" : "shops")));

  const big = new Batch(11);
  const small = new Batch(13);
  fences(big, road, (s, side) => (bay(s, side) ? "white" : "timber"));
  const gates = [startLine + 1, corner.park! + 26, corner.bakery! - 26];
  gates.forEach((s, i) => gateway(big, road, s, [PAINT.blue, PAINT.mustard, PAINT.red][i]!));

  const layout = new Layout(land, big, small);
  layout.landmarks();
  layout.beach();
  layout.gardens();
  const names: Sign[] = place.signs.map(([x, y, up, facing, width, row]) => ({
    row,
    frame: new THREE.Matrix4().makeRotationY(facing + Math.PI / 2).setPosition(x, up, -y),
    size: [width, 1],
    up: 0,
    out: 0.2,
  }));
  names.push({ row: CHIPS, frame: besideRoad(road, VAN, halfWidth(road)(VAN) + 7, -0.16), size: [2.7, 0.55], up: 1.3, out: 1.28 });
  const blocks = big.blocks(75);
  const harbour = marina(land);
  root.add(blocks);
  const clutter = small.blocks(50);
  const stood = [...layout.trees(), ...layout.cars()];
  const growing = planted(models, stood);
  const apart = apartFrom(stood);
  const summer = garden(road, (x, y) => land.green(x, y), (x, y, r) => land.free(x, y, r) && apart(x, y, r));
  root.add(summer.root);
  root.add(clutter, signs(names), harbour, growing.root, ...models.blocks, ...models.detail);

  const distance = new Batch(5);
  faraway(distance, land);
  root.add(distance.mesh(false));

  const poles: number[] = [];
  for (let s = 372; s < 690; s += 29) {
    const p = road.beside(s, road.at(s).width / 2 + 3.6);
    if (land.free(p.x, p.y, 0.3)) poles.push(s);
  }
  root.add(wires(road, poles));
  const lit = lamps(road, (x, y, r) => land.free(x, y, r) && apart(x, y, r), (s, side) => (side > 0 && poles.some((p) => Math.abs(p - s) < 2)) || gates.some((g) => Math.abs(g - s) < 3));
  root.add(lit.root);
  root.add(bunting(road, corner.bakery! - 26), bunting(road, 860), bunting(road, 910));
  root.add(banner(road, startLine + 1, "NELSON BAY"));

  const dogs = crowd(onlookers(road, startLine, corner));
  const birds = [gulls(120, 62), gulls(236, 128)];
  const bone = blimp(60, 55);
  root.add(dogs.root, bone.mesh, ...birds.map((b) => b.mesh));

  const blockwise = inView([
    ...clutter.children.map((mesh) => ({ mesh: mesh as THREE.Mesh, far: SMALL_THINGS })),
    ...models.detail.map((mesh) => ({ mesh, far: SMALL_THINGS })),
    ...[...models.blocks, ...(blocks.children as THREE.Mesh[])].map((mesh) => ({ mesh, far: BUILDINGS })),
  ]);
  const [ix, iy, ir] = around.island;
  const golden = new THREE.Vector3(ix, land.height(ix, iy) + 4, -iy);
  // The bone's part of the town, so a box nobody can see stands in for it.
  const standIn = new THREE.Mesh(new THREE.BoxGeometry(8, 8, 8), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  standIn.position.copy(golden);
  standIn.updateMatrix();
  standIn.geometry.computeBoundingBox();
  const group = new THREE.Group();
  group.name = "landmarks"; // so nothing thinks it's in the way
  root.add(group.add(standIn));
  return {
    root,
    sight: { id: "goldenbone", name: "The Golden Bone", at: golden, reach: 5, mesh: standIn, box: standIn.geometry.boundingBox!, others: [], draw: (batch) => town.goldenBone(batch, ir) },
    update(time, eye, everything) {
      sea.update(time);
      dogs.update(time, eye);
      for (const flock of birds) flock.update(time);
      bone.update(time);
      blockwise(eye, everything);
      summer.update(time);
      lit.update();
      growing.update(time, eye, everything);
      harbour.visible = everything || Math.hypot(eye.x - 20, eye.z + 120) < BOATS;
    },
  };
}

/** The lap from above with room for the buildings along it, for working out the shade. */
export function lapBox(road: Road): [number, number, number, number] {
  const box = new THREE.Box3();
  for (let s = 0; s < road.length; s += 10) box.expandByPoint(toWorld(road.at(s).x, road.at(s).y, 0));
  const { min, max } = box.expandByScalar(60);
  return [min.x, min.z, max.x - min.x, max.z - min.z];
}

/**
 * One shadow map for the whole lap. It is long and thin like the course, and lined up with
 * it, so every texel lands on something worth shading.
 */
export function sunlight(road: Road, sun: THREE.DirectionalLight): void {
  const points = Array.from({ length: 80 }, (_, i) => {
    const s = (road.length * i) / 80;
    const p = road.at(s);
    return toWorld(p.x, p.y, rise(s));
  });
  const middle = new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3());
  const long = points.reduce((far, p) => (p.distanceTo(middle) > far.distanceTo(middle) ? p : far)).clone().sub(middle).normalize();
  sun.target.position.copy(middle);
  aim(sun);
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
    near: -seen.max.z - 160, // towers a good way off reach the road when the sun is low
    far: -seen.min.z + 40,
  });
  camera.updateProjectionMatrix(); // it only does this for itself the first time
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
    big.within({ at: [ix, land.height(ix, iy), -iy] }, () => {
      town.goldenBone(big, ir);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        big.within({ at: [Math.cos(a) * ir * 0.62, 0.3, Math.sin(a) * ir * 0.62] }, () => town.palm(big, 4.6, 0.6));
      }
    });
    // The van has the best spot on the beach, with its tables beside it.
    const p = this.road.beside(VAN, this.half(VAN) + 7);
    this.stand(p.x, p.y, p.heading, 6, 4, () => {
      town.chipVan(big);
      big.within({ at: [-6.5, 0, -0.6], turn: [0, 0.5, 0] }, () => town.picnicTable(big));
      big.within({ at: [7, 0, -1], turn: [0, -0.4, 0] }, () => town.picnicTable(big));
    });
  }

  /** Every tree in the photo, less the few that would be in the way. */
  trees(): Spot[] {
    const out: Spot[] = [];
    for (const [kind, spots] of Object.entries(place.plants)) {
      for (const [x, y, scale, turn, tint] of spots) {
        const near = this.road.locate(x, y);
        const gap = Math.abs(near.lateral) - this.road.at(near.s).width / 2;
        if (gap < 2.6 + scale * 1.4 || !this.land.free(x, y, 0.5)) continue;
        const frame = new THREE.Matrix4().makeRotationY(turn).scale(new THREE.Vector3(scale, scale, scale));
        out.push({ kind, frame: frame.setPosition(x, this.land.height(x, y), -y), tint: new THREE.Color(tint, tint, tint * 0.94) });
      }
    }
    return out;
  }

  /** Parked in the real bays. */
  cars(): Spot[] {
    return place.cars
      .filter(([x, y]) => {
        const near = this.road.locate(x, y);
        return Math.abs(near.lateral) - this.road.at(near.s).width / 2 > 4.8;
      })
      .map(([x, y, facing], i) => ({
        kind: "car",
        frame: new THREE.Matrix4().makeRotationY(facing).setPosition(x, this.land.height(x, y), -y),
        tint: new THREE.Color(CARS[(i * 7) % CARS.length]!),
      }));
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

  /** What a photo from a plane can't show: flowers, bushes and somewhere to sit. */
  gardens(): void {
    const { small, random, road, land } = this;
    const near = (s: number, lateral: number, r: number, build: () => void) => {
      const p = road.beside(s, lateral);
      if (land.green(p.x, p.y)) this.plant(p.x, p.y, r, small, build);
    };
    for (const s of [246, 262, 282, 306]) near(s, this.half(s) + 8, 1.6, () => town.picnicTable(small));
    for (let i = 0; i < 420; i++) {
      const s = random() * road.length;
      const side: Side = random() < 0.5 ? 1 : -1;
      near(s, side * (this.half(s) + 3.4 + random() ** 1.6 * 22), 0.6, () =>
        i % 3 ? town.bush(small, 0.5 + random() * 0.7) : town.tuft(small, 0.5 + random() * 0.5),
      );
    }
    const petals = [PAINT.white, PAINT.pink, PAINT.white, PAINT.red, PAINT.lilac];
    for (let i = 0; i < 380; i++) {
      const s = random() * road.length;
      const side: Side = random() < 0.5 ? 1 : -1;
      near(s, side * (this.half(s) + 3.2 + random() ** 2 * 10), 0.4, () => town.flowers(small, petals[i % 5]!, random));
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
  for (const [i, [x, y, along, length]] of place.boats.entries()) {
    const scale = THREE.MathUtils.clamp(length / 7.4, 0.7, 2.1);
    berths[random() < 0.62 ? 0 : 1]!.push(
      new THREE.Matrix4()
        .makeRotationY(along + (i % 2 ? Math.PI : 0))
        .scale(new THREE.Vector3(scale, Math.min(scale, 1.5), Math.min(scale, 1.4)))
        .setPosition(x, SEA_LEVEL, -y),
    );
  }
  piers.forEach((line) => {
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
  stone.add(new Lump(1, 0), "#cbbfae", { skin: "rock" });
  group.add(instanced(stone.geometry(), rocks), decks.mesh(false));
  return group;
}

export function instanced(geo: THREE.BufferGeometry, frames: THREE.Matrix4[]): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, painted(), frames.length);
  frames.forEach((frame, i) => mesh.setMatrixAt(i, frame));
  mesh.computeBoundingSphere();
  return mesh;
}

/** Across the water: the lighthouse, the headland, the islands and the boats out sailing. */
function faraway(batch: Batch, land: Land): void {
  const mound = (x: number, y: number, sx: number, h: number, sy: number, paint: string, skin: Skin) =>
    batch.add(new Lump(1, 3), paint, { at: [x, SEA_LEVEL - 1, -y], scale: [sx, h, sy], skin });
  /** A green top on pale cliffs. */
  const island = (x: number, y: number, sx: number, h: number, sy: number, top: string = PAINT.grass) => {
    mound(x, y, sx, h * 0.72, sy, "#f2cfa0", "rock");
    mound(x, y, sx * 0.94, h, sy * 0.92, top, "meadow");
  };
  batch.within({ at: [560, 24, -560], scale: 1.3 }, () => town.lighthouse(batch));
  // Tomaree and Yacaaba, the two heads that guard the bay, and the far shore between them.
  island(640, 640, 130, 74, 70);
  island(560, 560, 60, 26, 40);
  island(330, 760, 110, 58, 60, "#58c777");
  island(120, 800, 170, 26, 60, "#5abf96");
  island(-140, 780, 190, 40, 70, "#5abf96");
  island(-430, 640, 170, 34, 70, "#58c777");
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
