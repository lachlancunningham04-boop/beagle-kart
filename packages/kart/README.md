# packages/kart

**Owner: Track A.** The kart handling, run by both the phone and the server at the same
60 Hz fixed step. Plain numbers in, plain numbers out: no Three.js, no clock, no
`Math.random` (every random roll comes from the race seed). Anything cosmetic (ears,
bounce, wobble) lives in `apps/client` and never touches this.
