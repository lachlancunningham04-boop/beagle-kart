// The water Otto sits in. The tray is a grid of columns, and a high one pushes water into a low
// one next to it. That is enough for it to pile up in corners and slop over the side.

import * as THREE from "three";
import { raced } from "./shade";

const N = 11; // columns each way
const LONG = 1.32;
const WIDE = 1.2;
const REST = 1.13; // metres above the road, standing still
const BRIM = 0.17; // over this and it is out
const FLOW = 2.4; // m2/s2, gravity times depth: how fast a wave crosses
const PULL = 0.11; // how much of a real corner it feels, or it would all leave at the first one
const STEP = 1 / 90;

const DEEP = new THREE.Color("#2fb4dc");
const FOAM = new THREE.Color("#f4fdff");

export class Bath {
  readonly mesh: THREE.Mesh;
  private readonly height = new Float32Array(N * N);
  private readonly alongX = new Float32Array(N * N); // flow from each column to the next one forward
  private readonly alongZ = new Float32Array(N * N);
  private owed = 0;
  private spilt = 0;

  /** `splash` is told where a drop leaves the tray, measured from the van. */
  constructor(private readonly splash: (x: number, y: number, z: number) => void) {
    const geo = new THREE.PlaneGeometry(LONG, WIDE, N - 1, N - 1).rotateX(-Math.PI / 2);
    geo.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(N * N * 3), 3));
    this.mesh = new THREE.Mesh(geo, raced(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: "#9fdcec" })));
    this.mesh.position.set(-0.5, REST, 0);
    this.draw();
  }

  /** `forward` and `side` are the pushes on the water in m/s2, towards the cab and the right hand side. */
  update(forward: number, side: number, bump: number, dt: number): void {
    if (bump) for (let i = 0; i < N * N; i++) this.height[i]! += bump * 0.05 * Math.sin(i * 2.4);
    this.owed = Math.min(0.1, this.owed + dt);
    for (; this.owed >= STEP; this.owed -= STEP) this.step(forward * PULL, side * PULL);
    this.spill(dt);
    this.draw();
  }

  private step(ax: number, az: number): void {
    const { height: h, alongX: u, alongZ: w } = this;
    const [dx, dz] = [LONG / (N - 1), WIDE / (N - 1)];
    const thick = 1 - 0.9 * STEP; // it settles in a second or two
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const c = j * N + i;
        if (i < N - 1) u[c] = (u[c]! + (ax - (9.8 * (h[c + 1]! - h[c]!)) / dx) * STEP) * thick;
        if (j < N - 1) w[c] = (w[c]! + (az - (9.8 * (h[c + N]! - h[c]!)) / dz) * STEP) * thick;
      }
    }
    const depth = FLOW / 9.8;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const c = j * N + i;
        // Nothing flows through the sides, so none is ever lost.
        const x = (i < N - 1 ? u[c]! : 0) - (i ? u[c - 1]! : 0);
        const z = (j < N - 1 ? w[c]! : 0) - (j ? w[c - N]! : 0);
        h[c]! -= depth * (x / dx + z / dz) * STEP;
      }
    }
  }

  /** Drops come off wherever it stands highest against a side. */
  private spill(dt: number): void {
    let top = BRIM;
    let from = -1;
    for (let c = 0; c < N * N; c++) {
      const i = c % N;
      const j = (c - i) / N;
      if ((i && j && i < N - 1 && j < N - 1) || this.height[c]! < top) continue;
      top = this.height[c]!;
      from = c;
    }
    if (from < 0) return;
    this.spilt += dt * 36;
    for (; this.spilt > 1; this.spilt--) {
      const i = from % N;
      const j = (from - i) / N;
      const along = (Math.random() - 0.5) * 0.7;
      const back = i === 0 || i === N - 1;
      this.splash((i / (N - 1) - 0.5) * LONG - 0.5 + (back ? 0 : along), REST + top, (j / (N - 1) - 0.5) * WIDE + (back ? along : 0));
    }
  }

  private draw(): void {
    const { position, color } = this.mesh.geometry.attributes as Record<string, THREE.BufferAttribute>;
    const tint = new THREE.Color();
    for (let c = 0; c < N * N; c++) {
      const up = Math.min(0.3, Math.max(-0.2, this.height[c]!));
      position!.setY(c, up);
      tint.copy(DEEP).lerp(FOAM, Math.min(1, Math.max(0, up * 5 - 0.1)));
      color!.setXYZ(c, tint.r, tint.g, tint.b);
    }
    position!.needsUpdate = color!.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}
