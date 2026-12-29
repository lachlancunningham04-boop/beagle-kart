# Regional kit: Australia's east coast

Handoff notes, 2026-12-27. Branch `b/east-coast-kit`. **Research and planning only: no game code is written yet.**

The goal is towns that look like the place they are in, chosen in layers: continent,
region, state or area, city, plus culture, worship and flags. This first kit runs from
North Queensland to Tasmania. Later kits (say Europe, Latin, Spanish, Galicia) should
slot into the same layers.

## Build order

1. **Region format.** Add something like `packages/town/src/regions.ts`, picked from
   `facts.where` and saved as an optional `region` in the town file. Older towns lack it,
   so the client must fall back safely.
2. **Map tags.** Add `religion`, `denomination` and `gauge` to `TAGS` in `gather.ts`.
3. **Houses and shops** in `buildings.ts` and `skins.ts`: Queenslander on stumps, Far North
   concrete deco shops, NSW fibro, brick houses and walk-up flats, Victorian iron-lace
   terraces and cream brick, Tasmanian sandstone Georgian and weatherboard cottages.
4. **Worship:** timber church on stumps, then mosque, temple and gurdwara instead of the
   plain hall they all get now.
5. **Set pieces:** bathing boxes, stinger nets, ocean pools, lifeguard towers, cane trains,
   trams, local gauges and train colours, kerbs, flags on poles.
6. **Check on real towns** down the coast: Innisfail, a Brisbane suburb, Woolgoolga,
   Brighton (Melbourne), Battery Point. Then typecheck, tests, download size, pictures.

Most of this can be drawn by rules in code with almost no extra download. Use Blender only
for shapes that are hard to do in code.

## Still to find out

- Melbourne trams, regional trees, and how shop strips differ by state.
- A source for Far North low-set concrete block houses, and for Sydney flats' roof shapes.
- State flag rules other than NSW.

## Research

Much of this comes from search summaries, not from reading the source pages. Check any
exact number or colour before relying on it.

- *Queensland houses* ([Queenslander](https://en.wikipedia.org/wiki/Queenslander_(architecture))): single-storey painted timber raised on stumps, "traditional 2.8 m" but varying with the ground; steep gabled corrugated iron roof; verandahs partly round the house, never the whole way; prominent outside front stairs; underfloor sometimes screened with timber battens; fanlights. Brisbane's Ashgrovian type has one big front gable with smaller ones behind and stairs that dominate the front yard. Also found in northern NSW.
- *Far North Queensland*: Innisfail lost its timber buildings in the 1918 cyclone and was rebuilt in concrete and brick, largely Art Deco, with locally inspired motifs (Van Leeuwen brothers); see [the Cassowary Coast booklet](https://cassowarycoast.qld.gov.au/downloads/file/4202/2022-tropical-art-deco-booklet) and [Johnstone Shire Hall](https://en.wikipedia.org/wiki/Johnstone_Shire_Hall). Cyclone Althea (1971) led to stronger building rules, Townsville first, statewide code in 1982 ([Cyclone Althea](https://en.wikipedia.org/wiki/Cyclone_Althea)). No source found yet for low-set concrete block houses.
- *House styles by period* ([Australian residential architectural styles](https://en.wikipedia.org/wiki/Australian_residential_architectural_styles)): Old Colonial Georgian, symmetrical with small multi-paned windows (Sydney, Tasmania); Victorian Georgian in weatherboard, red brick or bluestone with bullnose verandah; Victorian Filigree cast iron verandah screens (major cities, listed as especially Queensland and Victoria); Federation Queen Anne and Bungalow; Californian Bungalow with low roof and deep porch; post-war weatherboard or fibro fisherman's cottage (coast, working-class areas); triple-front cream brick 1950s–60s (Melbourne, Sydney, Adelaide suburbs); L-shaped brick veneer 1945–55.
- *NSW fibro* (search summary only): post-war shortage made fibro (asbestos cement sheet) common, cheap and quick; early beach houses were simple undecorated shapes with fibro walls and roof; South Coast fibro shacks were holiday homes ([Camden fibro cottage](https://camdenhistorynotes.com/2014/06/29/the-camden-fibro-cottage/), [beach shack history, UTS](https://www.uts.edu.au/news/2025/01/complex-history-beach-shacks), [Bayside NSW fibro guide](https://www.bayside.nsw.gov.au/sites/default/files/2023-02/fibro_moderne_houses_guide.pdf)).
- *Flats* (search summary only): red-brick walk-up flats in both Sydney and Melbourne; "six-packs" are two to three-storey brick walk-ups, often raised on posts with parking underneath ([Pickett's six-pack paper](https://www.aicomos.com/wp-content/uploads/2009_UnlovedModern_Pickett_Charles_SixPack_Paper.pdf), [UTS on 1960s blocks](https://www.uts.edu.au/news/2022/11/remaking-our-suburbs-1960s-apartment-blocks)). Hipped tile roofs for Sydney's were not confirmed.
- *Tasmania*: Battery Point has Georgian sandstone cottages, conjoined workers' cottages, some iron lace verandahs; timber common all through; corrugated iron replaced shingles; Launceston went Victorian-Edwardian in the mining boom while the south stayed Georgian ([Discover Tasmania](https://discovertasmania.com.au/experiences/stories/historic-buildings), [Tasmanian heritage styles](https://heritage.tas.gov.au/useful-resources/education-resources-for-schools/architectural-styles)). South Hobart: single-storey conjoined and free-standing workers' cottages, mid to late 1800s, in weatherboard (some with attics), brick or sandstone, with corrugated iron roofs; mostly one and two-storey detached houses around them, gardens with European trees; Sandy Bay similar ([South Hobart data sheets](https://www.hobartcity.com.au/files/assets/public/development/planning-schemes/reports-and-studies/south_hobart_-_2_-_data_sheets.pdf)).
- *Rail*: Queensland and Tasmania (TasRail) use 1,067 mm narrow gauge ([Rail gauge in Australia](https://en.wikipedia.org/wiki/Rail_gauge_in_Australia)). NSW is standard 1,435 mm; Melbourne suburban and most regional Victorian lines are 1,600 mm broad, with some standard gauge (search summary). Queensland cane railways: 610 mm gauge, roughly 3,500–4,000 km, run June to December, locos up to 520 kW ([LRRSA](https://lrrsa.org.au/LRR_SGRz.htm), [Railway Gazette](https://www.railwaygazette.com/data/queensland-sugar-cane-railways/53010.article)). Tasmania's regular passenger trains stopped in July 1978 and TasRail is freight only, so Tasmanian towns should get freight trains, no carriages ([Rail transport in Tasmania](https://en.wikipedia.org/wiki/Rail_transport_in_Tasmania)). Colours from search summaries: V/Line purple ([VLocity](https://en.wikipedia.org/wiki/V/Line_VLocity)); XPT first red, black and orange "Candy" ([XPT](https://www.wikipedia.org/wiki/XPT_(Train))); Queensland Tilt Train given both as yellow, purple and silver and as silver, yellow and maroon, unresolved ([Tilt Train](https://en.wikipedia.org/wiki/Tilt_Train)). Use colours only, no logos.
- *Beaches*: 82 brightly painted bathing boxes at Brighton (Dendy Street Beach), over 1,300 beach boxes around the Mornington Peninsula ([Bayside council](https://bayside.vic.gov.au/facilities-venues/brighton-beach-bathing-boxes), [Wikipedia](https://en.wikipedia.org/wiki/Brighton_Bathing_Boxes)). North Queensland stinger net enclosures, typically November to May: Four Mile Beach, Townsville, Etty Bay, Mission Beach, South Mission Beach, Kurrimine ([Cassowary Coast](https://www.cassowarycoast.qld.gov.au/Living-Here/Places-and-Spaces/Patrolled-Beaches), [Townsville](https://www.townsville.qld.gov.au/about-council/news-and-publications/media-releases/2025/november/stinger-season-kicks-off-with-net-installation)). NSW ocean pools: sources say 59 active or over 60, Ballina to Bermagui; usually concrete walls on a rock shelf; Wylie's Baths is 50 by 30 m with walls on four sides ([ocean pools](https://www.wikipedia.org/wiki/Ocean_pools_in_Australia), [Wylie's Baths](https://apps.environment.nsw.gov.au/dpcheritageapp/ViewHeritageItemDetails.aspx?ID=5050360)). Gold Coast: 39 numbered, elevated yellow lifeguard towers; swim between the red and yellow flags ([City of Gold Coast](https://www.goldcoast.qld.gov.au/Things-to-do/Gold-Coast-beaches/Lifeguards)).
- *Worship* (search summaries): Woolgoolga has two Sikh temples, one with gold and white onion domes and scalloped arches ([SBS](https://www.sbs.com.au/language/english/australia-s-first-sikh-temple-gets-a-new-building)); Innisfail's red and gold Lit Sing Gung Chinese temple dates from 1941 ([aumuseums](https://aumuseums.com/node/1503)); many Queensland churches were weatherboard on stumps with steep gabled corrugated iron roofs ([State Library of Queensland](https://www.slq.qld.gov.au/blog/stump-capping-ceremonies-laying-foundation-queensland-weatherboard-building)).
- *Roads*: Melbourne bluestone (basalt) kerbs, channels and pitched laneways ([The Conversation](https://theconversation.com/from-molten-lava-to-cobbled-laneways-how-bluestone-shaped-melbournes-identity-118755)); older Sydney/Parramatta kerbs in sandstone, trachyte or bluestone; Queensland modern concrete kerbs, with old stone kerbing in Charters Towers.
- *Flags*: the Aboriginal flag's copyright belongs to the Commonwealth and is free to use in any medium except making and selling flags commercially; follow respectful use ([indigenous.gov.au](https://www.indigenous.gov.au/news-and-media/announcements/free-use-aboriginal-flag-secured-all-australians), [Allens](https://www.allens.com.au/insights-news/insights/2022/12/Australian-Government-reframes-its-public-licence-of-the-Aboriginal-Flag/)). Reproducing the Torres Strait Islander flag needs written permission first from the Torres Strait Island Regional Council, credit to Bernard Namok where appropriate and the original colours ([TSIRC](https://tsirc.qld.gov.au/our-work/torres-strait-islander-flag)). No permission has been sought.
- *National and state flags* (search summary): the Australian National Flag can be used commercially without formal permission, if shown accurately and with dignity ([PM&C](https://www.pmc.gov.au/resources/australian-flags-booklet/part-2-protocols-appropriate-use-and-flying-flag/commercial-use-flag-or-flag-image)). State rules differ, and NSW restricts its flag in connection with trade or business without permission. Check each state before drawing its flag.
- *Main streets* (search summary): older shops have parapets and post-supported verandahs; from the 1910s councils began requiring cantilevered awnings without posts. Old upper floors and parapets often survive above the awning ([Victorian shops example](https://vhd.heritagecouncil.vic.gov.au/places/22225)). State-by-state differences not found.
- *Industry* (search summary): North Queensland has sugar mills and huge bulk sugar sheds at ports such as Mackay ([bulk sugar terminals](https://www.canegrowers.com.au/bulk-sugar-terminals)); Latrobe Valley has brown coal power stations, with Hazelwood closed in 2017 ([Latrobe Valley](https://en.wikipedia.org/wiki/Latrobe_Valley)); Tasmania has apples and hardwood timber ([Tasmanian apples](https://en.wikipedia.org/wiki/Tasmanian_apples)). Hunter coal was searched for but not confirmed.

### High rises, shops and utilities

- Precast towers: [AHURI](https://www.ahuri.edu.au/designing-australias-public-housing/high-rise-pre-cast-towers)
- Gold Coast: [Kinkabool](https://apps.des.qld.gov.au/heritage-register/explorer/detail/?id=601477), [thin towers](https://theurbandeveloper.com/articles/gold-coast-skyline-a-new-frontier-for-wafer-towers)
- Homes over shops: [Byron Bay](https://www.planning.nsw.gov.au/sites/default/files/2023-10/bay-street-shops-and-apartments-byron-bay-case-study.pdf), [Lismore](https://www.lismore.nsw.gov.au/files/assets/public/4.-building-amp-planning/2.-strategic-planning/documents/shop_top_housing_brochure.pdf)
- Shopping centres: [The Conversation](https://theconversation.com/dawn-of-the-dead-mall-will-we-follow-the-us-and-dump-the-shopping-centre-3507)
- Exchanges and substations: [Brisbane](https://heritage.brisbane.qld.gov.au/heritage-places/2118), [NSW](https://apps.environment.nsw.gov.au/dpcheritageapp/ViewHeritageItemDetails.aspx?ID=5011967)

### Bridges and tunnels

- Queensland: steel trusses ([Dickabram](https://www.wikipedia.org/wiki/Dickabram_Bridge), [Burdekin](https://en.wikipedia.org/wiki/Burdekin_Bridge)); concrete arches ([Lockyer Creek](https://apps.des.qld.gov.au/heritage-register/detail/?id=600495), [Lamington](https://apps.des.qld.gov.au/heritage-register/detail/?id=600721)).
- NSW: over 400 timber truss road bridges built 1856–1936 ([strategy](https://www.transport.nsw.gov.au/operations/roads-and-waterways/environment-and-heritage/heritage/timber-truss-bridges/timber-truss)); brick rail tunnels with stone mouldings ([Lapstone Hill](https://apps.environment.nsw.gov.au/dpcheritageapp/ViewHeritageItemDetails.aspx?ID=1170262)).
- Victoria: bluestone arches on the Geelong–Ballarat line and timber trestles ([list](https://pocketoz.com.au/rail/bridges-vic.html)). Girders on bluestone walls for Melbourne's suburban lines is our guess.
- Tasmania: sandstone arches ([Richmond](https://heritage.engineersaustralia.org.au/wiki/Place:Richmond_Bridge), [Ross](https://en.wikipedia.org/wiki/Ross_Bridge)).
- Clearance: 5.4 m over main roads, 4.6 m over local ones ([Wikipedia](https://en.wikipedia.org/wiki/Clearance_(civil_engineering))). Ours are 6 m or more over the lap, to fit the camera.

## Built so far (2026-12-28)

- **Region layers**: `packages/town/src/regions.ts`. Add a place there; the smallest one wins.
- **Buildings**: 18 styles, including Queenslander, fibro, terrace, cream brick, Georgian and Innisfail deco, plus temple, mosque and gurdwara.
- **Beaches**: stinger nets (North Queensland), guard towers and flags, ocean pools (NSW, only where the map has one), bathing boxes (Port Phillip).
- **Rail**: cane trains on narrow track, trams, freight only in Tasmania, and each state's gauge.
- **Trees**: Tasmania is gum trees with oaks in the streets, not an English wood.
- **Checked on real towns**: Innisfail, Palm Cove, Gordonvale, Paddington, Fitzroy, Bronte, Battery Point (pictures); Mossman, Burleigh Heads, Woolgoolga, Brighton, Rye (counts only).
- **High rises**: real heights and podiums where the map has them. Gold Coast balcony towers, precast slabs, glass offices, hotels and older walk-up blocks, mixed by region (`towers` in `regions.ts`).
- **Shops and mixed use**: homes over shops, shopping centres, big stores with their own car parks, cinemas, showrooms.
- **Utilities**: telephone exchanges, substations, pumping stations, multi-storey car parks.
- **Famous places**: from Wikidata (CC0), used for real tower heights, lap marks and names on the map. In-game signs stay invented.
- **Bridges and tunnels**: overhead railways, roads and footbridges with ramps and piers, bridges the lap drives over (or through, for a truss), tunnels with a hill on top, and tunnel mouths and culverts beside the road. Planned in `packages/town/src/spans.ts`, drawn in `apps/client/src/scene/spans.ts`, styles in `spans` in `regions.ts`. Seen in pictures: Brighton, Burleigh Heads, Mudgee, Woolgoolga, Battery Point, Katoomba.
- **Checked on real towns** (pictures): Surfers Paradise, Melbourne, Chermside, Hobart.

Known gaps:

- **Landmarks from Cape York to Hobart**: 191 real ones in `packages/town/src/icons.ts`. Eleven have a model of their own (below) and the rest share one by type: lighthouses, churches, clock towers, town halls, mills, stadiums, towers, mountains and so on, sized to fit. All but a handful have their spot from OpenStreetMap, and the ground under them from the terrain maps. **Most of their heights came from memory, not a source**, so check one before quoting it.
- **Big things**: every town with nothing famous close by gets a silly one near the start. `bigthings.ts` has 127 towns where the choice is obvious (Bowen's mango) and 69 areas with a list each for everywhere else, 105 different things in all. Those lists are our own idea of what each area is known for, from memory. The models are our own generic ones, not copies of the real sculptures.
- Eleven landmarks have models of their own (`apps/client/src/scene/landmarks.ts`, placed by `packages/town/src/landmarks.ts`): Harbour Bridge, Opera House, Sydney Tower, Story Bridge, Wheel of Brisbane, Q1, Flinders Street Station, Arts Centre spire, MCG, Tasman Bridge and Kiama lighthouse. Places and outlines come from OpenStreetMap and overall sizes from Wikipedia; for example [Story Bridge](https://en.wikipedia.org/wiki/Story_Bridge), [Tasman Bridge](https://en.wikipedia.org/wiki/Tasman_Bridge), [Wheel of Brisbane](https://en.wikipedia.org/wiki/Wheel_of_Brisbane) and [Kiama Light](https://en.wikipedia.org/wiki/Kiama_Light).
- Estimated, not sourced: the Harbour Bridge's pylons and steelwork, the order of the Opera House's shells, Flinders Street's colours, which way the wheel faces, and where the Tasman Bridge is highest.
- Before the game makes any money, check the rules on using the Opera House's name and image. Nobody has looked into them yet.
- Very short skybridges between buildings are left out, and no train ever stands on a bridge.
- Wikidata is slow at times. After 9 seconds a town is built without its famous places.
- Shopping centres have mostly blank walls and some roof parking. That is how they look to us; no source found for it.
- Rye and Brighton get no bathing boxes: the map has no beach at Rye, and Brighton's lap is too far from the sand.
- Woolgoolga's Sikh temples are outside its lap, so they don't show.
- Not made: cane sheds, power stations, orchards, low-set concrete block houses, state flags.
- Tram colours and flag measurements came from memory and still need checking against a source.

## Where the code goes

These are the notes from before any of it was built.

Read these files a section at a time; several are long. Line counts and numbers are as of
2026-12-27.

- **`apps/client/src/scene/buildings.ts`** (601 lines): draws every building in code, not Blender. This is where regional housing would go.
  - `Heap` helpers (z is up): `stand(x,y,z,turn)`, `face(points, paint, skin, uv, shade)`, `box(w,d,h,at,paint,skin,{top,bottom,taper})`, `panel(wall,t,z,off,w,h,paint,skin,times)`, `shelf(wall,t,z,off,w,deep,h,paint,skin,drop)`, `roof(w,d,z,rise,eave,paint,skin,gable|null)` (null means hipped).
  - `Wall(part, side, w, d)` with `.length`, `.normal`, `.spot(t,z,off)`.
  - `Builder.build()` calls the method named by `b.kind` (`shop, pub, flats, house, hall, shed, garage, works, market, office, station, church`). Private helpers: `each`, `walls`, `front`, `bare`, `world`, `body(w,d,h,skin,paint,top)`, `windows(wall,z,w,h,every,sill)`, `flatRoof`, `pitched(w,d,z,steep,eave,gable,skin)`, `hang` (sign), `pot`, `shopfront`, `frontDoor`, `beside`, `roller`.
  - `house()` today is the same everywhere: random skin (board, board, plaster, brick), 40% gabled, pitch 0.2–0.27, level height 2.8, a 4.4 m porch with two posts. `pub()` has a two-storey verandah. `church()` is brick with a tower and spire.
  - Exported as `putUp(b, ground) → {geo, signs, pots}`.
- **`apps/client/src/scene/skins.ts`** (first 80 lines read): 64-pixel canvas tiles, `SKINS = {name: {metres, draw(g, random)}}`; seen so far plain (4 m), plaster (2.4), board (1.6), plank (1.7), roof (1.9). Others in use: brick, metal, window, shopfront, glass, rock, leaf, paver. A new material (fibro sheet, sandstone, bluestone) is one more entry here, with no download.
- **`packages/town/src/buildings.ts`** (332 lines): `putBuildings(site, names, stations)` picks the kind (`KINDS`, `kindOf`), trims, finds fronts, sets `levels`, `floor`, `low`, `roof`, `wall`, `trim`, `seed`. Colours come from `FINISH[survey.environment]` (tiles, tin, homes, bricks), plus `SHOP_WALLS`, `AWNINGS`, `ACCENTS`. mosque|temple|synagogue|shrine|religious all become plain "hall"; only church|chapel|cathedral become "church". That is the gap to fill for religion. Exports `nearestOf` and `cornersOf`.
- **`packages/town/src/plan.ts`**: `planTown(survey, lap)` makes `Site`, `Names`, `lay(site)`, `putBuildings(site, names, laid.stations)`, `shores`, `paintTown`, `grow`, then returns the `TownFile` with `environment: survey.environment, winter: winterOf(survey.facts), surfaces: surfacesOf(site)`. A region would be added here the same way.
- **`packages/town/src/survey.ts`**: `survey(facts, id)` returns `{facts, environment, shops, sea, water, seaward, land, laps}`; `environmentOf(facts, sea)` is called here, so a `region` could sit beside it. Landmarks worth passing are railway, station, silos, river, park and factories.
- **`packages/town/src/gather.ts`**: `Facts.where` is `[lat, lon]` of the main street. The kept `TAGS` list has no `religion`, `denomination`, `building`, `gauge` or `operator`, so those must be added for worship and rail detail (saved `facts.json` files won't have them until fetched again). `TRACKS` covers rail|light_rail|tram|narrow_gauge|preserved|disused|platform|station|halt|level_crossing. `amenity~parking|place_of_worship|school|fuel` ways are already asked for. The search result's `long` name has state and country, but `gather` only gets `name` and `where`.
- **`packages/town/src/environment.ts`** (89 lines): `climate`, `environmentOf`, `winterOf`, `GROWS`, `FINISH`. Rules:
  ```ts
  const SNOWLINE = 1300; const PEAKS = 2000; const HIGHLANDS = 1500;
  australia = lat > -45 && lat < -10 && lon > 112 && lon < 154
  s → snow; d → australia ? outback : desert;
  (|lat|>30 && high>SNOWLINE && c|n) || (|lat|>36 && high>PEAKS) → snow;
  t → high > HIGHLANDS ? green : tropics; c|n → green;
  australia → sea ? coast : bush; m → sunny; sea && |lat|<31 ? coast : green
  winterOf: k|n|s → "snowy"; c && |lat|>30 → "cool"; else "mild"
  ```
  On the east coast this gives tropics (Port Douglas), coast, bush, green (Hobart, St Helens Tas), snow (Thredbo).
- **`packages/town/src/types.ts`**: `Kind` union, `Building {kind, turn, parts [x,y,w,d][], levels, floor, low, roof, wall, trim, seed, near, fronts}`, `Paint`, `Environment`, `Winter`, `Surface` = asphalt|concrete|setts|dirt, `Lines` (`rails` sort rail|old|tram, `platforms`, `gaps`, `bridges`, `wires`), `Spot = [x, y, turn, scale, tint]`. `TownFile` has optional fields for things older towns lack (`environment?`, `winter?`, `surfaces?`, `lines?`), so make `region?` optional in the same way.
- **`apps/server/src/towns.ts`**: `checkTown` accepts extra top-level fields it doesn't know, so an optional region field shouldn't need a protocol change. Limits: 500,000 bytes zipped, 2,500,000 unzipped, each list up to 20,000, each kind of `things` up to 5,000. It doesn't check a region's shape, so the client should fall back safely on unknown values.
- **`packages/town/src/growth.ts`** (280 lines): `grow`, `trees`, `seaside` (umbrella, chair, towel, ball, board every 9 m of beach within 110 m of the lap; yacht, cruiser, sailboat), `dress` (crowds, poles, gates, bunting, hills). Things are put with `put(what, x, y, turn, scale, tint)`. `site.free`, `taken.disc`, `site.beach.near` keep things apart.
- **`packages/town/src/infrastructure.ts`** (535 lines). `lay(site)` puts big things down first and returns `Laid {lines, stands, cover, ground, stations, busy}`; `furnish` puts small things round the buildings. Constants `TRACK = 3.6`, `TRUCK = 14.6`, `LONGEST = 7`, `MOST = 60`, `VIEW = 130`; `facing(heading) = heading + π/2`.
- **`packages/town/src/paint.ts`** (parts seen): `STREET: Record<Surface, Paint>`; kerbs are painted as `line(ground, "kerb", w.line, widthOf(w) + 3.4)` at line 82, so bluestone or sandstone kerbs can be a colour choice. `surfacesOf(site)` gives the lap's surfaces. `streets.ts:26` `surfaceOf` turns cobble/sett/paving_stones/brick into setts.
- **`packages/town/src/yards.ts`** (149 lines): footpaths outside shops, car parks, drives, spare ground.
- **`apps/client/src/scene/looks.ts`**: `Look` per environment (`paints` including `kerb`, `setts`, `brick`; `tar`, `verge`, `kerb`, `hills`, `sky`, `weather` and so on); `lookOf({environment, winter})`. A region could override a few of these.
- **`apps/client/src/scene/lines.ts`**: `GAUGE = 1.435 / 2` is fixed for every railway, and sleepers are 2.5 m long; make both depend on region (cane 0.610, Queensland/Tasmania 1.067). `STOCK = {engine, carriage, hopper, flatcar}` gets tipped to the ground, so a new cane loco, cane bin or tram kind must be added to it. `furniture(big, small, things)` draws `TALL` and `LITTLE` shapes with `toy(tint)` colours from `TOYS`. Trams are drawn flush with the road (sort "tram").
- **`apps/client/src/scene/kit.ts`**: `PAINT` colours, `seeded`, `Batch` with `within(matrix, build)`, `add(shape, paint, {at, turn, scale, skin})`, `box(...)`, `give(geo)`.
- **`apps/client/src/scene/works.ts`** (498 lines): shapes drawn in code, `type Shape = (batch, paint, tint) => void`, front to +z, trains along x, registered in `TALL` (seen from far: engine, carriage, hopper, flatcar, silo, tank, watertower, chimney, mast, lighthouse, pylon, powerpole, transformer, servo, floodlight, container, shelter, toilets, rotunda, playset, swings, goal, posts, crossing, lights) or `LITTLE` (gone a street away: hoop, net, bench, bin, bbq, bubbler, fountain, postbox, phonebox, bikes, memorial, cannon, flagpole, busstop, lamp, pallets, drums, forklift, skip, trolleys, reeds, duck). `flagpole` is a plain striped flag now; `posts` are rugby posts. New small pieces go here and get placed from `infrastructure.ts` `furnish` or `growth.ts`.
- **`apps/client/src/scene/anywhere.ts`** (325 lines): `buildTown(road, file, kit)` draws the file: `putUp` for buildings, `railways`, `bridges`, `furniture`, `litter`, `marina`, `horizon`, `lamps`.
- **Other client scene code:** `weather.ts`, `models.ts` (`loadKit`, `loadModels`), `unpack.ts`, `town.ts`, `street.ts`, `canvas.ts`. `apps/client/src/maker/{main,map,worker}.ts` (`PLACES`, `TREES`). Other planning code: `names.ts` (made-up shop names), `climate.ts`.
- **Blender pipeline in `tools/map-builder/`:** `kit.py`, `plants.py` (jacaranda, oak, birch, fir, bare, cypress, olive, mulga, cactus, coco and others → `art/kit/plants.model.gz`, 53 KB, about 10 s), `shapes.py`, `paint.py`, `bake.py`, `build.py`, `pack.py` (`.model.gz`, must match `unpack.ts`), `climate.py`, `README.md`. When adding a tree: say where it grows in `environment.ts` and its map colour in `maker/map.ts`.
- **`packages/town/test/town.test.ts`**: uses saved facts in `packages/town/test/facts/<town>.json.gz` (nelson-bay, temora); the test "the whole world makes sense" has 22 places; add wrongly reported places there.
