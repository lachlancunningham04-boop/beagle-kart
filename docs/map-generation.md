# Map generation

How a town gets made today, and what is left to do. Update this in the same pull request as
the work. The why behind each choice is in `decisions.md`; the wider plan is stage 3 of
`../ROADMAP.md` and "Any town, ready for a full grid" in `planning/edition-3.md`.

## How it works now

Everything up to the finished file happens on one person's phone or laptop.

| Step | Where | What it does |
|---|---|---|
| 1. Gather | `packages/town/src/gather.ts` | Finds the town by name (Nominatim), then its busiest spot, streets and shops (OpenStreetMap through Overpass), building outlines and water (Overture), hills (Mapterhorn) and well known places (Wikidata, skipped after 9 s) |
| 2. Survey | `survey.ts`, `streets.ts`, `lap.ts` | Works out the climate, the region, the water and downtown, tries up to 2,800 laps and keeps the best four that are fair for eight karts (`packages/kart/src/fair.ts`). A town with fewer than four gets sprints as well, from one end of the road to the other |
| 3. Plan | `plan.ts` and the files it calls | Puts up buildings, paving, parking, plants, trains, bridges and signs round the lap that was picked. Gives a `TownFile` |
| 4. Keep | `apps/client/src/shelf.ts` | Saves the file in that browser |
| 5. Share | `apps/server/src/towns.ts` | Mates get the same file from the race server, which checks it first |
| 6. Draw | `apps/client/src/scene` | Only puts things where the file says |
| 7. Next town | `apps/client/src/next.ts`, `apps/server/src/room.ts` | From the lobby or the results, builds the best lap of another town in a worker while you race. With mates it joins the room's queue, one town each, and everyone moves there between races and keeps their seat |

Steps 2 and 3 took 1.85 s in the middle and 6.8 s at worst over 140 laps in 35 towns, on our
server. A zipped town is about 100 to 172 KB. Nobody has timed it on a phone.

What the plan puts in, besides the buildings themselves:

- **Footpaths** (`footpaths.ts`): the ones on the map, then one on each side of any other street with
  houses, with a kerb and a nature strip.
- **Homes** (`homes.ts`): a front fence that suits the region and the age of the house, and what's in the
  yard: letterbox, bins, washing, a car in the drive.
- **Plants** (`growth.ts`): chosen by climate and region, thick in woods, long grass on plains, rows in paddocks.
- **Shops** (`names.ts`): each sign has a trade (`sells`) and what's chalked on its board (`chalk`), in that
  state's words. The page draws the window (`scene/displays.ts`) and what's outside (`scene/wares.ts`) from the trade.
  A new kind of shop needs a line in `names.ts` and one in each of those two.
- **Which four laps** (`bestLaps` in `lap.ts`): the best one, then one for each thing the others haven't got, if
  the town has it: the beach, a bridge or tunnel, dirt, a landmark or two, lots of corners, long straights, hills.
  Two laps share at most about half their road, or two thirds when there's nothing else. `named` gives each
  its own name for the tile.
- **What sort of race it is** (`sort` in the file): the page dresses the race by it (`apps/client/src/scene/events.ts`): two
  colours, the arches, the usual time of day, the weather, and what people have left along the road. A new sort needs a line
  there and one in `apps/client/src/sorts.ts`. Older towns have no `sort` and look as they did.
- **Forks** (`forks.ts`): up to three places where the lap splits and joins up again. One can be a tunnel,
  which has to save a good bit of the lap and have room for its ramps; the rest are real streets. A kart's
  distance is always the lap's, whichever way it went. The page digs and draws the tunnels in `scene/shortcuts.ts`.
- **Beaches** (`sands.ts`): a real beach over 110 m long, near enough to streets, gets a 15 m track along the sand
  and 9 m ways up to the nearest streets. It's handed to the lap search as if it were on the map, and one lap with a
  good run of sand is always tried for. The page draws the waves in `scene/surf.ts`. They're only for looks: water
  doesn't slow anyone down.

## Rules

- The same facts always give the same town. No clock and no `Math.random` in `packages/town`.
- New fields in a `TownFile` are optional, so older towns still open.
- Real names only show on the map, never on signs in the game.
- Real street widths, never under 4 m. Laps go down the main streets first.
- Anything that changes `packages/protocol` gets its own small pull request.

## What is left

1. [x] Get all of it on `main`
2. [x] Fair lap rules for a full grid, and sprints for one-road towns (finishes 3.1)
3. [x] Towns that outlive a race, and a second map source for when Overpass is busy
4. [x] Build the next town while the race is on (the build queue in 3.3; the cup itself and the
   photo finish are still to do)
5. [x] A library of our own models of real landmarks

Smaller things:

- [ ] Time a whole build on real phones against the 30 second target
- [x] Landmarks near a lap were nearly always hidden behind buildings. Each race now opens with a look
  at one. The laps themselves still aren't picked for what they look at
- [ ] In the middle of a city the opening can't always see the main landmark, so it shows the next one
  (Sydney Tower at Dawes Point, the Big Boat in Hobart). The card and trophy still have the main one
- [ ] A town built before the generator got better stays as it was until it is built again

## Nelson Bay street review

Run `npm ci` and `npm run dev` from the project root. Open the printed local URL with
`/?review=nelson-bay` for the revised route or `/?review=nelson-bay&original` for the baseline.
These development-only snapshots use the same 1,550 m centreline and do not replace saved maps.
For a new generation, use the maker. The built-in hand-authored course and existing saved files stay unchanged.

The planner still reserves a wide envelope to fit bends. For a paved street the final road uses
width, lanes or road-class defaults, with a 6.5 m passing target before local clearance checks,
start-grid allowances and smoothing. Footpaths and dirt keep their race allowances. A different
course fingerprint reseeds decoration, so guessed businesses, colours and trees can change too.
Valid Overture hex roof and facade colours replace guesses when available. Hills retain zoom 14
coverage, filling missing samples from zoom 12. A gap with no valid neighbours stops the build.

Generate reference links for any exported TownFile with
`npx tsx tools/street-review.ts tools/reference/nelson-bay.json 30 > views.csv`.
The coordinates are east/north offsets converted back to longitude and latitude. Headings are
clockwise from north. Check the panorama's actual road, date and camera position before comparing.
Google blocked automated panorama access during this review. No Street View imagery is bundled.
The saved data has no usable width tags on the main Nelson Bay street classes. Treat widths as estimates.

## Local survey data

The maker worker applies nearby surveyed terrain after gather and before the preview and survey.
The same pass serves background builds. See [the importer guide](../tools/lidar/README.md)
for coverage, licence, test laps and how to add a classified point cloud.
