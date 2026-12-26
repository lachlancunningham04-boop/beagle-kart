// The contract between the race (Track A) and the world (Track B).
// v1 is a draft by Track B for both to agree on day one: change anything here before
// building on it. Every change bumps PROTOCOL_VERSION.
//
// Units everywhere: metres, seconds, radians.
// Axes: x east, y north. Heading 0 points along +x and grows anticlockwise, so steering
// right makes heading smaller.
// "s" is distance along the centreline from its first point. "Lateral" is distance off
// the centreline, positive to the driver's left.

export const PROTOCOL_VERSION = 1;

/** What a phone sends, 60 times a second. Karts accelerate by themselves. */
export interface InputPacket {
  tick: number;
  steer: number; // -1 (left) .. 1 (right)
  brake: boolean;
  drift: boolean;
  item: boolean;
}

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
  s: number;
  lap: number; // 0 until the kart first crosses the start line
  nextGate: number; // position in CourseFile.gates
  finishTick: number; // -1 until finished
  bot: boolean; // a bot, or the dog driving for a dropped player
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
  ackTick: number; // last input tick of yours the server has used
  karts: KartState[];
  hotScents: HotScent[];
}

/** A path on the road that gives a boost to a kart that follows it. */
export interface ScentLine {
  width: number; // fits two karts abreast
  path: Array<[x: number, y: number]>; // every 2 m, in driving order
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
  grid: Array<[x: number, y: number, heading: number]>; // front row first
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
  ].join(",");
  let hash = 0xcbf29ce484222325n;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash ^ BigInt(text.charCodeAt(i))) * 0x100000001b3n) & 0xffffffffffffffffn;
  }
  return hash.toString(16).padStart(16, "0");
}
