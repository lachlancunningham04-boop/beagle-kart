// A little picture of the thing everybody knows a place by, for the town's card, and the same
// thing cast in gold for whoever wins there. Drawn once on the spot, so there's nothing to download.

import * as THREE from "three";
import { Batch } from "./kit";
import { Drum } from "./lowpoly";
import { painted } from "./skins";

/** Something worth looking at: what to call it, where it is, how big it is all round, and how to make one. */
export interface View {
  id: string; // the same one has the same id wherever it's seen from
  name: string;
  moved?: boolean; // see Pointed
  at: THREE.Vector3;
  reach: number;
  mesh: THREE.Mesh;
  box: THREE.Box3; // round the part of the mesh that's above the ground
  draw(batch: Batch): void;
}

/** What a place is known for, and everything else worth a look if that's hidden behind a hill. */
export interface Sight extends View {
  others: View[];
}

const SIZE = 320;
const METALS = [["#ffc21f", "#fff3b0", "#6b3a00"], ["#c9d4e4", "#ffffff", "#333c4c"], ["#d58546", "#ffdcb8", "#4a1d08"]] as const;
const AWAY = 5000; // well off the map, so none of the town's shade falls on it

/** `place` is 0 for gold, 1 for silver and 2 for bronze. Without one it's in its own colours. */
export function portrait(renderer: THREE.WebGLRenderer, { draw }: View, place?: number): string {
  const batch = new Batch(41);
  draw(batch);
  const metal = place === undefined ? null : METALS[place]!;
  const material = metal
    ? new THREE.MeshPhongMaterial({ color: metal[0], specular: metal[1], emissive: metal[2], emissiveIntensity: 0.5, shininess: 24, flatShading: true })
    : painted();
  const model = batch.mesh(false, material);
  const box = new THREE.Box3().setFromObject(model);
  // A bridge a kilometre long is just a line at this size, so it gets a good squeeze.
  model.scale.x = Math.min(1, ((box.max.y - box.min.y) * 2.8) / (box.max.x - box.min.x));
  box.setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const stand = new THREE.Group().add(model);
  const plinths: THREE.Mesh[] = [];
  if (metal) {
    const r = Math.max(Math.min(size.x, size.z) * 0.5, Math.max(size.x, size.z) * 0.42, size.y * 0.24);
    const middle = box.getCenter(new THREE.Vector3());
    const high = Math.max(size.y, r) * 0.14;
    for (const [i, paint] of ["#27408c", "#1b2c66"].entries()) {
      const plinth = new THREE.Mesh(new Drum(r * (1.04 + i * 0.16), r * (1.1 + i * 0.16), high, 20), new THREE.MeshPhongMaterial({ color: paint, specular: "#8fa8ff", shininess: 30, flatShading: true }));
      plinth.position.set(middle.x, box.min.y - high * (i + 0.5), middle.z);
      plinths.push(plinth);
      stand.add(plinth);
    }
  }
  stand.rotation.y = 0.45;
  stand.position.x = AWAY;

  const scene = new THREE.Scene();
  const key = new THREE.DirectionalLight("#fff1d6", 2.6);
  key.position.set(AWAY - 90, 120, 130);
  key.target = stand;
  scene.add(stand, key, new THREE.HemisphereLight("#e8f4ff", "#b7b48c", 2.1));
  scene.updateMatrixWorld();

  // Lined up on the middle of it, then zoomed in until it just fits.
  const all = new THREE.Box3().setFromObject(stand);
  const { center, radius } = all.getBoundingSphere(new THREE.Sphere());
  const camera = new THREE.PerspectiveCamera(20, 1, radius, radius * 14);
  camera.position.set(center.x, center.y + radius * 1.1, center.z + radius * 6);
  camera.lookAt(center);
  camera.updateMatrixWorld();
  const spot = new THREE.Vector3();
  let edge = 0;
  for (const mesh of [model, ...plinths]) {
    const { position } = mesh.geometry.attributes as { position: THREE.BufferAttribute };
    const step = Math.max(1, Math.floor(position.count / 4000));
    for (let i = 0; i < position.count; i += step) {
      spot.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).project(camera);
      edge = Math.max(edge, Math.abs(spot.x), Math.abs(spot.y));
    }
  }
  camera.zoom = 0.94 / edge;
  camera.updateProjectionMatrix();

  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4 });
  const was = { target: renderer.getRenderTarget(), colour: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha() };
  const seen = new Uint8Array(SIZE * SIZE * 4);
  renderer.setRenderTarget(target);
  renderer.setClearColor(0, 0);
  renderer.clear();
  renderer.render(scene, camera);
  renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, seen);
  renderer.setRenderTarget(was.target);
  renderer.setClearColor(was.colour, was.alpha);
  for (const thing of [target, material, model.geometry, ...plinths.flatMap((p) => [p.geometry, p.material as THREE.Material])]) thing.dispose();
  return printed(seen);
}

/** It comes back upside down, and as light rather than paint. */
function printed(seen: Uint8Array): string {
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = SIZE;
  const g = sheet.getContext("2d")!;
  const image = g.createImageData(SIZE, SIZE);
  const paint = Uint8Array.from({ length: 256 }, (_, v) => Math.round(255 * (v / 255 <= 0.0031308 ? (v / 255) * 12.92 : 1.055 * (v / 255) ** (1 / 2.4) - 0.055)));
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [from, to] = [((SIZE - 1 - y) * SIZE + x) * 4, (y * SIZE + x) * 4];
      const solid = seen[from + 3]!;
      // Half an edge has half the light in it as well, and the page takes that off again.
      for (let k = 0; k < 3; k++) image.data[to + k] = solid ? paint[Math.min(255, Math.round((seen[from + k]! * 255) / solid))]! : 0;
      image.data[to + 3] = solid;
    }
  }
  g.putImageData(image, 0, 0);
  return sheet.toDataURL();
}
