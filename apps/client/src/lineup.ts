// Every regional building side by side, to look at while drawing them. Only there with
// `npm run dev`, at /lineup.html?show=queenslander,fibro,terrace. It isn't in the build.
// Shops take turns at what's in `sells=bakery,butcher,pub`, and `strip` is a row of plain ones, eight metres each.
// So do the things people bring to each sort of race, by the name of it, like `beach`.
// Landmarks work too, and `look=90` turns them round. Big things are named like `mango040012`,
// for the shape, its look, base, hat and height, and `rows=5` stands them in rows, `wide` times their height apart.

import * as THREE from "three";
import { COATS, Names, figure, geo as maths, type Building, type Kind, type Sort, type Style } from "@beagle/town";
import { putUp, type Stall } from "./scene/buildings";
import { occasion } from "./scene/events";
import { Batch } from "./scene/kit";
import { modelOf } from "./scene/landmarks";
import { LITTLE, TALL, pole } from "./scene/works";
import { signs, type Sign } from "./scene/signs";
import { sky } from "./scene/sky";
import { painted } from "./scene/skins";
import { wares } from "./scene/wares";

const query = new URLSearchParams(location.search);
const SIZES: Partial<Record<Style, [kind: Kind, w: number, d: number, levels: number, name: string]>> = {
  queenslander: ["house", 11, 10, 1, "Queenslander"],
  fibro: ["house", 10, 8, 1, "Fibro beach house"],
  cottage: ["house", 10, 8, 1, "Weatherboard cottage"],
  georgian: ["house", 12, 8, 2, "Sandstone Georgian"],
  terrace: ["house", 16, 10, 2, "Terraces"],
  creambrick: ["house", 13, 9, 1, "Cream brick"],
  brick: ["house", 15, 10, 1, "Brick and tile"],
  bungalow: ["house", 11, 12, 1, "California bungalow"],
  walkup: ["flats", 18, 11, 3, "Walk-up flats"],
  balcony: ["flats", 26, 17, 24, "Balcony tower"],
  slab: ["flats", 38, 14, 20, "Commission slab"],
  glass: ["office", 26, 26, 30, "Glass tower"],
  hotel: ["flats", 28, 15, 14, "Hotel"],
  shoptop: ["shop", 24, 14, 4, "Shops with homes over them"],
  cinema: ["shop", 20, 24, 2, "Picture theatre"],
  mall: ["market", 90, 50, 2, "Shopping centre"],
  showroom: ["market", 34, 30, 1, "Big box store"],
  carpark: ["hall", 40, 30, 4, "Car park"],
  exchange: ["hall", 17, 13, 2, "Telephone exchange"],
  substation: ["hall", 7, 6, 1, "Substation"],
  verandah: ["shop", 16, 12, 1, "Country main street"],
  parapet: ["shop", 16, 12, 2, "Suburban strip"],
  deco: ["shop", 16, 12, 2, "Innisfail deco"],
  chapel: ["church", 9, 18, 1, "Brick church"],
  timber: ["church", 7, 12, 1, "Timber church"],
  stone: ["church", 9, 17, 1, "Stone church"],
  mosque: ["church", 15, 15, 1, "Mosque"],
  gurdwara: ["church", 17, 14, 1, "Gurdwara"],
  temple: ["church", 14, 11, 1, "Chinese temple"],
};
const PIECES: Record<string, [w: number, name: string, tint: number]> = {
  bathingbox: [3, "", 0], guardtower: [6, "Lifeguard tower", 0], swimflags: [20, "Swim between the flags", 0], stingernet: [38, "Stinger net", 0], stingersign: [4, "Stinger sign", 0],
  oceanpool: [34, "Ocean pool", 0], caneloco: [7, "Cane train", 0], canebin: [4.1, "", 0.4], tram: [15, "Melbourne tram", 0], engine: [15, "Engine", 0], carriage: [15, "Carriage", 0],
};
const show = (query.get("show")?.split(",") ?? Object.keys(SIZES)) as string[];
const seed = Number(query.get("seed") ?? 4);

const scene = new THREE.Scene();
scene.add(sky(), new THREE.HemisphereLight("#e8f4ff", "#b7b48c", 2.1));
const sun = new THREE.DirectionalLight("#fff1d6", 2.6);
sun.position.set(-90, 120, 130);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 50, bottom: -50, far: 500 });
scene.add(sun);
const slab = (w: number, d: number, y: number, z: number, paint: string) => {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: paint }));
  mesh.position.set(0, y, z);
  mesh.receiveShadow = true;
  scene.add(mesh);
};
slab(900, 900, 0, 0, "#62cf45");
if (!query.has("rows")) {
  slab(900, 3, 0.03, 8, "#e9e2da");
  slab(900, 8, 0.02, 13.5, "#6a738c");
}

const rows = Number(query.get("rows") ?? 1);
let x = 0;
let tall = 0;
const spots: Array<[x: number, name: string]> = [];
const row = new THREE.Group();
const material = painted();
const names = new Names(new maths.Dice(seed), (query.get("in") ?? "australia,new-south-wales").split(","));
const sells = query.get("sells")?.split(",") ?? ["bakery", "seafood", "pub", "cafe"];
let sold = 0;
const hanging: Sign[] = [];
const stalls: Stall[] = [];
for (const [i, piece] of show.entries()) {
  const [what, paint] = piece.split("~");
  if (rows > 1) {
    const batch = new Batch(i + 1);
    modelOf(what!)!(batch, () => true);
    const model = batch.mesh();
    const { high } = figure(what!)!;
    const each = high * Number(query.get("wide") ?? 1.15);
    const line = Math.ceil(show.length / rows);
    model.rotation.y = (Number(query.get("look") ?? 20) * Math.PI) / 180;
    model.position.set((i % line) * each + each / 2, 0, -Math.floor(i / line) * high * 2);
    row.add(model);
    spots.push([i, what!]);
    x = line * each + 6;
    tall = high;
    continue;
  }
  const event = occasion({ sort: what as Sort });
  if (event) {
    const batch = new Batch(i + 1);
    batch.within({ at: [x + 7, 0, 0] }, () => event.arch(batch, 5.5, ["#f4483f", "#ffffff"], "#ffbf2e", batch));
    event.bits.forEach((bit, n) => batch.within({ at: [x + 17 + n * 4.6, 0, 0], turn: [0, 0.25, 0] }, () => bit(batch, n, ["#f4483f", "#ffffff"], batch)));
    row.add(batch.mesh());
    spots.push([x + 7, what!]);
    x += 18 + event.bits.length * 4.6;
    tall = Math.max(tall, 9);
    continue;
  }
  if (modelOf(what!)) {
    const batch = new Batch(i + 1);
    modelOf(what!)!(batch, () => true);
    const model = batch.mesh();
    model.rotation.y = (Number(query.get("look") ?? 0) * Math.PI) / 180;
    const { min, max } = new THREE.Box3().setFromObject(model);
    model.position.x = x - min.x;
    row.add(model);
    x += max.x - min.x + 20;
    tall = Math.max(tall, max.y);
    continue;
  }
  if (what === "flag" || PIECES[what!]) {
    const [w, name, tint] = PIECES[what!] ?? [5, `${paint} flag`, 0];
    const batch = new Batch(i + 1);
    batch.within({ at: [x + w / 2, 0, 0] }, () => (what === "flag" ? pole(batch, paint!) : (TALL[what!] ?? LITTLE[what!])!(batch, paint ? `#${paint}` : "#d9483b", tint || ((i * 37) % 97) / 97)));
    row.add(batch.mesh());
    if (name) spots.push([x + w / 2, name]);
    x += w + (name && what !== "caneloco" ? 2 : 0);
    continue;
  }
  const style = piece as Style;
  const [kind, w, d, levels, name] = piece === "strip" ? (["shop", sells.length * 8, 9, 1, ""] as const) : SIZES[style]!;
  const coat = COATS[style] ?? {};
  const of = (list: string[] | undefined, other: string) => (list ? list[seed % list.length]! : other);
  const b: Building = {
    kind, ...(piece !== "strip" && { style }), turn: 0, parts: [[x + w / 2, d / 2, w, d]], levels, floor: 0.2 + (coat.lift ?? 0), low: 0,
    roof: of(coat.roofs, "#dfe3ec"), wall: of(coat.walls, "#ffe1d0"), trim: ["#3f8f8a", "#d9483b", "#2f6fb0", "#f0a030"][seed % 4]!, seed, near: true,
    fronts: [[0, 0, 6, /^(shop|market|pub)$/.test(kind) || style === "hotel" ? Array.from({ length: style === "mall" ? 1 : Math.max(1, Math.round(w / 8)) }, () => names.sign(sells[sold++ % sells.length])) : []]],
  };
  const { geo, signs: hung, stalls: open } = putUp(b, () => 0, names.list);
  for (const { row, x, y, up, facing, width } of hung) hanging.push({ row, frame: new THREE.Matrix4().makeRotationY(facing + Math.PI / 2).setPosition(x, up, -y), size: [width, Math.max(1, width / 6)], up: 0, out: 0.2 });
  stalls.push(...open);
  const mesh = new THREE.Mesh(geo!, material);
  mesh.castShadow = mesh.receiveShadow = true;
  row.add(mesh);
  spots.push([x + w / 2, name]);
  x += w + 6;
  tall = Math.max(tall, geo!.boundingBox?.max.y ?? (geo!.computeBoundingBox(), geo!.boundingBox!.max.y));
}
const wide = x - 6;
if (stalls.length) {
  const batch = new Batch(3);
  hanging.push(...wares(batch, stalls, names.list, () => 0.03));
  const goods = new THREE.Mesh(batch.geometry(), material);
  goods.castShadow = goods.receiveShadow = true;
  row.add(goods);
}
if (hanging.length) row.add(signs(hanging, names.list));
row.position.x = -wide / 2;
scene.add(row);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);
const camera = new THREE.PerspectiveCamera(28, innerWidth / innerHeight, 1, 6000);
const far = Math.max(wide / 2 + 3, 13) / Math.tan((14 * Math.PI) / 180) / camera.aspect + 8;
const back = Math.max(far, tall * 2.6);
if (tall > 40) Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 130, bottom: -90, far: 700 });
camera.position.set(-back * 0.22, back * 0.2 + 1.5, back);
camera.lookAt(0, Math.max(3.4, tall * 0.42), 0);
if (query.has("close")) camera.position.set(-6, 4, wide * 0.95 + 5), camera.lookAt(0, 2.6, 0);
if (rows > 1) {
  const deep = (rows - 1) * tall * 2;
  camera.position.set(0, deep * 0.5 + tall, tall * 1.5);
  camera.lookAt(0, tall * 0.5, -deep * 0.62);
  while (camera.updateMatrixWorld(), camera.updateProjectionMatrix(), Math.max(Math.abs(new THREE.Vector3(wide / 2, 0, tall / 2).project(camera).x), -new THREE.Vector3(0, 0, tall).project(camera).y) > 0.97) camera.position.add(new THREE.Vector3(0, tall * 0.03, tall * 0.05));
  Object.assign(sun.shadow.camera, { left: -wide, right: wide, top: wide, bottom: -wide });
}
camera.updateMatrixWorld();
for (const [at, name] of spots) {
  const label = document.createElement("b");
  const big = rows > 1 ? row.children[at]!.position : null;
  const p = (big ? new THREE.Vector3(big.x - wide / 2, 0, big.z + tall * 0.55) : new THREE.Vector3(at - wide / 2, 0, 11)).project(camera);
  if (big) label.style.fontSize = "11px";
  label.style.left = `${((p.x + 1) / 2) * innerWidth}px`;
  label.style.top = `${((1 - p.y) / 2) * innerHeight}px`;
  label.textContent = name;
  document.body.append(label);
}
renderer.render(scene, camera);
document.body.dataset.done = String(renderer.info.render.triangles);
