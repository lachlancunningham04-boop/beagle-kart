// The ute and its beagle from every side, to look at while drawing them. Only there with
// `npm run dev`, at /karts.html?slot=0&grain=2. `all` shows the eight liveries instead.

import * as THREE from "three";
import { KartModel } from "./scene/kart";
import { LIVERIES } from "./scene/livery";

const query = new URLSearchParams(location.search);
const scene = new THREE.Scene();
scene.background = new THREE.Color("#a9a59b");
scene.add(new THREE.HemisphereLight("#e8f4ff", "#b7b48c", 2.1));
const sun = new THREE.DirectionalLight("#fff1d6", 2.6);
sun.position.set(6, 9, 7);
scene.add(sun);
const all = query.has("all");
const turns = all ? LIVERIES.map(() => -0.75) : [-0.75, Math.PI, 0, -Math.PI / 2, Math.PI / 2, -2.4];
turns.forEach((turn, i) => {
  const kart = new KartModel(LIVERIES[all ? i : Number(query.get("slot") ?? 0)]!, "Mate", () => undefined);
  const stand = new THREE.Group();
  const across = turns.length / 2;
  stand.add(kart.root);
  stand.position.set(((i % across) - (across - 1) / 2) * 3.7, i < across ? 1.1 : -2.4, 0);
  stand.rotation.set(0.22, turn, 0, "XYZ");
  scene.add(stand);
});
const renderer = new THREE.WebGLRenderer({ antialias: true });
const grain = Number(query.get("grain") ?? 1);
renderer.setSize(innerWidth / grain, innerHeight / grain, false);
document.body.append(renderer.domElement);
const camera = new THREE.PerspectiveCamera(16, innerWidth / innerHeight, 1, 200);
camera.position.set(0, 1, all ? 32 : 27);
camera.lookAt(0, 0.8, 0);
void document.fonts.load("20px 'Titan One'").then(() => {
  renderer.render(scene, camera);
  document.body.dataset.done = String(renderer.info.render.triangles);
});
