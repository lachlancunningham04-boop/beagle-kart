// Small painted textures, the way a handheld would have done it: 64 pixels each, blurry up
// close, all in one stack so a whole street still draws in one go.

import * as THREE from "three";
import { hour } from "./hours";
import { air, outdoors } from "./weather";
import { SUN, seeded } from "./kit";
import type { Look } from "./looks";

const SIZE = 64;

type Draw = (g: CanvasRenderingContext2D, random: () => number) => void;

const fill = (g: CanvasRenderingContext2D, paint: string) => {
  g.fillStyle = paint;
  g.fillRect(0, 0, SIZE, SIZE);
};

/** Dots that wrap round the edges, so the tile repeats without a seam. */
function dabs(g: CanvasRenderingContext2D, random: () => number, count: number, paints: string[], rx: number, ry = rx): void {
  for (let i = 0; i < count; i++) {
    g.fillStyle = paints[Math.floor(random() * paints.length)]!;
    const x = random() * SIZE;
    const y = random() * SIZE;
    const k = 0.6 + random() * 0.8;
    for (const ox of [-SIZE, 0, SIZE]) {
      for (const oy of [-SIZE, 0, SIZE]) {
        g.beginPath();
        g.ellipse(x + ox, y + oy, rx * k, ry * k, 0, 0, 7);
        g.fill();
      }
    }
  }
}

/** `metres` is how much of the world one tile covers. */
/** Square blots on a grid of their own size, so the paint looks like pixels and not like dots. */
function speckle(g: CanvasRenderingContext2D, random: () => number, count: number, paints: string[], w: number, h = w): void {
  for (let i = 0; i < count; i++) {
    g.fillStyle = paints[Math.floor(random() * paints.length)]!;
    g.fillRect(Math.floor((random() * SIZE) / w) * w, Math.floor((random() * SIZE) / h) * h, w, h);
  }
}

const SKINS = {
  plain: { metres: 4, draw: (g) => fill(g, "#fff") },
  plaster: {
    metres: 2.4,
    draw(g, random) {
      fill(g, "#faf8f7");
      dabs(g, random, 70, ["#ffffff", "#f6f4f3", "#f4f1f1"], 5, 4);
    },
  },
  board: {
    metres: 1.6,
    draw(g, random) {
      for (let row = 0; row < 4; row++) {
        g.fillStyle = ["#ffffff", "#f4f1f0", "#fbf8f6", "#efecec"][row]!;
        g.fillRect(0, row * 16, SIZE, 16);
        g.fillStyle = "#c9c6cf";
        g.fillRect(0, row * 16, SIZE, 2);
      }
      dabs(g, random, 26, ["rgba(190,180,190,.35)"], 9, 0.8);
    },
  },
  plank: {
    metres: 1.7,
    draw(g, random) {
      for (let row = 0; row < 4; row++) {
        g.fillStyle = ["#fff6ea", "#efdcc6", "#f9ead8", "#e6d0b8"][row]!;
        g.fillRect(0, row * 16, SIZE, 16);
      }
      dabs(g, random, 46, ["rgba(140,90,50,.28)", "rgba(255,255,255,.4)"], 10, 0.9);
      g.fillStyle = "#9a7354";
      for (let row = 0; row < 4; row++) g.fillRect(0, row * 16, SIZE, 2);
    },
  },
  roof: {
    metres: 1.9,
    draw(g) {
      fill(g, "#b9a9ae");
      for (let row = 0; row < 4; row++) {
        for (let i = -1; i < 5; i++) {
          const x = i * 16 + (row % 2) * 8;
          const y = row * 16;
          const shine = g.createLinearGradient(0, y, 0, y + 16);
          shine.addColorStop(0, "#ffffff");
          shine.addColorStop(1, "#dcd2d4");
          g.fillStyle = shine;
          g.beginPath();
          g.roundRect(x + 0.8, y, 14.4, 14.6, [2, 2, 7, 7]);
          g.fill();
        }
      }
    },
  },
  leaf: {
    metres: 4.2,
    draw(g, random) {
      // Dark gaps, then clumps, then the leaves that catch the sun.
      fill(g, "#7f9a78");
      speckle(g, random, 300, ["#5f7d5e", "#98b48a", "#a9c497"], 4);
      speckle(g, random, 420, ["#b9d3a0", "#8fae84", "#d3e6b2"], 2);
      speckle(g, random, 130, ["#f2ffc8", "#e4f5b8"], 2);
    },
  },
  bark: {
    metres: 0.9,
    draw(g, random) {
      for (let row = 0; row < 4; row++) {
        g.fillStyle = row % 2 ? "#ead9c8" : "#fff4e6";
        g.fillRect(0, row * 16, SIZE, 16);
        g.fillStyle = "#b09177";
        g.fillRect(0, row * 16, SIZE, 3);
      }
      dabs(g, random, 24, ["rgba(130,90,60,.25)"], 1.2, 6);
    },
  },
  rock: {
    metres: 13,
    draw(g, random) {
      // Beds of stone, each with its own shadow under it.
      for (let y = 0; y < SIZE; ) {
        const deep = 4 + Math.floor(random() * 3) * 2;
        g.fillStyle = ["#e6d9cf", "#d2c0b8", "#f3e9dd", "#c6b3b0"][Math.floor(random() * 4)]!;
        g.fillRect(0, y, SIZE, deep);
        g.fillStyle = "#9b8684";
        for (let x = 0; x < SIZE; x += 4) if (random() < 0.7) g.fillRect(x, y, 4, 2);
        y += deep;
      }
      speckle(g, random, 150, ["#b29f9a", "#fbf3e8", "#c9b7b0"], 2, 6);
    },
  },
  meadow: {
    metres: 22,
    draw(g, random) {
      fill(g, "#f1fbdc");
      g.fillStyle = "#cfe6b6";
      g.fillRect(0, 0, SIZE, 16);
      g.fillRect(0, 32, SIZE, 16);
      dabs(g, random, 70, ["rgba(90,150,70,.28)", "rgba(255,255,220,.4)"], 3, 2);
    },
  },
  grass: {
    metres: 3.6,
    draw(g, random) {
      fill(g, "#d3e4b8");
      speckle(g, random, 170, ["#b4cf98", "#c6dca6", "#dfeab9"], 4);
      speckle(g, random, 330, ["#a3c08a", "#c0d89f", "#efeebb"], 2);
    },
  },
  sand: {
    metres: 4.6,
    draw(g, random) {
      fill(g, "#faf5ea");
      speckle(g, random, 60, ["#fffdf4", "#f0e6d3"], 4);
      speckle(g, random, 90, ["#dfceb0", "#fffef8", "#e9dcc4"], 2);
    },
  },
  paver: {
    metres: 2.4,
    draw(g, random) {
      fill(g, "#e7d9da");
      for (let j = 0; j < 4; j++) {
        for (let i = 0; i < 4; i++) {
          g.fillStyle = (i + j) % 2 ? "#ffc4c4" : "#d8f3e2";
          g.beginPath();
          g.roundRect(i * 16 + 1, j * 16 + 1, 14, 14, 3);
          g.fill();
          g.fillStyle = "rgba(255,255,255,.55)";
          g.fillRect(i * 16 + 3, j * 16 + 11, 9, 2);
        }
      }
      dabs(g, random, 40, ["rgba(150,110,120,.18)"], 1.4);
    },
  },
  glass: {
    metres: 1.7,
    draw(g) {
      const fade = g.createLinearGradient(0, 0, 0, SIZE);
      fade.addColorStop(0, "#8fd0f2");
      fade.addColorStop(1, "#e6f8ff");
      fill(g, "#fff");
      g.fillStyle = fade;
      g.fillRect(0, 0, SIZE, SIZE);
      g.fillStyle = "rgba(255,255,255,.75)";
      for (const [x, w] of [[6, 14], [26, 5]] as const) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + w, 0);
        g.lineTo(x + w + 26, SIZE);
        g.lineTo(x + 26, SIZE);
        g.fill();
      }
    },
  },
  metal: {
    // Ribbed steel sheet, the ribs running down the slope.
    metres: 2.4,
    draw(g) {
      fill(g, "#fbfcff");
      for (let i = 0; i < 8; i++) {
        g.fillStyle = "#cdd6e6";
        g.fillRect(i * 8, 0, 2, SIZE);
        g.fillStyle = "#ffffff";
        g.fillRect(i * 8 + 2, 0, 2, SIZE);
      }
    },
  },
  brick: {
    metres: 1.5,
    draw(g, random) {
      fill(g, "#d9cfcb");
      for (let row = 0; row < 8; row++) {
        for (let i = -1; i < 4; i++) {
          g.fillStyle = ["#ffffff", "#f3e6e0", "#fbf1ec"][Math.floor(random() * 3)]!;
          g.fillRect(i * 16 + (row % 2) * 8 + 0.8, row * 8 + 0.8, 14.4, 6.4);
        }
      }
    },
  },
  block: {
    // Big squared stones.
    metres: 2.4,
    draw(g, random) {
      fill(g, "#c9c3c0");
      for (let row = 0; row < 4; row++) {
        for (let i = -1; i < 3; i++) {
          g.fillStyle = ["#ffffff", "#f1ece8", "#e6dfdb", "#f9f5f1"][Math.floor(random() * 4)]!;
          g.fillRect(i * 32 + (row % 2) * 16 + 1, row * 16 + 1, 30, 14);
        }
      }
    },
  },
  window: {
    // One whole window, frame and all.
    metres: 1,
    draw(g) {
      fill(g, "#ffffff");
      const fade = g.createLinearGradient(0, 7, 0, 57);
      fade.addColorStop(0, "#4f9fe0");
      fade.addColorStop(1, "#b5e6fb");
      for (const x of [7, 34]) {
        g.fillStyle = fade;
        g.fillRect(x, 7, 23, 50);
        g.fillStyle = "rgba(255,255,255,.6)";
        g.beginPath();
        g.moveTo(x + 3, 30);
        g.lineTo(x + 17, 7);
        g.lineTo(x + 23, 7);
        g.lineTo(x + 3, 41);
        g.fill();
      }
    },
  },
  shopfront: {
    // Floor to ceiling glass with a door's worth of frame, and something bright inside.
    metres: 1,
    draw(g, random) {
      fill(g, "#ffffff");
      const fade = g.createLinearGradient(0, 4, 0, 60);
      fade.addColorStop(0, "#3f86cc");
      fade.addColorStop(1, "#9fdcf8");
      g.fillStyle = fade;
      g.fillRect(4, 5, 34, 54);
      g.fillRect(42, 5, 18, 54);
      const goods = ["#ffd45e", "#ff8fa3", "#7fe3c4", "#ffffff", "#ffb066"];
      for (let i = 0; i < 6; i++) {
        g.fillStyle = goods[Math.floor(random() * goods.length)]!;
        g.fillRect(6 + i * 5, 44 - random() * 6, 4, 15);
      }
      g.fillStyle = "rgba(255,255,255,.45)";
      g.beginPath();
      g.moveTo(6, 40);
      g.lineTo(26, 5);
      g.lineTo(34, 5);
      g.lineTo(6, 54);
      g.fill();
    },
  },
  cloud: {
    // Soft grey blotches: not a surface, used to roughen the edge of the lawn.
    metres: 11,
    draw(g, random) {
      fill(g, "#808080");
      dabs(g, random, 90, ["rgba(0,0,0,.3)", "rgba(255,255,255,.3)"], 7, 6);
    },
  },
  fibro: {
    // Flat sheets with a strip over every join.
    metres: 2.4,
    draw(g, random) {
      fill(g, "#fbfaf8");
      dabs(g, random, 30, ["#ffffff", "#f4f3f1"], 7, 5);
      for (const x of [0, 32]) {
        g.fillStyle = "#ffffff";
        g.fillRect(x, 0, 4, SIZE);
        g.fillStyle = "#cfccd4";
        g.fillRect(x + 4, 0, 2, SIZE);
      }
    },
  },
  ashlar: {
    // Big cut stones, no two the same.
    metres: 2.2,
    draw(g, random) {
      fill(g, "#c3b4ab");
      for (let row = 0; row < 4; row++) {
        for (let i = -1; i < 3; i++) {
          g.fillStyle = ["#ffffff", "#f6ece2", "#ece2dc", "#fff8ea"][Math.floor(random() * 4)]!;
          g.fillRect(i * 32 + (row % 2) * 16 + 1, row * 16 + 1, 30, 14);
        }
      }
    },
  },
  batten: {
    // Slats with the dark behind them, for under a house.
    metres: 1.1,
    draw(g) {
      fill(g, "#5c5a70");
      for (let i = 0; i < 4; i++) {
        g.fillStyle = "#ffffff";
        g.fillRect(i * 16 + 2, 0, 10, SIZE);
      }
      g.fillStyle = "#e4e2e8";
      g.fillRect(0, 28, SIZE, 7);
    },
  },
  lace: {
    // Cast iron: rings and bars, as far as you can tell from a kart.
    metres: 0.8,
    draw(g) {
      fill(g, "#6d7088");
      g.strokeStyle = "#ffffff";
      g.lineWidth = 5;
      for (const [x, y] of [[16, 32], [48, 32]] as const) {
        g.beginPath();
        g.arc(x, y, 11, 0, 7);
        g.stroke();
        g.fillStyle = "#ffffff";
        g.fillRect(x - 18, 0, 4, SIZE);
        g.fillRect(x - 2, 0, 4, 20);
        g.fillRect(x - 2, 44, 4, 20);
      }
      g.fillRect(0, 0, SIZE, 6);
      g.fillRect(0, SIZE - 6, SIZE, 6);
    },
  },
  // From here down are towers: one tile is one window wide and one storey high, and at night each
  // tile is somebody's own light. Keep them last, see `wear`.
  balcony: {
    // Sliding doors right across, in the shade of the balcony above.
    metres: 3,
    draw(g) {
      fill(g, "#ffffff");
      const fade = g.createLinearGradient(0, 8, 0, 64);
      fade.addColorStop(0, "#2f6ea8");
      fade.addColorStop(0.35, "#5fb0e2");
      fade.addColorStop(1, "#b5e6fb");
      g.fillStyle = fade;
      g.fillRect(5, 9, 54, 55);
      g.fillStyle = "#ffffff";
      g.fillRect(30, 9, 4, 55);
      g.fillStyle = "rgba(255,255,255,.4)";
      g.beginPath();
      g.moveTo(8, 50);
      g.lineTo(22, 14);
      g.lineTo(28, 14);
      g.lineTo(12, 58);
      g.fill();
    },
  },
  precast: {
    // A concrete panel the size of a room, with its window cast in and a joint all round.
    metres: 3,
    draw(g, random) {
      fill(g, "#fbf8f4");
      dabs(g, random, 26, ["#ffffff", "#f2eeea"], 7, 5);
      g.fillStyle = "#b9b4b8";
      g.fillRect(0, 0, SIZE, 2);
      g.fillRect(0, 0, 2, SIZE);
      g.fillStyle = "#ffffff";
      g.fillRect(11, 14, 42, 34);
      const fade = g.createLinearGradient(0, 16, 0, 46);
      fade.addColorStop(0, "#3f86cc");
      fade.addColorStop(1, "#9fdcf8");
      g.fillStyle = fade;
      g.fillRect(14, 17, 23, 28);
      g.fillRect(40, 17, 10, 28);
      g.fillStyle = "#cfc9cb";
      g.fillRect(9, 48, 46, 4);
    },
  },
  curtain: {
    // Glass from floor to ceiling, and a darker strip where the floor is.
    metres: 3,
    draw(g) {
      const fade = g.createLinearGradient(0, 0, 0, SIZE);
      fade.addColorStop(0, "#6db9e6");
      fade.addColorStop(1, "#d3f0fd");
      g.fillStyle = fade;
      g.fillRect(0, 0, SIZE, SIZE);
      g.fillStyle = "rgba(255,255,255,.5)";
      g.beginPath();
      g.moveTo(4, 46);
      g.lineTo(30, 0);
      g.lineTo(44, 0);
      g.lineTo(8, 60);
      g.fill();
      g.fillStyle = "#7f97b4";
      g.fillRect(0, 52, SIZE, 12);
      g.fillStyle = "#f4f8fc";
      g.fillRect(0, 50, SIZE, 3);
      g.fillRect(0, 0, 3, SIZE);
      g.fillRect(32, 0, 2, SIZE);
    },
  },
} satisfies Record<string, { metres: number; draw: Draw }>;

export type Skin = keyof typeof SKINS;

const names = Object.keys(SKINS) as Skin[];

export const skinLayer = (skin: Skin) => names.indexOf(skin);
export const skinMetres = (skin: Skin) => SKINS[skin].metres;

let stack: THREE.DataArrayTexture | null = null;

function skins(): THREE.DataArrayTexture {
  if (stack) return stack;
  const data = new Uint8Array(SIZE * SIZE * 4 * names.length);
  names.forEach((name, layer) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    const g = canvas.getContext("2d")!;
    g.translate(0, SIZE); // first row of a stack is the bottom, so paint it upside down
    g.scale(1, -1);
    SKINS[name].draw(g, seeded(layer + 40));
    data.set(g.getImageData(0, 0, SIZE, SIZE).data, layer * SIZE * SIZE * 4);
  });
  stack = new THREE.DataArrayTexture(data, SIZE, SIZE, names.length);
  stack.colorSpace = THREE.SRGBColorSpace;
  stack.wrapS = stack.wrapT = THREE.RepeatWrapping;
  stack.magFilter = THREE.NearestFilter; // chunky up close
  stack.minFilter = THREE.LinearMipmapLinearFilter;
  stack.generateMipmaps = true;
  stack.anisotropy = 4;
  stack.needsUpdate = true;
  return stack;
}

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];

function wear(shader: Shader): void {
  shader.uniforms.skins = { value: skins() };
  shader.vertexShader = `attribute vec3 skin;\nvarying vec3 vSkin;\n${shader.vertexShader}`.replace(
    "#include <begin_vertex>",
    "#include <begin_vertex>\nvSkin = skin;",
  );
  shader.uniforms.dusk = hour.dusk;
  shader.uniforms.lamps = hour.lamps;
  shader.fragmentShader = `uniform float dusk, lamps;\nuniform sampler2DArray skins;\nvarying vec3 vSkin;\n${shader.fragmentShader}`
    .replace("#include <color_fragment>", "#include <color_fragment>\nvec3 worn = texture(skins, vSkin).rgb;\ndiffuseColor.rgb *= worn;")
    .replace(
      "#include <emissivemap_fragment>",
      // A window somebody is in, see windows.ts. Only the glass glows: it is the blue part.
      `#include <emissivemap_fragment>
       vec2 room = floor(vSkin.xy);
       float lit = step(${(skinLayer("balcony") - 0.5).toFixed(1)}, vSkin.z) * step(0.72, fract(sin(dot(room, vec2(127.1, 311.7))) * 43758.5453));
       // Behind a balcony it is one door with the curtain open, above the rail. All of it looks like the balcony is on fire.
       vec2 pane = fract(vSkin.xy);
       float door = step(0.44, pane.y) * step(0.52, pane.x) * step(pane.x, 0.9);
       lit *= mix(1.0, door, 1.0 - step(0.5, abs(vSkin.z - ${skinLayer("balcony").toFixed(1)})));
       float home = max(lit, step(0.1, vSkin.z - floor(vSkin.z + 0.5))) * smoothstep(0.04, 0.3, worn.b - worn.r);
       totalEmissiveRadiance += vec3(0.95, 0.5, 0.11) * (0.75 + worn.g * 0.4) * home * lamps;`,
    );
}

/** Snow on whatever faces up. */
function snowy(shader: Shader): void {
  shader.uniforms.white = air.white;
  shader.fragmentShader = `uniform float white;\n${shader.fragmentShader}`.replace(
    "#include <emissivemap_fragment>",
    "#include <emissivemap_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.92, 1.0), smoothstep(0.35, 0.75, dot(normal, viewMatrix[1].xyz)) * min(1.0, white * 1.3) * 0.92);",
  );
}

/** Painted and matt: buildings, trees, timber. */
export function painted(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  material.onBeforeCompile = (shader) => {
    wear(shader);
    snowy(shader);
  };
  return material;
}

/** The same for trees, with their tops moving in the breeze. `time` is shared with whoever keeps the clock. */
export function leafy(time: { value: number }): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  material.onBeforeCompile = (shader) => {
    wear(shader);
    snowy(shader);
    shader.uniforms.time = time;
    shader.uniforms.gale = air.gale;
    shader.vertexShader = `uniform float time, gale;\n${shader.vertexShader}`.replace(
      "vSkin = skin;",
      `vSkin = skin;
       float gust = time * 1.7 + batchingMatrix[3].x * 0.13 + batchingMatrix[3].z * 0.09;
       transformed.xz += smoothstep(2.2, 8.0, transformed.y) * (0.13 + 0.3 * gale) * vec2(sin(gust + position.y * 0.5), cos(gust * 0.8 + position.x));`,
    );
  };
  return material;
}

/**
 * For drawing trees into the shadow map: solid trunks, and leaves with gaps the sun comes through.
 * The gaps line up all the way down a sunbeam, or one leaf would fill in the hole in another.
 */
export function dappled(): THREE.MeshDepthMaterial {
  const material = new THREE.MeshDepthMaterial();
  const [x, y, z] = SUN;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying vec3 vBeam;\n${shader.vertexShader}`.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
       vec3 stands = (modelMatrix * batchingMatrix * vec4(transformed, 1.0)).xyz;
       vBeam = vec3(stands.xz - stands.y * vec2(${(x / y).toFixed(4)}, ${(z / y).toFixed(4)}), transformed.y);`,
    );
    shader.fragmentShader = `
      varying vec3 vBeam;
      vec3 chance(vec2 p) { return fract(sin(vec3(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)), dot(p, vec2(419.2, 371.9)))) * 43758.5453); }
      bool gap(vec2 p) {
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
          vec2 cell = floor(p) + vec2(i, j);
          vec3 luck = chance(cell);
          if (distance(p, cell + luck.xy) < 0.16 + luck.z * 0.3) return true;
        }
        return false;
      }
      ${shader.fragmentShader}`.replace("#include <map_fragment>", "#include <map_fragment>\nif (vBeam.z > 2.2 && gap(vBeam.xy / 1.25)) discard;");
  };
  return material;
}

/** A bit of a shine, one flat side at a time. */
export function glossy(shine: number): THREE.MeshPhongMaterial {
  const material = new THREE.MeshPhongMaterial({
    vertexColors: true,
    flatShading: true,
    shininess: 24,
    specular: new THREE.Color("#ffffff").multiplyScalar(shine * 0.2),
  });
  material.onBeforeCompile = (shader) => {
    wear(shader);
    shader.uniforms.shine = { value: shine };
    shader.fragmentShader = `uniform float shine;\n${shader.fragmentShader}`.replace(
      "#include <opaque_fragment>",
      `vec3 up = viewMatrix[1].xyz;
       vec3 eye = normalize(vViewPosition);
       float rim = pow(1.0 - max(dot(normal, eye), 0.0), 3.0) * (0.55 + 0.45 * dot(normal, up));
       float sky = dot(reflect(-eye, normal), up);
       outgoingLight += vec3(0.75, 0.9, 1.0) * (1.0 - 0.72 * dusk) * (rim * 0.12 + smoothstep(0.66, 0.74, sky) * 0.07 * shine);
       #include <opaque_fragment>`,
    );
  };
  return material;
}

/** The town from above, laid over the ground, with grass and sand painted in up close. */
export function painting(
  picture: HTMLImageElement | HTMLCanvasElement,
  [west, south, east, north]: readonly [number, number, number, number],
  look?: Look,
): THREE.MeshLambertMaterial {
  const mown = look?.mown ?? 1;
  const map = new THREE.Texture(picture);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;
  const material = new THREE.MeshLambertMaterial();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.skins = { value: skins() };
    shader.uniforms.picture = { value: map };
    shader.uniforms.bush = { value: new THREE.Color(look?.edge ?? "#45b04c") };
    shader.vertexShader = `varying vec2 vGround;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvGround = position.xz;",
    );
    const layer = (skin: Skin, metres = skinMetres(skin)) =>
      `texture(skins, vec3(vGround / ${metres.toFixed(1)}, ${skinLayer(skin)}.0)).rgb`;
    // A town says which of its paints are grass and which are sand. A photo has to be guessed at.
    const any = (paints: Look["grassy"]) => paints.map((p) => `like(paint, ${vec3(look!.paints[p])})`).reduce((a, b) => `max(${a}, ${b})`, "0.0");
    const [turf, beach] = look
      ? [any(look.grassy), any(look.gritty)]
      : ["smoothstep(0.06, 0.2, paint.g - max(paint.r, paint.b))", "smoothstep(0.12, 0.26, paint.r - paint.b) * (1.0 - turf) * smoothstep(0.6, 0.75, paint.g)"];
    shader.fragmentShader =
      `float like(vec3 a, vec3 b) { return 1.0 - smoothstep(0.02, 0.07, distance(a, b)); }\nuniform sampler2DArray skins;\nuniform sampler2D picture;\nuniform vec3 bush;\nvarying vec2 vGround;\n${shader.fragmentShader}`.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
         vec2 spot = vec2(vGround.x - ${west.toFixed(1)}, -vGround.y - ${south.toFixed(1)}) / vec2(${(east - west).toFixed(1)}, ${(north - south).toFixed(1)});
         // Wobble the edges a little, so lawns end in a hand-drawn line and not in pixels.
         spot += (${layer("cloud", 9)}.rg - 0.5) * 0.0012;
         vec3 paint = texture2D(picture, spot).rgb;
         float turf = ${turf};
         float beach = ${beach};
         // Long and short, sun-bleached and green, with the odd bare patch.
         float patchy = ${layer("cloud", 31)}.g + ${layer("cloud", 7.3)}.r * 0.6 - 0.8;
         float bare = smoothstep(0.08, 0.2, patchy) * ${(mown * 0.5).toFixed(2)};
         vec3 lawn = ${layer("grass")} * mix(vec3(0.74, 0.86, 0.8), vec3(1.22, 1.12, 0.92), smoothstep(-0.28, 0.24, patchy));
         paint = mix(paint, vec3(0.78, 0.6, 0.3), bare * turf);
         paint *= mix(vec3(1.0), lawn, turf) * mix(vec3(1.0), ${layer("sand")}, beach);
         vec2 edge = min(spot, 1.0 - spot);
         diffuseColor.rgb = mix(bush * ${layer(look?.wilds ?? "meadow")}, paint, smoothstep(0.0, 0.004, min(edge.x, edge.y)));`,
      );
  };
  return outdoors(material, 0.25);
}

/** A colour the way a shader writes it. */
function vec3(paint: string): string {
  const { r, g, b } = new THREE.Color(paint);
  return `vec3(${[r, g, b].map((v) => v.toFixed(4)).join(", ")})`;
}
