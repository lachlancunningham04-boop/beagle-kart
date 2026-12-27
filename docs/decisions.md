# Decisions

Anything that changes the plan, newest first, with the date and who decided.

| Date | Decision | Why | Who |
|---|---|---|---|
| 2026-12-27 | Any town is built in the player's own browser (`packages/town` and the map maker page), not by the Python worker on the server. Plain rules place everything; no AI model is involved | Lachlan wants it quick and tidy. About 5 seconds in a browser on our server, and nothing to host | Lachlan's Claude Code; Callum to agree |
| 2026-12-27 | Built towns are solo only for now, saved on the device that made them, and loops only (no sprints) | Racing mates on one needs the race server to have the same town file, which is 3.2 | Lachlan's Claude Code, to confirm |
| 2026-12-27 | Nelson Bay is built from real data in Blender now (`tools/map-builder`): real hills, building outlines and heights, berths, trees and car parks. Replaces the made-up shops and houses; shop names stay invented | Lachlan wanted it accurate, with the full toolchain from the plan | Lachlan |
| 2026-12-27 | The hills are only drawn. Karts still race on a flat road underneath, so nothing in `packages/kart` changed | Keeps phone and server in step; slopes that change speed can come later if we want them | Lachlan's Claude Code, to confirm |
| 2026-12-27 | No Git LFS yet: the Blender town is made by a script, so git holds the script and a 2 MB `.glb.gz`, not a `.blend` | Small enough for plain git; choose again when somebody models by hand | Lachlan's Claude Code, to confirm |
| 2026-12-27 | The game races on Nelson Bay now: a 1.27 km lap, three laps, about three minutes. Chip Van Bend stays as a test course | A proper map, asked for by Lachlan. Ahead of the gate order: Gate 1 (the 150 ms phone playtest) hasn't been run yet | Lachlan |
| 2026-12-27 | `packages/kart` handles loops: lap counting, places across laps, and `placings` takes the road. The course file format is unchanged | A lap needs it, and it had to match on phone and server | Lachlan's Claude Code; Callum to review |
| 2026-12-27 | Nelson Bay comes from OpenStreetMap streets, coast, piers and big buildings, with a gentler hand-picked line through the corners. Shops and houses are made up, with invented names. The map credit shows on the title card | Real enough to recognise, safe to publish, and the data licence asks for the credit | Lachlan's Claude Code, to confirm |
| 2026-12-27 | Course builder is plain Python so far, no OSMnx or NetworkX | One hand-picked loop didn't need them; choose again for "any town" in stage 3 | Lachlan's Claude Code, to confirm |
| 2026-12-27 | One branch (`b/race-a-mate`) crosses both tracks: it builds the race server and the room screens, and adds kart bumps, `stepRace` and the dog autopilot to `packages/kart` | Get the two of us racing each other first; tidy who owns what afterwards | Lachlan; Callum to review |
| 2026-12-27 | The stand-in kart is gone. Solo and live races both run `packages/kart` | Callum's module drives, so there is one kart to tune | Lachlan's Claude Code, to confirm |
| 2026-12-27 | One Node server hands out the game and runs the rooms on the same port, instead of Netlify plus a separate server, for now | One address to share while it is only us | Lachlan's Claude Code, to confirm |
| 2026-12-27 | `packages/kart` has its own sin, cos, atan2 and length instead of `Math`; `step` takes the road, the tick and the hot scents; scent progress travels with the kart (`SimKart.scent`) | Phone, server and later ghosts must get the same digits, and a rewind needs all of the kart's state | Callum's Claude Code, to confirm |
| 2026-12-26 | The look is PS2 and 3DS era graphics, a little more bubbly, with menus like a handheld's home screen. Replaces "sun-faded, hand-painted" from the plan | Lachlan's reference pictures; small textures and simple shapes also suit phones | Lachlan |
| 2026-12-26 | The client drives a stand-in kart (`apps/client/src/race/standin.ts`) until `packages/kart` is ready; its handling numbers are guesses and it gets deleted | Track B can build the world without waiting, and Track A owns how the kart feels | Lachlan's Claude Code, to confirm |
| 2026-12-26 | Repo set up as one monorepo; work split into Track A (the race) and Track B (the world), see WORKSPLIT.md | Two people, one language, few shared files | Lachlan |
