// The shadows under whatever moves. The shadow map is only drawn once, so karts and dogs bring their own:
// a dark patch where they touch the ground, and a soft shape thrown the same way as every other shadow.

import * as THREE from "three";
import { hour } from "./hours";
import { sun } from "./sun";
import { AXLES, TRACK } from "./ute";
import { air } from "./weather";

/** `touch` is where it meets the ground and `thrown` is the shadow it throws. `slide` is how far a shadow moves for each metre up. */
const SHAPES = {
  kart: `
    float touch = 0.5 * soft(brick(p, vec2(1.2, 0.6), 0.25), -0.35, 0.35);
    for (int i = 0; i < 4; i++) {
      vec2 tyre = vec2(i < 2 ? ${AXLES[0]!.toFixed(3)} : ${AXLES[1]!.toFixed(3)}, i % 2 == 0 ? ${TRACK.toFixed(3)} : ${(-TRACK).toFixed(3)});
      touch = max(touch, 0.78 * soft(brick(p - tyre, vec2(0.17, 0.1), 0.06), -0.04, 0.2));
    }
    float thrown = soft(brick(p - slide * (0.45 + vHigh), vec2(1.3, 0.62), 0.3), -0.2, 0.25);
    // The dog, from its seat up to the top of its head.
    vec2 q = p - vec2(-0.5, 0.0);
    float up = clamp(dot(q, slide) / dot(slide, slide), 0.4, 1.8);
    float dog = soft(length(q - slide * (up + vHigh)) - mix(0.34, 0.5, smoothstep(1.1, 1.6, up)), -0.2, 0.25);
    thrown = 1.0 - (1.0 - thrown) * (1.0 - dog);`,
  dog: `
    float touch = 0.7 * soft(length(p) - 0.3, -0.2, 0.3);
    float up = clamp(dot(p, slide) / dot(slide, slide), 0.2, 1.25);
    float thrown = soft(length(p - slide * up) - 0.36, -0.12, 0.2);`,
};

const made = new Map<string, THREE.ShadowMaterial>();

/** Lies on the ground, x ahead. It is the plane only: where to put it is up to whoever it is under. */
export function underneath(what: keyof typeof SHAPES): { shape: THREE.BufferGeometry; material: THREE.ShadowMaterial } {
  const shape = new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2);
  const material = made.get(what) ?? new THREE.ShadowMaterial({ color: "#141b3d", depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  made.set(what, material);
  material.userData.shared = true;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { dusk: hour.dusk, cover: air.cover, sun: sun.way });
    shader.vertexShader = `uniform vec3 sun;\nvarying vec2 vAt, vSlide;\nvarying float vHigh;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
       mat4 lies = modelMatrix;
       #ifdef USE_INSTANCING
         lies = modelMatrix * instanceMatrix;
       #endif
       // Whoever is off the ground says so by standing the sheet up: 1 is touching, 2 is a metre in the air.
       vHigh = length(lies[1].xyz) / length(lies[0].xyz) - 1.0;
       lies[1].xyz /= 1.0 + vHigh;
       vec3 from = transpose(mat3(lies)) * sun;
       vSlide = -from.xz / max(from.y, 0.2);
       vAt = position.xz;`,
    );
    shader.fragmentShader = `
      uniform float dusk, cover;
      varying vec2 vAt, vSlide;
      varying float vHigh;
      float brick(vec2 p, vec2 half_, float round_) { vec2 d = abs(p) - half_ + round_; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - round_; }
      float soft(float far, float from, float to) { return 1.0 - smoothstep(from, to, far); }
      ${shader.fragmentShader}`.replace(
      "gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );",
      `vec2 p = vAt, slide = vSlide;
       ${SHAPES[what]}
       touch *= exp(-vHigh * 5.0); // lets go of the road over a jump
       // No second shadow for somebody already standing in one, and hardly any without a sun.
       thrown *= mix(0.52, 0.3, dusk) * (1.0 - 0.8 * cover) * getShadowMask();
       gl_FragColor = vec4(color, 1.0 - (1.0 - touch) * (1.0 - thrown));
       if (gl_FragColor.a < 0.01) discard;`,
    );
  };
  material.customProgramCacheKey = () => `underneath ${what}`;
  return { shape, material };
}
