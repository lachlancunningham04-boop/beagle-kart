"""Boils 25 years of NASA weather down to one letter for each half degree of the world, for
picking what a town looks like.

    python climate.py             writes packages/town/src/climate.ts

Needs numcodecs as well as what build.py needs. The weather is kept in raw/ after the first go."""

import itertools
import json
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np

from place import HERE, RAW

FROM = "https://nasa-power.s3.us-west-2.amazonaws.com/merra2/temporal/power_merra2_climatology_temporal_lst.zarr/"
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


def zones(lat, t, p):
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
    out[coldest < -3] = "s"  # snow every winter
    out[(year < 0.85 * needs) & (coldest >= -3)] = "d"  # dry
    return out


def main():
    w = weather()
    keep = (w["lat"] >= SOUTH) & (w["lat"] <= NORTH)
    grid = zones(w["lat"][keep], w["t"][:, keep], w["p"][:, keep])
    text = "".join(f"{k}{n if n > 1 else ''}" for k, n in ((k, len(list(g))) for k, g in itertools.groupby(grid.ravel())))
    lines = "\n".join(f'  "{text[i : i + 110]}" +' for i in range(0, len(text), 110)).removesuffix(" +")
    (HERE.parent.parent / "packages" / "town" / "src" / "climate.ts").write_text(
        f"""// Made by tools/map-builder/climate.py. Don't edit it by hand.
// What the weather is like everywhere, from the south up and west to east: t tropical, d dry,
// w warm, m wet winters and dry summers, c cool, s snow every winter. A number is how many more
// of the same. Worked out from NASA POWER monthly averages, 2001 to 2025 (CC BY 4.0).

export type Climate = "t" | "d" | "w" | "m" | "c" | "s";

export const GRID = {{ south: {SOUTH}, west: -180, up: 0.5, across: 0.625, wide: {grid.shape[1]} }};

export const RUNS =
{lines};
""".replace("how many more\n// of the same", "how many of\n// them there are in a row")
    )
    print(f"{len(text) / 1000:.0f} KB of letters")
    if "--check" in sys.argv:
        for line in sys.stdin:
            name, lat, lon = line.rsplit(" ", 2)
            print(f"{name:16}", grid[round((float(lat) - SOUTH) / 0.5), round((float(lon) + 180) / 0.625) % 576])


main()
