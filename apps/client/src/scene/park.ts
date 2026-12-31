// The Yard: the dog park everyone waits in. Nothing here counts for anything, so it's worked out on
// this phone, and mates only hear where each other's dogs are and where the ball went.

import { botId, botOf, wrapAngle } from "@beagle/kart";
import { YARD_SIZE, dressUp, type KartState, type Yard, type YardBall, type YardSpot } from "@beagle/protocol";
import * as THREE from "three";
import type { Controls } from "../controls";
import { Field, type Driver } from "./field";
import { lighting, type Light } from "./hours";
import { aim } from "./sun";
import { Batch, PAINT, paintedTexture, seeded, toWorld } from "./kit";
import type { Look } from "./looks";
import { Ball, Cone, Drum } from "./lowpoly";
import { Puffs } from "./puffs";
import { stand } from "./relief";
import { shady } from "./shade";
import { sky } from "./sky";
import { bush, deckChair, flowers, gumTree, house, picnicTable, tree, tuft, umbrella } from "./town";

const FEEL = { top: 17, pull: 13, stop: 30, back: -5, turn: 2.5, gravity: 24 };
const HUMPS = [
  { x: -15, y: 12, r: 6.5, h: 1.7 },
  { x: 17, y: 11, r: 7.5, h: 2.1 },
];
const PUDDLE = { x: -9, y: -18, r: 4.4 };
const HYDRANT = 0.9; // in the very middle, and this big
const BALL = 1.15; // metres
const KEEN = 9; // seconds the dog keeps going with nobody steering
const PAWS = 1.1; // how far a kart reaches

/** The lie of the grass. */
function lawn(x: number, y: number): number {
  let up = 0;
  for (const hump of HUMPS) {
    const d = Math.hypot(x - hump.x, y - hump.y) / hump.r;
    if (d < 1) up += hump.h * Math.cos((d * Math.PI) / 2) ** 2;
  }
  return up;
}

export interface ParkEars {
  splash(): void;
  boing(speed: number): void;
}

interface Dog {
  kart: KartState;
  to: YardSpot | null; // where a mate's was last heard of
  up: number; // off the ground
  rise: number;
  wet: number; // seconds of dripping left
}

/** The park and its fence, for working out the shade. */
const ROOM = YARD_SIZE + 14;
export const YARD_BOX = [-ROOM, -ROOM, ROOM * 2, ROOM * 2] as const;

export class Park {
  readonly scene = new THREE.Scene();
  private readonly dogs = new Map<string, Dog>();
  private readonly puffs = new Puffs();
  readonly sun = new THREE.DirectionalLight();
  private readonly field: Field;
  private readonly daylight: ReturnType<typeof lighting>;
  private readonly ballMesh: THREE.Mesh;
  private readonly spin = new THREE.Quaternion();
  private readonly sign: THREE.CanvasTexture;
  private readonly board: CanvasRenderingContext2D;
  private words = "";
  private ball = { x: 8, y: -7, vx: 0, vy: 0, up: 0, rise: 0 };
  private owner: string | null = null; // whoever touched it last, and so says where it is
  private myId = "";
  private keen = 0;
  private squirt = 0;
  private due = 0;
  private steer = 0;

  constructor(look: Look, private readonly ears: ParkEars) {
    const { scene } = this;
    scene.fog = new THREE.Fog(look.haze, 70, 700);
    const light = new THREE.HemisphereLight();
    const { sun } = this;
    this.daylight = lighting(scene.fog as THREE.Fog, light, sun, look);
    aim(sun);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.1;
    sun.shadow.radius = 1.7;
    sun.shadow.intensity = 0.78;
    Object.assign(sun.shadow.camera, { left: -ROOM, right: ROOM, top: ROOM, bottom: -ROOM, near: 150, far: 480 });
    this.field = new Field((at) => this.puffs.puff(at, new THREE.Vector3(0, 1.4, 0), DROP, 0.3, 0.1, 0.5, 0.85));

    const ball = new Batch(3);
    [PAINT.red, PAINT.white, PAINT.blue, PAINT.white, PAINT.mustard, PAINT.white].forEach((paint, i) =>
      ball.add(new Ball(BALL, 5, 14, (i * Math.PI) / 3, Math.PI / 3), paint),
    );
    this.ballMesh = ball.mesh(false);

    this.sign = paintedTexture(1024, 256, () => undefined);
    this.board = (this.sign.image as HTMLCanvasElement).getContext("2d")!;
    scene.add(sky(look), light, sun, sun.target, grounds(look), furniture(look), gate(this.sign), puddle(), this.ballMesh, this.field.root, this.puffs.points);
    this.welcome("");
  }

  /** What the sign on the gate says, under the name. */
  welcome(next: string): void {
    const words = next || "Drive, howl, kick the ball";
    if (words === this.words) return;
    this.words = words;
    const g = this.board;
    g.fillStyle = PAINT.navy;
    g.fillRect(0, 0, 1024, 256);
    g.fillStyle = PAINT.white;
    g.fillRect(14, 14, 996, 228);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = PAINT.red;
    g.font = "110px 'Titan One', 'Arial Black', sans-serif";
    g.fillText("The Yard", 512, 92, 940);
    g.fillStyle = PAINT.navy;
    g.font = "58px 'Titan One', 'Arial Black', sans-serif";
    g.fillText(words, 512, 190, 940);
    this.sign.needsUpdate = true;
  }

  /** Who's in the park. Bots bring themselves. */
  cast(drivers: Driver[], myId: string): void {
    const mine = this.dogs.get(this.myId)?.kart;
    const changed = this.myId !== myId;
    this.myId = myId;
    for (const id of this.dogs.keys()) if (!drivers.some((d) => d.id === id)) this.dogs.delete(id);
    for (const { id, slot } of drivers) {
      if (this.dogs.has(id)) continue;
      // Everybody comes in through the gate and stops in a line along the south side, each in their own spot.
      const x = (slot % 2 ? 1 : -1) * Math.ceil(slot / 2) * 3.4;
      const kart = parked(id, x, -YARD_SIZE + 12 + Math.abs(x) * 0.3);
      // We may have been driving about already, before we heard who we are.
      if (changed && mine && id === myId && this.keen > 0) Object.assign(kart, mine, { id });
      this.dogs.set(id, { kart, to: null, up: 0, rise: 0, wet: 0 });
    }
    this.field.cast(drivers, myId);
  }

  say(id: string, words: string): void {
    this.field.say(id, words);
  }

  /** Metres from our dog to theirs. */
  away(id: string): number {
    const [a, b] = [this.dogs.get(id)?.kart, this.dogs.get(this.myId)?.kart];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 40;
  }

  hear({ karts, ball, by }: Yard): void {
    for (const [id, spot] of Object.entries(karts)) {
      const dog = this.dogs.get(id);
      if (!dog || id === this.myId) continue;
      if (!dog.to) Object.assign(dog.kart, { x: spot[0], y: spot[1], heading: spot[2] });
      dog.to = [...spot];
    }
    if (!ball || by === this.myId) return;
    this.owner = by;
    const { x, y } = this.ball;
    const [bx, by_, vx, vy] = ball;
    const near = Math.hypot(bx - x, by_ - y) < 4; // glide there, unless it's miles out
    Object.assign(this.ball, { x: near ? x + (bx - x) * 0.4 : bx, y: near ? y + (by_ - y) * 0.4 : by_, vx, vy });
  }

  /** What to tell everyone else. */
  news(): { at: YardSpot; ball: YardBall | null } | null {
    const kart = this.dogs.get(this.myId)?.kart;
    if (!kart) return null;
    const { x, y, vx, vy } = this.ball;
    const short = (n: number) => Math.round(n * 100) / 100;
    return {
      at: [short(kart.x), short(kart.y), short(kart.heading), short(kart.speed), short(kart.slip)],
      ball: this.owner === this.myId ? [short(x), short(y), short(vx), short(vy)] : null,
    };
  }

  get me(): KartState {
    return this.dogs.get(this.myId)!.kart;
  }

  /** One tick. Null controls and the dog sits where it is. */
  step(controls: Controls | null, dt: number): void {
    const mine = this.dogs.get(this.myId);
    this.steer = controls?.steer ?? 0;
    if (controls && (Math.abs(controls.steer) > 0.05 || controls.brake || controls.drift)) this.keen = KEEN;
    if (!controls) this.keen = 0;
    this.keen -= dt;
    if (mine) this.drive(mine, controls, dt);
    this.roll(dt);
  }

  private drive(dog: Dog, controls: Controls | null, dt: number): void {
    const { kart } = dog;
    const { steer, brake, drift } = controls ?? { steer: 0, brake: false, drift: false };
    const target = brake ? FEEL.back : this.keen > 0 ? FEEL.top : 0;
    const rate = (brake ? FEEL.stop : target ? FEEL.pull : 9) * dt;
    kart.speed += Math.max(-rate, Math.min(rate, target - kart.speed));
    const grip = Math.min(1, Math.abs(kart.speed) / 6) * Math.sign(kart.speed);
    const sliding = drift && kart.speed > 6;
    kart.driftDir = sliding ? (Math.sign(steer) as KartState["driftDir"]) : 0;
    kart.heading = wrapAngle(kart.heading - steer * FEEL.turn * grip * (sliding ? 1.45 : 1) * dt);
    kart.slip += ((sliding ? -steer * 0.62 : 0) - kart.slip) * Math.min(1, dt * 6);
    kart.x += Math.cos(kart.heading) * kart.speed * dt;
    kart.y += Math.sin(kart.heading) * kart.speed * dt;

    const out = Math.hypot(kart.x, kart.y);
    if (out > YARD_SIZE - PAWS) this.bounce(kart, -kart.x / out, -kart.y / out, out - YARD_SIZE + PAWS);
    if (out < HYDRANT + PAWS) {
      if (kart.speed > 4) this.squirt = 2.2;
      this.bounce(kart, out ? kart.x / out : 1, out ? kart.y / out : 0, HYDRANT + PAWS - out);
    }
    for (const other of this.dogs.values()) {
      if (other === dog) continue;
      const [dx, dy] = [kart.x - other.kart.x, kart.y - other.kart.y];
      const gap = Math.hypot(dx, dy) || 1;
      if (gap < PAWS * 2) this.bounce(kart, dx / gap, dy / gap, PAWS * 2 - gap);
    }
    if (Math.hypot(kart.x - PUDDLE.x, kart.y - PUDDLE.y) < PUDDLE.r && kart.speed > 4) {
      if (dog.wet <= 0) this.ears.splash();
      dog.wet = 1.5;
    }
  }

  /** Off something: `nx, ny` points away from it, and `deep` is how far in we got. */
  private bounce(kart: KartState, nx: number, ny: number, deep: number): void {
    kart.x += nx * deep;
    kart.y += ny * deep;
    const into = -(Math.cos(kart.heading) * nx + Math.sin(kart.heading) * ny) * kart.speed;
    if (into <= 0) return;
    const vx = Math.cos(kart.heading) * kart.speed + nx * into * 1.5;
    const vy = Math.sin(kart.heading) * kart.speed + ny * into * 1.5;
    if (into > 4) this.ears.boing(into);
    if (kart.speed > 0) kart.heading = Math.atan2(vy, vx);
    kart.speed = Math.sign(kart.speed) * Math.hypot(vx, vy) * 0.8;
  }

  private roll(dt: number): void {
    const { ball } = this;
    // Only whoever touched it last knows who it hits next. Everyone else hears about it.
    const kicking = this.owner === null || this.owner === this.myId ? this.dogs.values() : [this.dogs.get(this.myId)];
    for (const dog of kicking) {
      if (!dog) continue;
      const { kart } = dog;
      const [dx, dy] = [ball.x - kart.x, ball.y - kart.y];
      const gap = Math.hypot(dx, dy) || 1;
      if (gap > BALL + PAWS || ball.up > 1.8) continue;
      const [nx, ny] = [dx / gap, dy / gap];
      const closing = Math.cos(kart.heading) * kart.speed * nx + Math.sin(kart.heading) * kart.speed * ny - (ball.vx * nx + ball.vy * ny);
      ball.x += nx * (BALL + PAWS - gap);
      ball.y += ny * (BALL + PAWS - gap);
      if (kart.id === this.myId) this.owner = this.myId;
      if (closing <= 0) continue;
      ball.vx += nx * closing * 1.55;
      ball.vy += ny * closing * 1.55;
      if (closing > 3) {
        ball.rise = Math.min(8, closing * 0.45);
        this.ears.boing(closing * 0.6);
      }
    }
    const out = Math.hypot(ball.x, ball.y);
    const off = (nx: number, ny: number, deep: number) => {
      ball.x += nx * deep;
      ball.y += ny * deep;
      const into = -(ball.vx * nx + ball.vy * ny);
      if (into > 0) [ball.vx, ball.vy] = [ball.vx + nx * into * 1.75, ball.vy + ny * into * 1.75];
    };
    if (out > YARD_SIZE - BALL) off(-ball.x / out, -ball.y / out, out - YARD_SIZE + BALL);
    if (out < HYDRANT + BALL) off(out ? ball.x / out : 1, out ? ball.y / out : 0, HYDRANT + BALL - out);
    // It runs down the humps as well.
    const lean = (dx: number, dy: number) => (lawn(ball.x + dx, ball.y + dy) - lawn(ball.x - dx, ball.y - dy)) / 0.6;
    const slow = Math.exp(-dt * 0.75);
    ball.vx = (ball.vx - lean(0.3, 0) * 9 * dt) * slow;
    ball.vy = (ball.vy - lean(0, 0.3) * 9 * dt) * slow;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.rise -= FEEL.gravity * dt;
    ball.up += ball.rise * dt;
    if (ball.up < 0) [ball.up, ball.rise] = [0, ball.rise < -3 ? -ball.rise * 0.55 : 0];
  }

  /** Once a frame, before drawing. */
  update(time: number, dt: number, eye: THREE.Vector3, now: Light): void {
    stand(this.lie);
    const ease = 1 - Math.exp(-dt * 9);
    for (const [id, dog] of this.dogs) {
      const { kart, to } = dog;
      const was = lawn(kart.x, kart.y);
      const bot = botOf(id);
      if (bot) trot(kart, id, dt);
      else if (id !== this.myId && to) {
        // Carry on the way it was going, and ease over to where it really is.
        to[0] += Math.cos(to[2]) * to[3] * dt;
        to[1] += Math.sin(to[2]) * to[3] * dt;
        const out = Math.max(1, Math.hypot(to[0], to[1]) / (YARD_SIZE - PAWS));
        [to[0], to[1]] = [to[0] / out, to[1] / out];
        kart.x += (to[0] - kart.x) * ease;
        kart.y += (to[1] - kart.y) * ease;
        kart.heading += wrapAngle(to[2] - kart.heading) * ease;
        kart.speed += (to[3] - kart.speed) * ease;
        kart.slip += (to[4] - kart.slip) * ease;
      }
      this.leap(dog, id === this.myId ? null : was, dt);
      this.kickUp(dog, dt);
    }
    const karts = [...this.dogs.values()].map((d) => d.kart);
    this.field.update(karts, this.myId, this.steer, eye, time, dt);
    for (const [id, dog] of this.dogs) this.field.lift(id, dog.up);

    const { ball } = this;
    this.ballMesh.position.copy(toWorld(ball.x, ball.y, lawn(ball.x, ball.y) + BALL + ball.up));
    const pace = Math.hypot(ball.vx, ball.vy);
    if (pace > 0.05) {
      this.spin.setFromAxisAngle(AXIS.set(-ball.vy / pace, 0, -ball.vx / pace).negate(), (-pace * dt) / BALL);
      this.ballMesh.quaternion.premultiply(this.spin);
    }
    this.squirt -= dt;
    for (this.due += this.squirt > 0 ? dt * 60 : 0; this.due > 1; this.due--) {
      PUSH.set((Math.random() - 0.5) * 3, 7 + Math.random() * 3, (Math.random() - 0.5) * 3);
      this.puffs.puff(AT.set(0, 1.7, 0), PUSH, DROP, 0.35, 0.8, 0.9, 0.8);
    }
    this.puffs.update(dt);
    this.daylight.drift(now, dt);
  }

  /** Over the top of a hump with all four wheels off the grass. Everyone's phone works this out for itself. */
  private leap(dog: Dog, was: number | null, dt: number): void {
    const { kart } = dog;
    if (!dt) return;
    const here = lawn(kart.x, kart.y);
    const [dx, dy] = [Math.cos(kart.heading) * kart.speed * dt, Math.sin(kart.heading) * kart.speed * dt];
    const slope = (here - (was ?? lawn(kart.x - dx, kart.y - dy))) / dt; // how fast the ground is going up under it
    if (dog.up <= 0) {
      if (slope < dog.rise - FEEL.gravity * dt - 0.4) dog.up = 0.001;
      else dog.rise = Math.max(-6, Math.min(9, slope));
      if (dog.up <= 0) return;
    }
    dog.rise -= FEEL.gravity * dt;
    dog.up += (dog.rise - slope) * dt;
    if (dog.up <= 0) {
      dog.up = 0;
      dog.rise = 0;
    }
  }

  private kickUp(dog: Dog, dt: number): void {
    const { kart } = dog;
    if (Math.hypot(kart.x - PUDDLE.x, kart.y - PUDDLE.y) < PUDDLE.r && Math.abs(kart.speed) > 4) dog.wet = 1.5;
    dog.wet -= dt;
    const sliding = Math.abs(kart.slip) > 0.2 && kart.speed > 5;
    if ((!sliding && dog.wet <= 0) || dog.up > 0.2 || Math.random() > dt * 45) return;
    const side = Math.random() < 0.5 ? -0.7 : 0.7;
    const facing = kart.heading + kart.slip;
    AT.copy(toWorld(kart.x - Math.cos(facing) - Math.sin(facing) * side, kart.y - Math.sin(facing) + Math.cos(facing) * side, lawn(kart.x, kart.y) + 0.2));
    PUSH.set(Math.random() - 0.5, 1 + Math.random() * (dog.wet > 0 ? 3 : 1), Math.random() - 0.5);
    this.puffs.puff(AT, PUSH, dog.wet > 0 ? DROP : GRASS, 0.25, dog.wet > 0 ? 0.6 : 1.1, 0.6, 0.6);
  }

  setScale(k: number): void {
    this.puffs.setScale(k);
  }

  /** The floor, for the karts and the camera. */
  private readonly lie = (x: number, y: number) => lawn(x, y);
}

const AXIS = new THREE.Vector3();
const AT = new THREE.Vector3();
const PUSH = new THREE.Vector3();
const DROP = new THREE.Color("#8fe0f5");
const GRASS = new THREE.Color("#8ed968");

function parked(id: string, x: number, y: number): KartState {
  return {
    id, x, y, heading: Math.PI / 2, slip: 0, speed: 0, driftDir: 0, driftCharge: 0, boostLeft: 0, scent: [], s: 0, lap: 0, nextGate: 0, finishTick: -1,
    bot: false, rev: 0, tail: 0, item: null, bags: 0, dizzy: 0, cone: 0, outTick: -1, air: 0, leap: 0, close: 0, round: 0, turbo: 0, fork: 0,
  };
}

/** Bots do laps of the park, wandering in and out. By the clock, so they're about the same on every phone. */
function trot(kart: KartState, id: string, dt: number): void {
  const n = [...id].reduce((sum, c) => sum + c.charCodeAt(0), 0);
  const way = n % 2 ? 1 : -1;
  const spot = (at: number): [number, number] => {
    const angle = way * at * (0.34 + (n % 5) * 0.03) + n;
    const out = 17 + (n % 4) * 3 + Math.sin(angle * 3 + n) * 3.5;
    const y = Math.sin(angle) * out;
    return [Math.cos(angle) * out, y < 0 ? y * 0.6 : y]; // clear of everyone parked along the south side
  };
  const at = (Date.now() / 1000) % 7200;
  const [x, y] = spot(at);
  const [px, py] = spot(at + 0.1);
  const heading = Math.atan2(py - y, px - x);
  const turning = dt ? wrapAngle(heading - kart.heading) / dt : 0;
  Object.assign(kart, { x, y, heading, speed: Math.hypot(px - x, py - y) / 0.1, slip: Math.max(-0.3, Math.min(0.3, turning * 0.1)) });
}

/** The grass inside, humps and all, and a paddock off to the horizon. */
function grounds(look: Look): THREE.Group {
  const root = new THREE.Group();
  const { lawn: green, dirt } = look.paints;
  const [light, dark, bare] = [new THREE.Color(green), new THREE.Color(green).multiplyScalar(0.86), new THREE.Color(dirt)];
  const shape = new THREE.RingGeometry(0.01, YARD_SIZE + 1, 120, 72);
  shape.rotateX(-Math.PI / 2);
  const spots = shape.getAttribute("position");
  const colours = new Float32Array(spots.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < spots.count; i++) {
    const [x, y] = [spots.getX(i), -spots.getZ(i)];
    spots.setY(i, lawn(x, y));
    const out = Math.hypot(x, y);
    // Mown in rings, and worn through where everyone does laps.
    const worn = Math.max(0, 1 - Math.abs(out - 21 - Math.sin(Math.atan2(y, x) * 3) * 2) / 1.7) * 0.75;
    c.copy(Math.floor(out / 4.2) % 2 ? light : dark).lerp(bare, worn);
    // Darker in the dips and paler on the humps.
    const round = (lawn(x + 2.5, y) + lawn(x - 2.5, y) + lawn(x, y + 2.5) + lawn(x, y - 2.5)) / 4;
    c.multiplyScalar(THREE.MathUtils.clamp(1 - (round - lawn(x, y)) * 1.1, 0.7, 1.12));
    colours.set([c.r, c.g, c.b], i * 3);
  }
  shape.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  shape.computeVertexNormals();
  const inside = new THREE.Mesh(shape, shady(new THREE.MeshLambertMaterial({ vertexColors: true })));
  const outside = new THREE.Mesh(new THREE.CircleGeometry(520, 48).rotateX(-Math.PI / 2), shady(new THREE.MeshLambertMaterial({ color: look.edge })));
  outside.position.y = -0.06;
  inside.receiveShadow = outside.receiveShadow = true;
  root.add(inside, outside);
  return root;
}

function furniture(look: Look): THREE.Mesh {
  const b = new Batch(21);
  const random = seeded(21);
  const ring = (angle: number, out: number, build: () => void) =>
    b.within({ at: [Math.cos(angle) * out, 0, -Math.sin(angle) * out], turn: [0, angle - Math.PI / 2 + Math.PI, 0] }, build);

  // The fence: white pickets all the way round, but for the gate at the north end.
  const posts = 132;
  for (let i = 0; i < posts; i++) {
    const angle = (i / posts) * Math.PI * 2;
    if (Math.abs(wrapAngle(angle - Math.PI / 2)) < 0.13) continue;
    ring(angle, YARD_SIZE + 0.4, () => {
      b.box(0.34, 1.25, 0.1, PAINT.white, { at: [-0.42, 0.62, 0] });
      b.box(0.34, 1.25, 0.1, PAINT.white, { at: [0.42, 0.62, 0] });
      for (const x of [-0.42, 0.42]) b.add(new Cone(0.24, 0.26, 4), PAINT.white, { at: [x, 1.37, 0], turn: [0, Math.PI / 4, 0], scale: [1, 1, 0.4] });
      b.box(1.66, 0.14, 0.12, PAINT.white, { at: [0, 0.4, -0.09] });
      b.box(1.66, 0.14, 0.12, PAINT.white, { at: [0, 0.95, -0.09] });
    });
  }

  // The hydrant. Dogs know what it's for.
  b.add(new Drum(0.75, 0.85, 0.22, 16), PAINT.white, { at: [0, 0.1, 0] });
  b.add(new Drum(0.44, 0.52, 1.1, 14), PAINT.red, { at: [0, 0.7, 0] });
  b.add(new Drum(0.58, 0.58, 0.16, 14), PAINT.mustard, { at: [0, 1.24, 0] });
  b.add(new Ball(0.46, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), PAINT.red, { at: [0, 1.3, 0] });
  b.add(new Drum(0.12, 0.12, 0.2, 6), PAINT.mustard, { at: [0, 1.82, 0] });
  for (const side of [-1, 1]) b.add(new Drum(0.2, 0.2, 0.3, 10), PAINT.mustard, { at: [side * 0.55, 0.85, 0], turn: [0, 0, Math.PI / 2] });

  // A row of kennels looking in, and somewhere for the people to sit.
  const paints = [PAINT.red, PAINT.blue, PAINT.mustard, PAINT.teal, PAINT.lilac];
  paints.forEach((paint, i) => ring(Math.PI + (i - 2) * 0.15, YARD_SIZE + 4, () => kennel(b, paint)));
  ring(0.12, YARD_SIZE + 4, () => picnicTable(b));
  ring(-0.02, YARD_SIZE + 3.6, () => umbrella(b, PAINT.red));
  ring(-0.12, YARD_SIZE + 4, () => deckChair(b, PAINT.blue));
  ring(-0.2, YARD_SIZE + 4, () => deckChair(b, PAINT.mustard));

  for (let i = 0; i < 44; i++) {
    const angle = (i / 44) * Math.PI * 2 + random() * 0.1;
    const out = YARD_SIZE + 9 + random() * 16;
    if (Math.abs(wrapAngle(angle - Math.PI / 2)) < 0.2) continue;
    ring(angle, out, () => (i % 5 === 0 ? gumTree(b, 9 + random() * 4) : tree(b, 5 + random() * 4, look.leaves[i % look.leaves.length]!)));
  }
  for (let i = 0; i < 40; i++) {
    const angle = random() * Math.PI * 2;
    if (Math.abs(wrapAngle(angle - Math.PI / 2)) < 0.2) continue;
    ring(angle, YARD_SIZE + 1.6 + random() * 1.2, () => (i % 3 ? bush(b, 0.6 + random() * 0.5, look.leaves[i % look.leaves.length]!) : flowers(b, look.petals[i % look.petals.length]!, random)));
  }
  for (let i = 0; i < 46; i++) {
    const [angle, out] = [random() * Math.PI * 2, 3 + random() * (YARD_SIZE - 4)];
    const [x, y] = [Math.cos(angle) * out, Math.sin(angle) * out];
    if (lawn(x, y) || Math.hypot(x - PUDDLE.x, y - PUDDLE.y) < PUDDLE.r + 0.6 || Math.abs(out - 21) < 3) continue;
    b.within({ at: [x, 0, -y] }, () => tuft(b, 0.32, look.blades));
  }
  // The houses that back on to it.
  const walls = [PAINT.cream, PAINT.mint, PAINT.pink, PAINT.lemon, PAINT.white];
  const roofs = [PAINT.terracotta, PAINT.blue, PAINT.teal, PAINT.red];
  for (let i = 0; i < 15; i++) {
    const angle = Math.PI / 2 + ((i + 0.5) / 15) * Math.PI * 2;
    ring(angle, YARD_SIZE + 32 + (i % 3) * 3, () => house(b, 8 + (i % 3), walls[i % walls.length]!, roofs[i % roofs.length]!));
  }
  return b.mesh();
}

function kennel(b: Batch, paint: string): void {
  b.soft(2.4, 1.6, 2.4, paint, { at: [0, 0.8, 0], skin: "board" }, 0.12);
  for (const side of [-1, 1]) b.box(1.75, 0.16, 2.8, PAINT.white, { at: [side * 0.68, 2.08, 0], turn: [0, 0, -side * 0.72] });
  b.add(new Cone(1.45, 1.05, 4).rotateY(Math.PI / 4), paint, { at: [0, 2.05, 0], scale: [1.1, 1, 1.1] });
  b.add(new Drum(0.52, 0.52, 0.08, 16).rotateX(Math.PI / 2), PAINT.navy, { at: [0, 0.95, 1.2] });
  b.box(1.04, 0.95, 0.08, PAINT.navy, { at: [0, 0.48, 1.2] });
}

/** Two posts and a board with the way out painted on it. */
function gate(sign: THREE.Texture): THREE.Group {
  const root = new THREE.Group();
  const b = new Batch(22);
  for (const x of [-4.6, 4.6]) {
    b.soft(0.6, 6.4, 0.6, PAINT.timber, { at: [x, 3.2, 0], skin: "bark" });
    b.add(new Ball(0.5, 12, 8), PAINT.mustard, { at: [x, 6.7, 0] });
  }
  b.box(9.6, 2.5, 0.2, PAINT.navy, { at: [0, 4.9, -0.12] });
  for (let i = 0; i < 9; i++) b.box(0.5, 1.5, 0.12, PAINT.mustard, { at: [-3.8 + i * 0.95, 0.75, 0] });
  for (const y of [0.45, 1.1]) b.box(8.6, 0.16, 0.14, PAINT.mustard, { at: [0, y, -0.05] });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 2.35), new THREE.MeshLambertMaterial({ map: sign }));
  board.position.set(0, 4.9, 0.02);
  root.add(b.mesh(), board);
  root.position.copy(toWorld(0, YARD_SIZE + 0.4));
  return root;
}

function puddle(): THREE.Group {
  const root = new THREE.Group();
  const blot = (k: number, paint: string, up: number) => {
    const shape = new THREE.Shape();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const r = PUDDLE.r * k * (1 + Math.sin(a * 3) * 0.09 + Math.sin(a * 5 + 1) * 0.05);
      shape[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
    }
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: paint }));
    mesh.position.y = up;
    root.add(mesh);
  };
  blot(1.12, "#b98a5a", 0.03);
  blot(1, "#6cc6ea", 0.05);
  blot(0.45, "#a5e2f7", 0.065);
  root.position.copy(toWorld(PUDDLE.x, PUDDLE.y));
  return root;
}

/** The bots that would be in the park, on whatever colours are going spare. */
export function strays(names: readonly { name: string }[], taken: number[]): Driver[] {
  const spare = [0, 1, 2, 3, 4, 5, 6, 7].filter((slot) => !taken.includes(slot));
  return names.slice(0, spare.length).map((bot, i) => ({ id: botId(bot as never), name: bot.name, slot: spare[i]!, getup: dressUp(bot.name) }));
}
