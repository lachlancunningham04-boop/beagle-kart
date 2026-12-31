// From one lap and the facts to a finished town. No machine learning, no 3D and no looking
// anything up: the same facts and the same lap always come out as the same file.

import { withHumps } from "@beagle/protocol";
import { putBuildings } from "./buildings";
import { calm } from "./calming";
import { winterOf } from "./environment";
import { Dice, holds, makeGrid, round } from "./geo";
import { dress, grow, piersOf } from "./growth";
import { lay } from "./infrastructure";
import { LANDMARKS } from "./icons";
import { figure, titleOf } from "./bigthings";
import { famed, without } from "./landmarks";
import type { Lap } from "./lap";
import { Names } from "./names";
import { lanesOf, paintTown, surfacesOf } from "./paint";
import { regionFile } from "./regions";
import { shores } from "./shore";
import { Site } from "./site";
import { EDGE, type Survey } from "./survey";
import type { TownFile } from "./types";

export function planTown(all: Survey, lap: Lap): TownFile {
  const region = regionFile(all.facts.where);
  const bare = new Site(all, lap);
  const known = famed(bare);
  const survey = known.length ? without(all, known) : all;
  const site = known.length ? new Site(survey, lap) : bare;
  for (const { shapes } of known) for (const shape of shapes) site.solid.fill([shape]), site.taken.fill([shape]);
  const names = new Names(new Dice(site.dice.roll() * 2 ** 31), region?.path);
  const laid = lay(site);
  const bumps = calm(site, laid);
  const buildings = putBuildings(site, names, laid.stations);
  const edge = shores(site);
  const painting = paintTown(site, buildings, edge, laid);
  const { things, fences } = grow(site, buildings, painting, edge, laid);
  // The ones with a model come first, by the names people use for them.
  const ours = known.map(({ what, put: [model, x, y] }) => ({ name: what ? LANDMARKS[what].name : titleOf(figure(model)!), at: [x, y] as [number, number] }));
  const others = (survey.facts.famous ?? []).filter(({ at }) => !ours.some((o) => Math.hypot(o.at[0] - at[0], o.at[1] - at[1]) < 70));
  const signposts = [...ours, ...others].filter(({ at }, i) => (!i && ours.length) || holds(site.box, ...at)).slice(0, 14).map(({ name, at }): [string, number, number] => [name, round(at[0]), round(at[1])]);
  const { hills, ...dressing } = dress(site, buildings, laid);
  for (const arm of site.arms) if (arm.deep) arm.dig(site.road, site.up, site.ground); // last, so it's under everything
  const start = site.road.at(site.start);
  return {
    version: 1,
    course: withHumps(lap.course, bumps),
    sort: lap.sort,
    where: survey.facts.where,
    environment: survey.environment,
    winter: winterOf(survey.facts),
    ...(region && { region }),
    surfaces: surfacesOf(site),
    lanes: lanesOf(site),
    bumps,
    box: site.box,
    road: site.heights,
    ...(site.arms.length && { forks: site.arms.map((a) => a.heights) }),
    near: site.near,
    far: site.far,
    shore: survey.sea ? { near: makeGrid(site.box, 5, survey.seaward), far: makeGrid([-EDGE, -EDGE, EDGE, EDGE], 40, survey.seaward) } : null,
    cover: painting.cover,
    ground: painting.ground,
    buildings,
    things,
    fences,
    lines: laid.lines,
    piers: piersOf(site),
    rocks: edge.stone,
    ...dressing,
    // These are only there to fill the horizon, so none of them get to stand in front of what we came to see.
    hills: hills.filter(([x, y, size]) => !known.some(({ put: [, a, b] }) => {
      const [dx, dy] = [a - start.x, b - start.y];
      const off = Math.hypot(dx, dy);
      const on = ((x - start.x) * dx + (y - start.y) * dy) / off;
      return on > 0 && on < off && Math.abs((x - start.x) * dy - (y - start.y) * dx) / off < size + 60;
    })),
    names: names.list,
    ...(signposts.length && { famous: signposts }),
    ...(known.length && { landmarks: known.map(({ put }) => put) }),
    marks: lap.marks,
    credits: survey.facts.credits,
  };
}
