// What the beagle can smell: golden ribbons drifting along the scent line, with paw
// prints on the road. Turns hot orange once someone has taken it cleanly.

import type { ScentLine } from "@beagle/protocol";
import * as THREE from "three";
import { paintedTexture } from "./kit";
import { under } from "./relief";

const RIBBONS = 3;

export class ScentTrail {
  readonly root = new THREE.Group();
  private readonly material: THREE.ShaderMaterial;
  private readonly pawMaterial: THREE.MeshBasicMaterial;
  private readonly cool = new THREE.Color("#ffb92e");
  private readonly hot = new THREE.Color("#ff5a1c");
  private heat = 0;

  constructor(line: ScentLine) {
    const curve = new THREE.CatmullRomCurve3(line.path.map(([x, y]) => new THREE.Vector3(x, under(x, y), -y)));
    const length = curve.getLength();
    const count = Math.ceil(length / 0.8);
    const positions: number[] = [];
    const along: number[] = [];
    const which: number[] = [];
    const side: number[] = [];
    const normal: number[] = [];
    const index: number[] = [];
    for (let r = 0; r < RIBBONS; r++) {
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const p = curve.getPointAt(t);
        const forward = curve.getTangentAt(t);
        for (const edge of [-1, 1]) {
          positions.push(p.x, p.y, p.z);
          normal.push(-forward.z, 0, forward.x);
          along.push(t * length);
          which.push(r);
          side.push(edge);
        }
        if (i < count) {
          const a = r * (count + 1) * 2 + i * 2;
          index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("across", new THREE.Float32BufferAttribute(normal, 3));
    geo.setAttribute("along", new THREE.Float32BufferAttribute(along, 1));
    geo.setAttribute("which", new THREE.Float32BufferAttribute(which, 1));
    geo.setAttribute("side", new THREE.Float32BufferAttribute(side, 1));
    geo.setIndex(index);
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        heat: { value: 0 },
        tint: { value: this.cool.clone() },
        reach: { value: length },
        spread: { value: line.width * 0.24 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute vec3 across;
        attribute float along, which, side;
        uniform float time, heat, spread;
        varying float vAlong, vSide, vWhich;
        void main() {
          float phase = which * 2.1;
          float sway = sin(along * 0.33 - time * 2.4 + phase) * spread;
          float up = 0.42 + 0.26 * sin(along * 0.47 - time * 3.1 + phase * 1.7) + heat * 0.18;
          float width = (0.2 + 0.1 * sin(along * 0.21 + phase - time)) * (1.0 + heat * 0.9);
          vec3 at = position + across * (sway + side * width);
          at.y += up + side * width * 0.75;
          vAlong = along; vSide = side; vWhich = which;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float time, heat, reach;
        uniform vec3 tint;
        varying float vAlong, vSide, vWhich;
        #include <common>
        void main() {
          float edge = 1.0 - vSide * vSide;
          float flow = 0.68 + 0.32 * sin(vAlong * 0.6 - time * 6.0 + vWhich * 2.4);
          float ends = smoothstep(0.0, 9.0, vAlong) * (1.0 - smoothstep(reach - 9.0, reach, vAlong));
          float alpha = smoothstep(0.0, 0.55, edge) * flow * ends * 0.95;
          gl_FragColor = vec4(mix(tint, vec3(1.0, 0.93, 0.68), smoothstep(0.72, 1.0, edge) * 0.75), alpha);
          #include <colorspace_fragment>
        }`,
    });
    const ribbons = new THREE.Mesh(geo, this.material);
    ribbons.renderOrder = 2;

    this.pawMaterial = new THREE.MeshBasicMaterial({
      map: pawPrint(),
      color: this.cool,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const paws = Math.floor((length - 6) / 2.6);
    const prints = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.72, 0.72).rotateX(-Math.PI / 2), this.pawMaterial, paws);
    const matrix = new THREE.Matrix4();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < paws; i++) {
      const t = (3 + i * 2.6) / length;
      const p = curve.getPointAt(t);
      const forward = curve.getTangentAt(t);
      const offset = i % 2 ? 0.42 : -0.42;
      matrix
        .lookAt(forward, new THREE.Vector3(), up)
        .setPosition(p.x - forward.z * offset, p.y + 0.035, p.z + forward.x * offset);
      prints.setMatrixAt(i, matrix);
    }
    prints.frustumCulled = false;
    prints.renderOrder = 1;
    this.root.add(prints, ribbons);
  }

  /** `heat` is 1 when just lit, 0 when cold. */
  update(heat: number, time: number, dt: number): void {
    this.heat += (heat - this.heat) * (1 - Math.exp(-dt * 8));
    const { time: clock, heat: warm, tint } = this.material.uniforms;
    clock!.value = time;
    warm!.value = this.heat;
    (tint!.value as THREE.Color).copy(this.cool).lerp(this.hot, this.heat);
    this.pawMaterial.color.copy(this.cool).lerp(this.hot, this.heat);
  }
}

function pawPrint(): THREE.Texture {
  return paintedTexture(128, 128, (g) => {
    g.fillStyle = "#fff";
    const pad = (x: number, y: number, rx: number, ry: number, turn = 0) => {
      g.beginPath();
      g.ellipse(x, y, rx, ry, turn, 0, 7);
      g.fill();
    };
    pad(64, 84, 27, 22);
    pad(27, 56, 11, 15, -0.45);
    pad(50, 34, 11, 16, -0.12);
    pad(78, 34, 11, 16, 0.12);
    pad(101, 56, 11, 15, 0.45);
  });
}
