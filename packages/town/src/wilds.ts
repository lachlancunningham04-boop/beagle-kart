// The ground nobody mows: undergrowth in the woods, scrub on the empty blocks, long grass on the
// plains, and rows of whatever the farms grow. It comes in thickets with clearings between them,
// and only near the lap, where somebody will see it.

import type { Growing } from "./environment";
import { Mask } from "./mask";
import type { Painting } from "./paint";
import { within, type Site } from "./site";
import { paved, widthOf } from "./streets";
import type { Building, Point } from "./types";

export const WOODS = /^(land:(wood|forest)|land_cover:(forest|mangrove))$/;
const SHRUBS = /^(land:(scrub|heath|grassland|fell|tundra)|land_cover:(shrub|grass|barren|moss)|land_use:(nature_reserve|national_park|brownfield|greenfield|meadow))$/;
const KEPT = /^(land_use:(park|golf_course|cemetery|recreation_ground|garden|playground|school|pitch|track|fairway|green|tee|bunker|grass|religious|railway|pedestrian|plant_nursery|flowerbed|industrial|commercial|retail|landfill|construction)|land:(beach|sand|bare_rock|scree|riverbed)|water:.*)$/;
const FARMS = /^(land_use:(farmland|orchard|vineyard)|land_cover:crop)$/;
const VIEW = 85; // metres from the lap
const PLANTS = 1700;
const CROPS = 700;
const TALL = /gum|mulga|wattle|banksia|cactus|olive|birch|fir|bare|treefern|banana|rainforest|bottlebrush/; // needs room to itself

type Put = (what: string, x: number, y: number, turn?: number, scale?: number, tint?: number) => void;

export function wilds(site: Site, kinds: Growing, buildings: Building[], { ground, gardens }: Painting, put: Put): void {
  const { survey, box, dice, taken } = site;
  const { facts, environment } = survey;
  const mask = (words: RegExp) => {
    const m = new Mask(box, 3);
    for (const a of facts.areas) if (words.test(a.kind)) m.fill(a.rings);
    return m;
  };
  const [woods, shrubs, kept, farms, homes] = [mask(WOODS), mask(SHRUBS), mask(KEPT), mask(FARMS), mask(/^land_use:residential$/)];
  // Somebody's garden, or near enough to it that they'd mow it.
  const lived = new Mask(box, 2);
  for (const b of buildings) for (const [x, y, w, d] of b.parts) lived.disc(x, y, Math.hypot(w, d) / 2 + (b.kind === "shed" ? 3 : 8));
  const hard = new Mask(box, 1);
  for (const s of ground) if (s.paint !== "park" && s.paint !== "lawn") "fill" in s ? hard.fill(s.fill) : within(s.line as Point[], box).forEach((run) => hard.line(run, s.width));
  for (const w of facts.ways.filter(paved)) for (const run of within(w.line, box)) hard.line(run, widthOf(w) + 1);

  // Slow lumpy numbers from 0 to 1, for where it's thick and where it's thin.
  const [sx, sy] = [dice.roll() * 50, dice.roll() * 50];
  const thick = (x: number, y: number) => 0.5 + 0.28 * Math.sin((x + sx) / 9.5 + Math.sin((y + sy) / 13) * 1.6) + 0.22 * Math.sin((y + sy) / 7.3 + Math.sin((x - sx) / 11) * 1.4);

  const spots: Array<{ far: number; what: string; x: number; y: number; scale: number }> = [];
  const crowd = new Mask(box, 1);
  const plant = (x: number, y: number, what: string, far: number, scale = dice.between(0.7, 1.25)) => {
    const r = TALL.test(what) ? 1.4 : 0.7;
    if (far < 2.9 + r * scale || hard.near(x, y, r * 0.7) || taken.near(x, y, 0.4) || crowd.near(x, y, r) || !site.free(x, y, 0.8) || survey.seaward(x, y) > -2.5) return;
    crowd.disc(x, y, r * 0.8);
    spots.push({ far, what, x, y, scale });
  };
  const STEP = 2.7;
  for (let gy = box[1]; gy < box[3]; gy += STEP) {
    for (let gx = box[0]; gx < box[2]; gx += STEP) {
      const [x, y] = [gx + dice.roll() * STEP, gy + dice.roll() * STEP];
      const roll = dice.roll();
      const { gap: far } = site.gap(x, y);
      if (far > VIEW || far < 3) continue;
      const wood = woods.at(x, y);
      if (lived.at(x, y) || gardens.at(x, y) || (kept.at(x, y) && !wood)) continue;
      const dense = thick(x, y);
      // Fewer of them further back, where they'd only be hidden by the ones in front.
      const back = far > 45 ? 0.45 : 1;
      if (wood) {
        if (roll < (0.35 + dense * 0.6) * back) plant(x, y, dice.pick(kinds.under), far);
      } else if (farms.at(x, y) && kinds.crop) {
        continue;
      } else if (shrubs.at(x, y) || /outback|desert/.test(environment)) {
        if (dense > 0.52 && roll < 0.55 * back) plant(x, y, dice.pick(kinds.scrub), far);
        else if (roll < 0.34 * back) plant(x, y, dice.pick(kinds.plain), far, dice.between(0.8, 1.4));
      } else if (dense > (homes.at(x, y) ? 0.6 : 0.5) && roll < 0.6 * back) plant(x, y, dense > 0.68 ? dice.pick(kinds.scrub) : dice.pick([...kinds.plain, ...kinds.under]), far);
    }
  }
  spots.sort((a, b) => a.far - b.far);
  for (const { what, x, y, scale } of spots.slice(0, PLANTS)) {
    put(what, x, y, dice.roll() * 6.28, scale, dice.between(0.86, 1.16));
    if (TALL.test(what)) taken.disc(x, y, 0.6);
  }

  if (kinds.crop) farm(site, kinds.crop, (x, y) => farms.at(x, y) && !woods.at(x, y) && !lived.at(x, y) && !hard.near(x, y, 1.5) && !taken.near(x, y, 0.8) && survey.seaward(x, y) < -4, put);
}

/** Rows, all one way, 2.4 m of it to a piece. */
function farm(site: Site, crop: string, grows: (x: number, y: number) => boolean, put: Put): void {
  const { box, dice, road, start } = site;
  const turn = road.at(start).heading; // square to something, as paddocks are
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const [mx, my] = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
  const reach = Math.hypot(box[2] - box[0], box[3] - box[1]) / 2;
  const apart = crop === "vines" ? 3.4 : 2.3;
  const spots: Array<{ x: number; y: number; far: number }> = [];
  for (let v = -reach; v < reach; v += apart) {
    for (let u = -reach; u < reach; u += 2.4) {
      const [x, y] = [mx + u * c - v * s, my + u * s + v * c];
      if (x < box[0] || y < box[1] || x > box[2] || y > box[3]) continue;
      if (!grows(x, y)) continue; // far quicker to ask than how far off the lap is
      const { gap: far } = site.gap(x, y);
      if (far > 5 && far < 140) spots.push({ x, y, far });
    }
  }
  spots.sort((a, b) => a.far - b.far);
  for (const { x, y } of spots.slice(0, CROPS)) put(crop, x, y, turn + (dice.roll() < 0.5 ? Math.PI : 0), dice.between(0.9, 1.1), dice.between(0.92, 1.1));
}
