import type { Getup, KartState } from "@beagle/protocol";
import * as THREE from "three";
import { height, wrapAngle } from "@beagle/kart";
import { KartModel } from "./kart";
import { PAINT, paintedTexture, toWorld } from "./kit";
import { under } from "./relief";

export interface Driver {
  id: string;
  name: string;
  slot: number;
  getup: Getup;
}

interface Entry {
  driver: Driver;
  model: KartModel;
  tag: THREE.Sprite | null;
}

const HEARD = 30; // metres a howl carries
const SAID = 2.2; // seconds a howl hangs over a dog

type Spot = Pick<KartState, "x" | "y">;

/** Whether a kart sits between the camera and ours, close enough to our tail to cover it up. */
export function blocks(kart: Spot, mine: Spot, eye: THREE.Vector3): boolean {
  const [x, y] = [eye.x - mine.x, -eye.z - mine.y];
  const back = Math.hypot(x, y);
  if (back > 10) return false; // watching someone else
  const [dx, dy] = [kart.x - mine.x, kart.y - mine.y];
  const behind = (dx * x + dy * y) / back;
  return behind > 2.2 && behind < back && Math.abs(dx * y - dy * x) / back < 1.5;
}

/** Everyone's dog and van, with a name over each rival. */
export class Field {
  readonly root = new THREE.Group();
  private readonly entries = new Map<string, Entry>();
  private readonly said = new Map<string, { bubble: THREE.Sprite; left: number }>();

  /** `splash` hears about bath water going over the side, and whose. */
  constructor(private readonly splash: (at: THREE.Vector3, id: string) => void) {}

  /** Who is on the road. Only builds what changed. */
  cast(drivers: Driver[], myId: string): void {
    for (const [id, { driver }] of this.entries) {
      const now = drivers.find((d) => d.id === id);
      if (!now || JSON.stringify([now.name, now.slot, now.getup]) !== JSON.stringify([driver.name, driver.slot, driver.getup])) this.drop(id);
    }
    for (const driver of drivers) {
      if (this.entries.has(driver.id)) continue;
      const model = new KartModel(driver.getup, driver.slot, driver.name, (at) => this.splash(at, driver.id));
      const tag = driver.id === myId ? null : nameTag(driver.name);
      this.root.add(model.root);
      if (tag) this.root.add(tag);
      this.entries.set(driver.id, { driver: { ...driver, getup: { ...driver.getup } }, model, tag });
    }
  }

  /** Off the ground by this much, after `update` has put it on. */
  lift(id: string, up: number): void {
    const entry = this.entries.get(id);
    if (!entry || !up) return;
    entry.model.root.position.y += up;
    if (entry.tag) entry.tag.position.y += up;
  }

  /** A howl: words over the dog, and everyone near it turns to look. */
  say(id: string, words: string): void {
    this.hush(id);
    if (!this.entries.has(id)) return;
    const bubble = speech(words);
    this.root.add(bubble);
    this.said.set(id, { bubble, left: SAID });
  }

  private hush(id: string): void {
    const { bubble } = this.said.get(id) ?? {};
    if (!bubble) return;
    this.root.remove(bubble);
    bubble.material.map?.dispose();
    bubble.material.dispose();
    this.said.delete(id);
  }

  /** `steer` is ours; everyone else's wheels follow the way they turn. `named` puts names over the rivals. */
  update(karts: KartState[], myId: string, steer: number, eye: THREE.Vector3, time: number, dt: number, named = true): void {
    for (const [id, { model, tag }] of this.entries) {
      model.root.visible = karts.some((k) => k.id === id);
      if (tag) tag.visible = model.root.visible;
    }
    for (const [id, howl] of this.said) {
      const kart = karts.find((k) => k.id === id);
      howl.left -= dt;
      if (!kart || howl.left <= 0) this.hush(id);
      else {
        howl.bubble.position.copy(toWorld(kart.x, kart.y, under(kart.x, kart.y, kart.s) + height(kart) + (id === myId ? 3.3 : 4.4)));
        const pop = Math.min(1, (SAID - howl.left) * 9, howl.left * 6) * (0.62 + Math.min(80, eye.distanceTo(howl.bubble.position)) * 0.028);
        howl.bubble.scale.set(pop * 4, pop, 1);
      }
    }
    const mine = karts.find((k) => k.id === myId);
    const howlers = karts.filter((k) => this.said.has(k.id));
    for (const kart of karts) {
      const entry = this.entries.get(kart.id);
      if (!entry) continue;
      const loud = howlers.find((h) => h !== kart && Math.hypot(h.x - kart.x, h.y - kart.y) < HEARD);
      const towards = loud ? wrapAngle(Math.atan2(loud.y - kart.y, loud.x - kart.x) - kart.heading - kart.slip) : null;
      entry.model.update(kart, kart.id === myId ? steer : null, time, dt, towards);
      const spot = entry.model.root.position;
      const hidden = Math.hypot(spot.x - eye.x, spot.z - eye.z) < 3.4 || (mine !== undefined && kart !== mine && blocks(kart, mine, eye));
      if (hidden) entry.model.root.visible = false; // or it's all we'd see
      if (!entry.tag) continue;
      entry.tag.position.copy(toWorld(kart.x, kart.y, under(kart.x, kart.y, kart.s) + height(kart) + 3.5));
      // Grows a little with distance, so a name up the road can still be read.
      const away = eye.distanceTo(entry.tag.position);
      entry.tag.visible = named && away > 4 && !hidden; // a kart right behind us would fill the screen with its name
      const size = 0.62 + Math.min(80, away) * 0.028;
      entry.tag.scale.set(size * 4, size, 1);
    }
  }

  private drop(id: string): void {
    const { model, tag } = this.entries.get(id)!;
    this.hush(id);
    this.root.remove(model.root);
    model.dispose();
    if (tag) {
      this.root.remove(tag);
      tag.material.map?.dispose();
      tag.material.dispose();
    }
    this.entries.delete(id);
  }
}

function nameTag(name: string): THREE.Sprite {
  const map = paintedTexture(512, 128, (g) => {
    g.font = "68px 'Titan One', 'Arial Black', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.lineWidth = 20;
    g.strokeStyle = PAINT.navy;
    g.strokeText(name, 256, 68, 480);
    g.fillStyle = "#ffffff";
    g.fillText(name, 256, 68, 480);
  });
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false }));
  tag.renderOrder = 2;
  return tag;
}

function speech(words: string): THREE.Sprite {
  const map = paintedTexture(512, 128, (g) => {
    g.font = "52px 'Titan One', 'Arial Black', sans-serif";
    const wide = Math.min(480, g.measureText(words).width + 60);
    g.fillStyle = "#ffffff";
    g.strokeStyle = PAINT.navy;
    g.lineWidth = 8;
    g.lineJoin = "round";
    g.beginPath();
    g.roundRect(256 - wide / 2, 8, wide, 84, 40);
    g.moveTo(236, 92);
    g.lineTo(256, 120);
    g.lineTo(280, 92);
    g.stroke();
    g.fill();
    g.fillStyle = PAINT.navy;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(words, 256, 52, 440);
  });
  const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, fog: false }));
  bubble.renderOrder = 4;
  return bubble;
}
