# Beagle Kart: rules for Claude Code (read first)

Two brothers build this together, each with their own Claude Code. Keeping both copies
in step is the most important rule here.

## Pull at the start, push at the end (every session)

1. **Before any work**, get the latest:
   ```
   git switch main && git pull --rebase
   ```
   Then make a fresh branch from main, or bring your existing branch up to date with
   `git rebase main`. If the pull or rebase hits a conflict, stop and show the human
   which files conflict before changing anything.
2. **Work on a branch**, never directly on main. Name it for the track:
   `a/<what>` for Track A, `b/<what>` for Track B (`a/kart-drift`, `b/chip-van-bend`).
3. **Commit small and often**, with a message that says what now works.
4. **Before the session ends, push**, even if the work is unfinished:
   ```
   git push -u origin <branch>
   ```
   Then open a pull request to main (use `gh pr create` if `gh` is installed, otherwise
   give the human the link that `git push` prints). Unfinished work goes up as a draft
   pull request. Never end a session with work only on this computer.
5. **After a pull request is merged**, `git switch main && git pull --rebase` again.

Never force-push main. Never commit secrets (`.env` files stay out of git).

## Who owns what

Read `WORKSPLIT.md` to see which track the human is on, and stay inside that track's
folders:

- Track A (the race): `packages/kart`, `apps/server`
- Track B (the world): `apps/client`, `tools/course-builder`, `art`
- Shared: `packages/protocol`. Change it only in its own small pull request, bump
  `PROTOCOL_VERSION`, and tell the human the other brother must review it before merge.

If a task needs a change in the other track's folders, say so and ask first. A small
request to the other brother is better than a surprise conflict.

## Keep the plan current

- Tick the matching boxes in `ROADMAP.md` and `WORKSPLIT.md` in the same pull request
  as the work.
- Anything that changes the plan goes in `docs/decisions.md` with the date.
- The full design is `docs/planning/edition-3.md`; check it before inventing behaviour.

## Before every push

- `npm run typecheck` passes.
- The kart code stays deterministic: same fixed step on phone and server, every random
  roll from the race seed, no clock or `Math.random` in `packages/kart`.
