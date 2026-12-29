// The weather. Every kind is a handful of numbers, shared with whatever draws them: the sky, the
// road, the roofs, the sea and the finished picture. It only changes how things look and sound.

import * as THREE from "three";
import type { Look } from "./looks";
import { shaded } from "./shade";

export const SKIES = ["sunny", "cloudy", "rain", "storm", "fog", "snow", "snowstorm", "dust storm"] as const;
export type Weather = (typeof SKIES)[number];

const USUAL = "as it comes";
export type Choice = typeof USUAL | Weather;

/** Only what the place really gets: no snow in Madrid, even if you last asked for it in Banff. */
const choices = ({ weather }: Pick<Look, "weather">): Choice[] => [USUAL, ...SKIES.filter((s) => weather.includes(s))];

const KEY = "beagle-kart:weather";

/** All from 0 to 1. */
interface Air {
  cover: number; // cloud
  gloom: number; // how dark that cloud is
  rain: number;
  snow: number; // in the air
  dust: number;
  murk: number; // how close in you stop seeing
  gale: number;
  wet: number; // on the ground
  white: number; // and snow on it
}

const CLEAR: Air = { cover: 0, gloom: 0, rain: 0, snow: 0, dust: 0, murk: 0, gale: 0, wet: 0, white: 0 };

const KINDS: Record<Weather, Air> = {
  sunny: CLEAR,
  cloudy: { ...CLEAR, cover: 0.85, gloom: 0.12, gale: 0.2 },
  rain: { ...CLEAR, cover: 1, gloom: 0.45, rain: 0.5, murk: 0.3, gale: 0.25, wet: 1 },
  storm: { ...CLEAR, cover: 1, gloom: 1, rain: 1, murk: 0.4, gale: 0.8, wet: 1 },
  fog: { ...CLEAR, cover: 0.8, gloom: 0.05, murk: 1, wet: 0.25 },
  snow: { ...CLEAR, cover: 0.55, gloom: 0.05, snow: 0.2, murk: 0.2, gale: 0.1, white: 0.6 },
  snowstorm: { ...CLEAR, cover: 1, gloom: 0.3, snow: 1, murk: 0.8, gale: 1, white: 1 },
  "dust storm": { ...CLEAR, cover: 0.9, gloom: 0.2, dust: 1, murk: 0.8, gale: 1 },
};

const names = Object.keys(CLEAR) as Array<keyof Air>;

/** What the shaders read. */
export const air = {
  ...(Object.fromEntries(names.map((n) => [n, { value: 0 }])) as Record<keyof Air, { value: number }>),
  flash: { value: 0 }, // lightning
  bolt: { value: 0 }, // which way it came down
  time: { value: 0 },
  far: { value: new THREE.Color() }, // what distant things fade into; hours.ts keeps it up to date
};

export function savedWeather(look: Look): Choice {
  try {
    const kept = localStorage.getItem(KEY) as Choice;
    if (choices(look).includes(kept)) return kept;
  } catch {
    // Private window: start with the usual.
  }
  return USUAL;
}

export function nextWeather(choice: Choice, look: Look): Choice {
  const list = choices(look);
  const next = list[(list.indexOf(choice) + 1) % list.length]!;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // It just won't be remembered.
  }
  return next;
}

/** What it starts as and what it turns into. The same `roll` always gives the same two, so mates get the same day. */
export function forecast({ weather }: Pick<Look, "weather">, roll: () => number): [Weather, Weather] {
  const pick = () => weather[Math.floor(roll() * weather.length)]!;
  return [pick(), pick()];
}

const { damp, smoothstep } = THREE.MathUtils;
const RISE = 0.08; // seconds: one soft bloom of light, never a flicker

export function weather(thunder: (away: number) => void) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let due = 3;
  let since = 9;
  let frozen = false;
  return {
    /** Holds a bolt in the sky, for a picture. */
    hold(bolt: boolean): void {
      frozen = bolt;
      since = 9;
    },
    /** Moves towards a kind of weather. A `rate` of Infinity gets there at once. */
    drift(kind: Weather, dt: number, rate: number): void {
      for (const name of names) {
        const to = KINDS[kind][name];
        // Rain stops sooner than the road dries, which is when you get the rainbow.
        const slow = (name === "wet" || name === "white") && to < air[name].value ? 0.25 : 1;
        air[name].value = rate === Infinity ? to : damp(air[name].value, to, rate * slow, dt);
      }
    },
    update(time: number, dt: number, camera: THREE.Camera): void {
      air.time.value = time;
      since += dt;
      if (air.gloom.value > 0.8 && (due -= dt) < 0) {
        due = 8 + Math.random() * 9;
        since = 0;
        const [x, z] = [camera.matrixWorld.elements[8]!, camera.matrixWorld.elements[10]!];
        air.bolt.value = Math.atan2(-x, -z) + (Math.random() - 0.5) * 1.1;
        thunder(0.5 + Math.random() * 1.8);
      }
      if (frozen) return void ((air.flash.value = 0.8), (air.bolt.value = Math.atan2(-camera.matrixWorld.elements[8]!, -camera.matrixWorld.elements[10]!) - 0.25));
      air.flash.value = calm.matches ? 0 : since < RISE ? since / RISE : Math.exp((RISE - since) * 3.5) * (1 - smoothstep(since, 1, 1.6));
    },
  };
}

/** Soft random blotches, for clouds and puddles. */
export const BLOTCH = /* glsl */ `
  float chanceAt(vec2 p) { p = fract(p * vec2(0.1031, 0.103)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
  float blotch(vec2 p) {
    vec2 i = floor(p), f = smoothstep(0.0, 1.0, fract(p));
    return mix(mix(chanceAt(i), chanceAt(i + vec2(1, 0)), f.x), mix(chanceAt(i + vec2(0, 1)), chanceAt(i + 1.0), f.x), f.y);
  }`;

/**
 * Lets the ground get wet and snowed on: darker, with the sky in the puddles and rings where the
 * drops land. `shine` is 1 for a road and less for grass.
 */
export function outdoors<M extends THREE.Material>(material: M, shine: number): M {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shaded(shader);
    const { wet, white, rain, time, far } = air;
    Object.assign(shader.uniforms, { wet, white, rain, now: time, far, shine: { value: shine } });
    shader.vertexShader = `varying vec3 vSpot;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
       #ifdef USE_INSTANCING
         vSpot = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
       #else
         vSpot = (modelMatrix * vec4(position, 1.0)).xyz;
       #endif`,
    );
    shader.fragmentShader = `uniform float wet, white, rain, now, shine;\nuniform vec3 far;\nvarying vec3 vSpot;\n${BLOTCH}\n${shader.fragmentShader}`
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
         float puddle = 0.0;
         if (wet + white > 0.01) {
           float lumps = blotch(vSpot.xz * 0.16) * 0.65 + blotch(vSpot.xz * 0.61) * 0.35;
           puddle = smoothstep(0.52, 0.6, lumps) * smoothstep(0.3, 0.9, wet);
           diffuseColor.rgb *= 1.0 - wet * (0.34 + 0.16 * puddle);
           // It settles thinly on a road, where the karts keep it moving, and thickly everywhere else.
           float settled = smoothstep(0.95, 0.35, lumps + 1.0 - white * mix(1.25, 0.72, shine));
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.92, 1.0), settled * mix(0.95, 0.6, shine));
         }`,
      )
      .replace(
        "#include <opaque_fragment>",
        `vec3 look = vSpot - cameraPosition;
         float away = length(look);
         float graze = pow(1.0 - abs(look.y) / away, 4.0);
         outgoingLight = mix(outgoingLight, far, shine * graze * 0.16); // a bit of a sheen, even dry
         if (wet > 0.01) {
           outgoingLight = mix(outgoingLight, far, wet * shine * (graze * 0.4 + puddle * (0.12 + graze * 0.4)));
           if (rain > 0.01 && away < 34.0) {
             vec2 at = vSpot.xz / 0.7, cell = floor(at);
             float beat = now * 1.7 + chanceAt(cell) * 9.0, t = fract(beat);
             vec2 go = cell + floor(beat) * 17.0;
             float ring = abs(distance(at, cell + 0.5 + (vec2(chanceAt(go), chanceAt(go + 5.0)) - 0.5) * 0.3) - t * 0.34);
             outgoingLight += far * (1.0 - smoothstep(0.03, 0.09, ring)) * (1.0 - t) * step(chanceAt(go + 9.0), rain * 0.8) * (0.2 + 0.4 * shine) * (1.0 - away / 34.0);
           }
         }
         #include <opaque_fragment>`,
      );
  };
  // Three tells materials apart by their code, and every one of these looks the same from outside.
  material.customProgramCacheKey = () => `outdoors ${before.toString()}`;
  return material;
}
