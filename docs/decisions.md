# Decisions

Anything that changes the plan, newest first, with the date and who decided.

| Date | Decision | Why | Who |
|---|---|---|---|
| 2026-12-27 | `packages/kart` has its own sin, cos, atan2 and length instead of `Math`; `step` takes the road, the tick and the hot scents; scent progress travels with the kart (`SimKart.scent`) | Phone, server and later ghosts must get the same digits, and a rewind needs all of the kart's state | Callum's Claude Code, to confirm |
| 2026-12-26 | The look is PS2 and 3DS era graphics, a little more bubbly, with menus like a handheld's home screen. Replaces "sun-faded, hand-painted" from the plan | Lachlan's reference pictures; small textures and simple shapes also suit phones | Lachlan |
| 2026-12-26 | The client drives a stand-in kart (`apps/client/src/race/standin.ts`) until `packages/kart` is ready; its handling numbers are guesses and it gets deleted | Track B can build the world without waiting, and Track A owns how the kart feels | Lachlan's Claude Code, to confirm |
| 2026-12-26 | Repo set up as one monorepo; work split into Track A (the race) and Track B (the world), see WORKSPLIT.md | Two people, one language, few shared files | Lachlan |
