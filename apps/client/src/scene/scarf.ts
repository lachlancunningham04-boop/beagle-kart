// The loose end of a scarf: a chain of points that each fly on by themselves, then get pulled back
// to the right distance from the one before. Turning, braking and the wind all come for free.

import * as THREE from "three";
import { raced } from "./shade";
import { air } from "./weather";

const LINKS = 7;
const LINK = 0.15; // metres
const STEP = 1 / 90;
const WIDTH = [0.13, 0.125, 0.12, 0.125, 0.13, 0.14, 0.15, 0.13];
const THICK = 0.04;

/** Round enough for the back of the head and the body: how far ahead of the knot, how far up, how big. */
const SOLID = [[0.41, 0.51, 0.58], [0.28, -0.49, 0.52]] as const;

export class Scarf {
  readonly mesh: THREE.Mesh;
  // Measured from the van, but square to the map, so a spin of the van whips it round.
  private readonly at = Array.from({ length: LINKS + 1 }, (_, i) => new THREE.Vector3(-i * LINK, 1.6, 0));
  private readonly was = this.at.map((p) => p.clone());
  private owed = 0;
  private readonly wind = new THREE.Vector3();
  private readonly v = new THREE.Vector3();

  constructor(paint: string) {
    const geo = new THREE.BufferGeometry();
    const colours: number[] = [];
    const faces: number[] = [];
    const [a, b] = [new THREE.Color(paint), new THREE.Color("#ffffff")];
    for (let i = 0; i < LINKS; i++) {
      for (let k = 0; k < 8; k++) colours.push(...(i % 2 ? b : a).toArray());
      for (let k = 0; k < 4; k++) {
        const [p, q] = [i * 8 + k, i * 8 + ((k + 1) % 4)];
        faces.push(p, p + 4, q, q, p + 4, q + 4);
      }
    }
    const end = (LINKS - 1) * 8 + 4;
    faces.push(end, end + 2, end + 1, end, end + 3, end + 2);
    geo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(LINKS * 24), 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
    geo.setIndex(faces);
    this.mesh = new THREE.Mesh(geo, raced(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    this.mesh.frustumCulled = false;
  }

  /** `knot` is where it is tied on, `velocity` the van's, `right` points out of its right hand side. */
  update(knot: THREE.Vector3, velocity: THREE.Vector3, right: THREE.Vector3, floor: number, time: number, dt: number): void {
    const gale = air.gale.value;
    this.owed = Math.min(0.1, this.owed + dt);
    for (; this.owed >= STEP; this.owed -= STEP) {
      const now = time - this.owed;
      this.wind.set(gale * 9, 0, gale * 4).sub(velocity);
      const blow = this.wind.length();
      for (let i = 1; i <= LINKS; i++) {
        const [p, old] = [this.at[i]!, this.was[i]!];
        this.v.subVectors(p, old).divideScalar(STEP);
        old.copy(p);
        // Dragged along by the air, which is never quite steady.
        this.v.lerp(this.wind, 1 - Math.exp(-3.2 * STEP));
        const flap = blow * 5.5 * STEP;
        this.v.y += Math.sin(now * 15 - i * 1.15) * flap * 0.7 - 11 * STEP;
        this.v.addScaledVector(right, Math.sin(now * 11 - i * 0.9) * flap);
        p.addScaledVector(this.v, STEP);
      }
      this.at[0]!.copy(knot);
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 1; i <= LINKS; i++) {
          const [p, before] = [this.at[i]!, this.at[i - 1]!];
          this.v.subVectors(p, before).setLength(LINK);
          p.copy(before).add(this.v);
          for (const [ahead, up, size] of SOLID) {
            this.v.set(knot.x + right.z * ahead - right.x * 0.16, knot.y + up, knot.z - right.x * ahead - right.z * 0.16);
            const gap = p.distanceTo(this.v);
            if (gap < size) p.sub(this.v).multiplyScalar(size / gap).add(this.v);
          }
          p.y = Math.max(p.y, floor);
        }
      }
    }
    this.draw(right);
  }

  private draw(right: THREE.Vector3): void {
    const spots = this.mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
    const way = new THREE.Vector3();
    const up = new THREE.Vector3();
    const across = new THREE.Vector3();
    for (let i = 0; i < LINKS; i++) {
      for (let e = 0; e < 2; e++) {
        // Both sides of a join use the same slant, so there is no gap in it.
        const n = i + e;
        way.subVectors(this.at[Math.min(LINKS, n + 1)]!, this.at[Math.max(0, n - 1)]!).normalize();
        across.copy(right).addScaledVector(way, -right.dot(way)).normalize();
        up.crossVectors(across, way);
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], k) => {
          const p = this.at[n]!;
          const [w, t] = [WIDTH[n]! * a!, THICK * b!];
          spots.setXYZ(i * 8 + e * 4 + k, p.x + across.x * w + up.x * t, p.y + across.y * w + up.y * t, p.z + across.z * w + up.z * t);
        });
      }
    }
    spots.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}
