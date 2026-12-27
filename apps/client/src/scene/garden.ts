// Summer things on the lawns beside the road: washing out to dry, and sprinklers with a scrap of
// rainbow in them. All the moving is done on the graphics card.

import * as THREE from "three";
import type { Road } from "@beagle/kart";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { MOONLIT, hour } from "./hours";
import { Batch, PAINT, besideRoad, toWorld } from "./kit";
import { ground } from "./relief";

const MOST = 9;
const APART = 85; // metres round the lap
const DROPS = 90;
const WASHING = [PAINT.white, "#ffd9e2", "#bfe6ff", PAINT.white, "#fff0b8", "#cdeed2"];

type Ask = (x: number, y: number) => boolean;

export function garden(road: Road, lawn: Ask, clear: (x: number, y: number, r: number) => boolean) {
  const root = new THREE.Group();
  const time = { value: 0 };
  const spots = places(road, lawn, clear);
  const washing = spots.filter((_, i) => i % 2 === 0);
  const sprinklers = spots.filter((_, i) => i % 2 === 1);
  if (washing.length) root.add(...lines(washing, time));
  if (sprinklers.length) root.add(...spray(sprinklers, time));
  return { root, update: (clock: number) => void (time.value = clock) };
}

/** Whether a spot is clear of a list of others. */
export function apartFrom(spots: Array<{ frame: THREE.Matrix4 }>): (x: number, y: number, r: number) => boolean {
  const at = spots.map(({ frame }) => new THREE.Vector3().setFromMatrixPosition(frame));
  return (x, y, r) => !at.some((p) => Math.hypot(p.x - x, p.z + y) < r + 0.8);
}

/** Open lawn close enough to the road to be noticed. */
function places(road: Road, lawn: Ask, clear: (x: number, y: number, r: number) => boolean): THREE.Matrix4[] {
  const out: THREE.Matrix4[] = [];
  let next = 20;
  for (let s = next; s < road.length - 20 && out.length < MOST; s += 5) {
    if (s < next) continue;
    const half = road.at(s).width / 2;
    const found = [8, 10, 12, 14].flatMap((far) => [far, -far]).find((out) => {
      const { x, y } = road.beside(s, out + Math.sign(out) * half);
      const ring = [0, 1, 2, 3, 4, 5].map((k) => [x + Math.cos(k) * 3.2, y + Math.sin(k) * 3.2] as const);
      // Not over some other part of the lap either.
      const lane = road.locate(x, y);
      return clear(x, y, 3.6) && ring.every(([a, b]) => lawn(a, b)) && Math.abs(lane.lateral) > road.at(lane.s).width / 2 + 6;
    });
    if (found === undefined) continue;
    const lateral = found + Math.sign(found) * half;
    const { x, y } = road.beside(s, lateral);
    out.push(besideRoad(road, s, lateral).setPosition(toWorld(x, y, ground(x, y))));
    next = s + APART;
  }
  return out;
}

function lines(frames: THREE.Matrix4[], time: { value: number }): THREE.Object3D[] {
  const posts = new Batch(31);
  const cloths: THREE.BufferGeometry[] = [];
  frames.forEach((frame, n) => {
    posts.within(frame, () => {
      for (const x of [-2.9, 2.9]) {
        posts.add(new THREE.CylinderGeometry(0.07, 0.09, 2.3, 6), PAINT.white, { at: [x, 1.15, 0] });
        posts.box(0.09, 0.09, 1.3, PAINT.white, { at: [x, 2.2, 0] });
      }
      for (const z of [-0.5, 0.5]) posts.box(5.8, 0.03, 0.03, PAINT.white, { at: [0, 2.22, z] });
    });
    for (let i = 0; i < 6; i++) {
      const [wide, long] = [[1.5, 1.45], [0.7, 0.8], [1.2, 1.3]][(i + n) % 3] as [number, number];
      const cloth = new THREE.PlaneGeometry(wide, long, 5, 4);
      const paint = new THREE.Color(WASHING[(i + n * 2) % WASHING.length]!);
      cloth.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: cloth.getAttribute("position").count }, () => paint.toArray()).flat(), 3));
      cloth.translate(-1.9 + (i % 3) * 1.9, 2.2 - long / 2, i < 3 ? 0.5 : -0.5);
      cloths.push(cloth.applyMatrix4(frame));
    }
  });
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.vertexShader = `uniform float time;\n${shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
       float hang = 1.0 - uv.y; // pegged at the top
       transformed += normal * hang * (0.16 + 0.2 * sin(time * 2.6 + position.x * 1.9 + position.z * 1.4 + uv.y * 2.0));`,
    )}`;
  };
  const hung = new THREE.Mesh(mergeGeometries(cloths), material);
  hung.castShadow = hung.receiveShadow = true;
  return [posts.mesh(), hung];
}

function spray(frames: THREE.Matrix4[], time: { value: number }): THREE.Object3D[] {
  const taps = new Batch(33);
  const from: number[] = [];
  const luck: number[] = [];
  const bows: THREE.BufferGeometry[] = [];
  for (const frame of frames) {
    taps.within(frame, () => {
      taps.add(new THREE.CylinderGeometry(0.16, 0.24, 0.16, 8), PAINT.blue, { at: [0, 0.08, 0] });
      taps.add(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 6), PAINT.mustard, { at: [0, 0.3, 0] });
    });
    const at = new THREE.Vector3(0, 0.5, 0).applyMatrix4(frame);
    for (let i = 0; i < DROPS; i++) {
      from.push(...at);
      luck.push(i % 3, (i * 0.618) % 1, (i * 0.377) % 1);
    }
    bows.push(new THREE.RingGeometry(1.9, 2.5, 20, 1, 0.15, Math.PI - 0.3).applyMatrix4(frame));
  }
  const drops = new THREE.BufferGeometry();
  drops.setAttribute("position", new THREE.Float32BufferAttribute(from, 3));
  drops.setAttribute("luck", new THREE.Float32BufferAttribute(luck, 3));
  const water = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time, dusk: hour.dusk, tall: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec3 luck; // which jet, when it leaves, how hard
      uniform float time, tall;
      varying float vAge;
      void main() {
        vAge = fract(time * 0.95 + luck.y);
        // Where the head was pointing when this drop left it.
        float way = (time - vAge * 1.05) * 1.5 + luck.x * 2.0944;
        vec3 at = position + vec3(cos(way), 0.0, sin(way)) * vAge * (3.0 + luck.z * 0.9);
        at.y += vAge * 4.7 - vAge * vAge * 5.1;
        vec4 seen = modelViewMatrix * vec4(at, 1.0);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp(tall * 0.12 / -seen.z, 1.0, 9.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float dusk;
      varying float vAge;
      void main() { gl_FragColor = vec4(${MOONLIT}, 0.85 * (1.0 - vAge * 0.5)); }`,
  });
  const points = new THREE.Points(drops, water);
  points.frustumCulled = false; // the drops aren't where the file says they are
  points.onBeforeRender = (renderer) => (water.uniforms.tall!.value = renderer.domElement.height);
  const rainbow = new THREE.Mesh(
    mergeGeometries(bows),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { dusk: hour.dusk },
      vertexShader: "varying vec2 vAt;\nvoid main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: /* glsl */ `
        uniform float dusk;
        varying vec2 vAt;
        void main() {
          float band = clamp((length(vAt) - 0.76) / 0.24, 0.0, 1.0); // violet inside, red outside
          vec3 c = clamp(abs(mod((1.0 - band) * 4.6 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
          gl_FragColor = vec4(c, 0.42 * sin(band * 3.1416) * smoothstep(0.0, 0.3, vAt.y) * (1.0 - dusk));
        }`,
    }),
  );
  return [taps.mesh(), rainbow, points];
}
