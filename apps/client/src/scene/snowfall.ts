// Falling snow. A small box of flakes that goes wherever the camera does: a flake that leaves one
// side comes back in at the other.

import * as THREE from "three";
import { hour, MOONLIT } from "./hours";
import { seeded } from "./kit";

const FLAKES = 520;
const BOX = 44; // metres

export function snowfall() {
  const random = seeded(61);
  const flakes = new THREE.BufferGeometry();
  flakes.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: FLAKES * 3 }, () => random() * BOX), 3));
  const time = { value: 0 };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time, dusk: hour.dusk, tall: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float time, tall;
      varying float vSoft;
      void main() {
        vec3 at = position;
        at.y -= time * (1.3 + fract(position.x) * 0.9);
        at.xz += vec2(sin(time * 0.7 + position.y), cos(time * 0.5 + position.z)) * 0.8 + time * vec2(0.7, 0.35);
        at = mod(at - cameraPosition, ${BOX}.0) - ${BOX / 2}.0; // always round the camera
        vec4 seen = viewMatrix * vec4(at + cameraPosition, 1.0);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp(tall * 0.11 / -seen.z, 1.0, tall / 60.0);
        vSoft = smoothstep(1.5, 4.0, -seen.z) * (1.0 - smoothstep(14.0, 21.0, length(at)));
      }`,
    fragmentShader: /* glsl */ `
      uniform float dusk;
      varying float vSoft;
      void main() { gl_FragColor = vec4(vec3(1.0) * mix(vec3(1.0), ${MOONLIT}, 0.8), 0.9 * vSoft); }`,
  });
  const points = new THREE.Points(flakes, material);
  points.frustumCulled = false; // the flakes aren't where the file says they are
  points.onBeforeRender = (renderer) => (material.uniforms.tall!.value = renderer.domElement.height);
  return { points, update: (clock: number) => void (time.value = clock) };
}
