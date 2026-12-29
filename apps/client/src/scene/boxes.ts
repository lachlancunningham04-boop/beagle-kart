// Stacks of empty boxes on the outside of corners, there to be driven through. They are only for
// show: they never slow a kart down, and every phone tumbles its own.

import type { Road } from "@beagle/kart";
import type { KartState } from "@beagle/protocol";
import * as THREE from "three";
import { paintedTexture, seeded, toWorld } from "./kit";
import { ground, under } from "./relief";
import { outdoors } from "./weather";

const SIZE = 0.66;
const HALF = SIZE / 2;
const SPIN = 6 / SIZE ** 2; // how easily a cube turns, for its weight
const STEP = 1 / 90;
const STACKS = 9;
const APART = 55; // metres
const PILE = [[-1, 0], [0, 0], [1, 0], [-0.5, 1], [0.5, 1], [0, 2]] as const;
const CORNERS = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => new THREE.Vector3(x, y, z).multiplyScalar(HALF))));

interface Box {
  at: THREE.Vector3;
  turn: THREE.Quaternion;
  v: THREE.Vector3;
  w: THREE.Vector3; // spin, radians a second
  start: [THREE.Vector3, THREE.Quaternion];
}

interface Stack {
  s: number;
  middle: THREE.Vector3;
  boxes: Box[];
  awake: number; // seconds of tumbling left
  hit: boolean;
}

const r = new THREE.Vector3();
const speed = new THREE.Vector3();
const push = new THREE.Vector3();
const spun = new THREE.Quaternion();
const from = new THREE.Vector3();

export class Boxes {
  readonly mesh: THREE.InstancedMesh;
  private readonly stacks: Stack[];
  private owed = 0;

  /** `burst` hears about a kart going through one, with how fast it was going. */
  constructor(private readonly road: Road, private readonly burst: (at: THREE.Vector3, speed: number, id: string) => void) {
    const random = seeded(Math.round(road.length));
    this.stacks = corners(road).map(({ s, side }) => {
      const boxes = PILE.map(([along, up]): Box => {
        const p = road.edge(s + along * (SIZE + 0.05), side, 0.42 + random() * 0.08); // clear of the white line
        const at = toWorld(p.x, p.y, under(p.x, p.y, s) + HALF + up * SIZE);
        const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.heading + (random() - 0.5) * 0.3);
        return { at, turn, v: new THREE.Vector3(), w: new THREE.Vector3(), start: [at.clone(), turn.clone()] };
      });
      return { s, middle: boxes[1]!.at.clone(), boxes, awake: 0, hit: false };
    });
    const material = outdoors(new THREE.MeshLambertMaterial({ map: cardboard() }), 0.1);
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(SIZE, SIZE, SIZE), material, Math.max(1, this.stacks.length * PILE.length));
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = this.mesh.userData.moves = true;
    const tint = new THREE.Color();
    this.stacks.forEach((_, i) => PILE.forEach((_, j) => this.mesh.setColorAt(i * PILE.length + j, tint.setScalar(0.82 + random() * 0.18))));
    this.stacks.forEach((stack, i) => this.place(stack, i));
  }

  update(karts: KartState[], eye: THREE.Vector3, dt: number): void {
    this.owed = Math.min(0.1, this.owed + dt);
    const steps = Math.floor(this.owed / STEP);
    this.owed -= steps * STEP;
    this.stacks.forEach((stack, i) => {
      const near = karts.filter((k) => Math.abs(this.road.between(this.road.wrap(k.s), stack.s)) < 14);
      if (stack.hit && !near.length && stack.awake <= 0 && eye.distanceTo(stack.middle) > 130) {
        // Somebody tidies up once we are well out of sight.
        for (const b of stack.boxes) {
          b.at.copy(b.start[0]);
          b.turn.copy(b.start[1]);
        }
        stack.hit = false;
        this.place(stack, i);
      }
      if (near.length) this.barge(stack, near);
      if (stack.awake <= 0) return;
      stack.awake -= dt;
      for (let n = 0; n < steps; n++) this.step(stack);
      this.place(stack, i);
    });
  }

  private barge(stack: Stack, karts: KartState[]): void {
    for (const kart of karts) {
      if (kart.speed < 2) continue;
      const [c, s] = [Math.cos(kart.heading + kart.slip), Math.sin(kart.heading + kart.slip)];
      const floor = under(kart.x, kart.y, kart.s);
      for (const b of stack.boxes) {
        const [dx, dy] = [b.at.x - kart.x, -b.at.z - kart.y];
        const [ahead, left] = [dx * c + dy * s, dy * c - dx * s];
        if (Math.abs(ahead) > 1.35 + HALF || Math.abs(left) > 0.8 + HALF || b.at.y - floor > 1.7 + HALF) continue;
        if (b.v.x * Math.cos(kart.heading) - b.v.z * Math.sin(kart.heading) > kart.speed * 0.9) continue; // already on its way
        const out = (left < 0 ? -1 : 1) * (1.5 + Math.random() * 3);
        b.v.copy(toWorld(Math.cos(kart.heading) * kart.speed * 1.05 - s * out, Math.sin(kart.heading) * kart.speed * 1.05 + c * out, 2.5 + Math.random() * 4));
        b.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(kart.speed * 1.1);
        if (!stack.hit) this.burst(b.at, kart.speed, kart.id);
        stack.hit = true;
        stack.awake = 6;
      }
    }
  }

  private step({ boxes }: Stack): void {
    for (const b of boxes) {
      b.v.y -= 13 * STEP;
      b.v.multiplyScalar(1 - 0.5 * STEP); // empty, so the air slows them
      b.at.addScaledVector(b.v, STEP);
      spun.set(b.w.x * STEP * 0.5, b.w.y * STEP * 0.5, b.w.z * STEP * 0.5, 0).multiply(b.turn);
      b.turn.set(b.turn.x + spun.x, b.turn.y + spun.y, b.turn.z + spun.z, b.turn.w + spun.w).normalize();
    }
    // Each other: round is close enough.
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const [a, b] = [boxes[i]!, boxes[j]!];
        const gap = push.subVectors(b.at, a.at).length();
        if (gap >= SIZE * 0.98 || gap < 0.01) continue;
        push.divideScalar(gap);
        a.at.addScaledVector(push, (gap - SIZE * 0.98) * 0.2);
        b.at.addScaledVector(push, (SIZE * 0.98 - gap) * 0.2);
        const closing = speed.subVectors(b.v, a.v).dot(push);
        if (closing > 0) continue;
        a.v.addScaledVector(push, closing * 0.6);
        b.v.addScaledVector(push, -closing * 0.6);
      }
    }
    for (const b of boxes) this.land(b);
  }

  /** Every corner under the ground gets a shove up and some drag, which is what makes it tumble. */
  private land(b: Box): void {
    const floor = this.floor(b);
    let deepest = 0;
    let touching = 0;
    for (const corner of CORNERS) {
      r.copy(corner).applyQuaternion(b.turn);
      const deep = floor - (b.at.y + r.y);
      if (deep <= 0) continue;
      deepest = Math.max(deepest, deep);
      touching++;
      speed.crossVectors(b.w, r).add(b.v);
      if (speed.y >= 0) continue;
      const bounce = speed.y < -1.5 ? 1.35 : 1;
      const up = (-bounce * speed.y) / (1 + SPIN * (r.x * r.x + r.z * r.z));
      const slide = Math.hypot(speed.x, speed.z);
      const drag = slide > 0.001 ? Math.min(0.55 * up, slide / (1 + SPIN * r.lengthSq())) / slide : 0;
      push.set(-speed.x * drag, up, -speed.z * drag);
      b.v.add(push);
      b.w.addScaledVector(from.crossVectors(r, push), SPIN);
    }
    b.at.y += deepest * 0.6;
    if (touching) {
      b.v.multiplyScalar(1 - 1.5 * STEP);
      b.w.multiplyScalar(1 - 3 * STEP);
    }
  }

  private floor({ at }: Box): number {
    const { s } = this.road.locate(at.x, -at.z);
    return this.road.gap(at.x, -at.z, s) < 2 ? under(at.x, -at.z, s) : ground(at.x, -at.z);
  }

  private place({ boxes }: Stack, i: number): void {
    const [spot, one] = [new THREE.Matrix4(), new THREE.Vector3(1, 1, 1)];
    boxes.forEach((b, j) => this.mesh.setMatrixAt(i * PILE.length + j, spot.compose(b.at, b.turn, one)));
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** The sharpest corners, just after the middle, on the side a wide drift ends up. */
function corners(road: Road): Array<{ s: number; side: 1 | -1 }> {
  const bends = Array.from({ length: Math.floor(road.length / 5) }, (_, i) => {
    const s = i * 5;
    const bend = road.at(s + 9).heading - road.at(s - 9).heading;
    return { s, bend: Math.atan2(Math.sin(bend), Math.cos(bend)) };
  }).sort((a, b) => Math.abs(b.bend) - Math.abs(a.bend));
  const out: Array<{ s: number; side: 1 | -1 }> = [];
  for (const { s, bend } of bends) {
    const at = road.wrap(s + 7);
    if (Math.abs(road.between(road.wrap(road.course.gates[0] ?? 0), at)) < 45) continue; // not on the grid
    if (road.rings.some((r) => { const along = road.between(r.from, at); return along > -20 && along < r.span + 20; })) continue; // nor where everyone's going round
    if (out.length < STACKS && out.every((o) => Math.abs(road.between(o.s, at)) > APART)) out.push({ s: at, side: bend > 0 ? -1 : 1 });
  }
  return out;
}

function cardboard(): THREE.Texture {
  return paintedTexture(64, 64, (g) => {
    g.fillStyle = "#d9a566";
    g.fillRect(0, 0, 64, 64);
    g.strokeStyle = "#a8743c";
    g.lineWidth = 4;
    g.strokeRect(1, 1, 62, 62);
    g.fillStyle = "#f3d9a4";
    g.fillRect(0, 26, 64, 11); // tape
    g.fillStyle = "#8a5a2c"; // a paw
    for (const [x, y, w] of [[46, 53, 5], [39, 46, 2.4], [44, 43, 2.4], [50, 43.5, 2.4], [54, 48, 2.4]] as const) {
      g.beginPath();
      g.arc(x, y, w, 0, 7);
      g.fill();
    }
  });
}
