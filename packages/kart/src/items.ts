// Tails, snack bags and what comes out of them. Everything here goes by where the karts were
// on the last tick, so the order they're worked out in makes no difference.

import type { Item, Loose, RaceState } from "@beagle/protocol";
import { BAG_REACH, extras } from "./extras";
import { aside, storey } from "./fork";
import { type Controls, DT, FEEL, type SimKart, STEP_HZ, spinning } from "./kart";
import { cos, length, sin } from "./math";
import { progress } from "./race";
import type { Road } from "./road";
import { roll } from "./rng";

const BACK_IN = 4 * STEP_HZ; // before a bag is back
const BALL = { speed: 40, ticks: 5 * STEP_HZ, reach: 1.7, sees: 26, turns: 5 };
const MUD = { ticks: 25 * STEP_HZ, reach: 1.6 };
const MOST_LOOSE = 24;

/** What the bags hold, by seconds behind whoever's in front. The back of the pack gets the zoomies. */
const ODDS: Array<[behind: number, odds: Array<[Item, number]>]> = [
  [0.8, [["mud", 45], ["cone", 40], ["ball", 15]]],
  [3.5, [["ball", 40], ["zoomies", 27], ["mud", 20], ["cone", 13]]],
  [Infinity, [["zoomies", 62], ["ball", 30], ["cone", 8]]],
];

/** What a bag holds for this kart. The same kart, bag and gap always gets the same thing. */
export function rummage(seed: number, kart: SimKart, behind: number): Item {
  const mixed = [...kart.id].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, (seed + kart.bags * 7919) >>> 0);
  const { 1: odds } = ODDS.find(([most]) => behind < most)!;
  let left = roll(mixed)[0] * odds.reduce((n, [, share]) => n + share, 0);
  for (const [item, share] of odds) if ((left -= share) < 0) return item;
  return odds[0]![0];
}

/** Sit on a tail until the ears go flat, then pull out: that's a slingshot. Changes the kart. */
export function tail(kart: SimKart, road: Road, others: readonly SimKart[]): void {
  const [c, s] = [cos(kart.heading), sin(kart.heading)];
  const on = others.some((o) => {
    if (o.id === kart.id || o.outTick >= 0 || o.speed < 14 || storey(road, o) !== storey(road, kart)) return false;
    const [dx, dy] = [o.x - kart.x, o.y - kart.y];
    const ahead = dx * c + dy * s;
    return ahead > FEEL.kartLength * 0.8 && ahead < FEEL.tailFar && Math.abs(dy * c - dx * s) < FEEL.tailWide && cos(o.heading - kart.heading) > 0.8;
  });
  if (on && kart.speed > 14) kart.tail = Math.min(1, kart.tail + DT / FEEL.tailTime);
  else if (kart.tail >= 1) {
    kart.boostLeft = Math.max(kart.boostLeft, FEEL.tailBoost);
    kart.tail = 0;
  } else kart.tail = Math.max(0, kart.tail - DT * 2);
}

/** Something hit it. A cone takes one for you. */
export function hit(kart: SimKart): void {
  if (kart.dizzy > 0) return;
  if (kart.cone > 0) {
    kart.cone = 0;
    kart.dizzy = FEEL.dizzyFor - FEEL.spinFor; // safe for a moment, without the spin
    return;
  }
  kart.dizzy = FEEL.dizzyFor;
  kart.boostLeft = 0;
  kart.turbo = 0;
  kart.driftDir = 0;
  kart.driftCharge = 0;
  kart.tail = 0;
  kart.speed *= 0.6;
}

/** Bags, throwing things, and things finding somebody. `pressed` is who has the button down. */
export function scramble(road: Road, race: RaceState, pressed: ReadonlyMap<string, Controls>): void {
  const { tick } = race;
  const on = race.karts.filter((k) => k.outTick < 0 && k.finishTick < 0);
  const front = Math.max(...race.karts.filter((k) => k.outTick < 0).map((k) => progress(road, k)));

  race.loose = race.loose.filter((l) => l.untilTick > tick).map((l) => (l.kind === "ball" ? bounce(road, l, on) : l));
  for (const kart of on) {
    if (!kart.item || !pressed.get(kart.id)?.item || spinning(kart)) continue;
    use(road, race, kart, kart.item);
    kart.item = null;
  }

  // Nearest first, so two karts at one bag agree on who got it.
  extras(road).bags.forEach((bag, i) => {
    if ((race.bags[i] ?? 0) > tick) return;
    let [winner, nearest]: [SimKart | null, number] = [null, BAG_REACH];
    for (const kart of on) {
      if (storey(road, kart)) continue;
      const far = length(kart.x - bag.x, kart.y - bag.y);
      if (far < nearest) [winner, nearest] = [kart, far];
    }
    if (!winner) return;
    race.bags[i] = tick + BACK_IN;
    if (winner.item) return; // it's got its mouth full
    winner.bags++;
    winner.item = rummage(race.seed, winner, (front - progress(road, winner)) / FEEL.topSpeed);
  });

  race.loose = race.loose.filter((l) => {
    const reach = l.kind === "ball" ? BALL.reach : MUD.reach;
    const found = on.find((k) => k.air <= 0 && storey(road, k) === storey(road, l) && (k.id !== l.by || l.kind === "mud") && length(k.x - l.x, k.y - l.y) < reach + FEEL.kartHalfWidth * 0.4);
    if (found) hit(found);
    return !found;
  });
}

function use(road: Road, race: RaceState, kart: SimKart, item: Item): void {
  if (item === "zoomies") kart.boostLeft = Math.max(kart.boostLeft, FEEL.zoomies);
  else if (item === "cone") kart.cone = FEEL.coneFor;
  else {
    const away = item === "ball" ? 2.6 : -3.6; // one's thrown, the other's kicked out behind
    const [x, y] = [kart.x + cos(kart.heading) * away, kart.y + sin(kart.heading) * away];
    const { lateral } = aside(kart, road, (on) => on.locate(x, y, kart.s));
    race.loose.push({ kind: item, by: kart.id, x, y, s: kart.s, lateral, fork: kart.fork, untilTick: race.tick + (item === "ball" ? BALL : MUD).ticks });
    if (race.loose.length > MOST_LOOSE) race.loose.shift();
  }
}

/** A ball runs along the road, and leans towards whoever is next. */
function bounce(road: Road, ball: Loose, karts: readonly SimKart[]): Loose {
  const way = road.forks[ball.fork - 1];
  if (way) {
    const [from, down] = [way.inner(ball.s), karts.filter((k) => k.fork === ball.fork).map((k) => ({ ...k, s: way.inner(k.s), fork: 0 }))];
    const next = { ...bounce(way.road, { ...ball, s: from, fork: 0 }, down), fork: ball.fork };
    if (next.s < way.apart[1]) return { ...next, s: way.outer(next.s) };
    const { s, lateral } = road.locate(next.x, next.y, way.outer(next.s)); // out the other end
    return { ...next, s, lateral, fork: 0 };
  }
  const s = road.wrap(ball.s + BALL.speed * DT);
  let [aim, nearest] = [ball.lateral, BALL.sees];
  for (const kart of karts) {
    const ahead = road.between(ball.s, kart.s);
    if (kart.id === ball.by || kart.fork || ahead <= 0 || ahead >= nearest) continue;
    [aim, nearest] = [road.locate(kart.x, kart.y, kart.s).lateral, ahead];
  }
  const most = road.at(s).width / 2;
  const move = Math.min(BALL.turns * DT, Math.max(-BALL.turns * DT, aim - ball.lateral));
  const lateral = Math.min(most, Math.max(-most, ball.lateral + move));
  const { x, y } = road.beside(s, lateral);
  return { ...ball, s, lateral, x, y };
}
