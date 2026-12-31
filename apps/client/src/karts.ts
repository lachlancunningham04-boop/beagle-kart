// The dogs and their cars, to look at while drawing them. Only there with `npm run dev`, at
// /karts.html?dog=7&car=buggy&hat=cap for one from every side, or ?each=hat for one of everything.
// `each=dog` is thirty accounts in a row, and `face` has them looking at you from close up.

import { BREEDS, CARS, HATS, NECKS, PATTERNS, PLAIN, TOPS, type Getup, breedOf, dogFrom, dressUp, tidyGetup } from "@beagle/protocol";
import * as THREE from "three";
import { KartModel } from "./scene/kart";

const query = new URLSearchParams(location.search);
const scene = new THREE.Scene();
scene.background = new THREE.Color("#a9a59b");
scene.add(new THREE.HemisphereLight("#e8f4ff", "#b7b48c", 2.1));
const sun = new THREE.DirectionalLight("#fff1d6", 2.6);
sun.position.set(6, 9, 7);
scene.add(sun);
const asked: Record<string, unknown> = Object.fromEntries([...query].map(([k, v]) => [k, Number.isNaN(Number(v)) || v === "" ? v : Number(v)]));
/** The first account that comes out as this breed. */
const one = (breed: string, from = 0) => {
  for (let i = from; ; i++) if (breedOf(dogFrom(`dog ${i}`)) === breed) return dogFrom(`dog ${i}`);
};
const dog = typeof asked.dog === "number" ? dogFrom(`dog ${asked.dog}`) : one(String(asked.dog ?? "beagle"));
const wearing = tidyGetup({ ...PLAIN, ...asked }, dog);
const lists = { hat: HATS, top: TOPS, neck: NECKS, car: CARS, pattern: PATTERNS } as const;
const each = query.get("each");
const looks: Getup[] = !each
  ? Array<Getup>(6).fill(wearing)
  : each === "bot"
    ? ["Otto", "Zali", "Pip", "Banjo", "Dot"].map((name) => dressUp(name))
  : each === "dog"
    ? Array.from({ length: Number(query.get("many") ?? 18) }, (_, i) => ({ ...wearing, dog: dogFrom(`dog ${i}`) }))
    : lists[each as keyof typeof lists].flatMap((what) => (each === "car" || each === "pattern" ? [wearing] : BREEDS.map((b) => ({ ...wearing, dog: one(b) }))).map((g) => ({ ...g, [each]: what })));
const across = Number(query.get("across") ?? (each ? Math.ceil(Math.sqrt(looks.length * 1.7)) : 3));
const down = Math.ceil(looks.length / across);
const face = query.has("face");
const turns = [-0.75, Math.PI, 0, -Math.PI / 2, Math.PI / 2, -2.4];
const stands = looks.map((getup, i) => {
  const kart = new KartModel(getup, each === "dog" ? i % 8 : Number(query.get("slot") ?? 0), "Mate", () => undefined);
  const speed = Number(query.get("speed") ?? 0);
  for (let t = 0; t < 90; t++) kart.update({ id: "", x: 0, y: 0, s: 0, heading: 0, slip: 0, speed, driftDir: 0, boostLeft: 0, dizzy: 0, cone: 0, tail: 0, rev: 0, turbo: 0 } as never, 0, 1 + t / 60, 1 / 60);
  kart.root.position.set(0, 0, 0);
  const stand = new THREE.Group();
  stand.add(kart.root);
  stand.rotation.set(0.2, each ? Number(query.get("turn") ?? -0.95) : turns[i]!, 0, "XYZ");
  scene.add(stand);
  return stand;
});
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight, false);
renderer.setScissorTest(true);
renderer.info.autoReset = false;
document.body.append(renderer.domElement);
const [w, h] = [Math.floor(innerWidth / across), Math.floor(innerHeight / down)];
const camera = new THREE.PerspectiveCamera(16, w / h, 1, 200);
const [middle, tall, broad] = face ? [2.2, 2.0, 1.9] : [1.35, 3.3, 4.1];
camera.position.set(0, middle, Math.max(tall, broad / camera.aspect) / 2 / Math.tan((8 * Math.PI) / 180));
void document.fonts.load("20px 'Titan One'").then(() => {
  stands.forEach((stand, i) => {
    stands.forEach((other) => (other.visible = other === stand));
    const at = [(i % across) * w, innerHeight - (Math.floor(i / across) + 1) * h, w, h] as const;
    renderer.setViewport(...at);
    renderer.setScissor(...at);
    renderer.render(scene, camera);
  });
  document.body.dataset.done = String(renderer.info.render.triangles);
});
