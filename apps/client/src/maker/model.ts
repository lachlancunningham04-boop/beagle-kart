// A model of the town in card, to look at while the real one is worked out. It shows up as soon as
// the map has come down, so it knows nothing the planner knows: only blocks, streets and water.

import * as THREE from "three";
import type { CourseFile } from "@beagle/protocol";
import type { Point } from "@beagle/town";
import { REACH, type Model } from "./modelof";

const DOTS = 1024; // across the picture of the ground

/** The table everything stands on, painted flat. */
function table({ ground, streets }: Model): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = DOTS;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#b9ea9f";
  g.fillRect(0, 0, DOTS, DOTS);
  g.setTransform(DOTS / 2 / REACH, 0, 0, -DOTS / 2 / REACH, DOTS / 2, DOTS / 2);
  const trace = (line: Point[]) => line.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  for (const { paint, rings } of ground) {
    g.fillStyle = paint;
    g.beginPath();
    rings.forEach(trace);
    g.fill("evenodd");
  }
  g.lineCap = g.lineJoin = "round";
  for (const [more, paint] of [[3, "#dfe5ec"], [0, "#ffffff"]] as const) {
    g.strokeStyle = paint;
    for (const { line, wide } of streets) {
      g.lineWidth = wide + more;
      g.beginPath();
      trace(line);
      g.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Every block in one mesh. `wait` is how long each corner holds off before it goes up. */
function standing({ blocks }: Model): THREE.BufferGeometry {
  const [spots, paints, waits]: [number[], number[], number[]] = [[], [], []];
  const shades = ["#fff6e6", "#cfe4fa", "#ffd9c9", "#d8dce6"].map((c) => new THREE.Color(c));
  for (const { shape, high, paint } of blocks) {
    const ring = shape.map(([x, y]) => new THREE.Vector2(x, y));
    if (THREE.ShapeUtils.isClockWise(ring)) ring.reverse();
    const wait = Math.hypot(...shape[0]!) / REACH;
    const { r, g, b } = shades[paint]!;
    const put = (p: THREE.Vector2, z: number) => {
      spots.push(p.x, z, -p.y);
      paints.push(r, g, b);
      waits.push(wait);
    };
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length]!;
      for (const [at, z] of [[p, 0], [q, 0], [q, high], [p, 0], [q, high], [p, high]] as const) put(at, z);
    });
    for (const face of THREE.ShapeUtils.triangulateShape(ring, [])) for (const i of face) put(ring[i]!, high);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(paints, 3));
  geo.setAttribute("wait", new THREE.Float32BufferAttribute(waits, 1));
  geo.computeVertexNormals();
  return geo;
}

export interface Shown {
  /** Draws a lap on the table, over any that was there. */
  lap(course: Pick<CourseFile, "centreline" | "closed">): void;
  /** Stops turning while nobody can see it. */
  rest(still: boolean): void;
  stop(): void;
}

/** Puts the model in `frame`, going round slowly. Dragging turns it by hand. */
export function showModel(frame: HTMLElement, model: Model): Shown {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  const labels = model.names.map(({ name }) => {
    const el = document.createElement("b");
    el.textContent = name;
    return el;
  });
  frame.replaceChildren(renderer.domElement, ...labels);

  const scene = new THREE.Scene();
  const grown = { value: 0 };
  scene.add(new THREE.HemisphereLight("#ffffff", "#b7c9e6", 2.1));
  const sun = new THREE.DirectionalLight("#fff3d6", 1.9);
  sun.position.set(-3, 4, 2);
  scene.add(sun);
  const top = table(model);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(REACH, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: top }));
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(REACH, REACH * 0.985, 26, 72, 1, true), new THREE.MeshLambertMaterial({ color: "#c98d5b" }));
  rim.position.y = -13;
  const card = new THREE.MeshLambertMaterial({ vertexColors: true });
  card.onBeforeCompile = (shader) => {
    shader.uniforms.grown = grown;
    shader.vertexShader = shader.vertexShader.replace("void main() {", "attribute float wait;\nuniform float grown;\nvoid main() {").replace(
      "#include <begin_vertex>",
      // Up from the middle outwards, a bit too far, and back.
      `#include <begin_vertex>
       float t = clamp(grown - wait * 1.6, 0.0, 1.0);
       transformed.y *= 1.0 - pow(1.0 - t, 3.0) * cos(t * 7.0);`,
    );
  };
  const blocks = new THREE.Mesh(standing(model), card);
  blocks.frustumCulled = false;
  scene.add(disc, rim, blocks);

  let ribbon: THREE.Mesh | null = null;
  const camera = new THREE.PerspectiveCamera(34, 1, 10, 6000);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let [turn, held, last, resting] = [0.6, false, performance.now(), false];
  if (still) grown.value = 9;
  const canvas = renderer.domElement;
  canvas.addEventListener("pointerdown", (e) => {
    held = true;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => held && (turn -= e.movementX * 0.008));
  for (const end of ["pointerup", "pointercancel"]) canvas.addEventListener(end, () => (held = false));

  const at = new THREE.Vector3();
  const names = model.names.map(({ at: [x, y] }) => {
    const under = model.blocks.filter(({ shape }) => shape.some((p) => Math.hypot(p[0] - x, p[1] - y) < 30));
    return [x, Math.max(6, ...under.map((b) => b.high)) + 14, -y] as const;
  });
  const tick = (now: number) => {
    const step = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (resting) return;
    const { clientWidth: w, clientHeight: h } = frame;
    if (!w || !h) return;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) {
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    grown.value += step * 1.3;
    if (!held && !still) turn += step * 0.16;
    const far = Math.max(1, 1.35 / camera.aspect) * 1560;
    camera.position.set(Math.sin(turn) * far * 0.86, far * 0.56, Math.cos(turn) * far * 0.86);
    camera.lookAt(0, 30, 0);
    renderer.render(scene, camera);
    // The best known gets its spot, and any that would sit on top of it goes without.
    const used: Array<[number, number]> = [];
    labels.forEach((el, i) => {
      at.set(...names[i]!).project(camera);
      const [x, y] = [((at.x + 1) / 2) * w, ((1 - at.y) / 2) * h];
      const clash = used.some(([a, b]) => Math.abs(a - x) < 130 && Math.abs(b - y) < 28);
      if (!clash) used.push([x, y]);
      el.style.opacity = clash || grown.value < 2.2 ? "0" : "1";
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    });
  };
  renderer.setAnimationLoop(tick);

  const bin = (mesh: THREE.Mesh | null) => {
    mesh?.geometry.dispose();
    (mesh?.material as THREE.Material | undefined)?.dispose();
  };
  return {
    lap({ centreline, closed }) {
      if (ribbon) scene.remove(ribbon);
      bin(ribbon);
      const curve = new THREE.CatmullRomCurve3(centreline.filter((_, i) => i % 4 === 0).map(([x, y]) => new THREE.Vector3(x, 3, -y)), closed);
      ribbon = new THREE.Mesh(new THREE.TubeGeometry(curve, 400, 6, 5, closed), new THREE.MeshBasicMaterial({ color: "#ff5a3c" }));
      scene.add(ribbon);
    },
    rest(quiet) {
      resting = quiet;
    },
    stop() {
      renderer.setAnimationLoop(null);
      for (const mesh of [disc, rim, blocks, ribbon]) bin(mesh);
      top.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      frame.replaceChildren();
    },
  };
}
