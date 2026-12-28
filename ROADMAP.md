# Roadmap

Gate by gate, not date by date. Each stage is broken into **checkpoints** where the two
tracks meet and something new works end to end, and ends with a **playtest gate** from
the plan. Don't start the next stage until its gate passes. Task details and sizes are
in [WORKSPLIT.md](WORKSPLIT.md); tick boxes here in the same pull request as the work.

```mermaid
flowchart LR
  K[Kick-off] --> S1[1. One corner, two phones] --> S2[2. Nelson Bay with mates] --> S3[3. Road Trip Cup]
  S3 --> S4[4. Home and Away] --> S5[5. Quick Race beta] --> S6[6. The world]
```

## Kick-off (together, half a day)

- [ ] Tracks picked and names added to WORKSPLIT.md
- [ ] `packages/protocol` v0 agreed: input packet, race state, course file
- [ ] Both can clone, `npm install`, `npm run typecheck`, push a branch

## Stage 1: one corner, two phones

| Checkpoint | Track A builds | Track B builds | Works when |
|---|---|---|---|
| **1.1 First drive** | Kart module drives from scripted inputs in a test | Chip Van Bend renders; chase camera; touch and keyboard | B's client drives A's kart module offline on one phone |
| **1.2 First race** | Colyseus room, join by link, server runs the karts | Create / share / join screens; rival kart drawn from race state | Two browsers on the same start line (laggy is fine) |
| **1.3 Side by side** | Prediction and correction; road-aware rivals; soft bumps; delay switch | Countdown lights on the server clock; hidden delay panel; scent visuals; floppy ears | Karts agree within 1 m at 100 ms; corrections under 0.3 m |
| **1.4 Want another go** | Hot scent; bot takes over a closed tab; rematch in 3 s | Sounds; bot badge; 60 fps on a mid-range phone | Everything on the stage 1 checklist |

- [x] 1.1 First drive
- [x] 1.2 First race
- [ ] 1.3 Side by side
- [ ] 1.4 Want another go
- [ ] **Gate 1:** two real people on phones, delay switch at 150 ms, side by side feels
      solid and both hit rematch without being asked

## Stage 2: Nelson Bay with mates

| Checkpoint | Track A | Track B | Works when |
|---|---|---|---|
| **2.1 Full grid** | Eight seats; five bot personalities | Nelson Bay lap; kit v1 karts and dogs | Eight karts (bots fill the rest) lap Nelson Bay |
| **2.2 Party kit** | Four items, gap-based pickups; slipstream; howl messages | Item effects and HUD; howls; ears flatten on the tail | Items and howls work in an eight-kart race |
| **2.3 Nobody waits** | Your dog drives (seat held 30 s); three-race stability test | The Yard, drivable while the town loads | Drop out and back in mid-race; lobby is playable |

- [ ] 2.1 Full grid (the five bots are in and race for real; a race with eight people on it is still to do)
- [ ] 2.2 Party kit (all built: snack bags, four items, slingshots, howls, plus rocket starts, dash pads and knockout; left to try with eight karts)
- [ ] 2.3 Nobody waits (The Yard is in: you drive round it while the town loads; your dog driving for you is still to do)
- [ ] **Gate 2:** eight people finish three races in a row with no restarts

## Stage 3: Road Trip Cup

| Checkpoint | Track A | Track B | Works when |
|---|---|---|---|
| **3.1 Any town** | Course checker: live-pack rules and safety checks | Course builder: loop or sprint from street data; scoring | A builder course from a new town passes the checker |
| **3.2 Same road** | Frozen editions, fingerprint check, R2 delivery | Map picker; scenery from the kit | Every phone and the server confirm the same course before the lights |
| **3.3 Cup night** | Cup flow, home advantage, build queue; photo finish | Tested on three contrasting regions | Next town is ready before the current race ends |

- [x] 3.1 Any town (the map maker builds loops from any town, or sprints where there's only one road, all fair for a full grid, in eight environments, with placement rules for shops, paving and parking, real railways, rivers, parks and industry, real high rises and shopping centres, laps that go down the main streets first, twisty laps down lanes and paths at their real width, whole roundabouts you can take either way, speed humps, and a 3D model to watch while it builds)
- [x] 3.2 Same road (the race server passes the town file round, and saves each one in a folder so links outlive the race; R2 can wait until there's more than one server)
- [ ] 3.3 Cup night (the build queue and the cup are done: four towns, points, home advantage; photo finish is still to do)
- [ ] **Gate 3:** four mates race four towns in a night without waiting on a build

## Stage 4: Home and Away

| Checkpoint | Track A | Track B | Works when |
|---|---|---|---|
| **4.1 Records** | Ghosts rebuilt from inputs; versioned kart code; Supabase tables | Ghost karts; solo Clean Run | A saved race replays exactly |
| **4.2 Postcards** | Challenge links and return legs | Postcard screens; results and cup screens | A mate answers a postcard on their own town |
| **4.3 Clips** | Clip data from the race record | Clip That replay link | A ten-second link of the deciding corner opens on another phone |

- [ ] 4.1 Records
- [ ] 4.2 Postcards
- [ ] 4.3 Clips
- [ ] **Gate 4:** old challenge links reopen exactly and mates finish the return leg

## Stage 5: Quick Race public beta

| Checkpoint | Track A | Track B | Works when |
|---|---|---|---|
| **5.1 Strangers** | Public matchmaker; bots hand seats to players; reporting | Word-list names; reporting screen | Strangers land in the same room |
| **5.2 Thirty seconds** | Load test with real numbers | Featured towns ready; loading order and streaming | Tap to green lights in 30 s on phone and laptop |
| **5.3 Weekly fun** | Town Derby backend; late mates as gulls | Derby trophy on the map; gull visuals | A Derby hour runs with gulls dropping chips |

- [ ] 5.1 Strangers
- [ ] 5.2 Thirty seconds (a first visit is down to about 1.2 MB and only what is in view gets drawn; five towns are always ready and Quick Race starts 30 s after the first person gets there, or longer if someone asks; the load test is still to do)
- [ ] 5.3 Weekly fun
- [ ] **Gate 5:** a race starts within 30 seconds of a tap, on phone and laptop

## Stage 6: the world

More server regions, scenery kits, clubs, seasons, play inside Discord. Planned after
gate 5; each new region must meet the same targets for feel, loading and fairness.

## Playtests

Write each playtest up in `docs/playtests/YYYY-MM-DD.md`: who played, on what phones,
delay setting, what felt wrong, and whether the gate passed.
