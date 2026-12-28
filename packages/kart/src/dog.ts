import { type Controls, followRoad, type SimKart } from "./kart";
import type { Road } from "./road";

/** The dog takes the wheel: it follows the road, and its nose where there is a scent. */
export function dogDrives(road: Road, kart: SimKart): Controls {
  const ahead = kart.s + 3 + kart.speed * 0.3;
  let lane = 0;
  for (const { spots } of road.scents) {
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
