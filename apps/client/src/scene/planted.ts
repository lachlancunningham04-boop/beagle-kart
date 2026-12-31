// The things there are hundreds of: trees and parked cars. Each lot goes to the graphics card
// in one go, with the good model for whatever is close and a plain one for the rest.

import * as THREE from "three";
import { LOW } from "./bushland";
import type { Models } from "./models";
import { dappled, leafy, skinLayer } from "./skins";

// Metres away that the good model takes over. Figs are big, round and out on open grass.
const CLOSE: Record<string, number> = { car: 40, fig: 95, pine: 70 };
const USUALLY = 50;
const GONE = 520;
const LOW_CLOSE = 26; // for the undergrowth

export interface Spot {
  kind: string;
  frame: THREE.Matrix4;
  tint: THREE.Color;
}

export function planted(models: Pick<Models, "kit">, spots: Spot[]) {
  const used = [...models.kit].filter(([kind]) => spots.some((spot) => spot.kind === kind));
  const car = models.kit.get("car");
  for (const geo of car ? [car.near, car.far] : []) geo.getAttribute("skin").array.forEach((_, i, all) => i % 3 === 2 && (all[i] = skinLayer("duco"))); // all shiny
  const shapes = used.map(([, pair]) => pair).flatMap(({ near, far }) => [near, far]);
  const corners = shapes.reduce((n, geo) => n + geo.getAttribute("position").count, 0);
  const edges = shapes.reduce((n, geo) => n + geo.index!.count, 0);
  const time = { value: 0 };
  const root = new THREE.BatchedMesh(spots.length, corners, edges, leafy(time));
  root.customDepthMaterial = dappled();
  root.castShadow = root.receiveShadow = true;
  root.sortObjects = false;
  const ids = new Map(used.map(([kind, { near, far }]) => [kind, [root.addGeometry(near), root.addGeometry(far)] as const]));
  const all = spots.map(({ kind, frame, tint }) => {
    const [near, far] = ids.get(kind)!;
    const id = root.addInstance(near);
    root.setMatrixAt(id, frame);
    root.setColorAt(id, tint);
    const low = kind in LOW;
    const reach = (CLOSE[kind] ?? (low ? LOW_CLOSE : USUALLY)) * Math.max(1, frame.getMaxScaleOnAxis()); // a big one shows its corners from further away
    return { id, reach, gone: LOW[kind] ?? GONE, low, near, far, close: true, shown: true, at: new THREE.Vector3().setFromMatrixPosition(frame) };
  });
  return {
    root,
    /** `everything` is for a frame when the shadows are drawn. */
    update(clock: number, eye: THREE.Vector3, everything: boolean) {
      time.value = clock;
      for (const one of all) {
        const away = one.at.distanceTo(eye);
        const shown = everything || away < one.gone;
        // A little slack, so nothing flickers between the two on the line.
        const close = (everything && !one.low) || away < one.reach * (one.close ? 1.12 : 1);
        if (shown !== one.shown) root.setVisibleAt(one.id, (one.shown = shown));
        if (close !== one.close) root.setGeometryIdAt(one.id, (one.close = close) ? one.near : one.far);
      }
    },
  };
}
