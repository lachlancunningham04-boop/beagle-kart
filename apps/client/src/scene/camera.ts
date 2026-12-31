import type { KartState } from "@beagle/protocol";
import * as THREE from "three";
import { FEEL, height, wrapAngle } from "@beagle/kart";
import { toWorld } from "./kit";
import { beneath, below, hemmed, under } from "./relief";

const FOLLOW = 0.18; // seconds it runs behind the kart into a corner
const SETTLE = 0.12; // and over a bump
const OPENING = 2.3; // seconds it takes over coming down to the start line, a second before the lights go green
const LEAN = THREE.MathUtils.degToRad(3); // in a full drift

/**
 * How wide it looks, up and down, and how far back it sits. It goes 52 degrees standing still, 62 flat out
 * and 71 on a boost, and moves in as it widens, so the kart stays about a third of the screen high.
 * `pace` and `push` go from 0 to 1.
 */
export function framing(pace: number, push: number, tall: boolean): { fov: number; back: number; up: number } {
  const wider = pace * 10 + push * 9;
  // An upright phone needs a lot more, or you can't see the sides of the road.
  if (tall) return { fov: 70 + wider * 0.6, back: 7.4, up: 4 };
  const back = 8.3 - wider * 0.108;
  return { fov: 52 + wider, back, up: 1.05 + back * 0.38 };
}

/** Rides behind the kart, a beat late into corners, leans into a drift, and opens right up on a boost. */
export class ChaseCamera {
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.3, 900);
  private heading: number | null = null;
  private stretch = 0;
  private shake = 0;
  private lastSpeed = 0;
  private pace = 0;
  private lean = 0;
  private floor = 0;
  private lift = 0;
  private deep = 0; // 1 in a tunnel
  /** How much of a rush we are in, from 0 to 1, for smearing the edges of the picture. */
  rush = 0;
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  private opening: { at: THREE.Vector3; reach: number; from: THREE.Vector3; left: number } | null = null;

  /** Starts the race on something worth seeing, from a spot with a good view, before it comes down behind it. */
  open(at: THREE.Vector3, reach: number, from: THREE.Vector3): void {
    if (!this.calm) this.opening = { at, reach, from, left: OPENING };
  }

  /** Still admiring the view. The weather holds off until it's done. */
  get looking(): boolean {
    return this.opening !== null && this.opening.left > OPENING * 0.5;
  }

  /** Jump straight to the kart next frame, for a restart. */
  cut(): void {
    this.heading = this.opening = null;
    this.stretch = this.lift = this.shake = this.pace = this.lean = 0;
  }

  /** A knock, from 0 to 1. */
  jolt(by: number): void {
    this.shake = Math.max(this.shake, by);
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
  }

  update(kart: KartState, time: number, dt: number): void {
    const ground = beneath(kart);
    if (this.heading === null) {
      this.heading = kart.heading;
      this.floor = ground;
    }
    this.heading += wrapAngle(kart.heading - this.heading) * (1 - Math.exp(-dt / FOLLOW));
    this.floor += (ground - this.floor) * (1 - Math.exp(-dt / SETTLE));
    this.floor = THREE.MathUtils.clamp(this.floor, ground - 1, ground + 1); // after a stall it could be a whole hill behind, and under it
    this.lift += (height(kart) * 0.45 - this.lift) * (1 - Math.exp(-dt / SETTLE)); // some of the way up with it, or you'd miss the jump
    const boosting = kart.turbo > 0 ? 1.35 : kart.boostLeft > 0 ? 1 : 0;
    this.stretch += (boosting - this.stretch) * (1 - Math.exp(-dt * 4));
    if (this.lastSpeed - kart.speed > 1.1) this.shake = 1; // clipped a barrier
    this.lastSpeed = kart.speed;
    this.shake *= Math.exp(-dt * 7);

    const tall = this.camera.aspect < 1;
    this.pace += (Math.min(1, Math.abs(kart.speed) / FEEL.topSpeed) - this.pace) * (1 - Math.exp(-dt * 5));
    const drifting = kart.driftDir ? THREE.MathUtils.clamp(kart.slip / FEEL.driftSlip, -1, 1) : 0;
    this.lean += (drifting * LEAN - this.lean) * (1 - Math.exp(-dt / FOLLOW));
    const { fov, back, up } = this.calm ? framing(0.5, 0, tall) : framing(this.pace, this.stretch, tall);
    this.rush = this.calm ? 0 : Math.max(0, this.pace * 2 - 1) * 0.6 + this.stretch * 0.4;
    const late = this.floor - ground + this.lift;
    /** A spot along the way we are looking, `lift` above the road there, so crests and dips show. */
    const spot = (along: number, lift: number) => {
      const x = kart.x + Math.cos(this.heading!) * along;
      const y = kart.y + Math.sin(this.heading!) * along;
      return toWorld(x, y, under(x, y, kart.s, kart.fork) + late + lift);
    };
    this.deep += (Number(below(kart)) - this.deep) * (1 - Math.exp(-dt * 3));
    const eye = spot(-back, up * (1 - 0.28 * this.deep)); // there's a roof down there
    if (below(kart)) {
      const [x, y] = hemmed(kart, eye.x, -eye.z);
      eye.x += (x - eye.x) * this.deep;
      eye.z += (-y - eye.z) * this.deep;
    }
    const aim = spot(5, tall ? 1.5 : 1.35);
    if (!this.calm) {
      eye.y += Math.sin(time * 61) * this.shake * 0.11;
      eye.x += Math.sin(time * 47) * this.shake * 0.09;
      // The road coming up through the wheels. You should only notice if it stopped.
      const buzz = this.pace ** 2 * 0.011 + this.stretch * 0.007;
      eye.y += (Math.sin(time * 53) + Math.sin(time * 31.7)) * buzz * 0.5;
      eye.x += Math.sin(time * 43.3) * buzz * 0.6;
    }
    this.camera.clearViewOffset();
    this.camera.position.copy(eye);
    this.camera.lookAt(aim);
    if (!this.calm) this.camera.rotateZ(this.lean);
    this.camera.fov = fov;
    if (this.opening) this.comeDown(this.opening, dt);
    this.camera.updateProjectionMatrix();
  }

  private comeDown(opening: NonNullable<ChaseCamera["opening"]>, dt: number): void {
    opening.left -= dt;
    if (opening.left <= 0) return void (this.opening = null);
    const { camera } = this;
    const done = 1 - opening.left / OPENING;
    const down = THREE.MathUtils.smootherstep(done, 0.42, 1);
    const [home, facing] = [camera.position.clone(), camera.quaternion.clone()];
    camera.position.copy(opening.from);
    camera.lookAt(opening.at.x, opening.at.y + opening.reach * 0.35, opening.at.z); // a bit low in the picture, so its name can go over the top
    // Close enough to fill a good part of the picture, and creeping in while we look.
    const wide = THREE.MathUtils.radToDeg(2 * Math.atan((opening.reach * 1.45) / camera.position.distanceTo(opening.at) / Math.min(1, camera.aspect)));
    const fov = THREE.MathUtils.clamp(wide, 9, 62) * (1.12 - 0.12 * Math.min(1, done / 0.42));
    const hop = Math.min(45, opening.from.distanceTo(home) * 0.15); // over the roofs on the way back
    camera.position.lerp(home, down);
    camera.position.y += Math.sin(Math.PI * down) * hop;
    camera.quaternion.slerp(facing, down);
    camera.fov = THREE.MathUtils.lerp(fov, camera.fov, down);
    this.rush = 0;
  }

  /** The title view, with a mate in frame once one turns up: a slow look around the front of the van, in the part the menu leaves clear. */
  showOff(kart: KartState, mate: KartState | null, time: number, menu: { left: number; bottom: number }): void {
    const angle = kart.heading + 0.5 + Math.sin(time * 0.22) * 0.2;
    const tall = this.camera.aspect < 1;
    const whole = !tall && !menu.bottom; // the full height of the screen, so there's room for the start line
    const away = (tall ? 8.6 : whole ? 8.4 : 7) + (mate ? 3 : 0);
    const x = mate ? (kart.x + mate.x) / 2 : kart.x;
    const y = mate ? (kart.y + mate.y) / 2 : kart.y;
    const floor = beneath(kart);
    const centre = toWorld(x, y, floor + (tall ? 2.95 : whole ? 1.35 : 2.15));
    this.camera.position.copy(
      toWorld(x + Math.cos(angle) * away, y + Math.sin(angle) * away, floor + (tall ? 3.4 : 3)),
    );
    this.camera.lookAt(centre);
    const { innerWidth: w, innerHeight: h } = window;
    this.camera.setViewOffset(w, h, -menu.left / 2, menu.bottom / 2, w, h);
    // Keep enough of it in view sideways when the phone is upright.
    const { aspect } = this.camera;
    const upright = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(44.4) / 2) / aspect));
    this.camera.fov = Math.min(78, tall ? Math.max(50, upright) : 50);
    this.camera.updateProjectionMatrix();
    this.rush = 0;
  }
}
