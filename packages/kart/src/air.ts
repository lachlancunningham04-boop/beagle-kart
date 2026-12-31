// Getting off the ground: over humps and crossings, and over whoever's in front where there's no
// room to go round them. The road's flat as far as the race knows, so a jump is only a time.

import { aside, storey } from "./fork";
import { DT, FEEL, type SimKart } from "./kart";
import { cos, sin } from "./math";
import type { Road } from "./road";

/** Metres off the road. Up and down again over the length of the jump. */
export const height = ({ air, leap }: SimKart): number => (air > 0 ? (FEEL.gravity / 2) * air * (leap - air) : 0);

/** Whether it's going over the top of somebody. */
export const hopping = ({ air, leap }: SimKart): boolean => air > 0 && leap >= FEEL.hopFor;

/** Takes off if it went over a hump on this step. The faster, the further. Changes the kart. */
export function jump(kart: SimKart, road: Road, from: number): void {
  if (kart.air > 0 || kart.speed < FEEL.jumpFrom) return;
  const moved = road.between(from, kart.s);
  if (moved <= 0) return;
  for (const hump of road.course.humps ?? []) {
    const ahead = road.between(from, hump);
    if (ahead <= 0 || ahead > moved) continue;
    const [least, most] = FEEL.jumpFor;
    kart.air = kart.leap = least + (most - least) * Math.min(1, (kart.speed - FEEL.jumpFrom) / (FEEL.topSpeed - FEEL.jumpFrom));
    return;
  }
}

/** Whether two karts would have to squeeze to get past each other. */
export const thin = (road: Road, s: number): boolean => road.at(s).width < FEEL.thin;

/** Stuck behind somebody for long enough on a thin bit, it goes over the top of them. Changes the kart. */
export function hopOver(kart: SimKart, road: Road, others: readonly SimKart[]): void {
  if (kart.air > 0) return;
  const [c, s] = [cos(kart.heading), sin(kart.heading)];
  const stuck = kart.speed < 9 || !aside(kart, road, (on) => thin(on, kart.s)) ? undefined : others.find((o) => {
    if (o.id === kart.id || o.outTick >= 0 || o.air > 0 || storey(road, o) !== storey(road, kart)) return false;
    const [dx, dy] = [o.x - kart.x, o.y - kart.y];
    const ahead = dx * c + dy * s;
    return ahead > FEEL.kartLength * 0.5 && ahead < FEEL.closeFar && Math.abs(dy * c - dx * s) < FEEL.closeWide && cos(o.heading - kart.heading) > 0.6;
  });
  if (!stuck) kart.close = Math.max(0, kart.close - DT * 2);
  else if ((kart.close += DT) > FEEL.closeFor) {
    kart.close = 0;
    kart.air = kart.leap = FEEL.hopFor;
    kart.speed = Math.max(kart.speed, Math.min(FEEL.turboSpeed, stuck.speed + FEEL.hopSpeed));
  }
}
