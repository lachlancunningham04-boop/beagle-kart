// Every regional building side by side, to look at while drawing them. Only there with
// `npm run dev`, at /lineup.html?show=queenslander,fibro,terrace. It isn't in the build.

import * as THREE from "three";
import { COATS, type Building, type Kind, type Style } from "@beagle/town";
import { putUp } from "./scene/buildings";
import { Batch } from "./scene/kit";
import { LITTLE, TALL, pole } from "./scene/works";
import { sky } from "./scene/sky";
import { painted } from "./scene/skins";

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
slab(900, 3, 0.03, 8, "#e9e2da");
slab(900, 8, 0.02, 13.5, "#6a738c");

let x = 0;
const spots: Array<[x: number, name: string]> = [];
const row = new THREE.Group();
const material = painted();
for (const [i, piece] of show.entries()) {
  const [what, paint] = piece.split("~");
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
  const [kind, w, d, levels, name] = SIZES[style]!;
  const coat = COATS[style] ?? {};
  const of = (list: string[] | undefined, other: string) => (list ? list[seed % list.length]! : other);
  const b: Building = {
    kind, style, turn: 0, parts: [[x + w / 2, d / 2, w, d]], levels, floor: 0.2 + (coat.lift ?? 0), low: 0,
    roof: of(coat.roofs, "#dfe3ec"), wall: of(coat.walls, "#ffe1d0"), trim: ["#3f8f8a", "#d9483b", "#2f6fb0", "#f0a030"][seed % 4]!, seed, near: true,
    fronts: [[0, 0, 6, []]],
  };
  const { geo } = putUp(b, () => 0);
  const mesh = new THREE.Mesh(geo!, material);
  mesh.castShadow = mesh.receiveShadow = true;
  row.add(mesh);
  spots.push([x + w / 2, name]);
  x += w + 6;
}
const wide = x - 6;
row.position.x = -wide / 2;
scene.add(row);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);
const camera = new THREE.PerspectiveCamera(28, innerWidth / innerHeight, 1, 2000);
const far = Math.max(wide / 2 + 3, 13) / Math.tan((14 * Math.PI) / 180) / camera.aspect + 8;
camera.position.set(-far * 0.22, far * 0.2 + 1.5, far);
camera.lookAt(0, 3.4, 0);
camera.updateMatrixWorld();
for (const [at, name] of spots) {
  const label = document.createElement("b");
  const p = new THREE.Vector3(at - wide / 2, 0, 11).project(camera);
  label.style.left = `${((p.x + 1) / 2) * innerWidth}px`;
  label.style.top = `${((1 - p.y) / 2) * innerHeight}px`;
  label.textContent = name;
  document.body.append(label);
}
renderer.render(scene, camera);
document.body.dataset.done = String(renderer.info.render.triangles);
