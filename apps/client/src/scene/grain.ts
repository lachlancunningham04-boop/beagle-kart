// The fine stuff: grit in the road, sand in the concrete, ripples on a pond. It is one small picture of
// noise that everything shares. It averages out to nothing, so far away it goes quiet instead of sparkling.

import * as THREE from "three";
import { seeded } from "./kit";

const SIZE = 256;
const STONES = 44; // across

/** Stones in red, dust in green, and two lots of soft lumps in blue and alpha. Every one sits around a half. */
function mill(): THREE.DataTexture {
  const random = seeded(61);
  const list = (n: number) => Float32Array.from({ length: n }, () => random());
  const [x, y, tone] = [list(STONES * STONES), list(STONES * STONES), list(STONES * STONES)];
  const stone = (i: number, j: number) => {
    const [u, v] = [(i / SIZE) * STONES, (j / SIZE) * STONES];
    let [first, second, of] = [9, 9, 0];
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        const [a, b] = [Math.floor(u) + di, Math.floor(v) + dj];
        const k = ((b + STONES) % STONES) * STONES + ((a + STONES) % STONES);
        const d = Math.hypot(a + x[k]! - u, b + y[k]! - v);
        if (d < first) [first, second, of] = [d, first, k];
        else if (d < second) second = d;
      }
    }
    const tar = 1 - Math.min(1, (second - first) / 0.22); // what's between them
    return 0.28 + tone[of]! ** 1.6 * 0.72 - tar * 0.24;
  };
  const lumps = () => {
    const layers = [4, 8, 16, 32].map((n) => [n, list(n * n)] as const);
    const ease = (t: number) => t * t * (3 - 2 * t);
    return (i: number, j: number) =>
      layers.reduce((sum, [n, at], k) => {
        const [u, v] = [(i / SIZE) * n, (j / SIZE) * n];
        const [a, b, fu, fv] = [Math.floor(u), Math.floor(v), ease(u % 1), ease(v % 1)];
        const of = (p: number, q: number) => at[(q % n) * n + (p % n)]!;
        const mix = (p: number, q: number, t: number) => p + (q - p) * t;
        return sum + mix(mix(of(a, b), of(a + 1, b), fu), mix(of(a, b + 1), of(a + 1, b + 1), fu), fv) * 0.5 ** k;
      }, 0);
  };
  const layers = [stone, () => random(), lumps(), lumps()].map((draw) => {
    const out = new Float32Array(SIZE * SIZE);
    for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) out[j * SIZE + i] = draw(i, j);
    const mean = out.reduce((a, b) => a + b) / out.length;
    const wide = Math.sqrt(out.reduce((a, b) => a + (b - mean) ** 2, 0) / out.length);
    return out.map((v) => 0.5 + ((v - mean) / wide) * 0.19);
  });
  const data = new Uint8Array(SIZE * SIZE * 4);
  layers.forEach((of, k) => of.forEach((v, i) => (data[i * 4 + k] = Math.max(0, Math.min(255, Math.round(v * 255))))));
  const map = new THREE.DataTexture(data, SIZE, SIZE);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

let made: THREE.DataTexture | null = null;
export const grain = (): THREE.DataTexture => (made ??= mill());

const SORTS = { asphalt: 0, concrete: 1, other: 2 } as const;

/**
 * Something we drive on or beside: grit, patches gone pale in the sun, and on a road the tracks where
 * tyres have polished it and rubbed at the paint. Put it inside `outdoors`, which knows where each spot is.
 */
export function paved<M extends THREE.Material>(material: M, sort: keyof typeof SORTS, driven = false): M {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { grain: { value: grain() }, sort: { value: SORTS[sort] }, driven: { value: driven ? 1 : 0 } });
    shader.fragmentShader = `uniform sampler2D grain;\nuniform float sort, driven;\n${shader.fragmentShader}`.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
       {
         vec4 bits = texture2D(grain, vSpot.xz / 1.9);
         vec4 broad = texture2D(grain, vSpot.xz / 37.0);
         vec4 patches = texture2D(grain, vSpot.zx / 13.0 + broad.a * 0.2);
         float tarred = 1.0 - step(0.5, sort), poured = 1.0 - step(0.5, abs(sort - 1.0));
         vec3 clean = diffuseColor.rgb;
         float line = smoothstep(0.8, 0.95, min(clean.r, min(clean.g, clean.b))) * tarred;
         float tyres = 0.0;
         #ifdef USE_MAP
           // Two lanes, two wheels in each, wandering a bit.
           float over = vMapUv.x + (broad.b - 0.5) * 0.035;
           vec4 off = (vec4(over) - vec4(0.25, 0.4, 0.605, 0.76)) / 0.036;
           off = exp(-off * off);
           tyres = min(1.0, off.x + off.y + off.z + off.w) * driven * smoothstep(0.25, 0.65, patches.a + 0.1);
         #endif
         float pale = smoothstep(0.5, 0.68, broad.b * 0.6 + patches.b * 0.4);
         float dark = smoothstep(0.52, 0.7, broad.a * 0.5 + patches.a * 0.5);
         vec3 worn = clean * (1.0 + tarred * (0.42 * pale - 0.24 * dark) + (1.0 - tarred) * (0.1 * pale - 0.1 * dark));
         worn *= 1.0 - 0.27 * tyres * tarred - 0.08 * tyres * poured;
         worn *= 1.0 + (bits.r - 0.5) * tarred * (0.62 - 0.3 * tyres) + (bits.g - 0.5) * (0.12 + 0.13 * poured) + (bits.b - 0.5) * 0.1;
         // Paint sits on top of the grit until it's rubbed off.
         float rubbed = smoothstep(0.62, 0.36, bits.r) * smoothstep(0.42, 0.75, patches.b + 0.25 * tyres);
         diffuseColor.rgb = mix(worn, mix(clean * (0.97 + (bits.r - 0.5) * 0.12), vec3(0.42, 0.45, 0.54), rubbed * 0.55), line);
       }`,
    );
  };
  return material;
}
