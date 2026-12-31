import { height, hopping } from "./air";
import { aside, choose, storey } from "./fork";
import { FEEL, type SimKart, scrape } from "./kart";
import { cos, sin, wrapAngle } from "./math";
import type { Road } from "./road";

const WIDE = FEEL.kartHalfWidth * 2;
const NEAR = FEEL.kartLength ** 2 + WIDE ** 2;

/**
 * Karts touching: they are pushed apart and lose a little speed, never stopped or spun, so
 * two phones that disagree by a few milliseconds still tell the same story. Changes the
 * karts it is given. With `mine`, only that kart's bumps are worked out.
 */
export function bump(road: Road, karts: SimKart[], mine?: string): void {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i]!;
      const b = karts[j]!;
      if (a.outTick >= 0 || b.outTick >= 0) continue;
      if (storey(road, a) !== storey(road, b)) continue; // one of them is underneath
      if (hopping(a) || hopping(b) || Math.abs(height(a) - height(b)) > 0.7) continue; // over the top
      if (mine === undefined || a.id === mine || b.id === mine) touch(road, a, b);
    }
  }
}

function touch(road: Road, a: SimKart, b: SimKart): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx * dx + dy * dy > NEAR) return;
  const facing = a.heading + wrapAngle(b.heading - a.heading) / 2;
  const c = cos(facing);
  const s = sin(facing);
  const along = dx * c + dy * s; // above 0: b is in front
  const across = dy * c - dx * s; // above 0: b is on the left
  const deepAlong = FEEL.kartLength - Math.abs(along);
  const deepAcross = WIDE - Math.abs(across);
  if (deepAlong <= 0 || deepAcross <= 0) return;

  const side = across >= 0 ? 1 : -1;
  if (deepAlong / FEEL.kartLength < deepAcross / WIDE) {
    // From behind: a shove forwards, and enough sideways to slip past.
    const [back, front] = along >= 0 ? [a, b] : [b, a];
    part(a, b, c, s, (deepAlong / 2) * (along >= 0 ? 1 : -1), 0.03 * side);
    const closing = Math.max(0, back.speed - front.speed);
    back.speed -= Math.min(closing, back.speed * FEEL.bumpSlow);
    front.speed += Math.min(closing / 2, front.speed * FEEL.bumpSlow);
  } else {
    // Side by side: lean each away, only as hard as they were steering in.
    part(a, b, c, s, 0, (deepAcross / 2) * side);
    const into = Math.max(0, wrapAngle(a.heading - b.heading) * side);
    const turn = Math.min(FEEL.bumpTurn, into / 2) * side;
    a.heading = wrapAngle(a.heading - turn);
    b.heading = wrapAngle(b.heading + turn);
    const slow = 1 - Math.min(FEEL.bumpSlow, into * 0.12);
    a.speed *= slow;
    b.speed *= slow;
  }
  for (const kart of [a, b]) {
    aside(kart, road, (on) => scrape(kart, on));
    choose(kart, road);
  }
}

/** Move two karts apart by the same amount each, along and across the way they face. */
function part(a: SimKart, b: SimKart, c: number, s: number, along: number, across: number): void {
  const x = along * c - across * s;
  const y = along * s + across * c;
  a.x -= x;
  a.y -= y;
  b.x += x;
  b.y += y;
}
