// Works out which famous thing somebody means when they tap on the road ahead. Nothing here moves
// the camera: whoever's tapping is still driving.

import * as THREE from "three";
import type { View } from "./portrait";

const THUMB = 34; // pixels round a tap that still count, because nobody's aiming
const LINGER = 700; // milliseconds the ring stays up after a tree gets in the way
const LATE = 1600; // and how long a tap still counts, since thumbs are slower than trees
const FRAME = 50; // the most one frame can use up of either, or a slow phone would never get a go
const UP = [0.75, 0.5, 0.3, 0.12]; // how far up it the ring goes: the tops show over roofs, but close to they're off the screen
const AROUND = [[0, 0], ...Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)])] as [number, number][];

export interface Spotted {
  view: View;
  x: number; // on the screen, from 0 to 1
  y: number;
}

/** Tells `saw` whenever any of a landmark has made it on to the screen. */
export type Watch = (view: View, saw: () => void) => { ask: boolean; check(): void };

/** The graphics chip already knows, once everything nearer has been drawn. The answer's a frame or two late. */
export const watching = (gl: WebGL2RenderingContext): Watch => ({ mesh }, saw) => {
  const query = gl.createQuery();
  let [open, waiting] = [false, false];
  const watch = {
    ask: false,
    check() {
      if (!query || !waiting || !gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return;
      waiting = false;
      if (gl.getQueryParameter(query, gl.QUERY_RESULT)) saw();
    },
  };
  mesh.renderOrder = 1; // after the pubs and trees that might be in front of it
  mesh.onBeforeRender = () => {
    if (!query || !watch.ask || waiting) return;
    gl.beginQuery(gl.ANY_SAMPLES_PASSED, query);
    open = true;
  };
  mesh.onAfterRender = () => {
    if (!open) return;
    gl.endQuery(gl.ANY_SAMPLES_PASSED);
    [open, waiting] = [false, true];
  };
  return watch;
};

export class Spotter {
  private readonly seen = new Map<View, number>(); // when each was last in sight
  private readonly watches: { view: View; watch: ReturnType<Watch> }[];
  private now = 0;
  private last = 0;
  private readonly ray = new THREE.Raycaster();
  private readonly spot = new THREE.Vector3();
  private readonly back = new THREE.Matrix4();

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    readonly views: View[],
    watch: Watch,
  ) {
    this.watches = views.map((view) => ({ view, watch: watch(view, () => this.seen.set(view, this.now)) }));
  }

  /** Once a frame while driving, `now` in milliseconds. Gives back the clearest of `wanted` and where to put a ring round it. */
  look(now: number, wanted: (view: View) => boolean): Spotted | null {
    this.now += Math.min(FRAME, now - this.last);
    this.last = now;
    let best: Spotted | null = null;
    let most = 0;
    for (const { view, watch } of this.watches) {
      watch.ask = wanted(view);
      watch.check();
      if (!watch.ask || !this.inSight(view, LINGER)) continue;
      const size = view.reach / view.at.distanceTo(this.camera.position);
      if (size <= most) continue;
      const on = this.onScreen(view);
      if (on) [best, most] = [{ view, ...on }, size];
    }
    return best;
  }

  /** Whichever of `wanted` is under a tap, in pixels. One hidden behind a pub doesn't count. */
  at(x: number, y: number, wide: number, high: number, wanted: (view: View) => boolean): View | null {
    const able = this.views.filter((view) => wanted(view) && this.inSight(view, LATE));
    for (const [across, up] of AROUND) {
      this.ray.setFromCamera(new THREE.Vector2(((x + across * THUMB) / wide) * 2 - 1, 1 - ((y + up * THUMB) / high) * 2), this.camera);
      const hit = able.find(({ box, mesh }) => new THREE.Ray().copy(this.ray.ray).applyMatrix4(this.back.copy(mesh.matrix).invert()).intersectBox(box, this.spot));
      if (hit) return hit;
    }
    return null;
  }

  private inSight(view: View, long: number): boolean {
    return this.now - (this.seen.get(view) ?? -Infinity) < long;
  }

  private onScreen({ box, mesh }: View): { x: number; y: number } | null {
    for (const up of UP) {
      const { x, y, z } = box.getCenter(this.spot).setY(THREE.MathUtils.lerp(box.min.y, box.max.y, up)).applyMatrix4(mesh.matrix).project(this.camera);
      if (z < 1 && Math.abs(x) < 0.94 && y < 0.8 && y > -0.9) return { x: (x + 1) / 2, y: (1 - y) / 2 };
    }
    return null;
  }
}
