"""Nelson Bay: a full lap of the real town, at its real size. Up Victoria Parade beside the
water, through the park on Laidler Walk, back along Magnus Street, up Stockton Street and
past the roundabout.

Run: python3 nelson_bay.py            rebuild from the saved street data
     python3 nelson_bay.py --fetch    get fresh street data first

Street data (c) OpenStreetMap contributors, ODbL."""

import json
import math
import sys
import urllib.parse
import urllib.request
from pathlib import Path

from course import COURSES, SPACING, ease, lerp, offset, save

DATA = Path(__file__).parent / "data" / "nelson-bay.osm.json"
AREA = "-32.7262,152.1365,-32.7140,152.1545"  # south, west, north, east
KEEP = ("highway", "building", "natural", "leisure", "man_made", "name", "junction")

# Metres east and north of the roundabout on Victoria Parade.
LAT, LON = -32.7200, 152.1449
EAST = 111412.84 * math.cos(math.radians(LAT)) - 93.5 * math.cos(math.radians(3 * LAT))
NORTH = 111132.92 - 559.82 * math.cos(math.radians(2 * LAT))

# Where the streets turn, in driving order, and how tightly the kart road rounds each one.
CORNERS = [
    ("roundabout", 12, -80, 30),
    ("Victoria Parade", 76, -11, 60),
    ("beach", 205, 48, 170),
    ("ferry", 274, 91, 170),
    ("park", 333, 140, 27),
    ("Magnus Street", 434, 92, 21),
    ("hill", 207, -70, 60),
    ("dip", 125, -99, 42),
    ("shops", 67, -166, 21),
    ("Stockton Street", -107, -139, 16),
    ("bakery", -100, -74, 16),
]
ISLAND = [6.5, -63.5, 6.6]  # the middle of the roundabout: x, y, radius

LEAD_IN = 44.0  # metres of road before the start line, room for four rows of karts
TOWN, OPEN, WIDEST = 10.5, 11.5, 13.0  # road widths
VERGE = 1.2


def r2(v):
    return round(v, 2) + 0.0


class Loop:
    """Straights joined by arcs. `pose(s)` gives position and heading."""

    def __init__(self, corners, start):
        self.pieces = []  # (from, length, x, y, heading, curvature)
        self.apex = {}
        n = len(corners)
        turns = []
        for i, (name, x, y, radius) in enumerate(corners):
            _, ax, ay, _ = corners[i - 1]
            _, bx, by, _ = corners[(i + 1) % n]
            come, go = math.atan2(y - ay, x - ax), math.atan2(by - y, bx - x)
            turn = (go - come + math.pi) % (2 * math.pi) - math.pi
            turns.append((name, x, y, radius, come, go, turn, radius * math.tan(abs(turn) / 2)))
        s = 0.0
        for i, (name, x, y, radius, come, go, turn, cut) in enumerate(turns):
            _, bx, by, _, _, _, _, next_cut = turns[(i + 1) % n]
            arc = radius * abs(turn)
            self.pieces.append((s, arc, x - math.cos(come) * cut, y - math.sin(come) * cut, come, math.copysign(1 / radius, turn)))
            self.apex[name] = s + arc / 2
            s += arc
            straight = math.hypot(bx - x, by - y) - cut - next_cut
            assert straight > 2, f"no room between {name} and the next corner"
            self.pieces.append((s, straight, x + math.cos(go) * cut, y + math.sin(go) * cut, go, 0.0))
            s += straight
        self.length = s
        self.shift = self.nearest(*start)
        self.apex = {k: (v - self.shift) % s for k, v in self.apex.items()}

    def raw(self, s):
        s %= self.length
        start, _, x, y, h, k = next(p for p in reversed(self.pieces) if p[0] <= s)
        d = s - start
        if k == 0:
            return x + math.cos(h) * d, y + math.sin(h) * d, h
        return x + (math.sin(h + k * d) - math.sin(h)) / k, y - (math.cos(h + k * d) - math.cos(h)) / k, h + k * d

    def nearest(self, x, y):
        return min((i * 0.5 for i in range(int(self.length * 2))), key=lambda s: math.dist(self.raw(s)[:2], (x, y)))

    def pose(self, s):
        return self.raw(s + self.shift)


START = (118, 8)  # the back of the grid, on the straight beside the beach
loop = Loop(CORNERS, START)
START_LINE = LEAD_IN
COUNT = round(loop.length / SPACING)
STEP = loop.length / COUNT


def bump(s, middle, reach, fade=25):
    """1 within `reach` of `middle`, easing to 0 over `fade`, all the way round the loop."""
    d = abs((s - middle + loop.length / 2) % loop.length - loop.length / 2)
    return 1 - ease(reach, reach + fade, d)


def width(s):
    a = loop.apex
    town = bump(s, (a["shops"] + a["roundabout"]) / 2, (a["roundabout"] - a["shops"]) / 2 - 12)
    w = lerp(OPEN, TOWN, town)
    # Three places to get past: the first corner, Magnus Street and the start straight.
    for middle, reach in ((a["park"], 26), ((a["Magnus Street"] + a["hill"]) / 2, 70), (START_LINE, 30)):
        w = lerp(w, WIDEST, bump(s, middle, reach))
    return w


def scent(corner, reach, side=-1):
    """Wide on the way in, close to the kerb at the apex, wide on the way out."""
    apex = loop.apex[corner]
    path = []
    for i in range(int(reach) + 1):
        s = apex - reach + 2 * i
        out = width(s) / 2 - 1.9
        lateral = side * lerp(out * 0.75, -out * 0.95, ease(0, 1, min(1.0, abs(s - apex) / reach)))
        x, y, h = loop.pose(s)
        path.append([r2(v) for v in offset(x, y, h, lateral)])
    assert apex - reach > START_LINE and apex + reach < loop.length, corner
    return {"width": 3.6, "path": path}


def build():
    points = [i * STEP for i in range(COUNT)]

    def edge(side):
        line = []
        for s in points:
            line.append([r2(v) for v in offset(*loop.pose(s), side * (width(s) / 2 + VERGE))])
        return line

    grid = []
    for row in range(4):
        for lateral in (2.6, -2.6):
            x, y, h = loop.pose(START_LINE - 3 - row * 6)
            gx, gy = offset(x, y, h, lateral)
            grid.append([r2(gx), r2(gy), round(math.atan2(math.sin(h), math.cos(h)), 3)])

    a = loop.apex
    return {
        "id": "nelson-bay",
        "name": "Nelson Bay",
        "fingerprint": "",
        "closed": True,
        "laps": 3,
        "centreline": [[*map(r2, loop.pose(s)[:2]), r2(width(s))] for s in points],
        "barriers": [edge(1), edge(-1)],
        "gates": [START_LINE, r2(a["park"] + 40), r2(a["hill"]), r2(a["Stockton Street"] + 30)],
        "scentLines": [scent("Magnus Street", 32), scent("shops", 30), scent("bakery", 26)],
        "grid": grid,
    }


def fetch():
    ways = "".join(f'way["{k}"]({AREA});' for k in KEEP[:5])
    query = f"[out:json][timeout:90];({ways});out geom;"
    request = urllib.request.Request(
        "https://overpass-api.de/api/interpreter",
        urllib.parse.urlencode({"data": query}).encode(),
        {"User-Agent": "beagle-kart course builder"},
    )
    found = json.load(urllib.request.urlopen(request, timeout=120))
    ways = [
        {
            "tags": {k: v for k, v in way["tags"].items() if k in KEEP},
            "line": [[round(p["lat"], 6), round(p["lon"], 6)] for p in way["geometry"]],
        }
        for way in found["elements"]
    ]
    DATA.parent.mkdir(exist_ok=True)
    text = ",\n".join(json.dumps(w, separators=(",", ":")) for w in ways)
    DATA.write_text(f'{{"copyright":"(c) OpenStreetMap contributors, ODbL","from":"{found["osm3s"]["timestamp_osm_base"]}","ways":[\n{text}\n]}}\n')


def surroundings():
    """What is really there, for the scenery: water's edge, marina, buildings, other streets."""
    out = {k: [] for k in ("coast", "breakwaters", "piers", "buildings", "parks", "woods", "beaches", "ponds", "streets")}
    for way in json.loads(DATA.read_text())["ways"]:
        tags = way["tags"]
        line = [[round((lon - LON) * EAST, 1), round((lat - LAT) * NORTH, 1)] for lat, lon in way["line"]]
        if tags.get("natural") == "coastline":
            out["coast"].append(line)
        elif tags.get("man_made") == "breakwater":
            out["breakwaters"].append(line)
        elif tags.get("man_made") == "pier":
            out["piers"].append(line)
        elif "building" in tags:
            out["buildings"].append(line[:-1])
        elif tags.get("leisure") in ("park", "playground", "garden", "pitch"):
            out["parks"].append(line[:-1])
        elif tags.get("natural") in ("wood", "beach", "water"):
            out[{"wood": "woods", "beach": "beaches", "water": "ponds"}[tags["natural"]]].append(line[:-1])
        elif tags.get("highway") in ("secondary", "tertiary", "unclassified", "residential", "living_street", "service"):
            wide = {"service": 4.5, "secondary": 9}.get(tags["highway"], 8)
            out["streets"].append({"name": tags.get("name", ""), "width": wide, "line": line})
    out["island"] = ISLAND
    out["corners"] = {k: r2(v) for k, v in loop.apex.items()}
    path = COURSES / "nelson-bay.scenery.json"
    path.write_text(json.dumps(out, separators=(",", ":")) + "\n")
    print(f"{path.name}: " + ", ".join(f"{len(v)} {k}" for k, v in out.items()))


if __name__ == "__main__":
    if "--fetch" in sys.argv or not DATA.exists():
        fetch()
    save(build())
    surroundings()
    print(f"{loop.length:.0f} m a lap; " + ", ".join(f"{k} {v:.0f}" for k, v in sorted(loop.apex.items(), key=lambda i: i[1])))
