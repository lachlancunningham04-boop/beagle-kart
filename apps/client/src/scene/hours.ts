// What time it is. Each race has its own idea (events.ts), and most others start in the afternoon and
// finish at night, unless the button on the Controls card says otherwise. The weather (weather.ts) goes on top. It only changes how things look, so mates never have to agree on it.

import * as THREE from "three";
import type { Look } from "./looks";
import { sun as shining } from "./sun";
import { air } from "./weather";

// Far things go pale and blue long before they disappear, even on a clear day.
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace(
  "float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );",
  "float fogFactor = max(smoothstep(fogNear, fogFar, vFogDepth), 0.34 * (1.0 - exp(-max(vFogDepth - 25.0, 0.0) / 170.0)));",
);

// Three softens shadows with a different scatter for every pixel, which shows up as a weave. The same one everywhere is clean.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replaceAll("interleavedGradientNoise( gl_FragCoord.xy )", "0.1");

const USUAL = "as it comes";
const HOURS = [USUAL, "day to night", "night to day", "sunrise", "daytime", "sunset", "night"] as const;
export type Hours = (typeof HOURS)[number];

const KEY = "beagle-kart:hours";

/**
 * Shared by everything that shows it. `dusk` runs from 0 in daylight to 1 at night, `gold` is a low sun, and
 * `dawn` says whether it is coming up or going down. `lamps` is how far on the lights are: storms count too.
 */
export const hour = { dusk: { value: 0 }, gold: { value: 0 }, dawn: { value: 0 }, lamps: { value: 0 } };

export interface Light {
  gold: number;
  dusk: number;
  dawn: number;
}

export function savedHours(): Hours {
  try {
    const kept = localStorage.getItem(KEY) as Hours;
    if (HOURS.includes(kept)) return kept;
  } catch {
    // Private window: start with the usual.
  }
  return HOURS[0];
}

export function nextHours(hours: Hours): Hours {
  const next = HOURS[(HOURS.indexOf(hours) + 1) % HOURS.length]!;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // It just won't be remembered.
  }
  return next;
}

const { smoothstep } = THREE.MathUtils;

const HELD: Partial<Record<Hours, Light>> = {
  sunrise: { gold: 1, dusk: 0.08, dawn: 1 },
  daytime: { gold: 0, dusk: 0, dawn: 0 },
  sunset: { gold: 1, dusk: 0.14, dawn: 0 },
  night: { gold: 0, dusk: 1, dawn: 0 },
};

/** How golden and how dark it should be, `done` of the way through the race. `usual` is what this race does if nobody's picked. */
export function timeOf(done: number, hours: Hours, usual: Hours = "day to night"): Light {
  const now = hours === USUAL ? usual : hours;
  const held = HELD[now];
  if (held) return held;
  if (now === "night to day") {
    const dusk = 1 - smoothstep(done, 0.28, 0.5);
    return { gold: smoothstep(done, 0.28, 0.46) * (1 - smoothstep(done, 0.62, 0.84)), dusk, dawn: 1 };
  }
  const dusk = smoothstep(done, 0.5, 0.7);
  return { gold: smoothstep(done, 0.28, 0.46) * (1 - dusk), dusk, dawn: 0 };
}

/** The air a long way off at night, which is also what far away things fade into. */
export const nightAir = (cold: number) => new THREE.Color("#22306c").lerp(new THREE.Color("#33508c"), cold);

interface Mood {
  haze: THREE.Color;
  above: THREE.Color; // light off the sky
  below: THREE.Color; // and off the ground
  soft: number; // how much of those two
  beam: THREE.Color; // sunlight, or moonlight
  hard: number;
}

const mood = (haze: THREE.ColorRepresentation, above: string, below: string, soft: number, beam: string, hard: number): Mood => ({
  haze: new THREE.Color(haze),
  above: new THREE.Color(above),
  below: new THREE.Color(below),
  soft,
  beam: new THREE.Color(beam),
  hard,
});

/** Moves the lights and the haze through the day. The moon shines from where the sun was, so the shadows stay put. */
export function lighting(fog: THREE.Fog, sky: THREE.HemisphereLight, sun: THREE.DirectionalLight, look: Look) {
  const frosty = look.cold > 0.5;
  // What comes back up is the colour of the ground with the sun on it, and warm wherever it isn't snow.
  const bounce = frosty ? look.bounce : `#${new THREE.Color(look.bounce).lerp(new THREE.Color("#ffb873"), 0.45).getHexString()}`;
  const day = mood(look.haze, frosty ? "#bcdcff" : "#a6cdff", bounce, 1.95, frosty ? "#f2f6ff" : "#fff1d2", frosty ? 2.5 : 3.1);
  const evening = mood(frosty ? "#e3bfdc" : "#f8b888", frosty ? "#c9c2ff" : "#c3b8f2", bounce, 1.85, frosty ? "#ffc4d2" : "#ffb068", 2.7);
  const morning = mood("#fbd8d2", "#b9c8ff", bounce, 1.9, "#ffd3b8", 2.3);
  const night = mood(nightAir(look.cold), "#8aa2ff", "#4b569c", 1.9, "#b4ccff", 1.05);
  const [cloudy, stormy, dusty, blind] = ["#b9c5d3", "#5d6b84", "#e0935c", "#dbe4ea"].map((c) => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color];
  const low = new THREE.Color();
  const grey = new THREE.Color();
  const set = () => {
    const [gold, dusk, dawn] = [hour.gold.value, hour.dusk.value, hour.dawn.value];
    const blend = (from: THREE.Color, late: THREE.Color, early: THREE.Color, dark: THREE.Color, into: THREE.Color) =>
      into.copy(from).lerp(low.copy(late).lerp(early, dawn), gold).lerp(dark, dusk);
    const amount = (key: "soft" | "hard") => {
      const late = evening[key] + (morning[key] - evening[key]) * dawn;
      return day[key] + (late - day[key]) * gold * (1 - dusk) + (night[key] - day[key]) * dusk;
    };
    blend(day.haze, evening.haze, morning.haze, night.haze, fog.color);
    blend(day.above, evening.above, morning.above, night.above, sky.color);
    blend(day.below, evening.below, morning.below, night.below, sky.groundColor);
    blend(day.beam, evening.beam, morning.beam, night.beam, sun.color);
    sky.intensity = amount("soft");
    sun.intensity = amount("hard");

    // Then the weather: cloud takes the sun away and leaves everything the same flat grey.
    const { cover, gloom, murk, dust, flash } = air;
    grey.copy(cloudy).lerp(blind, murk.value * (1 - gloom.value)).lerp(stormy, gloom.value).lerp(dusty, dust.value);
    grey.lerp(low.copy(grey).multiply(fog.color), gold * 0.8).lerp(low.copy(night.haze).multiplyScalar(0.75), dusk * 0.92);
    fog.color.lerp(grey, cover.value * 0.92);
    sky.color.lerp(grey, cover.value * 0.35);
    sky.intensity *= 1 + cover.value * 0.35 - gloom.value * 0.55 * (1 - dusk);
    sky.intensity += flash.value;
    sun.intensity *= 1 - cover.value * (0.72 + 0.2 * gloom.value) * (1 - 0.5 * dusk);
    // The bit of cloud that covers for the sun moving, see sun.ts.
    sun.intensity *= 1 - 0.4 * shining.cloud.value;
    sun.shadow.intensity = 0.78 * (1 - 0.9 * shining.cloud.value);
    fog.near = 55 - 51 * murk.value;
    fog.far = 700 - 540 * Math.sqrt(murk.value);
    air.far.value.copy(fog.color);
    hour.lamps.value = Math.max(dusk, smoothstep(gloom.value, 0.4, 1) * 0.55, dust.value * 0.5);
  };
  set();
  return {
    /** Eases towards a time of day: a moment for a new race, but never a jump. */
    drift(to: Light, dt: number): void {
      const ease = Math.min(1, dt * 1.5);
      for (const key of ["gold", "dusk", "dawn"] as const) hour[key].value += (to[key] - hour[key].value) * ease;
      set();
    },
  };
}

/** For a shader that takes no notice of the lights: what to multiply its colour by. */
export const MOONLIT = "mix(vec3(1.0), vec3(0.09, 0.13, 0.32), dusk)";

/** Makes one of three's own unlit materials go dark with everything else. */
export function dimmed<M extends THREE.Material>(material: M): M {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.dusk = hour.dusk;
    shader.fragmentShader = `uniform float dusk;\n${shader.fragmentShader}`.replace("#include <color_fragment>", `#include <color_fragment>\ndiffuseColor.rgb *= ${MOONLIT};`);
  };
  return material;
}
