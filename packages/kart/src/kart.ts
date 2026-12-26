import type { HotScent, InputPacket, KartState } from "@beagle/protocol";
import { atan2, cos, length, sin, wrapAngle } from "./math";
import type { Road } from "./road";

export const STEP_HZ = 60;
const DT = 1 / STEP_HZ;

/** Handling numbers. A first pass, tuned to the plan's 20 m/s and 24 m/s on a boost. */
export const FEEL = {
  topSpeed: 20,
  boostSpeed: 24,
  accel: 11,
  boostAccel: 22,
  brake: 24,
  coast: 9,
  vergeSpeed: 12,
  gripTurn: 0.82, // most yaw at speed, rad/s
  tightest: 1 / 7, // most curvature at a crawl, 1/m
  driftMinSpeed: 10,
  driftTurn: [0.3, 0.95] as const, // yaw range while sliding: steering out .. steering in
  driftSlip: 0.42,
  driftDrag: 0.93, // share of top speed kept while sliding
  chargeTime: 0.95, // seconds of sliding to a full charge
  driftBoost: [0.5, 1.3] as const, // seconds of boost: half charge .. full charge
  scentBoost: 2.5,
  hotScentBoost: 3.0,
  hotFor: 3,
  scentShare: 0.75, // how much of a line must be followed to earn its boost
  vergeWidth: 1.2,
  kartHalfWidth: 0.8,
};

export type Controls = Omit<InputPacket, "tick">;

export const NO_INPUT: Controls = { steer: 0, brake: false, drift: false, item: false };

/**
 * Everything step() needs to remember about a kart. Copy it and you can rewind to it.
 * `scent` is not in the protocol's KartState: metres followed on each scent line this
 * lap, or -1 once that line has been used.
 */
export interface SimKart extends KartState {
  scent: number[];
}

export interface StepResult {
  kart: SimKart;
  lit: number[]; // scent lines this kart took cleanly on this step
}

/** A kart standing still on the start grid. */
export function spawn(id: string, slot: number, road: Road): SimKart {
  const [x, y, heading] = road.course.grid[slot]!;
  return {
    id,
    x,
    y,
    heading,
    slip: 0,
    speed: 0,
    driftDir: 0,
    driftCharge: 0,
    boostLeft: 0,
    s: road.locate(x, y).s,
    lap: 0,
    nextGate: 0,
    finishTick: -1,
    bot: false,
    scent: road.course.scentLines.map(() => 0),
  };
}

/**
 * Advance one kart by one fixed step. The kart passed in is left untouched. Sprint
 * courses only for now. A finished kart ignores `input` and brakes itself to a stop.
 */
export function step(
  before: SimKart,
  input: Controls,
  road: Road,
  tick: number,
  hotScents: readonly HotScent[] = [],
): StepResult {
  if (road.course.closed) throw new Error("loop courses are not supported yet");
  const kart: SimKart = { ...before, scent: [...before.scent] };
  const done = kart.finishTick >= 0;
  drive(kart, done ? pullUp(road, kart) : input, road, done);
  if (done) return { kart, lit: [] };
  passGates(kart, road, tick);
  return { kart, lit: sniff(kart, road, tick, hotScents) };
}

/** Steer towards a lane on the road ahead. For the run-off, tests and later the bots. */
export function followRoad(road: Road, kart: KartState, lateral: number): Controls {
  const aim = road.beside(kart.s + 5 + kart.speed * 0.35, lateral);
  const want = atan2(aim.y - kart.y, aim.x - kart.x);
  const steer = Math.min(1, Math.max(-1, -wrapAngle(want - kart.heading) * 3.5));
  return { steer, brake: false, drift: false, item: false };
}

function drive(kart: SimKart, input: Controls, road: Road, done: boolean): void {
  // Input arrives over the network, so don't trust its range.
  const steer = Number.isFinite(input.steer) ? Math.min(1, Math.max(-1, input.steer)) : 0;
  const spot = road.locate(kart.x, kart.y, kart.s);
  const onVerge = Math.abs(spot.lateral) > road.at(spot.s).width / 2;

  // Drift: hold to slide, let go to spend the charge.
  if (kart.driftDir === 0) {
    if (input.drift && Math.abs(steer) > 0.25 && kart.speed > FEEL.driftMinSpeed && !done) {
      kart.driftDir = steer > 0 ? 1 : -1;
      kart.driftCharge = 0;
    }
  } else if (!input.drift || kart.speed < FEEL.driftMinSpeed || done) {
    if (kart.driftCharge >= 0.5) {
      const [half, full] = FEEL.driftBoost;
      kart.boostLeft = Math.max(kart.boostLeft, half + (full - half) * (kart.driftCharge - 0.5) * 2);
    }
    kart.driftDir = 0;
    kart.driftCharge = 0;
  }

  let yaw: number;
  if (kart.driftDir !== 0) {
    const lean = (steer * kart.driftDir + 1) / 2; // 0 steering out, 1 steering in
    const [wide, tight] = FEEL.driftTurn;
    yaw = kart.driftDir * (wide + (tight - wide) * lean);
    kart.driftCharge = Math.min(1, kart.driftCharge + (DT / FEEL.chargeTime) * (0.5 + 0.5 * lean));
  } else {
    yaw = steer * Math.min(FEEL.gripTurn, kart.speed * FEEL.tightest);
  }
  const slip = -kart.driftDir * FEEL.driftSlip;
  kart.slip += (slip - kart.slip) * Math.min(1, DT * 9);
  kart.heading = wrapAngle(kart.heading - yaw * DT);

  const boosting = kart.boostLeft > 0;
  let target = boosting ? FEEL.boostSpeed : FEEL.topSpeed;
  if (kart.driftDir !== 0) target *= FEEL.driftDrag;
  if (onVerge && !boosting) target = Math.min(target, FEEL.vergeSpeed);
  if (input.brake) target = 0;
  const rate =
    kart.speed < target
      ? boosting
        ? FEEL.boostAccel
        : FEEL.accel
      : input.brake
        ? FEEL.brake
        : FEEL.coast;
  const gap = target - kart.speed;
  kart.speed += Math.sign(gap) * Math.min(Math.abs(gap), rate * DT);
  kart.boostLeft = Math.max(0, kart.boostLeft - DT);

  kart.x += cos(kart.heading) * kart.speed * DT;
  kart.y += sin(kart.heading) * kart.speed * DT;
  scrape(kart, road);
  kart.s = road.locate(kart.x, kart.y, kart.s).s;
}

/** Barriers: slide along them and lose a little speed, never stop dead. */
function scrape(kart: SimKart, road: Road): void {
  const spot = road.locate(kart.x, kart.y, kart.s);
  const here = road.at(spot.s);
  const limit = here.width / 2 + FEEL.vergeWidth - FEEL.kartHalfWidth;
  if (Math.abs(spot.lateral) <= limit) return;
  const side = Math.sign(spot.lateral);
  const held = road.beside(spot.s, side * limit);
  kart.x = held.x;
  kart.y = held.y;
  const into = wrapAngle(kart.heading - here.heading) * side; // above 0: driving into it
  if (into <= 0) return;
  kart.heading = wrapAngle(kart.heading - side * into * 0.35);
  kart.speed *= 1 - Math.min(0.35, into * 0.35);
  if (into > 0.25) {
    kart.driftDir = 0;
    kart.driftCharge = 0;
  }
}

function passGates(kart: SimKart, road: Road, tick: number): void {
  const { gates } = road.course;
  while (kart.nextGate < gates.length && kart.s >= gates[kart.nextGate]!) {
    kart.nextGate++;
    if (kart.nextGate === 1) kart.lap = 1;
    if (kart.nextGate === gates.length) kart.finishTick = tick;
  }
}

/** Follow a scent line for most of its length and still be on it at the end. */
function sniff(kart: SimKart, road: Road, tick: number, hotScents: readonly HotScent[]): number[] {
  const lit: number[] = [];
  road.course.scentLines.forEach((line, i) => {
    const [startX, startY] = line.path[0]!;
    const [endX, endY] = line.path[line.path.length - 1]!;
    const start = road.locate(startX, startY).s;
    const end = road.locate(endX, endY).s;
    const followed = kart.scent[i]!;
    if (kart.s < start || followed < 0) return;
    const off = Math.min(...line.path.map(([x, y]) => length(x - kart.x, y - kart.y)));
    const on = off <= line.width / 2;
    const total = on ? followed + kart.speed * DT : followed;
    kart.scent[i] = total;
    if (kart.s < end) return;
    if (on && total >= (end - start) * FEEL.scentShare) {
      const hot = hotScents.some((h) => h.line === i && h.by !== kart.id && h.untilTick > tick);
      kart.boostLeft = Math.max(kart.boostLeft, hot ? FEEL.hotScentBoost : FEEL.scentBoost);
      lit.push(i);
    }
    kart.scent[i] = -1; // one go per lap
  });
  return lit;
}

/** After the flag the dog brings it to a stop in the run-off. */
function pullUp(road: Road, kart: SimKart): Controls {
  return { ...followRoad(road, kart, 0), brake: road.length - kart.s < 30 };
}
