// STAND-IN, not the real kart. Track A's packages/kart replaces this at checkpoint 1.1;
// it exists so the world can be built and driven before then. The numbers are guesses
// tuned to the speeds in the plan (20 m/s, 24 m/s on a boost), nothing more.

import type { CourseFile, InputPacket, KartState, RaceState } from "@beagle/protocol";
import { Road, wrapAngle } from "../road";
import { TICK_HZ, type RaceSource } from "./source";

const DT = 1 / TICK_HZ;
const COUNTDOWN = 3.4; // seconds from start line to green

export const FEEL = {
  topSpeed: 20,
  boostSpeed: 24,
  accel: 11,
  boostAccel: 22,
  brake: 24,
  vergeSpeed: 12,
  gripTurn: 0.82, // most yaw at speed, rad/s
  tightest: 1 / 7, // most curvature at a crawl, 1/m
  driftMinSpeed: 10,
  driftTurn: [0.5, 1.45] as const, // yaw range while sliding: steering out .. steering in
  driftSlip: 0.42,
  driftDrag: 0.93, // share of top speed kept while sliding
  chargeTime: 0.95, // seconds of sliding to a full charge
  driftBoost: [0.5, 1.3] as const, // seconds of boost: half charge .. full charge
  scentBoost: 2.5,
  hotScentBoost: 3.0,
  hotFor: 3,
  kartHalfWidth: 0.8,
};

type Controls = Omit<InputPacket, "tick">;

export class StandinRace implements RaceSource {
  readonly myId = "me";
  readonly state: RaceState;
  private readonly road: Road;
  private readonly onScent: number[];

  constructor(private readonly course: CourseFile) {
    this.road = new Road(course);
    this.onScent = course.scentLines.map(() => 0);
    const [x, y, heading] = course.grid[0]!;
    this.state = {
      tick: 0,
      phase: "countdown",
      greenTick: Math.round(COUNTDOWN * TICK_HZ),
      ackTick: 0,
      hotScents: [],
      karts: [
        {
          id: this.myId,
          x,
          y,
          heading,
          slip: 0,
          speed: 0,
          driftDir: 0,
          driftCharge: 0,
          boostLeft: 0,
          s: this.road.locate(x, y).s,
          lap: 0,
          nextGate: 0,
          finishTick: -1,
          bot: false,
        },
      ],
    };
  }

  step(controls: Controls): RaceState {
    const race = this.state;
    race.tick++;
    race.ackTick = race.tick;
    race.hotScents = race.hotScents.filter((h) => h.untilTick > race.tick);
    if (race.tick < race.greenTick) return race;
    if (race.phase === "countdown") race.phase = "racing";
    const kart = race.karts[0]!;
    const done = kart.finishTick >= 0;
    this.drive(kart, done ? this.pullUp(kart) : controls, done);
    if (!done) {
      this.passGates(kart);
      this.sniff(kart);
      if (kart.finishTick >= 0) race.phase = "finished";
    }
    return race;
  }

  private drive(kart: KartState, controls: Controls, done: boolean): void {
    const steer = Math.min(1, Math.max(-1, controls.steer));
    const before = this.road.locate(kart.x, kart.y, kart.s);
    const onVerge = Math.abs(before.lateral) > this.road.at(before.s).width / 2;

    // Drift: hold to slide, let go to spend the charge.
    if (kart.driftDir === 0) {
      if (controls.drift && Math.abs(steer) > 0.25 && kart.speed > FEEL.driftMinSpeed && !done) {
        kart.driftDir = steer > 0 ? 1 : -1;
        kart.driftCharge = 0;
      }
    } else if (!controls.drift || kart.speed < FEEL.driftMinSpeed || done) {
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
    if (controls.brake) target = 0;
    const rate =
      kart.speed < target ? (boosting ? FEEL.boostAccel : FEEL.accel) : controls.brake ? FEEL.brake : 9;
    const gap = target - kart.speed;
    kart.speed += Math.sign(gap) * Math.min(Math.abs(gap), rate * DT);
    kart.boostLeft = Math.max(0, kart.boostLeft - DT);

    kart.x += Math.cos(kart.heading) * kart.speed * DT;
    kart.y += Math.sin(kart.heading) * kart.speed * DT;
    this.scrape(kart);
    kart.s = this.road.locate(kart.x, kart.y, kart.s).s;
  }

  /** Barriers: slide along them and lose a little speed, never stop dead. */
  private scrape(kart: KartState): void {
    const spot = this.road.locate(kart.x, kart.y, kart.s);
    const road = this.road.at(spot.s);
    const limit = road.width / 2 + 1.2 - FEEL.kartHalfWidth;
    if (Math.abs(spot.lateral) <= limit) return;
    const side = Math.sign(spot.lateral);
    const held = this.road.beside(spot.s, side * limit);
    kart.x = held.x;
    kart.y = held.y;
    const into = wrapAngle(kart.heading - road.heading) * side; // above 0: driving into it
    if (into > 0) {
      kart.heading = wrapAngle(kart.heading - side * into * 0.35);
      kart.speed *= 1 - Math.min(0.35, into * 0.35);
      if (into > 0.25) {
        kart.driftDir = 0;
        kart.driftCharge = 0;
      }
    }
  }

  private passGates(kart: KartState): void {
    const { gates, closed } = this.course;
    if (closed) throw new Error("the stand-in only races sprints");
    while (kart.nextGate < gates.length && kart.s >= gates[kart.nextGate]!) {
      kart.nextGate++;
      if (kart.nextGate === 1) kart.lap = 1;
      if (kart.nextGate === gates.length) kart.finishTick = this.state.tick;
    }
  }

  /** Follow a scent line for most of its length and still be on it at the end. */
  private sniff(kart: KartState): void {
    this.course.scentLines.forEach((line, i) => {
      const [startX, startY] = line.path[0]!;
      const [endX, endY] = line.path[line.path.length - 1]!;
      const start = this.road.locate(startX, startY).s;
      const end = this.road.locate(endX, endY).s;
      if (kart.s < start || this.onScent[i]! < 0) return;
      const off = Math.min(...line.path.map(([x, y]) => Math.hypot(x - kart.x, y - kart.y)));
      const on = off <= line.width / 2;
      if (on) this.onScent[i]! += kart.speed * DT;
      if (kart.s < end) return;
      if (on && this.onScent[i]! >= (end - start) * 0.75) {
        const hot = this.state.hotScents.some((h) => h.line === i && h.by !== kart.id);
        kart.boostLeft = Math.max(kart.boostLeft, hot ? FEEL.hotScentBoost : FEEL.scentBoost);
        this.state.hotScents.push({
          line: i,
          by: kart.id,
          untilTick: this.state.tick + FEEL.hotFor * TICK_HZ,
        });
      }
      this.onScent[i] = -1; // one go per lap
    });
  }

  /** After the flag the dog brings it to a stop in the run-off. */
  private pullUp(kart: KartState): Controls {
    const brake = this.road.length - kart.s < 30;
    return { ...followRoad(this.road, kart, 0), brake, drift: false };
  }
}

/** Steer towards a lane on the road ahead. Used after the flag and by the tests. */
export function followRoad(road: Road, kart: KartState, lateral: number): Controls {
  const aim = road.beside(kart.s + 5 + kart.speed * 0.35, lateral);
  const want = Math.atan2(aim.y - kart.y, aim.x - kart.x);
  const steer = Math.min(1, Math.max(-1, -wrapAngle(want - kart.heading) * 3.5));
  return { steer, brake: false, drift: false, item: false };
}
