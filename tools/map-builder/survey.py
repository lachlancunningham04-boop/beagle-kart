"""Surveys Nelson Bay: turns the raw maps in raw/ into survey.json, everything the Blender
build and the game need to know about the real place.

    python3 survey.py --fetch    download the raw maps first (about 10 MB, not in git)
    python3 survey.py            work it out again from the ones already here

Needs numpy, scipy and pillow. Where it all comes from is in README.md."""

import json
import math
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

from place import COURSES, DEM_BOX, HERE, RAW, SEA, TOWN, VERGE, Lap, away, in_picture, inside, to_lonlat, to_xy

Image.MAX_IMAGE_PIXELS = None
STEEPEST = 0.14
CELL = 5.0  # metres between heights in town
FAR_CELL = 40.0
NEAR = (-300, -360, 500, 320)  # sits on whole cells of the far grid
FAR = (-900, -760, 1020, 680)

lap = Lap()
scenery = json.loads((COURSES / "nelson-bay.scenery.json").read_text())
coast = scenery["coast"][0]
mainland = [*coast, [coast[-1][0], -4000], [coast[0][0], -4000]]


def seaward(x, y):
    """Metres out from the waterline, less than 0 on land."""
    d = away(x, y, coast)
    return np.where(inside(x, y, mainland), -d, d)


# ---- the lie of the land -------------------------------------------------------------

dem = np.array(Image.open(RAW / "dem.tif")).astype(float)
_dem_box = (*to_xy(DEM_BOX[0], DEM_BOX[1]), *to_xy(DEM_BOX[2], DEM_BOX[3]))
dem_smooth = ndimage.gaussian_filter(dem, 1.4)


def surveyed(x, y):
    u, v = in_picture(x, y, _dem_box, (dem.shape[1], dem.shape[0]))
    return ndimage.map_coordinates(dem_smooth, [v - 0.5, u - 0.5], order=1, mode="nearest") + SEA


def profile():
    """Height of the road every 5 m or so, smoothed so a kart never leaves the ground."""
    count = round(lap.length / 5)
    s = np.arange(count) * lap.length / count
    x = np.interp(s, lap.s, lap.xy[:, 0], period=lap.length)
    y = np.interp(s, lap.s, lap.xy[:, 1], period=lap.length)
    up = ndimage.gaussian_filter1d(surveyed(x, y), 3, mode="wrap")
    # Real streets are cut across the steepest bank, by the park. Shave it to a slope a kart can climb.
    most = STEEPEST * lap.length / count
    for _ in range(4000):
        rise = np.roll(up, -1) - up
        over = np.sign(rise) * np.maximum(np.abs(rise) - most, 0) / 2
        if not over.any():
            break
        up += over - np.roll(over, 1)
    return ndimage.gaussian_filter1d(up, 2.2, mode="wrap")


road_up = profile()


def road_height(s):
    t = np.asarray(s) / lap.length * len(road_up)
    return np.interp(t, np.arange(len(road_up)), road_up, period=len(road_up))


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def ground(x, y):
    """The land with a bed cut for the road and a beach run down into the water."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    up = np.maximum(surveyed(x, y), 0.15)
    s, side, half = lap.locate(x, y)
    s, side, half = (v.reshape(x.shape) for v in (s, side, half))
    out = np.abs(side) - half - VERGE
    bed = road_height(s) - 0.16
    up = bed + (up - bed) * smooth(out, 7, 25)
    # The last few metres of beach, and under the water.
    sea = seaward(x, y)
    shore = SEA - (sea + 1.5) * 0.16
    under = np.maximum(SEA - 4, shore)
    wide = 7 + 9 * smooth(x, 40, 90)  # a wall round the marina, sand by the park
    up = under + (up - under) * smooth(-sea, 0.5, wide)
    keep = smooth(out, 5, 9)
    return bed * (1 - keep) + up * keep


def grid(box, cell):
    xs = np.arange(box[0], box[2] + 0.1, cell)
    ys = np.arange(box[1], box[3] + 0.1, cell)
    gx, gy = np.meshgrid(xs, ys)
    up = ground(gx, gy)
    return {"x": box[0], "y": box[1], "cell": cell, "across": len(xs), "up": [round(float(v) * 100) for v in up.ravel()]}


# ---- the photo -----------------------------------------------------------------------

photo = np.array(Image.open(RAW / "town.jpg").convert("RGB")).astype(float) / 255
PER = photo.shape[1] / (TOWN[2] - TOWN[0])  # pixels in a metre


def pixels(x, y):
    u, v = in_picture(x, y, TOWN, (photo.shape[1], photo.shape[0]))
    return np.clip(u.astype(int), 0, photo.shape[1] - 1), np.clip(v.astype(int), 0, photo.shape[0] - 1)


# ---- buildings -----------------------------------------------------------------------


def area(shape):
    p = np.array(shape)
    q = np.roll(p, -1, 0)
    return abs((p[:, 0] * q[:, 1] - q[:, 0] * p[:, 1]).sum()) / 2


def blocks(shape, step=0.5, most=5):
    """The outline as a few overlapping rectangles, square to its longest walls."""
    p = np.array(shape, float)
    q = np.roll(p, -1, 0) - p
    lengths = np.hypot(*q.T)
    turns = np.arctan2(q[:, 1], q[:, 0]) * 4
    turn = math.atan2((np.sin(turns) * lengths**2).sum(), (np.cos(turns) * lengths**2).sum()) / 4
    c, s = math.cos(turn), math.sin(turn)
    local = p @ np.array([[c, -s], [s, c]])
    low, high = local.min(0), local.max(0)
    nx, ny = (np.maximum(1, np.round((high - low) / step))).astype(int)
    gx, gy = np.meshgrid(low[0] + (np.arange(nx) + 0.5) * (high[0] - low[0]) / nx, low[1] + (np.arange(ny) + 0.5) * (high[1] - low[1]) / ny)
    solid = inside(gx, gy, [tuple(v) for v in local])
    left = solid.copy()
    out = []
    for _ in range(most):
        if left.sum() < max(24, solid.sum() * 0.035):
            break
        # Largest rectangle of solid cells, scored by how much of it is still bare.
        best = (0, None)
        heights = np.zeros(nx, int)
        bare = np.cumsum(np.cumsum(np.pad(left, ((1, 0), (1, 0))), 0), 1)
        for j in range(ny):
            heights = np.where(solid[j], heights + 1, 0)
            for i in range(nx):
                tall = heights[i]
                for k in range(i, -1, -1):
                    tall = min(tall, heights[k])
                    if tall == 0:
                        break
                    if min(tall, i - k + 1) < 4:
                        continue
                    a, b = j + 1 - tall, j + 1
                    got = bare[b, i + 1] - bare[a, i + 1] - bare[b, k] + bare[a, k]
                    if got > best[0]:
                        best = (got, (k, i + 1, a, b))
        if not best[1]:
            break
        k, i, a, b = best[1]
        left[a:b, k:i] = False
        w, d = (i - k) * (high[0] - low[0]) / nx, (b - a) * (high[1] - low[1]) / ny
        mx, my = low[0] + (k + i) / 2 * (high[0] - low[0]) / nx, low[1] + (a + b) / 2 * (high[1] - low[1]) / ny
        out.append([round(v, 2) for v in (mx * c - my * s, mx * s + my * c, w, d)])
    return turn, out


def roof_colour(shape):
    p = np.array(shape)
    xs, ys = np.meshgrid(np.arange(p[:, 0].min(), p[:, 0].max(), 0.4), np.arange(p[:, 1].min(), p[:, 1].max(), 0.4))
    keep = inside(xs, ys, [tuple(v) for v in p]) & (away(xs, ys, [*map(tuple, p), tuple(p[0])]) > 0.8)
    if keep.sum() < 10:
        keep = inside(xs, ys, [tuple(v) for v in p])
    if not keep.any():
        return [0.7, 0.7, 0.7]
    u, v = pixels(xs[keep], ys[keep])
    seen = photo[v, u]
    light = seen.sum(1)
    return [round(float(c), 3) for c in np.median(seen[light >= np.percentile(light, 35)], 0)]


def buildings():
    osm = json.loads((RAW / "osm.json").read_text())["elements"]
    known = []
    for way in osm:
        tags = way.get("tags", {})
        if way["type"] == "way" and "building" in tags:
            shape = [to_xy(p["lon"], p["lat"]) for p in way["geometry"]][:-1]
            known.append((shape, tags))
    found = [(shape, tags, None) for shape, tags in known]
    for b in json.loads((RAW / "buildings.json").read_text()):
        shape = [to_xy(*p) for p in b["c"]][:-1]
        mx, my = np.mean(shape, 0)
        twin = next((i for i, (s, _, _) in enumerate(found[: len(known)]) if inside(mx, my, s)), None)
        if twin is not None:
            s, tags, h = found[twin]
            found[twin] = (s, tags, max(h or 0, b["p"]["height"]))
        else:
            found.append((shape, {}, b["p"]["height"]))
    # What the photo shows and neither of them has.
    for each in json.loads((HERE / "traced.json").read_text()):
        found.append((each["shape"], {}, each["height"]))
    out, blocked = [], 0
    for shape, tags, height in found:
        size = area(shape)
        x, y = np.mean(shape, 0)
        if not (TOWN[0] < x < TOWN[2] and TOWN[1] < y < TOWN[3]) or size < 16 or seaward(x, y) > -2:
            continue
        turn, parts = blocks(shape)
        kept = []
        for bx, by, w, d in parts:
            # Pull walls back off our road, which is wider than the real one in places.
            for _ in range(12):
                a, b = np.meshgrid(np.linspace(-0.5, 0.5, 9) * w, np.linspace(-0.5, 0.5, 9) * d)
                px = bx + a * math.cos(turn) - b * math.sin(turn)
                py = by + a * math.sin(turn) + b * math.cos(turn)
                _, side, half = lap.locate(px, py)
                over = (half + VERGE + 0.35 - np.abs(side)).reshape(a.shape)
                if over.max() <= 0:
                    break
                j, i = np.unravel_index(over.argmax(), over.shape)
                cut = min(over.max() * 1.1 + 0.1, 4)
                if min(i, 8 - i) / 8 * w < min(j, 8 - j) / 8 * d:
                    sign = 1 if i < 4 else -1
                    w -= cut
                    bx += sign * cut / 2 * math.cos(turn)
                    by += sign * cut / 2 * math.sin(turn)
                else:
                    sign = 1 if j < 4 else -1
                    d -= cut
                    bx -= sign * cut / 2 * math.sin(turn)
                    by += sign * cut / 2 * math.cos(turn)
                if min(w, d) < 2.5:
                    break
            else:
                w = 0
            if min(w, d) >= 2.5:
                kept.append([round(float(v), 2) for v in (bx, by, w, d)])
        if not kept:
            blocked += 1
            continue
        s, side, half = (float(v[0]) for v in lap.locate([x], [y]))
        out.append(
            {
                "at": [round(float(x), 1), round(float(y), 1)],
                "turn": round(turn, 4),
                "parts": kept,
                "area": round(size),
                "height": round(height, 1) if height else None,
                "levels": int(tags["building:levels"]) if "building:levels" in tags else None,
                "roof": roof_colour(shape),
                "name": tags.get("name", ""),
                "s": round(s, 1),
                "side": round(side, 1),
            }
        )
    print(f"{len(out)} buildings, {blocked} in the way of the road")
    return out


# ---- trees and boats ------------------------------------------------------------------


def canopy_mask(built):
    """Which half metres of the photo are tree tops."""
    small = np.array(Image.fromarray((photo * 255).astype("uint8")).resize((1640, 1340), Image.LANCZOS)).astype(float) / 255
    r, g, b = small[..., 0], small[..., 1], small[..., 2]
    light = small.mean(-1)
    soft = ndimage.gaussian_filter(light, 3)
    rough = np.sqrt(np.maximum(0, ndimage.gaussian_filter(light**2, 3) - ndimage.gaussian_filter(light, 3) ** 2))
    leafy = ndimage.gaussian_filter((np.minimum(r, g) - b), 2)
    mask = (soft < 0.43) & (leafy > 0.035) & (rough > 0.035)
    mask = ndimage.binary_opening(ndimage.binary_closing(mask, iterations=2), iterations=3)
    ys, xs = np.mgrid[0:1340, 0:1640]
    wx, wy = TOWN[0] + (xs + 0.5) / 2, TOWN[3] - (ys + 0.5) / 2
    roofs = np.zeros(mask.shape, bool)
    for each in built:
        c, s = math.cos(each["turn"]), math.sin(each["turn"])
        for x, y, w, d in each["parts"]:
            r0 = int(math.hypot(w, d)) + 3
            i, j = int((x - TOWN[0]) * 2), int((TOWN[3] - y) * 2)
            win = (slice(max(0, j - r0), j + r0), slice(max(0, i - r0), i + r0))
            dx, dy = wx[win] - x, wy[win] - y
            roofs[win] |= (np.abs(dx * c + dy * s) < w / 2 + 0.5) & (np.abs(dy * c - dx * s) < d / 2 + 0.5)
    _, side, half = lap.locate(wx[::2, ::2], wy[::2, ::2])
    clear = (np.abs(side) - half > 3.2).reshape(670, 820).repeat(2, 0).repeat(2, 1)
    land = seaward(wx[::4, ::4], wy[::4, ::4]).repeat(4, 0).repeat(4, 1)[:1340, :1640] < -3
    return small, mask & ~roofs, clear & land & ~roofs, wx, wy


def trees(built):
    small, mask, free, wx, wy = canopy_mask(built)
    room = ndimage.distance_transform_edt(mask) / 2  # metres to the edge of the leaves
    left = room.copy()
    rng = np.random.default_rng(5)
    left += rng.random(left.shape) * 0.6
    left[~mask | ~free] = 0
    out = []
    order = np.argsort(-left.ravel())
    alive = left > 0
    for index in order:
        if left.ravel()[index] < 1.1:
            break
        j, i = divmod(int(index), 1640)
        if not alive[j, i]:
            continue
        r = min(5.2, max(1.6, room[j, i] * 0.95)) * (0.82 + 0.3 * rng.random())
        reach = int(r * 2 * 1.35)
        a, b = np.ogrid[-reach : reach + 1, -reach : reach + 1]
        j0, j1, i0, i1 = max(0, j - reach), min(1340, j + reach + 1), max(0, i - reach), min(1640, i + reach + 1)
        disc = (a * a + b * b <= reach * reach)[j0 - j + reach : j1 - j + reach, i0 - i + reach : i1 - i + reach]
        alive[j0:j1, i0:i1] &= ~disc
        colour = np.median(small[max(0, j - 3) : j + 4, max(0, i - 3) : i + 4].reshape(-1, 3), 0)
        out.append([round(float(wx[j, i]), 1), round(float(wy[j, i]), 1), round(r, 1), *(round(float(c), 2) for c in colour)])
    print(f"{len(out)} trees")
    return out, mask


def boats():
    """Every berth in the marina with a boat in it, from how white the water is."""
    out = []
    for line in scenery["piers"]:
        for a, b in zip(line, line[1:]):
            length = math.dist(a, b)
            if not 5 < length < 24:
                continue
            along = math.atan2(b[1] - a[1], b[0] - a[0])
            mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            for side in (1, -1):
                t = np.linspace(-0.45, 0.45, 12) * length
                best = (0, 0)
                for off in np.arange(1.4, 3.6, 0.3):
                    px = mx + t * math.cos(along) - math.sin(along) * off * side
                    py = my + t * math.sin(along) + math.cos(along) * off * side
                    u, v = pixels(px, py)
                    white = float(np.median(photo[v, u].min(-1)))
                    best = max(best, (white, float(off)))
                white, off = best
                if white < 0.42:
                    continue
                x, y = mx - math.sin(along) * off * side, my + math.cos(along) * off * side
                if any(math.dist((x, y), o[:2]) < 2.6 for o in out):
                    continue
                out.append([round(x, 1), round(y, 1), round(along, 3), round(min(length * 1.05, 17), 1)])
    print(f"{len(out)} boats")
    return out


def fetch():
    import urllib.parse
    import urllib.request

    from place import mercator

    RAW.mkdir(exist_ok=True)
    agent = {"User-Agent": "beagle-kart map builder"}

    def get(url, data=None):
        return urllib.request.urlopen(urllib.request.Request(url, data, agent), timeout=300).read()

    def picture(service, box, wide, extra):
        x0, y0 = mercator(box[0], box[1])
        x1, y1 = mercator(box[2], box[3])
        size = f"{wide},{round(wide * (y1 - y0) / (x1 - x0))}"
        query = {"bbox": f"{x0},{y0},{x1},{y1}", "bboxSR": 3857, "imageSR": 3857, "size": size, "f": "image", **extra}
        return get(f"https://maps.six.nsw.gov.au/arcgis/rest/services/public/{service}?" + urllib.parse.urlencode(query))

    town = (*to_lonlat(TOWN[0], TOWN[1]), *to_lonlat(TOWN[2], TOWN[3]))
    (RAW / "town.jpg").write_bytes(picture("NSW_Imagery/MapServer/export", town, 4096, {"format": "jpg"}))
    (RAW / "dem.tif").write_bytes(picture("NSW_5M_Elevation/ImageServer/exportImage", DEM_BOX, 490, {"format": "tiff", "pixelType": "F32"}))
    area_ = "-32.7262,152.1365,-32.7140,152.1545"
    query = urllib.parse.urlencode({"data": f"[out:json][timeout:120];nwr({area_});out geom tags;"}).encode()
    (RAW / "osm.json").write_bytes(get("https://overpass-api.de/api/interpreter", query))

    import csv
    import gzip
    import io

    links = get("https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv").decode()
    tile = next(r for r in csv.DictReader(io.StringIO(links)) if r["QuadKey"] == "311231002")
    found = []
    for line in gzip.decompress(get(tile["Url"])).splitlines():
        shape = json.loads(line)
        ring = shape["geometry"]["coordinates"][0]
        if DEM_BOX[0] < ring[0][0] < DEM_BOX[2] and DEM_BOX[1] < ring[0][1] < DEM_BOX[3]:
            found.append({"p": shape["properties"], "c": ring})
    (RAW / "buildings.json").write_text(json.dumps(found))


if __name__ == "__main__":
    if "--fetch" in sys.argv:
        fetch()
    slope = np.gradient(road_up, lap.length / len(road_up))
    print(f"road from {road_up.min():.1f} to {road_up.max():.1f} m, steepest {np.abs(slope).max() * 100:.0f}%")
    built = buildings()
    standing, mask = trees(built)
    Image.fromarray(mask).save(RAW / "canopy.png")
    survey = {
        "credit": "(c) OpenStreetMap contributors, ODbL; Microsoft building footprints, ODbL; Spatial Services NSW, CC BY 4.0",
        "road": [round(float(v), 2) for v in road_up],
        "near": grid(NEAR, CELL),
        "far": grid(FAR, FAR_CELL),
        "buildings": built,
        "trees": standing,
        "boats": boats(),
    }
    (HERE / "survey.json").write_text(json.dumps(survey, separators=(",", ":")) + "\n")
    print("survey.json", (HERE / "survey.json").stat().st_size // 1024, "KB")
