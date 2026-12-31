// The black marks tyres leave: sliding round a corner, spinning up on the line or going round in
// circles. One mesh for everybody's, and the oldest get painted over.

import type { KartState } from "@beagle/protocol";
import * as THREE from "three";
import { spinningUp } from "./kart";
import { toWorld } from "./kit";
import { beneath } from "./relief";
import { AXLES, TRACK } from "./ute";

const MOST = 700; // pieces of mark
const LONG = 0.5; // metres each
const WIDE = 0.14; // half of one
const LAST = 14; // seconds before it's gone
const TYRES = [TRACK, -TRACK];

export class Skids {
  readonly mesh: THREE.Mesh;
  private readonly position = new THREE.BufferAttribute(new Float32Array(MOST * 12), 3).setUsage(THREE.DynamicDrawUsage);
  private readonly born = new THREE.BufferAttribute(new Float32Array(MOST * 4).fill(-99), 1).setUsage(THREE.DynamicDrawUsage);
  private readonly now = { value: 0 };
  private readonly ends = new Map<string, Array<[THREE.Vector3, THREE.Vector3]>>();
  private next = 0;

  constructor() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", this.position);
    geo.setAttribute("born", this.born);
    geo.setIndex(Array.from({ length: MOST }, (_, i) => [0, 1, 2, 1, 3, 2].map((k) => i * 4 + k)).flat());
    this.mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
        uniforms: { now: this.now },
        vertexShader: /* glsl */ `
          attribute float born;
          uniform float now;
          varying float vInk;
          void main() {
            vInk = 0.6 * (1.0 - smoothstep(${(LAST * 0.4).toFixed(1)}, ${LAST.toFixed(1)}, now - born));
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          varying float vInk;
          void main() {
            if (vInk < 0.01) discard;
            gl_FragColor = vec4(0.10, 0.09, 0.13, vInk);
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
  }

  update(karts: KartState[], time: number): void {
    this.now.value = time;
    for (const kart of karts) this.follow(kart, time);
  }

  private follow(kart: KartState, time: number): void {
    const marking = kart.air <= 0 && kart.speed > 1.5 && (kart.driftDir !== 0 || spinningUp(kart));
    if (!marking) return void this.ends.delete(kart.id);
    const facing = kart.heading + kart.slip;
    const [c, s] = [Math.cos(facing), Math.sin(facing)];
    const [gx, gy] = [Math.sin(kart.heading) * WIDE, Math.cos(kart.heading) * WIDE];
    const up = beneath(kart) + 0.05;
    const now = TYRES.map((side): [THREE.Vector3, THREE.Vector3] => {
      const [x, y] = [kart.x + c * Math.min(...AXLES) - s * side, kart.y + s * Math.min(...AXLES) + c * side];
      return [toWorld(x - gx, y + gy, up), toWorld(x + gx, y - gy, up)];
    });
    const before = this.ends.get(kart.id);
    const moved = before ? before[0]![0].distanceTo(now[0]![0]) : 0;
    if (before && moved < LONG) return;
    this.ends.set(kart.id, now);
    if (!before || moved > 4) return; // it's been put back on the road
    now.forEach((here, i) => {
      const at = this.next;
      this.next = (at + 1) % MOST;
      [...before[i]!, ...here].forEach((p, k) => this.position.setXYZ(at * 4 + k, p.x, p.y, p.z));
      for (let k = 0; k < 4; k++) this.born.setX(at * 4 + k, time);
    });
    this.position.needsUpdate = this.born.needsUpdate = true;
  }
}
