# Beagle Kart

**Your town. Your mates. Same start line.**

A browser racer where up to eight people race live through real streets, and every
beagle can smell a faster way round. The full plan is in
[docs/planning/edition-3.md](docs/planning/edition-3.md) (illustrated:
[edition-3.pdf](docs/planning/edition-3.pdf)). Who builds what is in
[WORKSPLIT.md](WORKSPLIT.md), the build order in [ROADMAP.md](ROADMAP.md). New here? [docs/START-HERE.md](docs/START-HERE.md).

## Where things go

| Folder | What | Owner |
|---|---|---|
| `packages/protocol` | The contract between the two halves: input packets, race state, course file format | Both (each change reviewed by the other) |
| `packages/kart` | Shared kart handling, run by both phone and server at the same fixed step | Track A |
| `apps/server` | Colyseus race server: rooms, bots, items, results | Track A |
| `apps/client` | Three.js game in the browser: scene, controls, HUD, The Yard | Track B |
| `packages/town` | Turns any town into a lap with streets, buildings and hills, in the browser | Track B |
| `tools/course-builder` | Python worker that turns street data into a course | Track B |
| `art` | Blender kit: dogs, karts, town pieces | Track B |
| `docs` | Plans, decisions, measurements | Both |

## Stack

TypeScript everywhere except the course builder (Python). Three.js 0.188 + Vite 8 in the
browser, Colyseus 0.18 on Node 22 for live rooms, Netlify for the site, Supabase for
accounts and results, Cloudflare R2 for course and art files, OSMnx + NetworkX for
course building, MapLibre for the map picker.

## Working together

- `main` always runs. Work on a branch (`a/kart-drift`, `b/chip-van-bend`), open a pull
  request, and the other person reviews anything touching `packages/protocol`.
- Small pull requests, merged the same day where possible. Each one gets a Netlify
  preview link once the client is deployed.
- Decisions that change the plan go in `docs/decisions.md` with the date.

## Getting started

Each app's own README has its setup. Node 22 and npm for TypeScript, Python 3.11 for
the course builder.

```
npm install
npm run typecheck
```
