# packages/protocol

**Owner: both.** The contract between Track A and Track B. Change it in its own small
pull request, reviewed by the other person, and bump `PROTOCOL_VERSION`.

`src/index.ts` is at **version 3, waiting on Callum's review**, as is version 2. Version 3 lets
mates race through a town one of them built: the maker's phone hands the server the finished
file (`TOWNS`), the room is made with its key (`JoinRequest.town`), and a phone with only the
race code can ask which road to load (`RACES`). Nothing sent during a race changed. Version 2 adds what a live
room needs: joining by code, who is in the room, ready and rematch, and each kart's scent
progress, so a phone can predict its own boosts. What version 1 added, and why:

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

## Still open

- The plan budgets 24 bytes a kart. State goes out as plain, unpacked messages for now,
  which is fine for two to eight mates and needs packing before stage 5.
