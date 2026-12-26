"""Shared pieces for making a course file (packages/protocol CourseFile)."""

import json
import math
from pathlib import Path

SPACING = 2.0  # metres between centreline points
COURSES = Path(__file__).parent / "courses"


def lerp(a, b, t):
    return a + (b - a) * t


def ease(a, b, v):
    """0 before a, 1 after b, smooth in between."""
    t = min(1.0, max(0.0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


def offset(x, y, heading, lateral):
    """Point `lateral` metres to the driver's left of (x, y)."""
    return x - math.sin(heading) * lateral, y + math.cos(heading) * lateral


def half_up(v):
    """Round the way JavaScript's Math.round does, so fingerprints match."""
    return math.floor(v + 0.5)


def fingerprint(course):
    """Must match courseFingerprint() in packages/protocol."""

    def cm(v):
        return half_up(v * 100)

    parts = [course["id"], int(course["closed"]), course["laps"], "c"]
    parts += [cm(v) for p in course["centreline"] for v in p]
    for line in course["barriers"]:
        parts += ["b"] + [cm(v) for p in line for v in p]
    parts += ["g"] + [cm(v) for v in course["gates"]]
    for line in course["scentLines"]:
        parts += ["s", cm(line["width"])] + [cm(v) for p in line["path"] for v in p]
    parts += ["k"]
    for x, y, heading in course["grid"]:
        parts += [cm(x), cm(y), half_up(heading * 1000)]
    value = 0xCBF29CE484222325
    for ch in ",".join(map(str, parts)):
        value = ((value ^ ord(ch)) * 0x100000001B3) & 0xFFFFFFFFFFFFFFFF
    return f"{value:016x}"


def save(course):
    course["fingerprint"] = fingerprint(course)
    COURSES.mkdir(exist_ok=True)
    path = COURSES / f"{course['id']}.json"
    path.write_text(json.dumps(course, separators=(",", ":")) + "\n")
    print(f"{path.name}: {len(course['centreline'])} points, {course['fingerprint']}")
