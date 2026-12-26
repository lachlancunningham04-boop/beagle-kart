// The contract between the race (Track A) and the world (Track B).
// Placeholder shapes: agree v0 together on day one, then build against it.

export const PROTOCOL_VERSION = 0;

/** What a phone sends, 60 times a second. */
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
  heading: number;
  speed: number;
  driftCharge: number;
  boostLeft: number;
  lap: number;
}

/** A frozen course edition: the same file on every phone and the server. */
export interface CourseFile {
  id: string;
  fingerprint: string;
  centreline: Array<[x: number, y: number, width: number]>; // every 2 m
  barriers: Array<Array<[x: number, y: number]>>;
  gates: Array<{ index: number; finish: boolean }>;
  scentLines: Array<{ from: number; to: number }>; // centreline indices
  grid: Array<[x: number, y: number, heading: number]>;
}
