// What the race leaves lying about: dash pads painted on the road, snack bags to drive through,
// and the balls and mud that come out of them. The rules for all of it are in packages/kart.

import { PAD, extras, type Road } from "@beagle/kart";
import type { Loose, RaceState } from "@beagle/protocol";
import * as THREE from "three";
import { dimmed } from "./hours";
import { Batch, PAINT, paintedTexture, toWorld } from "./kit";
import { Ball, Hoop, Pill } from "./lowpoly";
import { beneath, climb, under } from "./relief";
import { glossy } from "./skins";

const POOL = 12; // of each, more than are ever loose at once
const BALL = 0.55; // metres

const one = new THREE.Vector3(1, 1, 1);
const gone = new THREE.Matrix4().makeScale(0, 0, 0);
const spot = new THREE.Matrix4();
const turn = new THREE.Quaternion();
const lean = new THREE.Euler(0, 0, 0, "YXZ");
const size = new THREE.Vector3();

export class Party {
  readonly root = new THREE.Group();
  private readonly pads: THREE.MeshBasicMaterial;
  private readonly sacks: THREE.InstancedMesh | null = null;
  private readonly balls: THREE.InstancedMesh;
  private readonly mud: THREE.InstancedMesh;
  private readonly grown: number[]; // each bag, 0 gone to 1 there

  /** `burst` hears about a bag being grabbed. */
  constructor(private readonly road: Road, private readonly burst: (at: THREE.Vector3) => void) {
    const { pads, bags } = extras(road);
    this.pads = dimmed(decal(arrows()));
    if (pads.length) {
      const mesh = new THREE.InstancedMesh(flat(PAD.long, PAD.wide), this.pads, pads.length);
      pads.forEach(({ x, y, s, heading }, i) => mesh.setMatrixAt(i, lying(x, y, s, heading)));
      mesh.renderOrder = 1;
      mesh.frustumCulled = false;
      this.root.add(mesh);
    }
    this.grown = bags.map(() => 1);
    if (bags.length) {
      this.sacks = new THREE.InstancedMesh(sack(), glossy(0.5), bags.length);
      this.sacks.frustumCulled = false;
      this.root.add(this.sacks);
    }
    this.balls = new THREE.InstancedMesh(tennis(), glossy(0.2), POOL);
    this.mud = new THREE.InstancedMesh(flat(3.4, 3.4), dimmed(decal(puddle())), POOL);
    this.mud.renderOrder = 1;
    for (const mesh of [this.balls, this.mud]) {
      mesh.frustumCulled = false;
      this.root.add(mesh);
    }
  }

  update(race: RaceState, time: number, dt: number): void {
    this.pads.map!.offset.x = -(time * 1.4) % 1; // the arrows run forwards
    const { sacks } = this;
    if (sacks) {
      sacks.visible = race.rules.items;
      if (sacks.visible) {
        extras(this.road).bags.forEach(({ x, y, s }, i) => {
          const there = (race.bags[i] ?? 0) <= race.tick;
          const was = this.grown[i]!;
          if (!there && was > 0.5) this.burst(toWorld(x, y, under(x, y, s) + 1));
          const now = (this.grown[i] = there ? Math.min(1, was + dt * 4) : 0);
          turn.setFromEuler(lean.set(Math.sin(time * 2 + i) * 0.12, time * 1.8 + i, 0));
          sacks.setMatrixAt(i, now ? spot.compose(toWorld(x, y, under(x, y, s) + 1 + Math.sin(time * 2.6 + i * 1.3) * 0.14), turn, size.setScalar(now)) : gone);
        });
        sacks.instanceMatrix.needsUpdate = true;
      }
    }
    for (const kind of ["ball", "mud"] as const) {
      const mesh = kind === "ball" ? this.balls : this.mud;
      const loose = race.loose.filter((l) => l.kind === kind);
      mesh.visible = loose.length > 0;
      if (!mesh.visible) continue;
      for (let i = 0; i < POOL; i++) {
        const l = loose[i];
        if (!l) mesh.setMatrixAt(i, gone);
        else if (kind === "mud") mesh.setMatrixAt(i, lying(l.x, l.y, l.s, l.untilTick, l.fork));
        else {
          const up = beneath(l) + BALL + Math.abs(Math.sin(time * 9)) * 0.7;
          turn.setFromEuler(lean.set(0, facing(this.road, l), -time * 24));
          mesh.setMatrixAt(i, spot.compose(toWorld(l.x, l.y, up), turn, one));
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

/** Which way the road goes there, whichever one it's on. */
export function facing(road: Road, { x, y, s, fork }: Pick<Loose, "x" | "y" | "s" | "fork">): number {
  const way = road.forks[fork - 1];
  return way ? way.road.at(way.inner(s)).heading : road.facing(x, y, s);
}

/** Flat on the road there, whichever way it slopes. */
function lying(x: number, y: number, s: number, heading: number, fork = 0): THREE.Matrix4 {
  turn.setFromEuler(lean.set(0, heading, climb(x, y, heading, s, fork)));
  return spot.compose(toWorld(x, y, under(x, y, s, fork) + 0.045), turn, one);
}

const flat = (long: number, wide: number) => new THREE.PlaneGeometry(long, wide).rotateX(-Math.PI / 2);

const decal = (map: THREE.Texture) =>
  new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });

/** Hot yellow arrows on orange. */
function arrows(): THREE.Texture {
  const map = paintedTexture(128, 128, (g) => {
    g.fillStyle = PAINT.orange;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = "#fff3a0";
    for (const x of [0, 64]) {
      g.beginPath();
      for (const [px, py] of [[8, 14], [32, 14], [58, 64], [32, 114], [8, 114], [34, 64]] as const) g.lineTo(x + px, py);
      g.fill();
    }
    g.fillStyle = PAINT.white;
    g.fillRect(0, 0, 128, 8);
    g.fillRect(0, 120, 128, 8);
  });
  map.wrapS = THREE.RepeatWrapping;
  return map;
}

function puddle(): THREE.Texture {
  return paintedTexture(128, 128, (g) => {
    const blot = (paint: string, k: number) => {
      g.fillStyle = paint;
      for (const [x, y, r] of [[64, 64, 40], [34, 52, 20], [94, 50, 22], [84, 92, 21], [42, 92, 20], [62, 28, 17]] as const) {
        g.beginPath();
        g.arc(x, y, r * k, 0, 7);
        g.fill();
      }
    };
    blot("#6b4226", 1);
    blot("#8a5a35", 0.72);
    g.fillStyle = "rgba(255,255,255,.5)";
    g.beginPath();
    g.ellipse(52, 48, 13, 5, -0.4, 0, 7);
    g.fill();
  });
}

/** A paper bag with its top folded over and a bone on the front and back. */
function sack(): THREE.BufferGeometry {
  const b = new Batch(12);
  b.soft(0.95, 1.05, 0.7, PAINT.red, { at: [0, 0, 0] }, 0.12);
  b.soft(1, 0.24, 0.74, PAINT.mustard, { at: [0, 0.52, 0] }, 0.08);
  for (const z of [-0.36, 0.36]) {
    b.add(new Pill(0.09, 0.36, 4, 8), PAINT.white, { at: [0, -0.06, z], turn: [0, 0, Math.PI / 2], scale: [1, 1, 0.5] });
    for (const x of [-0.24, 0.24]) {
      for (const y of [-0.15, 0.03]) b.add(new Ball(0.12, 10, 8), PAINT.white, { at: [x, y, z], scale: [1, 1, 0.4] });
    }
  }
  return b.geometry();
}

function tennis(): THREE.BufferGeometry {
  const b = new Batch(13);
  b.add(new Ball(BALL, 18, 14), "#d7f03c");
  for (const side of [-1, 1]) {
    b.add(new Hoop(BALL * 0.78, 0.045, 6, 24), PAINT.white, { at: [0, 0, side * BALL * 0.66], turn: [side * 0.2, 0, 0] });
  }
  return b.geometry();
}
