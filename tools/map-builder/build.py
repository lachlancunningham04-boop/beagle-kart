"""Builds Nelson Bay in Blender from survey.json, bakes soft shade into it and exports it for
the game.

    python build.py               writes art/nelson-bay/town.glb.gz and place.json
    python build.py --blend       also saves raw/town.blend, to open in Blender and look round

Needs Blender as a Python module (pip install bpy)."""

import gzip
import json
import math
import random
import struct
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import town
from kit import KIT
from place import HERE, RAW, to_xy
from shapes import Heap

OUT = HERE.parent.parent / "art" / "nelson-bay"
BLOCK = 75  # metres: the game skips the blocks it can't see
RAYS, REACH = 28, 7.0


def joined(heaps):
    whole = Heap()
    for heap in heaps:
        base = len(whole.verts)
        whole.verts += heap.verts
        whole.faces += [[base + i for i in f] for f in heap.faces]
        for name in ("paints", "uvs", "soft", "round"):
            getattr(whole, name).extend(getattr(heap, name))
    return whole


def directions():
    """Rays spread evenly over half a sphere, thicker in the middle."""
    out = []
    for k in range(RAYS):
        r, a = math.sqrt((k + 0.5) / RAYS), k * 2.399963
        out.append((r * math.cos(a), r * math.sin(a), math.sqrt(1 - r * r)))
    return np.array(out)


def shade(thing, tree, reach=REACH, deepest=0.42):
    """Bakes soft shadow into the corners of a model: darker wherever less sky can get in."""
    mesh = thing.data
    count = len(mesh.loops)
    where, normal, colour = np.empty(len(mesh.vertices) * 3), np.empty(count * 3), np.empty(count * 4)
    owner, first, total = np.empty(count, int), np.empty(len(mesh.polygons), int), np.empty(len(mesh.polygons), int)
    middle = np.empty(len(mesh.polygons) * 3)
    mesh.vertices.foreach_get("co", where)
    mesh.loops.foreach_get("vertex_index", owner)
    mesh.corner_normals.foreach_get("vector", normal)
    mesh.polygons.foreach_get("loop_start", first)
    mesh.polygons.foreach_get("loop_total", total)
    mesh.polygons.foreach_get("center", middle)
    mesh.color_attributes["Color"].data.foreach_get("color", colour)
    face = np.repeat(np.arange(len(first)), total)
    normal, colour = normal.reshape(-1, 3), colour.reshape(-1, 4)
    corner = where.reshape(-1, 3)[owner]
    # Start a touch off the surface and in from the corner, so a wall doesn't shade itself.
    start = corner + (middle.reshape(-1, 3)[face] - corner) * 0.06 + normal * 0.06
    rays, known, light = directions(), {}, np.empty(count)
    for i in range(count):
        n = normal[i]
        key = (*np.round(start[i], 1), *np.round(n, 1))
        if key not in known:
            side = np.cross(n, (0, 0, 1) if abs(n[2]) < 0.9 else (1, 0, 0))
            side /= np.linalg.norm(side)
            ways = rays @ np.stack([side, np.cross(n, side), n])
            origin, seen = Vector(start[i]), 0.0
            for way in ways:
                hit = tree.ray_cast(origin, Vector(way), reach)[3]
                seen += 1 if hit is None else (hit / reach) ** 0.7
            known[key] = seen / RAYS
        light[i] = known[key]
    light = deepest + (1 - deepest) * light
    # Shade goes blue rather than black, which keeps it bubbly.
    colour[:, 0] *= light**1.12
    colour[:, 1] *= light**1.03
    colour[:, 2] *= light**0.86
    mesh.color_attributes["Color"].data.foreach_set("color", colour.ravel())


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


def round_off(path):
    """Rounds every number to something sensible, which is what lets gzip halve the file."""
    data = bytearray(path.read_bytes())
    size = struct.unpack_from("<I", data, 12)[0]
    head = json.loads(data[20 : 20 + size])
    start = 20 + size + 8
    names = {}
    for mesh in head["meshes"]:
        for part in mesh["primitives"]:
            for name, index in part["attributes"].items():
                names[index] = name
    for index, name in names.items():
        spec = head["accessors"][index]
        if spec["componentType"] != 5126:
            continue
        view = head["bufferViews"][spec["bufferView"]]
        wide = {"VEC2": 2, "VEC3": 3, "VEC4": 4}[spec["type"]]
        at = start + view.get("byteOffset", 0) + spec.get("byteOffset", 0)
        values = np.frombuffer(data, "<f4", spec["count"] * wide, at)
        values[:] = np.round(values * (64 if name == "NORMAL" else 128)) / (64 if name == "NORMAL" else 128)
        if name == "POSITION":
            spec["min"], spec["max"] = (getattr(values.reshape(-1, 3), f)(0).tolist() for f in ("min", "max"))
    text = json.dumps(head, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    body = bytes(data[20 + size :])
    whole = struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(text) + len(body)) + struct.pack("<I4s", len(text), b"JSON") + text + body
    path.unlink()
    (path.parent / "town.glb.gz").write_bytes(gzip.compress(whole, 9, mtime=0))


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
    for name, (near, far) in KIT.items():
        for suffix, heap in (("near", near), ("far", far)):
            thing = heap.mesh(f"{name} {suffix}", soften=0.16 if name == "car" else 0)
            mesh = thing.data
            floor = [(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)]
            own = BVHTree.FromPolygons([tuple(v.co) for v in mesh.vertices] + floor, [tuple(p.vertices) for p in mesh.polygons] + [tuple(len(mesh.vertices) + k for k in range(4))])
            shade(thing, own, reach=2.5, deepest=0.5)
            things.append(thing)

    material = bpy.data.materials.new("painted")
    for thing in things:
        thing.data.materials.append(material)
        thing.data.color_attributes.active_color_name = "Color"
        thing.data.color_attributes.render_color_index = 0
    if "--blend" in sys.argv:
        bpy.ops.wm.save_as_mainfile(filepath=str(RAW / "town.blend"), compress=True)
    path = OUT / "town.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_format="GLB", export_yup=True, export_attributes=True, export_vertex_color="ACTIVE",
        export_all_vertex_colors=False, export_texcoords=False, export_animations=False, export_materials="PLACEHOLDER",
    )
    round_off(path)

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
