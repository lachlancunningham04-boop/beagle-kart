// The way in: the Earth turning in the dark, then Otto over the top of it in his ute, shrinking away
// down to Nelson Bay. It's all built here, so there's nothing to download.

import type { KartState } from "@beagle/protocol";
import * as THREE from "three";
import { HOME, R, SPACE, clouds, heavens } from "./globe";
import { KartModel } from "./kart";
import { LIVERIES } from "./livery";
import { Puffs } from "./puffs";
import { stand } from "./relief";

const [BIG, SMALL] = [1, 0.05]; // the ute, on the way up and by the time he's down
const [OVER, LEAP, DOWN] = [3, 6.8, 11.6]; // seconds in: up over the top, off it, and gone
const FALL = 1.5; // seconds in the clouds, or longer if the town isn't ready
const HERE = 1.36; // where Nelson Bay ends up, as an angle down from the top
const [BEHIND, EDGE] = [-1.3, 0.3]; // and where he starts, round the back, and jumps
const SKY = new THREE.Color("#55b4f2");

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** From `a` to `b` as `t` goes 0 to 1, setting off at one speed and arriving at another, so two can join without a jolt. */
const glide = (a: number, b: number, off: number, on: number, t: number) => {
  const [t2, t3] = [t * t, t * t * t];
  return a * (2 * t3 - 3 * t2 + 1) + off * (t3 - 2 * t2 + t) + b * (3 * t2 - 2 * t3) + on * (t3 - t2);
};

export class Space {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 1, 0.05, 400);
  /** How white the screen is, for getting from one place to the next. */
  veil = 0;
  /** For the sound: which bit we're up to, and how near he is, 0 to 1. */
  waiting = false; // the earth just turns until somebody taps
  private idle = 0;
  part: "spin" | "over" | "leap" | "fall" = "spin";
  near = 0;
  private age = 0;
  private below = 0; // seconds in the clouds
  private readonly sky = heavens(); // everything out there
  private readonly puffy: THREE.InstancedMesh[]; // the clouds he falls through
  private readonly ute = new THREE.Group();
  private readonly otto: KartModel;
  private readonly puffs = new Puffs();
  private due = 0;

  constructor(readonly kart: KartState, name: string) {
    this.otto = new KartModel(LIVERIES[0]!, name, () => {});
    this.otto.root.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material instanceof THREE.ShadowMaterial) o.visible = false; // nothing flat to throw it on
    });
    this.ute.add(this.otto.root);
    this.puffy = [0, 1].map((i) =>
      clouds(18, 2.3, 30 + i, (luck, k) => {
        const [round, out] = [luck() * 6.28, 7 + luck() * 22];
        return new THREE.Matrix4().makeTranslation(Math.cos(round) * out, (k / 18) * 60 - 30, Math.sin(round) * out);
      }),
    );
    this.scene.add(this.sky.orbit, this.ute, this.puffs.points, ...this.puffy, ...this.sky.lights);
    this.scene.background = SPACE.clone();
    for (const each of this.puffy) each.visible = false;
  }

  /** `rows` is how many the picture has. True once he's through the clouds and there's a town under them. */
  update(dt: number, aspect: number, rows: number, ready: boolean): boolean {
    if (this.waiting) this.idle += dt;
    else this.age += dt;
    const { age, camera } = this;
    camera.aspect = aspect;
    this.sky.tick(age + this.idle, rows);
    const falling = age >= DOWN;
    this.part = falling ? "fall" : age >= LEAP ? "leap" : age >= OVER ? "over" : "spin";
    this.near = falling ? 0.7 : age >= LEAP ? 1 - (0.85 * (age - LEAP)) / (DOWN - LEAP) : ease((age - OVER) / (LEAP - OVER));
    this.sky.orbit.visible = !falling;
    for (const each of this.puffy) each.visible = falling;
    (this.scene.background as THREE.Color).copy(falling ? SKY : SPACE);
    // He and his scarf are worked out standing still, then put where they belong.
    this.kart.speed = age < OVER ? 0 : 21;
    this.kart.boostLeft = age > LEAP ? 1 : 0;
    this.ute.position.set(0, 0, 0);
    this.ute.quaternion.identity();
    this.ute.scale.setScalar(1);
    stand(() => 0);
    this.otto.update(this.kart, 0, age, dt);
    stand(null);
    this.ute.visible = age >= OVER;
    if (falling) {
      this.below += dt;
      this.fall();
    } else this.fly(dt);
    // Enough of a view sideways, for a phone held upright.
    const tall = (deg: number, least: number) => Math.max(deg, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(least)) / aspect)));
    camera.fov = falling ? tall(50, 17) : tall(40, 18.5);
    camera.updateProjectionMatrix();
    this.puffs.setScale(rows / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    this.puffs.update(dt);
    const out = ready ? clamp((this.below - FALL) / 0.28) : 0;
    if (!ready) this.below = Math.min(this.below, FALL);
    this.veil = falling ? Math.max(1 - this.below / 0.35, out) : ease((age - DOWN + 0.7) / 0.7);
    return out >= 1;
  }

  private fly(dt: number): void {
    const { age, camera, ute } = this;
    // It slows down as he comes in, and stops with Nelson Bay where he's going to land.
    const late = Math.max(0, DOWN - 0.6 - age);
    const spin = late > 4 ? (late - 2) * 0.45 : (late * late * 0.45) / 8;
    const near = ease((age - LEAP + 1) / (DOWN - LEAP));
    // However far round it got while we waited, it's back where it should be before he lands.
    const round = Math.PI * 2;
    const extra = this.idle ? mix((this.idle * 0.45) % round, round, ease(age / LEAP)) : 0;
    this.sky.earth.rotation.set(mix(0.12, HERE - THREE.MathUtils.degToRad(90 - HOME.lat), near), -Math.PI / 2 - THREE.MathUtils.degToRad(HOME.lon) - spin + extra, 0, "XYZ");

    const rise = ease((age - 1.2) / 3.4);
    const back = new THREE.Vector3(0, 2.4 + rise * 6.5, 33 - rise * 3);
    const at = new THREE.Vector3(0, rise * 5.2, 0);
    if (age >= OVER) {
      const up = clamp((age - OVER) / (LEAP - OVER));
      const off = clamp((age - LEAP) / (DOWN - LEAP));
      const pace = 0.36; // over the edge, in angle a second
      const way = off > 0 ? glide(EDGE, HERE, pace * (DOWN - LEAP), 0, off) : glide(BEHIND, EDGE, 0.5 * (LEAP - OVER), pace * (LEAP - OVER), up);
      const size = BIG * (SMALL / BIG) ** ease(off);
      const high = 24 * off * (1 - off) ** 2 * ease(off / 0.3);
      const out = new THREE.Vector3(0, Math.cos(way), Math.sin(way));
      const ahead = new THREE.Vector3(0, -Math.sin(way), Math.cos(way));
      ute.position.copy(out).multiplyScalar(R * 1.018 + high);
      // One flip on the way out, nose over tail.
      const flip = ease((off - 0.04) / 0.62) * Math.PI * 2;
      ute.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ahead, out, new THREE.Vector3().crossVectors(ahead, out))).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), flip - high * 0.03));
      ute.scale.setScalar(size);
      this.smoke(dt, size, ahead, off > 0);
      // Down after him, but not as fast as he's shrinking, so he goes from a ute to a speck.
      const far = mix(24, 5, ease(off));
      const chase = ute.position.clone().addScaledVector(out, far * 0.85).addScaledVector(ahead, -far * 0.5).add(new THREE.Vector3(far * 0.1, 0, 0));
      back.lerp(chase, ease(off / 0.85));
      at.lerp(ute.position, ease(off / 0.6));
    }
    camera.position.copy(back);
    camera.up.set(0, 1, 0);
    camera.lookAt(at);
  }

  private smoke(dt: number, size: number, ahead: THREE.Vector3, flat: boolean): void {
    const [at, push] = [new THREE.Vector3(), new THREE.Vector3()];
    for (this.due += dt * 46; this.due > 1; this.due--) {
      const side = Math.random() < 0.5 ? -1 : 1;
      at.set(-1.3, 0.35, side * 0.6);
      this.ute.updateMatrixWorld();
      this.ute.localToWorld(at);
      push.copy(ahead).multiplyScalar(-size * 3).add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5).multiplyScalar(size * 1.4));
      if (flat && Math.random() < 0.6) this.puffs.puff(at, push, FLAME, size * 0.75, size * 0.15, 0.4, 0.95);
      else this.puffs.puff(at, push, SMOKE, size * 0.35, size * 1.3, 0.75, 0.6);
    }
  }

  /** Down through the clouds, a real size again. They go past him, and round again for as long as it takes. */
  private fall(): void {
    const { camera, ute, below, age } = this;
    ute.scale.setScalar(1);
    ute.position.set(Math.sin(below * 2.1) * 0.5, Math.sin(below * 3.3) * 0.35, 0);
    ute.rotation.set(Math.sin(below * 2.6) * 0.35, 0.5 + Math.sin(below * 1.3) * 0.4, -0.5 + Math.sin(below * 3.1) * 0.22);
    this.puffy.forEach((each, i) => (each.position.y = ((((age - DOWN) * 46) / 60 + i / 2) % 1) * 120 - 60));
    camera.position.set(3.6, 5.6, 6.2).multiplyScalar(1.7 + below * 0.3); // and away from us
    camera.up.set(0, 1, 0);
    camera.lookAt(ute.position.x * 0.5, 0.7, 0);
  }

  dispose(): void {
    this.otto.dispose();
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh || o instanceof THREE.Points) || (o.material as THREE.Material).userData.shared) return;
      let up: THREE.Object3D | null = o;
      while (up && up !== this.ute) up = up.parent;
      if (up) return;
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    });
  }
}

const FLAME = new THREE.Color("#ff9d2e");
const SMOKE = new THREE.Color("#ffffff");
