"""Builds Nelson Bay in Blender from survey.json, bakes soft shade into it and exports it for
the game.

    python build.py               writes art/nelson-bay/town.model.gz and place.json
    python build.py --blend       also saves raw/town.blend, to open in Blender and look round

Needs Blender as a Python module (pip install bpy)."""

import json
import math
import random
import sys

import bpy
from mathutils.bvhtree import BVHTree

import town
from bake import dress, export, planted, shade
from kit import KIT
from place import HERE, RAW, to_xy
from shapes import Heap

OUT = HERE.parent.parent / "art" / "nelson-bay"
BLOCK = 75  # metres: the game skips the blocks it can't see


def joined(heaps):
    whole = Heap()
    for heap in heaps:
        base = len(whole.verts)
        whole.verts += heap.verts
        whole.faces += [[base + i for i in f] for f in heap.faces]
        for name in ("paints", "uvs", "soft", "round"):
            getattr(whole, name).extend(getattr(heap, name))
    return whole


def ground_mesh():
    level = town.land
    high, wide = level.up.shape
    verts = [(level.x + i * level.cell, level.y + j * level.cell, float(level.up[j, i])) for j in range(high) for i in range(wide)]
    faces = []
    for j in range(high - 1):
        for i in range(wide - 1):
            a = j * wide + i
            faces += [(a, a + 1, a + wide), (a + 1, a + wide + 1, a + wide)]
    return verts, faces


def plants(built):
    """Which kind of tree each one in the photo is, going by where it grows."""
    out = {name: [] for name in KIT if name != "car"}
    dice = random.Random(4)
    put = lambda kind, x, y, scale, tint: out[kind].append([x, y, round(scale, 2), round(dice.random() * 6.28, 2), round(tint, 2)])
    for x, y, r, red, green, blue in town.survey["trees"]:
        light = 0.86 + 0.5 * min(0.6, (red + green + blue) / 3)
        s, side, half = (float(v[0]) for v in town.lap.locate([x], [y]))
        street = x < 60 and y < -10
        shore = side > 0 and (s < 230 or s > 1180) and side < 40
        kind = "fig" if street or (shore and dice.random() < 0.6) else ("gum" if dice.random() < 0.5 else "gum2")
        natural = {"fig": 2.9, "gum": 3.2, "gum2": 3.2}[kind]
        scale = min(1.35, max(0.5, r / natural)) * dice.uniform(0.9, 1.12)
        put(kind, x, y, scale, light)
    for x, y in ((-109, -55), (-85, -55), (-61, -53)):
        put("pine", x, y, 1, 1)
    put("palm", -72, -25, 1.1, 1)
    for item in json.loads((RAW / "osm.json").read_text())["elements"]:
        if item["type"] == "node" and item.get("tags", {}).get("natural") == "tree":
            x, y = to_xy(item["lon"], item["lat"])
            if abs(x) < 300 and abs(y) < 300:
                put("palm" if "palm" in str(item["tags"]).lower() else "fig", round(x, 1), round(y, 1), 1, 1)
    return out


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    built, signs = town.build()
    blocks: dict[str, list] = {}
    for x, y, big, small in built:
        for name, heap in (("block", big), ("detail", small)):
            if heap:
                blocks.setdefault(f"{name} {math.floor(x / BLOCK)} {math.floor(y / BLOCK)}", []).append(heap)
    things = [joined(heaps).mesh(name) for name, heaps in sorted(blocks.items())]

    verts, faces = ground_mesh()
    for thing in things:
        base = len(verts)
        verts += [tuple(v.co) for v in thing.data.vertices]
        faces += [tuple(base + i for i in p.vertices) for p in thing.data.polygons]
    everything = BVHTree.FromPolygons(verts, faces)
    for thing in things:
        shade(thing, everything)
    things += planted(KIT)

    dress(things)
    if "--blend" in sys.argv:
        bpy.ops.wm.save_as_mainfile(filepath=str(RAW / "town.blend"), compress=True)
    export(OUT / "town.model.gz")

    dice = random.Random(9)
    parked = [spot for spot in json.loads((HERE / "parking.json").read_text()) if dice.random() < 0.42]
    survey = town.survey
    place = {k: survey[k] for k in ("credit", "road", "near", "far", "boats")}
    place |= {
        "signs": signs,
        "plants": plants(built),
        "cars": [[x, y, round(a + (math.pi if dice.random() < 0.5 else 0), 2)] for x, y, a in parked],
        # Nothing else may be put down where a building stands: middle, size and turn of each part.
        "taken": [[*p, b["turn"]] for b in survey["buildings"] for p in b["parts"]],
    }
    (OUT / "place.json").write_text(json.dumps(place, separators=(",", ":")) + "\n")
    count = lambda word: sum(len(p.vertices) - 2 for t in things if t.name.startswith(word) for p in t.data.polygons)
    print(f"{count('block')} triangles of town, {count('detail')} of small things, {len(signs)} signs, {len(place['cars'])} cars")
    for name in KIT:
        print(name, count(f"{name} near"), "close up,", count(f"{name} far"), "far away")
    for file in sorted(OUT.iterdir()):
        print(file.name, file.stat().st_size // 1024, "KB")


main()
