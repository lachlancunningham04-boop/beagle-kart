# Beagle Kart: start here

We're building **Beagle Kart** together: a browser racer where up to eight people race
live through real towns. The repo is set up and the work is split into two equal halves.

## 1. Get the code

1. Accept the GitHub invite to **lachlancunningham04-boop/beagle-kart**.
2. Install **Node 22** (nodejs.org), **Git**, and **Claude Code**.
3. Clone and check it works:
   ```
   git clone https://github.com/lachlancunningham04-boop/beagle-kart.git
   cd beagle-kart
   npm install
   npm run typecheck
   ```

## 2. Read these (15 minutes)

- `docs/planning/edition-3.pdf`: the full plan, with pictures
- `WORKSPLIT.md`: who builds what. **Track A** is the race (kart handling, live
  netcode, server). **Track B** is the world (3D game, controls, courses, art).
  Same amount of work each.
- `ROADMAP.md`: the order we build in, and the checkpoints where our halves meet

## 3. Open it in Claude Code

Run `claude` inside the `beagle-kart` folder. It reads `CLAUDE.md` automatically, which
tells it how we work together. Paste this as your first message:

> Read CLAUDE.md, WORKSPLIT.md and ROADMAP.md. I'm on Track ___. Pull the latest main
> first. From now on, every session: pull before you start, work on a branch for my
> track, and push the branch and open a pull request before we stop, even if the work
> isn't finished. Then tell me my first task.

## 4. How we stay in sync

- **Start of every session:** pull the latest main.
- **End of every session:** push your branch and open a pull request. Nothing stays only
  on your computer.
- Only work in your track's folders. `packages/protocol` is shared: each of us reviews
  the other's changes there before they merge.
- Tick off boxes in `ROADMAP.md` as things work.

## 5. First job, together

Half a day: agree the shared protocol file (`packages/protocol/src/index.ts`), which
covers what a phone sends, what the server sends back, and the course file. Then we
build stage 1: one corner, two phones.
