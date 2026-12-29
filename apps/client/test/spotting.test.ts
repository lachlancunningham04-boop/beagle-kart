import * as THREE from "three";
import { expect, test } from "vitest";
import type { View } from "../src/scene/portrait";
import { Spotter } from "../src/scene/spotting";

/** A tower 100 m up the road, 40 m high, seen from the kart on a phone. */
function setUp({ hidden = false, away = 100 } = {}) {
  const camera = new THREE.PerspectiveCamera(60, 2, 0.1, 900);
  camera.position.set(0, 3, 0);
  camera.updateMatrixWorld();
  const mesh = new THREE.Mesh();
  mesh.matrix.makeTranslation(0, 0, -away);
  const view: View = { id: "tower", name: "The Tower", at: new THREE.Vector3(0, 20, -away), reach: 21, mesh, box: new THREE.Box3(new THREE.Vector3(-5, 0, -5), new THREE.Vector3(5, 40, 5)), draw: () => undefined };
  let drawn = !hidden;
  const spotter = new Spotter(camera, [view], (_, saw) => ({ ask: false, check: () => void (drawn && saw()) }));
  return { spotter, view, hide: () => (drawn = false) };
}

const yes = () => true;

test("a tap on it counts, and so does a near miss", () => {
  const { spotter, view } = setUp();
  const marked = spotter.look(0, yes)!;
  expect(marked.view).toBe(view);
  const [x, y] = [marked.x * 800, marked.y * 400];
  expect(spotter.at(x, y, 800, 400, yes)).toBe(view);
  expect(spotter.at(x + 45, y, 800, 400, yes)).toBe(view);
  expect(spotter.at(x + 150, y, 800, 400, yes)).toBeNull();
});

test("nothing behind a pub counts, once it's been there a moment", () => {
  expect(setUp({ hidden: true }).spotter.look(0, yes)).toBeNull();
  const { spotter, view, hide } = setUp();
  const { x, y } = spotter.look(0, yes)!;
  hide();
  const after = (from: number, to: number) => {
    let ring = null;
    for (let t = from; t <= to; t += 16) ring = spotter.look(t, yes);
    return ring;
  };
  expect(after(16, 400)?.view).toBe(view);
  expect(after(400, 1200)).toBeNull();
  expect(spotter.at(x * 800, y * 400, 800, 400, yes)).toBe(view); // a slow thumb
  after(1200, 2500);
  expect(spotter.at(x * 800, y * 400, 800, 400, yes)).toBeNull();
});

test("nor does one that's already in the book", () => {
  const { spotter } = setUp();
  spotter.look(0, yes);
  expect(spotter.look(0, () => false)).toBeNull();
  expect(spotter.at(400, 140, 800, 400, () => false)).toBeNull();
});

test("the ring stays on the screen right underneath it", () => {
  const marked = setUp({ away: 22 }).spotter.look(0, yes)!;
  expect(marked.y).toBeGreaterThan(0.1);
  expect(marked.y).toBeLessThan(0.9);
});
