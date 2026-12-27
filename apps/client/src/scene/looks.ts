// The colours of each sort of place: its ground, roads, plants, hills and air. Everything the
// scenery paints that isn't a building or a dog comes from here.

import type { Environment, Paint, TownFile } from "@beagle/town";
import { PAINT } from "./kit";
import type { Weather } from "./weather";

export interface Look {
  paints: Record<Paint, string>;
  grassy: Paint[]; // the paints that get blades of grass in them
  gritty: Paint[]; // and the ones that get grains
  mown: number; // how much the lawns are worn through to the dirt
  edge: string; // past the end of the map
  wilds: "meadow" | "rock" | "plain"; // the skin on that, and on the hills
  hills: { foot: string; low: string; high: string };
  rock: string;
  leaves: string[]; // bushes, in turn
  blades: [light: string, dark: string]; // tufts of grass
  petals: string[];
  tar: { base: string; dabs: string[]; dust?: string }; // our own road, where it is asphalt, and what blows on to it
  verge: [joint: string, one: string, other: string]; // paving between the kerb and the fence
  kerb: string;
  sky: [top: string, high: string, middle: string, low: string];
  haze: string;
  bounce: string; // light coming back up off the ground
  cold: number; // 0 for honey-coloured afternoons, 1 for frost
  weather: Weather[]; // what it does here; put one in twice to get it twice as often
}

const COAST: Look = {
  paints: {
    lawn: "#62cf45", park: "#62cf45", dry: "#a5cf63", scrub: "#3f9f43", sand: "#ffe9b4", water: "#2fdcd6", pool: "#46c8ee", pitch: "#7fdc4f",
    slab: "#dcdee6", path: "#f1e4d6", kerb: "#e9ecf4", lot: "#a4aec4", street: "#929cb3", line: "#ffffff", brick: "#f2b7a2",
    concrete: "#cdd1da", setts: "#a9a3a8", dirt: "#e6c893", ballast: "#b9a99a", softfall: "#f08a5a",
  },
  grassy: ["lawn", "park", "dry", "scrub", "pitch"],
  gritty: ["sand", "dirt", "ballast"],
  mown: 1,
  edge: "#45b04c",
  wilds: "meadow",
  hills: { foot: "#f2cfa0", low: PAINT.grass, high: "#58c777" },
  rock: "#cbbfae",
  leaves: [PAINT.grassDark],
  blades: [PAINT.grass, PAINT.grassDark],
  petals: [PAINT.white, PAINT.pink, PAINT.white, PAINT.red, PAINT.lilac],
  tar: { base: PAINT.asphalt, dabs: ["#99a3b8", "#838da4", "#a3acc0", "#7f89a0"] },
  verge: ["#f7e6e4", "#ffb3b9", "#b9f0da"],
  kerb: "#eef1f8",
  sky: [PAINT.skyTop, "#1f66e4", PAINT.sky, "#8dd0ff"],
  haze: PAINT.haze,
  bounce: "#f2e4cf",
  cold: 0,
  weather: ["sunny", "sunny", "sunny", "cloudy", "rain", "storm", "fog"],
};

const LOOKS: Record<Environment, Look> = {
  coast: COAST,

  /** Gold paddocks, grey-green gums and a road gone pale in the sun. */
  bush: {
    ...COAST,
    paints: {
      ...COAST.paints,
      lawn: "#b4cc55", park: "#7cc94a", dry: "#ecd274", scrub: "#7da34a", sand: "#f3d9a0", pitch: "#8fd052", slab: "#e4ddd2", path: "#ecd3ac",
      kerb: "#efe9dd", lot: "#b5b0ac", street: "#a19fa6", brick: "#e89f7c", dirt: "#dfa56c",
    },
    mown: 0.35,
    edge: "#a9b84e",
    hills: { foot: "#d9a870", low: "#b9c25a", high: "#86ad62" },
    rock: "#cdb79c",
    leaves: ["#7fa04a", "#93ad58", "#6a9450"],
    blades: ["#f0d67a", "#cdb653"],
    petals: [PAINT.mustard, PAINT.white, PAINT.mustard, PAINT.lilac, PAINT.white],
    tar: { base: "#9d9ba3", dabs: ["#aba8ac", "#918f99", "#b5b0b0", "#8a8993"], dust: "#dfb27c" },
    verge: ["#f3e6d3", "#e9b48e", "#f2d8ae"],
    kerb: "#f1ece2",
    haze: "#dcefee",
    bounce: "#f6e2b4",
    weather: ["sunny", "sunny", "sunny", "cloudy", "rain", "storm", "fog", "dust storm"],
  },

  /** Red dirt over everything, the road included. */
  outback: {
    ...COAST,
    paints: {
      ...COAST.paints,
      lawn: "#ee8d5a", park: "#a6c455", dry: "#f2a46c", scrub: "#cf7748", sand: "#f6b57e", pitch: "#b5cc5c", slab: "#eec3a2", path: "#f5b98c",
      kerb: "#f3dccb", lot: "#c79c8a", street: "#ab9490", brick: "#d97a55", concrete: "#e2cfc2", setts: "#b99a90", dirt: "#e07f4c",
    },
    grassy: ["park", "pitch"],
    gritty: ["lawn", "dry", "scrub", "sand", "dirt", "ballast"],
    mown: 0,
    edge: "#e8854f",
    wilds: "rock",
    hills: { foot: "#d9653c", low: "#ee8450", high: "#e0683f" },
    rock: "#d86f45",
    leaves: ["#9aa860", "#b0b56a", "#86a066"],
    blades: ["#f3dd8e", "#d9c06a"],
    petals: [PAINT.red, PAINT.mustard, PAINT.white, PAINT.pink, PAINT.mustard],
    tar: { base: "#a8928f", dabs: ["#b89a90", "#9c8a8c", "#c4a08f", "#a08584"], dust: "#e5845a" },
    verge: ["#f6d8bf", "#ee9d72", "#f8c69a"],
    kerb: "#f7e6d8",
    sky: ["#1450cf", "#1a60df", "#3c8cf0", "#94cdfb"],
    haze: "#ffdcc0",
    bounce: "#ffc59a",
    weather: ["sunny", "sunny", "sunny", "cloudy", "storm", "dust storm", "dust storm"],
  },

  /** Pale sand, orange rock and concrete roads. */
  desert: {
    ...COAST,
    paints: {
      ...COAST.paints,
      lawn: "#f7bd78", park: "#a9d25c", dry: "#f2ac68", scrub: "#d99a5c", sand: "#ffd99a", pitch: "#b4d860", slab: "#f3d3b0", path: "#fbcb98",
      kerb: "#f7ead6", lot: "#cfae98", street: "#b9aaa4", brick: "#ee9c72", concrete: "#e6d9c9", setts: "#c9aa96", dirt: "#ecb878",
    },
    grassy: ["park", "pitch"],
    gritty: ["lawn", "dry", "scrub", "sand", "dirt", "ballast"],
    mown: 0,
    edge: "#f0b06c",
    wilds: "rock",
    hills: { foot: "#dd6f45", low: "#f0985c", high: "#e4764a" },
    rock: "#e58a58",
    leaves: ["#8fb46a", "#a9bf7c", "#7fae78"],
    blades: ["#f5e2a0", "#d8c27c"],
    petals: [PAINT.pink, PAINT.mustard, PAINT.orange, PAINT.pink, PAINT.white],
    tar: { base: "#bcada6", dabs: ["#c8b8ae", "#b0a19c", "#d0c0b2", "#aa9c98"], dust: "#f3d096" },
    verge: ["#fdeed8", "#f4bb8c", "#9fdccb"],
    kerb: "#fbf0e0",
    sky: ["#1c62d8", "#2a7ae8", "#58a8f6", "#aeddfb"],
    haze: "#ffe8c8",
    bounce: "#ffdcab",
    weather: ["sunny", "sunny", "sunny", "cloudy", "storm", "dust storm"],
  },

  /** Everything green and wet, the road nearly black. */
  tropics: {
    ...COAST,
    paints: {
      ...COAST.paints,
      lawn: "#3fcf52", park: "#46d84f", dry: "#7fd04e", scrub: "#1f9a4e", sand: "#fff1cf", water: "#2be3cf", pitch: "#62e055", slab: "#d8e2e2", path: "#f5dcc0",
      kerb: "#e6f0ee", lot: "#8f9fb4", street: "#76839f", brick: "#f59a86", dirt: "#c98a5c",
    },
    edge: "#22a552",
    hills: { foot: "#1f9f5c", low: "#35c25c", high: "#1fa865" },
    rock: "#a9aeb4",
    leaves: ["#1fa04c", "#38b84a", "#17905a"],
    blades: ["#5fdc55", "#22a84c"],
    petals: [PAINT.red, "#ff5fa8", PAINT.orange, PAINT.white, "#ff5fa8"],
    tar: { base: "#727f9b", dabs: ["#7f8ca6", "#667391", "#8794ac", "#606d8a"] },
    verge: ["#eaf6ee", "#ffa88f", "#7fe3cf"],
    sky: ["#0f55cf", "#1670e0", "#36a2f2", "#8fe0f7"],
    haze: "#c6f5ee",
    bounce: "#dcf0c0",
    weather: ["sunny", "sunny", "cloudy", "rain", "rain", "storm"],
  },

  /** Wet winters and gold summers: olive trees, terracotta and white walls. */
  sunny: {
    ...COAST,
    paints: {
      ...COAST.paints,
      lawn: "#cfcf66", park: "#8acb4e", dry: "#f0d684", scrub: "#97ad58", sand: "#ffe7b6", water: "#2cc9ea", slab: "#f4ead8", path: "#f8dfb8",
      kerb: "#f8f0e0", lot: "#c9bcae", street: "#aca4a4", brick: "#f0a07a", concrete: "#e6ddcf", setts: "#d3bfa6", dirt: "#eabf86",
    },
    mown: 0.2,
    edge: "#c2c062",
    hills: { foot: "#eec488", low: "#cfc968", high: "#a9b56a" },
    rock: "#ecd9bc",
    leaves: ["#8fae5e", "#6f9f58", "#a4ba72"],
    blades: ["#f3dc86", "#cdba5c"],
    petals: ["#ff5fa8", PAINT.lilac, PAINT.white, "#ff5fa8", PAINT.red],
    tar: { base: "#aaa2a4", dabs: ["#b6adab", "#9d9599", "#c0b6b0", "#979094"], dust: "#ead09c" },
    verge: ["#fdf2de", "#f5a981", "#fbdca6"],
    kerb: "#fbf5e8",
    sky: ["#1356d8", "#1c6fe8", "#42a0f7", "#9bdafc"],
    haze: "#e2f3fa",
    bounce: "#fbe6b8",
    weather: ["sunny", "sunny", "sunny", "sunny", "cloudy", "rain", "storm"],
  },

  /** Cool and damp: deep green, dark road, grey stone. */
  green: {
    ...COAST,
    paints: {
      ...COAST.paints,
      lawn: "#4dbb52", park: "#54c74f", dry: "#93c25c", scrub: "#2f8a4c", sand: "#f2deb0", water: "#4cc3dc", pitch: "#6bd058", slab: "#c9ccd2", path: "#dccdb8",
      kerb: "#d5d8de", lot: "#939bae", street: "#7e879d", brick: "#d9977f", setts: "#a19da4", dirt: "#c3a27a",
    },
    edge: "#3b9f4e",
    hills: { foot: "#5aa65a", low: "#58b85a", high: "#5fa877" },
    rock: "#aeb0b6",
    leaves: ["#2f9a4c", "#48aa48", "#27895a"],
    blades: ["#6ccb55", "#36984a"],
    petals: [PAINT.lilac, PAINT.mustard, PAINT.white, PAINT.pink, PAINT.mustard],
    tar: { base: "#79839b", dabs: ["#868fa6", "#6d778f", "#8f98ad", "#687289"] },
    verge: ["#e2e2e4", "#c5c8d2", "#d9cfc0"],
    kerb: "#e4e7ec",
    sky: ["#2c68d0", "#4486e0", "#6cabf0", "#b0dcfb"],
    haze: "#dcebf4",
    bounce: "#dfe6cc",
    cold: 0.55,
    weather: ["sunny", "sunny", "cloudy", "cloudy", "rain", "rain", "storm", "fog"],
  },

  /** Snow on the ground and the road swept clear of it. */
  snow: {
    ...COAST,
    paints: {
      ...COAST.paints,
      lawn: "#f2f8ff", park: "#f6fbff", dry: "#e6eff9", scrub: "#d3e4f2", sand: "#e8e6e2", water: "#9fdcf2", pitch: "#e4f3ff", slab: "#d5dbe8", path: "#cbbfb8",
      kerb: "#e4ebf6", lot: "#b3bfd4", street: "#8b96b0", brick: "#dca08c", concrete: "#c9d1de", setts: "#a5a6b4", dirt: "#c4ab98",
    },
    grassy: [],
    gritty: ["lawn", "park", "dry", "scrub", "pitch", "ballast"],
    mown: 0,
    edge: "#e9f2fc",
    wilds: "plain",
    hills: { foot: "#9fb4cf", low: "#e6f0fb", high: "#ffffff" },
    rock: "#a9b4c6",
    leaves: ["#e8f2fc", "#3f9468", "#f4f9ff"],
    blades: ["#dbe8f5", "#b7c9b4"],
    tar: { base: "#8791ab", dabs: ["#96a1ba", "#7a859f", "#a8b3c9", "#76809a"], dust: "#f6faff" },
    verge: ["#eef4fc", "#cddcf0", "#dfeafa"],
    kerb: "#f0f5fc",
    sky: ["#2a6ad6", "#4c92ea", "#86c0f6", "#c8e6fc"],
    haze: "#e6f2fc",
    bounce: "#dfeaff",
    cold: 1,
    weather: ["sunny", "snow", "snow", "snow", "snowstorm", "cloudy", "fog"],
  },
};

/** Towns from before there were environments all looked like the coast. */
export function lookOf({ environment = "coast", winter = "cool", region }: Pick<TownFile, "environment" | "winter" | "region">): Look {
  const plain = LOOKS[environment];
  const kerb = region?.kerb; // some places cut theirs from the local stone
  const look = kerb ? { ...plain, kerb, paints: { ...plain.paints, kerb } } : plain;
  if (environment !== "green") return look;
  // Green covers everywhere from Bogotá to Berlin.
  return { ...look, cold: winter === "mild" ? 0 : look.cold, weather: winter === "snowy" ? [...look.weather, "snow"] : look.weather };
}
export const coast = COAST;
