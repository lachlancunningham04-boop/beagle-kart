// Builds the scenery of any town from its file. Nothing is decided in here: the file says what
// stands where, and this puts the pieces there.

import * as THREE from "three";
import type { Road } from "@beagle/kart";
import { geo, type Paint, type Spot as Put, type TownFile } from "@beagle/town";
import { blimp, crowd, gulls } from "./alive";
import { BOATS, CARS, TOYS, instanced, type Scenery } from "./bay";
import { putUp, type Stall } from "./buildings";
import { bushland } from "./bushland";
import { picture } from "./canvas";
import { apartFrom, garden } from "./garden";
import { BUILDINGS, SMALL_THINGS, TOWERS, inView } from "./distant";
import { arch, colours, occasion } from "./events";
import { ground, gridLines } from "./ground";
import { lamps } from "./lamps";
import { bridges, furniture, power, railways } from "./lines";
import { belongings, fencing } from "./homes";
import { Batch, PAINT, besideRoad, seeded } from "./kit";
import { lookOf, type Look } from "./looks";
import { Drum, Lump } from "./lowpoly";
import type { Models } from "./models";
import { planted, type Spot } from "./planted";
import { ground as height, rise } from "./relief";
import { SEA_LEVEL, buildSea } from "./sea";
import { signs, wires, type Sign } from "./signs";
import { sky } from "./sky";
import { painting } from "./skins";
import { dig, outside, shortcuts } from "./shortcuts";
import { spans, steps } from "./spans";
import { banner, bumpPaint, bunting, fences, gateway, halfWidth, roadPaint, tarmac, type Bay } from "./street";
import { onSand, waves } from "./surf";
import * as town from "./town";
import { bends, missed, props, railOf, surroundings } from "./trackside";
import { wares } from "./wares";
import { LAMP_HIGH } from "./works";

const SKYLINE = 6; // storeys from which a building can be seen over the others
const WATERLINE = 21.5; // the sea shader draws its foam at this distance

/** Lets the page breathe between two long jobs, so its loading screen keeps moving. */
const breathe = () => new Promise((done) => setTimeout(done));

export async function buildTown(road: Road, file: TownFile, kit: Models["kit"]): Promise<Scenery> {
  const root = new THREE.Group();
  const half = halfWidth(road);
  const look = lookOf(file);
  const start = road.course.gates[0]!;
  const things = (kind: string): Put[] => file.things[kind] ?? [];
  const bay = waterside(road, file);

  const above = picture(file, 3);
  const holes = dig(above, road, file.box, 3);
  root.add(sky(look), ground(file, painting(above, file.box, look, holes), file.shore !== null));
  await breathe();
  const sea = file.shore && buildSea(waters(file.shore, file.box));
  if (sea) root.add(sea.root);
  const surf = waves(road, file, bay);
  if (surf) root.add(surf.mesh);
  const beside = surroundings(road, file, bay);
  const corners = bends(road);
  const paint = colours(file);
  const branches = road.forks.map((way) => ({ way, beside: surroundings(way.road, file, waterside(way.road, file)), corners: bends(way.road).map(({ s }) => s) }));
  root.add(roadPaint(road, start), ...tarmac(road, corners.map(({ s }) => s), beside, look, paint, file.surfaces, file.lanes, file.bumps, branches));
  if (file.bumps?.length) root.add(...bumpPaint(road, file.bumps, look, onSand(file)));
  await breathe();

  const big = new Batch(11);
  const high = new Batch(17);
  const small = new Batch(13);
  const names: Sign[] = [];
  const open: Stall[] = [];
  const under = shortcuts(big, road, look);
  root.add(under.root);
  for (const [i, building] of file.buildings.entries()) {
    const { geo: shape, signs: hung, pots, stalls } = putUp(building, height, file.names);
    open.push(...stalls);
    if (shape && under.beneath(building)) lift(shape);
    if (shape) (building.levels > SKYLINE ? high : big).give(shape);
    for (const { row, x, y, up, facing, width } of hung) {
      names.push({ row, frame: new THREE.Matrix4().makeRotationY(facing + Math.PI / 2).setPosition(x, up, -y), size: [width, Math.max(1, width / 6)], up: 0, out: 0.2 });
    }
    for (const { x, y, up, big: r } of pots) {
      small.add(new Drum(r * 0.75, r * 0.55, r * 1.1, 8), PAINT.terracotta, { at: [x, up + r * 0.5, -y] });
      small.add(new Lump(r, 1), look.leaves.at(-2) ?? look.leaves[0]!, { at: [x, up + r * 1.7, -y], skin: "leaf" });
    }
    if (i % 120 === 119) await breathe();
  }
  const lines = file.lines ?? { rails: [], platforms: [], gaps: [], bridges: [], wires: [] };
  const wide = missed(road, corners);
  const rail = (s: number, side: 1 | -1) => (wide(s, side) ? "tyres" : railOf(file.environment ?? "coast", beside(s, side)));
  fences(big, road, rail, paint, (s, side) => road.isSoft(s) || lines.gaps.some(([at, which, reach]) => which === side && Math.abs(road.between(at, road.wrap(s))) < reach));
  for (const { way: { kind, road: other, apart: [a, b] }, beside } of branches) {
    fences(big, other, (s, side) => railOf(file.environment ?? "coast", beside(s, side)), paint, (s) => kind !== "street" && s > a - 1 && s < b + 1, false);
  }
  const [event, glow] = [occasion(file), new Batch(53)];
  for (const [s, bright] of file.gates) event ? arch(big, glow, event, road, s, paint, bright) : gateway(big, road, s, bright);
  for (const [x, y, turn] of things("van")) {
    const frame = new THREE.Matrix4().makeRotationY(turn).setPosition(x, height(x, y), -y);
    big.within(frame, () => {
      town.chipVan(big);
      big.within({ at: [-6.5, 0, -0.6], turn: [0, 0.5, 0] }, () => town.picnicTable(big));
      big.within({ at: [7, 0, -1], turn: [0, -0.4, 0] }, () => town.picnicTable(big));
    });
    names.push({ row: file.names.length, frame, size: [2.7, 0.55], up: 1.3, out: 1.28 });
  }
  await breathe();
  railways(big, small, lines, look, file.region);
  bridges(big, lines, road, look);
  spans(big, small, lines.spans ?? [], road, look, file.region);
  await breathe();
  furniture(big, small, things, file.region);
  fencing(big, small, file.fences ?? []);
  belongings(small, things);
  names.push(...wares(small, open, file.names));
  litter(small, things, look);
  await breathe();
  const blocks = big.blocks(75);
  const clutter = small.blocks(50);
  const skyline = high.blocks(150);
  root.add(blocks, clutter, skyline);
  if (names.length) root.add(signs(names, file.names));
  await breathe();

  kit = new Map([...kit, ...bushland(look, (kind) => things(kind).length > 0)]);
  const stood = [...kit.keys()].flatMap((kind) => things(kind).map((put) => (kind === "car" ? parked(put) : tree(kind, put))));
  const growing = planted({ kit }, stood);
  const clear = roomy(file, stood, road);
  const on = painted(file, look);
  const lawn = look.grassy.filter((p) => p !== "scrub");
  const summer = garden(road, (x, y) => look.mown > 0 && on(x, y, ...lawn), clear); // nobody waters a desert
  root.add(summer.root);
  const splits = (s: number, side: number) => [0.5, 2.5].some((out) => {
    const p = road.edge(s, side as 1 | -1, out);
    return road.opens(p.x, p.y, road.wrap(s));
  });
  const taken = (s: number, side: number) =>
    (side > 0 && file.poles.some((p) => Math.abs(road.between(p, s)) < 2)) ||
    [start, ...file.gates.map(([at]) => at)].some((at) => Math.abs(road.between(at, s)) < 3) ||
    splits(s, side) ||
    lines.gaps.some(([at, which, reach]) => which === side && Math.abs(road.between(at, s)) < reach + 1) ||
    (lines.under ?? []).some(([at, reach]) => Math.abs(road.between(at, s)) < reach + 2);
  const sandy = onSand(file);
  const lit = lamps(road, (x, y, r) => clear(x, y, r) && !on(x, y, "street", "lot", "water"), (s, side) => taken(s, side) || (sandy(s) && bay(s, side > 0 ? 1 : -1)), things("lamp").map(([x, y]) => new THREE.Vector3(x, height(x, y) + LAMP_HIGH, -y)));
  root.add(lit.root);
  const others = road.forks.filter((w) => w.kind === "street").map((way) => lamps(way.road, (x, y, r) => clear(x, y, r) && road.gap(x, y) > 1.5, way.mouth));
  for (const each of others) root.add(each.root);
  const raceday = props(road, file, corners, glow, clear, taken, bay);
  root.add(raceday.stands);
  const shining = glow.blocks(1e6);
  for (const mesh of shining.children as THREE.Mesh[]) Object.assign(mesh, { material: new THREE.MeshBasicMaterial({ vertexColors: true }), castShadow: false, receiveShadow: false });
  root.add(shining);
  if (raceday.lights) root.add(raceday.lights);
  if (raceday.floppy) root.add(raceday.floppy.mesh);
  const harbour = marina(file, things, look);
  root.add(growing.root, harbour, horizon(file, things, look));
  if (file.poles.length) root.add(wires(road, file.poles));
  const cables = power(lines);
  if (cables) root.add(cables);
  for (const s of file.bunting) root.add(bunting(road, s));
  root.add(banner(road, start + 1, file.course.name.toUpperCase(), paint[0]));
  if (!road.course.closed) root.add(banner(road, road.course.gates.at(-1)! + 1, "FINISH", paint[0]));

  const dogs = crowd(
    file.crowds.map(([middle, side, count]) =>
      Array.from({ length: count }, (_, i) => {
        const s = middle + (i - (count - 1) / 2) * (2.1 + (i % 2) * 0.35);
        return besideRoad(road, s, side * (half(s) + 2.1 + (i % 3) * 0.12)).scale(new THREE.Vector3(1.15, 1.15, 1.15));
      }),
    ),
  );
  root.add(dogs.root);
  // Birds and the big bone keep above the hills, whatever height the town is at.
  const flying = [0.08, 0.55].map((part) => {
    const s = start + road.length * part;
    const p = road.beside(s, half(s) + 26);
    const flock = gulls(p.x, p.y);
    flock.mesh.position.y += rise(s);
    return flock;
  });
  const over = road.beside(start + 90, half(start + 90) + 40);
  const bone = blimp(over.x, over.y);
  const lifted = new THREE.Group().add(bone.mesh, ...flying.map((f) => f.mesh));
  lifted.position.y = Math.max(0, rise(start + 90) - 4);
  root.add(lifted);

  const known = file.landmarks?.length ? (await import("./landmarks")).landmarks(road, file) : null;
  if (known) root.add(known.root);

  const boats = [...things("yacht"), ...things("cruiser")];
  const blockwise = inView([
    ...(clutter.children as THREE.Mesh[]).map((mesh) => ({ mesh, far: SMALL_THINGS })),
    ...(raceday.stands.children as THREE.Mesh[]).map((mesh) => ({ mesh, far: BUILDINGS })),
    ...(blocks.children as THREE.Mesh[]).map((mesh) => ({ mesh, far: BUILDINGS })),
    ...(skyline.children as THREE.Mesh[]).map((mesh) => ({ mesh, far: TOWERS })),
  ]);
  const sight = known?.sight;
  return {
    root,
    ...(sight && { sight }),
    ...(surf && { surf }),
    update(time, eye, everything, tick) {
      sea?.update(time);
      surf?.update(time);
      dogs.update(time, eye);
      for (const flock of flying) flock.update(time);
      bone.update(time);
      blockwise(eye, everything);
      known?.update(eye);
      summer.update(time);
      lit.update();
      raceday.floppy?.update(time);
      for (const each of others) each.update();
      under.update(tick, eye);
      growing.update(time, eye, everything);
      harbour.visible = everything || boats.length === 0 || boats.some(([x, y]) => Math.hypot(eye.x - x, eye.z + y) < BOATS * 0.7);
    },
  };
}

/** A building goes down to the lowest bit of ground it's on, which can be right through a tunnel. This one stops just under the grass. */
function lift(shape: THREE.BufferGeometry): void {
  const at = shape.getAttribute("position");
  for (let i = 0; i < at.count; i++) at.setY(i, Math.max(at.getY(i), height(at.getX(i), -at.getZ(i)) - 1));
}

/** Asks the picture of the ground what is painted at a spot. */
function painted(file: TownFile, look: Look): (x: number, y: number, ...these: Paint[]) => boolean {
  const { width, height: high, data } = shrunk(file);
  const [west, , , north] = file.box;
  return (x, y, ...these) => {
    const [i, j] = [Math.floor(x - west), Math.floor(north - y)];
    if (i < 0 || j < 0 || i >= width || j >= high) return false;
    const [r, g, b] = data.subarray((j * width + i) * 4) as unknown as [number, number, number];
    return these.some((p) => new THREE.Color(look.paints[p]).getHex() === ((r << 16) | (g << 8) | b));
  };
}

/** The ground at a pixel a metre. */
function shrunk(file: TownFile): ImageData {
  const canvas = picture(file, 1);
  return canvas.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, canvas.width, canvas.height);
}

/** Clear of buildings and of everything else that has been put down. */
function roomy(file: TownFile, stood: Spot[], road: Road): (x: number, y: number, r: number) => boolean {
  const apart = apartFrom(stood);
  const things = Object.values(file.things).flat();
  const forks = road.forks.flatMap((way) => outside(way).flatMap(([from, to]) => steps(from, to, 1.5).map((d) => way.road.at(d))));
  return (x, y, r) =>
    apart(x, y, r) &&
    !forks.some((p) => Math.hypot(p.x - x, p.y - y) < p.width / 2 + 1.4 + r) &&
    !things.some(([a, b]) => Math.hypot(a - x, b - y) < r) &&
    !file.buildings.some((b) => b.parts.some(([bx, by, w, d]) => Math.hypot(bx - x, by - y) < Math.hypot(w, d) / 2 + r));
}

/** Where there is water close behind the fence, with short gaps filled in. */
function waterside(road: Road, { shore }: TownFile): Bay {
  if (!shore) return () => false;
  const step = 4;
  const count = Math.ceil(road.length / step);
  const wet = ([1, -1] as const).map((side) => {
    const close = Array.from({ length: count }, (_, i) =>
      [4, 12, 20].some((out) => {
        const p = road.edge(i * step, side, out);
        return (geo.readGrid(shore.near, p.x, p.y) ?? -99) > -1;
      }),
    );
    return close.map((_, i) => {
      let votes = 0;
      for (let d = -5; d <= 5; d++) votes += Number(close[road.course.closed ? (i + d + count) % count : geo.clamp(i + d, 0, count - 1)]);
      return votes > 5;
    });
  });
  return (s, side) => wet[side > 0 ? 0 : 1]![road.among(s, count)[0]]!;
}

function waters({ near, far }: NonNullable<TownFile["shore"]>, [west, south, east, north]: TownFile["box"]) {
  const edge = 1080;
  return {
    seaward: (x: number, y: number) => (geo.readGrid(near, x, y) ?? geo.readGrid(far, x, y) ?? 400) + WATERLINE,
    xs: gridLines(-edge, west, east, edge, 9, 40),
    ys: gridLines(-edge, south, north, edge, 9, 40),
    glints: [west, south, east, north] as const,
  };
}

const standing = ([x, y, turn, scale]: Put, up = height(x, y)) =>
  new THREE.Matrix4().makeRotationY(turn).scale(new THREE.Vector3(scale, scale, scale)).setPosition(x, up, -y);

const tree = (kind: string, put: Put): Spot => ({ kind, frame: standing(put), tint: new THREE.Color(put[4], put[4], put[4] * 0.94) });
const parked = (put: Put): Spot => ({ kind: "car", frame: standing(put), tint: new THREE.Color(CARS[put[4] % CARS.length]!) });

/** Everything small enough to disappear a street away. */
function litter(small: Batch, things: (kind: string) => Put[], { leaves, blades, rock, petals }: Look): void {
  const random = seeded(2026);
  const toy = (tint: number) => TOYS[tint % TOYS.length]!;
  const put = (kind: string, build: (put: Put, i: number) => void) => things(kind).forEach((each, i) => small.within(standing(each), () => build(each, i)));
  put("umbrella", ([, , , , tint], i) => town.umbrella(small, toy(tint), i % 3 === 1 ? PAINT.lemon : PAINT.white));
  put("chair", ([, , , , tint]) => town.deckChair(small, toy(tint)));
  put("towel", ([, , , , tint]) => town.towel(small, toy(tint)));
  put("ball", () => town.beachBall(small));
  put("board", ([, , , , tint]) => town.surfboard(small, toy(tint), toy(tint + 3)));
  put("table", () => town.picnicTable(small));
  const leaf = (i: number) => leaves[i % leaves.length]!;
  put("bush", (_, i) => town.bush(small, 1, leaf(i)));
  put("fern", (_, i) => town.fern(small, 1, leaf(i)));
  put("stone", () => town.stone(small, 1, rock));
  put("drift", () => town.drift(small, 1));
  put("tuft", () => town.tuft(small, 1, blades));
  put("flowers", ([, , , , tint]) => town.flowers(small, petals[tint % petals.length]!, random));
}

/** Boats at their moorings, the piers they are tied to and the rocks along the water. */
function marina({ piers, rocks }: TownFile, things: (kind: string) => Put[], { rock }: Look): THREE.Group {
  const group = new THREE.Group();
  const random = seeded(77);
  for (const [kind, boat] of [["yacht", town.mooredYacht], ["cruiser", town.cruiser]] as const) {
    if (!things(kind).length) continue;
    const batch = new Batch(23);
    boat(batch);
    group.add(
      instanced(
        batch.geometry(),
        things(kind).map(([x, y, turn, scale]) =>
          new THREE.Matrix4()
            .makeRotationY(turn)
            .scale(new THREE.Vector3(scale, Math.min(scale, 1.5), Math.min(scale, 1.4)))
            .setPosition(x, SEA_LEVEL, -y),
        ),
      ),
    );
  }
  if (piers.length) {
    const decks = new Batch(19);
    for (const line of piers) {
      for (let k = 1; k < line.length; k++) {
        const [[ax, ay], [bx, by]] = [line[k - 1]!, line[k]!];
        const length = Math.hypot(bx - ax, by - ay);
        const walkway = length > 20;
        decks.box(length, 0.35, walkway ? 2.4 : 1.1, walkway ? PAINT.timber : PAINT.cream, {
          at: [(ax + bx) / 2, SEA_LEVEL + 0.45, -(ay + by) / 2],
          turn: [0, Math.atan2(by - ay, bx - ax), 0],
          skin: "plank",
        });
      }
    }
    group.add(decks.mesh(false));
  }
  const stones = rocks.flatMap((line) =>
    [...geo.walk(line, 1.9)].map(([x, y]) => {
      const size = 0.8 + random() * 1.1;
      return new THREE.Matrix4()
        .makeRotationFromEuler(new THREE.Euler(random() * 6, random() * 6, 0))
        .scale(new THREE.Vector3(size, size * 0.8, size * 1.2))
        .setPosition(x + random() - 0.5, -0.25 - random() * 0.5, -y + random() - 0.5);
    }),
  );
  if (stones.length) {
    const stone = new Batch(29);
    stone.add(new Lump(1, 0), rock, { skin: "rock" });
    group.add(instanced(stone.geometry(), stones));
  }
  return group;
}

/** Hills in the haze and boats out sailing. */
function horizon({ hills }: TownFile, things: (kind: string) => Put[], { hills: paint, wilds }: Look): THREE.Group {
  const group = new THREE.Group();
  const batch = new Batch(5);
  for (const [x, y, size, high] of hills) {
    const mound = (across: number, up: number, colour: string, skin: "rock" | Look["wilds"]) =>
      batch.add(new Lump(1, 3), colour, { at: [x, SEA_LEVEL - 1, -y], scale: [size * across, up, size * across * 0.7], skin });
    mound(1, high * 0.72, paint.foot, "rock");
    mound(0.94, high, high > 50 ? paint.high : paint.low, wilds);
  }
  for (const [x, y, turn, scale, tint] of things("sailboat")) {
    const hull = TOYS[tint % TOYS.length]!;
    batch.within({ at: [x, SEA_LEVEL, -y], turn: [0, turn, 0], scale }, () => town.sailboat(batch, hull, hull));
  }
  if (hills.length || things("sailboat").length) group.add(batch.mesh(false));
  return group;
}
