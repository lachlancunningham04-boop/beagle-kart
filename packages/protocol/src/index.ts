// The contract between the race (Track A) and the world (Track B).
// v2 adds what a live room needs: joining, who is here, and scent progress, so a phone can
// predict its own boosts. v3 lets a room race through a town somebody built. v5 has roundabouts
// you can take either way round. v6 lets a room line up towns and move on to the next one.
// v7 has the ways to play (mates, a cup, a quick race), bots, points, items, the start boost and
// tailing, and what goes on in the Yard before a race. v8 lets anyone
// ask for more time before it starts. v9 has jumps, hopping over people, the boost for a whole lap
// of a roundabout, roads with no fence, what everybody's wearing, and places the road splits in
// two, one way of it maybe underground. Every change bumps PROTOCOL_VERSION.
//
// Units everywhere: metres, seconds, radians.
// Axes: x east, y north. Heading 0 points along +x and grows anticlockwise, so steering
// right makes heading smaller.
// "s" is distance along the centreline from its first point. "Lateral" is distance off
// the centreline, positive to the driver's left.

import type { Getup } from "./getup";

export * from "./getup";

export const PROTOCOL_VERSION = 9;

/** What a phone sends, 60 times a second. Karts accelerate by themselves. */
export interface InputPacket {
  tick: number;
  steer: number; // -1 (left) .. 1 (right)
  brake: boolean;
  drift: boolean;
  item: boolean;
}

/** What a snack bag can have in it. The cone is the one from the vet: the next thing to hit you bounces off. */
export type Item = "zoomies" | "ball" | "mud" | "cone";

/** One kart in the race state the server sends, 20 times a second. */
export interface KartState {
  id: string;
  x: number;
  y: number;
  heading: number; // the way the kart travels
  slip: number; // the body points at heading + slip; 0 unless drifting
  speed: number;
  driftDir: -1 | 0 | 1; // -1 sliding left, 1 sliding right, 0 not drifting
  driftCharge: number; // 0 .. 1
  boostLeft: number; // seconds
  scent: number[]; // metres followed of each scent line; -1 once this lap's go is used
  s: number;
  lap: number; // 0 until the kart first crosses the start line
  nextGate: number; // position in CourseFile.gates
  finishTick: number; // -1 until finished; has a fraction, for close finishes
  bot: boolean; // a bot, or the dog driving for a dropped player
  rev: number; // seconds of wheels spinning on the grid; below 0, seconds until it gets going
  tail: number; // 0 .. 1, how ready a slingshot is from sitting on somebody's tail
  item: Item | null;
  bags: number; // opened so far
  dizzy: number; // seconds since something hit it, counting down; it can't be hit again until it's 0
  cone: number; // seconds left wearing one
  outTick: number; // when it was knocked out, or -1
  air: number; // seconds until it's back on the ground
  leap: number; // and how long that jump is in all
  close: number; // seconds stuck behind somebody where there's no room to pass
  round: number; // radians turned round the roundabout it's in; 99 once it's had its boost
  turbo: number; // seconds left of the big boost, on top of boostLeft
  fork: number; // which of CourseFile.forks it's gone down, counting from 1; 0 on the lap
}

/** Something loose on the road. */
export interface Loose {
  kind: "ball" | "mud";
  by: string; // kart id
  x: number;
  y: number;
  s: number;
  lateral: number;
  fork: number; // as for a kart; `s` and `lateral` are still the lap's `s` and that way's lateral
  untilTick: number;
}

/** A scent line someone took cleanly: hot for everyone but the kart that lit it. */
export interface HotScent {
  line: number; // position in CourseFile.scentLines
  by: string; // kart id
  untilTick: number;
}

/** Everything a phone needs to draw the race. */
export interface RaceState {
  tick: number;
  phase: "waiting" | "countdown" | "racing" | "finished";
  greenTick: number; // karts are held until this tick; the lights count down to it
  ackTick: number; // newest input tick of yours the server holds; its lead over `tick` sets the phone's clock
  karts: KartState[];
  hotScents: HotScent[];
  rules: Rules;
  seed: number; // what's in the bags comes from this
  bags: number[]; // the tick each snack bag is back on the road
  loose: Loose[];
}

/** How a race is run, picked by whoever made the room. */
export interface Rules {
  items: boolean;
  knockout: boolean; // the back of the pack goes out twice before the finish
  bots: number; // how many may fill empty places
}
export const RULES: Rules = { items: false, knockout: false, bots: 0 };

/** Mates with a code, a cup with a race in everyone's town, or strangers. */
export type Mode = "mates" | "cup" | "quick";

/** Letters in a race code. No I, O, 0 or 1, which get misread aloud. */
export const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
export const CODE_LENGTH = 4;
export const NAME_LENGTH = 12;

/** The name of the room on the server. Its id is the race code. */
export const ROOM = "race";

/** Sent when making or joining a race. The server turns away a different version or road. */
export interface JoinRequest {
  version: number;
  fingerprint: string;
  name: string;
  account: string; // only the server sees this; which dog they are comes out of it
  getup: Getup;
  ready: boolean;
  town?: string; // only when making a race: the key of the town to race through, or Nelson Bay
  mode?: Mode; // only when making one
  rules?: Rules;
}

/**
 * Where the server keeps built towns while they are being raced. POST a gzipped TownFile here to
 * get a `TownKey`, and GET `towns/<key>` to have it back. The key comes from what is in the file,
 * so the same town always has the same one and a town can never change under its key.
 */
export const TOWNS = "towns";
export interface TownKey {
  key: string;
}

/** GET `races/<code>`: which road a race is on, so a phone can load it before joining. */
export const RACES = "races";
export interface RaceNotice {
  fingerprint: string;
  town: string | null; // its key, or null for Nelson Bay
}

/** GET `quick`: the code of a public race with room in it. The server makes one if there isn't. */
export const QUICK = "quick";
export interface QuickRace extends RaceNotice {
  code: string;
}

/** GET `featured`: towns that are always ready, and the dog that lives in each. */
export const FEATURED = "featured";
export interface FeaturedTown {
  key: string | null; // null for Nelson Bay
  name: string;
  dog: string;
}

/** Someone in the room. `id` is also their kart's id. */
export interface Player {
  id: string;
  name: string;
  slot: number; // 0 .. 7, theirs while they stay; picks the kart's colours
  ready: boolean; // the race starts once everyone here is
  here: boolean; // false while their connection is down and the dog drives
  bot: boolean;
  points: number; // this cup
  won: number; // of those, from the last race
  getup: Getup;
}

/** Points for a cup race, first to last. */
export const POINTS = [10, 8, 6, 5, 4, 3, 2, 1] as const;

/** A night of races, one in each town. */
export interface Cup {
  round: number; // from 1; 0 while towns are still going in
  towns: NextTown[]; // every round in order, the ones that are over too
  home: string | null; // whose town this one is
  over: boolean; // the last race has been run
}

/** Where somebody has got to in the Yard, or the ball. Metres from the middle. */
export type YardSpot = [x: number, y: number, heading: number, speed: number, slip: number];
export type YardBall = [x: number, y: number, vx: number, vy: number];
export interface Yard {
  karts: Record<string, YardSpot>;
  ball: YardBall | null; // only when somebody has just hit it
  by: string | null;
}
export const YARD_SIZE = 34; // metres from the middle to the fence

/** Seconds a "wait" adds before the race starts. */
export const MORE_TIME = 30;

/** Said without typing, by number. */
export const HOWLS = ["Nice one!", "Watch out!", "Rematch!", "Woohoo!"] as const;

/** Sent to everyone whenever it changes. */
export interface RoomInfo {
  code: string;
  players: Player[];
  road: RaceNotice; // a phone on any other road has to load this one
  next: NextTown[]; // the towns to race after it, soonest first
  mode: Mode;
  rules: Rules;
  host: string; // who picks the rules
  cup: Cup | null;
  startTick: number; // the race goes then, ready or not; 0 if nothing's counting down
  canWait: boolean; // whether anyone can ask for more time
}

/** A town waiting its turn, and the name of whoever put it in. */
export interface NextTown {
  name: string;
  by: string;
  from: string; // and their id, because every beagle's called Otto
}

/** Room messages by name. State goes out 20 times a second, inputs come in 60. */
export interface FromServer {
  state: RaceState;
  room: RoomInfo;
  yard: Yard; // ten times a second between races, if anyone moved
  howl: { id: string; howl: number };
}
export interface FromPhone {
  input: InputPacket;
  ready: boolean;
  name: string;
  getup: Getup; // the dog in it is ignored
  next: string; // the key of a town to race later
  rules: Rules; // from the host
  yard: { at: YardSpot; ball: YardBall | null };
  howl: number;
  wait: true; // more time, please
}

/** A path on the road that gives a boost to a kart that follows it. */
export interface ScentLine {
  width: number; // fits two karts abreast
  path: Array<[x: number, y: number]>; // every 2 m, in driving order
}

/**
 * A roundabout. The centreline goes round it the short way, but the whole ring is road, from the
 * island out to `outer`. The only ways in and out are where the centreline comes in and goes out.
 */
export type Round = [x: number, y: number, island: number, outer: number];

/** Where there's no fence, and how many metres of rough there is each side to run wide on. */
export type Soft = [from: number, to: number, rough: number];

/** What the other way at a fork is. A street is out in the open and the rest are underground. */
export type ForkKind = "street" | "drain" | "mine" | "cave" | "ice";

/**
 * Another way to get from one place on the lap to a later one. Its path starts and ends on the
 * centreline, pointing the way the race goes, and only leaves it once.
 */
export interface Fork {
  kind: ForkKind;
  from: number; // s where it leaves
  to: number; // and where it's back
  path: Array<[x: number, y: number, width: number]>; // every 2 m
}

/** A frozen course edition: the same file on every phone and the server. */
export interface CourseFile {
  id: string;
  name: string;
  fingerprint: string; // courseFingerprint() of this file
  closed: boolean; // true for a loop, false for a sprint
  laps: number;
  centreline: Array<[x: number, y: number, width: number]>; // every 2 m, width kerb to kerb
  barriers: Array<Array<[x: number, y: number]>>;
  gates: number[]; // s of each gate in order; the first is the start line, and on a sprint the last is the finish
  scentLines: ScentLine[];
  rounds?: Round[]; // roundabouts the road goes through, open all the way round
  humps?: number[]; // s of everything that sends a kart into the air
  soft?: Soft[]; // stretches with no fence
  forks?: Fork[]; // other ways round
  grid: Array<[x: number, y: number, heading: number]>; // front row first
}

/** A course with everything that's been put across its road as something to jump off. A rumble strip only rattles. */
export function withHumps<C extends CourseFile>(course: C, bumps: ReadonlyArray<readonly [s: number, what: string]> = []): C {
  const humps = bumps.filter(([, what]) => what !== "rumble").map(([s]) => s);
  if (course.humps || !humps.length) return course; // it's been done
  const file = { ...course, humps };
  return { ...file, fingerprint: courseFingerprint(file) };
}

/**
 * Fingerprint of everything in a course that can change a result, so every phone and the
 * server can check they hold the same road. Works on whole centimetres (and heading in
 * thousandths), so it never depends on how a language prints a decimal. FNV-1a, 64 bit:
 * it catches mix-ups, it is not a security check.
 */
export function courseFingerprint(course: Omit<CourseFile, "fingerprint">): string {
  const cm = (v: number) => Math.round(v * 100);
  const text = [
    course.id,
    course.closed ? 1 : 0,
    course.laps,
    "c",
    ...course.centreline.flatMap((p) => p.map(cm)),
    ...course.barriers.flatMap((line) => ["b", ...line.flatMap((p) => p.map(cm))]),
    "g",
    ...course.gates.map(cm),
    ...course.scentLines.flatMap((l) => ["s", cm(l.width), ...l.path.flatMap((p) => p.map(cm))]),
    "k",
    ...course.grid.flatMap(([x, y, heading]) => [cm(x), cm(y), Math.round(heading * 1000)]),
    ...(course.rounds ?? []).flatMap((r) => ["r", ...r.map(cm)]),
    ...(course.humps?.length ? ["h", ...course.humps.map(cm)] : []),
    ...(course.soft ?? []).flatMap((s) => ["f", ...s.map(cm)]),
    ...(course.forks ?? []).flatMap((f) => ["w", f.kind, cm(f.from), cm(f.to), ...f.path.flatMap((p) => p.map(cm))]),
  ].join(",");
  let hash = 0xcbf29ce484222325n;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash ^ BigInt(text.charCodeAt(i))) * 0x100000001b3n) & 0xffffffffffffffffn;
  }
  return hash.toString(16).padStart(16, "0");
}
