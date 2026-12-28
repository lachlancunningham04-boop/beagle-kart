import type { KartState } from "@beagle/protocol";
import * as THREE from "three";
import { wrapAngle } from "@beagle/kart";
import { toWorld } from "./kit";
import { under } from "./relief";

/** Rides behind the kart, a beat late into corners, and stretches out on a boost. */
export class ChaseCamera {
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.3, 900);
  private heading: number | null = null;
  private stretch = 0;
  private shake = 0;
  private lastSpeed = 0;
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** Jump straight to the kart next frame, for a restart. */
  cut(): void {
    this.heading = null;
    this.stretch = this.shake = 0;
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
  }

  update(kart: KartState, time: number, dt: number): void {
    if (this.heading === null) this.heading = kart.heading;
    this.heading += wrapAngle(kart.heading - this.heading) * (1 - Math.exp(-dt * 5.5));
    const boosting = kart.boostLeft > 0 ? 1 : 0;
    this.stretch += (boosting - this.stretch) * (1 - Math.exp(-dt * 4));
    if (this.lastSpeed - kart.speed > 1.1) this.shake = 1; // clipped a barrier
    this.lastSpeed = kart.speed;
    this.shake *= Math.exp(-dt * 7);

    const tall = this.camera.aspect < 1;
    const back = (tall ? 7.4 : 6.1) + (this.calm ? 0 : this.stretch * 0.7);
    const up = tall ? 4 : 3.35;
    /** A spot along the way we are looking, `lift` above the road there, so crests and dips show. */
    const spot = (along: number, lift: number) => {
      const x = kart.x + Math.cos(this.heading!) * along;
      const y = kart.y + Math.sin(this.heading!) * along;
      return toWorld(x, y, under(x, y, kart.s) + lift);
    };
    const eye = spot(-back, up);
    const aim = spot(5, tall ? 1.5 : 1.35);
    if (!this.calm) {
      eye.y += Math.sin(time * 61) * this.shake * 0.11;
      eye.x += Math.sin(time * 47) * this.shake * 0.09;
    }
    this.camera.clearViewOffset();
    this.camera.position.copy(eye);
    this.camera.lookAt(aim);
    // The faster it goes, the wider it looks, which is most of what makes fast feel fast.
    this.lens(this.calm ? 0 : this.stretch * 7 + Math.min(1, kart.speed / 27) * 5 - 1);
  }

  /** The title view, with a mate in frame once one turns up: a slow look around the front of the van, in the part the menu leaves clear. */
  showOff(kart: KartState, mate: KartState | null, time: number, menu: { left: number; bottom: number }): void {
    const angle = kart.heading + 0.5 + Math.sin(time * 0.22) * 0.2;
    const tall = this.camera.aspect < 1;
    const away = (tall ? 7.6 : 7) + (mate ? 3 : 0);
    const x = mate ? (kart.x + mate.x) / 2 : kart.x;
    const y = mate ? (kart.y + mate.y) / 2 : kart.y;
    const floor = under(kart.x, kart.y, kart.s);
    const centre = toWorld(x, y, floor + (tall ? 2.35 : 2.15));
    this.camera.position.copy(
      toWorld(x + Math.cos(angle) * away, y + Math.sin(angle) * away, floor + 3),
    );
    this.camera.lookAt(centre);
    const { innerWidth: w, innerHeight: h } = window;
    this.camera.setViewOffset(w, h, -menu.left / 2, menu.bottom / 2, w, h);
    this.lens(-8);
  }

  private lens(extra: number): void {
    // Keep enough of the road in view sideways when the phone is upright.
    const wide = 58 + extra;
    const { aspect } = this.camera;
    const upright = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(50 + extra * 0.7) / 2) / aspect));
    this.camera.fov = Math.min(78, aspect < 1 ? Math.max(wide, upright) : wide);
    this.camera.updateProjectionMatrix();
  }
}
