import * as THREE from "three";
import { hour, nightAir } from "./hours";
import { SUN, paintedTexture, seeded } from "./kit";
import { coast, type Look } from "./looks";

const WIDE = 2048;
const HIGH = 512;
const SPAN = Math.PI * 0.55; // from straight up to just under the horizon
const HORIZON = (HIGH * Math.PI) / 2 / SPAN;

/** Deep blue overhead, pale at the sea, with big heaped-up clouds along the horizon. */
export function sky({ sky: [top, high, middle, low], haze, cold }: Pick<Look, "sky" | "haze" | "cold"> = coast): THREE.Mesh {
  const map = paintedTexture(WIDE, HIGH, (g) => {
    const fade = g.createLinearGradient(0, 0, 0, HORIZON);
    fade.addColorStop(0, top);
    fade.addColorStop(0.55, high);
    fade.addColorStop(0.8, middle);
    fade.addColorStop(0.94, low);
    fade.addColorStop(1, haze);
    g.fillStyle = fade;
    g.fillRect(0, 0, WIDE, HIGH);

    const random = seeded(58);
    for (let i = 0; i < 16; i++) streak(g, random() * WIDE, 240 + random() * 150, 60 + random() * 120, random);
    for (let i = 0; i < 12; i++) heap(g, (i + random() * 0.6) * (WIDE / 12), HORIZON - 16, 34 + random() * 30, 14, random);
    for (const [x, base, r] of [
      [150, 440, 30], [420, 424, 44], [760, 436, 32], [1010, 420, 48], [1330, 438, 34], [1610, 418, 46], [1900, 432, 38],
    ] as const) {
      heap(g, x, base, r * 2.6, r, random);
    }

    const mist = g.createLinearGradient(0, HORIZON - 60, 0, HORIZON);
    mist.addColorStop(0, `${haze}00`);
    mist.addColorStop(1, haze);
    g.fillStyle = mist;
    g.fillRect(0, HORIZON - 60, WIDE, HIGH);
  });
  map.wrapT = THREE.ClampToEdgeWrapping;
  const material = new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthWrite: false });
  material.onBeforeCompile = night(cold);
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(800, 40, 24, 0, Math.PI * 2, 0, SPAN), material);
  mesh.rotation.y = 0.9;
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    mesh.matrixWorld.setPosition(camera.matrixWorld.elements[12]!, 0, camera.matrixWorld.elements[14]!); // always overhead
  };
  return mesh;
}

/** Puts the moon where the sun was, some stars round it, and a band of colour while the sun goes down. */
function night(cold: number): THREE.Material["onBeforeCompile"] {
  const moon = new THREE.Vector3(...SUN).normalize();
  return (shader) => {
    Object.assign(shader.uniforms, { dusk: hour.dusk, gold: hour.gold, night: { value: nightAir(cold) }, moon: { value: moon } });
    shader.vertexShader = `varying vec3 vWay;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\nvWay = mat3(modelMatrix) * position;");
    shader.fragmentShader = `uniform float dusk, gold;\nuniform vec3 night, moon;\nvarying vec3 vWay;\n${shader.fragmentShader}`.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
       vec3 way = normalize(vWay);
       float up = max(0.0, way.y);
       // The clouds are the parts that aren't blue.
       float cloud = smoothstep(0.35, 0.95, diffuseColor.r) * smoothstep(0.02, 0.1, up);
       vec3 dark = mix(night, vec3(0.004, 0.009, 0.05), smoothstep(0.0, 0.5, up)) + cloud * vec3(0.03, 0.05, 0.13);
       vec2 grid = vMapUv * vec2(170.0, 48.0);
       vec2 cell = floor(grid);
       vec3 luck = fract(sin(vec3(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)), dot(cell, vec2(419.2, 371.9)))) * 43758.5453);
       float star = 1.0 - smoothstep(0.07, 0.13, distance(grid, cell + 0.2 + luck.xy * 0.6));
       dark += star * step(0.62, luck.z) * luck.z * (1.0 - cloud) * smoothstep(0.04, 0.2, up);
       float off = acos(clamp(dot(way, moon), -1.0, 1.0));
       dark += vec3(0.1, 0.16, 0.34) * exp(-off * 7.0);
       dark = mix(dark, vec3(1.25, 1.2, 1.0), 1.0 - smoothstep(0.052, 0.058, off));
       float low = exp(-up * 7.0) * (gold * 0.5 + 4.0 * dusk * (1.0 - dusk));
       diffuseColor.rgb = mix(diffuseColor.rgb, dark, dusk) + ${cold > 0 ? "vec3(0.42, 0.16, 0.34)" : "vec3(0.62, 0.2, 0.02)"} * min(low, 1.0);`,
    );
  };
}

/** Draws at x and again a full turn away, so nothing is cut at the seam. */
function round(g: CanvasRenderingContext2D, paint: string, x: number, y: number, rx: number, ry: number): void {
  g.fillStyle = paint;
  for (const wrap of [-WIDE, 0, WIDE]) {
    g.beginPath();
    g.ellipse(x + wrap, y, rx, ry, 0, 0, 7);
    g.fill();
  }
}

/** A cumulus: the same pile of balls painted three times, shade first and sunlit tops last. */
function heap(g: CanvasRenderingContext2D, x: number, base: number, reach: number, r: number, random: () => number): void {
  const balls: Array<[number, number, number]> = [];
  const peak = (random() - 0.5) * 0.7;
  for (let i = 0; i < 34; i++) {
    const across = random() * 2 - 1;
    const height = Math.max(0, 1 - Math.abs(across - peak) ** 1.4) * r * 2.3;
    const size = r * (0.34 + random() * 0.5) * (1 - Math.abs(across) * 0.45);
    balls.push([x + across * reach, base - size * 0.5 - random() ** 0.7 * height, size]);
  }
  balls.sort((a, b) => a[1] - b[1]); // far, high ones first
  for (const [bx, by, size] of balls) round(g, "#8fbdf2", bx + size * 0.08, by + size * 0.16, size, size * 0.96);
  for (const [bx, by, size] of balls) {
    round(g, "#c3defb", bx, by, size * 0.97, size * 0.93);
    round(g, "#e9f4ff", bx - size * 0.08, by - size * 0.12, size * 0.84, size * 0.78);
    round(g, "#ffffff", bx - size * 0.14, by - size * 0.24, size * 0.68, size * 0.6);
  }
}

function streak(g: CanvasRenderingContext2D, x: number, y: number, reach: number, random: () => number): void {
  for (let i = 0; i < 9; i++) {
    round(g, "rgba(255,255,255,.09)", x + (random() - 0.5) * reach, y + (random() - 0.5) * 12, reach * (0.2 + random() * 0.4), 1.5 + random() * 3);
  }
}
