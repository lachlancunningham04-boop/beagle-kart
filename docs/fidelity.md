# Beagle Kart | How to make a lap recognisable from the driver's seat

Start with one Nelson Bay lap. Keep the art direction and lock the camera, weather, seed and route. Compare the same bends, shopfronts and water views before adding new props. The strongest candidate is the distance between the kart, the kerb and the front wall.

## What the saved maps tell us

Run `node tools/fidelity.mjs` from the extracted project root with Node 24. Results in fidelity.csv use the supplied snapshots, not today's live services.

| Town | Street km | Width or lanes by length | Outlines with height or floors | Median footprint overlap |
|---|---:|---:|---:|---:|
| Nelson Bay | 18.15 | 0% | 725/751 | 98.0% |
| Palm Cove | 9.91 | 0% | 314/552 | 97.6% |
| Temora | 25.58 | 1.51% | 1,273/1,349 | 98.3% |
| Walhalla | 3.58 | 21.16% | 5/92 | 97.7% |

Street length sums ways in the six DRIVEN classes excluding areas and tunnels as in streets.ts. Width follows the numeric parser's 2.5–30 m range. Lane counts only provide an estimate. These are whole snapshot figures, not selected lap statistics. A populated height can itself be an estimate.

Overlap is intersection divided by union on a 0.5 m grid aligned to the building. I ran the actual blocks(shape,5) near-road approximation on 2,609 outlines of 40–9,000 m². Only eight fell below 80%. This tests reconstruction of already imported shapes. It cannot detect bad source data, lost wings at tile seams, later trimming, missing buildings, inaccurate facades or wrong placement. No real-world accuracy percentage can be inferred from it.

## First experiment — preserve the street cross-section

1. In packages/town/src/streets.ts, return the source of each width alongside the value. Retain parking, sidewalk, kerb and cycle lane tags in gather.ts. Parse units explicitly. Distinguish through lanes, parking and footpaths to avoid counting parking twice. For the pilot, trace both kerbs at 20 perpendicular sections on licensed, georeferenced aerial imagery. Check image alignment against visible control points, record the date and exclude tree-obscured edges. Fit per-class defaults on ten sections and reserve ten for validation.
2. Instrument lap.ts roadWidth and the final sampled road. ROOM currently sets 9 m street, 10 m dirt and 7 m walk minima. A centred 7 m residential default becoming 9 m moves each edge 1 m outward before corner processing. Log source width, estimated width, final width and lateral centre shift every 5 m. In buildings.ts log before/after trimmed polygons and rejection reasons. Plot these over the input. Check whether missing storefronts cluster near widening.
3. Add an optional faithful sightseeing preset. For racing, rank fair routes by least widening and fewest building conflicts. Where safe, use actual paved shoulders for extra space. Keep visible kerbs and collision boundaries consistent. Preserve the existing race fallback when no faithful route passes kart/src/fair.ts. Freeze any changed geometry in the shared town and validate it on the server.
4. Anchor the first three recognisable views manually using verified reference photos. Match the camera height, heading and horizontal field of view first. Compare corner radius, wall setback, roofline, gaps between trees and visible water. A misplaced tree can hide a correct headland.

## Next changes in order

- **Height and skyline.** buildings.ts converts metres to storeys, then scene/buildings.ts and local.ts rebuild height with style-specific constants. Carry a validated total height through to the renderer, reserve space for the roof, and use floors for window spacing. Keep part base elevations. Start here in Nelson Bay and Temora. In Walhalla prioritise acquiring data first.
- **Terrain and trees.** [Geoscience Australia ELVIS](https://www.ga.gov.au/scientific-topics/national-location-information/digital-elevation-data) lists LiDAR, elevation and derived surface products. Check actual survey footprints, dates, vertical datums and redistribution terms per town. Compare against Mapterhorn before replacing it. For a pilot, precompute ground and canopy tiles from classified returns, estimate roof elevation above adjacent bare ground excluding vegetation, and preserve bridge decks separately. In gather.ts one incomplete zoom 14 set triggers a full zoom 12 fallback and missing pixels can then become zero. Retain valid fine tiles, blend aligned coarse data at boundaries and flag unresolved gaps. Test a missing tile on a hillside.
- **Building identity.** [Overture's schema](https://docs.overturemaps.org/schema/reference/buildings/building/) includes optional facade_color, facade_material, roof_shape, roof_material, roof_color and min_height. Count actual fields in the shipped PMTiles layer before building support. Compare a sample against [source buildings](https://docs.overturemaps.org/guides/buildings/). If the tile export strips fields, prepare a small ID-keyed supplement. Union clipped fragments by ID in projected coordinates and keep holes and disconnected rings. Today gather.ts takes the first ring and largest fragment. Prioritise waterfront complexes and distinctive corner buildings. Keep seeded defaults for unknowns.
- **Local identity.** Match verified entrances and business locations to the correct street face. Keep invented shop signs out of a reference mode. Use colour families and simple roof silhouettes from licensed photos. Record source, observation date, permission and confidence per override.

## Where a browser model earns its keep

A text model cannot observe a missing kerb. Try a small open-weight image classifier or segmentation model in the maker only. Train or adapt on permitted local imagery. Start with canopy masks and roof colour classes. Use overhead images for roofs and street-facing images for facades. Project aerial masks with their geotransform, erode roof footprints before sampling and reject shadows or heavy occlusion. Compare with a simple median-colour baseline on held-out blocks. Avoid inferring exact heights from one photo.

Use [ONNX Runtime Web](https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html) in a worker with feature detection, optional WebGPU and a tested WASM or skip path. Check weight and training-data licences separately. Cache by model version and imagery revision. Save accepted labels once in the shared file. Never require inference on each racer. A small language model could normalise ambiguous shop descriptions into an allowed trade list, with an unknown option. Test against existing rules before shipping any weights.

## Decide whether it worked

Capture 12 fixed views at kart height, including a roundabout, shop row, waterfront and hill crest. Compare baseline, street-only and street-plus-height builds. Suggested pilot targets, subject to reference precision, are median held-out kerb error under 1 m, median front-wall error under 2 m and at least 9 of 12 blind local preferences for the new views. Report 90th percentile errors too. Check route fairness, collision alignment, compressed bytes, phone build time and frame time. Repeat on Palm Cove for canopy, Temora for wide streets and Walhalla for steep ground. The supplied fixtures establish a baseline only. Survey coverage, reference imagery and player preference still need field validation.
