# packages/protocol

**Owner: both.** The contract between Track A and Track B. Change it in its own small
pull request, reviewed by the other person, and bump `PROTOCOL_VERSION`.

`src/index.ts` is a **draft for you both to agree**. It covers what a phone sends, what
the server sends back, and the course file. What it adds to the placeholder, and why:

| Added | Why |
|---|---|
| Units, axes and signs written down | The easiest thing for two halves to get opposite ways round |
| `RaceState` (tick, phase, `greenTick`, `ackTick`) | Lights need the shared start tick; prediction needs to know which of your inputs the server has used |
| `slip`, `driftDir` on a kart | A drifting kart points one way and travels another; the client can't draw that from `heading` alone |
| `s`, `nextGate`, `finishTick`, `bot` | Road-aware rivals, laps and results, bot badge |
| `HotScent` | So every phone draws the same hot trail |
| Scent lines as a path with a width | A line through a corner runs wide, apex, wide, which start and end points can't describe |
| `closed`, `laps` | Loops and one-road sprints use the same file |
| `courseFingerprint()` | One function for the same-road check on both sides |

## Questions for Track A

1. `step(kart, input)` in `packages/kart` has no way to see the road. Suggested shape:
   `step(kart, input, course, tick)`.
2. The plan budgets 24 bytes a kart. These fields fit if packed (positions in cm,
   angles and speed as 16-bit, charge and boost as 8-bit), but not as plain JSON. OK?
3. `Math.sin`, `Math.cos` and `Math.atan2` can differ in the last digit between browsers.
   The server's corrections should hide it for live racing; ghosts replayed on another
   phone in stage 4 may need our own versions. Worth deciding early.
