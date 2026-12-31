# Closer to the real towns: what's left

Notes for the five boxes still open in section 1 of `the-big-list.md`. Nothing here is built yet.

## On the map, downloaded, and never drawn
Counts are across 49 real towns. `SMALL` in `packages/town/src/infrastructure.ts` is the list of small things
that get put down where they really are. These aren't in it:

- artwork 655, information boards 378, ATMs 247, vending machines 205
- viewpoints 79, charging stations 74, showers 66, clocks 36, swap libraries 24

Steps (2943) are only painted flat, like a path. Benches, bins, post boxes, phone boxes, fountains, bus stops,
street lamps, memorials, courts, playgrounds, piers and pools are already there.

## Buildings
`buildings()` in `gather.ts` keeps the outline, kind, height, floors and pieces. Overture also has roof shape,
roof colour, wall colour and material for some buildings, and we don't read them. Where they're missing, keep guessing.

## In this order
1. Models for the small things above, then add them to `SMALL`.
2. Read the roof shapes, colours and materials, and use them before the guesses in `putBuildings`.
3. Real steps, and a check of which streets and lanes near the lap get left out.
4. Local touches for each region. Outback towns such as Silverton get house fronts from the state's mix, which look wrong there.

New `TownFile` fields stay optional. The full town and server tests need a run too: they haven't been
run since `sort` was added to the town file.
