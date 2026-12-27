// Clear shallow water: bright nets of light over pale sand, running out to deep blue, with
// little star glints. The nets are one small texture, so it stays cheap on a phone.

import * as THREE from "three";
import type { Road } from "@beagle/kart";
import { seeded } from "./kit";

export const SEA_LEVEL = -0.75;

/** Bright lines where the cells of a random mosaic meet, repeating on all sides. */
function lightNet(): THREE.DataTexture {
  const size = 128;
  const random = seeded(77);
  const points = Array.from({ length: 26 }, () => [random(), random()] as const);
  const data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let first = 9;
      let second = 9;
      for (const [px, py] of points) {
        const dx = Math.abs(i / size - px);
        const dy = Math.abs(j / size - py);
        const d = Math.hypot(Math.min(dx, 1 - dx), Math.min(dy, 1 - dy));
        if (d < first) [first, second] = [d, first];
        else if (d < second) second = d;
      }
      const line = Math.max(0, 1 - (second - first) / 0.05);
      data.fill(Math.round(line * line * 255), (j * size + i) * 4, (j * size + i) * 4 + 4);
    }
  }
  const map = new THREE.DataTexture(data, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

export function buildSea(road: Road) {
  const west = -420;
  const east = 760;
  const south = -720;
  const north = 640;
  const cell = 14;
  const nx = Math.ceil((east - west) / cell);
  const ny = Math.ceil((north - south) / cell);
  const positions: number[] = [];
  const shore: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = west + i * cell;
      const y = south + j * cell;
      positions.push(x, SEA_LEVEL, -y);
      shore.push(road.locate(x, y).lateral);
      if (i < nx && j < ny) {
        const a = j * (nx + 1) + i;
        const b = a + nx + 1;
        index.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("shore", new THREE.Float32BufferAttribute(shore, 1));
  geo.setIndex(index);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      time: { value: 0 },
      net: { value: lightNet() },
      pale: { value: new THREE.Color("#a5f7e6") },
      shallow: { value: new THREE.Color("#2fdcd6") },
      deep: { value: new THREE.Color("#1390e0") },
      far: { value: new THREE.Color("#2a55cf") },
    },
    fog: true,
    vertexShader: /* glsl */ `
      attribute float shore;
      varying float vShore;
      varying vec2 vAt;
      #include <fog_pars_vertex>
      void main() {
        vShore = shore;
        vAt = position.xz;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform sampler2D net;
      uniform vec3 pale, shallow, deep, far;
      varying float vShore;
      varying vec2 vAt;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        float wobble = sin(vAt.x * 0.21 + time * 0.5) + sin(vAt.y * 0.17 - time * 0.4) + sin((vAt.x + vAt.y) * 0.09);
        float d = vShore + wobble * 0.8;
        vec3 colour = mix(pale, shallow, smoothstep(20.0, 36.0, d));
        colour = mix(colour, deep, smoothstep(40.0, 120.0, d));
        colour = mix(colour, far, smoothstep(130.0, 380.0, d));
        // Two nets sliding over each other, the second one pushing the first about.
        float push = texture2D(net, vAt / 26.0 - time * vec2(0.021, 0.013)).r;
        float lines = texture2D(net, vAt / 15.0 + time * vec2(0.014, 0.02) + push * 0.05 + 0.02 * sin(vAt.yx * 0.6 + time)).r;
        colour += vec3(0.8, 1.0, 0.95) * lines * mix(0.75, 0.16, smoothstep(26.0, 150.0, d));
        colour *= 1.0 - 0.07 * smoothstep(0.1, 0.9, sin(d * 0.3 + time * 0.5)) * smoothstep(30.0, 60.0, d);
        // Bubbly foam at the sand, and a thinner line following it in.
        float roll = sin(time * 0.9) * 1.1;
        float scallop = abs(sin(vAt.x * 0.55 + vAt.y * 0.4)) * 0.9 + abs(sin(vAt.x * 0.31 - vAt.y * 0.5 + 1.0)) * 0.9;
        float edge = d + roll - scallop;
        float foam = 1.0 - smoothstep(21.2, 21.8, edge);
        foam = max(foam, 0.75 * smoothstep(24.6, 25.0, edge) * (1.0 - smoothstep(25.5, 26.0, edge)));
        colour = mix(colour, vec3(1.0), foam * 0.95);
        gl_FragColor = vec4(colour, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;

  const stars = glints(road);
  const root = new THREE.Group();
  root.add(mesh, stars.points);
  return {
    root,
    update(time: number) {
      material.uniforms.time!.value = time;
      stars.update(time);
    },
  };
}

/** Four-pointed twinkles on the water. */
function glints(road: Road) {
  const random = seeded(12);
  const positions: number[] = [];
  const phase: number[] = [];
  while (phase.length < 420) {
    const x = -60 + random() * 330;
    const y = -230 + random() * 330;
    const out = road.locate(x, y).lateral;
    if (out < 27 || random() < (out - 60) / 200) continue;
    positions.push(x, SEA_LEVEL + 0.12, -y);
    phase.push(random() * 40);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("phase", new THREE.Float32BufferAttribute(phase, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, tall: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float phase;
      uniform float time, tall;
      varying float vGlow;
      void main() {
        vGlow = pow(max(0.0, sin(time * 1.5 + phase)), 6.0);
        vec4 at = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * at;
        gl_PointSize = vGlow * tall * clamp(1.1 / -at.z, 0.012, 0.04);
      }`,
    fragmentShader: /* glsl */ `
      varying float vGlow;
      void main() {
        vec2 q = abs(gl_PointCoord - 0.5) * 2.0;
        float star = max(0.0, 1.0 - sqrt(q.x) - sqrt(q.y)) * 3.0 + max(0.0, 0.35 - length(q)) * 2.0;
        gl_FragColor = vec4(vec3(min(1.0, star) * vGlow), 1.0);
      }`,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  points.onBeforeRender = (renderer) => (material.uniforms.tall!.value = renderer.domElement.height);
  return {
    points,
    update(time: number) {
      material.uniforms.time!.value = time;
    },
  };
}
