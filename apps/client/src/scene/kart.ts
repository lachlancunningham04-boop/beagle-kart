// A dog and his ute, and how they move. Built facing +x. The shapes are in ute.ts and beagle.ts.

import type { KartState } from "@beagle/protocol";
import * as THREE from "three";
import { FEEL, height, spinning, wrapAngle } from "@beagle/kart";
import { Bath } from "./bath";
import * as beagle from "./beagle";
import { Ear } from "./ears";
import { underneath } from "./contact";
import { Batch, PAINT, paintedTexture, toWorld } from "./kit";
import type { Livery } from "./livery";
import { Drum } from "./lowpoly";
import { PixelModel } from "./pixels";
import { climb, hop, under } from "./relief";
import { raced, racer } from "./shade";
import { Scarf } from "./scarf";
import { painted, polished } from "./skins";
import { AXLES, TRACK, WHEEL, shine, ute, wheel } from "./ute";

const PIXEL = 0.024; // metres
const plastic = painted();
const worn = plastic.onBeforeCompile;
plastic.onBeforeCompile = (shader, renderer) => {
  worn(shader, renderer);
  racer(shader);
};
plastic.customProgramCacheKey = () => "raced plastic";

type Look = ReturnType<typeof dress>;
const looks = new Map<Livery, Look>();

/** Everything one dog and ute need, painted once however many races they turn up to. */
function dress(livery: Livery) {
  const m = new PixelModel(PIXEL);
  ute(m, livery);
  m.next();
  wheel(m);
  m.next();
  beagle.sitting(m, livery);
  m.next();
  beagle.tail(m, livery);
  m.next();
  beagle.head(m, livery);
  m.next();
  beagle.ear(m, livery, "upper");
  m.next();
  beagle.ear(m, livery, "lower");
  const { parts, material } = m.finish((colour, part) => (part < 2 ? shine(colour) : beagle.shine(colour, livery)), [2, 3, 4, 5, 6]); // he is the round one, and the ute is the boxy one
  const paintwork = polished(material.map!);
  paintwork.userData.shared = true;
  const [car, tyre, dog, tail, head, upper, lower] = parts.map((part) => () => new THREE.Mesh(part, paintwork)) as Array<() => THREE.Mesh>;
  return { car: car!, tyre: tyre!, dog: dog!, tail: tail!, head: head!, upper: upper!, lower: lower! };
}

function look(livery: Livery): Look {
  if (!looks.has(livery)) looks.set(livery, dress(livery));
  return looks.get(livery)!;
}

export class KartModel {
  readonly root = new THREE.Group(); // where it is
  private readonly under = shadow();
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
  private readonly stars = seeingStars();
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
  private nose = 0; // up, over a jump
  private wasUp = 0;
  private flat = 0; // ears, from sitting on somebody's tail
  private sideways = 0;
  private forward = 0;

  /** `splash` hears about each drop of bath water that goes over the side. */
  constructor(livery: Livery, name: string, splash: (at: THREE.Vector3) => void) {
    this.bath = new Bath((x, y, z) => splash(this.body.localToWorld(new THREE.Vector3(x, y, z))));
    this.scarf = new Scarf(livery.scarf);
    this.root.add(this.frame, this.scarf.mesh);
    this.frame.add(this.under, this.body);
    const made = look(livery);
    this.body.add(made.car(), plate(name), this.bath.mesh);
    this.addWheels(made);
    this.addDog(made);
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = false; // see contact.ts, it is cheaper
        o.receiveShadow = true;
        o.userData.moves = true;
      }
    });
  }

  private addWheels({ tyre }: Look): void {
    for (const x of AXLES) {
      for (const z of [TRACK, -TRACK]) {
        const pivot = new THREE.Group();
        const spin = tyre();
        pivot.position.set(x, WHEEL, z);
        pivot.add(spin);
        this.frame.add(pivot);
        this.wheels.push(spin);
        if (x > 0) this.steered.push(pivot);
      }
    }
  }

  private addDog(made: Look): void {
    const seat = new THREE.Group();
    seat.position.set(-0.52, 0.85, 0);
    this.body.add(seat);
    this.knot.position.set(-0.4, 0.86, 0.12);
    this.tail.position.set(-0.36, 0.22, 0);
    this.tail.add(made.tail());
    this.head.position.set(0.05, 0.92, 0);
    this.head.scale.setScalar(1.26); // big head, small ute
    this.head.add(made.head(), this.cone);
    this.stars.position.set(-0.5, 2.75, 0);
    this.body.add(this.stars);
    seat.add(made.dog(), this.knot, this.tail, this.head);
    for (const side of [1, -1] as const) {
      const root = new THREE.Group();
      root.position.set(-0.12, 0.66, -side * 0.38); // left is -z
      const tip = new THREE.Group();
      tip.position.set(0, -0.36, 0);
      tip.add(made.lower());
      root.add(made.upper(), tip);
      this.head.add(root);
      this.ears.push({ sim: new Ear(side), root, tip });
    }
  }

  dispose(): void {
    this.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if ((o.material as THREE.Material).userData.shared) return; // someone else may be wearing it
      o.geometry.dispose();
      if (o.material instanceof THREE.MeshLambertMaterial) o.material.map?.dispose();
    });
  }

  /** `kart` is already blended between ticks. A rival's steering is null: we work it out. */
  /** `towards` is who the dog's looking at, as an angle left of straight ahead, or null for the road. */
  update(kart: KartState, steering: number | null, time: number, dt: number, towards: number | null = null): void {
    const facing = kart.heading + kart.slip;
    const up = height(kart);
    this.root.position.copy(toWorld(kart.x, kart.y, under(kart.x, kart.y, kart.s) + Math.max(up, hop(kart.s))));
    // Twice round and back to where it was pointing, quick at first.
    const left = spinning(kart) ? (kart.dizzy - FEEL.dizzyFor + FEEL.spinFor) / FEEL.spinFor : 0;
    this.frame.rotation.set(0, facing + left * left * Math.PI * 4, up > 0 ? this.nose : climb(kart.x, kart.y, facing, kart.s));
    this.stars.visible = kart.dizzy > 0;
    this.stars.rotation.y = time * 5;
    this.stars.children.forEach((star, i) => (star.position.y = Math.sin(time * 7 + i * 2) * 0.09));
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
    const boosting = kart.boostLeft > 0 || kart.turbo > 0;
    // It follows the jump: nose up, then nose down, and all its weight on the springs when it lands.
    const going = up > 0 ? Math.atan2((up - this.wasUp) / dt, Math.max(8, kart.speed)) : 0;
    this.nose += (going * 0.8 - this.nose) * ease(12);
    if (this.wasUp > 0 && up === 0) bump = 2.6;
    this.wasUp = up;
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
    const off = Math.max(0, this.hop - 0.04); // the springs let the wheels stay down for the first bit
    for (const wheel of this.wheels) wheel.position.y = off;
    const drop = up > 0 ? 0.1 : 0; // they hang down in the air
    for (const wheel of this.wheels) wheel.parent!.position.y += (WHEEL - drop - wheel.parent!.position.y) * ease(14);
    this.under.scale.y = 1 + off + up; // contact.ts reads this
    this.under.position.y = 0.04 - up;

    for (const wheel of this.wheels) wheel.rotation.z -= ((spinningUp(kart) ? 26 : kart.speed) / WHEEL) * dt;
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

/** Whether its wheels are going round faster than it is: on the line with a foot down, and just after. */
export const spinningUp = ({ rev, speed, boostLeft, turbo, dizzy }: KartState): boolean => rev > 0 || dizzy > 0.2 || (speed > 0.5 && speed < (boostLeft > 0 || turbo > 0 ? 18 : 9));

/** What goes round your head after a bang. */
function seeingStars(): THREE.Group {
  const shape = new THREE.Shape(Array.from({ length: 10 }, (_, i) => new THREE.Vector2(0, i % 2 ? 0.075 : 0.17).rotateAround(new THREE.Vector2(), (i / 10) * Math.PI * 2)));
  const star = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false }).translate(0, 0, -0.025);
  const group = new THREE.Group();
  const paint = new THREE.MeshBasicMaterial({ color: "#ffd83a" });
  for (let i = 0; i < 4; i++) {
    const way = (i / 4) * Math.PI * 2;
    const each = new THREE.Mesh(star, paint);
    each.position.set(Math.cos(way) * 0.62, 0, Math.sin(way) * 0.62);
    each.rotation.y = -way + Math.PI / 2;
    group.add(new THREE.Group().add(each));
  }
  group.visible = false;
  return group;
}

/** Worn like a hat, with the head poking out. Whatever hits next bounces off it. */
function trafficCone(): THREE.Mesh {
  const b = new Batch(5);
  b.within({ at: [-0.02, 0.72, 0], turn: [0, 0, 0.12] }, () => {
    b.add(new Drum(0.4, 0.42, 0.07, 16), PAINT.orange, {});
    b.add(new Drum(0.2, 0.31, 0.3, 16), PAINT.orange, { at: [0, 0.18, 0] });
    b.add(new Drum(0.13, 0.2, 0.2, 16), PAINT.white, { at: [0, 0.43, 0] });
    b.add(new Drum(0.045, 0.13, 0.26, 16), PAINT.orange, { at: [0, 0.66, 0] });
  });
  const mesh = b.mesh(false, plastic);
  mesh.visible = false;
  return mesh;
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
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.21), raced(new THREE.MeshLambertMaterial({ map })));
  mesh.position.set(-1.375, 0.98, 0);
  mesh.rotation.y = -Math.PI / 2;
  return mesh;
}

function shadow(): THREE.Mesh {
  const { shape, material } = underneath("kart");
  const mesh = new THREE.Mesh(shape, material);
  mesh.position.y = 0.04;
  return mesh;
}
