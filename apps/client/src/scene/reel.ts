// The race as they'd show it on the telly: from the kerb, from a helicopter, from the car in front.
// One camera at a time, and each picks a spot near a dog who has somebody on his tail.

import { progress, wrapAngle, type Road } from "@beagle/kart";
import type { KartState, RaceState } from "@beagle/protocol";
import * as THREE from "three";
import { toWorld } from "./kit";
import { ground, under } from "./relief";

const DROP = 1.7; // seconds for Otto to come down out of the sky
const HIGH = 85; // metres up he starts
const FAR = 58; // metres off the wide shots are
const GRID = 5.6; // seconds on the start, from the first we see of him

type Shot = "grid" | "kerb" | "sky" | "nose" | "side" | "drone" | "far";
const ORDER: readonly Shot[] = ["kerb", "sky", "nose", "kerb", "far", "side", "drone", "kerb", "sky", "side"];
const LASTS: Record<Shot, number> = { grid: GRID, kerb: 4.6, sky: 4.6, nose: 3.6, side: 3.6, drone: 4.4, far: 4.8 };

const ease = (t: number) => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};
const place = (kart: KartState, up: number) => toWorld(kart.x, kart.y, under(kart.x, kart.y, kart.s) + up);

export class Reel {
  private shot: Shot = "grid";
  private next = 0;
  private age = 0;
  private side: 1 | -1 = 1;
  private star = "";
  private post = 0; // how far round the road the one on the kerb is
  private turn = 0; // which way round the camera is, for the ones that move
  private fresh = true;
  private readonly spot = new THREE.Vector3();
  private readonly look = new THREE.Vector3();

  /** `cut` is told when the shot changes. */
  constructor(private readonly road: Road, private readonly cut: () => void) {}

  /** How high Otto still is, and then his bounce. */
  get lift(): number {
    if (this.shot !== "grid") return 0;
    const t = this.age / DROP;
    if (t < 1) return HIGH * (1 - t ** 1.7);
    const after = this.age - DROP;
    return Math.abs(Math.sin(after * 7.5)) * 1.7 * Math.exp(-after * 4.2);
  }

  get landed(): boolean {
    return this.shot !== "grid" || this.age >= DROP;
  }

  /** Call before drawing the karts. True when it has moved on to another shot. */
  advance(dt: number, race: RaceState): boolean {
    this.age += dt;
    if (this.age < LASTS[this.shot] && !this.missed(race)) return false;
    this.go(ORDER[this.next++ % ORDER.length]!);
    this.cut();
    this.star = this.pick(race);
    return true;
  }

  /** From the kerb, once they've gone by there's nothing left to see. */
  private missed({ karts }: RaceState): boolean {
    if (this.shot !== "kerb" || this.fresh || this.age < 1.5) return false;
    const star = karts.find((k) => k.id === this.star) ?? karts[0]!;
    const past = this.road.between(this.post, star.s);
    return past > 26 && past < this.road.length / 2;
  }

  /** For checking one from a script. */
  go(shot: Shot): void {
    this.shot = shot;
    this.age = 0;
    this.side = this.side > 0 ? -1 : 1;
    this.fresh = true;
  }

  /** Whoever has a rival closest behind. */
  private pick({ karts }: RaceState): string {
    const order = karts.map((k) => ({ id: k.id, at: progress(this.road, k) })).sort((a, b) => b.at - a.at);
    const gaps = order.map((k, i) => (order[i + 1] ? k.at - order[i + 1]!.at : Infinity));
    return order[gaps.indexOf(Math.min(...gaps))]!.id;
  }

  update(camera: THREE.PerspectiveCamera, karts: KartState[], dt: number): void {
    const star = karts.find((k) => k.id === this.star) ?? karts[0]!;
    const { road, side, age, spot, look } = this;
    const tall = camera.aspect < 1;
    const follow = (rate: number) => (this.fresh ? 1 : 1 - Math.exp(-rate * dt));
    // Aim between him and the one behind, so there's a race in the picture and not just a dog.
    const near = karts.filter((k) => k !== star && Math.hypot(k.x - star.x, k.y - star.y) < 14);
    const pack = near.reduce((sum, k) => sum.add(place(k, 0.9)), place(star, 0.9).multiplyScalar(2)).divideScalar(near.length + 2);
    let fov = 50;

    if (this.shot === "grid") {
      const { x, y, s, heading } = star;
      const p = ease(age / DROP);
      const from = toWorld(x - Math.cos(heading) * 13, y - Math.sin(heading) * 13, under(x, y, s) + HIGH + 16);
      const low = road.edge(s + 15, -1, -0.6);
      spot.lerpVectors(from, toWorld(low.x, low.y, under(low.x, low.y, s + 15) + 1.5), p ** 1.6);
      look.copy(place(star, 0.9 + this.lift));
      if (this.landed) look.y = Math.min(look.y, place(star, 1.8).y);
      // Then swing round after them.
      if (age > DROP + 1.7) look.copy(pack);
      fov = 62 - p * 16;
      const knock = Math.max(0, age - DROP);
      if (this.landed) spot.y += Math.sin(knock * 55) * 0.16 * Math.exp(-knock * 7);
    } else if (this.shot === "kerb") {
      if (this.fresh) {
        const at = (this.post = road.wrap(star.s + 44));
        // On the outside of a bend, or the fence gets in the way.
        const bend = wrapAngle(road.at(at + 28).heading - road.at(at - 34).heading);
        if (Math.abs(bend) > 0.12) this.side = bend > 0 ? -1 : 1;
        const { x, y } = road.edge(at, this.side, -0.7);
        spot.copy(toWorld(x, y, under(x, y, at) + 1.3));
      }
      look.lerp(pack, follow(14));
      // A long lens that lets go as they come by.
      fov = THREE.MathUtils.radToDeg(2 * Math.atan(4.6 / Math.max(3, spot.distanceTo(pack))));
      fov = Math.min(64, Math.max(15, fov));
    } else if (this.shot === "sky") {
      if (this.fresh) this.turn = star.heading + 2.4 * side;
      this.turn += dt * 0.22 * side;
      look.lerp(pack, follow(5));
      spot.set(look.x + Math.cos(this.turn) * 16, look.y + 19 - age * 1.5, look.z - Math.sin(this.turn) * 16);
      fov = 46;
    } else if (this.shot === "far") {
      // Out over the water, or wherever the land is lowest, looking back across town.
      if (this.fresh) {
        const ways = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6);
        const low = (a: number) => ground(star.x + Math.cos(a) * FAR, star.y + Math.sin(a) * FAR);
        this.turn = ways.reduce((a, b) => (low(b) < low(a) ? b : a));
      }
      look.lerp(pack, follow(4));
      const a = this.turn + age * 0.05 * side;
      if (this.fresh) spot.copy(toWorld(star.x + Math.cos(a) * FAR, star.y + Math.sin(a) * FAR, 0)).setY(look.y + 27);
      spot.y -= dt * 1.2;
      fov = 33 - age * 2;
    } else {
      if (this.fresh) this.turn = star.heading;
      this.turn += wrapAngle(star.heading - this.turn) * follow(5);
      const back = (along: number, up: number) => {
        const x = star.x + Math.cos(this.turn) * along;
        const y = star.y + Math.sin(this.turn) * along;
        return toWorld(x, y, under(x, y, star.s) + up);
      };
      if (this.shot === "nose") {
        spot.copy(back(6.4 + age * 0.35, 1.25));
        look.copy(place(star, 1.15));
        fov = 54;
      } else if (this.shot === "side") {
        const at = star.s + 5.5 - age * 2.2;
        const { x, y } = road.edge(at, side, -0.3);
        spot.lerp(toWorld(x, y, under(x, y, at) + 1.05), follow(12));
        look.lerp(place(star, 1), follow(20));
        fov = 58;
      } else {
        const down = ease(age / 2.6);
        spot.copy(back(-20 + down * 12, 21 - down * 17.6));
        look.copy(back(4, 1));
        fov = 56 + down * 8;
      }
    }
    this.fresh = false;
    camera.clearViewOffset();
    camera.position.copy(spot);
    camera.lookAt(look);
    camera.fov = tall ? Math.min(82, fov * 1.45) : fov;
    camera.updateProjectionMatrix();
  }
}
