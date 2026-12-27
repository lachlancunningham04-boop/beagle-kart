"""Boils 25 years of NASA weather down to one letter for each half degree of the world, for
picking what a town looks like.

    python climate.py             writes packages/town/src/climate.ts

Needs numcodecs as well as what build.py needs. The weather is kept in raw/ after the first go."""

import io
import itertools
import json
import struct
import sys
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image, ImageDraw

from place import HERE, RAW

FROM = "https://nasa-power.s3.us-west-2.amazonaws.com/merra2/temporal/power_merra2_climatology_temporal_lst.zarr/"
LAND = "https://naciscdn.org/naturalearth/50m/physical/ne_50m_land.zip"
SOUTH, NORTH = -56, 72  # nobody has a street grid past these
DAYS = np.array([31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31])


def fetch(name):
    from numcodecs import get_codec

    get = lambda path: urllib.request.urlopen(f"{FROM}{name}/{path}", timeout=60).read()
    about = json.loads(get(".zarray"))
    shape, size = about["shape"], about["chunks"]
    unpack, undo = get_codec(about["compressor"]), [get_codec(f) for f in about["filters"] or []]
    out = np.full(shape, np.nan)

    def piece(at):
        values = np.frombuffer(unpack.decode(get(".".join(map(str, at)))), about["dtype"])
        for f in reversed(undo):
            values = f.decode(values)
        where = tuple(slice(i * k, min((i + 1) * k, n)) for i, k, n in zip(at, size, shape))
        out[where] = values.reshape(size)[tuple(slice(0, w.stop - w.start) for w in where)]

    with ThreadPoolExecutor(12) as pool:
        list(pool.map(piece, itertools.product(*(range(-(-n // k)) for n, k in zip(shape, size)))))
    return out


def weather():
    path = RAW / "climate.npz"
    if not path.exists():
        np.savez_compressed(path, lat=fetch("lat"), lon=fetch("lon"), t=fetch("T2M")[:12], p=fetch("PRECTOTCORR")[:12])
    return np.load(path)


def ashore():
    """How much of the country round each spot is land, out of 1: itself and the eight next to it."""
    path = RAW / "ne_50m_land.zip"
    if not path.exists():
        path.write_bytes(urllib.request.urlopen(LAND, timeout=60).read())
    shapes = zipfile.ZipFile(io.BytesIO(path.read_bytes())).read("ne_50m_land.shp")
    fine = 10  # dots each way in a square
    picture = Image.new("L", (576 * fine, 361 * fine))
    draw = ImageDraw.Draw(picture)
    at = 100
    while at < len(shapes):
        long = struct.unpack(">i", shapes[at + 4 : at + 8])[0] * 2
        parts, count = struct.unpack("<2i", shapes[at + 44 : at + 52])
        starts = [*struct.unpack(f"<{parts}i", shapes[at + 52 : at + 52 + 4 * parts]), count]
        spots = np.frombuffer(shapes, "<f8", count * 2, at + 52 + 4 * parts).reshape(-1, 2)
        for a, b in zip(starts, starts[1:]):
            ring = spots[a:b]
            # Outsides go clockwise and lakes the other way.
            x, y = ring.T
            lake = (x[:-1] * y[1:] - x[1:] * y[:-1]).sum() > 0
            draw.polygon([((x + 180) / 0.625 * fine + fine / 2, (y + 90) / 0.5 * fine + fine / 2) for x, y in ring], fill=0 if lake else 1)
        at += 8 + long
    squares = np.asarray(picture, float).reshape(361, fine, 576, fine).mean((1, 3))
    rows = np.pad(squares, ((1, 1), (0, 0)), "edge")
    rows = (rows[:-2] + rows[1:-1] + rows[2:]) / 3
    return (np.roll(rows, 1, 1) + rows + np.roll(rows, -1, 1)) / 3


def zones(lat, t, p, land):
    """Köppen's rules, near enough, with only the lines that change how a place looks."""
    rain = p * DAYS[:, None, None]
    year, warmth = rain.sum(0), t.mean(0)
    coldest, hottest = t.min(0), t.max(0)
    south = (lat < 0)[:, None]
    october_on = rain[[9, 10, 11, 0, 1, 2]].sum(0)
    summer = np.where(south, october_on, year - october_on) / np.maximum(year, 1)
    dry_summer = np.where(south, rain[[11, 0, 1]].sum(0), rain[[5, 6, 7]].sum(0)) < 0.55 * np.where(south, rain[[5, 6, 7]].sum(0), rain[[11, 0, 1]].sum(0))
    needs = 20 * warmth + np.where(summer > 0.7, 280, np.where(summer < 0.3, 0, 140))
    out = np.full(year.shape, "w")  # warm
    out[hottest < 19.5] = "c"  # cool and green
    out[dry_summer & (hottest >= 19.5)] = "m"  # wet winters, gold summers
    out[coldest > 17.5] = "t"  # tropical
    out[coldest < 3] = "k"  # hot summers, snow some winters
    out[(coldest < 3) & (hottest < 19.5)] = "n"  # cool, snow some winters
    out[(coldest < -3) & (warmth < 7)] = "s"  # snow every winter, for months
    dry = (year < 0.85 * needs) & (coldest >= -3)
    # Out at sea this is the rain on the water. An island's own hills catch more, so it's never a desert.
    out[dry] = np.where(land < 0.15, "m", "d")[dry]
    return out


def main():
    w = weather()
    keep = (w["lat"] >= SOUTH) & (w["lat"] <= NORTH)
    grid = zones(w["lat"][keep], w["t"][:, keep], w["p"][:, keep], ashore()[keep])
    text = "".join(f"{k}{n if n > 1 else ''}" for k, n in ((k, len(list(g))) for k, g in itertools.groupby(grid.ravel())))
    lines = "\n".join(f'  "{text[i : i + 110]}" +' for i in range(0, len(text), 110)).removesuffix(" +")
    (HERE.parent.parent / "packages" / "town" / "src" / "climate.ts").write_text(
        f"""// Made by tools/map-builder/climate.py. Don't edit it by hand.
// What the weather is like everywhere, from the south up and west to east: t tropical, d dry,
// w warm, m wet winters and dry summers, c cool, k warm with snow some winters, n cool with snow
// some winters, s snow for months. A number is how many of them there are in a row. Worked out
// from NASA POWER monthly averages, 2001 to 2025 (CC BY 4.0), and Natural Earth's coastlines.

export type Climate = "t" | "d" | "w" | "m" | "c" | "k" | "n" | "s";

export const GRID = {{ south: {SOUTH}, west: -180, up: 0.5, across: 0.625, wide: {grid.shape[1]} }};

export const RUNS =
{lines};
"""
    )
    print(f"{len(text) / 1000:.0f} KB of letters")
    if "--check" in sys.argv:
        for line in sys.stdin:
            name, lat, lon = line.rsplit(" ", 2)
            print(f"{name:16}", grid[round((float(lat) - SOUTH) / 0.5), round((float(lon) + 180) / 0.625) % 576])


main()
