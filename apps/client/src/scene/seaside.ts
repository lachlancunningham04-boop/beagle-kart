// What stands on a beach, or just off it, in one part of the world and not in another.
// Fronts are +z, which is out to sea.

import * as THREE from "three";
import { Batch, PAINT } from "./kit";

const BOXES = [["#e8463c", "#ffffff"], ["#2f7fd6", "#ffd23f"], ["#ffd23f", "#e8463c"], ["#19b8ac", "#ffffff"], ["#ff8fb0", "#7a4fc0"], ["#f08a2c", "#2f6fb0"], ["#62b94a", "#fff3cf"]] as const;
const pole = (r: number, h: number) => new THREE.CylinderGeometry(r, r, h, 6);

/** Brighton's painted huts: one room, a door, two shutters and a tin roof. */
export function bathingbox(batch: Batch, _: string, tint: number): void {
  const n = Math.floor(tint * 97);
  const [wall, trim] = BOXES[n % BOXES.length]!;
  const [w, d, h, up, rise] = [2.1, 2.7, 2.1, 0.45, 0.75];
  for (const x of [-0.85, 0.85]) for (const z of [-1.1, 1.1]) batch.box(0.2, 0.9, 0.2, PAINT.timberDark, { at: [x, 0, z] });
  batch.box(w, h, d, wall, { at: [0, up + h / 2, 0], skin: "board" });
  const gable = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, rise)]);
  batch.add(new THREE.ExtrudeGeometry(gable, { depth: d, bevelEnabled: false }), wall, { at: [0, up + h, -d / 2], skin: "board" });
  const [slope, turn] = [Math.hypot(w / 2, rise) + 0.18, Math.atan2(rise, w / 2)];
  for (const side of [-1, 1]) {
    const at = (z: number): [number, number, number] => [side * (w / 4 + 0.06), up + h + rise / 2 + 0.03, z];
    batch.box(slope, 0.07, d + 0.3, "#e3e8ee", { at: at(0), turn: [0, 0, -side * turn], skin: "metal" });
    batch.box(slope, 0.17, 0.06, trim, { at: at(d / 2 + 0.16), turn: [0, 0, -side * turn] });
  }
  const front = d / 2 + 0.03;
  // No two the same: stripes one way, stripes the other, a sun, or left plain.
  const look = Math.floor(n / BOXES.length) % 4;
  if (look === 0) for (const x of [-0.84, -0.42, 0, 0.42, 0.84]) batch.box(0.21, h, 0.04, trim, { at: [x, up + h / 2, front] });
  if (look === 1) for (const y of [0.25, 0.8, 1.35, 1.9]) batch.box(w, 0.26, 0.04, trim, { at: [0, up + y, front] });
  if (look === 2) {
    batch.add(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 14).rotateX(Math.PI / 2), trim, { at: [0, up + h + 0.12, front] });
    for (let i = 0; i < 8; i++) batch.box(0.09, 0.22, 0.05, trim, { at: [Math.cos(i * 0.785) * 0.52, up + h + 0.12 + Math.sin(i * 0.785) * 0.52, front], turn: [0, 0, i * 0.785 - Math.PI / 2] });
  }
  batch.box(0.95, 1.7, 0.08, look === 2 ? trim : PAINT.white, { at: [0, up + 0.87, front + 0.03], skin: "board" });
  batch.box(0.1, 0.1, 0.08, PAINT.navy, { at: [0.32, up + 0.85, front + 0.1] });
  for (const [i, y] of [0.33, 0.12].entries()) batch.box(1.05, 0.08, 0.32, PAINT.timber, { at: [0, y, front + 0.2 + i * 0.32], skin: "plank" });
}

/** A lifeguards' hut on legs, with a ramp down the back. */
export function guardtower(batch: Batch): void {
  const [floor, w, d] = [2.5, 2.8, 2.6];
  for (const x of [-1.1, 1.1]) for (const z of [-1, 1]) batch.box(0.2, floor, 0.2, PAINT.white, { at: [x, floor / 2, z] });
  for (const z of [-1, 1]) batch.box(0.1, 3, 0.1, PAINT.white, { at: [0, floor / 2, z], turn: [0, 0, 0.8] });
  batch.box(w + 0.5, 0.18, d + 1.9, PAINT.timber, { at: [0, floor, 0.5], skin: "plank" });
  batch.box(w, 1, d, PAINT.lemon, { at: [0, floor + 0.55, 0], skin: "board" });
  batch.box(w - 0.12, 0.95, d - 0.12, PAINT.white, { at: [0, floor + 1.5, 0], skin: "glass" });
  for (const x of [-1, 1]) for (const z of [-1, 1]) batch.box(0.16, 1, 0.16, PAINT.red, { at: [x * (w / 2 - 0.05), floor + 1.5, z * (d / 2 - 0.05)] });
  batch.box(w + 0.7, 0.18, d + 1, PAINT.red, { at: [0, floor + 2.1, 0.15], turn: [-0.07, 0, 0] });
  batch.box(w + 0.6, 0.08, 0.08, PAINT.red, { at: [0, floor + 0.95, d / 2 + 1.4] });
  for (const x of [-1.6, -0.55, 0.55, 1.6]) batch.box(0.08, 0.95, 0.08, PAINT.red, { at: [x, floor + 0.5, d / 2 + 1.4] });
  batch.box(1, 0.12, 4.2, PAINT.timber, { at: [0, floor / 2, -d / 2 - 1.6], turn: [-0.64, 0, 0], skin: "plank" });
}

/** Swim between them: red over yellow, one each side. */
export function swimflags(batch: Batch): void {
  for (const x of [-9, 9]) {
    batch.add(pole(0.05, 2.8), PAINT.white, { at: [x, 1.4, 0] });
    batch.box(0.95, 0.4, 0.04, "#e8362c", { at: [x + 0.5, 2.5, 0] });
    batch.box(0.95, 0.4, 0.04, "#ffd21f", { at: [x + 0.5, 2.1, 0] });
  }
}

/** Somewhere to swim without the jellyfish: floats round three sides, and the net hung under them. Runs from the sand at z = 0. */
export function stingernet(batch: Batch): void {
  const [w, d] = [34, 26];
  const side = (ax: number, az: number, bx: number, bz: number) => {
    const long = Math.hypot(bx - ax, bz - az);
    const n = Math.round(long / 1.7);
    const turn = Math.atan2(-(bz - az), bx - ax);
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      batch.box(long / n - 0.12, 0.5, 0.5, i % 4 ? "#ffd21f" : "#ff7a2c", { at: [ax + (bx - ax) * k, 0.12, az + (bz - az) * k], turn: [0, turn, 0] });
    }
  };
  side(-w / 2, 0, -w / 2, d);
  side(-w / 2, d, w / 2, d);
  side(w / 2, d, w / 2, 0);
  for (const x of [-w / 2, w / 2]) for (const z of [0, d]) {
    batch.add(pole(0.14, 3), PAINT.white, { at: [x, 1, z] });
    batch.add(new THREE.IcosahedronGeometry(0.32, 1), "#ff7a2c", { at: [x, 2.6, z] });
  }
}

/** The sign that goes with it. */
export function stingersign(batch: Batch): void {
  for (const x of [-0.55, 0.55]) batch.box(0.1, 2, 0.1, PAINT.timberDark, { at: [x, 1, 0] });
  batch.box(1.5, 1.1, 0.08, "#ffd21f", { at: [0, 1.65, 0.06] });
  batch.add(new THREE.SphereGeometry(0.26, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), PAINT.navy, { at: [0, 1.7, 0.1], scale: [1, 1, 0.2] });
  for (const x of [-0.18, -0.06, 0.06, 0.18]) batch.box(0.045, 0.36, 0.03, PAINT.navy, { at: [x, 1.52, 0.12], turn: [0, 0, x] });
  // Vinegar, for the stings.
  batch.box(0.3, 0.5, 0.2, PAINT.white, { at: [0.55, 0.85, 0.12] });
}

/** A sea bath: white concrete on the rocks, topped up by the waves. Thirty metres long at full size. */
export function oceanpool(batch: Batch): void {
  const [w, d, wall] = [30, 15, 1.1];
  batch.box(w, 0.2, d, "#35c8d8", { at: [0, 0.75, 0], skin: "plain" });
  for (const z of [-1, 1]) batch.box(w + wall * 2, 2.6, wall, "#f4f1e8", { at: [0, -0.2, (z * (d + wall)) / 2], skin: "plaster" });
  for (const x of [-1, 1]) batch.box(wall, 2.6, d, "#f4f1e8", { at: [(x * (w + wall)) / 2, -0.2, 0], skin: "plaster" });
  for (let i = 1; i < 6; i++) batch.box(w, 0.02, 0.16, "#1f8fb0", { at: [0, 0.86, (i - 3) * 2.5] });
  for (let i = -4; i <= 4; i++) batch.add(pole(0.06, 1), PAINT.white, { at: [i * 3.7, 1.6, (d + wall) / 2] });
  batch.box(w, 0.06, 0.06, PAINT.white, { at: [0, 2.05, (d + wall) / 2] });
  for (const x of [-12, -7.5]) batch.box(0.6, 0.5, 0.6, "#2f7fd6", { at: [x, 1.35, -(d + wall) / 2] });
}
