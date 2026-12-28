// A dog and a van, bath-toy round. Built facing +x. The Blender kit replaces the
// shapes in stage 2, the movement stays.

import type { KartState } from "@beagle/protocol";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { FEEL, spinning, wrapAngle } from "@beagle/kart";
import { Bath } from "./bath";
import { Ear } from "./ears";
import { Batch, PAINT, paintedTexture, toWorld } from "./kit";
import type { Livery } from "./livery";
import { climb, hop, under } from "./relief";
import { Scarf } from "./scarf";
import { glossy } from "./skins";

const WHITE = "#ffffff";
const TONGUE = "#ff8f9c";
const INK = "#2a2433";
const WHEEL = 0.38;
const FUR = glossy(0.3);
const ENAMEL = glossy(1);

/** Small details get fewer sides; nobody can tell. */
const ball = (r = 1) => (r < 0.1 ? new THREE.SphereGeometry(r, 8, 6) : new THREE.SphereGeometry(r, 18, 13));
const dot = () => new THREE.SphereGeometry(1, 11, 8);
const slab = (w: number, h: number, d: number, r = 0.08) => new RoundedBoxGeometry(w, h, d, 3, r);

export class KartModel {
  readonly root = new THREE.Group(); // where it is
  private readonly frame = new THREE.Group(); // which way it points
  private readonly body = new THREE.Group(); // leans and bounces
  private readonly head = new THREE.Group();
  private readonly tail = new THREE.Group();
  private readonly wheels: THREE.Object3D[] = [];
  private readonly steered: THREE.Group[] = [];
  private readonly ears: Array<{ sim: Ear; root: THREE.Group; tip: THREE.Group }> = [];
  private readonly bath: Bath;
  private readonly scarf: Scarf;
  private readonly cone = trafficCone();
  private readonly knot = new THREE.Object3D(); // where the scarf is tied
  private lastSpeed = 0;
  private lastHeading = 0;
  private lean = 0;
  private pitch = 0;
  private hop = 0;
  private hopRate = 0;
  private wasDrifting = 0;
  private wasBoosting = false;
  private look = 0;
  private glance = 0;
  private flat = 0; // ears, from sitting on somebody's tail
  private sideways = 0;
  private forward = 0;

  /** `splash` hears about each drop of bath water that goes over the side. */
  constructor(livery: Livery, name: string, splash: (at: THREE.Vector3) => void) {
    this.bath = new Bath((x, y, z) => splash(this.body.localToWorld(new THREE.Vector3(x, y, z))));
    this.scarf = new Scarf(livery.scarf);
    this.root.add(this.frame, this.scarf.mesh);
    this.frame.add(shadow(), this.body);
    this.body.add(van(livery), plate(name), this.bath.mesh);
    this.addWheels(livery.trim);
    this.addDog(livery);
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = false; // the soft blob stands in, it is cheaper
    });
  }

  private addWheels(trim: string): void {
    const batch = new Batch();
    // Fat balloon tyres: a torus with its middle filled in.
    batch.add(new THREE.TorusGeometry(WHEEL - 0.14, 0.14, 9, 20), PAINT.rubber, { scale: [1, 1, 1.45] });
    batch.add(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 20), PAINT.white, { turn: [Math.PI / 2, 0, 0] });
    for (const z of [-0.15, 0.15]) {
      batch.add(dot(), trim, { at: [0, 0, z], scale: [0.12, 0.12, 0.05] });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        batch.add(ball(0.03), PAINT.chrome, { at: [Math.cos(a) * 0.165, Math.sin(a) * 0.165, z] });
      }
    }
    const wheel = batch.mesh(false, ENAMEL);
    for (const [x, z] of [[0.82, 0.74], [0.82, -0.74], [-0.82, 0.74], [-0.82, -0.74]] as const) {
      const pivot = new THREE.Group();
      const spin = wheel.clone();
      pivot.position.set(x, WHEEL, z);
      pivot.add(spin);
      this.frame.add(pivot);
      this.wheels.push(spin);
      if (x > 0) this.steered.push(pivot);
    }
  }

  private addDog({ coat, scarf }: Livery): void {
    const seat = new THREE.Group();
    seat.position.set(-0.52, 0.85, 0);
    this.body.add(seat);

    const torso = new Batch(3);
    torso.add(ball(), coat.tan, { at: [0, 0.32, 0], scale: [0.46, 0.55, 0.48] });
    torso.add(ball(), coat.dark, { at: [-0.08, 0.36, 0], scale: [0.44, 0.5, 0.46] });
    torso.add(ball(), WHITE, { at: [0.1, 0.3, 0], scale: [0.42, 0.5, 0.42] });
    for (const z of [-0.34, 0.34]) {
      torso.add(new THREE.CapsuleGeometry(0.13, 0.4, 6, 12), WHITE, { at: [0.45, 0.42, z], turn: [0, 0, -1.15] });
      torso.add(ball(0.19), WHITE, { at: [0.73, 0.53, z], scale: [1.2, 0.8, 1] }); // paws on the cab
    }
    torso.add(new THREE.TorusGeometry(0.31, 0.15, 12, 24), scarf, { at: [0.02, 0.83, 0], turn: [Math.PI / 2, 0, 0], scale: [1, 1, 1.15] });
    seat.add(torso.mesh(false, FUR));

    this.knot.position.set(-0.36, 0.86, 0.16);
    seat.add(this.knot);

    this.tail.position.set(-0.34, 0.22, 0);
    const tail = new Batch(4);
    tail.add(new THREE.CapsuleGeometry(0.085, 0.38, 6, 12), coat.dark, { at: [-0.08, 0.24, 0], turn: [0, 0, 0.35] });
    tail.add(ball(0.13), WHITE, { at: [-0.17, 0.5, 0], scale: [0.9, 1.5, 0.9] });
    this.tail.add(tail.mesh(false, FUR));
    seat.add(this.tail);

    this.head.position.set(0.05, 0.92, 0);
    this.head.scale.setScalar(1.26); // big head, small van
    seat.add(this.head);
    const skull = new Batch(6);
    skull.add(ball(), coat.tan, { at: [0.02, 0.36, 0], scale: [0.46, 0.43, 0.46] });
    skull.add(ball(), WHITE, { at: [0.12, 0.4, 0], scale: [0.375, 0.415, 0.13] }); // blaze
    skull.add(ball(), WHITE, { at: [0.4, 0.22, 0], scale: [0.3, 0.2, 0.28] }); // muzzle
    skull.add(ball(), WHITE, { at: [0.34, 0.09, 0], scale: [0.24, 0.12, 0.19] }); // jaw
    skull.add(dot(), TONGUE, { at: [0.48, 0.05, 0.03], scale: [0.18, 0.045, 0.11] }); // tongue
    skull.add(dot(), INK, { at: [0.67, 0.31, 0], scale: [0.1, 0.09, 0.13] });
    skull.add(ball(0.025), "#ffffff", { at: [0.74, 0.355, -0.035] });
    for (const z of [-0.2, 0.2]) {
      const out = Math.sign(z);
      skull.add(dot(), "#ffffff", { at: [0.345, 0.47, z], scale: [0.095, 0.15, 0.125] });
      skull.add(dot(), INK, { at: [0.395, 0.465, z * 0.97], scale: [0.066, 0.115, 0.09] });
      skull.add(ball(0.034), "#ffffff", { at: [0.448, 0.515, z * 0.97 - 0.03] }); // the spark that makes him alive
      skull.add(ball(0.017), "#ffffff", { at: [0.452, 0.425, z * 0.97 + 0.035] });
      skull.add(dot(), coat.dark, { at: [0.29, 0.69, z], scale: [0.045, 0.034, 0.09], turn: [out * 0.35, 0, 0] });
      skull.add(dot(), "#ffb3a6", { at: [0.33, 0.29, out * 0.31], scale: [0.05, 0.05, 0.07] }); // cheeks
    }
    this.head.add(skull.mesh(false, FUR), this.cone);

    for (const side of [1, -1] as const) {
      const root = new THREE.Group();
      root.position.set(-0.02, 0.56, -side * 0.37); // left is -z
      const upper = new Batch(8);
      upper.add(ball(), coat.ear, { at: [0, -0.2, 0], scale: [0.21, 0.28, 0.1] });
      const tip = new THREE.Group();
      tip.position.set(0, -0.36, 0);
      const lower = new Batch(9);
      lower.add(ball(), coat.ear, { at: [0, -0.17, 0], scale: [0.25, 0.29, 0.1] });
      root.add(upper.mesh(false, FUR), tip);
      tip.add(lower.mesh(false, FUR));
      this.head.add(root);
      this.ears.push({ sim: new Ear(side), root, tip });
    }
  }

  dispose(): void {
    this.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      if (o.material instanceof THREE.MeshLambertMaterial) o.material.map?.dispose();
    });
  }

  /** `kart` is already blended between ticks. A rival's steering is null: we work it out. */
  /** `towards` is who the dog's looking at, as an angle left of straight ahead, or null for the road. */
  update(kart: KartState, steering: number | null, time: number, dt: number, towards: number | null = null): void {
    const facing = kart.heading + kart.slip;
    this.root.position.copy(toWorld(kart.x, kart.y, under(kart.x, kart.y, kart.s) + hop(kart.s)));
    // Twice round and back to where it was pointing, quick at first.
    const left = spinning(kart) ? (kart.dizzy - FEEL.dizzyFor + FEEL.spinFor) / FEEL.spinFor : 0;
    this.frame.rotation.set(0, facing + left * left * Math.PI * 4, climb(kart.x, kart.y, facing, kart.s));
    this.cone.visible = kart.cone > 0 && (kart.cone > 2 || time % 0.3 < 0.18); // blinks before it goes
    if (dt <= 0) return;

    const ease = (rate: number) => 1 - Math.exp(-rate * dt);
    const yaw = wrapAngle(kart.heading - this.lastHeading) / dt;
    const clamp = (v: number, most: number) => Math.min(most, Math.max(-most, v));
    const steer = steering ?? clamp(-yaw / 1.3, 1);
    // Turning left throws things to the right.
    this.sideways += (clamp(-yaw * kart.speed, 26) - this.sideways) * ease(16);
    this.forward += (clamp((kart.speed - this.lastSpeed) / dt, 26) - this.forward) * ease(12);
    this.lastHeading = kart.heading;
    this.lastSpeed = kart.speed;

    let bump = 0;
    const boosting = kart.boostLeft > 0;
    if (kart.driftDir !== 0 && this.wasDrifting === 0) bump = 2.1;
    if (boosting && !this.wasBoosting) bump = 1.6;
    this.wasDrifting = kart.driftDir;
    this.wasBoosting = boosting;
    if (bump) this.hopRate = bump;
    this.hopRate -= 14 * dt;
    this.hop = Math.max(0, this.hop + this.hopRate * dt);
    if (this.hop === 0) this.hopRate = 0;

    this.lean += (clamp(this.sideways * 0.0085, 0.16) - this.lean) * ease(10);
    this.pitch += (clamp(this.forward * 0.006, 0.09) - this.pitch) * ease(8);
    const revving = kart.rev > 0 ? 3 : kart.rev < 0 ? 5 : 1;
    const rattle = Math.sin(time * 31) * 0.008 * revving * Math.min(1, 0.4 + kart.speed / 20);
    this.body.position.y = this.hop + rattle;
    this.body.rotation.set(-this.lean, 0, this.pitch);

    for (const wheel of this.wheels) wheel.rotation.z -= ((kart.rev > 0 ? 24 : kart.speed) / WHEEL) * dt;
    const lock = -steer * 0.42 - kart.slip * 0.8;
    for (const pivot of this.steered) pivot.rotation.y += (lock - pivot.rotation.y) * ease(14);

    // The dog looks into the corner, leans out of it, and pants.
    this.look += (-steer * 0.5 - kart.slip * 0.5 - this.look) * ease(7);
    this.glance += (clamp(towards ?? 0, 1.3) - this.glance) * ease(9);
    this.flat += (kart.tail - this.flat) * ease(6);
    this.head.rotation.set(-this.lean * 1.6, this.look + this.glance, Math.sin(time * 9) * 0.018 + (boosting ? 0.16 : 0));
    this.tail.rotation.set(Math.sin(time * (boosting ? 22 : 12)) * 0.55, 0, 0);
    this.bath.update(-this.forward, -this.sideways, bump, dt);
    this.knot.updateWorldMatrix(true, false);
    this.scarf.update(
      this.knot.getWorldPosition(new THREE.Vector3()).sub(this.root.position),
      toWorld(Math.cos(kart.heading) * kart.speed, Math.sin(kart.heading) * kart.speed),
      toWorld(Math.sin(facing), -Math.cos(facing)),
      1.32, // the rim of the tray
      time,
      dt,
    );

    const steps = Math.max(1, Math.ceil(dt / (1 / 90)));
    for (const ear of this.ears) {
      let pose = { lift: 0, sweep: 0, tipLift: 0, tipSweep: 0 };
      for (let i = 0; i < steps; i++) {
        pose = ear.sim.step(
          { speed: kart.speed, sideways: this.sideways, forward: this.forward, bump: i ? 0 : bump },
          time,
          dt / steps,
        );
      }
      ear.root.rotation.set(ear.sim.side * pose.lift * (1 - this.flat * 0.8), 0, -pose.sweep - this.flat * 0.7);
      ear.tip.rotation.set(ear.sim.side * pose.tipLift, 0, -pose.tipSweep);
    }
  }
}

/** Worn like a hat, with the head poking out. Whatever hits next bounces off it. */
function trafficCone(): THREE.Mesh {
  const b = new Batch(5);
  b.within({ at: [-0.02, 0.72, 0], turn: [0, 0, 0.12] }, () => {
    b.add(new THREE.CylinderGeometry(0.4, 0.42, 0.07, 16), PAINT.orange, {});
    b.add(new THREE.CylinderGeometry(0.2, 0.31, 0.3, 16), PAINT.orange, { at: [0, 0.18, 0] });
    b.add(new THREE.CylinderGeometry(0.13, 0.2, 0.2, 16), PAINT.white, { at: [0, 0.43, 0] });
    b.add(new THREE.CylinderGeometry(0.045, 0.13, 0.26, 16), PAINT.orange, { at: [0, 0.66, 0] });
  });
  const mesh = b.mesh(false, ENAMEL);
  mesh.visible = false;
  return mesh;
}

/** A little ute, everything rounded off like a bath toy. */
function van({ van: paint, trim }: Livery): THREE.Mesh {
  const b = new Batch(2);
  b.add(slab(2.6, 0.52, 1.5, 0.24), trim, { at: [0, 0.6, 0] });
  b.add(slab(2.64, 0.26, 1.54, 0.12), paint, { at: [0, 0.8, 0] });
  b.add(slab(1.08, 1.06, 1.44, 0.34), paint, { at: [0.7, 1.16, 0] });
  b.add(slab(0.5, 0.42, 1.36, 0.2), paint, { at: [1.12, 0.86, 0] }); // bonnet
  b.add(slab(0.12, 0.46, 1.08, 0.06), "#ffffff", { at: [1.185, 1.32, 0], skin: "glass" });
  b.add(slab(0.1, 0.36, 0.92, 0.05), "#ffffff", { at: [0.195, 1.38, 0], skin: "glass" });
  for (const z of [-1, 1]) {
    b.add(slab(0.58, 0.42, 0.1, 0.05), "#ffffff", { at: [0.74, 1.32, z * 0.69], skin: "glass" });
    b.add(slab(1.5, 0.4, 0.16, 0.08), paint, { at: [-0.54, 1.0, z * 0.67] });
    b.add(new THREE.CapsuleGeometry(0.075, 1.4, 6, 12), "#ffffff", { at: [-0.54, 1.22, z * 0.67], turn: [0, 0, Math.PI / 2] });
    b.add(dot(), PAINT.chrome, { at: [1.3, 0.76, z * 0.48], scale: [0.1, 0.2, 0.2] });
    b.add(dot(), "#fff7cf", { at: [1.345, 0.76, z * 0.48], scale: [0.09, 0.155, 0.155] });
    b.add(dot(), "#ffffff", { at: [-1.29, 0.78, z * 0.56], scale: [0.06, 0.15, 0.15] });
    b.add(dot(), PAINT.red, { at: [-1.32, 0.78, z * 0.56], scale: [0.07, 0.12, 0.12] });
    for (const x of [-0.82, 0.82]) {
      b.add(new THREE.TorusGeometry(0.43, 0.085, 10, 20, Math.PI), paint, { at: [x, 0.42, z * 0.72], scale: [1, 1, 1.5] });
    }
  }
  b.add(slab(0.16, 0.44, 1.44, 0.08), paint, { at: [-1.24, 1.0, 0] }); // tailgate
  b.add(new THREE.CapsuleGeometry(0.075, 1.3, 6, 12), "#ffffff", { at: [-1.24, 1.22, 0], turn: [Math.PI / 2, 0, 0] });
  b.add(slab(1.45, 0.05, 1.3, 0.02), PAINT.timber, { at: [-0.5, 0.88, 0], skin: "plank" });
  for (const x of [-1.33, 1.35]) {
    b.add(new THREE.CapsuleGeometry(0.1, 1.42, 6, 12), PAINT.chrome, { at: [x, 0.46, 0], turn: [Math.PI / 2, 0, 0] });
  }
  b.add(new THREE.CapsuleGeometry(0.075, 0.3, 6, 12), "#ffffff", { at: [1.33, 0.7, 0], turn: [Math.PI / 2, 0, 0] }); // a grin
  b.add(new THREE.CylinderGeometry(0.085, 0.07, 0.34, 14), PAINT.chrome, { at: [-1.38, 0.33, 0.42], turn: [0, 0, Math.PI / 2] });
  return b.mesh(false, ENAMEL);
}

function plate(name: string): THREE.Mesh {
  const map = paintedTexture(256, 96, (g) => {
    g.fillStyle = "#ffe15a";
    g.fillRect(0, 0, 256, 96);
    g.strokeStyle = g.fillStyle = PAINT.navy;
    g.lineWidth = 6;
    g.strokeRect(6, 6, 244, 84);
    g.font = "60px 'Titan One', 'Arial Black', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(name.toUpperCase(), 128, 52, 220);
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.21), new THREE.MeshLambertMaterial({ map }));
  mesh.position.set(-1.345, 0.79, 0);
  mesh.rotation.y = -Math.PI / 2;
  return mesh;
}

function shadow(): THREE.Mesh {
  const map = paintedTexture(128, 128, (g) => {
    const fade = g.createRadialGradient(64, 64, 12, 64, 64, 64);
    fade.addColorStop(0, "rgba(30,40,80,.6)");
    fade.addColorStop(0.6, "rgba(30,40,80,.38)");
    fade.addColorStop(1, "rgba(30,40,80,0)");
    g.fillStyle = fade;
    g.fillRect(0, 0, 128, 128);
  });
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.7, 2.5),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, 0.04, 0);
  return mesh;
}
