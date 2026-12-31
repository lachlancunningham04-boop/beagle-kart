import type { HotScent, InputPacket, KartState } from "@beagle/protocol";
import { jump } from "./air";
import { aside, choose } from "./fork";
import { atan2, cos, length, sin, wrapAngle } from "./math";
import type { Road } from "./road";

export const STEP_HZ = 60;
export const DT = 1 / STEP_HZ;

/** Handling numbers. The plan's 20 m/s felt like walking the dog, so it is 27, and 33 on a boost. */
export const FEEL = {
  topSpeed: 27,
  boostSpeed: 33,
  accel: 16,
  boostAccel: 32,
  brake: 34,
  coast: 13,
  vergeSpeed: 16,
  gripTurn: 1.55, // most yaw at speed, rad/s
  tightest: 1 / 7, // most curvature at a crawl, 1/m
  driftMinSpeed: 13,
  driftTurn: [0.42, 1.8] as const, // yaw range while sliding: steering out .. steering in
  gripMost: 2.7, // and on a road that bends tighter than that, like a roundabout, up to this
  driftMost: 3.4,
  insideRoom: 3, // metres from the inside rail where a slide starts to ease off
  insideSight: 0.35, // and how many seconds ahead that looks
  insideTurn: 0.4, // share of the road's own bend it still turns when it's right there
  lift: 0.95, // share of all that turn it will lift off to stay inside of, down to no less than
  liftTo: 17,
  bite: [1.12, 1.35] as const, // how much more than the road's own bend you get there: driving .. sliding
  driftSlip: 0.42,
  driftDrag: 0.93, // share of top speed kept while sliding
  chargeTime: 0.8, // seconds of sliding to a full charge
  driftBoost: [0.5, 1.3] as const, // seconds of boost: half charge .. full charge
  scentBoost: 2.5,
  hotScentBoost: 3.0,
  hotFor: 3,
  scentShare: 0.75, // how much of a line must be followed to earn its boost
  vergeWidth: 1.2,
  kartHalfWidth: 0.8,
  kartLength: 2.7,
  revBest: [1.3, 1.95] as const, // seconds of drift held on the grid for the best start: press it just after the 2 shows
  revLeast: 0.3,
  startBoost: [0.5, 1.4] as const, // worst .. best
  spluttering: 0.7, // seconds going nowhere, if it was held too long
  dashBoost: 0.9,
  zoomies: 2,
  tailFar: 10, // metres behind someone that still counts as on their tail
  tailWide: 1.5,
  tailTime: 1.4, // seconds there for a slingshot
  tailBoost: 0.9,
  dizzyFor: 2.6, // the first bit of it spinning, the rest safe
  spinFor: 1,
  spinSpeed: 9,
  coneFor: 12,
  bumpSlow: 0.08, // most speed a bump can take, as a share
  bumpTurn: 0.05, // most a bump can turn you, rad
  roughSpeed: 21, // off the side of a dirt track, where there's no fence
  gravity: 20,
  jumpFrom: 11, // any slower and it only rolls over a hump
  jumpFor: [0.36, 0.72] as const, // seconds in the air: at that speed .. at top speed
  airTurn: 0.55, // share of the steering that still works up there
  thin: 8.6, // metres of road with no room to get past anybody
  closeFar: 7, // metres behind someone that counts as stuck there
  closeWide: 1.9,
  closeFor: 2, // seconds of that before it goes over the top
  hopFor: 1,
  hopSpeed: 11, // faster than whoever it's going over
  turboSpeed: 42, // after going right round a roundabout
  turboFor: [4, 6.5] as const,
  longWay: 2, // seconds of boost for going round the long side
};

export type Controls = Omit<InputPacket, "tick">;

export const NO_INPUT: Controls = { steer: 0, brake: false, drift: false, item: false };

/** Everything step() needs to remember about a kart. Copy it and you can rewind to it. */
export type SimKart = KartState;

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
    rev: 0,
    tail: 0,
    item: null,
    bags: 0,
    dizzy: 0,
    cone: 0,
    outTick: -1,
    air: 0,
    leap: 0,
    close: 0,
    round: 0,
    turbo: 0,
    fork: 0,
    scent: road.course.scentLines.map(() => 0),
  };
}

/** Sitting on the grid: hold drift to get the wheels going before green. */
export function rev(kart: SimKart, input: Controls, green: boolean): SimKart {
  const spun = input.drift ? kart.rev + DT : 0;
  if (!green) return { ...kart, rev: spun };
  const [from, to] = FEEL.revBest;
  const [least, most] = FEEL.startBoost;
  if (spun > to) return { ...kart, rev: -FEEL.spluttering };
  if (spun < FEEL.revLeast) return { ...kart, rev: 0 };
  const good = Math.min(1, (spun - FEEL.revLeast) / (from - FEEL.revLeast));
  return { ...kart, rev: 0, boostLeft: least + (most - least) * good };
}

/** Whether it's still going round in circles from being hit. */
export const spinning = (kart: SimKart) => kart.dizzy > FEEL.dizzyFor - FEEL.spinFor;

/**
 * Advance one kart by one fixed step. The kart passed in is left untouched. A finished kart
 * ignores `input`: the dog pulls up after a sprint, and takes a lap of honour on a loop.
 */
export function step(
  before: SimKart,
  input: Controls,
  road: Road,
  tick: number,
  hotScents: readonly HotScent[] = [],
): StepResult {
  const kart: SimKart = { ...before, scent: [...before.scent] };
  const done = kart.finishTick >= 0;
  aside(kart, road, (on) => drive(kart, done ? afterFlag(on, kart) : input, on, done));
  choose(kart, road);
  if (done) return { kart, lit: [] };
  passGates(kart, road, before.s, tick);
  return { kart, lit: sniff(kart, road, tick, hotScents) };
}

/** Steer towards a lane on the road ahead, slowing for bends too tight to take flat out. */
export function followRoad(road: Road, kart: KartState, lateral: number): Controls {
  // Look too far round a tight one and you'd cut straight across the inside of it.
  const aim = road.beside(kart.s + Math.max(6, Math.min(5 + kart.speed * 0.35, 1.1 / Math.max(1e-3, curve(road, kart.s)))), lateral);
  const want = atan2(aim.y - kart.y, aim.x - kart.x);
  const steer = Math.min(1, Math.max(-1, -wrapAngle(want - kart.heading) * 3.5));
  return { steer, brake: kart.speed > cornering(road, kart), drift: false, item: false };
}

/** The speed a kart can carry now and still slow down in time for the road just ahead. */
function cornering(road: Road, kart: KartState): number {
  let most = Infinity;
  for (const away of [2, 7, 13]) {
    const from = kart.s + away;
    const bend = Math.abs(wrapAngle(road.at(from + 6).heading - road.at(from).heading)) / 6;
    const there = Math.max(8, (FEEL.gripTurn * 0.98) / Math.max(0.001, bend));
    most = Math.min(most, Math.sqrt(there * there + 1.5 * FEEL.brake * (away - 2)));
  }
  return most;
}

function drive(kart: SimKart, input: Controls, road: Road, done: boolean): void {
  // Input arrives over the network, so don't trust its range.
  const steer = Number.isFinite(input.steer) ? Math.min(1, Math.max(-1, input.steer)) : 0;
  const flying = kart.air > 0;
  const onVerge = !flying && road.gap(kart.x, kart.y, kart.s) > 0;
  if (spinning(kart)) input = NO_INPUT;

  // Drift: hold to slide, let go to spend the charge.
  if (kart.driftDir === 0) {
    if (input.drift && !flying && Math.abs(steer) > 0.25 && kart.speed > FEEL.driftMinSpeed && !done) {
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
  const need = kart.speed * bend(road, kart);
  if (kart.driftDir !== 0) {
    const lean = (steer * kart.driftDir + 1) / 2; // 0 steering out, 1 steering in
    const [wide, tight] = FEEL.driftTurn;
    const most = Math.max(tight, Math.min(FEEL.driftMost, need * FEEL.bite[1]));
    // About to reach the inside rail, it eases off, so holding on never puts you into it.
    const room = Math.max(0, Math.min(1, inside(road, kart) / FEEL.insideRoom));
    const enough = Math.min(most, need * FEEL.insideTurn);
    yaw = kart.driftDir * (wide + (enough + (most - enough) * room - wide) * lean);
    kart.driftCharge = Math.min(1, kart.driftCharge + (DT / FEEL.chargeTime) * (0.5 + 0.5 * lean));
  } else {
    const most = Math.max(FEEL.gripTurn, Math.min(FEEL.gripMost, need * FEEL.bite[0]));
    yaw = steer * Math.min(most, kart.speed * FEEL.tightest);
  }
  if (flying) yaw *= FEEL.airTurn;
  const slip = -kart.driftDir * FEEL.driftSlip;
  kart.slip += (slip - kart.slip) * Math.min(1, DT * 9);
  kart.heading = wrapAngle(kart.heading - yaw * DT);

  // Too fast for a bend this tight, and turning hard for it: the kart lifts off a bit by itself.
  const turning = kart.driftDir ? kart.driftDir * steer : Math.abs(steer);
  const most = kart.driftDir ? FEEL.driftMost : FEEL.gripMost;
  const hold = turning > 0.5 ? Math.max(FEEL.liftTo, (most * FEEL.lift) / Math.max(1e-3, need / Math.max(1, kart.speed))) : Infinity;
  engine(kart, input.brake, onVerge && (road.isSoft(kart.s) ? FEEL.roughSpeed : FEEL.vergeSpeed), hold);
  const { x, y, s } = kart;
  kart.x += cos(kart.heading) * kart.speed * DT;
  kart.y += sin(kart.heading) * kart.speed * DT;
  scrape(kart, road);
  kart.s = road.locate(kart.x, kart.y, kart.s).s;
  circle(kart, road, x, y);
  jump(kart, road, s);
}

const HAD_IT = 99;

/** Keeps count of how far round a roundabout it's been. The long side is worth a boost, and the whole way round a massive one. */
function circle(kart: SimKart, road: Road, x: number, y: number): void {
  const ring = road.rings.find((r) => length(kart.x - r.x, kart.y - r.y) < r.outer);
  if (ring) {
    if (kart.round === HAD_IT) return;
    kart.round += wrapAngle(atan2(kart.y - ring.y, kart.x - ring.x) - atan2(y - ring.y, x - ring.x));
    if (Math.abs(kart.round) < Math.PI * 1.9) return;
    // Enough to win back what the lap of it cost, and some more.
    const [least, most] = FEEL.turboFor;
    kart.turbo = Math.min(most, Math.max(least, (ring.island + ring.outer) * 0.36));
    kart.round = HAD_IT;
    return;
  }
  if (kart.round !== 0 && kart.round !== HAD_IT) {
    const last = road.rings.find((r) => length(kart.x - r.x, kart.y - r.y) < r.outer + 4);
    if (last && kart.round * last.turn < 0 && last.sweep < Math.PI * 0.85 && Math.abs(kart.round) > Math.PI * 0.8) kart.boostLeft = Math.max(kart.boostLeft, FEEL.longWay);
  }
  kart.round = 0;
}

/** Metres there'll be, a moment from now, between a sliding kart and the rail it's sliding round, or the island. */
function inside(road: Road, kart: SimKart): number {
  const [c, d] = [cos(kart.heading), sin(kart.heading)];
  for (const ring of road.rings) {
    const [x, y] = [ring.x - kart.x, ring.y - kart.y];
    const far = length(x, y);
    if (far >= ring.outer) continue;
    if ((c * y - d * x) * kart.driftDir > 0) return Infinity; // turning off, away from it
    return far - ring.island - FEEL.kartHalfWidth - (kart.speed * FEEL.insideSight * Math.max(0, c * x + d * y)) / Math.max(1, far);
  }
  const { s, lateral } = road.locate(kart.x, kart.y, kart.s);
  if (road.isOpen(s)) return Infinity; // it might be going down there
  const here = road.at(s);
  const into = -wrapAngle(kart.heading - here.heading) * kart.driftDir;
  return reach(road, s) + kart.driftDir * lateral - kart.speed * FEEL.insideSight * Math.max(0, sin(into));
}

/** How sharply the road turns about here, 1/m. On a roundabout it's the circle you're on, whichever way you go. */
function bend(road: Road, kart: SimKart): number {
  for (const { x, y, island, outer } of road.rings) {
    const far = length(kart.x - x, kart.y - y);
    if (far < outer + FEEL.vergeWidth) return 1 / Math.max(island + 1, Math.min(far, (island + outer) / 2));
  }
  return curve(road, kart.s);
}

/** The sharpest the middle of the road gets from just behind `s` to a bit past it, 1/m. */
function curve(road: Road, s: number): number {
  let most = 0;
  for (const ahead of [-2, 3, 8]) most = Math.max(most, Math.abs(wrapAngle(road.at(s + ahead + 3).heading - road.at(s + ahead - 3).heading)) / 6);
  return most;
}

/** Karts accelerate by themselves, so speed only depends on what they are doing. */
function engine(kart: SimKart, brake: boolean, rough: number | false, hold = Infinity): void {
  const boosting = kart.boostLeft > 0 || kart.turbo > 0;
  let target = kart.turbo > 0 ? FEEL.turboSpeed : boosting ? FEEL.boostSpeed : FEEL.topSpeed;
  if (kart.driftDir !== 0) target *= FEEL.driftDrag;
  if (rough && !boosting) target = Math.min(target, rough);
  target = Math.min(target, hold);
  if (spinning(kart)) target = Math.min(target, FEEL.spinSpeed);
  if (brake || kart.rev < 0) target = 0;
  const lifting = hold === target;
  const rate =
    kart.speed < target
      ? boosting
        ? FEEL.boostAccel
        : FEEL.accel
      : brake || lifting
        ? FEEL.brake
        : FEEL.coast;
  const gap = target - kart.speed;
  if (kart.air <= 0) kart.speed += Math.sign(gap) * Math.min(Math.abs(gap), rate * DT); // no wheels on the ground, no difference
  kart.air = Math.max(0, kart.air - DT);
  kart.boostLeft = Math.max(0, kart.boostLeft - DT);
  kart.turbo = Math.max(0, kart.turbo - DT);
  kart.dizzy = Math.max(0, kart.dizzy - DT);
  kart.cone = Math.max(0, kart.cone - DT);
  kart.rev = Math.min(0, kart.rev + DT);
}

/**
 * A rival's next step when all we know is where they were: they hold their line, straighten
 * up to the road and keep going. A phone uses this for everyone else.
 */
export function coast(before: SimKart, road: Road): SimKart {
  const way = road.forks[before.fork - 1];
  if (way) {
    const kart = coast({ ...before, s: way.inner(before.s) }, way.road);
    kart.s = way.outer(kart.s);
    choose(kart, road);
    return kart;
  }
  const detour = road.detourAt(before.x, before.y, before.s)?.detour;
  if (detour) {
    const kart = coast({ ...before, s: detour.locate(before.x, before.y).s }, detour);
    const { x, y } = road.wall(kart.x, kart.y, before.s, FEEL.kartHalfWidth) ?? kart; // off the island
    return { ...kart, x, y, s: road.locate(x, y, before.s).s };
  }
  const kart: SimKart = { ...before, scent: [...before.scent] };
  const spot = road.locate(kart.x, kart.y, kart.s);
  const here = road.at(spot.s);
  // Doing a whole lap of a roundabout, they're going backwards down the long side of it.
  const back = cos(kart.heading - here.heading) < 0 ? Math.PI : 0;
  const across = wrapAngle(kart.heading - here.heading);
  engine(kart, false, Math.abs(spot.lateral) > here.width / 2 && (road.isSoft(spot.s) ? FEEL.roughSpeed : FEEL.vergeSpeed));
  const limit = reach(road, spot.s);
  const lateral = Math.min(limit, Math.max(-limit, spot.lateral + sin(across) * kart.speed * DT));
  // The inside of a bend is shorter than the middle of the road.
  const bend = wrapAngle(road.at(spot.s + 1).heading - road.at(spot.s - 1).heading) / 2;
  const s = spot.s + (cos(across) * kart.speed * DT) / Math.max(0.3, 1 - bend * lateral);
  const next = road.beside(s, lateral);
  kart.x = next.x;
  kart.y = next.y;
  kart.s = road.wrap(s);
  kart.heading = wrapAngle(next.heading + back + wrapAngle(across - back) * 0.96);
  jump(kart, road, before.s);
  return kart;
}

/** How far off the centreline a kart can get before it touches the barrier. */
const reach = (road: Road, s: number) => road.at(s).width / 2 + road.verge(s) - FEEL.kartHalfWidth;

/** Barriers: slide along them and lose a little speed, never stop dead. */
export function scrape(kart: SimKart, road: Road): void {
  const wall = road.wall(kart.x, kart.y, kart.s, FEEL.kartHalfWidth);
  if (!wall) return;
  kart.x = wall.x;
  kart.y = wall.y;
  let { heading, side } = wall;
  if (!side) {
    // A roundabout has no right way round, so it's whichever you're nearly doing already.
    side = wrapAngle(kart.heading - heading) < 0 ? 1 : -1;
    heading -= (side * Math.PI) / 2;
  }
  const into = wrapAngle(kart.heading - heading) * side; // above 0: driving into it
  if (into <= 0) return;
  kart.heading = wrapAngle(kart.heading - side * into * 0.35);
  kart.speed *= 1 - Math.min(0.35, into * 0.35);
  if (into > 0.25) {
    kart.driftDir = 0;
    kart.driftCharge = 0;
  }
}

/** Gates count when they are driven over forwards, so going backwards never scores a lap. */
function passGates(kart: SimKart, road: Road, from: number, tick: number): void {
  const { gates, closed, laps } = road.course;
  const moved = road.between(from, kart.s);
  for (let gate = gates[kart.nextGate]; gate !== undefined; gate = gates[kart.nextGate]) {
    const ahead = road.between(from, gate);
    if (ahead <= 0 || ahead > moved) return;
    const first = kart.nextGate === 0;
    const last = closed ? first && kart.lap === laps : kart.nextGate === gates.length - 1;
    // Part of a tick matters: karts side by side often cross in the same one.
    if (last) kart.finishTick = tick - Math.min(1, (moved - ahead) / Math.max(0.01, kart.speed * DT));
    if (last && closed) return;
    if (first) {
      kart.lap++;
      kart.scent.fill(0); // fresh scents every lap
    }
    kart.nextGate++;
    if (closed && kart.nextGate === gates.length) kart.nextGate = 0;
  }
}

/** Follow a scent line for most of its length and still be on it at the end. */
function sniff(kart: SimKart, road: Road, tick: number, hotScents: readonly HotScent[]): number[] {
  const lit: number[] = [];
  road.scents.forEach(({ start, end, width, path, needs }, i) => {
    const followed = kart.scent[i]!;
    if (kart.fork) return;
    if (kart.s < start || followed < 0) return;
    const off = Math.min(...path.map(([x, y]) => length(x - kart.x, y - kart.y)));
    const on = off <= width / 2;
    const total = on ? followed + kart.speed * DT : followed;
    kart.scent[i] = total;
    if (kart.s < end) return;
    if (on && total >= needs * FEEL.scentShare) {
      const hot = hotScents.some((h) => h.line === i && h.by !== kart.id && h.untilTick > tick);
      kart.boostLeft = Math.max(kart.boostLeft, hot ? FEEL.hotScentBoost : FEEL.scentBoost);
      lit.push(i);
    }
    kart.scent[i] = -1; // one go per lap
  });
  return lit;
}

/**
 * After the flag the dog takes over, on the side it came in on. A loop still has karts racing
 * on it, so there it keeps going round. A sprint has run-off to stop in.
 */
function afterFlag(road: Road, kart: SimKart): Controls {
  const { lateral } = road.locate(kart.x, kart.y, kart.s);
  const controls = followRoad(road, kart, Math.min(3, Math.max(-3, lateral)));
  return road.course.closed ? controls : { ...controls, brake: road.length - kart.s < 30 };
}
