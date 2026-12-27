"""The trees for every sort of place there is, for the towns that are made in the browser. The
gums, pines and cars come across from the Nelson Bay model, so run build.py first if those
have changed.

    python plants.py              writes art/kit/plants.glb.gz

Kinds are single words: the game splits "oak near" to find out which model it has. What grows
where is decided in packages/town/src/environment.ts."""

import gzip
import json
import math
import struct

import bpy
import numpy as np

from bake import dress, export, planted
from kit import BARK, DARK_BARK, PALE_BARK
from place import HERE, RAW
from shapes import Heap

ART = HERE.parent.parent / "art"

LILAC, LILAC_LIGHT = "#a566ff", "#cf96ff"
OAK, OAK_LIGHT = "#3a9e48", "#63bb4c"
BIRCH, BIRCH_LIGHT = "#74c652", "#a2dd60"
FIR, FIR_LIGHT = "#1c7c52", "#2b9a62"
SNOW, FROSTED = "#ffffff", "#b9dccf"
CYPRESS, OLIVE, OLIVE_LIGHT = "#2c7a49", "#83a463", "#a9bf82"
MULGA, MULGA_LIGHT = "#8d9f58", "#adb96c"
CACTUS = "#4db565"
COCO, COCO_DARK = "#4ccf58", "#25a552"


def ring(count, seed, wobble=0.5):
    """Angles spread round a trunk, not too evenly."""
    rng = np.random.default_rng(seed)
    return [math.tau * k / count + (rng.random() - 0.5) * wobble for k in range(count)]


def jacaranda() -> Heap:
    """A wide, flat cloud of purple on a trunk that splits low. 7.5 m."""
    heap = Heap()
    fork = (0.2, 0, 1.9)
    heap.pipe((0, 0, -0.6), fork, 0.36, 0.26, BARK, "bark")
    for k, a in enumerate(ring(5, 4)):
        c, s = math.cos(a), math.sin(a)
        top = (c * 2.2, s * 2.2, 4.8 + (k % 2) * 0.7)
        heap.pipe(fork, top, 0.19, 0.08, BARK, "bark", sides=5)
        heap.blob((c * 2.5, s * 2.5, top[2] + 0.5), (1.9, 1.9, 1.05), LILAC if k % 2 else LILAC_LIGHT, seed=k, lumpy=0.13)
    heap.blob((0.1, 0, 6.3), (2.4, 2.4, 1.25), LILAC_LIGHT, detail=2, seed=11, lumpy=0.13)
    return heap


def oak() -> Heap:
    """Broad and heavy, as wide as it is tall. 9 m."""
    heap = Heap()
    heap.pipe((0, 0, -0.6), (0, 0, 0.7), 0.75, 0.46, DARK_BARK, "bark", sides=7)
    heap.pipe((0, 0, 0.7), (0, 0, 3.6), 0.46, 0.36, DARK_BARK, "bark", sides=7)
    for k, a in enumerate(ring(6, 7)):
        c, s, z = math.cos(a), math.sin(a), 4.2 + (k % 3) * 0.7
        if k % 2:
            heap.pipe((0, 0, 2.6), (c * 2, s * 2, z), 0.2, 0.12, DARK_BARK, "bark", sides=5)
        heap.blob((c * 2.3, s * 2.3, z + 0.2), (1.9, 1.9, 1.6), (OAK, OAK_LIGHT, OAK)[k % 3], seed=k + 20, lumpy=0.13)
    heap.blob((0, 0, 6.4), (2.9, 2.9, 2.3), OAK, detail=2, seed=31, lumpy=0.11)
    heap.blob((0.7, -0.5, 8), (1.6, 1.6, 1.1), OAK_LIGHT, seed=32, lumpy=0.13)
    return heap


def birch() -> Heap:
    """Slim and white, with dark rings and small light leaves. 9 m."""
    heap = Heap()
    for k, (x, y, high, r) in enumerate(((0, 0, 8, 0.17), (0.55, 0.35, 6.4, 0.13))):
        lean = 0.5 if k else -0.25
        heap.pipe((x, y, -0.6), (x + lean, y, high), r, r * 0.4, "#fffaf2", "bark")
        for j in range(5):
            t = 0.12 + j * 0.13
            z = -0.6 + (high + 0.6) * t
            heap.pipe((x + lean * t, y, z), (x + lean * t, y, z + 0.13), r * 1.08, r * 1.06, "#5b5560", sides=6)
        for j in range(4 - k):
            t = 0.5 + j * 0.16
            a = j * 2.3 + k * 2
            heap.blob((x + lean * t + math.cos(a) * 0.7, y + math.sin(a) * 0.7, high * t + 0.7), (1.5 - j * 0.2, 1.5 - j * 0.2, 1.3), BIRCH if j % 2 else BIRCH_LIGHT, seed=j + k * 7, lumpy=0.16)
    return heap


def fir(snowy: bool) -> Heap:
    """Skirts of branches getting smaller to a point, with snow lying on them or not. 10.5 m."""
    heap = Heap()
    heap.pipe((0, 0, -0.6), (0, 0, 2.2), 0.32, 0.26, DARK_BARK, "bark")
    arms = 9
    for tier in range(5):
        z, r, h = 1.5 + tier * 1.65, 2.65 * (1 - tier / 6.2), 2.9 - tier * 0.12
        point = lambda out, up, k: (math.cos(math.pi * k / arms + tier * 0.5) * out, math.sin(math.pi * k / arms + tier * 0.5) * out, up)
        # Down from the tip, out to a zigzag hem, and back in underneath.
        hem = [point(r if k % 2 == 0 else r * 0.76, z - 0.12 if k % 2 == 0 else z + 0.2, k) for k in range(arms * 2)]
        bend = [point(r * (0.66 if snowy else 0.5), z + h * (0.26 if snowy else 0.42), k) for k in range(arms * 2)]
        n = arms * 2
        points = [(0, 0, z + h)] + bend + hem + [(0, 0, z + 0.35)]
        nexts = [(k, (k + 1) % n) for k in range(n)]
        paint = FIR_LIGHT if tier % 2 else FIR
        heap.add(points, [(0, 1 + a, 1 + b) for a, b in nexts], SNOW if snowy else paint, "plain" if snowy else "leaf", smooth=True)
        heap.add(points, [(1 + a, 1 + n + a, 1 + n + b, 1 + b) for a, b in nexts], paint, "leaf", smooth=True)
        heap.add(points, [(1 + n + a, 1 + 2 * n, 1 + n + b) for a, b in nexts], FIR, "leaf")
    return heap


def bare() -> Heap:
    """Lost its leaves for the winter. 6.5 m."""
    heap = Heap()
    twig = "#8a6a5c"
    heap.pipe((0, 0, -0.6), (0.1, 0, 2.6), 0.28, 0.2, twig, "bark")
    for k, a in enumerate(ring(5, 3)):
        c, s, start = math.cos(a), math.sin(a), 1.9 + k * 0.17
        elbow = (0.1 + c * 1.1, s * 1.1, start + 1.3)
        heap.pipe((0.1, 0, start), elbow, 0.13, 0.08, twig, "bark", sides=5)
        for side in (-0.45, 0.45):
            tip = (elbow[0] + math.cos(a + side) * 0.8, elbow[1] + math.sin(a + side) * 0.8, elbow[2] + 1.5)
            heap.pipe(elbow, tip, 0.07, 0.02, twig, "bark", sides=4)
        heap.blob((elbow[0], elbow[1], elbow[2] + 0.1), (0.5, 0.5, 0.26), SNOW, "plain", seed=k)
    heap.pipe((0.1, 0, 2.6), (0, 0.1, 6), 0.17, 0.03, twig, "bark", sides=5)
    return heap


def turned(heap, sides, rows, paint, skin="leaf", ribs=0.0, at=(0, 0)):
    """A shape spun round an upright line: rows of (height, radius), the last one a point."""
    points = [(at[0] + math.cos(math.tau * k / sides) * r * (1 - ribs * (k % 2)), at[1] + math.sin(math.tau * k / sides) * r * (1 - ribs * (k % 2)), z) for z, r in rows[:-1] for k in range(sides)]
    points.append((*at, rows[-1][0]))
    faces = []
    for j in range(len(rows) - 2):
        for k in range(sides):
            a, b = j * sides + k, j * sides + (k + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    last = (len(rows) - 2) * sides
    faces += [(last + k, last + (k + 1) % sides, len(points) - 1) for k in range(sides)]
    heap.add(points, faces, paint, skin, smooth=True)


def cypress() -> Heap:
    """A green candle flame. 9 m."""
    heap = Heap()
    heap.pipe((0, 0, -0.6), (0, 0, 0.8), 0.2, 0.18, BARK, "bark")
    turned(heap, 10, [(0.45, 0.25), (0.9, 0.78), (2.2, 1.02), (3.9, 0.98), (5.7, 0.74), (7.5, 0.4), (9, 0)], CYPRESS, ribs=0.12)
    return heap


def olive() -> Heap:
    """Old, twisted and silvery. 5 m."""
    heap = Heap()
    heap.pipe((0, 0, -0.6), (0.25, 0.1, 1), 0.46, 0.32, "#a08770", "bark", sides=7)
    for k, a in enumerate(ring(4, 9)):
        c, s = math.cos(a), math.sin(a)
        heap.pipe((0.25, 0.1, 0.9), (c * 1.2, s * 1.2, 2.7), 0.23, 0.12, "#a08770", "bark", sides=5)
        heap.blob((c * 1.45, s * 1.45, 3.2 + (k % 2) * 0.35), (1.35, 1.35, 1.05), OLIVE if k % 2 else OLIVE_LIGHT, seed=k + 40, lumpy=0.17)
    heap.blob((0.1, 0, 4.2), (1.55, 1.55, 1.05), OLIVE, detail=2, seed=47, lumpy=0.14)
    return heap


def mulga() -> Heap:
    """Several thin stems from one root, opening out under a thin flat top. 5 m."""
    heap = Heap()
    for k, a in enumerate(ring(5, 5)):
        c, s, z = math.cos(a), math.sin(a), 3.3 + (k % 3) * 0.55
        heap.pipe((c * 0.12, s * 0.12, -0.5), (c * 0.7, s * 0.7, 1.7), 0.13, 0.1, "#8d6550", "bark", sides=5)
        heap.pipe((c * 0.7, s * 0.7, 1.7), (c * 1.8, s * 1.8, z), 0.1, 0.05, "#8d6550", "bark", sides=5)
        heap.blob((c * 1.9, s * 1.9, z + 0.25), (1.35, 1.35, 0.55), MULGA if k % 2 else MULGA_LIGHT, seed=k + 60, lumpy=0.2)
    heap.blob((0, 0, 4.5), (1.4, 1.4, 0.6), MULGA_LIGHT, seed=66, lumpy=0.2)
    return heap


def cactus() -> Heap:
    """The one from the cowboy films, arms up, with a flower on its head. 4.6 m."""
    heap = Heap()
    turned(heap, 16, [(-0.4, 0.42), (0.6, 0.5), (3.4, 0.5), (4.15, 0.4), (4.5, 0.2), (4.6, 0)], CACTUS, "plain", ribs=0.2)
    for side, low, high in ((1, 1.5, 3.3), (-1, 2.1, 3.7)):
        x = side * 1.12
        heap.pipe((side * 0.3, 0, low - 0.1), (x, 0, low + 0.1), 0.27, 0.29, CACTUS, sides=10)
        turned(heap, 12, [(low - 0.22, 0.1), (low - 0.08, 0.29), (high - 0.35, 0.31), (high - 0.08, 0.2), (high, 0)], CACTUS, "plain", ribs=0.2, at=(x, 0))
        heap.blob((x, 0, high + 0.04), (0.17, 0.17, 0.12), "#ff7fb4", "plain", seed=2)
    heap.blob((0, 0, 4.66), (0.26, 0.26, 0.17), "#ff5f9e", "plain", seed=1)
    return heap


def coco() -> Heap:
    """A thin trunk leaning over, long loose fronds and a bunch of coconuts. 9 m."""
    heap = Heap()
    bends = [(0, 0, -0.6), (0.25, 0, 2), (0.75, 0, 4.4), (1.5, 0, 6.4), (2.3, 0, 7.9)]
    for k, (a, b) in enumerate(zip(bends, bends[1:])):
        heap.pipe(a, b, 0.33 - k * 0.04, 0.29 - k * 0.04, PALE_BARK if k % 2 else "#dcc0a0", "bark")
    x, _, z = bends[-1]
    for a in ring(4, 2):
        heap.blob((x + math.cos(a) * 0.32, math.sin(a) * 0.32, z - 0.22), 0.23, "#9a6238", "plain", seed=3)
    for tier, (count, lift, reach, drop) in enumerate(((8, 0.5, 3.4, 2.7), (7, 1.7, 3.1, 1.7))):
        for a in ring(count, tier + 5, 0.3):
            c, s = math.cos(a), math.sin(a)
            points = []
            for t in (0, 0.25, 0.5, 0.75, 1):
                out, up = 0.1 + reach * t, z + lift * math.sin(t * 2.4) - drop * t * t
                half = 0.5 * math.sin(0.2 + t * 2.75)
                points += [(x + c * out - s * half, s * out + c * half, up - half * 0.55), (x + c * out, s * out, up), (x + c * out + s * half, s * out - c * half, up - half * 0.55)]
            faces = []
            for j in range(4):
                for i in (j * 3, j * 3 + 1):
                    faces += [(i, i + 1, i + 4, i + 3), (i + 3, i + 4, i + 1, i)]
            heap.add(points, faces, COCO if tier else COCO_DARK, "leaf")
    return heap


def cone(heap, z, r, h, paint, skin="leaf", sides=7):
    points = [(math.cos(math.tau * k / sides) * r, math.sin(math.tau * k / sides) * r, z) for k in range(sides)] + [(0, 0, z + h)]
    heap.add(points, [(k, (k + 1) % sides, sides) for k in range(sides)], paint, skin, smooth=True)


def clump(trunk, high, bark, *blobs) -> Heap:
    """What most trees look like from far off: a stick and a blob or two."""
    heap = Heap()
    heap.pipe((0, 0, -0.6), (0, 0, high), trunk, trunk * 0.7, bark, "bark", sides=4)
    for k, (at, size, paint) in enumerate(blobs):
        heap.blob(at, size, paint, lumpy=0.16, seed=k + 3)
    return heap


def far_fir(snowy: bool) -> Heap:
    heap = Heap()
    heap.pipe((0, 0, -0.6), (0, 0, 2), 0.32, 0.28, DARK_BARK, "bark", sides=4)
    for z, r, h in ((1.4, 2.5, 5), (4.6, 1.7, 5.9)):
        cone(heap, z, r, h, FROSTED if snowy else FIR, "leaf")
    return heap


def far_cypress() -> Heap:
    heap = Heap()
    turned(heap, 6, [(0, 0.3), (1.8, 1), (4.5, 0.9), (9, 0)], CYPRESS)
    return heap


def far_cactus() -> Heap:
    heap = Heap()
    turned(heap, 6, [(-0.4, 0.42), (3.8, 0.46), (4.6, 0)], CACTUS, "plain")
    for side, low, high in ((1, 1.5, 3.3), (-1, 2.1, 3.7)):
        heap.pipe((side * 0.3, 0, low), (side * 1.12, 0, low + 0.1), 0.25, 0.25, CACTUS, sides=4)
        turned(heap, 5, [(low - 0.1, 0.28), (high - 0.3, 0.28), (high, 0)], CACTUS, "plain", at=(side * 1.12, 0))
    return heap


def far_coco() -> Heap:
    heap = Heap()
    heap.pipe((0, 0, -0.6), (0.75, 0, 4.4), 0.32, 0.22, PALE_BARK, "bark", sides=4)
    heap.pipe((0.75, 0, 4.4), (2.3, 0, 7.9), 0.22, 0.16, PALE_BARK, "bark", sides=4)
    points, arms = [(2.3, 0, 8.7)], 8
    for k in range(arms * 2):
        a, out = math.pi * k / arms, 3.1 if k % 2 == 0 else 1.1
        points.append((2.3 + math.cos(a) * out, math.sin(a) * out, 6.7 if k % 2 == 0 else 8.2))
    faces = []
    for k in range(arms * 2):
        a, b = 1 + k, 1 + (k + 1) % (arms * 2)
        faces += [(0, a, b), (b, a, 0)]
    heap.add(points, faces, COCO, "leaf")
    return heap


PLANTS = {
    "jacaranda": (jacaranda(), clump(0.34, 4, BARK, ((0.1, 0, 5.4), (3.7, 3.7, 1.7), LILAC_LIGHT))),
    "oak": (oak(), clump(0.5, 4, DARK_BARK, ((0, 0, 5.7), (3.7, 3.7, 3), OAK))),
    "birch": (birch(), clump(0.17, 5, "#fffaf2", ((0, 0, 5.4), (1.6, 1.6, 2.1), BIRCH), ((0.1, 0, 7.6), (1.1, 1.1, 1.4), BIRCH_LIGHT))),
    "fir": (fir(False), far_fir(False)),
    "snowfir": (fir(True), far_fir(True)),
    "bare": (bare(), clump(0.26, 5.6, "#8a6a5c", ((0, 0, 4.4), (1.5, 1.5, 1), "#c9b3aa"))),
    "cypress": (cypress(), far_cypress()),
    "olive": (olive(), clump(0.4, 2.6, "#a08770", ((0.1, 0, 3.6), (2.3, 2.3, 1.6), OLIVE))),
    "mulga": (mulga(), clump(0.2, 3.4, "#8d6550", ((0, 0, 4), (2.7, 2.7, 0.9), MULGA))),
    "cactus": (cactus(), far_cactus()),
    "coco": (coco(), far_coco()),
}


def gathered(files):
    """The trees and cars out of several models, in one. Whichever file has a kind first wins."""
    body, views, accessors, meshes, nodes = b"", [], [], [], []
    for whole in files:
        size = struct.unpack_from("<I", whole, 12)[0]
        head = json.loads(whole[20 : 20 + size])
        data = whole[20 + size + 8 :]
        have = {n["name"] for n in nodes}
        moved = {}

        def take(i):
            """Brings one list of numbers across, on its own."""
            if i not in moved:
                nonlocal body
                old = head["accessors"][i]
                view = head["bufferViews"][old["bufferView"]]
                start = view.get("byteOffset", 0)
                body += b"\0" * (-len(body) % 4)
                views.append({**view, "buffer": 0, "byteOffset": len(body)})
                body += data[start : start + view["byteLength"]]
                accessors.append({**old, "bufferView": len(views) - 1})
                moved[i] = len(accessors) - 1
            return moved[i]

        for node in head["nodes"]:
            if "mesh" not in node or node["name"] in have or node["name"].startswith(("block", "detail")):
                continue
            parts = []
            for part in head["meshes"][node["mesh"]]["primitives"]:
                parts.append({"attributes": {k: take(v) for k, v in part["attributes"].items()}, "indices": take(part["indices"])})
            meshes.append({"primitives": parts})
            nodes.append({**node, "mesh": len(meshes) - 1})
    body += b"\0" * (-len(body) % 4)
    out = {
        **{k: head[k] for k in ("asset", "extensionsUsed", "extensionsRequired") if k in head},
        "scene": 0,
        "scenes": [{"nodes": list(range(len(nodes)))}],
        "nodes": nodes,
        "meshes": meshes,
        "accessors": accessors,
        "bufferViews": views,
        "buffers": [{"byteLength": len(body)}],
    }
    text = json.dumps(out, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    return struct.pack("<4sIIII", b"glTF", 2, 28 + len(text) + len(body), len(text), 0x4E4F534A) + text + struct.pack("<II", len(body), 0x004E4942) + body


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    things = planted(PLANTS)
    dress(things)
    export(RAW / "plants.glb")
    files = [gzip.decompress(path.read_bytes()) for path in (ART / "nelson-bay" / "town.glb.gz", RAW / "plants.glb.gz")]
    path = ART / "kit" / "plants.glb.gz"
    path.write_bytes(gzip.compress(gathered(files), 9, mtime=0))
    for near, far in zip(things[::2], things[1::2]):
        count = lambda t: sum(len(p.vertices) - 2 for p in t.data.polygons)
        print(near.name, count(near), "triangles,", count(far), "far away")
    print(f"{path.name}: {path.stat().st_size / 1000:.0f} KB")


if __name__ == "__main__":
    main()
