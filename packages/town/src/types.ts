import type { CourseFile } from "@beagle/protocol";
import type { Sort } from "./lap";

export type Point = [x: number, y: number]; // metres east and north of the middle of town
export type Box = [west: number, south: number, east: number, north: number];

/** Whole hundredths on a square grid, row by row from the south-west corner. */
export interface Grid {
  x: number;
  y: number;
  cell: number;
  across: number;
  up: number[];
}

// ---- what the internet knows about a place ------------------------------------------------

export interface Way {
  tags: Record<string, string>;
  line: Point[];
  nodes: number[]; // the same number wherever two ways meet
}

export interface Dot {
  tags: Record<string, string>;
  at: Point;
}

/** A filled area. The first ring is the outside, any others are holes. */
export interface Area {
  kind: string; // which list it came from, then the most exact word for it: "land:beach", "water:ocean"
  rings: Point[][];
}

export interface Outline {
  roofColor?: string | undefined;
  facadeColor?: string | undefined;
  shape: Point[];
  kind: string; // what it is used for, or ""
  height: number; // metres, 0 if nobody knows
  floors: number; // 0 if nobody knows
  /** Where the map has drawn the tower and what it stands on separately. */
  pieces?: Array<Pick<Outline, "shape" | "height" | "floors">>;
}

/** Somewhere people have written about: a tall tower, an old courthouse, a memorial. */
export interface Famous {
  name: string;
  at: Point;
  height: number; // like an outline's
  floors: number;
  known: number; // how many languages it has an encyclopedia page in
}

/** Everything the builder starts from. All of it real, none of it tidied. */
export interface Facts {
  surveyedGround?: boolean;
  crowns?: Array<[number, number, number]>; // estimated canopy peaks and heights, in metres
  name: string;
  where: [lat: number, lon: number];
  side?: number; // of the square somebody drew, in metres
  ways: Way[];
  dots: Dot[];
  areas: Area[];
  outlines: Outline[];
  famous?: Famous[]; // the best known first
  /** Height above the sea, and the size in metres of the squares it was measured in. */
  height(x: number, y: number): number;
  coarse: number;
  credits: string[];
}

// ---- the finished town --------------------------------------------------------------------

export type Kind = "shop" | "pub" | "flats" | "house" | "hall" | "shed" | "garage" | "church"
  | "market" | "office" | "works" | "station"; // a supermarket, a block of offices, a factory or warehouse, where the trains stop

/** The way a region builds something. Left out, it's built the way it is everywhere. */
export type Style =
  | "queenslander" | "fibro" | "cottage" | "georgian" | "terrace" | "creambrick" | "brick" | "bungalow" // houses
  | "walkup" | "balcony" | "slab" | "glass" | "hotel" // flats, and all but the first are towers. Offices are glass too
  | "verandah" | "parapet" | "deco" | "shoptop" | "cinema" // shops, one of them with homes over it
  | "mall" | "showroom" // bigger shops
  | "carpark" | "exchange" | "substation" // halls: where the cars, the telephones and the power go
  | "chapel" | "timber" | "stone" | "mosque" | "gurdwara" | "temple"; // places of worship

/** Where in the world it is, and what that changes. */
export interface Region {
  path: string[]; // the biggest first: australasia, australia, tasmania, hobart
  gauge: number;
  train: string;
  tram: string;
  kerb: string | null;
  flags: string[];
}

export interface Building {
  kind: Kind;
  style?: Style;
  turn: number;
  parts: Array<[x: number, y: number, w: number, d: number]>; // rectangles, biggest first
  levels: number; // all of them, counting any inside whatever it stands on
  up?: number; // how many of those are inside the building it stands on
  floor: number; // height of the ground floor
  low: number; // height of the lowest ground it stands on
  roof: string;
  wall: string;
  trim: string;
  seed: number;
  near: boolean; // close enough to the lap to need its small details
  /** The walls to put a face on: which part, and which side of it (0 is -y, then anticlockwise). */
  fronts: Array<[part: number, side: number, gap: number, signs: number[]]>;
}

/** What the ground is painted with. The game's shaders look for the greens and the sand. "park" is grass somebody waters. */
export type Paint =
  | "lawn" | "dry" | "scrub" | "sand" | "water" | "pool" | "pitch"
  | "slab" | "path" | "kerb" | "lot" | "street" | "line" | "brick"
  | "park" | "concrete" | "setts" | "dirt"
  | "ballast" | "softfall"; // the stones under a railway, and the rubber under a slide

/** What sort of place it is, which picks its colours and its plants. */
export type Environment = "coast" | "bush" | "outback" | "desert" | "tropics" | "sunny" | "green" | "snow";

/** Whether it ever gets cold, and whether that brings snow. */
export type Winter = "mild" | "cool" | "snowy";

/** What a street is made of. */
export type Surface = "asphalt" | "concrete" | "setts" | "dirt" | "sand";

/** What there is to bounce over. A raised crossing is a zebra on top of a table. */
export type Bump = "mound" | "hump" | "table" | "raised" | "rumble" | "zebra";

export type Stroke =
  | { paint: Paint; fill: Point[][] } // rings after the first are holes
  | { paint: Paint; line: Point[]; width: number; dash?: [on: number, off: number] };

/** Whatever runs right across town rather than standing in one place. */
export interface Lines {
  /** Where it goes over a road there are no sleepers, and over ours it sits up on the tarmac. */
  rails: Array<{ line: Point[]; sort: "rail" | "old" | "tram" | "cane"; over?: "lap" | "street" }>;
  platforms: Array<[x: number, y: number, w: number, d: number, turn: number]>;
  /** Gaps in the fence round the lap, `reach` metres each way: a railway or some water goes through. */
  gaps: Array<[s: number, side: 1 | -1, reach: number, what: "rail" | "creek" | "span"]>;
  bridges: Array<[x: number, y: number, turn: number, long: number, wide: number]>; // other streets and paths over a creek
  wires: Array<{ line: Point[]; high: number }>; // from pole to pole
  spans?: Span[];
  under?: Array<[s: number, reach: number]>; // where something goes over the top of the lap
}

/** What holds a bridge up, and what the ends of it and the legs are built of. */
export type Frame = "beam" | "girder" | "truss" | "timber" | "arch";
export type Face = "concrete" | "sandstone" | "bluestone" | "brick" | "wood";
export type Build = [frame: Frame, face: Face];
export type Carries = "road" | "path" | "rail" | "creek";

/** Something that goes over or under something else. */
export type Span =
  /** Goes over the lap, or over a street near it. Each point is [x, y, height, 0 a bank, 1 up in the air or 2 lying on a tunnel]. */
  | { sort: "over"; build: Build; carries: Carries; wide: number; line: Array<[x: number, y: number, up: number, how: 0 | 1 | 2]>; piers: Array<[x: number, y: number, up: number, turn: number]> }
  /** The lap goes over this one, `reach` metres each way from `s`. Legs are measured from the middle. */
  | { sort: "deck"; build: Build; s: number; reach: number; legs: number[] }
  /** And through this one. */
  | { sort: "tunnel"; face: Face; s: number; reach: number }
  /** The end of a tunnel nobody races through. `turn` is the way you'd come out, and the hill goes back `deep` metres. */
  | { sort: "mouth"; face: Face; carries: Carries; x: number; y: number; turn: number; wide: number; deep: number };

/** What a shop sells, as far as anybody going past can tell. */
export type Trade =
  | "bread" | "meat" | "coffee" | "dinner" | "chips" | "sweets" | "pub" | "bottles" | "corner" | "fish" | "chemist" | "hair" | "secondhand"
  | "books" | "records" | "toys" | "clothes" | "hardware" | "sports" | "home" | "cars" | "office" | "pets" | "post" | "flowers";

/** What goes round a garden. The last three are for round the back. */
export type Fence = "picket" | "brick" | "lace" | "mesh" | "rail" | "hedge" | "render" | "drystone" | "paling" | "sheet" | "wire";

/** One thing put down somewhere. Turns are anticlockwise from east. */
export type Spot = [x: number, y: number, turn: number, scale: number, tint: number];

/**
 * A whole town, frozen. One person builds it and everyone else loads this, so nobody can end
 * up racing on a different road. The game only has to put the pieces where it says.
 */
export interface TownFile {
  version: 1;
  course: CourseFile;
  sort?: Sort; // what kind of race it is, which the game dresses it up as. Towns from before there was one look like they did
  where: [lat: number, lon: number];
  environment?: Environment; // towns from before there were any are all "coast"
  winter?: Winter; // and from before this, "cool"
  region?: Region; // left out where nobody has looked into how they build yet
  surfaces?: Array<[from: number, to: number, of: Surface]>; // round the lap, wherever it isn't asphalt
  lanes?: Array<[from: number, to: number, count: number]>; // and wherever there aren't two of them. A path has none
  bumps?: Array<[s: number, what: Bump]>; // round the lap
  box: Box; // the part built in detail
  road: number[]; // heights, evenly spaced round the lap
  forks?: number[][]; // and down each of the other ways round
  near: Grid;
  far: Grid;
  /** Metres out from the waterline, below 0 on land. Only there if there is sea. */
  shore: { near: Grid; far: Grid } | null;
  cover: Stroke[]; // what grows there, painted first
  ground: Stroke[]; // then what people built, in this order, over the edge of the water
  buildings: Building[];
  things: Record<string, Spot[]>;
  fences?: Array<[of: Fence, tint: number, line: Point[]]>; // round the houses. The ones along the lap are the game's own
  lines?: Lines; // towns from before there was any haven't got it
  piers: Point[][];
  rocks: Point[][]; // lengths of the water's edge with stones piled along them
  hills: Array<[x: number, y: number, size: number, high: number]>; // far off, past the edge of the map
  poles: number[]; // metres round the lap
  crowds: Array<[s: number, side: 1 | -1, count: number]>;
  gates: Array<[s: number, paint: string]>; // coloured posts over the road
  bunting: number[];
  names: Array<{ text: string; board: string; sells?: Trade; chalk?: number[] }>; // all made up. `chalk` is the rows that go on the board outside
  famous?: Array<[name: string, x: number, y: number]>; // real ones and our own big thing, only ever for the map and the menus and never for a sign
  landmarks?: Array<[what: string, x: number, y: number, up: number, turn: number]>; // what everybody knows it by, the one it's best known for first. See icons.ts and bigthings.ts
  marks: number; // how good a lap it is, out of 100
  credits: string[];
}
