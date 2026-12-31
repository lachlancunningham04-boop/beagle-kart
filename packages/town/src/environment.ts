// What sort of place a town is, from its weather, its height and whether it has a sea. That
// decides what grows there, what the houses are made of and, in the game, all the colours.

import { GRID, RUNS, type Climate } from "./climate";
import type { Environment, Facts, Winter } from "./types";

let grid = "";

/** The weather at a place, to the nearest half degree. */
export function climate(lat: number, lon: number): Climate {
  grid ||= RUNS.replace(/([a-z])(\d+)/g, (_, letter: string, count: string) => letter.repeat(Number(count)));
  const row = Math.round((lat - GRID.south) / GRID.up);
  const column = Math.round((lon - GRID.west) / GRID.across) % GRID.wide;
  return (grid[row * GRID.wide + column] as Climate | undefined) ?? (lat > 0 ? "s" : "c"); // off the end is the ice
}

// Half a degree is too wide to notice one mountain, so a town's own height has a say. In metres.
const SNOWLINE = 1300; // where the country round about is cool already
const PEAKS = 2000; // and where it isn't
const HIGHLANDS = 1500; // too high for jungle

export function environmentOf({ where: [lat, lon], height }: Pick<Facts, "where" | "height">, sea: boolean): Environment {
  const australia = lat > -45 && lat < -10 && lon > 112 && lon < 154;
  const weather = climate(lat, lon);
  const high = height(0, 0);
  const north = Math.abs(lat); // or as far south
  if (weather === "s") return "snow";
  if (weather === "d") return australia ? "outback" : "desert";
  if ((north > 30 && high > SNOWLINE && (weather === "c" || weather === "n")) || (north > 36 && high > PEAKS)) return "snow";
  if (weather === "t") return high > HIGHLANDS ? "green" : "tropics";
  if (weather === "c" || weather === "n") return "green";
  if (australia) return sea ? "coast" : "bush";
  if (weather === "m") return "sunny";
  return sea && north < 31 ? "coast" : "green";
}

/** How cold it gets, which decides whether it can ever snow there. */
export function winterOf({ where: [lat, lon] }: Pick<Facts, "where">): Winter {
  const weather = climate(lat, lon);
  if (weather === "k" || weather === "n" || weather === "s") return "snowy";
  return weather === "c" && Math.abs(lat) > 30 ? "cool" : "mild";
}

export interface Growing {
  wild: string[]; // the commonest most often
  street: string[];
  beach: string[];
  thick: number; // how much of the open ground has a tree on it, out of 1
  low: string[]; // beside the road, in turn
  blooms: number; // flowers, out of 1
  forest: string[]; // the big ones, where there's a wood
  under: string[]; // what grows between them
  scrub: string[]; // where the map says shrubs, and on ground nobody looks after
  plain: string[]; // the grass out there
  crop: string; // what the farms grow
}

export const GROWS: Record<Environment, Growing> = {
  coast: { wild: ["gum", "gum2", "gum", "gum2", "fig"], street: ["gum2", "fig", "bottlebrush", "jacaranda", "banksia"], beach: ["palm", "pine"], thick: 1, low: ["tuft", "bush", "bush"], blooms: 1, forest: ["tallgum", "gum", "gum2", "banksia", "tallgum"], under: ["thicket", "bracken", "thicket", "grasstree", "bracken", "wattle"], scrub: ["banksia", "thicket", "wattle", "thicket", "bottlebrush"], plain: ["longgrass"], crop: "wheat" },
  bush: { wild: ["gum", "gum2", "gum", "gum2", "mulga"], street: ["gum2", "fig", "jacaranda", "gum", "bottlebrush", "wattle"], beach: ["pine"], thick: 0.8, low: ["tuft", "bush", "tuft", "stone"], blooms: 0.5, forest: ["tallgum", "gum", "tallgum", "gum2", "wattle"], under: ["bracken", "thicket", "bracken", "longgrass", "treefern", "thicket", "grasstree"], scrub: ["wattle", "thicket", "bottlebrush", "thicket", "banksia"], plain: ["longgrass"], crop: "wheat" },
  outback: { wild: ["mulga", "ghostgum", "mulga", "mulga"], street: ["ghostgum", "mulga", "ghostgum", "bottlebrush"], beach: ["palm"], thick: 0.45, low: ["tuft", "tuft", "stone", "tuft", "bush"], blooms: 0.25, forest: ["ghostgum", "mulga", "ghostgum"], under: ["saltbush", "spinifex", "saltbush"], scrub: ["saltbush", "saltbush", "spinifex", "mulga", "saltbush"], plain: ["spinifex", "longgrass", "spinifex"], crop: "wheat" },
  desert: { wild: ["cactus", "cactus", "mulga"], street: ["palm", "cactus", "olive"], beach: ["palm"], thick: 0.4, low: ["stone", "tuft", "stone", "bush"], blooms: 0.25, forest: ["mulga", "cactus"], under: ["saltbush", "spinifex"], scrub: ["saltbush", "agave", "cactus", "saltbush"], plain: ["spinifex"], crop: "wheat" },
  tropics: { wild: ["fig", "palm", "coco", "fig", "banana"], street: ["coco", "fig", "palm", "fig"], beach: ["coco"], thick: 1, low: ["bush", "fern", "fern"], blooms: 1, forest: ["rainforest", "palm", "rainforest", "fig", "treefern"], under: ["treefern", "bracken", "banana", "thicket", "bracken"], scrub: ["thicket", "banana", "thicket", "bracken"], plain: ["longgrass"], crop: "cane" },
  sunny: { wild: ["olive", "olive", "cypress", "olive"], street: ["cypress", "olive", "palm"], beach: ["palm"], thick: 0.7, low: ["tuft", "bush", "stone", "tuft"], blooms: 0.7, forest: ["olive", "cypress", "pine"], under: ["thicket", "agave", "thicket"], scrub: ["thicket", "agave", "thicket", "olive"], plain: ["longgrass"], crop: "vines" },
  green: { wild: ["oak", "oak", "birch", "oak", "fir"], street: ["oak", "birch"], beach: ["fir"], thick: 0.9, low: ["bush", "bush", "tuft"], blooms: 1, forest: ["oak", "birch", "fir", "oak"], under: ["bracken", "thicket", "bracken"], scrub: ["thicket", "thicket", "birch"], plain: ["longgrass"], crop: "wheat" },
  snow: { wild: ["snowfir", "snowfir", "bare", "snowfir"], street: ["snowfir", "bare"], beach: ["snowfir"], thick: 0.9, low: ["drift", "drift", "bush", "drift"], blooms: 0, forest: ["snowfir", "snowfir", "bare"], under: ["drift"], scrub: ["drift", "bare"], plain: ["drift"], crop: "" },
};

/** What the houses are finished in. Shops stay bright everywhere. */
export interface Finish {
  tiles: string[];
  tin: string[];
  homes: string[];
  bricks: string[];
}

const COAST: Finish = {
  tiles: ["#ff8f63", "#e5705a", "#ffdcae", "#8097c4", "#64779f"],
  tin: ["#f4f8ff", "#cfdcf0", "#a9bbdb", "#ff8f63", "#8fc7b5"],
  homes: ["#fff6e2", "#ffffff", "#ffe9b8", "#d3eaff", "#ffdccf", "#d9f5e6", "#f6e3cc"],
  bricks: ["#ffc9a4", "#f7b294", "#ffe0bd"],
};
const SNOWY = ["#fbfdff", "#f1f7ff", "#ffffff"];

export const FINISH: Record<Environment, Finish> = {
  coast: COAST,
  bush: { ...COAST, tin: ["#eef1f2", "#d5dbdc", "#b4bec4", "#c9563f", "#7fae93"], tiles: ["#d96a4a", "#c9563f", "#e8a878", "#8a8f9e"] },
  outback: { tiles: ["#d9704a", "#efe6da", "#c9563f"], tin: ["#f7f3ec", "#e6ddd2", "#d2c4b8", "#c9563f", "#a8b8a4"], homes: ["#fff3df", "#ffe2b8", "#ffd0a0", "#f3e4d2", "#d8ead8"], bricks: ["#e89a72", "#d98360", "#f2bd94"] },
  desert: { tiles: ["#e88a5a", "#f0c795", "#d9764f"], tin: ["#fff4e0", "#f5dfc0", "#e9c9a2", "#e88a5a", "#7cc0b2"], homes: ["#f3c79a", "#ffe0b5", "#eab183", "#fff0d8", "#f7cfae"], bricks: ["#e2a071", "#edb488", "#f6cba2"] },
  tropics: { tiles: ["#f4f8ff", "#4fb39a", "#ff8f63", "#6fa8d8"], tin: ["#f4f8ff", "#dcebe8", "#a8d3cb", "#4fb39a", "#ff8f63"], homes: ["#fff6e2", "#ffffff", "#bff0de", "#ffe58f", "#ffc2cb", "#b8e4ff"], bricks: ["#ffd9b0", "#fff0d0", "#f7c79c"] },
  sunny: { tiles: ["#f08a5a", "#e2744a", "#f5a878"], tin: ["#fff8ec", "#f8e6cc", "#f0d2ac", "#f08a5a", "#e2744a"], homes: ["#ffffff", "#fff8ea", "#ffe3a8", "#ffd0a8", "#fff0c8"], bricks: ["#ffe0b0", "#f7cd98", "#fff0d4"] },
  green: { tiles: ["#d9634a", "#7b87a3", "#66728f", "#b8584a"], tin: ["#e3e7ef", "#c3cad8", "#9aa5bd", "#7b87a3", "#d9634a"], homes: ["#fff8ea", "#ffffff", "#e8dccb", "#e59a78", "#f3e3c6"], bricks: ["#e08a68", "#d87a5c", "#e8d3b0", "#c9bfae"] },
  snow: { tiles: SNOWY, tin: SNOWY, homes: ["#e0a878", "#c98a5e", "#fff0dc", "#d9684f", "#8fb4d8"], bricks: ["#d99468", "#c9805a", "#c8c2c4"] },
};
