# apps/client

**Owner: Track B.** The game in the browser: Three.js 0.188 + Vite 8. Right now it is one
corner, Chip Van Bend, driven alone from countdown to finish.

```
npm install                        # once, from the repo root
npm run dev -w @beagle/client      # open the printed address, also from a phone on the same wifi
npm test -w @beagle/client
```

| Key | Does | On a phone |
|---|---|---|
| Left / right, or A / D | Steer | Left thumb, slide |
| Space or Shift (hold) | Drift; let go to boost | Drift button |
| Down or S | Brake | Brake button |
| R | Start again | Arrow button |
| (speaker button) | Sound on / off | Speaker button |
| P | Frame rate panel | Triple-tap the clock |

## How it fits together

- `src/main.ts`: the loop. Steps the race 60 times a second and draws in between.
- `src/race/source.ts`: `RaceSource`, the only thing the scene, HUD and sound know about
  a race. They never ask how the kart moves.
- `src/race/standin.ts`: **a stand-in kart, to be deleted.** It exists so the world could be
  built before the real kart module. Its handling numbers are guesses, not decisions.
- `src/road.ts`: distance along the road, side to side position, widths.
- `src/scene/`: the bend, town, kart, ears, scent trail, smoke and camera.

**Plugging in the real kart (Track A):** write a `RaceSource` around `packages/kart` and
change the one `newRace` line in `src/main.ts`. The same goes for the live server later.

`npm run build:single -w @beagle/client` makes `dist-single/index.html`, the whole game in
one file, handy for sending a private test link.
