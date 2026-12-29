// Street lights. They are only shapes that glow and bright patches laid on the road: real lights
// would have to be worked out for every wall in town.

import * as THREE from "three";
import type { Road } from "@beagle/kart";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { hour } from "./hours";
import { Batch, PAINT, besideRoad, ribbon, seeded } from "./kit";
import { Drum } from "./lowpoly";

const APART = 26; // metres round the lap, one side and then the other
const OUT = 3; // from the edge of the road, just behind the fence
const REACH = 2.6; // how far the arm hangs out
const TALL = 5.6;
const POOL = 12; // metres from the middle of a bright patch to its edge

type Clear = (x: number, y: number, r: number) => boolean;
type Taken = (s: number, side: number) => boolean;

/** `taken` is where something else has the edge of the road. `others` are lights that are standing somewhere already. */
export function lamps(road: Road, clear: Clear, taken: Taken, others: THREE.Vector3[] = []) {
  const root = new THREE.Group();
  const glow = new THREE.Group();
  root.add(glow);
  const posts = new Batch(37);
  const bulbs = [...others];
  const pools: THREE.BufferGeometry[] = [];
  const random = seeded(41);
  let side = 1;
  let next = 6;
  for (let s = next; s < road.length - 12; s += 2) {
    if (s < next) continue;
    const half = road.at(s).width / 2;
    const found = [side, -side].find((way) => {
      if (taken(s, way)) return false;
      const { x, y } = road.edge(s, way as 1 | -1, OUT);
      return clear(x, y, 0.3) && road.gap(x, y) > OUT - 0.6; // or it's in the way of some other bit of the lap
    });
    if (found === undefined) continue;
    const frame = besideRoad(road, s, found * (half + OUT));
    posts.within(frame, () => {
      posts.add(new Drum(0.17, 0.22, 0.5, 8), PAINT.navy, { at: [0, 0.25, 0] });
      posts.add(new Drum(0.07, 0.11, TALL, 6), PAINT.navy, { at: [0, TALL / 2, 0] });
      posts.box(0.1, 0.1, REACH, PAINT.navy, { at: [0, TALL + 0.12, REACH / 2 - 0.05], turn: [-0.09, 0, 0] });
      posts.soft(0.42, 0.2, 0.85, PAINT.navy, { at: [0, TALL + 0.24, REACH] });
      posts.soft(0.32, 0.12, 0.65, PAINT.lemon, { at: [0, TALL + 0.1, REACH] }, 0.05);
    });
    bulbs.push(new THREE.Vector3(0, TALL, REACH).applyMatrix4(frame));
    const round = road.rings.some((r) => Math.abs(road.between(r.from + r.span / 2, s)) < r.span / 2 + 2);
    pools.push(round ? puddle(bulbs[bulbs.length - 1]!) : pool(road, s, found * (half + OUT - REACH - 0.6), half + 2));
    side = -found;
    next = s + APART + random() * 4;
  }
  if (pools.length) {
    root.add(posts.mesh(false));
    glow.add(patches(pools));
  }
  if (bulbs.length) glow.add(halos(bulbs));
  return { root, update: () => void (glow.visible = hour.lamps.value > 0.02) }; // nothing to draw in daylight
}

/** A piece of road, with how far across and along each corner is from the lamp in its uv. */
function pool(road: Road, s: number, lateral: number, half: number): THREE.BufferGeometry {
  const edge = (l: number) => () => ({ lateral: l, up: 0.07 });
  const shape = ribbon(road, s - POOL, s + POOL, edge(half), edge(-half), 1, 3);
  const uv = shape.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ((uv.getX(i) ? -half : half) - lateral) / POOL, (uv.getY(i) - s) / POOL);
  return shape;
}

/** The same, flat, for a roundabout. */
function puddle(bulb: THREE.Vector3): THREE.BufferGeometry {
  const shape = new THREE.PlaneGeometry(POOL * 2, POOL * 2).rotateX(-Math.PI / 2).translate(bulb.x, bulb.y - TALL + 0.09, bulb.z);
  const uv = shape.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 - 1, uv.getY(i) * 2 - 1);
  return shape;
}

const GLOWING = {
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
};

function patches(pools: THREE.BufferGeometry[]): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    ...GLOWING,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    uniforms: { lamps: hour.lamps },
    vertexShader: /* glsl */ `
      varying vec3 vAt;
      void main() {
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        vAt = vec3(uv, -seen.z);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: /* glsl */ `
      uniform float lamps;
      varying vec3 vAt;
      void main() {
        float near = max(0.0, 1.0 - length(vAt.xy));
        gl_FragColor = vec4(vec3(1.0, 0.62, 0.24) * near * near * (0.72 * lamps) * exp(-vAt.z / 190.0), 1.0);
      }`,
  });
  return new THREE.Mesh(mergeGeometries(pools), material);
}

/** The bulb itself and the haze round it. */
function halos(bulbs: THREE.Vector3[]): THREE.Points {
  const material = new THREE.ShaderMaterial({
    ...GLOWING,
    uniforms: { lamps: hour.lamps, tall: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float tall;
      varying float vFar;
      void main() {
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        vFar = -seen.z;
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp(tall * projectionMatrix[1][1] * 1.7 / vFar, 5.0, tall * 0.4);
      }`,
    fragmentShader: /* glsl */ `
      uniform float lamps;
      varying float vFar;
      void main() {
        float far = length(gl_PointCoord - 0.5) * 2.0;
        float haze = max(0.0, 1.0 - far);
        vec3 c = vec3(1.0, 0.68, 0.3) * haze * haze * 0.55 + vec3(1.6, 1.3, 0.8) * (1.0 - smoothstep(0.12, 0.2, far));
        gl_FragColor = vec4(c * lamps * exp(-vFar / 260.0), 1.0);
      }`,
  });
  const points = new THREE.Points(new THREE.BufferGeometry().setFromPoints(bulbs), material);
  points.userData.bulbs = bulbs; // shade.ts wants to know where the light falls
  points.onBeforeRender = (renderer) => (material.uniforms.tall!.value = renderer.domElement.height);
  return points;
}
