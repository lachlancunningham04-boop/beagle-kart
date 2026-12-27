// What time it is. The race starts in the afternoon and finishes at night, unless the button on the
// Controls card says otherwise. It only changes how things look, so mates never have to agree on it.

import * as THREE from "three";
import type { Look } from "./looks";

const HOURS = ["day to night", "always day", "always night"] as const;
export type Hours = (typeof HOURS)[number];

const KEY = "beagle-kart:hours";

/** Shared by everything that shows it: `dusk` runs from 0 in daylight to 1 at night. */
export const hour = { dusk: { value: 0 }, gold: { value: 0 } };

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

/** How golden and how dark it should be, `done` of the way through the race. */
export function timeOf(done: number, hours: Hours): { gold: number; dusk: number } {
  if (hours === "always day") return { gold: 0, dusk: 0 };
  if (hours === "always night") return { gold: 0, dusk: 1 };
  const dusk = smoothstep(done, 0.5, 0.7);
  return { gold: smoothstep(done, 0.28, 0.46) * (1 - dusk), dusk };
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
  const day = mood(look.haze, frosty ? "#bcdcff" : "#cfe4ff", look.bounce, 1.55, frosty ? "#f2f6ff" : "#ffedc4", frosty ? 2.9 : 3.7);
  const evening = mood(frosty ? "#e3bfdc" : "#f6c68e", frosty ? "#c9c2ff" : "#d8d0ee", look.bounce, 1.35, frosty ? "#ffc4d2" : "#ffbf78", 3.2);
  const night = mood(nightAir(look.cold), "#7f9cf2", "#39457f", 0.95, "#a9c4ff", 0.85);
  const set = () => {
    const [gold, dusk] = [hour.gold.value, hour.dusk.value];
    const blend = (from: THREE.Color, late: THREE.Color, dark: THREE.Color, into: THREE.Color) => into.copy(from).lerp(late, gold).lerp(dark, dusk);
    const amount = (from: number, late: number, dark: number) => from + (late - from) * gold * (1 - dusk) + (dark - from) * dusk;
    blend(day.haze, evening.haze, night.haze, fog.color);
    blend(day.above, evening.above, night.above, sky.color);
    blend(day.below, evening.below, night.below, sky.groundColor);
    blend(day.beam, evening.beam, night.beam, sun.color);
    sky.intensity = amount(day.soft, evening.soft, night.soft);
    sun.intensity = amount(day.hard, evening.hard, night.hard);
  };
  set();
  return {
    /** Eases towards a time of day: a moment for a new race, but never a jump. */
    drift(to: { gold: number; dusk: number }, dt: number): void {
      const ease = Math.min(1, dt * 1.5);
      for (const key of ["gold", "dusk"] as const) hour[key].value += (to[key] - hour[key].value) * ease;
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
