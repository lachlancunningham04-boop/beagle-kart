// Which part of the world a town is in, a layer at a time: continent, country, state, area,
// city. Each layer only says what is different there, and the smallest one has the last word.
// To add a place, add a layer under the one it sits in. Where the facts come from is in
// docs/regions.

import type { Growing } from "./environment";
import type { Build, Environment, Face, Fence, Region, Style } from "./types";

type Spot = [lon: number, lat: number];
type Mix = Array<[style: Style, often: number]>;

/** What a place builds. Anything left out comes from the layer above. */
/** The commonest most often. "open" is straight onto the lawn. */
export type Fronts = Array<[of: Fence | "open", often: number]>;

export interface Kit {
  houses: Mix; // an empty one means the plain house
  flats: Mix;
  towers: Mix; // flats too tall to walk up
  shops: Mix;
  churches: Mix;
  fronts: Fronts | null; // what goes along the front of a garden. null leaves these two to the environment
  back: Fence | null;
  gauge: number; // metres between the rails
  carriages: boolean; // whether people still go by train
  train: string; // the colour of it
  tram: string;
  cane: boolean; // sugar cane trains
  kerb: string | null; // null leaves it to the environment
  beach: string[]; // what is put along the sand
  spans: { rail: Build; road: Build; path: Build; deck: Build; portal: Face }; // the last two are for the lap: a bridge to go over, and a tunnel
  flags: string[];
  grows: Partial<Record<Environment, Partial<Growing>>>; // where the trees aren't what the climate would say
}

interface Layer {
  id: string;
  covers(lat: number, lon: number): boolean;
  kit: Partial<Kit>;
  within?: Layer[];
}

/** How far north a line on the map is at some longitude. */
const line = (...points: Spot[]) => (lon: number): number => {
  const next = points.findIndex(([x]) => x >= lon);
  if (next < 0) return points[points.length - 1]![1];
  if (!next) return points[0]![1];
  const [[ax, ay], [bx, by]] = [points[next - 1]!, points[next]!];
  return ay + ((by - ay) * (lon - ax)) / (bx - ax);
};

/** Within so many kilometres of somewhere. */
const round = (lat: number, lon: number, km: number) => (y: number, x: number) =>
  Math.hypot(y - lat, (x - lon) * Math.cos((lat * Math.PI) / 180)) * 111 < km;

// Good to a few kilometres, with the towns that face each other over a border on their own sides.
const TWEED = line([141, -29], [149, -29], [150.3, -28.56], [151.17, -28.9], [151.95, -28.925], [152.3, -28.4], [152.5, -28.33], [153.55, -28.172]);
const MURRAY = line(
  [141, -34.02], [142.16, -34.17], [142.77, -34.57], [143.55, -35.33], [144.75, -36.12], [145.65, -35.9], [146, -36],
  [146.39, -36.008], [146.91, -36.1], [147.95, -36.05], [148.05, -36.35], [148.2, -36.8], [149.98, -37.505],
);

const PLAIN: Kit = {
  houses: [], flats: [], towers: [["balcony", 3], ["glass", 2]], shops: [], churches: [], fronts: null, back: null, gauge: 1.435, carriages: true, train: "#2f7fd6", tram: "#d9483b", cane: false, kerb: null, beach: [], flags: [], grows: {},
  spans: { rail: ["girder", "concrete"], road: ["beam", "concrete"], path: ["beam", "concrete"], deck: ["beam", "concrete"], portal: "concrete" },
};

const QUEENSLAND: Layer = {
  id: "queensland",
  covers: (lat, lon) => lon > 138 && lat > TWEED(lon) && lat < -9 && (lon > 141 || lat > -26),
  kit: {
    houses: [["queenslander", 6], ["fibro", 1], ["brick", 2]],
    flats: [["walkup", 1]],
    shops: [["verandah", 2], ["parapet", 1]],
    churches: [["timber", 1]],
    gauge: 1.067,
    train: "#f2c230",
    fronts: [["picket", 4], ["mesh", 2], ["rail", 1], ["hedge", 1], ["open", 2]],
    back: "paling",
    // Steel trusses, like the Dickabram and the Burdekin.
    spans: { rail: ["truss", "concrete"], road: ["beam", "concrete"], path: ["truss", "concrete"], deck: ["truss", "concrete"], portal: "concrete" },
  },
  within: [
    {
      id: "north-queensland",
      covers: (lat, lon) => lat > -21.6 && lon > 144.5,
      kit: { cane: true, beach: ["stingernet"] },
      within: [
        { id: "far-north", covers: (lat) => lat > -18.6, kit: { shops: [["deco", 1], ["verandah", 2], ["parapet", 1]] } },
        // Rebuilt in concrete after the 1918 cyclone.
        { id: "innisfail", covers: round(-17.524, 146.03, 12), kit: { shops: [["deco", 5], ["verandah", 1]] } },
      ],
    },
    {
      id: "south-east-queensland",
      covers: (lat, lon) => lat < -26 && lon > 152.2,
      kit: { beach: ["guardtower"] },
      within: [
        { id: "gold-coast", covers: round(-28.03, 153.42, 24), kit: { houses: [["fibro", 2], ["brick", 4], ["queenslander", 1]], fronts: [["render", 3], ["hedge", 3], ["brick", 1], ["open", 2]], towers: [["balcony", 6], ["glass", 1]], shops: [["parapet", 1]] } },
        { id: "brisbane", covers: round(-27.47, 153.02, 22), kit: { houses: [["queenslander", 8], ["brick", 2]] } },
      ],
    },
  ],
};

const NEW_SOUTH_WALES: Layer = {
  id: "new-south-wales",
  covers: (lat, lon) => lon > 141 && lat <= TWEED(lon) && lat > MURRAY(lon),
  kit: {
    houses: [["fibro", 3], ["brick", 3], ["bungalow", 2], ["cottage", 2]],
    flats: [["walkup", 1]],
    shops: [["parapet", 2], ["verandah", 1]],
    churches: [["chapel", 2], ["timber", 1]],
    fronts: [["brick", 3], ["picket", 3], ["mesh", 2], ["hedge", 1], ["open", 2]],
    back: "paling",
    train: "#e8662c",
    // Timber trusses out in the country, and brick tunnels with a sandstone front.
    spans: { rail: ["girder", "brick"], road: ["beam", "concrete"], path: ["timber", "wood"], deck: ["timber", "wood"], portal: "brick" },
    beach: ["guardtower", "oceanpool"],
  },
  within: [
    {
      id: "northern-rivers", // where the houses are still up on stumps
      covers: (lat, lon) => lat > -29.8 && lon > 152.3,
      kit: { houses: [["queenslander", 3], ["fibro", 3], ["brick", 2]], churches: [["timber", 1]] },
    },
    {
      id: "sydney",
      covers: round(-33.87, 151.15, 40),
      kit: { houses: [["brick", 3], ["bungalow", 4], ["fibro", 1]], shops: [["parapet", 1]], kerb: "#e6cfa4", spans: { rail: ["girder", "sandstone"], road: ["beam", "sandstone"], path: ["beam", "concrete"], deck: ["arch", "sandstone"], portal: "sandstone" } }, // sandstone
      within: [
        { id: "inner-sydney", covers: round(-33.885, 151.21, 5.5), kit: { houses: [["terrace", 6], ["bungalow", 1]], fronts: [["lace", 7], ["brick", 1]], towers: [["balcony", 2], ["glass", 2], ["slab", 1]] } },
      ],
    },
  ],
};

const VICTORIA: Layer = {
  id: "victoria",
  covers: (lat, lon) => lon > 141 && lat <= MURRAY(lon) && lat > -39.2,
  kit: {
    houses: [["creambrick", 4], ["cottage", 3], ["bungalow", 2]],
    flats: [["walkup", 1]],
    shops: [["verandah", 2], ["parapet", 2]],
    churches: [["chapel", 2], ["stone", 1]],
    gauge: 1.6,
    fronts: [["brick", 4], ["picket", 3], ["mesh", 1], ["hedge", 2]],
    back: "paling",
    train: "#8a4fc0",
    kerb: "#7d8496", // bluestone
    spans: { rail: ["girder", "bluestone"], road: ["beam", "bluestone"], path: ["timber", "wood"], deck: ["arch", "bluestone"], portal: "bluestone" },
  },
  within: [
    {
      id: "port-phillip",
      covers: (lat, lon) => lat < -37.85 && lat > -38.5 && lon > 144.6 && lon < 145.2,
      kit: { beach: ["bathingbox"] },
    },
    {
      id: "melbourne",
      covers: round(-37.83, 145.0, 28),
      kit: { houses: [["creambrick", 4], ["bungalow", 4], ["cottage", 1]], shops: [["parapet", 1]], tram: "#2f8a57" },
      within: [
        { id: "inner-melbourne", covers: round(-37.81, 144.97, 6), kit: { houses: [["terrace", 6], ["cottage", 2]], fronts: [["lace", 7], ["picket", 2]], towers: [["slab", 2], ["balcony", 2], ["glass", 3]] } },
      ],
    },
  ],
};

const TASMANIA: Layer = {
  id: "tasmania",
  covers: (lat, lon) => lat <= -39.2 && lat > -44 && lon > 143 && lon < 149,
  kit: {
    houses: [["cottage", 6], ["georgian", 1], ["brick", 2]],
    fronts: [["picket", 5], ["drystone", 2], ["hedge", 2], ["brick", 1]],
    back: "paling",
    flats: [["walkup", 1]],
    shops: [["parapet", 2], ["verandah", 1]],
    churches: [["stone", 1]],
    gauge: 1.067,
    carriages: false, // freight only since 1978
    train: "#f0b429",
    // Sandstone arches, after Richmond and Ross.
    spans: { rail: ["girder", "sandstone"], road: ["arch", "sandstone"], path: ["beam", "sandstone"], deck: ["arch", "sandstone"], portal: "sandstone" },
  },
  within: [
    {
      id: "hobart",
      covers: round(-42.88, 147.32, 14),
      kit: { kerb: "#e6cfa4" },
      within: [
        { id: "battery-point", covers: round(-42.8925, 147.333, 1.6), kit: { houses: [["georgian", 4], ["cottage", 5]], fronts: [["picket", 6], ["drystone", 3], ["lace", 1]] } },
      ],
    },
  ],
};

/** Nobody has looked into how they build there yet. They do have their own word for a potato cake. */
const SOUTH_AUSTRALIA: Layer = { id: "south-australia", covers: (lat, lon) => lat < -26 && lon > 129 && lon < 141, kit: {} };

const WORLD: Layer[] = [
  {
    id: "australasia",
    covers: (lat, lon) => lat > -48 && lat < 0 && (lon > 112 || lon < -175),
    kit: {},
    within: [
      {
        id: "australia",
        covers: (lat, lon) => lat > -44 && lat < -9 && lon > 112 && lon < 154,
        kit: {
          flags: ["australia", "aboriginal"],
          // As cool and wet as England, and still all gum trees. The oaks are in the streets.
          grows: { green: { wild: ["gum", "gum2", "gum", "gum2", "oak"], street: ["oak", "gum2", "birch"], beach: ["pine"] } },
        },
        within: [QUEENSLAND, TASMANIA, VICTORIA, NEW_SOUTH_WALES, SOUTH_AUSTRALIA],
      },
    ],
  },
];

/** Every layer a place is in, biggest first, and what they come to between them. */
export function regionOf([lat, lon]: readonly [number, number]): { path: string[]; kit: Kit } {
  const path: string[] = [];
  let kit = PLAIN;
  const visit = (layers: Layer[]) => {
    // Neighbours can overlap, like a bay and the city on it. Then both count, in order.
    for (const layer of layers) {
      if (!layer.covers(lat, lon)) continue;
      path.push(layer.id);
      kit = { ...kit, ...layer.kit };
      visit(layer.within ?? []);
    }
  };
  visit(WORLD);
  return { path, kit };
}

/** The part of it the game needs to draw a town. */
export function regionFile(where: readonly [number, number]): Region | null {
  const { path, kit } = regionOf(where);
  if (!path.length) return null;
  const { gauge, train, tram, kerb, flags } = kit;
  return { path, gauge, train, tram, kerb, flags };
}

export const pickStyle = (mix: Mix, roll: number): Style | null => {
  let left = roll * mix.reduce((t, [, often]) => t + often, 0);
  return mix.find(([, often]) => (left -= often) < 0)?.[0] ?? null;
};

/** Somewhere to worship, by who worships there. A church is left to the region. */
export function worship(religion = "", denomination = ""): Style | "church" | null {
  if (religion === "muslim") return "mosque";
  if (religion === "sikh") return "gurdwara";
  if (/^(buddhist|taoist|confucian|chinese_folk|shinto)$/.test(religion) || denomination === "taoist") return "temple";
  return religion === "christian" ? "church" : null;
}

/** What each style is painted, where it isn't left to the environment. */
export const COATS: Partial<Record<Style, { walls?: string[]; roofs?: string[]; lift?: number; levels?: number }>> = {
  queenslander: { walls: ["#ffffff", "#fff3d6", "#cfe6ee", "#d6ecd2", "#ffe1d0", "#f7e6a8"], roofs: ["#eef2f6", "#c9d3dc", "#b8493c", "#5f8f76"], lift: 1.9, levels: 1 },
  fibro: { walls: ["#d8f0ea", "#fff2c4", "#ffd9d2", "#dbe9f7", "#f4f1e6"], roofs: ["#e6ebee", "#c4ccd2", "#a5584a"], levels: 1 },
  cottage: { walls: ["#ffffff", "#f3ead6", "#dfe5e0", "#cbd6dc", "#f2dfb6"], roofs: ["#b04a3c", "#c9d0d6", "#7f8a92", "#6f8f7c"], levels: 1 },
  georgian: { walls: ["#f0d6a2", "#e8c98f", "#f5dfb4"], roofs: ["#7d8794", "#a8564a", "#b9c1c9"] },
  terrace: { walls: ["#f6e6c8", "#ffffff", "#e8c9a8", "#c9d6dc", "#d99a7c"], roofs: ["#8d97a3", "#b9c1c9"], levels: 2 },
  creambrick: { walls: ["#ffe9b4", "#f8dda2", "#ffefc8"], roofs: ["#d9694a", "#b8584a", "#8a6a60"], levels: 1 },
  brick: { walls: ["#d9805e", "#c96f52", "#e59a78", "#f0c79c"], roofs: ["#c9563f", "#7b6a70", "#d9704a"] },
  bungalow: { walls: ["#c96f52", "#b9654c", "#d9805e"], roofs: ["#d9634a", "#b8584a", "#7b87a3"], levels: 1 },
  walkup: { walls: ["#c96f52", "#b9654c", "#f5dca8", "#d98a68"], roofs: ["#c9563f", "#8a5a50"] },
  balcony: { walls: ["#ffffff", "#fff3dc", "#ffe6da", "#e3f1f5", "#f6e4c4"], roofs: ["#c9d3dc", "#e6ebee"] },
  slab: { walls: ["#efe4d2", "#e2dccf", "#dfe3e6", "#ecd9c0"], roofs: ["#a9aeb9"] },
  glass: { walls: ["#bfe3f5", "#a9d8ea", "#c4ecdd", "#d8d6f2", "#f3ddb4"], roofs: ["#8d97a3", "#a9b4c2"] },
  hotel: { walls: ["#ffffff", "#fff0cf", "#ffe0d6", "#dcebf2"], roofs: ["#c9d3dc"] },
  shoptop: { walls: ["#fff3dc", "#f3d9bd", "#d98a68", "#e4ebee", "#cfdcd2"], roofs: ["#a9b4c2", "#c9d3dc"] },
  cinema: { walls: ["#fff0d0", "#ffd3cc", "#cfe4fa"], roofs: ["#8d97a3"] },
  mall: { walls: ["#fff6e6", "#f2ede4", "#ffe9d6"], roofs: ["#dfe5ec"] },
  showroom: { walls: ["#f4f6fa", "#fff6e6", "#dfe5ec"], roofs: ["#dfe5ec", "#c9d3dc"] },
  carpark: { walls: ["#e9e4da", "#d9dce0"], roofs: ["#9aa0ac"] },
  exchange: { walls: ["#c96f52", "#d9805e", "#ffe9b4"], roofs: ["#c9563f", "#a9b4c2"] },
  substation: { walls: ["#d98a68", "#ffe9b4", "#cbd6dc"], roofs: ["#a9b4c2"] },
  deco: { walls: ["#fff0d0", "#ffd3cc", "#c9efe0", "#fff6b8", "#cfe4fa"] },
  chapel: { walls: ["#c96f52", "#b9654c", "#d98a68"], roofs: ["#c9563f", "#7b6a70"] },
  timber: { walls: ["#ffffff", "#fff6e0", "#dcebe8"], roofs: ["#e6ebee", "#b8493c"], lift: 1 },
  stone: { walls: ["#ecd19c", "#dcc095", "#a9aeb9"], roofs: ["#66728f", "#7b6a70"] },
  mosque: { walls: ["#ffffff", "#f6efe0", "#e8f2ec"], roofs: ["#3f9c88", "#e0b040", "#6fb0d0"] },
  gurdwara: { walls: ["#ffffff", "#fffaf0"], roofs: ["#f0bc3c"] },
  temple: { walls: ["#d9402f", "#c73a2c"], roofs: ["#e8b030", "#3f8f6a"] },
};
