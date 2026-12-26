# tools/course-builder

**Owner: Track B.** Python 3.11 worker (OSMnx, NetworkX) that turns street data into a
course file (`packages/protocol` `CourseFile`): finds the best loop, or a sprint for a
one-road town, and scores it. Starts in stage 2 (Nelson Bay), grows in stage 3.

## So far

- `course.py`: shared helpers, including the course fingerprint. It must give the same
  answer as `courseFingerprint()` in `packages/protocol` (a client test checks this).
- `chip_van_bend.py`: writes `courses/chip-van-bend.json`, the stage 1 corner. Plain
  Python, nothing to install: `python3 chip_van_bend.py`.

The client and the race server both load the files in `courses/`. Never edit them by
hand: change the script and run it again, or the fingerprint won't match.
