// From one lap and the facts to a finished town. No machine learning, no 3D and no looking
// anything up: the same facts and the same lap always come out as the same file.

import { putBuildings } from "./buildings";
import { calm } from "./calming";
import { winterOf } from "./environment";
import { Dice, holds, makeGrid, round } from "./geo";
import { dress, grow, piersOf } from "./growth";
import { lay } from "./infrastructure";
import type { Lap } from "./lap";
import { Names } from "./names";
import { lanesOf, paintTown, surfacesOf } from "./paint";
import { regionFile } from "./regions";
import { shores } from "./shore";
import { Site } from "./site";
import { EDGE, type Survey } from "./survey";
import type { TownFile } from "./types";

export function planTown(survey: Survey, lap: Lap): TownFile {
  const region = regionFile(survey.facts.where);
  const site = new Site(survey, lap);
  const names = new Names(new Dice(site.dice.roll() * 2 ** 31));
  const laid = lay(site);
  const bumps = calm(site, laid);
  const buildings = putBuildings(site, names, laid.stations);
  const edge = shores(site);
  const painting = paintTown(site, buildings, edge, laid);
  const things = grow(site, buildings, painting, edge, laid);
  return {
    version: 1,
    course: lap.course,
    where: survey.facts.where,
    environment: survey.environment,
    winter: winterOf(survey.facts),
    ...(region && { region }),
    surfaces: surfacesOf(site),
    lanes: lanesOf(site),
    bumps,
    box: site.box,
    road: site.heights,
    near: site.near,
    far: site.far,
    shore: survey.sea ? { near: makeGrid(site.box, 5, survey.seaward), far: makeGrid([-EDGE, -EDGE, EDGE, EDGE], 40, survey.seaward) } : null,
    cover: painting.cover,
    ground: painting.ground,
    buildings,
    things,
    lines: laid.lines,
    piers: piersOf(site),
    rocks: edge.stone,
    ...dress(site, buildings, laid),
    names: names.list,
    ...(survey.facts.famous?.length && { famous: survey.facts.famous.filter(({ at }) => holds(site.box, ...at)).slice(0, 14).map(({ name, at }): [string, number, number] => [name, round(at[0]), round(at[1])]) }),
    marks: lap.marks,
    credits: survey.facts.credits,
  };
}
