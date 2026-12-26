# Decisions

Anything that changes the plan, newest first, with the date and who decided.

| Date | Decision | Why | Who |
|---|---|---|---|
| 2026-12-26 | The client drives a stand-in kart (`apps/client/src/race/standin.ts`) until `packages/kart` is ready; its handling numbers are guesses and it gets deleted | Track B can build the world without waiting, and Track A owns how the kart feels | Lachlan's Claude Code, to confirm |
| 2026-12-26 | Repo set up as one monorepo; work split into Track A (the race) and Track B (the world), see WORKSPLIT.md | Two people, one language, few shared files | Lachlan |
