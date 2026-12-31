// Racing along the sand: waves that run up over the edge of the track and drain away again, and what
// people have stuck in the ground along it.

import * as THREE from "three";
import type { Road } from "@beagle/kart";
import type { TownFile } from "@beagle/town";
import { hour, MOONLIT } from "./hours";
import { PAINT, type Batch } from "./kit";
import { Drum } from "./lowpoly";
import { ground, rise } from "./relief";
import type { Bay } from "./street";
import { surfboard } from "./town";

const REACH = 4.2; // metres of track the biggest waves get over
const OUT = [-REACH - 1, -REACH, -2, 0, 2.5, 5, 8, 11]; // off the edge of the road, where the picture of it bends
const STEP = 2;

/** Whether it's sand under you there. */
export const onSand = ({ surfaces }: Pick<TownFile, "surfaces">) => (s: number) => surfaces?.some(([from, to, of]) => of === "sand" && s >= from && s < to) ?? false;

/** How far up over the edge of the track the water is, in metres. The shader has the same sum in it. */
const reachOf = (s: number, time: number) => -1.4 + 3 * Math.sin(time * 0.62 + s * 0.012) + 1.1 * Math.sin(time * 0.37 + s * 0.045);

export interface Surf {
  mesh: THREE.Mesh;
  update(time: number): void;
  /** Whether that's in the water at the moment. */
  over(x: number, y: number, near: number): boolean;
}

/** Thin sheets of water sliding up the beach and back. Null where the race never gets near any. */
export function waves(road: Road, file: TownFile, bay: Bay): Surf | null {
  const sand = onSand(file);
  const [positions, up, index]: [number[], number[], number[]] = [[], [], []];
  for (const side of [1, -1] as const) {
    let row = -1; // where the last lot of corners starts
    for (let s = 0; s <= road.length; s += STEP) {
      const at = road.wrap(Math.min(s, road.length - 0.01));
      if (!sand(at) || !bay(at, side) || road.at(at).width < 9) {
        row = -1;
        continue;
      }
      const now = positions.length / 3;
      for (const out of OUT) {
        const p = road.edge(at, side, out);
        positions.push(p.x, out < 0.1 ? rise(at) + 0.045 : Math.min(rise(at) + 0.05, ground(p.x, p.y) + 0.07), -p.y);
        up.push(out, s);
      }
      if (row >= 0) {
        for (let k = 0; k < OUT.length - 1; k++) {
          const [a, b, c, d] = [row + k, row + k + 1, now + k, now + k + 1];
          index.push(...(side > 0 ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
        }
      }
      row = now;
    }
  }
  if (!index.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("up", new THREE.Float32BufferAttribute(up, 2));
  geo.setIndex(index);
  const material = new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), time: { value: 0 }, dusk: hour.dusk },
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    vertexShader: /* glsl */ `
      attribute vec2 up;
      varying vec2 vUp;
      #include <fog_pars_vertex>
      void main() {
        vUp = up;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float time, dusk;
      varying vec2 vUp;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        float s = vUp.y;
        float reach = -1.4 + 3.0 * sin(time * 0.62 + s * 0.012) + 1.1 * sin(time * 0.37 + s * 0.045);
        // Every wave comes up in scallops.
        reach += abs(sin(s * 0.21 + 0.4)) * 0.8 + abs(sin(s * 0.083)) * 0.9 - 0.8;
        float in_ = vUp.x + reach; // metres behind the front of it
        float lace = sin(s * 1.7 + vUp.x * 2.3 + time) * sin(s * 0.9 - vUp.x * 3.1 - time * 0.7);
        float front = smoothstep(0.0, 0.08, in_) * (1.0 - smoothstep(0.35, 0.6, in_ + lace * 0.12));
        float froth = smoothstep(0.55, 0.75, lace) * smoothstep(0.0, 0.3, in_) * (1.0 - smoothstep(1.5, 4.0, in_)) * 0.7;
        float sheet = smoothstep(0.0, 0.3, in_) * 0.42;
        // The sand stays dark for a bit after it's gone.
        float damp = smoothstep(-4.4, -3.2, vUp.x) * 0.16;
        float white = max(front, froth);
        vec3 colour = mix(mix(vec3(0.42, 0.33, 0.22), vec3(0.5, 0.88, 0.86), step(0.01, sheet)), vec3(1.0), white);
        float alpha = max(max(white * 0.95, sheet), damp) * (1.0 - smoothstep(8.5, 11.0, vUp.x));
        gl_FragColor = vec4(colour * ${MOONLIT}, alpha);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const now = material.uniforms.time as { value: number };
  const mesh = new THREE.Mesh(geo, material);
  mesh.renderOrder = 1; // over the soft edges of the track
  return {
    mesh,
    update: (time) => void (now.value = time),
    over(x, y, near) {
      if (!sand(near)) return false;
      const { s, lateral } = road.locate(x, y, near);
      return bay(s, lateral > 0 ? 1 : -1) && Math.abs(lateral) - road.at(s).width / 2 + reachOf(s, now.value) > 0;
    },
  };
}

/** A tall flag bent over by the wind, the sort they put out at anything on a beach. */
export function feather(b: Batch, paint: string, other: string): void {
  b.add(new Drum(0.03, 0.06, 3.6, 5), PAINT.white, { at: [0, 1.75, 0] });
  for (const [i, wide] of [0.5, 0.66, 0.72, 0.66, 0.5].entries()) b.box(wide, 0.52, 0.03, i === 1 || i === 3 ? other : paint, { at: [wide / 2 + 0.03, 1.35 + i * 0.5, 0], turn: [0, 0.12, 0] });
}

/** Lifesavers swim between these. */
export function patrol(b: Batch): void {
  b.add(new Drum(0.035, 0.05, 2.6, 5), PAINT.white, { at: [0, 1.25, 0] });
  for (const [y, paint] of [[2.25, PAINT.red], [1.85, PAINT.mustard]] as const) b.box(0.95, 0.41, 0.03, paint, { at: [0.5, y, 0], turn: [0, 0.15, 0] });
}

/** Boards stood on end in a row, which is what goes round the outside of a bend down here. */
export function rack(b: Batch, n: number, [one, two]: readonly [string, string]): void {
  const paints = [one, PAINT.teal, PAINT.mustard, PAINT.pink, two, PAINT.blue];
  b.within({ turn: [0, 0, ((n * 7) % 5) * 0.05 - 0.1], scale: 1.15 }, () => surfboard(b, paints[n % 6]!, n % 6 === 4 ? one : PAINT.white));
}
