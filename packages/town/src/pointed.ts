// Which real thing one of a town's landmarks is. A town only keeps the model and where it stands,
// and plenty of them share a model, so it's worked out from which one is over that way.

import { figure, titleOf } from "./bigthings";
import { Flat } from "./geo";
import { LANDMARKS, known, type Famed } from "./icons";
import type { TownFile } from "./types";

const CLOSE = 60; // metres. They get moved a little to keep them off the road
const FURTHEST = 25_000;
const SWING = 0.45; // radians. One on the skyline is lined up from the middle of the lap, not the middle of the town

export interface Pointed {
  id: string;
  name: string;
  moved?: boolean; // the real one's further out, and this one stands in for it by the track
}

/** The same one has the same id whichever town it's seen from. A town's own big thing is only ever that town's. */
export function pointedAt(where: TownFile["where"], town: string, [what, x, y]: NonNullable<TownFile["landmarks"]>[number]): Pointed {
  if (Object.hasOwn(LANDMARKS, what)) return { id: what, name: known(what as Famed).name };
  const as = figure(what);
  const flat = new Flat(...where);
  let best: [id: Famed, off: number] | null = null;
  for (const id of Object.keys(LANDMARKS) as Famed[]) {
    const one = known(id);
    if (!one.as || !as) continue;
    const [a, b] = flat.xy(one.at[1], one.at[0]);
    if (Math.hypot(a, b) > FURTHEST) continue;
    const turn = Math.atan2(a * y - b * x, a * x + b * y);
    const alike = one.as.startsWith(`${as.model}${as.look}`); // what it stands on is different on the skyline
    if (one.name.startsWith("The Big ") && figure(`${one.as}1`)?.model === as.model) {
      // Coffs Harbour's only got the one Big Banana, and Tamworth the one guitar
      const there = Math.hypot(a - x, b - y) < CLOSE || (alike && Math.hypot(a, b) > 1500 && Math.abs(turn) < SWING && Math.hypot(x, y) > 700);
      return { id, name: one.name, ...(!there && { moved: true }) };
    }
    if (!alike) continue;
    const off = Math.hypot(a - x, b - y) < CLOSE ? -1 : Math.hypot(a, b) > 1500 ? Math.abs(turn) : Infinity;
    if (off < SWING && (!best || off < best[1])) best = [id, off];
  }
  if (best) return { id: best[0], name: known(best[0]).name };
  return { id: `${as?.model ?? what} ${town.toLowerCase()}`, name: as ? titleOf(as) : "" };
}
