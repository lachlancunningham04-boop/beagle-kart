"""Chip Van Bend: the stage 1 test corner. One right-hand 90 degree bend with a short
straight each side, the sea on the outside. Run: python3 chip_van_bend.py"""

import math

from course import SPACING, ease, lerp, offset, save

RADIUS = 26.0
BEND_START = 120.0
BEND = RADIUS * math.pi / 2
BEND_END = BEND_START + BEND
START_LINE = 30.0
FINISH = BEND_END + 84
LENGTH = 2 * math.ceil((FINISH + 50) / 2)  # run-off to pull up in

VERGE = 1.2  # from the kerb to the barrier


def pose(s):
    """Centreline position and heading at distance s."""
    if s <= BEND_START:
        return s, 0.0, 0.0
    if s <= BEND_END:
        a = (s - BEND_START) / RADIUS
        return BEND_START + RADIUS * math.sin(a), -RADIUS * (1 - math.cos(a)), -a
    return BEND_START + RADIUS, -RADIUS - (s - BEND_END), -math.pi / 2


def width(s):
    return lerp(10, 12, ease(BEND_START - 30, BEND_START, s) * (1 - ease(BEND_END, BEND_END + 30, s)))


def scent_lateral(s):
    """Wide on the way in, close to the kerb at the apex, wide on the way out."""
    apex = (BEND_START + BEND_END) / 2
    reach = 38
    t = min(1.0, abs(s - apex) / reach)
    return lerp(-3.6, 2.6, ease(0, 1, t))


def r2(v):
    return round(v, 2) + 0.0


def build():
    points = [i * SPACING for i in range(int(LENGTH / SPACING) + 1)]

    def edge(side):
        line = []
        for s in points:
            x, y, h = pose(s)
            line.append([r2(v) for v in offset(x, y, h, side * (width(s) / 2 + VERGE))])
        return line

    apex = (BEND_START + BEND_END) / 2
    scent = []
    for i in range(38 + 1):
        s = apex - 38 + i * SPACING
        x, y, h = pose(s)
        scent.append([r2(v) for v in offset(x, y, h, scent_lateral(s))])

    grid = []
    for row in range(4):
        for lateral in (2.4, -2.4):
            x, y, h = pose(START_LINE - 3 - row * 6)
            gx, gy = offset(x, y, h, lateral)
            grid.append([r2(gx), r2(gy), round(h, 3)])

    return {
        "id": "chip-van-bend",
        "name": "Chip Van Bend",
        "fingerprint": "",
        "closed": False,
        "laps": 1,
        "centreline": [[r2(pose(s)[0]), r2(pose(s)[1]), r2(width(s))] for s in points],
        "barriers": [edge(1), edge(-1)],
        "gates": [START_LINE, r2((BEND_START + BEND_END) / 2), r2(FINISH)],
        "scentLines": [{"width": 3.6, "path": scent}],
        "grid": grid,
    }


if __name__ == "__main__":
    save(build())
