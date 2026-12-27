// How the finished picture looks: the scene is drawn small, given the colours of a late summer
// afternoon, and blown back up in square blocks. The blowing up is left to the browser, which
// does it for nothing, so a phone only ever draws a few hundred rows.

import * as THREE from "three";

/** Rows of blocks down the short side of the screen. Smooth uses every pixel it can. */
export const GRAINS = { chunky: 256, fine: 420, smooth: 0 } as const;
export type Grain = keyof typeof GRAINS;

const KEY = "beagle-kart:picture";
const names = Object.keys(GRAINS) as Grain[];

export function savedGrain(): Grain {
  try {
    const kept = localStorage.getItem(KEY) as Grain;
    if (names.includes(kept)) return kept;
  } catch {
    // Private window: start with the usual.
  }
  return "chunky";
}

export function nextGrain(grain: Grain): Grain {
  const next = names[(names.indexOf(grain) + 1) % names.length]!;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // It just won't be remembered.
  }
  return next;
}

export class Picture {
  private readonly small = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  private readonly paint = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { seen: { value: this.small.texture }, gold: { value: 0 }, steps: { value: 0 } },
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `
      uniform sampler2D seen;
      uniform float gold, steps;
      vec3 at(ivec2 spot) { return texelFetch(seen, clamp(spot, ivec2(0), textureSize(seen, 0) - 1), 0).rgb; }
      vec3 glare(ivec2 spot) { return max(min(at(spot), 1.5) - 0.8, 0.0); }
      float bayer(ivec2 p) {
        int x = p.x & 3, y = p.y & 3, m = x ^ y;
        return (float(((m & 1) << 3) | ((y & 1) << 2) | (m & 2) | ((y & 2) >> 1)) + 0.5) / 16.0 - 0.5;
      }
      void main() {
        ivec2 spot = ivec2(gl_FragCoord.xy);
        vec3 c = at(spot);
        // Bright things spill a little light over whatever is next to them.
        vec3 spill = vec3(0.0);
        int r = max(2, textureSize(seen, 0).y / 110);
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) if (i != 0 || j != 0) spill += glare(spot + ivec2(i, j) * r) + glare(spot + ivec2(i, j) * r * 2) * 0.6;
        c += spill * 0.07 * vec3(1.0, 0.92, 0.7);
        c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        c = min(c, 1.0);
        // Cool olive in the shade, butter yellow in the sun.
        float light = dot(c, vec3(0.3, 0.59, 0.11));
        float leaf = max(0.0, c.g - max(c.r, c.b)); // only green things have any
        c += leaf * vec3(0.62 * smoothstep(0.1, 0.6, light) + 0.12, -0.04, 0.1);
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.3);
        c *= mix(vec3(0.84, 0.96, 0.95), vec3(1.05, 1.02, 0.9), smoothstep(0.12, 0.7, light));
        // The last lap: the sun gets low and everything goes to honey.
        vec3 late = c * mix(vec3(0.66, 0.74, 0.8), vec3(1.14, 0.95, 0.66), smoothstep(0.2, 0.75, light));
        c = mix(c, late, gold);
        if (steps > 0.0) c = floor(c * steps + 0.5 + bayer(spot) * 0.8) / steps;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  private readonly wall = new THREE.Mesh(new THREE.BufferGeometry(), this.paint);
  private readonly flat = new THREE.Camera();

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    // One triangle, big enough to cover the lot.
    this.wall.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.wall.frustumCulled = false;
    renderer.info.autoReset = false; // or the second pass would wipe the first one's count
  }

  /** `sharpness` is only for smooth: the others already draw next to nothing. */
  resize(width: number, height: number, grain: Grain, sharpness: number): void {
    const rows = GRAINS[grain];
    // Whole blocks of real pixels, so every one comes out the same size.
    const block = rows && Math.max(1, Math.round((Math.min(width, height) * devicePixelRatio) / rows));
    this.renderer.setPixelRatio(block ? devicePixelRatio / block : sharpness);
    this.renderer.setSize(width, height, false);
    const canvas = this.renderer.domElement;
    canvas.style.imageRendering = block > 1 ? "pixelated" : "auto";
    this.small.setSize(canvas.width, canvas.height);
    this.paint.uniforms.steps!.value = block > 1 ? 40 : 0;
  }

  /** `gold` is how late in the day it is, 0 to 1. */
  draw(scene: THREE.Scene, camera: THREE.Camera, gold: number): void {
    const { renderer } = this;
    this.paint.uniforms.gold!.value = gold;
    renderer.info.reset();
    renderer.setRenderTarget(this.small);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(this.wall, this.flat);
  }
}
