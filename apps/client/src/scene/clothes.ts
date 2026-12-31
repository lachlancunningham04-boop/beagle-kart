// What's in the dress-up box. All of it goes on both dogs.

import { CANVAS, type Getup } from "@beagle/protocol";
import type { Coat } from "./coat";
import { BUILD, LEG } from "./dogs";
import { inkAt } from "./paintjob";
import { type Paint, PixelModel, type Point, ball, hoop, hoopFlat } from "./pixels";

const [GOLD, BLACK, PALE, SILVER] = ["#ffc83a", "#26242c", "#fff8ec", "#d5d9de"];
const LENS = "#2b2f45";
const FLARE = "#8fa3d6"; // the light across it

/** Nothing here is as shiny as a car, but some of it tries. */
export const shine = (colour: string): number | undefined => ({ [GOLD]: 0.8, [LENS]: 0.95, [FLARE]: 0.95, [SILVER]: 0.85 })[colour];

const darker = (paint: string, k = 0.78) => `#${[1, 3, 5].map((i) => Math.round(parseInt(paint.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("")}`;
/** `round` is 0 up the middle of its back and 1 (or -1) down its chest. `up` is 0 at the hem and 1 at the neck. */
type Cloth = (round: number, up: number, side: number) => string;

const [HEM, NECK] = [0.1, 0.8];

function cloth({ top, ownTop }: Getup, dye: string): { body: Cloth; sleeve: ((along: number, round: number) => string) | null } {
  const [low, pale] = [darker(dye), dye === "#fffaea" ? "#d94b3f" : PALE];
  switch (top) {
    case "footy": {
      // A number on its back, one in block letters: 5 by 7.
      const seven = ["11111", "00001", "00010", "00100", "00100", "01000", "01000"];
      return {
        body: (round, up) => {
          const [i, j] = [Math.floor(round / 0.052 + 2.5), Math.floor((0.8 - up) / 0.075)];
          if (seven[j]?.[i] === "1") return pale;
          if (Math.abs(round) < 0.2) return dye;
          return Math.floor(Math.abs(round) / 0.13) % 2 ? pale : dye;
        },
        sleeve: (along) => (along > 0.8 ? pale : dye),
      };
    }
    case "hivis": {
      const loud = dye === "#ffd23c" || dye === "#62cf45" ? "#d8f03c" : "#ff7a1c";
      return {
        body: (round, up) => {
          if (up > 0.7) return "#23315e";
          if (Math.abs(up - 0.28) < 0.075 || (Math.abs(Math.abs(round) - 0.27) < 0.045 && up > 0.28)) return SILVER;
          return Math.abs(round) > 0.985 ? BLACK : loud;
        },
        sleeve: (along) => (along > 0.55 && along < 0.75 ? SILVER : loud),
      };
    }
    case "hawaiian": {
      const flower: Cloth = (round, up) => {
        const [a, b] = [round / 0.24, up / 0.34];
        const row = Math.floor(b);
        const [p, q] = [((((a + (row % 2) * 0.5) % 1) + 1) % 1) - 0.5, b - row - 0.5];
        const far = Math.hypot(p, q);
        if (far < 0.12) return "#ffd23c";
        if (far < 0.27 + Math.cos(Math.atan2(q, p) * 5) * 0.12) return pale;
        return Math.hypot(p - 0.42, q + 0.32) < 0.14 ? "#2f9e4f" : dye;
      };
      return { body: (round, up, side) => (Math.abs(round) > 0.94 ? low : flower(round, up, side)), sleeve: (along, round) => flower(round, along * 0.6, 0) };
    }
    case "singlet":
      return { body: (round, up) => (up < 0.06 || up > 0.93 ? low : Math.abs(round) < 0.05 ? low : dye), sleeve: null };
    case "raincoat":
      return { body: (round, up) => (up < 0.07 ? low : Math.abs(round) > 0.93 ? (Math.abs(((up * 4) % 1) - 0.5) < 0.14 ? BLACK : low) : dye), sleeve: (along) => (along > 0.86 ? low : dye) };
    case "flanno": {
      const check = (a: number, b: number) => {
        const [p, q] = [((a % 1) + 1) % 1 < 0.45, ((b % 1) + 1) % 1 < 0.45];
        return p && q ? BLACK : p || q ? darker(dye, 0.55) : dye;
      };
      return { body: (round, up) => (Math.abs(round) > 0.97 ? PALE : check(round / 0.15, up / 0.24)), sleeve: (along, round) => check(round / 0.4, along / 0.4) };
    }
    case "suit":
      return {
        body: (round, up) => {
          const front = 1 - Math.abs(round);
          if (front < 0.03 && up > 0.3) return dye; // the tie
          if (front < (up - 0.25) * 0.24) return "#ffffff";
          if (front < (up - 0.25) * 0.24 + 0.05 && up > 0.3) return "#4a4757";
          return Math.abs(round) < 0.012 && up < 0.35 ? "#17151b" : "#2b2935";
        },
        sleeve: (along) => (along > 0.88 ? "#ffffff" : "#2b2935"),
      };
    case "own":
      return {
        // The picture goes across its back, and again on its chest.
        body: (round, up) => {
          const u = Math.abs(round) < 0.5 ? round + 0.5 : (round > 0 ? round - 0.5 : round + 1.5);
          return inkAt(ownTop, CANVAS.top, u, up) ?? dye;
        },
        sleeve: () => dye,
      };
    default:
      return { body: () => dye, sleeve: null };
  }
}

export function top(m: PixelModel, getup: Getup, { breed }: Coat, dye: string): void {
  if (getup.top === "none") return;
  const { body, sleeve } = cloth(getup, dye);
  const rings = BUILD[breed].body;
  const loose = getup.top === "raincoat" ? 1.13 : 1.07;
  const at = (y: number): Point[] => {
    const i = Math.max(1, rings.findIndex(([high]) => high >= y));
    const [a, b] = [rings[i - 1]!, rings[i]!];
    const t = (y - a[0]) / (b[0] - a[0]);
    const [x, long, wide] = [1, 2, 3].map((k) => a[k]! + (b[k]! - a[k]!) * t) as [number, number, number];
    return hoopFlat(y, x, 0, long * loose + 0.01, wide * loose + 0.01, 12);
  };
  m.loft([HEM, 0.28, 0.46, 0.62, NECK].map(at), ({ x, y, z }) => body(Math.atan2(z, -(x - 0.03)) / Math.PI, (y - HEM) / (NECK - HEM), z));
  if (sleeve) {
    for (const z of [-LEG.apart[breed], LEG.apart[breed]]) {
      const [from, to] = [0.06, 0.44];
      const cuff = ([x, y, r]: readonly [number, number, number]): Point[] => hoop(x, y, r * 1.14, r * 1.14, 8).map(([a, b, c]) => [a, b, c + z]);
      m.loft([cuff([from, 0.6, 0.165]), cuff([0.26, 0.53, 0.15]), cuff([to, 0.48, 0.135])], (p) => sleeve((p.x - from) / (to - from), Math.atan2(p.z - z, p.y - 0.53) / Math.PI));
    }
  }
  if (getup.top === "raincoat") m.loft(ball([-0.34, 0.82, 0], [0.14, 0.15, 0.27], 8, 5), ({ y }) => (y > 0.93 ? darker(dye) : dye)); // the hood, down
  if (getup.top === "flanno" || getup.top === "hawaiian") m.loft([hoopFlat(0.76, 0.03, 0, 0.35, 0.36, 10), hoopFlat(0.85, 0.02, 0, 0.32, 0.33, 10)], darker(dye));
}

/** Whatever's round its neck. The scarf's loose end is in scarf.ts. */
export function neck(m: PixelModel, { neck: what }: Getup, coat: Coat, dye: string): void {
  const skin = coat.breed === "beagle" ? coat.white : coat.dark;
  const inside = ({ x, z }: { x: number; z: number }) => Math.hypot(x - 0.03, z) < 0.275; // the bit of dog in the middle
  const band = (y: number, r: number) => hoopFlat(y, 0.03, 0, r, r * 1.04, 10);
  const collar = (paint: Paint) => m.loft([band(0.8, 0.31), band(0.84, 0.33), band(0.89, 0.31)], paint);
  if (what === "scarf") {
    m.loft([band(0.72, 0.35), band(0.82, 0.42), band(0.93, 0.35)], dye);
    m.box([-0.38, 0.85, 0.12], [0.14, 0.16, 0.18], dye, 0.8);
  } else if (what === "bandana") {
    m.loft([band(0.76, 0.35), band(0.84, 0.39), band(0.92, 0.34)], dye);
    // The big triangle hangs down its back, where everybody's looking.
    const spot: Paint = ({ y, z }) => (Math.hypot((((z / 0.11) % 1) + 1) % 1 - 0.5, (((y / 0.11) % 1) + 1) % 1 - 0.5) < 0.2 ? PALE : dye);
    const [a, b, tip, tipB]: Point[] = [[-0.33, 0.86, -0.3], [-0.33, 0.86, 0.3], [-0.54, 0.42, 0.02], [-0.54, 0.42, -0.02]];
    m.side([tipB!, tip!, b!, a!], [0, 0.6, 0], spot);
    m.side([a!, b!, tip!, tipB!], [-1.5, 0.2, 0], darker(dye));
  } else if (what === "bowtie") {
    collar((at) => (inside(at) ? skin : PALE));
    for (const side of [-1, 1]) m.loft([hoop(0, 0, 0, 0, 4), hoop(0, 0, 0, 0, 4)].map((_, i) => [[0.34, 0.84 - 0.03 - i * 0.07, side * (0.02 + i * 0.17)], [0.42, 0.84 - 0.03 - i * 0.07, side * (0.02 + i * 0.17)], [0.42, 0.84 + 0.03 + i * 0.07, side * (0.02 + i * 0.17)], [0.34, 0.84 + 0.03 + i * 0.07, side * (0.02 + i * 0.17)]] as Point[]), dye);
    m.box([0.39, 0.84, 0], [0.09, 0.09, 0.08], darker(dye));
  } else if (what === "lei") {
    const paints = [dye, PALE, "#ffd23c", "#ff7fa8"];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      m.loft(ball([0.03 + Math.cos(a) * 0.36, 0.83 - Math.cos(a) * 0.05, Math.sin(a) * 0.37], [0.1, 0.09, 0.1], 5, 4), paints[i % 4]!);
    }
  } else if (what === "medal") {
    m.loft([band(0.78, 0.33), band(0.88, 0.32)], ({ x, z }) => (inside({ x, z }) ? skin : Math.sin(Math.atan2(z, x) * 14) > 0 ? dye : PALE));
    const disc = (x: number, r: number) => hoop(x, 0.6, r, r, 10);
    m.box([0.405, 0.74, 0], [0.03, 0.14, 0.1], dye);
    m.loft([disc(0.39, 0.12), disc(0.44, 0.12), disc(0.45, 0.09)], GOLD);
  } else {
    collar(({ x, z }) => (inside({ x, z }) ? skin : Math.abs(Math.sin(Math.atan2(z, x) * 7)) > 0.92 ? SILVER : BLACK));
    m.loft(ball([0.37, 0.77, 0], [0.025, 0.055, 0.055], 6, 4), GOLD);
  }
}

/** On its head, and moving with it. */
export function hat(m: PixelModel, { hat: what }: Getup, { breed }: Coat, dye: string): void {
  const beagle = breed === "beagle";
  const [wide, up] = beagle ? [1, 0] : [0.89, -0.005];
  const flat = (y: number, r: number, x = -0.05, k = 1) => hoopFlat(y + up, x, 0, r * wide * k, r * wide, 12);
  const { at: [ex, ey, ez], big } = BUILD[breed].eye;
  const low = darker(dye);
  switch (what) {
    case "cap":
      m.loft([flat(0.66, 0.42), flat(0.76, 0.405), flat(0.87, 0.31), flat(0.945, 0.14)], ({ x, y, z }) => (y > 0.925 ? low : x > 0.12 && Math.hypot(y - 0.79, z) < 0.1 ? PALE : Math.abs(Math.sin(Math.atan2(z, x + 0.05) * 3)) < 0.05 ? low : dye));
      m.loft([0, 1].map((i): Point[] => [[0.2, 0.7 + i * 0.03, 0.31], [0.52, 0.665 + i * 0.03, 0.24], [0.64, 0.65 + i * 0.03, 0.08], [0.64, 0.65 + i * 0.03, -0.08], [0.52, 0.665 + i * 0.03, -0.24], [0.2, 0.7 + i * 0.03, -0.31]]), low);
      break;
    case "bucket":
      m.loft([flat(0.6, 0.6), flat(0.7, 0.44), flat(0.74, 0.42), flat(0.97, 0.34)], ({ y }) => (y < 0.71 && Math.abs((y * 25) % 1) < 0.3 ? low : y > 0.72 && y < 0.77 ? low : dye));
      break;
    case "bushie": {
      const felt = "#9b6b3f";
      m.loft([flat(0.7, 0.7, -0.03, 1.02), flat(0.735, 0.71, -0.03, 1.02), flat(0.74, 0.43)], ({ y }) => (y < 0.715 ? darker(felt) : felt), null);
      m.loft([flat(0.735, 0.43), flat(0.9, 0.38), flat(1.02, 0.3), flat(1.0, 0.16)], ({ y }) => (y < 0.81 ? dye : y > 0.985 ? darker(felt) : felt), darker(felt));
      break;
    }
    case "beanie": {
      const knit: Paint = ({ x, y, z }) => (Math.floor((y - 0.6) / 0.075) % 3 === 0 ? PALE : Math.sin(Math.atan2(z, x + 0.05) * 22) > 0.5 ? low : dye);
      m.loft([flat(0.72, 0.41), flat(0.86, 0.36), flat(0.97, 0.22), flat(1.01, 0.08)], knit);
      m.loft([flat(0.62, 0.435), flat(0.68, 0.455), flat(0.75, 0.435)], ({ x, z }) => (Math.sin(Math.atan2(z, x + 0.05) * 22) > 0 ? low : dye));
      m.loft(ball([-0.05, 1.07 + up, 0], [0.11, 0.105, 0.11], 7, 5), PALE);
      break;
    }
    case "goggles": {
      m.loft([flat(0.62, 0.43), flat(0.7, 0.42)], BLACK);
      for (const side of [-1, 1]) {
        const lens = (x: number, r: number) => hoop(x, 0.7 + up, r, r * 1.15, 8, -0.45).map(([a, b, c]): Point => [a, b, c + side * 0.155 * wide]);
        m.loft([lens(0.26, 0.13), lens(0.38, 0.125), lens(0.39, 0.095)], ({ x, y, z }) => (Math.hypot(y - 0.7 - up, (z - side * 0.155 * wide) * 0.87) < 0.097 && x > 0.3 ? (y - (z - side * 0.15) * 0.6 > 0.735 ? FLARE : LENS) : dye));
      }
      break;
    }
    case "sunnies": {
      const x = ex + big * 0.72;
      for (const side of [-1, 1]) {
        const lens = (at: number, k: number): Point[] => ([[1, -0.6], [1, 0.75], [0.55, 1], [-0.85, 1], [-1, 0.3], [-0.6, -1], [0.55, -1]] as const).map(([a, b]) => [at - Math.max(0, a) * 0.09, ey + b * 0.115 * k, side * (ez + 0.012 + a * 0.155 * k)]);
        m.loft([lens(x, 1), lens(x + 0.05, 1), lens(x + 0.055, 0.8)], ({ x: px, y, z }) => (px > x + 0.03 - Math.max(0, Math.abs(z) - ez) * 0.6 && Math.abs(y - ey) < 0.088 ? (y + (z - side * ez) * 0.5 > ey + 0.03 && y + (z - side * ez) * 0.5 < ey + 0.075 ? FLARE : LENS) : dye));
        m.box([x - 0.2, ey + 0.05, side * (ez + 0.2)], [0.4, 0.045, 0.03], dye);
      }
      m.box([x + 0.03, ey + 0.05, 0], [0.05, 0.05, 0.12], dye);
      break;
    }
    case "snorkel": {
      const x = ex + big * 0.6;
      const pane = (at: number, k: number): Point[] => ([[1, -0.5], [1, 0.6], [0.8, 1], [-0.8, 1], [-1, 0.6], [-1, -0.5], [-0.6, -1], [0.6, -1]] as const).map(([a, b]) => [at - Math.abs(a) * 0.09, ey + 0.02 + b * 0.16 * k, a * 0.36 * k * wide]);
      m.loft([pane(x - 0.04, 1), pane(x + 0.06, 1), pane(x + 0.065, 0.82)], ({ y, z }) => (Math.abs(y - ey - 0.02) < 0.128 && Math.abs(z) < 0.3 * wide ? (y + z * 0.6 > ey && y + z * 0.6 < ey + 0.07 ? "#d7f4ff" : "#7fd0ee") : dye));
      m.loft([flat(0.5, 0.435), flat(0.57, 0.435)], BLACK);
      const pipe = (y: number, px: number, z: number): Point[] => hoopFlat(y, px, z, 0.05, 0.05, 6);
      m.loft([pipe(0.2, 0.2, 0.36 * wide + 0.03), pipe(0.45, 0.06, 0.47 * wide), pipe(1.05, -0.06, 0.45 * wide), pipe(1.16, -0.12, 0.43 * wide)], ({ y }) => (y > 1.02 ? "#ff7a1c" : dye));
      break;
    }
    case "party":
      m.loft([flat(0.78, 0.25), flat(1.38, 0.02)], ({ x, y, z }) => (Math.floor((y * 1.6 + Math.atan2(z, x + 0.05) / Math.PI / 2) * 6) % 2 ? PALE : dye));
      m.loft(ball([-0.05, 1.38 + up, 0], [0.08, 0.08, 0.08], 6, 4), GOLD);
      break;
    case "crown": {
      const ring = (y: number, r: number, spike: number): Point[] => flat(y, r).map(([a, b, c], i) => [a, b + (i % 2 ? spike : 0), c]);
      m.loft([ring(0.74, 0.32, 0), ring(0.86, 0.335, 0), ring(0.92, 0.36, 0.13)], ({ x, y, z }) => (Math.abs(y - 0.81) < 0.035 && Math.abs(Math.sin(Math.atan2(z, x + 0.05) * 3)) < 0.22 ? dye : GOLD), null);
      m.loft([ring(0.91, 0.34, 0.12), ring(0.84, 0.3, 0)], darker(GOLD, 0.8));
      break;
    }
    case "snag": {
      // Off the barbecue: one slice of bread, folded round a snag, with sauce.
      const crust: Paint = ({ x, y }) => (Math.abs(x + 0.03) > 0.26 || y > 1.06 ? "#b9783c" : "#fdf0d2");
      for (const side of [-1, 1]) m.loft([0, 1].map((i): Point[] => ([[-0.3, 0], [0.24, 0], [0.24, 1], [-0.3, 1]] as const).map(([x, t]) => [x, 0.82 + up + t * 0.27, side * (0.03 + t * 0.17 + i * 0.045)])), crust, crust);
      m.loft([-0.4, -0.36, -0.2, 0.1, 0.3, 0.34].map((x, i) => hoop(x, 0.99 + up - Math.abs(x + 0.03) * 0.12, [0.03, 0.075, 0.088, 0.088, 0.075, 0.03][i]!, [0.03, 0.075, 0.088, 0.088, 0.075, 0.03][i]!, 7)), ({ y, x, z }) => (y > 1.02 + up && Math.abs(z - Math.sin(x * 26) * 0.035) < 0.026 ? "#d9281e" : "#8f4a28"));
      break;
    }
  }
}
