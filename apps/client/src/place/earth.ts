// The Earth from the introduction, to spin round and dive into.

import * as THREE from "three";
import { R, SPACE, heavens } from "../scene/globe";
import { EARTH, latOf, lonOf, metresAt, zoomFor, type View } from "./view";

const FOV = 40;
const lens = (high: number) => high / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2)); // points in one unit, one unit away

/** How far out you can go: till the whole Earth's in the picture, with a bit of room round it. */
export function furthest(at: View["at"], wide: number, high: number): number {
  const edge = Math.atan((0.4 * Math.min(wide, high)) / lens(high));
  const away = R / Math.sin(edge) - R;
  return zoomFor(at, (away * EARTH) / R / lens(high));
}

export class Earth {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly sky = heavens();
  private wide = 1;
  private high = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.scene.add(this.sky.orbit, ...this.sky.lights);
    this.scene.background = SPACE;
  }

  resize(wide: number, high: number): void {
    [this.wide, this.high] = [wide, high];
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.setSize(wide, high, false);
  }

  draw(view: View, time: number): void {
    const { camera, sky } = this;
    camera.aspect = this.wide / this.high;
    camera.position.z = R + (lens(this.high) * metresAt(view) * R) / EARTH;
    camera.near = Math.max(0.1, (camera.position.z - R) * 0.3);
    camera.updateProjectionMatrix();
    sky.earth.rotation.set(THREE.MathUtils.degToRad(latOf(view.at)), -Math.PI / 2 - THREE.MathUtils.degToRad(lonOf(view.at)), 0, "XYZ");
    sky.tick(time, this.high);
    this.renderer.render(this.scene, camera);
  }
}
