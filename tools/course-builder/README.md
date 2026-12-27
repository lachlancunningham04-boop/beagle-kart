# tools/course-builder

**Owner: Track B.** Python 3.11 scripts that turn street data into a course file
(`packages/protocol` `CourseFile`). In stage 3 this grows into the builder for any town:
finding the best loop, or a sprint for a one-road town, and scoring it (planned with
OSMnx and NetworkX, which nothing here needs yet).

## So far

- `course.py`: shared helpers, including the course fingerprint. It must give the same
  answer as `courseFingerprint()` in `packages/protocol` (a client test checks this).
- `chip_van_bend.py`: writes `courses/chip-van-bend.json`, the stage 1 corner. Plain
  Python, nothing to install: `python3 chip_van_bend.py`.
- `nelson_bay.py`: writes `courses/nelson-bay.json` (the lap) and
  `courses/nelson-bay.scenery.json` (coast, piers, streets and buildings, for the client
  only) from the saved map data in `data/`. Also plain Python: `python3 nelson_bay.py`.

`data/nelson-bay.osm.json` is from OpenStreetMap, © OpenStreetMap contributors, under the
Open Database Licence. Anything built from it has to show that credit.

The client and the race server both load the files in `courses/`. Never edit them by
hand: change the script and run it again, or the fingerprint won't match.
