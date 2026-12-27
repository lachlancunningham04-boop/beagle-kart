// Whatever is coming down, or across: rain, snow or dust. A small box of it goes wherever the
// camera does, and a drop that leaves one side comes back in at the other.

import * as THREE from "three";
import { hour, MOONLIT } from "./hours";
import { seeded } from "./kit";
import { air } from "./weather";

const DROPS = 1500;
const FLAKES = 5200;
const BOX = 32; // metres

const WRAP = /* glsl */ `
  uniform vec3 gone;
  vec3 wrapped() { return mod(position + gone * (1.0 + fract(position.y * 7.3) * 0.5) - cameraPosition, ${BOX}.0) - ${BOX / 2}.0; }`;

export function falling() {
  const random = seeded(61);
  const spots = (many: number) => Array.from({ length: many }, () => [random() * BOX, random() * BOX, random() * BOX]);
  const root = new THREE.Group();
  const shared = { transparent: true, depthWrite: false };

  // Rain is short lines, leaning the way it is blown and the way we are driving.
  const drops = new THREE.BufferGeometry();
  drops.setAttribute("position", new THREE.Float32BufferAttribute(spots(DROPS).flatMap((p) => [...p, ...p]), 3));
  drops.setAttribute("tail", new THREE.Float32BufferAttribute(Array.from({ length: DROPS * 2 }, (_, i) => i % 2), 1));
  const pour = { gone: { value: new THREE.Vector3() }, streak: { value: new THREE.Vector3() }, dusk: hour.dusk };
  const rain = new THREE.LineSegments(
    drops,
    new THREE.ShaderMaterial({
      ...shared,
      uniforms: pour,
      vertexShader: /* glsl */ `
        attribute float tail;
        uniform vec3 streak;
        varying float vSoft;
        ${WRAP}
        void main() {
          vec3 at = wrapped();
          vSoft = smoothstep(1.5, 5.0, length(at)) * (1.0 - smoothstep(9.0, 16.0, length(at))) * (1.0 - 0.7 * tail);
          gl_Position = projectionMatrix * viewMatrix * vec4(at + cameraPosition - streak * tail, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float dusk;
        varying float vSoft;
        void main() { gl_FragColor = vec4(vec3(0.72, 0.82, 0.95) * mix(vec3(1.0), ${MOONLIT}, 0.7), 0.55 * vSoft); }`,
    }),
  );

  const flakes = new THREE.BufferGeometry();
  flakes.setAttribute("position", new THREE.Float32BufferAttribute(spots(FLAKES).flat(), 3));
  const blow = { gone: { value: new THREE.Vector3() }, time: air.time, dust: air.dust, dusk: hour.dusk, tall: { value: 1 } };
  const snow = new THREE.Points(
    flakes,
    new THREE.ShaderMaterial({
      ...shared,
      uniforms: blow,
      vertexShader: /* glsl */ `
        uniform float time, tall;
        varying float vSoft;
        ${WRAP}
        void main() {
          vec3 at = wrapped();
          at.xz += vec2(sin(time * 0.7 + position.y), cos(time * 0.5 + position.z)) * 0.8;
          vec4 seen = viewMatrix * vec4(at + cameraPosition, 1.0);
          gl_Position = projectionMatrix * seen;
          gl_PointSize = clamp(tall * 0.12 / -seen.z, 1.4, tall / 60.0);
          vSoft = smoothstep(1.5, 4.0, -seen.z) * (1.0 - smoothstep(11.0, 16.0, length(at)));
        }`,
      fragmentShader: /* glsl */ `
        uniform float dusk, dust;
        varying float vSoft;
        void main() { gl_FragColor = vec4(mix(vec3(1.0), vec3(0.86, 0.46, 0.2), dust) * mix(vec3(1.0), ${MOONLIT}, 0.8), mix(0.9, 0.6, dust) * vSoft); }`,
    }),
  );
  snow.onBeforeRender = (renderer) => (blow.tall.value = renderer.domElement.height);
  root.add(rain, snow);
  for (const each of [rain, snow]) each.frustumCulled = false; // they aren't where the file says they are

  const was = new THREE.Vector3();
  const going = new THREE.Vector3(); // how fast the camera is
  const speed = new THREE.Vector3();
  return {
    root,
    update(dt: number, eye: THREE.Vector3): void {
      const wind = air.gale.value;
      if (dt > 0) {
        speed.copy(eye).sub(was).divideScalar(dt);
        if (speed.length() < 45) going.lerp(speed, Math.min(1, dt * 8)); // any more is a cut
        was.copy(eye);
      }
      speed.set(1.5 + wind * 8, -21, wind * 4);
      pour.gone.value.addScaledVector(speed, dt);
      pour.streak.value.copy(speed).sub(going).multiplyScalar(0.04);
      const dusty = air.dust.value;
      speed.set(0.7 + wind * (9 + dusty * 6), -1.6 - wind * 1.6 + dusty * 2.4, 0.35 + wind * 3.5);
      blow.gone.value.addScaledVector(speed, dt);
      drops.setDrawRange(0, Math.round(DROPS * air.rain.value) * 2);
      flakes.setDrawRange(0, Math.round(FLAKES * Math.max(air.snow.value, dusty)));
      rain.visible = air.rain.value > 0.01;
      snow.visible = Math.max(air.snow.value, dusty) > 0.01;
    },
  };
}
