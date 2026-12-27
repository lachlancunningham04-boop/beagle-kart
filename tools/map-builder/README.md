# Map builder

Builds the real Nelson Bay out of public data and Blender. Three steps, each one reading
what the last one wrote:

| Step | Reads | Writes | Takes |
|---|---|---|---|
| `survey.py` | hill heights, streets, building outlines, the aerial photo, `traced.json` | `survey.json` | 80 s |
| `paint.py` | the survey and the photo | `art/nelson-bay/ground.webp`, `parking.json` | 15 s |
| `build.py` | all of the above, with the shapes in `shapes.py`, `kit.py` and `town.py` | `art/nelson-bay/town.model.gz`, `place.json` | 100 s |

```
python3.11 -m venv ~/.venvs/blender
~/.venvs/blender/bin/pip install bpy==4.5.18 numpy pillow scipy --extra-index-url https://download.blender.org/pypi/
cd tools/map-builder
~/.venvs/blender/bin/python survey.py --fetch   # --fetch the first time only: fills raw/
~/.venvs/blender/bin/python paint.py
~/.venvs/blender/bin/python build.py            # --blend also saves raw/town.blend to open in Blender
```

- **To change a building**, edit `town.py` and run `build.py`. Landmarks (visitor centre,
  footbridge, shade sails and so on) are made by hand there; everything else is grown from
  its real outline and height.
- **To change or add a tree for the built towns**, edit `plants.py` and run it. It writes
  `art/kit/plants.model.gz` in about 10 s, bringing Nelson Bay's gums and cars along. Say where
  the tree grows in `packages/town/src/environment.ts`, and what colour the map maker draws
  it in `apps/client/src/maker/map.ts`.
- **Model files are our own format**, `.model.gz`. Blender exports a `.glb`, `pack.py` rounds it to
  whole numbers and lays them out so they zip small, and `apps/client/src/scene/unpack.ts` reads
  them back. Change the numbers at the top of one and you must change the other.
- **`climate.py`** makes `packages/town/src/climate.ts`, the squeezed climate map behind the
  environments. It only needs running again if the rules in it change. After changing them, add the
  place that was wrong to "the whole world makes sense" in `packages/town/test/town.test.ts`.
- **To add a building the data missed**, trace it into `traced.json` in metres (x east,
  y north, from the start of the course) and run all three.
- Shop names are made up. Keep them that way.
- `raw/` stays out of git.

## Where it comes from

- Streets, coast, piers, car parks and big buildings: © OpenStreetMap contributors, Open Database Licence.
- Other building outlines: Microsoft Global ML Building Footprints, CDLA Permissive 2.0.
- Hill heights (5 m grid) and the aerial photo: © Department of Customer Service, NSW
  Spatial Services, Creative Commons Attribution. The photo is measured and traced; the
  photo itself isn't in the game or in git.

- Climate: NASA POWER, Creative Commons Attribution 4.0. Credited in towns made in the browser.
- Which climate squares are open sea: Natural Earth coastlines, public domain.

The first and last of the Nelson Bay ones ask for a credit, so both are on the title card. Leave them there.
