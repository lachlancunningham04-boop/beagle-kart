# Surveyed terrain in Beagle Kart

Run `npm ci` and `npm run dev` in the repo root. Append `/?review=terrain` to the local origin for the Nelson Bay survey lap, or `/?review=terrain&original` for the previous terrain. Both development snapshots use the 1,131 m loop and the twisty race decorations. Freshly generated laps choose their own theme and route. Saved towns retain their original scenery.

## Nelson Bay data and licence

Department Customer Service. NSW Spatial Services, Port Stephens DEM, 5 m Australian Height Datum, MGA zone 56. Extracted 2026-12-31. Crown copyright. [Creative Commons Attribution 3.0 Australia](https://creativecommons.org/licenses/by/3.0/au/). The [source archive](https://portal.spatial.nsw.gov.au/download/dem/56/PortStephens-DEM-AHD_56_5m.zip) includes Eastern-DEM-AHD_56_5m_Metadata.html. The distributed crop and generated levels are adaptations. The NSW dataset combines LiDAR-derived and photogrammetric elevation. The source does not distinguish them per pixel. This is a bare-earth surface, with no classified roofs or vegetation. The extraction date is not the survey date.

I resampled the projected raster onto a 3 km local grid, encoded signed centimetres and faded the outer 30 m and void edges into the existing terrain. The game further smooths the ground, grades the track and levels building foundations. Its sea and road heights are for gameplay. Do not use this data for navigation or engineering.

## Add your own classified survey

Use a Python environment with `python -m pip install -r tools/lidar/requirements.txt`. Run from the project root. For example, after downloading licensed tiles covering your chosen centre from [ELVIS](https://elevation.fsdf.org.au/), run

```sh
python tools/lidar/prepare.py /path/to/tiles/*.laz \
  --centre -32.72111486111111 152.14411458333333 \
  --credit "Replace with required author, licence, acquisition and extraction dates" \
  --out apps/client/src/lidar/my-survey
```

Use a distinct folder per site. For an updated survey at the same coordinates replace the existing folder after backing it up. Rebuild or restart Vite. The nearest centre within 1 km wins. The maker fetches its 1.81 MB grid when building a matching town. Outside this area no grid is requested. Ordinary map gathering, including Mapterhorn, must still work. Use the development snapshots for offline comparisons after installing dependencies.

Use one source type per run. LAS/LAZ requires class 2 ground. Optional class 5 vegetation and class 6 buildings provide canopy peaks and roof height samples. A GeoTIFF or ESRI ASCII bare-earth raster also works. Use files with a known CRS, or supply a missing one with `--crs EPSG:28356` only if correct. Use `--z-unit ft` or `us-ft` for vertical feet. Supply elevations in the appropriate local sea-level datum, not ellipsoid heights. No geoid transformation is applied. Check for vertical offsets before combining datasets. Clip dense clouds first to avoid running out of memory. The importer holds selected returns and a ground search tree in memory.

The ground estimator takes the median of four nearby ground returns within 8 m. Above-ground samples require three returns per 3 m cell. Roof medians fill otherwise unknown buildings with at least four cells. Peaks give candidate tree positions and approximate sizes. Existing clearance rules, regional models and additional procedural planting still apply. Peaks are not surveyed trunks. The browser never parses raw LAZ files. Credits travel with the town.

Run `python tools/lidar/test_prepare.py` to exercise classified LAZ conversion. Run `npx vitest run packages/town/test/lidar.test.ts` for registration, missing data, signed elevations and roof estimates. The bundled Nelson Bay test assumes the shipped NSW sheet.
