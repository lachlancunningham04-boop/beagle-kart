import { type Controls, followRoad, type SimKart } from "./kart";
import type { Ring, Road } from "./road";

const WORTH_IT = 1.45; // how much further a dog will go for a change

/** The dog takes the wheel: it follows the road, and its nose where there is a scent. */
export function dogDrives(road: Road, kart: SimKart): Controls {
  const ring = road.rings.find((r) => {
    const along = road.between(r.from, kart.s);
    return along > -18 && along < r.span + 2;
  });
  if (ring && otherWay(road, ring, kart)) {
    const { detour } = ring;
    return followRoad(detour, { ...kart, s: detour.locate(kart.x, kart.y).s }, ring.turn * 0.8); // a bit wide, to miss the island
  }
  if (ring) return followRoad(road, kart, -ring.turn * 1.2);
  const ahead = kart.s + 3 + kart.speed * 0.3;
  let lane = 0;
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

/** Whether to go round a roundabout the long way. They split up a bit, or it'd be no fun to watch. */
function otherWay(road: Road, ring: Ring, kart: SimKart): boolean {
  const round = Math.sqrt((kart.x - ring.x) ** 2 + (kart.y - ring.y) ** 2) < ring.outer;
  const along = road.between(ring.from, kart.s) / ring.span;
  if (round && along > 0.3) return road.detourAt(kart.x, kart.y, kart.s) !== null; // too late to change its mind
  if (ring.detour.length - 40 > ring.span * WORTH_IT) return false;
  const pick = [...kart.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, kart.lap * 7 + road.rings.indexOf(ring) * 3);
  return pick % 5 < 2;
}
