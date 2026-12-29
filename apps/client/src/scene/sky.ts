import * as THREE from "three";
import { hour, nightAir } from "./hours";
import cloudsUrl from "../../../../art/kit/clouds.webp?url";
import shapes from "../../../../art/kit/clouds.json";
import { SUN, paintedTexture, picked, seeded } from "./kit";
import { coast, type Look } from "./looks";
import { BLOTCH, air } from "./weather";

const WIDE = 2048;
const HIGH = 512;
const SPAN = Math.PI * 0.55; // from straight up to just under the horizon
const HORIZON = (HIGH * Math.PI) / 2 / SPAN;

/** Deep blue overhead, fading to pale at the sea, with small soft clouds floating about in it. */
export function sky({ sky: [top, high, middle, low], haze, cold }: Pick<Look, "sky" | "haze" | "cold"> = coast): THREE.Mesh {
  const map = paintedTexture(WIDE, HIGH, (g) => {
    const fade = g.createLinearGradient(0, 0, 0, HORIZON);
    fade.addColorStop(0, top);
    fade.addColorStop(0.5, high);
    fade.addColorStop(0.8, middle);
    fade.addColorStop(0.95, low);
    fade.addColorStop(1, haze);
    g.fillStyle = fade;
    g.fillRect(0, 0, WIDE, HIGH);

    const mist = g.createLinearGradient(0, HORIZON - 60, 0, HORIZON);
    mist.addColorStop(0, `${haze}00`);
    mist.addColorStop(1, haze);
    g.fillStyle = mist;
    g.fillRect(0, HORIZON - 60, WIDE, HIGH);
  });
  map.wrapT = THREE.ClampToEdgeWrapping;
  void picked(cloudsUrl).then((clouds) => {
    if (!clouds) return; // a clear day, then
    float((map.image as HTMLCanvasElement).getContext("2d")!, clouds);
    map.needsUpdate = true;
  });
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

/** The sun, which sinks out of the way for the moon and some stars, and whatever the weather puts in front of them. */
function night(cold: number): THREE.Material["onBeforeCompile"] {
  const moon = new THREE.Vector3(...SUN).normalize();
  return (shader) => {
    const { cover, gloom, murk, wet, flash, bolt, time, far } = air;
    Object.assign(shader.uniforms, { cover, gloom, murk, wet, flash, bolt, now: time, far, dusk: hour.dusk, gold: hour.gold, dawn: hour.dawn, night: { value: nightAir(cold) }, moon: { value: moon } });
    shader.vertexShader = `varying vec3 vWay;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\nvWay = mat3(modelMatrix) * position;");
    shader.fragmentShader = `uniform float dusk, gold, dawn, cover, gloom, murk, wet, flash, bolt, now;\nuniform vec3 night, moon, far;\nvarying vec3 vWay;\n${BLOTCH}\n${shader.fragmentShader}`.replace(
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
       float far_ = distance(grid, cell + 0.2 + luck.xy * 0.6);
       float star = 1.0 - smoothstep(0.03, 0.1, far_) + 0.12 * exp(-far_ * 9.0);
       dark += star * step(0.8, luck.z) * luck.z * (1.0 - cloud) * smoothstep(0.04, 0.2, up);
       float off = acos(clamp(dot(way, moon), -1.0, 1.0));
       dark += vec3(0.1, 0.16, 0.34) * exp(-off * 7.0);
       dark = mix(dark, vec3(1.25, 1.2, 1.0), 1.0 - smoothstep(0.052, 0.058, off));
       // A low sun paints the whole sky: orange up through pink to violet at night, peach and pale blue in the morning.
       vec3 late = mix(mix(vec3(1.0, 0.4, 0.09), vec3(0.8, 0.26, 0.36), smoothstep(0.02, 0.22, up)), vec3(0.17, 0.14, 0.5), smoothstep(0.15, 0.62, up));
       vec3 early = mix(mix(vec3(1.0, 0.66, 0.4), vec3(0.95, 0.52, 0.56), smoothstep(0.02, 0.2, up)), vec3(0.26, 0.44, 0.88), smoothstep(0.12, 0.55, up));
       vec3 lit = mix(late, early, max(dawn, ${(cold * 0.5).toFixed(2)}));
       diffuseColor.rgb = mix(diffuseColor.rgb, lit + cloud * mix(vec3(0.42, 0.2, 0.1), vec3(0.34, 0.26, 0.24), dawn), gold * 0.85);
       vec3 sun = normalize(vec3(moon.x, mix(mix(moon.y, 0.12, gold), -0.3, smoothstep(0.2, 0.7, dusk)), moon.z));
       float from = acos(clamp(dot(way, sun), -1.0, 1.0));
       diffuseColor.rgb += mix(vec3(0.5, 0.45, 0.3), vec3(0.8, 0.36, 0.1), gold) * exp(-from * 5.0);
       diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(1.7, 1.6, 1.2), vec3(1.7, 0.95, 0.4), gold), 1.0 - smoothstep(0.0, 0.007, from - mix(0.05, 0.1, gold)));
       float low = exp(-up * 7.0) * 4.0 * dusk * (1.0 - dusk);
       diffuseColor.rgb = mix(diffuseColor.rgb, dark, dusk) + ${cold > 0 ? "vec3(0.42, 0.16, 0.34)" : "vec3(0.62, 0.2, 0.02)"} * min(low, 1.0);
       // Sun on what's left of the rain.
       float bow = (acos(clamp(dot(way, normalize(vec3(-moon.x, -0.25, -moon.z))), -1.0, 1.0)) - 0.66) / 0.09;
       if (bow > 0.0 && bow < 1.0) diffuseColor.rgb += (0.5 + 0.5 * cos(6.2832 * (vec3(0.95, 0.62, 0.28) - bow * 0.8))) * sin(bow * 3.1416) * 0.34 * wet * (1.0 - cover) * (1.0 - dusk);
       if (cover + murk > 0.01) {
         vec2 over = way.xz / (up + 0.14) * 0.8 + now * vec2(0.02, 0.012);
         float heap = blotch(over) * 0.5 + blotch(over * 2.3 + 7.0) * 0.32 + blotch(over * 5.1 - now * 0.03) * 0.18;
         vec3 deck = mix(vec3(0.6, 0.67, 0.77), vec3(0.055, 0.075, 0.125), gloom * 0.92) * mix(0.55, 1.4, heap);
         deck = mix(deck, deck * mix(vec3(1.5, 0.8, 0.6), vec3(1.35, 0.95, 0.85), dawn), gold);
         deck *= mix(vec3(1.0), vec3(0.07, 0.1, 0.22), dusk);
         deck += vec3(0.42, 0.46, 0.7) * flash * heap;
         vec3 c = mix(diffuseColor.rgb, deck, smoothstep(0.0, 0.2, heap - (1.0 - cover) * 0.75) * smoothstep(0.0, 0.3, cover));
         c = mix(c, far, max(murk * (0.45 + 0.55 * exp(-up * 3.0)), cover * exp(-up * 9.0)));
         // One bolt, forked near the ground, somewhere we can see it.
         float turn = atan(way.x, way.z) - bolt;
         turn = atan(sin(turn), cos(turn)) + (blotch(vec2(up * 13.0, bolt * 9.0)) - 0.5) * 0.11 + (blotch(vec2(up * 47.0, bolt * 5.0)) - 0.5) * 0.05;
         float fork = abs(turn - 0.6 * max(0.0, 0.2 - up));
         float strike = max(1.0 - smoothstep(0.003, 0.008, abs(turn)), 0.8 - smoothstep(0.002, 0.006, fork)) + 0.3 * exp(-abs(turn) * 22.0);
         c += vec3(1.3, 1.35, 1.7) * max(strike, 0.0) * flash * gloom * (1.0 - smoothstep(0.42, 0.55, up));
         diffuseColor.rgb = c;
       }`,
    );
  };
}

/** Puts the clouds up: small ones low down and a long way off, a few big ones nearer. */
function float(g: CanvasRenderingContext2D, clouds: HTMLImageElement): void {
  const random = seeded(58);
  const put = (which: number, x: number, base: number, wide: number, alpha: number) => {
    const [sx, sy, w, h] = shapes[which]! as [number, number, number, number];
    const high = (wide * h) / w;
    g.globalAlpha = alpha;
    // Again a full turn away, so nothing is cut at the seam.
    for (const wrap of [-WIDE, 0, WIDE]) g.drawImage(clouds, sx, sy, w, h, x + wrap, base - high, wide, high);
  };
  for (let i = 0; i < 22; i++) put(5 + Math.floor(random() * 12), (i + random() * 0.8) * (WIDE / 22), HORIZON - 14 - random() * 26, 46 + random() * 60, 0.75);
  for (let i = 0; i < 11; i++) put(Math.floor(random() * 8), (i + random() * 0.7) * (WIDE / 11), HORIZON - 52 - random() * 80, 90 + random() * 100, 0.95);
  for (let i = 0; i < 5; i++) put(Math.floor(random() * 4), (i + random() * 0.6) * (WIDE / 5), HORIZON - 160 - random() * 70, 150 + random() * 60, 0.9);
  g.globalAlpha = 1;
}
