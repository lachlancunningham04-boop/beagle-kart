"""Paints the ground of Nelson Bay from above, in the game's own colours: the streets, car
parks, paths and beach from OpenStreetMap, and the bits nobody mapped (driveways, yards,
undergrowth) from what colour they are in the aerial photo.

    python3 paint.py      writes art/nelson-bay/ground.webp"""

import json
import math

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

from place import COURSES, HERE, RAW, TOWN, Lap, away, inside, to_xy

Image.MAX_IMAGE_PIXELS = None
PER = 3  # pixels in a metre when finished
BIG = PER * 2  # and while painting, so edges come out smooth
WIDE, HIGH = TOWN[2] - TOWN[0], TOWN[3] - TOWN[1]
OUT = HERE.parent.parent / "art" / "nelson-bay"

LAWN, SHADE, SCRUB = "#62cf45", "#3f9f43", "#a5cf63"
SAND, PATH, KERB, SLAB = "#ffe9b4", "#f1e4d6", "#e9ecf4", "#dcdee6"
ASPHALT, LOT, LINE, BRICK, BRICK2 = "#929cb3", "#a4aec4", "#ffffff", "#f2b7a2", "#f7cbb8"
POOL, TURF = "#46c8ee", "#7fdc4f"

WIDTHS = {"primary": 9, "secondary": 8.5, "tertiary": 8, "residential": 7, "unclassified": 7, "living_street": 6.5, "service": 4.6}

items = json.loads((RAW / "osm.json").read_text())["elements"]
survey = json.loads((HERE / "survey.json").read_text())
scenery = json.loads((COURSES / "nelson-bay.scenery.json").read_text())
lap = Lap()


def tagged(**want):
    for item in items:
        tags = item.get("tags", {})
        if item["type"] == "way" and all(tags.get(k) in v for k, v in want.items()):
            yield tags, [to_xy(p["lon"], p["lat"]) for p in item["geometry"]]


def at(x, y):
    return (x - TOWN[0]) * BIG, (TOWN[3] - y) * BIG


def unmapped() -> Image.Image:
    """Lawn, dry grass, paving or undergrowth, going by the photo."""
    size = (WIDE * 2, HIGH * 2)
    photo = np.array(Image.open(RAW / "town.jpg").convert("RGB").resize(size, Image.LANCZOS)).astype(float) / 255
    soft = np.stack([ndimage.median_filter(photo[..., c], 5) for c in range(3)], -1)
    light, tint = soft.mean(-1), soft.max(-1) - soft.min(-1)
    leaves = np.array(Image.open(RAW / "canopy.png").resize(size, Image.NEAREST)) > 0
    # Dry grass is nearly as grey as concrete, but always a little short of blue.
    hard = (tint < 0.075) & (light > 0.42) & (soft[..., 1] - soft[..., 2] < 0.045)
    hard = ndimage.binary_opening(ndimage.binary_closing(hard, iterations=1), iterations=3)
    # A bare patch out in the grass isn't paving, and it looks like a puddle.
    lumps, n = ndimage.label(hard)
    hard = np.isin(lumps, 1 + np.flatnonzero(ndimage.sum(hard, lumps, range(1, n + 1)) > 360))
    dry = (light > 0.56) & (tint >= 0.075)
    dry = ndimage.gaussian_filter(dry.astype(float), 5) > 0.5
    under = ndimage.gaussian_filter(leaves.astype(float), 3) > 0.45
    kind = np.zeros(light.shape, "uint8")
    kind[dry], kind[under], kind[hard & ~under] = 1, 2, 3
    kind[hard & ~under & (ndimage.gaussian_filter(light, 4) < 0.66)] = 4
    paints = np.array([[int(c[i : i + 2], 16) for i in (1, 3, 5)] for c in (LAWN, SCRUB, SHADE, SLAB, LOT)], "uint8")
    # Bigger first and blurred class by class, so the edges are curves and not steps.
    full = (WIDE * BIG, HIGH * BIG)
    votes = [np.array(Image.fromarray(((ndimage.gaussian_filter((kind == k).astype(float), 1.3)) * 255).astype("uint8")).resize(full, Image.BICUBIC)) for k in range(5)]
    return Image.fromarray(paints[np.argmax(votes, 0)])


sheet = unmapped()
pen = ImageDraw.Draw(sheet)


def shape(points, paint):
    pen.polygon([at(*p) for p in points], fill=paint)


def strip(points, width, paint):
    dots = [at(*p) for p in points]
    pen.line(dots, fill=paint, width=round(width * BIG), joint="curve")
    r = width * BIG / 2
    for x, y in dots:
        pen.ellipse((x - r, y - r, x + r, y + r), fill=paint)


def dashes(points, dash, gap, width, paint):
    walked = 0.0
    for (ax, ay), (bx, by) in zip(points, points[1:]):
        length = math.dist((ax, ay), (bx, by))
        d = -(walked % (dash + gap))
        while d < length:
            a, b = max(0, d), min(length, d + dash)
            if b > a:
                p = lambda t: at(ax + (bx - ax) * t / length, ay + (by - ay) * t / length)
                pen.line([p(a), p(b)], fill=paint, width=round(width * BIG))
            d += dash + gap
        walked += length


def ours(points):
    """Is this street the one we race on?"""
    xs, ys = np.array(points).T
    _, side, half = lap.locate(xs, ys)
    return np.abs(side) < half + 1


def bays(points):
    """Marks out a car park in rows, square to its longest side."""
    corners = [at(*p) for p in points]
    p = np.array(points)
    sides = np.roll(p, -1, 0) - p
    longest = sides[np.hypot(*sides.T).argmax()]
    turn = math.atan2(longest[1], longest[0])
    along, across = np.array([math.cos(turn), math.sin(turn)]), np.array([-math.sin(turn), math.cos(turn)])
    a, b = p @ along, p @ across
    mask = Image.new("1", sheet.size)
    ImageDraw.Draw(mask).polygon(corners, fill=1)
    lines = Image.new("1", sheet.size)
    draw = ImageDraw.Draw(lines)
    spots = []
    deep, lane = 5, 6
    rows = [b.min()] if b.max() - b.min() < 14 else np.arange(b.min(), b.max(), deep * 2 + lane)
    for i, row in enumerate(rows):
        for edge, way in ((row, 1),) if i == 0 else ((row - deep, 1), (row, 1)):
            for step in np.arange(a.min() + 0.6, a.max(), 2.7):
                u, v = along * step + across * edge, along * step + across * (edge + deep * way)
                draw.line([at(*u), at(*v)], fill=1, width=1)
                spots.append((*(along * (step + 1.35) + across * (edge + deep / 2)), turn + math.pi / 2))
    sheet.paste(LINE, (0, 0), Image.fromarray(np.array(lines) & np.array(mask)))
    solid = np.array(mask)
    for x, y, face in spots:
        ends = [(x + math.cos(face) * k + math.sin(face) * j, y + math.sin(face) * k - math.cos(face) * j) for k in (-2.4, 2.4) for j in (-1, 1)]
        fits = all(0 <= v < solid.shape[0] and 0 <= u < solid.shape[1] and solid[int(v), int(u)] for u, v in (at(*e) for e in ends))
        if fits:
            parking.append((round(float(x), 1), round(float(y), 1), round(face, 2)))


parking = []
for _, line in tagged(natural={"beach"}):
    shape(line, SAND)
for _, line in tagged(leisure={"pitch"}):
    shape(line, TURF)

# Everything within reach of the water is sand by the park and stone by the marina.
ys, xs = np.mgrid[0 : HIGH * 2, 0 : WIDE * 2]
wx, wy = TOWN[0] + (xs + 0.5) / 2, TOWN[3] - (ys + 0.5) / 2
shore = away(wx, wy, scenery["coast"][0])
coast = scenery["coast"][0]
sea = ~inside(wx, wy, [*coast, [coast[-1][0], -4000], [coast[0][0], -4000]])
beach = np.where(wx > 268, 26, 13) * ((wx > 66) & (wy < 105) | (wx > 268))
stone = shore < np.where((wy > 105) & (wx > 66), 14, 7)
for mask, paint in ((sea, SAND), (stone, SLAB), (shore < beach, SAND)):
    blur = Image.fromarray((ndimage.gaussian_filter(mask.astype(float), 1.2) * 255).astype("uint8")).resize(sheet.size, Image.BICUBIC)
    sheet.paste(paint, (0, 0), blur.point(lambda v: 255 if v > 127 else 0))

roads = [(t, line) for t, line in tagged(highway=set(WIDTHS)) if t.get("tunnel") != "yes"]
wide = lambda t: WIDTHS[t["highway"]]
for t, line in roads:
    if t["highway"] != "service" and not ours(line).all():
        strip(line, wide(t) + 3.4, KERB)
plaza = {"paving_stones", "concrete:plates"}
for t, line in tagged(highway={"footway", "path", "cycleway", "steps", "pedestrian"}):
    if t.get("area") == "yes" or (line[0] == line[-1] and t["highway"] == "pedestrian"):
        shape(line, BRICK)
    else:
        strip(line, 3.4 if t.get("surface") in plaza else 2.2, BRICK2 if t.get("surface") in plaza else PATH)
lots = [line for t, line in tagged(amenity={"parking"}) if t.get("parking") not in {"underground", "multi-storey"}]
for line in lots:
    shape(line, LOT)
for t, line in roads:
    strip(line, wide(t), LOT if t["highway"] == "service" else ASPHALT)
for line in lots:
    bays(line[:-1])
for t, line in roads:
    if t["highway"] != "service":
        clear = ours(line)
        for i in range(len(line) - 1):
            if not (clear[i] or clear[i + 1]):
                dashes(line[i : i + 2], 2.5, 4, 0.22, LINE)
for item in items:
    tags = item.get("tags", {})
    if item["type"] == "node" and tags.get("crossing") in {"uncontrolled", "traffic_signals", "zebra", "marked"}:
        x, y = to_xy(item["lon"], item["lat"])
        near = min(((away(x, y, line), t, line) for t, line in roads), key=lambda v: float(v[0]))
        if near[0] > 1:
            continue
        line = near[2]
        k = min(range(len(line) - 1), key=lambda i: float(away(x, y, line[i : i + 2])))
        turn = math.atan2(line[k + 1][1] - line[k][1], line[k + 1][0] - line[k][0])
        half = wide(near[1]) / 2
        for d in np.arange(-half + 0.4, half - 0.2, 1.0):
            mx, my = x - math.sin(turn) * d, y + math.cos(turn) * d
            pen.line([at(mx - math.cos(turn) * 1.5, my - math.sin(turn) * 1.5), at(mx + math.cos(turn) * 1.5, my + math.sin(turn) * 1.5)], fill=LINE, width=round(0.55 * BIG))
for _, line in tagged(leisure={"swimming_pool"}):
    strip(line, 1.2, KERB)
    shape(line, POOL)

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    small = sheet.resize((WIDE * PER, HIGH * PER), Image.BOX)
    small.quantize(64, method=Image.Quantize.MAXCOVERAGE, dither=Image.Dither.NONE).convert("RGB").save(OUT / "ground.webp", lossless=True, quality=100, method=6)
    (HERE / "parking.json").write_text(json.dumps(parking, separators=(",", ":")) + "\n")
    print("ground.webp", (OUT / "ground.webp").stat().st_size // 1024, "KB,", len(parking), "parking bays")
