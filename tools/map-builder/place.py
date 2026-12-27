"""Where things are: metres east and north of the roundabout on Victoria Parade, the same
as the course file, with 0 up at mean sea level."""

import json
import math
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
RAW = HERE / "raw"
COURSES = HERE.parent / "course-builder" / "courses"

LAT, LON = -32.7200, 152.1449
EAST = 111412.84 * math.cos(math.radians(LAT)) - 93.5 * math.cos(math.radians(3 * LAT))
NORTH = 111132.92 - 559.82 * math.cos(math.radians(2 * LAT))
RADIUS = 6378137

TOWN = (-300, -360, 520, 310)  # west, south, east, north: the part built in detail
DEM_BOX = (152.1345, -32.7272, 152.1565, -32.7130)
SEA = -0.75  # the game's water level
VERGE = 2.6  # metres of paving outside the road


def to_xy(lon, lat):
    return (lon - LON) * EAST, (lat - LAT) * NORTH


def to_lonlat(x, y):
    return LON + x / EAST, LAT + y / NORTH


def mercator(lon, lat):
    return RADIUS * np.radians(lon), RADIUS * np.log(np.tan(np.pi / 4 + np.radians(lat) / 2))


def in_picture(x, y, box, size):
    """Pixel for a point, in a Mercator picture covering `box` (west, south, east, north in metres)."""
    mx, my = mercator(*to_lonlat(np.asarray(x, float), np.asarray(y, float)))
    x0, y0 = mercator(*to_lonlat(box[0], box[1]))
    x1, y1 = mercator(*to_lonlat(box[2], box[3]))
    return (mx - x0) / (x1 - x0) * size[0], (y1 - my) / (y1 - y0) * size[1]


class Lap:
    """The road from the course file."""

    def __init__(self):
        course = json.loads((COURSES / "nelson-bay.json").read_text())
        line = np.array(course["centreline"])
        self.xy, self.width = line[:, :2], line[:, 2]
        after = np.roll(self.xy, -1, 0)
        self.steps = np.hypot(*(after - self.xy).T)
        self.s = np.concatenate([[0], np.cumsum(self.steps)[:-1]])
        self.length = self.steps.sum()
        self.dir = (after - self.xy) / self.steps[:, None]

    def locate(self, x, y):
        """Distance along the lap, distance to the left, and road half width, for many points."""
        p = np.stack([np.ravel(x), np.ravel(y)], 1).astype(float)
        best = np.full(len(p), np.inf)
        s, side, half = np.zeros(len(p)), np.zeros(len(p)), np.zeros(len(p))
        for i in range(len(self.xy)):
            d = p - self.xy[i]
            t = np.clip(d @ self.dir[i], 0, self.steps[i])
            off = d - t[:, None] * self.dir[i]
            far = np.hypot(*off.T)
            near = far < best
            best[near] = far[near]
            s[near] = self.s[i] + t[near]
            left = self.dir[i][0] * d[:, 1] - self.dir[i][1] * d[:, 0]
            side[near] = np.copysign(far, left)[near]
            half[near] = self.width[i] / 2
        return s, side, half


def inside(px, py, shape):
    px, py = np.asarray(px, float), np.asarray(py, float)
    within = np.zeros(px.shape, bool)
    for (ax, ay), (bx, by) in zip(shape, shape[1:] + shape[:1]):
        if ay == by:
            continue
        cross = (ay > py) != (by > py)
        within ^= cross & (px < (bx - ax) * (py - ay) / (by - ay) + ax)
    return within


def away(px, py, line):
    """Metres to the nearest part of a line, for many points."""
    px, py = np.asarray(px, float), np.asarray(py, float)
    best = np.full(px.shape, np.inf)
    for (ax, ay), (bx, by) in zip(line, line[1:]):
        dx, dy = bx - ax, by - ay
        t = np.clip(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy or 1), 0, 1)
        best = np.minimum(best, np.hypot(px - ax - dx * t, py - ay - dy * t))
    return best
