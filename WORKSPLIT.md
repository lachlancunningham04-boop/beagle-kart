# Work split

Two tracks of equal size, split along the line the plan already draws: **the race**
(what decides the result) and **the world** (what you see, hear and drive through).
Each track owns its folders, so you rarely edit the same files. The two meet in
`packages/protocol`, which both of you agree before building against it.

- **Track A, the race:** kart handling, live netcode, server, bots, items, results and
  ghosts. Suits whoever likes logic, maths and backend.
- **Track B, the world (Lachlan):** the 3D game, controls, HUD, The Yard, courses from real
  streets, art and sound. Suits whoever likes visuals, maps and 3D.

Sizes: **S** = 1, **M** = 2, **L** = 3, **XL** = 5 (relative effort, not hours). Both
tracks total **68** through stage 5, and every stage comes out exactly even, so neither
of you waits on the other for long.

## Day one, together (half a day)

- [ ] **Protocol v0** in `packages/protocol`: the input packet (steer, brake, drift,
      item, 60 a second), the race state (per kart: position, speed, heading, drift
      charge, boost, lap; 20 a second), and the course file (centreline every 2 m,
      widths, barriers, gates, scent lines, start grid). Both sign off before building.
- [ ] Pick tracks, add each other as reviewers, and agree the branch names.

## Stage 1: one corner, two phones (A 19 · B 19)

Move on when side by side feels solid at 150 ms and both players want another go.

| Track A: the race | Size | Track B: the world | Size |
|---|---|---|---|
| Shared kart module: steer, brake, drift, boost; 60 Hz fixed step; seeded random | L | Client app (Vite + Three.js) and Netlify deploy with preview links | M |
| Colyseus server, one room per race, join by room link or code | M | Course file v0 and Chip Van Bend: 90° bend, inside line, scent line, straights, barriers, gates | M |
| Your kart: prediction on the phone, gentle server correction | L | Scene: road, kerbs, barriers, light, chase camera | M |
| Rivals projected forward along the road, blended into each update | M | Grey-box kart and one beagle with floppy ears (cosmetic bounce, never affects the result) | M |
| Soft bumps: sideways nudge, capped speed loss | M | Touch and keyboard controls, sending input packets | M |
| Scent line boost and hot scent (3.0 s for the chaser, 2.5 s for the leader) | S | HUD: countdown lights on the server clock, lap and time, drift and boost meters | M |
| Delay switch adding 50, 100, 150 or 200 ms | S | Scent line and hot trail visuals | S |
| Bot takes over when a tab closes; back in control within 5 s | M | Room screens: create, share link and QR, join, rematch button, hidden delay panel | M |
| Rematch restarts within 3 s | S | 60 fps on a mid-range phone (30 fps floor): profiling and budgets | M |
| Test harness for the "it's working" targets (karts agree within 1 m at 100 ms; corrections under 0.3 m) | M | Engine, drift and boost sounds; bot badge | M |

## Stage 2: Nelson Bay with mates (A 14 · B 14)

Move on when eight people finish three races in a row with no restarts.

| Track A | Size | Track B | Size |
|---|---|---|---|
| Eight seats; race state fits the 20-a-second budget | M | Nelson Bay full lap as a course file (hand-tuned from street data) | L |
| Five bot personalities (Otto, Mabel, Pip, Banjo, Dot) driving on the server | L | The Yard: drivable dog park while the town loads | L |
| Four items, server-decided; pickups follow the gap to the leader | L | Item pickups, effects and HUD | M |
| Your dog drives: seat held 30 s, take back mid-race | M | Howls: four howls, animations, sounds; nearby dogs turn to look | M |
| On the tail: slipstream within 10 m | S | Shared Blender kit v1: six karts and dogs | L |
| Howls as network messages | S | Ears flatten on the tail; slipstream effect | S |
| Three races in a row with eight players: stability and load test | M | | |

## Stage 3: Road Trip Cup (A 14 · B 14)

Move on when four mates race four towns in a night without waiting on a build.

| Track A | Size | Track B | Size |
|---|---|---|---|
| Cup flow: one race per town, standings, home advantage passing round | M | Course builder (Python, OSMnx and NetworkX): best loop, or a sprint for a one-road town | XL |
| Build queue: the next town builds while this one is raced | L | Course scoring (edition 3 points) | M |
| Frozen course editions and the same-road fingerprint check before the countdown | M | Test on three contrasting regions | M |
| Course delivery through R2, cached close to players | M | Map picker (MapLibre, self-hosted map file) | M |
| Course checker: live-pack rules (grid, wide first corner, passing spots, scent width, recovery spots) and safety checks | L | Town scenery placed from the kit along the street data | L |
| Photo finish: server call within 0.15 s, plus the frames to show it | M | | |

## Stage 4: Home and Away (A 10 · B 10)

Move on when old challenge links reopen exactly and mates finish the return leg.

| Track A | Size | Track B | Size |
|---|---|---|---|
| Ghosts rebuilt from saved inputs | M | Ghost karts on screen | S |
| Versioned kart code, so old links replay exactly | L | Solo Clean Run mode | M |
| Supabase: guest accounts, results and cups tables | M | Postcard screens: send, open, answer | M |
| Postcards backend: challenge links and return legs | M | Clip That: ten-second replay of the deciding corner, as a link | L |
| Cutting clip data from the race record | S | Results and cup screens | M |

## Stage 5: Quick Race public beta (A 11 · B 11)

Move on when a race starts within 30 seconds of a tap, on phone and laptop.

| Track A | Size | Track B | Size |
|---|---|---|---|
| Public matchmaker and region choice | M | Featured towns, built ahead and always ready | M |
| Bots fill seats; players take over a bot's seat at the countdown | S | Tap to start in 30 s: loading order and streaming | L |
| Reporting backend | M | Word-list player names | S |
| Town Derby backend | M | Town Derby trophy on the map | M |
| Late mates as gulls: one chip per lap, works as bonus scent | M | Gull flying and chip drop visuals | M |
| Load test: replace the capacity sums with real numbers | M | Reporting screen | S |

## Stage 6: the world (sized later)

Same line: A takes more server regions, clubs and seasons; B takes scenery kits and
playing inside Discord.

## Totals

| Stage | Track A | Track B |
|---|---|---|
| 1. One corner, two phones | 19 | 19 |
| 2. Nelson Bay with mates | 14 | 14 |
| 3. Road Trip Cup | 14 | 14 |
| 4. Home and Away | 10 | 10 |
| 5. Quick Race public beta | 11 | 11 |
| **Total** | **68** | **68** |

Track A's tasks are harder per item (netcode); Track B has more of them (content).
After stage 1, re-size the rest with what you've learnt, and move tasks across the
line if one track runs ahead.
