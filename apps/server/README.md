# apps/server

**Owner: Track A.** Colyseus 0.18 on Node 22: one room per race, 60 fixed steps a second,
race state out 20 times a second. Phones send only their controls; the server decides.

```
npm run serve                      # from the repo root: builds the game, then serves it and the rooms
npm test -w @beagle/server
```

Open the printed address, press "Race a mate", and open the link it gives you in a second
browser. `BK_PORT` (2567) and `BK_HOST` (127.0.0.1) change where it listens.

## How a room works

- A four-letter code is the room. Two to eight people, no accounts.
- It starts when everyone is ready and there are at least two. Someone who never finishes
  holds up the results for 20 seconds at most.
- "Go again" is the same ready button, so a rematch starts as soon as everyone presses it.
- If a phone goes quiet for half a second the dog drives. The seat is held for 60 seconds,
  and reopening or refreshing the page takes the kart back.
- At most 40 rooms at once.
- A room can add 50, 100, 150 or 200 ms of delay for testing: triple-tap the clock (or press
  P), then tap the panel (or press L).
