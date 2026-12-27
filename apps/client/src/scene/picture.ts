// How the finished picture looks: the scene is drawn small, given the colours of a late summer
// afternoon or a frosty one, and blown back up in square blocks. The blowing up is left to the browser, which
// does it for nothing, so a phone only ever draws a few hundred rows.

import * as THREE from "three";
import { hour } from "./hours";
import { air } from "./weather";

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
    uniforms: { seen: { value: this.small.texture }, gold: hour.gold, dusk: hour.dusk, dawn: hour.dawn, chill: { value: 0 }, steps: { value: 0 }, ...air },
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `
      uniform sampler2D seen;
      uniform float gold, dusk, dawn, chill, steps, cover, gloom, rain, dust, white, flash, time;
      vec3 at(ivec2 spot) { return texelFetch(seen, clamp(spot, ivec2(0), textureSize(seen, 0) - 1), 0).rgb; }
      vec3 glare(ivec2 spot) { return max(min(at(spot), 1.5) - 0.8, 0.0); }
      float bayer(ivec2 p) {
        int x = p.x & 3, y = p.y & 3, m = x ^ y;
        return (float(((m & 1) << 3) | ((y & 1) << 2) | (m & 2) | ((y & 2) >> 1)) + 0.5) / 16.0 - 0.5;
      }
      float luck(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float patchy(vec2 p) {
        vec2 i = floor(p), f = smoothstep(0.0, 1.0, fract(p));
        return mix(mix(luck(i), luck(i + vec2(1, 0)), f.x), mix(luck(i + vec2(0, 1)), luck(i + 1.0), f.x), f.y);
      }
      void main() {
        ivec2 spot = ivec2(gl_FragCoord.xy);
        float cold = max(chill, white * 0.7); // it can snow anywhere
        vec2 size = vec2(textureSize(seen, 0));
        vec2 off = gl_FragCoord.xy / size * 2.0 - 1.0;
        float edge = length(off * vec2(0.86, 0.8));
        vec2 grown = gl_FragCoord.xy / min(size.x, size.y);
        // Drops on the lens, bending what's behind them. They keep off the middle too.
        float drop = 0.0;
        if (rain > 0.01 && edge > 0.5) {
          vec2 grid = grown * 8.0, cell = floor(grid);
          float beat = time * 0.35 + luck(cell) * 7.0, t = fract(beat), go = floor(beat) * 3.0;
          vec2 out_ = grid - cell - vec2(0.3 + 0.4 * luck(cell + go), 0.62 - 0.24 * t * t);
          float round_ = 0.1 + 0.13 * luck(cell + go + 1.0);
          drop = step(length(out_ * vec2(1.0, 0.85)), round_) * step(luck(cell + go + 2.0), rain * 0.5) * step(t, 0.85) * step(0.6, edge);
          spot = clamp(spot - ivec2(out_ / round_ * drop * size.y * 0.07), ivec2(0), ivec2(size) - 1);
        }
        vec3 c = at(spot);
        // Bright things spill a little light over whatever is next to them.
        vec3 spill = vec3(0.0);
        int r = max(2, textureSize(seen, 0).y / 110);
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) if (i != 0 || j != 0) spill += glare(spot + ivec2(i, j) * r) + glare(spot + ivec2(i, j) * r * 2) * 0.6;
        c += spill * mix(0.07, 0.13, dusk) * mix(vec3(1.0, 0.92, 0.7), vec3(0.8, 0.92, 1.0), cold);
        c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        c = min(c, 1.0);
        float light = dot(c, vec3(0.3, 0.59, 0.11));
        float leaf = max(0.0, c.g - max(c.r, c.b)); // only green things have any
        float sunny = smoothstep(0.12, 0.7, light);
        // Somewhere warm: cool olive in the shade, butter yellow in the sun.
        vec3 warm = c + leaf * (1.0 - dusk) * vec3(0.62 * smoothstep(0.1, 0.6, light) + 0.12, -0.04, 0.1);
        warm = mix(warm, warm * warm * (3.0 - 2.0 * warm), 0.3);
        warm *= mix(mix(vec3(0.84, 0.96, 0.95), vec3(1.05, 1.02, 0.9), sunny), vec3(1.0), dusk);
        // Somewhere cold is the other way round: deep blue in the shade, ice white in the sun, the greens gone to pine.
        vec3 icy = mix(c, vec3(light), 0.3 * (1.0 - dusk)) + leaf * vec3(-0.1, -0.12, 0.2);
        icy = mix(icy, icy * icy * (3.0 - 2.0 * icy), 0.3);
        icy *= mix(mix(vec3(0.68, 0.88, 1.22), vec3(0.95, 1.02, 1.1), sunny), vec3(0.92, 1.0, 1.08), dusk);
        c = mix(warm, icy, cold);
        // Bad weather takes the colour out, except dust, which puts its own in.
        c = mix(c, light * vec3(0.88, 0.98, 1.1), (cover * 0.2 + gloom * 0.25) * (1.0 - dust));
        c *= mix(vec3(1.0), vec3(1.08, 0.9, 0.7), dust);
        // Late in the day the sun gets low. Warm towns go to honey, cold ones to pink and lilac.
        float low = smoothstep(0.2, 0.75, light);
        c = mix(c, c * mix(mix(vec3(0.66, 0.74, 0.8), vec3(1.14, 0.95, 0.66), low), mix(vec3(0.68, 0.68, 0.98), vec3(1.12, 0.88, 0.96), low), max(cold, dawn * 0.75)), gold * (1.0 - 0.6 * cover));
        // Round the edges, a haze of heat or a rim of frost. The middle stays clear to drive by.
        float rime = patchy(grown * 11.0) * 0.5 + patchy(grown * 29.0) * 0.32 + patchy(grown * 73.0) * 0.18;
        float frost = smoothstep(0.72, 1.18, edge + (rime - 0.5) * 0.5) * cold;
        c *= mix(vec3(1.0), vec3(1.0, 0.86, 0.62), smoothstep(0.6, 1.25, edge) * 0.6 * (1.0 - cold) * (1.0 - 0.6 * dusk) * (1.0 - cover * (1.0 - dust)));
        c = mix(c, mix(vec3(0.88, 0.95, 1.0), vec3(0.36, 0.5, 0.82), dusk), frost * 0.9);
        c += drop * 0.07;
        c += (1.0 - c) * vec3(0.7, 0.76, 1.0) * flash * 0.1;
        if (steps > 0.0) c = floor(c * steps + 0.5 + bayer(spot) * 0.8) / steps;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  private readonly wall = new THREE.Mesh(new THREE.BufferGeometry(), this.paint);
  private readonly flat = new THREE.Camera();

  /** `cold` is 0 for somewhere warm and 1 for somewhere that snows. */
  constructor(private readonly renderer: THREE.WebGLRenderer, cold: number) {
    this.paint.uniforms.chill!.value = cold;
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

  draw(scene: THREE.Scene, camera: THREE.Camera): void {
    const { renderer } = this;
    renderer.info.reset();
    renderer.setRenderTarget(this.small);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(this.wall, this.flat);
  }
}
