// A race on the server, drawn as if it were on this phone. Our own kart runs ahead on our own
// controls, so steering is instant. Each time the server speaks we rewind to what it says,
// replay the controls it has not used yet, and ease any difference away instead of jumping.

import { NO_INPUT, stepRace, wrapAngle, type Controls, type Road } from "@beagle/kart";
import type { InputPacket, KartState, RaceState } from "@beagle/protocol";
import type { RaceSource } from "./source";

const FIRST_LEAD = 10; // ticks ahead of the server to begin with
const SPARE = 2; // ticks our controls should arrive early by, at worst
const LOST = 15; // ticks out before we jump instead of nudging
const MOST_AHEAD = 90; // ticks to run on alone when the server goes quiet
const EASE = 0.87; // share of a correction still showing after each tick
const TOO_FAR = 6; // metres: past this, jump

interface Slip {
  x: number;
  y: number;
  heading: number;
}

export class LiveRace implements RaceSource {
  state: RaceState;
  pace = 1;
  /** For the hidden numbers panel. */
  readonly stats = { lead: 0, spare: 0, fix: 0 };

  private now: RaceState;
  private heard: RaceState;
  private news: RaceState | null = null;
  private readonly used = new Map<number, Controls>();
  private slips = new Map<string, Slip>();
  private spares: number[] = [];
  private trustFrom = 0; // ignore how early we are until controls sent after a jump arrive

  constructor(
    private readonly road: Road,
    readonly myId: string,
    first: RaceState,
    private readonly send: (input: InputPacket) => void,
  ) {
    this.heard = first;
    this.now = structuredClone(first);
    this.trustFrom = first.tick + FIRST_LEAD;
    this.run(this.trustFrom);
    this.state = this.now;
  }

  /** The race as the server last told it, for results nobody can argue with. */
  get official(): RaceState {
    return this.news ?? this.heard;
  }

  /** The newest word from the server. Used at the start of the next tick. */
  hear(state: RaceState): void {
    if (state.tick > (this.news ?? this.heard).tick) this.news = state;
  }

  step(controls: Controls): RaceState {
    if (this.news) this.settle(this.news);
    this.news = null;
    if (this.now.tick - this.heard.tick > MOST_AHEAD) return this.state;
    const tick = this.now.tick + 1;
    this.used.set(tick, controls);
    this.send({ tick, ...controls });
    this.run(tick);
    this.state = { ...this.now, karts: this.now.karts.map((kart) => this.eased(kart)) };
    return this.state;
  }

  private settle(news: RaceState): void {
    const until = Math.max(this.keepTime(news), news.tick);
    const shown = this.state.karts;
    this.heard = news;
    this.now = structuredClone(news);
    this.run(until);
    for (const tick of this.used.keys()) if (tick <= news.tick) this.used.delete(tick);

    this.slips = new Map();
    for (const kart of this.now.karts) {
      const was = shown.find((k) => k.id === kart.id);
      if (!was) continue;
      const slip = { x: was.x - kart.x, y: was.y - kart.y, heading: wrapAngle(was.heading - kart.heading) };
      const far = Math.hypot(slip.x, slip.y);
      if (kart.id === this.myId) this.stats.fix = Math.max(this.stats.fix * 0.98, far);
      if (far < TOO_FAR) this.slips.set(kart.id, slip);
    }
  }

  /** Run the race on to `tick` from here: us on our controls, rivals on our best guess. */
  private run(tick: number): void {
    while (this.now.tick < tick) {
      const mine = this.used.get(this.now.tick + 1) ?? NO_INPUT;
      stepRace(this.road, this.now, (kart) => (kart.id === this.myId ? mine : null), this.myId);
    }
  }

  /** Works out how early our controls are landing, and which tick we should be on. */
  private keepTime(news: RaceState): number {
    const { tick } = this.now;
    this.stats.lead = tick - news.tick;
    if (tick <= news.tick) return this.jump(news.tick + FIRST_LEAD);
    if (news.ackTick < this.trustFrom) return tick;
    this.spares = [...this.spares.slice(-19), news.ackTick - news.tick];
    const spare = Math.min(...this.spares);
    this.stats.spare = spare;
    const out = spare - SPARE;
    if (out < -LOST) return this.jump(tick - out);
    this.pace = Math.abs(out) <= 1 ? 1 : 1 - Math.min(0.1, Math.max(-0.1, out * 0.01));
    return tick;
  }

  private jump(tick: number): number {
    this.trustFrom = tick;
    this.spares = [];
    this.pace = 1;
    return tick;
  }

  private eased(kart: KartState): KartState {
    const slip = this.slips.get(kart.id);
    if (!slip) return kart;
    slip.x *= EASE;
    slip.y *= EASE;
    slip.heading *= EASE;
    return { ...kart, x: kart.x + slip.x, y: kart.y + slip.y, heading: kart.heading + slip.heading };
  }
}
