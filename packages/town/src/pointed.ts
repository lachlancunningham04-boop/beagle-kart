// Which real thing one of a town's landmarks is. A town only keeps the model and where it stands,
// and plenty of them share a model, so it's worked out from which one is over that way.

import { figure, titleOf } from "./bigthings";
import { Flat } from "./geo";
import { LANDMARKS, known, type Famed } from "./icons";
import type { TownFile } from "./types";

const CLOSE = 60; // metres. They get moved a little to keep them off the road
const FURTHEST = 25_000;
const SWING = 0.45; // radians. One on the skyline is lined up from the middle of the lap, not the middle of the town

/** The same one has the same id whichever town it's seen from. A town's own big thing is only ever that town's. */
export function pointedAt(where: TownFile["where"], town: string, [what, x, y]: NonNullable<TownFile["landmarks"]>[number]): { id: string; name: string } {
  if (Object.hasOwn(LANDMARKS, what)) return { id: what, name: known(what as Famed).name };
  const as = figure(what);
  const flat = new Flat(...where);
  let best: [id: Famed, off: number] | null = null;
  for (const id of Object.keys(LANDMARKS) as Famed[]) {
    const one = known(id);
    if (!one.as || !as) continue;
    const [a, b] = flat.xy(one.at[1], one.at[0]);
    if (Math.hypot(a, b) > FURTHEST) continue;
    if (one.name === titleOf(as)) return { id, name: one.name }; // Coffs Harbour's only got the one Big Banana
    if (!one.as.startsWith(`${as.model}${as.look}`)) continue; // what it stands on is different on the skyline
    const turn = Math.atan2(a * y - b * x, a * x + b * y);
    const off = Math.hypot(a - x, b - y) < CLOSE ? -1 : Math.hypot(a, b) > 1500 ? Math.abs(turn) : Infinity;
    if (off < SWING && (!best || off < best[1])) best = [id, off];
  }
  if (best) return { id: best[0], name: known(best[0]).name };
  return { id: `${as?.model ?? what} ${town.toLowerCase()}`, name: as ? titleOf(as) : "" };
}
