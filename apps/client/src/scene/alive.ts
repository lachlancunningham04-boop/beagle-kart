// Things that move on their own: the crowd, the gulls and the blimp.

import * as THREE from "three";
import { underneath } from "./contact";
import { Batch, PAINT } from "./kit";
import { Cone, Lump } from "./lowpoly";
import { glossy } from "./skins";
import * as town from "./town";

/** Dogs watching from the fence. Each knot of them hides when it is far off or out of view. */
export function crowd(knots: THREE.Matrix4[][]) {
  const root = new THREE.Group();
  const batch = new Batch(17);
  town.onlooker(batch);
  const geo = batch.geometry();
  const material = glossy(0.35, true);
  const coats = ["#f2ab55", "#fff1d6", "#a5673c", "#e8924a", "#8b7468", "#ffd391"].map((c) => new THREE.Color(c));
  const meshes = knots.map((frames) => {
    const mesh = new THREE.InstancedMesh(geo, material, frames.length);
    frames.forEach((frame, i) => {
      mesh.setMatrixAt(i, frame);
      mesh.setColorAt(i, coats[i % coats.length]!);
    });
    mesh.computeBoundingSphere();
    mesh.boundingSphere!.radius += 1; // room to hop
    root.add(mesh);
    return mesh;
  });
  const frames = knots.flat();
  const { shape, material: dark } = underneath("dog");
  const shadows = new THREE.InstancedMesh(shape, dark, Math.max(1, frames.length));
  shadows.count = frames.length;
  frames.forEach((frame, i) => shadows.setMatrixAt(i, frame.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.05, 0))));
  shadows.receiveShadow = shadows.userData.moves = true;
  root.add(shadows);
  const hop = new THREE.Matrix4();
  return {
    root,
    update(time: number, eye: THREE.Vector3) {
      meshes.forEach((mesh, k) => {
        mesh.visible = mesh.boundingSphere!.center.distanceTo(eye) < 110;
        if (!mesh.visible) return;
        knots[k]!.forEach((frame, i) => {
          const beat = Math.abs(Math.sin(time * (3.2 + (i % 4) * 0.45) + i * 1.9));
          hop.makeRotationZ(Math.sin(time * 2.1 + i) * 0.07).setPosition(0, beat * beat * 0.24, 0);
          mesh.setMatrixAt(i, hop.premultiply(frame));
        });
        mesh.instanceMatrix.needsUpdate = true;
      });
    },
  };
}

/** Gulls wheeling over one spot. */
export function gulls(x: number, y: number) {
  const count = 6;
  const batch = new Batch(9);
  batch.add(new Lump(0.22, 1), PAINT.white, { scale: [2.1, 0.8, 0.8] });
  batch.add(new Cone(0.07, 0.24, 4), PAINT.mustard, { at: [0.52, 0, 0], turn: [0, 0, -Math.PI / 2] });
  for (const side of [-1, 1]) {
    batch.box(0.34, 0.04, 0.8, PAINT.white, { at: [0, 0.05, side * 0.5] });
    batch.box(0.24, 0.04, 0.7, "#93a2bd", { at: [-0.05, 0.05, side * 1.2] });
  }
  const geo = batch.geometry();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const flap = { value: 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.flap = flap;
    shader.vertexShader = `uniform float flap;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
       transformed.y += abs(position.z) * 0.45 * sin(flap * 7.0 + instanceMatrix[3][0] * 0.02);`,
    );
  };
  const mesh = new THREE.InstancedMesh(geo, material, count);
  mesh.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  return {
    mesh,
    update(time: number) {
      flap.value = time;
      for (let i = 0; i < count; i++) {
        const a = time * (0.25 + i * 0.03) + i * 1.3;
        const r = 7 + i * 3.5;
        matrix
          .makeRotationFromEuler(new THREE.Euler(0.3, a + Math.PI / 2, 0, "YXZ"))
          .setPosition(x + Math.cos(a) * r, 10 + i * 1.3 + Math.sin(time + i) * 0.5, -y - Math.sin(a) * r);
        mesh.setMatrixAt(i, matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export function blimp(x: number, y: number) {
  const batch = new Batch(33);
  town.boneBlimp(batch);
  const mesh = batch.mesh(false, glossy(0.9));
  return {
    mesh,
    update(time: number) {
      mesh.position.set(x + Math.sin(time * 0.05) * 22, 38 + Math.sin(time * 0.5) * 1.2, -y);
      mesh.rotation.set(0, 0.9 + Math.sin(time * 0.11) * 0.3, Math.sin(time * 0.6) * 0.04);
    },
  };
}
