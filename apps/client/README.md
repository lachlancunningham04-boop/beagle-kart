# apps/client

**Owner: Track B.** The game in the browser: Three.js 0.188 + Vite 8. Right now it is three
laps of Nelson Bay, driven alone or raced against mates.

```
npm install                        # once, from the repo root
npm run dev -w @beagle/client      # open the printed address, also from a phone on the same wifi
npm run serve                      # with the race server, for "Race a mate"
```

| Key | Does | On a phone |
|---|---|---|
| Left / right, or A / D | Steer | Left thumb, slide |
| Space or Shift (hold) | Drift; let go to boost | Drift button |
| Down or S | Brake | Brake button |
| R | Start again | Arrow button |
| (speaker button) | Sound on / off | Speaker button |
| P | Frame rate and network panel | Triple-tap the clock |
| L | Add delay, while in a mates' race | Tap that panel |

## How it fits together

- `src/main.ts`: the loop. Steps the race 60 times a second and draws in between.
- `src/race/source.ts`: `RaceSource`, the only thing the scene, HUD and sound know about
  a race. They never ask how the kart moves.
- `src/race/solo.ts` runs `packages/kart` on its own. `src/race/live.ts` is a race on the
  server: it predicts every kart, then eases towards what the server says.
- `src/mates.ts`: the room screen: code, link, square code, names, ready.
- `src/race/towns.ts`: hands a built town to the race server, and fetches the one a mate is racing in.
- `src/scene/`: Nelson Bay (`bay.ts` says what stands where, `town.ts` has the pieces), kart,
  ears, scent trail, smoke and camera.

`npm run build:single -w @beagle/client` makes `dist-single/index.html`, the whole game in
one file, handy for sending a
private test link. Racing mates needs the server, so that button does nothing useful there.
