# Beagle Kart: Planning Edition 3

26 Dec 2026 · @Lachlan

**Your town. Your mates. Same start line.** Beagle Kart is a browser racer where up to eight people race live through real streets, and every beagle can smell a faster way round. Edition 3 makes live racing the core of the game and keeps everything that made edition 2 worth building.

## What edition 3 changes

Live racing moves from the last stage to the first. The biggest wins come from letting online play and town generation solve each other’s problems.

| Area | Edition 2 | Edition 3 |
| --- | --- | --- |
| Online | Ghosts first, live rooms as a late experiment | Live rooms of 2–8 from the first build, ghosts recorded from the same data |
| Hook | Pick your town, send a time to a mate | Everyone in the room brings their town, and you race the lot tonight |
| The dog | Smells a faster line | Also leaves a hot trail for whoever is chasing |
| Loading a new town | Player waits up to 45 seconds | The next town builds while you race this one |
| Dropping out | Race ends for you | Your dog takes the wheel until you’re back |
| Physics | Rapier vehicle first, custom kart as a comparison | Custom kart first, because it is far cheaper to rewind and replay online |
| Results | Exact time decides | Server decides, with a photo finish when it’s close |

Edition 2 stays the reference for drift timing, the four items, the five rival dogs, the garage, weather, map licensing and course safety checks.

## Four ways to race

Every mode uses the same karts, roads and scent lines, so skill carries across all of them.

| Mode | Who | How it starts | What makes it special |
| --- | --- | --- | --- |
| **Mates’ Room** | 2–8 friends | Link, QR code or short room code, no account | Host picks the town, items on or off, and how many bots join |
| **Road Trip Cup** | 2–8 friends | Each person puts in a town | One race per town, live, with home advantage passing round the group |
| **Quick Race** | Anyone online | One tap | Featured towns only, so the course is always ready and players gather in the same place |
| **Home & Away** | Mates in different time zones | Send a postcard | Race a ghost now, they answer later on their own town |

**Road Trip Cup is the headline.** Four mates, four hometowns, one night. It turns “race anywhere” into a reason to message the group chat.

**Bots keep every grid full.** Otto, Mabel, Pip, Banjo and Dot fill empty seats with a small bot badge. A real player takes over a bot’s seat at the next countdown, so Quick Race feels alive from day one.

## From tap to start line

Players are driving within seconds, because the lobby is a tiny dog park called The Yard. It loads first and stays playable while the town arrives. The target is a Quick Race start within 30 seconds of tapping.

![Diagram: The wait for each new town is hidden inside play (Live race flow, from joining to the next town)](images/chart-703ad90eeaf66655.png)

+ Join · Link, QR, room code or Quick Race
+ The Yard · Drive and howl while the town loads
+ Same-road check · Every phone confirms an identical course
+ Countdown · Lights run on one shared server clock
+ Race (highlighted) · 3 laps, up to 8 dogs · Bots fill empty seats
+ Photo finish · Server calls the win · Share the key corner
+ Next town · Already built during the last race
+ Late mates · Fly over as gulls until the next race
+ Join → The Yard
+ The Yard → Same-road check
+ Same-road check → Countdown
+ Countdown → Race
+ Race → Photo finish
+ Photo finish → Next town
+ Next town → The Yard: go again
+ Join → Late mates: race under way
+ Late mates → Next town

## New ideas that need real people

### Hot scent

When a kart takes a scent line cleanly, the trail stays hot for three seconds. The next kart through gets a 3.0-second boost where the leader got 2.5.

Using edition 2’s sample corner, that is worth about 0.1 seconds: 72 m at 24 m/s against 20 m/s saves 0.6 seconds, where the normal boost saves 0.5. The leader now has a real choice: take the fast line and help the chaser, or hug the kerb and stay cold. It keeps races close with no hidden speed changes.

### The rest of the live kit

- **On the tail.** Sit within 10 m behind someone for a second and your dog’s ears flatten. Pull out for a short slingshot.
- **Your dog drives.** If you lose signal, take a call or switch tabs, your beagle takes the wheel in its own style. Come back and you take over mid-race.
- **Howls, not chat.** Four howls cover “nice one”, “watch out”, “rematch” and “woohoo”. Nearby dogs turn to look. Strangers can be friendly without typing anything.
- **Late mates are gulls.** Anyone who joins mid-race flies over the pack as a gull and can drop one chip on the road per lap. The chip works as a small bonus scent for whoever grabs it.
- **Photo finish.** Anything within 0.15 seconds freezes on the noses, holds for a beat, then shows the winner.
- **Two-up teams.** Pairs score their combined places. Tailing your own teammate charges the slingshot faster.
- **Items follow the gap.** Pickups depend on how many seconds you are behind the leader. That works the same with two karts or eight.
- **Town Derby.** Once a week, drivers pick the town they race for. Nelson Bay against Salamander Bay, an hour of live races, one bragging-rights trophy on the map.
- **Clip That.** One tap after the race makes a ten-second replay link of the corner that decided it.

## How the online system fits together

Three jobs stay separate: racing, building towns and remembering results. A busy night of racing never slows course building, and a slow build never interrupts a race.

![Diagram: The server owns the race and each phone makes it feel instant (Online system: browser, race server, course factory)](images/chart-5f798bd27913d95d.png)

+ In every player’s browser
  + Your kart · Moves the instant you steer · Server confirms it after
  + Rival karts · Projected along the road to the present moment
  + Town and dogs · Streets, weather, ears, sound · Never changes the result
+ Race server, Sydney first
  + Race room, one per race · 60 steps a second · Contact, items, laps, bots
  + Matchmaker · Room links and Quick Race · Picks the best region
+ File delivery · Course and art files, cached close to each player
+ Results and ghosts · Cups, postcards, replays · Rebuilt from saved inputs
+ Course builder · Turns street data into a road, checked before use
+ Course store · Frozen course editions · One file for phone and server
+ In every player’s browser → Race server, Sydney first: inputs 60/s
+ Race server, Sydney first → In every player’s browser: race state 20/s
+ In every player’s browser → Race server, Sydney first: join a race
+ File delivery → In every player’s browser: course file
+ Race server, Sydney first (in line with Race room, one per race) → Results and ghosts: inputs and result
+ Race server, Sydney first (in line with Matchmaker) → Course builder: build this town
+ Course builder → Course store
+ Course store → File delivery

The race room saves every player’s inputs. Replays, ghosts and ten-second clips all come from that one small record.

## Making live racing feel instant

Your kart responds the moment you steer, and the server has the final say on everything that matters. [Colyseus 0.18](https://docs.colyseus.io/netcode), an open-source multiplayer framework, now includes the prediction and rewind tools this needs. Its makers also run a [live kart demo](https://colyseus.io/blog/colyseus-018-is-here/) with drift boosts, which is a strong sign the approach suits this game.

| Part | Plan | Why |
| --- | --- | --- |
| What phones send | Steering, brake, drift and item presses, 60 a second | The server works out the race itself, so nobody can send a fake position |
| Server | One room per race, 60 fixed steps a second | One truth for contact, items, laps and finish |
| What comes back | Race state 20 times a second | Smooth enough with prediction, light on mobile data |
| Your kart | Predicted on your device, then gently corrected | No delay in steering |
| Rival karts | Projected forward along the road to the present moment | Side-by-side racing looks side by side |
| Bumps | Sideways nudges with a capped speed loss | Small timing differences stay soft and funny |
| Items | Server decides, using the target’s own steering | If you dodged on your screen, you dodged |
| Start | Lights run on one shared server clock | Everyone gets the same green |
| Dropped player | Dog drives, seat held for 30 seconds | The race never stalls |

### Why rivals need road-aware prediction

The usual method shows other players slightly in the past, with [100 ms](https://docs.colyseus.io/netcode/client-prediction) as the example setting. With a 50 ms round trip, a rival would appear 150 ms behind the truth. At 25 m/s that is 3.75 m, about two kart lengths.

Beagle Kart knows the road ahead, so it can do better. It takes a rival’s last speed and lane, moves them forward along the bend, and blends in the next update.

### Why a custom kart beats a full physics engine here

Online prediction rewinds your kart and replays recent steps many times a second. A small arcade kart is a short list of numbers: position, speed, heading, drift charge and boost. That rewinds cheaply and exactly. Colyseus supports Rapier too, though it notes that an engine’s [internal state isn’t fully rolled back](https://docs.colyseus.io/netcode/client-prediction).

Bounce, ears, tongue and wobble stay on each player’s device. They look wild and never touch the result.

### Three rules that keep it fair

1. The phone and the server run [the same kart code at the same fixed step](https://docs.colyseus.io/netcode/determinism).
2. Every random roll comes from the race seed.
3. A player with a poor connection races on with contact switched off for their kart, so nobody gets shunted by lag.

### Connection choice

Start with WebSocket, which works everywhere. Add WebTransport as an automatic upgrade: it reached all major browsers in March 2026, and iPhones need [iOS 26.4 or later](https://echo.semantic-ui.com/compat). It copes better with patchy mobile signal, and WebSocket stays as the fallback.

## Any town, ready for a full grid

The race hides the build. A three-lap race runs about four minutes, and edition 2 budgets 30 seconds to create a new course. In a Road Trip Cup, towns two, three and four are finished long before anyone needs them.

### Getting a room onto the same road

1. The host picks a town. The builder finds the best loop, or a sprint for a one-road town.
2. The finished course is saved as a frozen edition with its own ID.
3. Every phone and the server load that same file and compare a fingerprint of it.
4. When all fingerprints match, the countdown starts. Scenery can keep arriving after that.

The road itself is tiny. A 1.5 km lap sampled every 2 m is 750 points, or about 12 kB at 16 bytes each. The server only needs that, plus barriers and gates, so rooms open quickly.

### Course rules for live packs

- A staging straight fits eight karts in four rows of two.
- The first corner is wide, with no items and no scent line, so the pack can spread out.
- Each lap has at least two passing spots of 10 m or wider.
- Scent paths fit two karts abreast, and everyone gets their own chance at the boost.
- A clear recovery spot sits behind every checkpoint.

### Updated course scoring

Passing room now counts as much as corner rhythm, because real opponents need space to fight.

| Quality | Edition 2 points | Edition 3 points |
| --- | --- | --- |
| Corner rhythm | 25 | 25 |
| Passing room | 15 | 25 |
| View of the chosen landmark | 20 | 15 |
| Target lap time | 15 | 10 |
| Clear sightlines | 10 | 10 |
| Interesting line choices | 10 | 10 |
| Hills | 5 | 5 |

## Tech stack

One language, TypeScript, covers the game, the server and the shared kart code. That lets two people build and maintain it.

| Job | Pick | Why |
| --- | --- | --- |
| 3D game | Three.js in the browser | No install, runs on phone and laptop |
| Live rooms | Colyseus 0.18 on Node | Rooms, matchmaking, reconnection and prediction in one MIT-licensed package |
| Kart handling | Custom shared TypeScript module | Same code on phone and server |
| Game site | Netlify | Simple deploys and preview links for every change |
| Accounts, cups, results | Supabase | Guests first, sign-in only to keep results across devices |
| Course and art files | Cloudflare R2 | Built for large files served many times |
| Course builder | Python worker using OSMnx and NetworkX | Strong existing tools for finding loops in street data |
| Map picker | MapLibre with a self-hosted map file | Smooth on phones |
| Dogs, karts, town pieces | Blender models in one shared kit | A few pieces remixed into many towns |

Live race traffic goes only through Colyseus. Supabase stores what happened after the flag, which keeps the race loop fast and simple.

## Capacity and cost

Live racing is light enough to start on one small server. These are planning sums, and the first build replaces them with real measurements.

| Measure | Estimate | How it’s worked out |
| --- | --- | --- |
| Data to each player | 5.4 kB a second | 8 karts × 24 bytes, plus 80 bytes of overhead, 20 times a second |
| Data per player per race | 1.3 MB | Four minutes at that rate |
| Rooms per processor core | 10 | Target of 1 ms per step for a full room, leaving 40% spare |
| 1,000 people racing at once | 125 rooms, about 13 cores, 44 Mbit/s | Eight per room |
| 100,000 player starts a month | 131 GB, about 12 rooms at peak | Average of 9 people racing, with a peak ten times higher |

Managed hosting on Colyseus Cloud [starts at US$15 a month per location](https://colyseus.io/pricing) with no player limits and unlimited bandwidth. The framework is also free to run on your own server. For comparison, 131 GB at [Fly.io’s US$0.04 per GB](https://fly.io/pricing.md) for Oceania is about US$5.

Start in Sydney for Australian and New Zealand players. Colyseus lists 32 locations without naming them on its pricing page, so check for Sydney in the picker before subscribing. For mates overseas, the room opens in whichever region gives the slowest player the best connection.

Map preparation, art, sound, weather data and course building sit outside these figures.

## Build order

Each stage is a game you can play with someone, so there is always something to show mates.

![Diagram: Live racing comes first, then every town plugs into it (Build order: six stages, each with a gate)](images/chart-13421bf9811d35ec.png)

*The text below describes the image above and may be incomplete or inexact.*

+ What gets built · Move on when
+ 1\. One corner, two phones (highlighted) · Two live karts, drift, one scent line · Sydney server, test delay switched on (What gets built)
+ Side by side feels solid at 150 ms · and both players want another go (Move on when)
+ 2\. Nelson Bay with mates · Full lap, room links, 8 seats, bots, items · The Yard, howls, your dog drives (What gets built)
+ Eight people finish three races in a row · with no restarts (Move on when)
+ 3\. Road Trip Cup · Course builder for three contrasting regions · Each mate’s town becomes a round (What gets built)
+ Four mates race four towns in a night · without waiting on a build (Move on when)
+ 4\. Home and Away · Ghosts, solo Clean Run, postcards, clips · Cups for mates in different time zones (What gets built)
+ Old challenge links reopen exactly · and mates finish the return leg (Move on when)
+ 5\. Quick Race public beta · Public rooms, featured towns, reporting · Weekly Town Derby (What gets built)
+ A race starts within 30 seconds of a tap · on phone and laptop (Move on when)
+ 6\. The world · More server regions and scenery kits · Clubs, seasons, play inside Discord (What gets built)
+ Each new region meets the same targets · for feel, loading and fairness (Move on when)
+ Side by side feels solid at 150 ms → 2. Nelson Bay with mates
+ Eight people finish three races in a row → 3. Road Trip Cup
+ Four mates race four towns in a night → 4. Home and Away
+ Old challenge links reopen exactly → 5. Quick Race public beta
+ A race starts within 30 seconds of a tap → 6. The world
+ 1\. One corner, two phones — Side by side feels solid at 150 ms
+ 2\. Nelson Bay with mates — Eight people finish three races in a row
+ 3\. Road Trip Cup — Four mates race four towns in a night
+ 4\. Home and Away — Old challenge links reopen exactly
+ 5\. Quick Race public beta — A race starts within 30 seconds of a tap
+ 6\. The world — Each new region meets the same targets

## First build: one corner, two phones

The smallest useful version is Chip Van Bend with two real people on it. Grey boxes are fine. One beagle with floppy ears is compulsory.

- [ ] One 90-degree bend with an inside line, a scent line and a short straight each side
- [ ] One kart with steer, brake, drift and boost, on touch and keyboard
- [ ] A room link that puts two people on the same start line
- [ ] Instant steering, road-aware rivals and soft bumps
- [ ] Hot scent for the kart behind
- [ ] A hidden switch that adds 50, 100, 150 or 200 ms of delay
- [ ] A bot that takes over when a player closes the tab
- [ ] A rematch button that restarts within three seconds

### It’s working when

| Test | Target |
| --- | --- |
| Side-by-side karts agree on both screens | Within 1 m at 100 ms round trip |
| Correction to your own kart | Usually under 0.3 m, never a visible jump in normal driving |
| Frame rate on a mid-range phone | 60 fps, with 30 fps as the floor |
| Dropping and rejoining | Back in control within five seconds |
| Fun | Players hit rematch without being asked |

## Decisions to make next

| Decision | Recommendation | Why |
| --- | --- | --- |
| Grid size | Eight | Fits a friend group and four rows on a 10 m road |
| Headline mode | Road Trip Cup | Nothing else sells “your town” and “your mates” at once |
| Hot scent strength | 3.0 seconds against 2.5 | A nudge for the chaser that skill can still beat |
| Items in public races | On, with an items-off room option | Party feel by default, pure racing for mates who want it |
| Look | Chunky, sun-faded, hand-painted | Reads on a small screen and forgives simple buildings |
| Player names | Pick from a word list for public races | Friendly from day one, with no chat to moderate |
| Age audience | Still open | It shapes sign-in, privacy and public matchmaking |
| Final name | Still open | Check trade marks before any public launch |

## Sources

Pages opened for this edition. Edition 2 holds the 45 references for maps, licensing, rendering and course design.

- [Colyseus netcode overview](https://docs.colyseus.io/netcode): prediction, rewind and smoothing tools in version 0.18
- [Colyseus client prediction](https://docs.colyseus.io/netcode/client-prediction): example delay and physics engine behaviour
- [Colyseus determinism rules](https://docs.colyseus.io/netcode/determinism): shared code, fixed step and random numbers
- [Colyseus 0.18 release](https://colyseus.io/blog/colyseus-018-is-here/): kart demo and performance changes
- [Colyseus pricing](https://colyseus.io/pricing): hosting price, bandwidth and licence
- [WebTransport compatibility notes](https://echo.semantic-ui.com/compat): browser support and the iOS version needed
- [Fly.io pricing](https://fly.io/pricing.md): bandwidth rate for Oceania
