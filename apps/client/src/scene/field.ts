import type { KartState } from "@beagle/protocol";
import * as THREE from "three";
import { KartModel } from "./kart";
import { PAINT, paintedTexture, toWorld } from "./kit";
import { liveryOf } from "./livery";
import { under } from "./relief";

export interface Driver {
  id: string;
  name: string;
  slot: number;
}

interface Entry {
  driver: Driver;
  model: KartModel;
  tag: THREE.Sprite | null;
}

/** Everyone's dog and van, with a name over each rival. */
export class Field {
  readonly root = new THREE.Group();
  private readonly entries = new Map<string, Entry>();

  /** `splash` hears about bath water going over the side, and whose. */
  constructor(private readonly splash: (at: THREE.Vector3, id: string) => void) {}

  /** Who is on the road. Only builds what changed. */
  cast(drivers: Driver[], myId: string): void {
    for (const [id, { driver }] of this.entries) {
      const now = drivers.find((d) => d.id === id);
      if (now?.name !== driver.name || now.slot !== driver.slot) this.drop(id);
    }
    for (const driver of drivers) {
      if (this.entries.has(driver.id)) continue;
      const model = new KartModel(liveryOf(driver.slot), driver.name, (at) => this.splash(at, driver.id));
      const tag = driver.id === myId ? null : nameTag(driver.name);
      this.root.add(model.root);
      if (tag) this.root.add(tag);
      this.entries.set(driver.id, { driver: { ...driver }, model, tag });
    }
  }

  /** `steer` is ours; everyone else's wheels follow the way they turn. */
  update(karts: KartState[], myId: string, steer: number, eye: THREE.Vector3, time: number, dt: number): void {
    for (const kart of karts) {
      const entry = this.entries.get(kart.id);
      if (!entry) continue;
      entry.model.update(kart, kart.id === myId ? steer : null, time, dt);
      if (!entry.tag) continue;
      entry.tag.position.copy(toWorld(kart.x, kart.y, under(kart.x, kart.y, kart.s) + 3.5));
      // Grows a little with distance, so a name up the road can still be read.
      const away = eye.distanceTo(entry.tag.position);
      entry.tag.visible = away > 4; // a kart right behind us would fill the screen with its name
      const size = 0.62 + Math.min(80, away) * 0.028;
      entry.tag.scale.set(size * 4, size, 1);
    }
  }

  private drop(id: string): void {
    const { model, tag } = this.entries.get(id)!;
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
