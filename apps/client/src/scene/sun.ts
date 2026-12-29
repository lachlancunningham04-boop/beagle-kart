// Where the sun is. There is only one: the one in the sky, the shadows, the gaps in the leaves and the
// shine on a ute all ask here. The town's shadows are drawn once and kept, so it can't creep along. It
// has two places to be, and changes over while a bit of cloud goes past.

import * as THREE from "three";

const AFTERNOON = new THREE.Vector3(-150, 200, -200); // north-west, from anywhere in town
const LOW = new THREE.Vector3(-150, 116, -200); // any lower and a street is all shadow
const OVER = 0.9; // seconds for the cloud to come, and the same to go

const way = AFTERNOON.clone().normalize();
/** `way` points at the sun. `slide` is how far a shadow moves over the ground for each metre up. `cloud` is 0 to 1. */
export const sun = { way: { value: way }, slide: { value: new THREE.Vector2() }, cloud: { value: 0 } };
/** The one we can see, which gets there in its own time. */
export const seenSun = { value: way.clone() };

let low = false;

function put(): void {
  way.copy(low ? LOW : AFTERNOON).normalize();
  sun.slide.value.set(-way.x / way.y, -way.z / way.y);
}
put();

/** True when it has just moved, and the shadows want drawing again. */
export function turnSun(gold: number, dt: number): boolean {
  const wanted = gold > (low ? 0.35 : 0.5);
  const step = dt / OVER;
  const { cloud } = sun;
  cloud.value = Math.min(1, Math.max(0, cloud.value + (wanted === low ? -step : step)));
  const moved = wanted !== low && cloud.value === 1;
  if (moved) {
    low = wanted;
    put();
  }
  seenSun.value.lerp(way, Math.min(1, dt * 1.6)).normalize();
  return moved;
}

/** Lights a place from there. `from` is how far back it stands. */
export function aim(light: THREE.DirectionalLight, from = 290): void {
  light.position.copy(way).multiplyScalar(from).add(light.target.position);
}
