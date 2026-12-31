import type { RaceState } from "@beagle/protocol";
import { perils } from "./fork";
import { type Controls, FEEL, followRoad, NO_INPUT, type SimKart, STEP_HZ } from "./kart";
import { atan2, cos, sin, wrapAngle } from "./math";
import { progress } from "./race";
import { roll } from "./rng";
import type { Ring, Road, Way } from "./road";

const WORTH_IT = 1.45; // how much further a dog will go for a change

/** The five who fill empty places, and how each of them drives. */
export interface Bot {
  name: string;
  pace: number; // share of top speed it keeps to
  lane: number; // -1 .. 1, where on the road it likes to be
  nose: boolean; // follows scents
  start: number; // seconds of wheelspin on the grid
  itches: number; // seconds it holds on to things, about
}
export const BOTS: readonly Bot[] = [
  { name: "Otto", pace: 0.96, lane: 0, nose: true, start: 1.5, itches: 3 },
  { name: "Zali", pace: 0.95, lane: 0.5, nose: true, start: 1.2, itches: 6 },
  { name: "Pip", pace: 0.96, lane: -0.6, nose: false, start: 2.4, itches: 1 }, // always jumps the start
  { name: "Banjo", pace: 0.94, lane: 0.2, nose: true, start: 0.8, itches: 4 },
  { name: "Dot", pace: 0.91, lane: -0.3, nose: false, start: 0.5, itches: 8 },
];
export const botId = (bot: Bot) => `bot:${bot.name}`;
export const botOf = (id: string) => BOTS.find((b) => botId(b) === id) ?? null;

/** A bot at the wheel. It eases off when it's well in front of everybody who isn't one. */
export function botDrives(road: Road, race: RaceState, kart: SimKart, bot: Bot): Controls {
  if (race.phase === "countdown") return { ...NO_INPUT, drift: race.greenTick - race.tick < bot.start * STEP_HZ };
  const lane = Math.max(0, road.at(kart.s).width / 2 - 2) * bot.lane;
  const controls = dogDrives(road, kart, bot.nose ? null : lane, lane);
  const people = race.karts.filter((k) => !botOf(k.id) && k.outTick < 0 && k.finishTick < 0).map((k) => progress(road, k));
  const clear = people.length ? progress(road, kart) - Math.max(...people) : 0;
  const day = roll((race.seed + bot.name.charCodeAt(0) * 7919) >>> 0)[0]; // good days and bad ones
  const pace = FEEL.topSpeed * (bot.pace + (day - 0.5) * 0.07) * (clear > 90 ? 0.8 : clear > 35 ? 0.92 : 1);
  if (kart.boostLeft <= 0 && kart.speed > pace) controls.brake = true;
  // On the button for one tick, now and then.
  if (kart.item) controls.item = (race.tick + bot.name.charCodeAt(0) * 17) % Math.round(bot.itches * STEP_HZ) === 0;
  return controls;
}

/** The dog takes the wheel: it follows the road, and its nose where there is a scent. `only` keeps it to one lane. */
export function dogDrives(road: Road, kart: SimKart, only: number | null = null, usual = 0): Controls {
  const down = road.forks[kart.fork - 1] ?? road.forks.find((w, i) => {
    const along = road.between(w.from, kart.s);
    return along > -2 && along < w.apart[0] && fancies(kart, i, w.kind === "street" ? 2 : 3);
  });
  if (down) return { ...followRoad(down.road, { ...kart, s: down.inner(kart.s) }, dodge(down, kart)), drift: false };
  const ring = road.rings.find((r) => {
    const along = road.between(r.from, kart.s);
    return along > -18 && along < r.span + 2;
  });
  if (ring && lapOf(ring, kart)) return { ...followCircle(ring, kart), drift: false };
  if (ring && otherWay(road, ring, kart)) {
    const { detour } = ring;
    return followRoad(detour, { ...kart, s: detour.locate(kart.x, kart.y).s }, ring.turn * 0.8); // a bit wide, to miss the island
  }
  if (ring) return followRoad(road, kart, -ring.turn * 1.2);
  const ahead = kart.s + 3 + kart.speed * 0.3;
  let lane = only ?? usual;
  if (only !== null) return followRoad(road, kart, lane);
  for (const { spots, detour } of road.scents) {
    if (detour) continue;
    let nearest = 6; // metres along the road; further than this it has not smelt it yet
    for (const spot of spots) {
      const gap = Math.abs(road.between(ahead, spot.s));
      if (gap >= nearest) continue;
      nearest = gap;
      lane = spot.lateral;
    }
  }
  return followRoad(road, kart, lane);
}

/** Whether it's in the middle of a whole lap of one, for the massive boost. */
function lapOf(ring: Ring, kart: SimKart): boolean {
  if (kart.finishTick >= 0 || kart.round > 50) return false;
  return Math.sqrt((kart.x - ring.x) ** 2 + (kart.y - ring.y) ** 2) < ring.outer - 1 && mood(kart, 5) === 4;
}

/** Whether it'll go down a fork on this lap: about one time in `of`. */
const fancies = (kart: SimKart, i: number, of: number): boolean => kart.finishTick < 0 && mood({ ...kart, lap: kart.lap * 3 + i } as SimKart, of) === 0;

/** Where to be for the next thing to watch out for down there. Some days it forgets to look. */
function dodge(way: Way, kart: SimKart): number {
  if (mood(kart, 4) === 3) return 0;
  const along = way.inner(kart.s);
  const next = perils(way).find((p) => p.along > along - 1);
  return next && next.along - along < 24 ? -next.side * 1.7 : 0;
}

/** Round and round, holding a line half way out. */
function followCircle(ring: Ring, kart: SimKart): Controls {
  const ride = (ring.island + ring.outer) / 2 + 0.4;
  const at = atan2(kart.y - ring.y, kart.x - ring.x) + (ring.turn * (4 + kart.speed * 0.12)) / ride;
  const want = atan2(ring.y + sin(at) * ride - kart.y, ring.x + cos(at) * ride - kart.x);
  return { ...NO_INPUT, steer: Math.min(1, Math.max(-1, -wrapAngle(want - kart.heading) * 3.5)), brake: kart.speed > FEEL.gripMost * 0.85 * ride };
}

/** What it feels like doing on this lap: 0 up to `of`. */
const mood = (kart: SimKart, of: number) => [...kart.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, kart.lap * 7) % of;

/** Whether to go round a roundabout the long way. They split up a bit, or it'd be no fun to watch. */
function otherWay(road: Road, ring: Ring, kart: SimKart): boolean {
  const round = Math.sqrt((kart.x - ring.x) ** 2 + (kart.y - ring.y) ** 2) < ring.outer;
  const along = road.between(ring.from, kart.s) / ring.span;
  if (round && along > 0.3) return road.detourAt(kart.x, kart.y, kart.s) !== null; // too late to change its mind
  if (ring.detour.length - 40 > ring.span * WORTH_IT) return false;
  const pick = [...kart.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, kart.lap * 7 + road.rings.indexOf(ring) * 3);
  return pick % 5 < 2;
}
