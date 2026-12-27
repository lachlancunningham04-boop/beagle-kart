import { type Controls, followRoad, type SimKart } from "./kart";
import type { Road } from "./road";

/** The dog takes the wheel: it follows the road, and its nose where there is a scent. */
export function dogDrives(road: Road, kart: SimKart): Controls {
  const ahead = kart.s + 9;
  let lane = 0;
  for (const { path } of road.course.scentLines) {
    let nearest = 6; // metres along the road; further than this it has not smelt it yet
    for (const [x, y] of path) {
      const spot = road.locate(x, y, ahead);
      const gap = Math.abs(spot.s - ahead);
      if (gap >= nearest) continue;
      nearest = gap;
      lane = spot.lateral;
    }
  }
  return followRoad(road, kart, lane);
}
