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
- `src/sound.ts` makes every sound from tones and noise. The one recording is the tune, "Sunny City" by
  MintoDog (CC0, so free for anything: https://opengameart.org/content/sunny-city).
- `src/song.ts` is the introduction's song, played by SoundCloud's embedded player. Never put a copy of it in
  the repo: it's all rights reserved. The tune above is for when SoundCloud can't be reached.
- `src/mates.ts`: the room screen: code, link, square code, names, ready.
- `src/race/towns.ts`: hands a built town to the race server, and fetches the one a mate is racing in.
- `src/scene/`: Nelson Bay (`bay.ts` says what stands where, `town.ts` has the pieces), kart,
  ears, scent trail, smoke and camera.

## The look, and keeping it light

- `src/scene/picture.ts` draws the 3D small (256 rows for chunky, 420 for fine), does the
  colours in one pass, and lets the browser enlarge it with hard edges. The HUD is ordinary HTML
  on top, so it stays sharp. The Controls card has the switch.
- `cold` in `looks.ts` slides that pass from summer (0) to frost (1).
- `src/scene/hours.ts` is the time of day. `dusk` is shared by every shader, so anything new that takes
  no notice of the lights has to use it too, or it will glow at night. `windows.ts` picks which windows
  are lit and `lamps.ts` puts up the street lights. Neither uses real lights: they are glowing shapes
  and bright patches, about three extra draws. In the console, `__bk.hour(0, 1)` holds it at night,
  `__bk.hour(1, 0.14)` at sunset and `__bk.hour(1, 0.08, 1)` at sunrise.
- `src/scene/weather.ts` has every kind of weather as a row of numbers (cloud, rain, wind, wet ground
  and so on). Shaders read those numbers, so a new kind is one more row. `falling.ts` is the rain, snow
  and dust: one small box of it that follows the camera. `outdoors()` lets a ground material get wet
  and snowed on. Which weather a town gets is the `weather` list in `looks.ts`. In the console,
  `__bk.weather("storm")` holds one; add `true` for a bolt of lightning.
- `src/scene/bath.ts`, `scarf.ts` and `boxes.ts` move by themselves: water as a grid of columns, a
  chain of points, and boxes that tumble on their corners. Each runs at a fixed 90 steps a second,
  only for show, and boxes only while somebody has just hit them.
- Lightning is one soft flash at least eight seconds apart, never a flicker, and there is none at all
  when the device asks for less motion. Keep it that way.
- `src/scene/skins.ts` has the swaying leaves, the leaf-gap shadows and the worn lawns.
  `garden.ts` puts washing lines and sprinklers on open lawn by the road.
- `src/scene/distant.ts` skips what is behind the camera or too small to see, and swaps far
  blocks for plainer copies it makes on the device. `planted.ts` does the same for trees and cars.
- `src/scene/unpack.ts` reads our models. `tools/map-builder/pack.py` writes them, and the two have
  to agree on the numbers at the top.
- `npm run build` leaves `.br` and `.gz` copies beside the scripts, and the race server sends those.
  A first visit is about 1.2 MB. If a change adds much to that, say so in the pull request.
- P shows the draws and triangles as well as the frame rate.

`npm run build:single -w @beagle/client` makes `dist-single/index.html`, the whole game in
one file, handy for sending a
private test link. Racing mates needs the server, so that button does nothing useful there.
