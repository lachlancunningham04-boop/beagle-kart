import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { framing } from "../src/scene/camera";
import { blocks } from "../src/scene/field";

/** How much of the screen the kart takes up, from the back tyres to the top of the dog's head. */
function height(pace: number, push: number): number {
  const { fov, back, up } = framing(pace, push, false);
  const camera = new THREE.PerspectiveCamera(fov, 16 / 9, 0.3, 900);
  camera.position.set(-back, up, 0);
  camera.lookAt(5, 1.35, 0);
  camera.updateMatrixWorld();
  const y = (x: number, h: number) => new THREE.Vector3(x, h, 0).project(camera).y;
  return (y(-0.5, 2.61) - y(-1.2, 0)) / 2;
}

/** Ours is at 100, 50 facing north, with the camera 7 m south of it. */
const behind = (metres: number, across: number) =>
  blocks({ x: 100 + across, y: 50 - metres }, { x: 100, y: 50 }, new THREE.Vector3(100, 4, -43));

describe("the chase camera", () => {
  it("opens up with speed and more on a boost", () => {
    expect(framing(0, 0, false).fov).toBe(52);
    expect(framing(1, 0, false).fov).toBe(62);
    expect(framing(1, 1, false).fov).toBe(71);
  });

  it("keeps the kart about a third of the screen high", () => {
    for (const [pace, push] of [[0, 0], [0.5, 0], [1, 0], [1, 0.5], [1, 1]] as const) {
      expect(height(pace, push)).toBeGreaterThan(0.3);
      expect(height(pace, push)).toBeLessThan(0.38);
    }
  });

  it("looks past a kart on our tail, but not one beside us or in front", () => {
    expect(behind(3.2, 0.4)).toBe(true);
    expect(behind(5, -1)).toBe(true);
    expect(behind(1, 2.6)).toBe(false);
    expect(behind(4, 2.6)).toBe(false);
    expect(behind(-4, 0)).toBe(false);
  });
});
