# packages/kart

**Owner: Track A.** The kart handling, run by both the phone and the server at the same
60 Hz fixed step. Plain numbers in, plain numbers out: no Three.js, no clock, no
`Math.random` (every random roll comes from the race seed, through `roll()`). Trig comes
from `src/math.ts`, not `Math`, so every device gets the same digits. Anything cosmetic
(ears, bounce, wobble) lives in `apps/client` and never touches this.

## Using it

- A whole race: `new Race(course, ids)`, then `race.step({ [id]: controls })` 60 times a
  second and read `race.state`.
- One kart, for prediction: `step(kart, controls, road, tick, hotScents)` returns a new
  kart and the scent lines it lit. Keep a copy of the kart to rewind to it.

A `SimKart` is the protocol's `KartState` plus `scent`, the progress along each scent
line. A phone needs it to rewind correctly.

Not done yet: loop courses, kart-to-kart bumps, items.

`npm run test -w @beagle/kart`
