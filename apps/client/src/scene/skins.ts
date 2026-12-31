// Small painted textures, the way an old console would have done it: 128 pixels each, soft up
// close, all in one stack so a whole street still draws in one go. Hard-edged ones are drawn here;
// grass, leaves and stone were painted properly and come from art/kit/tiles.webp.

import * as THREE from "three";
import { hour } from "./hours";
import { air, outdoors } from "./weather";
import { sun } from "./sun";
import { picked, seeded } from "./kit";
import { grain } from "./grain";
import { racer, shaded } from "./shade";
import { WINDOWS } from "./displays";
import type { Look } from "./looks";
import tilesUrl from "../../../../art/kit/tiles.webp?url";

const SIZE = 64; // what they are drawn on, and
const SHARP = 2; // how many real pixels to each of those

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

/** One stone, brick or board: rounded off, sunlit along the top and shaded underneath. */
function slab(g: CanvasRenderingContext2D, paint: string, x: number, y: number, w: number, h: number, r = 1.5, deep = 0.13): void {
  g.fillStyle = paint;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
  const shade = g.createLinearGradient(0, y, 0, y + h);
  shade.addColorStop(0, "rgba(255,255,255,.7)");
  shade.addColorStop(0.35, "rgba(255,255,255,0)");
  shade.addColorStop(0.6, "rgba(110,90,120,0)");
  shade.addColorStop(1, `rgba(110,90,120,${deep})`);
  g.fillStyle = shade;
  g.fill();
}

/** Fine grit, too small to see any one bit of. */
function speckle(g: CanvasRenderingContext2D, random: () => number, count: number, paints: string[]): void {
  for (let i = 0; i < count; i++) {
    g.fillStyle = paints[Math.floor(random() * paints.length)]!;
    g.fillRect(Math.floor(random() * SIZE * 2) / 2, Math.floor(random() * SIZE * 2) / 2, 0.5, 0.5);
  }
}

/** Glass set back in its hole: the wall's own shadow falls down it from the top and the left. */
function sunk(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  for (const [dx, dy, dark] of [[0, 9, 0.42], [6, 0, 0.26]] as const) {
    const shade = g.createLinearGradient(x, y, x + dx, y + dy);
    shade.addColorStop(0, `rgba(14,34,84,${dark})`);
    shade.addColorStop(1, "rgba(14,34,84,0)");
    g.fillStyle = shade;
    g.fillRect(x, y, dx || w, dy || h);
  }
}

/** `metres` is how much of the world one tile covers. */
const SKINS = {
  plain: { metres: 4, draw: (g) => fill(g, "#fff") },
  plaster: { metres: 3.4, draw: (g) => fill(g, "#f8f6f4") },
  board: {
    metres: 1.6,
    draw(g) {
      fill(g, "#cfccd6");
      for (let row = 0; row < 4; row++) slab(g, ["#ffffff", "#f6f3f2", "#fcfaf8", "#f2efef"][row]!, -4, row * 16 + 1, SIZE + 8, 15, 1.5, 0.16);
    },
  },
  plank: {
    metres: 1.7,
    draw(g, random) {
      fill(g, "#8f6c50");
      for (let row = 0; row < 4; row++) {
        const y = row * 16 + 1;
        slab(g, ["#fff3e4", "#efdac3", "#faead8", "#e8d1b8"][row]!, -4, y, SIZE + 8, 14.5, 1.5, 0.26);
        // Soft lines of grain, bending round a knot.
        const [knot, at] = [random() * SIZE, y + 5 + random() * 5];
        g.save();
        g.beginPath();
        g.rect(0, y + 1.5, SIZE, 12);
        g.clip();
        for (let line = 0; line < 7; line++) {
          const off = y + 2 + line * 1.9 + random();
          g.strokeStyle = `rgba(136,84,44,${0.12 + random() * 0.2})`;
          g.lineWidth = 0.5 + random() * 0.6;
          g.beginPath();
          for (let x = 0; x <= SIZE; x += 2) {
            const near = Math.min(Math.abs(x - knot), SIZE - Math.abs(x - knot)); // so it meets itself at the ends
            g.lineTo(x, off + Math.sign(off - at) * 2.6 * Math.exp(-((near / 6) ** 2)) + 0.5 * Math.sin((x / SIZE) * Math.PI * 4 + row));
          }
          g.stroke();
        }
        g.fillStyle = "rgba(128,76,42,.45)";
        g.beginPath();
        g.ellipse(knot, at, 2, 1.3, 0, 0, 7);
        g.fill();
        g.restore();
        // Its top corner catches the light.
        g.fillStyle = "rgba(255,255,255,.85)";
        g.fillRect(0, y + 0.4, SIZE, 1.1);
      }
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
          shine.addColorStop(0, "#d6c8cc"); // tucked under the row above
          shine.addColorStop(0.3, "#ffffff");
          shine.addColorStop(1, "#e2d6d8");
          g.fillStyle = shine;
          g.beginPath();
          g.roundRect(x + 0.8, y, 14.4, 14.6, [2, 2, 7, 7]);
          g.fill();
        }
      }
    },
  },
  leaf: { metres: 3.4, draw: (g) => fill(g, "#b4c99f") },
  bark: { metres: 1.3, draw: (g) => fill(g, "#e9d8c7") },
  rock: { metres: 9, draw: (g) => fill(g, "#e2d6cd") },
  meadow: { metres: 26, draw: (g) => fill(g, "#e4f0cc") },
  grass: { metres: 5.2, draw: (g) => fill(g, "#d8e6bd") },
  sand: { metres: 5, draw: (g) => fill(g, "#faf3e4") },
  paver: {
    metres: 2.4,
    draw(g) {
      fill(g, "#e9dfe0");
      for (let j = 0; j < 4; j++) {
        for (let i = 0; i < 4; i++) slab(g, (i + j) % 2 ? "#ffcfcb" : "#dcf3e6", i * 16 + 0.8, j * 16 + 0.8, 14.4, 14.4, 3, 0.1);
      }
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
        const rib = g.createLinearGradient(i * 8, 0, i * 8 + 8, 0);
        rib.addColorStop(0, "#d3dbe9");
        rib.addColorStop(0.35, "#ffffff");
        rib.addColorStop(1, "#d3dbe9");
        g.fillStyle = rib;
        g.fillRect(i * 8, 0, 8, SIZE);
      }
    },
  },
  brick: {
    metres: 1.5,
    draw(g, random) {
      fill(g, "#d3c7c4");
      for (let row = 0; row < 8; row++) {
        const paints = [0, 1, 2, 3].map(() => ["#ffffff", "#f3e6e0", "#fbf1ec"][Math.floor(random() * 3)]!);
        for (let i = -1; i < 4; i++) slab(g, paints[(i + 4) % 4]!, i * 16 + (row % 2) * 8 + 0.8, row * 8 + 0.8, 14.4, 6.6, 1.2);
      }
    },
  },
  block: {
    // Big squared stones.
    metres: 2.4,
    draw(g, random) {
      fill(g, "#c9c1c2");
      for (let row = 0; row < 4; row++) {
        const paints = [0, 1].map(() => ["#ffffff", "#f3eeea", "#ebe4e0", "#f9f5f1"][Math.floor(random() * 4)]!);
        for (let i = -1; i < 3; i++) slab(g, paints[(i + 2) % 2]!, i * 32 + (row % 2) * 16 + 1, row * 16 + 1, 30, 14, 2.5);
      }
    },
  },
  window: {
    // One whole window, frame and all.
    metres: 1,
    draw(g) {
      fill(g, "#ffffff");
      g.fillStyle = "#d9d5e2"; // the frame is a step in from the trim round it
      g.fillRect(4, 4, 56, 55);
      g.fillStyle = "#f7f6fa";
      g.fillRect(5.5, 6, 53, 53);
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
        sunk(g, x, 7, 23, 50);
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
      sunk(g, 4, 5, 34, 54);
      sunk(g, 42, 5, 18, 54);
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
      fill(g, "#c6b8b0");
      for (let row = 0; row < 4; row++) {
        const paints = [0, 1].map(() => ["#ffffff", "#f6ece2", "#eee5df", "#fff8ea"][Math.floor(random() * 4)]!);
        for (let i = -1; i < 3; i++) slab(g, paints[(i + 2) % 2]!, i * 32 + (row % 2) * 16 + 1, row * 16 + 1, 30, 14, 3, 0.2);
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
  concrete: {
    // Poured against boards a panel at a time, with a gap left for it to grow into.
    metres: 3,
    draw(g, random) {
      fill(g, "#f7f5f3");
      dabs(g, random, 34, ["rgba(255,255,255,.35)", "rgba(120,112,128,.07)"], 9, 6);
      speckle(g, random, 5200, ["rgba(70,62,84,.13)", "rgba(255,255,255,.4)", "rgba(70,62,84,.07)"]);
      for (const [x, y, dx, dy] of [[0, 0, 0, 9], [0, SIZE, 0, -9], [0, 0, 7, 0], [SIZE, 0, -7, 0]] as const) {
        const grime = g.createLinearGradient(x, y, x + dx, y + dy);
        grime.addColorStop(0, "rgba(72,62,86,.24)");
        grime.addColorStop(1, "rgba(72,62,86,0)");
        g.fillStyle = grime;
        g.fillRect(Math.min(x, x + dx), Math.min(y, y + dy), Math.abs(dx) || SIZE, Math.abs(dy) || SIZE);
      }
      g.fillStyle = "#8d8796";
      g.fillRect(0, 0, SIZE, 1.2);
      g.fillRect(0, 0, 1.2, SIZE);
    },
  },
  glaze: {
    // Shiny tiles, two hands high, with the light on each one.
    metres: 0.8,
    draw(g, random) {
      fill(g, "#d8d2cf");
      for (let row = 0; row < 4; row++) for (let i = -1; i < 3; i++) slab(g, ["#ffffff", "#f4f2f1", "#eceaea"][Math.floor(random() * 3)]!, i * 32 + (row % 2) * 16 + 1, row * 16 + 1, 30, 14, 1.5, 0.3);
    },
  },
  shopdoor: {
    // Most of it glass, with a bar to push and a sign that says come in.
    metres: 1.2,
    draw(g) {
      fill(g, "#ffffff");
      const fade = g.createLinearGradient(0, 6, 0, 58);
      fade.addColorStop(0, "#3f86cc");
      fade.addColorStop(1, "#9fdcf8");
      g.fillStyle = fade;
      g.fillRect(9, 5, 46, 50);
      sunk(g, 9, 5, 46, 50);
      g.fillStyle = "#e8a200";
      g.fillRect(9, 33, 46, 3);
      g.fillStyle = "#f4483f";
      g.beginPath();
      g.roundRect(20, 14, 24, 11, 2);
      g.fill();
      g.fillStyle = "#ffffff";
      g.font = "bold 8px 'Titan One', 'Arial Black', sans-serif";
      g.textAlign = "center";
      g.fillText("OPEN", 32, 22.4, 20);
    },
  },
  ...WINDOWS, // shop windows, in displays.ts. They stay together, see `wear`
  duco: { metres: 4, draw: (g) => fill(g, "#fff") }, // car paint. The shine is done in `wear`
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
      sunk(g, 5, 9, 25, 55);
      sunk(g, 34, 9, 25, 55);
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
      sunk(g, 14, 17, 23, 28);
      sunk(g, 40, 17, 10, 28);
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

/** The ones in tiles.webp, left to right. */
const PAINTED: Skin[] = ["grass", "leaf", "sand", "rock", "bark", "meadow", "plaster"];

const TEXELS = SIZE * SHARP;
let stack: THREE.DataArrayTexture | null = null;

function sheet(): CanvasRenderingContext2D {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = TEXELS;
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.translate(0, TEXELS); // first row of a stack is the bottom, so paint it upside down
  g.scale(1, -1);
  return g;
}

function skins(): THREE.DataArrayTexture {
  if (stack) return stack;
  const data = new Uint8Array(TEXELS * TEXELS * 4 * names.length);
  const put = (g: CanvasRenderingContext2D, layer: number) => data.set(g.getImageData(0, 0, TEXELS, TEXELS).data, layer * TEXELS * TEXELS * 4);
  names.forEach((name, layer) => {
    const g = sheet();
    g.scale(SHARP, SHARP);
    SKINS[name].draw(g, seeded(layer + 40));
    put(g, layer);
  });
  const made = (stack = new THREE.DataArrayTexture(data, TEXELS, TEXELS, names.length));
  made.colorSpace = THREE.SRGBColorSpace;
  made.wrapS = made.wrapT = THREE.RepeatWrapping;
  made.magFilter = THREE.LinearFilter; // soft up close
  made.minFilter = THREE.LinearMipmapLinearFilter;
  made.generateMipmaps = true;
  made.anisotropy = 4;
  made.needsUpdate = true;
  // Plain colours until the paintings turn up, or for good if they never do.
  void picked(tilesUrl).then((tiles) => {
    if (!tiles) return;
    PAINTED.forEach((name, i) => {
      const g = sheet();
      g.drawImage(tiles, i * TEXELS, 0, TEXELS, TEXELS, 0, 0, TEXELS, TEXELS);
      put(g, skinLayer(name));
    });
    made.needsUpdate = true;
  });
  return made;
}

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];

/** Light off anything smooth: the sky at a slant, and the sun in one soft spot. Wants `gleam`, from 0 to 1. */
const SHEEN = /* glsl */ `
  vec3 eye = normalize(vViewPosition);
  vec3 up = viewMatrix[1].xyz;
  vec3 bounce = reflect(-eye, normal);
  float graze = pow(1.0 - max(dot(normal, eye), 0.0), 3.0);
  vec3 above = mix(horizon, mix(vec3(0.16, 0.42, 0.95), vec3(0.03, 0.05, 0.2), dusk), smoothstep(0.05, 0.75, dot(bounce, up)));
  outgoingLight = mix(outgoingLight, above, gleam * (0.1 + 0.55 * graze) * smoothstep(-0.25, 0.1, dot(bounce, up)));
  #if NUM_DIR_LIGHTS > 0
    // Nothing gleams in the shade, so see how much of the sun got through.
    vec3 due = directionalLights[0].color * diffuseColor.rgb * RECIPROCAL_PI * max(dot(normal, directionalLights[0].direction), 0.0);
    float through = clamp(dot(reflectedLight.directDiffuse, vec3(1.0)) / max(dot(due, vec3(1.0)), 0.0001), 0.0, 1.0);
    float spot = max(dot(bounce, directionalLights[0].direction), 0.0);
    outgoingLight += directionalLights[0].color * gleam * through * (0.13 * pow(spot, 18.0) + 0.5 * gleam * pow(spot, 160.0));
  #endif`;

const SHOWN = Object.keys(WINDOWS).map((name) => skinLayer(name as Skin));
/** A shop window, whichever shop. */
const shown = `step(${(Math.min(...SHOWN) - 0.5).toFixed(1)}, vSkin.z) * step(vSkin.z, ${(Math.max(...SHOWN) + 0.5).toFixed(1)})`;
const is = (skin: Skin) => `step(abs(vSkin.z - ${skinLayer(skin).toFixed(1)} - 0.12), 0.4)`;

/**
 * Glass sits a hand's width back from the wall it is in. Follow the look on past the wall until it gets that
 * far in: either there's glass there, or it's the side of the hole.
 */
const recess = () => /* glsl */ `
  float hole = max(max(${is("window")}, ${is("shopfront")}), step(${(skinLayer("balcony") - 0.5).toFixed(1)}, vSkin.z)) * smoothstep(0.02, 0.1, worn.b - worn.r);
  vec3 acrossX = dFdx(vViewPosition), acrossY = dFdy(vViewPosition);
  vec2 skinX = dFdx(vSkin.xy), skinY = dFdy(vSkin.xy);
  float near = 1.0 - smoothstep(38.0, 64.0, length(vViewPosition));
  if (hole * near > 0.01) {
    vec3 face = normalize(cross(acrossX, acrossY));
    vec3 look_ = -normalize(vViewPosition);
    vec3 slide = (look_ / max(-dot(look_, face), 0.2) + face) * 0.15;
    // How far that is on the skin. vViewPosition runs backwards, from here to the eye.
    vec3 one = cross(acrossY, face), two = cross(face, acrossX);
    vec2 shift = -(skinX * dot(slide, one) + skinY * dot(slide, two)) / dot(acrossX, one);
    vec3 back = textureGrad(skins, vec3(vSkin.xy + clamp(shift, -0.2, 0.2), vSkin.z), skinX, skinY).rgb;
    float side = 1.0 - smoothstep(0.02, 0.1, back.b - back.r);
    worn = mix(worn, mix(back, vec3(0.6, 0.6, 0.7), side), hole * near);
  }`;

/**
 * Lacquer over car paint, and a softer shine on a dog. There's no picture of the street to reflect, so it makes
 * one up: blue overhead, bright along the horizon, and the dark of the ground under that.
 */
const COAT = /* glsl */ `
  float gleam = diffuseColor.a;
  float glint = smoothstep(0.985, 1.0, gleam); // all the way up is the light in his eye
  float coat = smoothstep(0.5, 0.85, gleam) * (1.0 - glint);
  vec3 eye = normalize(vViewPosition);
  vec3 up = viewMatrix[1].xyz;
  vec3 bowed = normalize(normal + vBow * 0.22 * coat); // no panel is dead flat, so the light slides over it
  vec3 bounce = reflect(-eye, bowed);
  float graze = pow(1.0 - max(dot(bowed, eye), 0.0), 3.5);
  float high = dot(bounce, up);
  vec3 above = mix(horizon, mix(vec3(0.16, 0.42, 0.95), vec3(0.03, 0.05, 0.2), dusk), smoothstep(0.08, 0.7, high));
  above += horizon * 0.35 * smoothstep(-0.02, 0.07, high) * (1.0 - smoothstep(0.1, 0.32, high));
  vec3 below = mix(vec3(0.16, 0.17, 0.2), horizon * 0.45, 0.3) * (1.0 - 0.75 * dusk);
  vec3 street = mix(below, above, smoothstep(-0.05, 0.03, high)) * mix(0.6, 1.0, vSun);
  float mirror = mix(gleam * (0.08 + 0.5 * graze) * smoothstep(-0.25, 0.1, high), 0.2 + 0.6 * graze, coat);
  outgoingLight = mix(outgoingLight, street, mirror * (1.0 - glint));
  #if NUM_DIR_LIGHTS > 0
    float spot = max(dot(bounce, directionalLights[0].direction), 0.0) * step(0.0, dot(normal, directionalLights[0].direction));
    float wide = gleam * (1.0 - coat) * 0.5 * pow(spot, 5.0); // brushed fur
    outgoingLight += directionalLights[0].color * vSun * (1.0 - glint) * (wide * diffuseColor.rgb + wide * 0.25 + coat * (0.16 * pow(spot, 18.0) + 0.9 * pow(spot, 260.0)));
  #endif
  outgoingLight += diffuseColor.rgb * glint * (0.5 - 0.3 * dusk); // which has to show in the shade as well`;

function wear(shader: Shader, shine?: number, deep = false): void {
  shaded(shader);
  shader.uniforms.skins = { value: skins() };
  shader.vertexShader = `attribute vec3 skin;\nvarying vec3 vSkin;\n${shader.vertexShader}`.replace(
    "#include <begin_vertex>",
    "#include <begin_vertex>\nvSkin = skin;",
  );
  shader.uniforms.dusk = hour.dusk;
  shader.uniforms.lamps = hour.lamps;
  shader.uniforms.horizon = air.far;
  shader.fragmentShader = `uniform float dusk, lamps;\nuniform vec3 horizon;\nuniform sampler2DArray skins;\nvarying vec3 vSkin;\n${shader.fragmentShader}`
    .replace("#include <color_fragment>", "#include <color_fragment>\nvec3 worn = texture(skins, vSkin).rgb;\n" + (deep ? recess() : "") + "\ndiffuseColor.rgb *= worn;")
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
       totalEmissiveRadiance += vec3(0.95, 0.5, 0.11) * (0.75 + worn.g * 0.4) * home * lamps;
       // Shops leave theirs on all night. Not the frame, which is the white bit.
       float shown = ${shown};
       totalEmissiveRadiance += worn * vec3(1.0, 0.82, 0.6) * shown * lamps * 0.75;`,
    )
    // Only the blue parts of a wall are glass.
    .replace("#include <opaque_fragment>", `float gleam = ${shine === undefined ? `max(max(smoothstep(0.06, 0.3, worn.b - worn.r) * (1.0 - shown) * (1.0 - home * lamps), max(0.3 * shown * (1.0 - lamps), 0.35 * ${is("glaze")})), 0.7 * ${is("duco")} * smoothstep(0.03, 0.2, max(vColor.r, max(vColor.g, vColor.b))))` : shine.toFixed(2)};\n${SHEEN}\n#include <opaque_fragment>`);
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
    wear(shader, undefined, true);
    snowy(shader);
  };
  return material;
}

/** The same for trees, with their tops moving in the breeze. `time` is shared with whoever keeps the clock. */
export function leafy(time: { value: number }): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true }); // round, so the light rolls off them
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
  material.onBeforeCompile = (shader) => {
    shader.uniforms.slide = sun.slide;
    shader.vertexShader = `uniform vec2 slide;\nvarying vec3 vBeam;\n${shader.vertexShader}`.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
       vec3 stands = (modelMatrix * batchingMatrix * vec4(transformed, 1.0)).xyz;
       vBeam = vec3(stands.xz + stands.y * slide, transformed.y);`,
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

/** A bit of a shine, one flat side at a time unless it is something `round`. */
export function glossy(shine: number, round = false): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: !round });
  material.onBeforeCompile = (shader) => wear(shader, shine);
  material.customProgramCacheKey = () => `glossy ${shine} ${round}`;
  return material;
}

/** A dog and his ute. The picture says how shiny each spot is, in the channel nobody else wants. */
export function polished(map: THREE.Texture): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ map });
  material.onBeforeCompile = (shader) => {
    racer(shader);
    shader.uniforms.dusk = hour.dusk;
    shader.uniforms.horizon = air.far;
    shader.vertexShader = `varying vec3 vBow;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\nvBow = normalMatrix * position;");
    shader.fragmentShader = `uniform float dusk;\nuniform vec3 horizon;\nvarying vec3 vBow;\n${shader.fragmentShader}`.replace("#include <opaque_fragment>", `${COAT}\n#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => "polished";
  return material;
}

/** The town from above, laid over the ground, with grass and sand painted in up close. */
export function painting(
  picture: HTMLImageElement | HTMLCanvasElement,
  [west, south, east, north]: readonly [number, number, number, number],
  look?: Look,
  holes = false, // whether there are any parts you can see through
): THREE.MeshLambertMaterial {
  const mown = look?.mown ?? 1;
  const map = new THREE.Texture(picture);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;
  const material = new THREE.MeshLambertMaterial();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.skins = { value: skins() };
    shader.uniforms.grain = { value: grain() };
    shader.uniforms.picture = { value: map };
    shader.uniforms.bush = { value: new THREE.Color(look?.edge ?? "#45b04c") };
    shader.vertexShader = `attribute float open;\nvarying float vOpen;\nvarying vec2 vGround;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvGround = position.xz;\nvOpen = open;",
    );
    const layer = (skin: Skin, metres = skinMetres(skin)) =>
      `texture(skins, vec3(vGround / ${metres.toFixed(1)}, ${skinLayer(skin)}.0)).rgb`;
    // A town says which of its paints are grass and which are sand. A photo has to be guessed at.
    const any = (paints: Look["grassy"]) => paints.map((p) => `like(paint, ${vec3(look!.paints[p])})`).reduce((a, b) => `max(${a}, ${b})`, "0.0");
    const [turf, beach] = look
      ? [any(look.grassy), any(look.gritty)]
      : ["smoothstep(0.06, 0.2, paint.g - max(paint.r, paint.b))", "smoothstep(0.12, 0.26, paint.r - paint.b) * (1.0 - turf) * smoothstep(0.6, 0.75, paint.g)"];
    // Only lawns get mown, not the scrub.
    const [cut, poured, tarred] = look
      ? [any(["lawn", "park", "pitch"]), any(["slab", "path"]), any(["lot", "street"])]
      : [`smoothstep(0.2, 0.1, distance(paint, ${vec3("#5dc743")}))`, "smoothstep(0.22, 0.12, distance(paint, vec3(paint.g))) * smoothstep(0.55, 0.64, paint.g)", "smoothstep(0.02, 0.08, paint.b - paint.r) * smoothstep(0.62, 0.5, paint.g)"];
    const damp = look ? any(["water", "pool"]) : "0.0";
    shader.fragmentShader =
      `float like(vec3 a, vec3 b) { return 1.0 - smoothstep(0.02, 0.07, distance(a, b)); }\nuniform sampler2DArray skins;\nuniform sampler2D picture, grain;\nuniform vec3 bush;\nvarying float vOpen;\nvarying vec2 vGround;\n${shader.fragmentShader}`.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
         vec2 spot = vec2(vGround.x - ${west.toFixed(1)}, -vGround.y - ${south.toFixed(1)}) / vec2(${(east - west).toFixed(1)}, ${(north - south).toFixed(1)});
         ${holes ? "if (texture2D(picture, spot).a < 0.5) discard;" : ""}
         // Wobble the edges a little, so lawns end in a hand-drawn line and not in pixels.
         spot += (${layer("cloud", 9)}.rg - 0.5) * 0.0012;
         vec3 paint = texture2D(picture, spot).rgb;
         float turf = ${turf};
         float beach = ${beach};
         // Long and short, sun-bleached and green, with the odd bare patch.
         float patchy = ${layer("cloud", 31)}.g + ${layer("cloud", 7.3)}.r * 0.6 - 0.8;
         float bare = smoothstep(0.08, 0.2, patchy) * ${(mown * 0.5).toFixed(2)};
         vec3 lawn = ${layer("grass")} * mix(vec3(0.74, 0.86, 0.8), vec3(1.22, 1.12, 0.92), smoothstep(-0.28, 0.24, patchy));
         float cut = ${cut}, poured = ${poured}, tarred = ${tarred};
         pond = ${damp};
         float rim = distance(texture2D(picture, spot, 3.0).rgb, paint); // how unlike the paint around it
         vec4 bits = texture2D(grain, vGround / 2.3), lumps = texture2D(grain, vGround / 19.0), broad = texture2D(grain, vGround / 143.0);
         // Up and down with the mower, on the lawns somebody has got round to.
         float row = dot(vGround, vec2(0.94, 0.34)) * 1.8;
         float stripe = sin(row) / (0.35 + abs(sin(row))) * clamp(1.6 - fwidth(row) * 0.8, 0.0, 1.0);
         lawn *= 1.0 + stripe * 0.36 * cut * ${Math.min(1, mown * 1.5).toFixed(2)} * mix(0.7, 1.0, smoothstep(0.4, 0.55, broad.b)) * (1.0 - bare);
         lawn *= (1.0 + (bits.b - 0.5) * 0.34 + (bits.g - 0.5) * 0.3) * mix(vec3(0.86, 0.95, 1.0), vec3(1.14, 1.05, 0.9), smoothstep(0.25, 0.75, lumps.b * 0.5 + broad.a * 0.5));
         paint = mix(paint, vec3(0.78, 0.6, 0.3), bare * turf);
         paint *= mix(vec3(1.0), lawn, turf) * mix(vec3(1.0), ${layer("sand")}, beach);
         // Concrete: fine grain, a gap every three metres, and grubby along the gaps and round the outside.
         vec2 gap = abs(fract(vGround / 3.0 - 0.5) - 0.5) * 3.0;
         float joint = min(gap.x, gap.y), fine = 0.03 + fwidth(vGround.x) + fwidth(vGround.y);
         float slab = 1.0 - 0.4 * (1.0 - smoothstep(0.02, 0.02 + fine, joint)) * min(1.0, 0.06 / fine) - 0.13 * (1.0 - smoothstep(0.0, 0.5, joint)) * min(1.0, 0.5 / fine);
         slab *= 1.0 - 0.3 * smoothstep(0.04, 0.4, rim);
         slab *= 1.0 + (bits.g - 0.5) * 0.3 + (bits.r - 0.5) * 0.14 + (lumps.b - 0.5) * 0.22;
         paint *= mix(1.0, slab, poured) * mix(1.0, 1.0 + (bits.r - 0.5) * 0.55 + (lumps.b - 0.5) * 0.34, tarred);
         // Ponds and creeks are paler round the edge, where you can see the bottom.
         paint = mix(paint, mix(paint, vec3(0.62, 0.8, 0.62), 0.55), pond * smoothstep(0.02, 0.3, rim));
         vec2 edge = min(spot, 1.0 - spot);
         diffuseColor.rgb = mix(bush * ${layer(look?.wilds ?? "meadow")}, paint, smoothstep(0.0, 0.004, min(edge.x, edge.y)));
         // Gullies are dark and a bit blue, ridges are pale.
         diffuseColor.rgb *= vec3(vOpen, vOpen, mix(vOpen, 1.0, 0.25));`,
      ).replace(
        "#include <opaque_fragment>",
        `if (pond > 0.01) {
           vec2 ripple = texture2D(grain, vGround / 6.1 + now * vec2(0.021, 0.013)).ba + texture2D(grain, vGround / 3.7 - now * vec2(0.017, 0.026)).ab - 1.0;
           vec3 from = normalize(cameraPosition - vSpot);
           vec3 top = normalize(vec3(ripple.x * 0.3, 1.0, ripple.y * 0.3));
           float skim = pow(1.0 - max(dot(from, top), 0.0), 3.0);
           outgoingLight = mix(outgoingLight, mix(far, outgoingLight + vec3(0.1), 0.35), pond * (0.08 + 0.62 * skim));
           outgoingLight *= 1.0 + pond * (ripple.x + ripple.y) * 0.3;
         }
         #include <opaque_fragment>`,
      ).replace("void main() {", "float pond = 0.0;\nvoid main() {");
  };
  return outdoors(material, 0.25);
}

/** A colour the way a shader writes it. */
function vec3(paint: string): string {
  const { r, g, b } = new THREE.Color(paint);
  return `vec3(${[r, g, b].map((v) => v.toFixed(4)).join(", ")})`;
}
