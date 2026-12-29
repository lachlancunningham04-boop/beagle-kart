// How the finished picture looks: the scene is drawn a bit smaller than the screen, bright things are
// given a soft glow, the colours are tuned for a late summer afternoon or a frosty one, and the browser
// blows it back up, which it does for nothing.

import * as THREE from "three";
import { hour } from "./hours";
import { air } from "./weather";

/** Rows down the short side of the screen. Sharp uses every pixel it can; chunky keeps hard square ones. */
export const GRAINS = { soft: 600, sharp: 0, chunky: 256 } as const;
export type Grain = keyof typeof GRAINS;

const KEY = "beagle-kart:view"; // it was "picture" when everyone's was chunky
const names = Object.keys(GRAINS) as Grain[];

export function savedGrain(): Grain {
  try {
    const kept = localStorage.getItem(KEY) as Grain;
    if (names.includes(kept)) return kept;
  } catch {
    // Private window: start with the usual.
  }
  return "soft";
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

const COVER = "varying vec2 vAt; void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }";

/** One step of the glow: a shader that reads a picture and writes a quarter-size one. */
const step = (from: THREE.WebGLRenderTarget, along: [number, number], sum: string) =>
  new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { from: { value: from.texture }, along: { value: new THREE.Vector2(...along) } },
    vertexShader: COVER,
    fragmentShader: `
      uniform sampler2D from;
      uniform vec2 along;
      varying vec2 vAt;
      vec3 at(vec2 off) { return texture2D(from, vAt + off / vec2(textureSize(from, 0))).rgb; }
      void main() { ${sum} }`,
  });

const BLUR = `
  gl_FragColor = vec4(at(vec2(0)) * 0.196 + (at(along * 1.41) + at(-along * 1.41)) * 0.297 + (at(along * 3.29) + at(-along * 3.29)) * 0.0945 + (at(along * 5.18) + at(-along * 5.18)) * 0.0104, 1.0);`;

export class Picture {
  private readonly glow = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false })) as [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private readonly small = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  private readonly steps = [
    // Shrink it, keeping mostly what is bright. The sun is held back, or it would wash out everything.
    { into: this.glow[0], wall: step(this.small, [1, 1], `
      vec3 c = min((at(vec2(-1, -1)) + at(vec2(1, -1)) + at(vec2(-1, 1)) + at(vec2(1, 1))) * 0.25, 2.0);
      gl_FragColor = vec4(c * (0.06 + 0.94 * smoothstep(0.55, 1.15, max(c.r, max(c.g, c.b)))), 1.0);`) },
    { into: this.glow[1], wall: step(this.glow[0], [1, 0], BLUR) },
    { into: this.glow[0], wall: step(this.glow[1], [0, 1], BLUR) },
    { into: this.glow[1], wall: step(this.glow[0], [2.4, 0], BLUR) },
    { into: this.glow[0], wall: step(this.glow[1], [0, 2.4], BLUR) },
  ];
  private readonly paint = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { seen: { value: this.small.texture }, glow: { value: this.glow[0].texture }, gold: hour.gold, dusk: hour.dusk, dawn: hour.dawn, chill: { value: 0 }, steps: { value: 0 }, rush: { value: 0 }, ...air },
    vertexShader: COVER,
    fragmentShader: `
      uniform sampler2D seen, glow;
      uniform float gold, dusk, dawn, chill, steps, rush, cover, gloom, rain, dust, white, flash, time;
      vec3 at(vec2 spot) { return texture2D(seen, spot / vec2(textureSize(seen, 0))).rgb; }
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
        vec2 spot = gl_FragCoord.xy;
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
          spot -= out_ / round_ * drop * size.y * 0.07;
        }
        // Hard edges are kept for chunky; the rest is a touch out of focus.
        vec3 c = steps > 0.0 ? at(spot) : (at(spot) * 4.0 + at(spot + vec2(0.75, 0.25)) + at(spot + vec2(-0.25, 0.75)) + at(spot + vec2(-0.75, -0.25)) + at(spot + vec2(0.25, -0.75))) / 8.0;
        // Going fast smears the edges outwards a little. Nothing in the middle ever moves.
        float smear = rush * smoothstep(0.62, 1.15, edge);
        if (smear > 0.01) {
          vec2 pull = off * size * 0.5 * 0.022 * smear;
          c = (c + at(spot - pull * 0.33) + at(spot - pull * 0.66) + at(spot - pull)) * 0.25;
        }
        vec3 spill = texture2D(glow, spot / size).rgb;
        c += spill * mix(0.17, 0.5, dusk) * mix(vec3(1.0, 0.95, 0.84), vec3(0.84, 0.94, 1.0), max(cold, dusk * 0.6)) * (1.0 - 0.6 * min(c, 1.0));
        c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        c = min(c, 1.0);
        float light = dot(c, vec3(0.3, 0.59, 0.11));
        float leaf = max(0.0, c.g - max(c.r, c.b)); // only green things have any
        float sunny = smoothstep(0.12, 0.7, light);
        // Somewhere warm: a little blue in the shade, a little butter in the sun.
        vec3 warm = c + leaf * (1.0 - dusk) * vec3(0.3 * smoothstep(0.1, 0.6, light), 0.0, -0.04);
        warm = mix(warm, warm * warm * (3.0 - 2.0 * warm), 0.28);
        warm *= mix(mix(vec3(0.95, 0.97, 1.05), vec3(1.03, 1.01, 0.96), sunny), vec3(1.0), dusk);
        // Somewhere cold is the other way round: deep blue in the shade, ice white in the sun, the greens gone to pine.
        vec3 icy = mix(c, vec3(light), 0.3 * (1.0 - dusk)) + leaf * vec3(-0.1, -0.12, 0.2);
        icy = mix(icy, icy * icy * (3.0 - 2.0 * icy), 0.26);
        icy *= mix(mix(vec3(0.82, 0.94, 1.14), vec3(0.95, 1.02, 1.1), sunny), vec3(0.92, 1.0, 1.08), dusk);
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
        c *= mix(vec3(1.0), vec3(1.0, 0.86, 0.62), smoothstep(0.7, 1.3, edge) * 0.25 * (1.0 - cold) * (1.0 - 0.6 * dusk) * (1.0 - cover * (1.0 - dust)));
        c = mix(c, mix(vec3(0.88, 0.95, 1.0), vec3(0.36, 0.5, 0.82), dusk), frost * 0.5);
        c += drop * 0.07;
        c += (1.0 - c) * vec3(0.7, 0.76, 1.0) * flash * 0.1;
        if (steps > 0.0) c = floor(c * steps + 0.5 + bayer(ivec2(gl_FragCoord.xy)) * 0.8) / steps;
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

  /** `sharpness` is 1 for all the rows it wants, and less for a phone that can't keep up. */
  resize(width: number, height: number, grain: Grain, sharpness: number): void {
    const short = Math.min(width, height);
    // Whole blocks of real pixels for chunky, so every one comes out the same size.
    const block = grain === "chunky" ? Math.max(1, Math.round((short * devicePixelRatio) / GRAINS.chunky)) : 0;
    const most = Math.min(devicePixelRatio, 2);
    this.renderer.setPixelRatio(block ? devicePixelRatio / block : Math.min(most, grain === "soft" ? GRAINS.soft / short : most) * sharpness);
    this.renderer.setSize(width, height, false);
    const canvas = this.renderer.domElement;
    canvas.style.imageRendering = block > 1 ? "pixelated" : "auto";
    this.small.setSize(canvas.width, canvas.height);
    for (const one of this.glow) one.setSize(Math.ceil(canvas.width / 4), Math.ceil(canvas.height / 4));
    this.paint.uniforms.steps!.value = block > 1 ? 40 : 0;
  }

  /** `rush` smears the edges, from 0 for not at all to 1 on a boost. */
  draw(scene: THREE.Scene, camera: THREE.Camera, rush = 0): void {
    this.paint.uniforms.rush!.value = this.paint.uniforms.steps!.value ? 0 : rush;
    const { renderer } = this;
    renderer.info.reset();
    renderer.setRenderTarget(this.small);
    renderer.render(scene, camera);
    for (const { into, wall } of this.steps) {
      this.wall.material = wall;
      renderer.setRenderTarget(into);
      renderer.render(this.wall, this.flat);
    }
    this.wall.material = this.paint;
    renderer.setRenderTarget(null);
    renderer.render(this.wall, this.flat);
  }
}
