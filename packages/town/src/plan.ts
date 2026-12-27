// From one lap and the facts to a finished town. No machine learning, no 3D and no looking
// anything up: the same facts and the same lap always come out as the same file.

import { putBuildings } from "./buildings";
import { Dice, makeGrid } from "./geo";
import { dress, grow, piersOf } from "./growth";
import type { Lap } from "./lap";
import { Names } from "./names";
import { paintTown, surfacesOf } from "./paint";
import { shores } from "./shore";
import { Site } from "./site";
import { EDGE, type Survey } from "./survey";
import type { TownFile } from "./types";

export function planTown(survey: Survey, lap: Lap): TownFile {
  const site = new Site(survey, lap);
  const names = new Names(new Dice(site.dice.roll() * 2 ** 31));
  const buildings = putBuildings(site, names);
  const edge = shores(site);
  const painting = paintTown(site, buildings, edge);
  const things = grow(site, buildings, painting, edge);
  return {
    version: 1,
    course: lap.course,
    where: survey.facts.where,
    environment: survey.environment,
    surfaces: surfacesOf(site),
    box: site.box,
    road: site.heights,
    near: site.near,
    far: site.far,
    shore: survey.sea ? { near: makeGrid(site.box, 5, survey.seaward), far: makeGrid([-EDGE, -EDGE, EDGE, EDGE], 40, survey.seaward) } : null,
    cover: painting.cover,
    ground: painting.ground,
    buildings,
    things,
    piers: piersOf(site),
    rocks: edge.stone,
    ...dress(site, buildings),
    names: names.list,
    marks: lap.marks,
    credits: survey.facts.credits,
  };
}
