"""Our own small model file. Every number is stored as a small whole one, as the step from the
one before it, with like beside like, which is what gzip is good at. It comes out about a
quarter of the size of a zipped .glb. The game's side of it is apps/client/src/scene/unpack.ts.

    a 4 byte length, then the names and counts as JSON, then each of FIELDS for every model
"""

import gzip
import json
import struct

import numpy as np

# How far apart the steps are, and how many bytes each step gets.
FIELDS = {"place": (60, 3, 2), "facing": (64, 3, 1), "skin": (32, 2, 2), "layer": (1, 1, 1), "shade": (32, 1, 2), "tint": (16, 2, 1)}
# bake.py darkens the three colours at slightly different speeds. Knowing that, a colour is one
# paint, the same all over a wall, and one shade.
RED, BLUE = 1.12 / 1.03, 0.86 / 1.03
KINDS = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
WIDE = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


def from_glb(data):
    """The models in a .glb, as whole numbers ready to write."""
    size = struct.unpack_from("<I", data, 12)[0]
    head = json.loads(data[20 : 20 + size])
    start = 28 + size

    def read(index):
        spec = head["accessors"][index]
        view = head["bufferViews"][spec["bufferView"]]
        wide = WIDE[spec["type"]]
        at = start + view.get("byteOffset", 0) + spec.get("byteOffset", 0)
        return np.frombuffer(data, KINDS[spec["componentType"]], spec["count"] * wide, at).reshape(-1, wide)

    out = {}
    for node in head["nodes"]:
        if "mesh" not in node:
            continue
        (part,) = head["meshes"][node["mesh"]]["primitives"]
        has = {name: read(index) for name, index in part["attributes"].items()}
        colour = has["COLOR_0"][:, :3]
        full = 1 if colour.dtype.kind == "f" else np.iinfo(colour.dtype).max
        red, green, blue = np.log2(np.maximum(colour / full, 1 / 64)).T
        skin = has["_SKIN"]
        whole = {
            "place": has["POSITION"], "facing": has["NORMAL"], "skin": skin[:, :2], "layer": skin[:, 2:],
            "shade": -green[:, None], "tint": np.stack([red - green * RED, blue - green * BLUE], 1),
        }
        out[node["name"].replace(" ", "_").split(".")[0]] = {
            **{name: np.round(whole[name] * FIELDS[name][0]).astype(np.int64) for name in FIELDS},
            "index": read(part["indices"])[:, 0].astype(np.int64),
        }
    return out


def write(path, models):
    parts = []

    def put(steps, wide):
        top = 1 << (8 * wide)
        steps = (steps.astype(np.int64) + top // 2) % top - top // 2  # a step too far goes the other way round
        folded = (steps << 1) ^ (steps >> 63)  # 0, -1, 1, -2 to 0, 1, 2, 3
        parts.extend(((folded >> (8 * k)) & 255).astype(np.uint8).tobytes() for k in range(wide))

    for name, (_, _, wide) in FIELDS.items():
        for title, model in models.items():
            assert np.abs(model[name]).max() < 1 << (8 * wide - 1), f"{title}: {name} is too big to pack"
            for column in model[name].T:
                put(np.diff(column, prepend=0), wide)
    for model in models.values():
        index = model["index"]
        newest = np.maximum.accumulate(np.concatenate([[-1], index[:-1]]))
        put(index - newest, 2)  # counted back from the newest corner so far
    head = json.dumps([[name, len(m["place"]), len(m["index"])] for name, m in models.items()], separators=(",", ":")).encode()
    path.write_bytes(gzip.compress(struct.pack("<I", len(head)) + head + b"".join(parts), 9, mtime=0))


def read(path):
    data = gzip.decompress(path.read_bytes())
    size = struct.unpack_from("<I", data)[0]
    names = json.loads(data[4 : 4 + size])
    at = 4 + size
    models = {name: {} for name, _, _ in names}

    def take(count, wide):
        nonlocal at
        folded = np.zeros(count, np.int64)
        for k in range(wide):
            folded |= np.frombuffer(data, np.uint8, count, at).astype(np.int64) << (8 * k)
            at += count
        return (folded >> 1) ^ -(folded & 1)

    for field, (_, across, wide) in FIELDS.items():
        for name, corners, _ in names:
            top = 1 << (8 * wide)
            columns = [(np.cumsum(take(corners, wide)) + top // 2) % top - top // 2 for _ in range(across)]
            models[name][field] = np.stack(columns, 1)
    for name, _, edges in names:
        index = np.zeros(edges, np.int64)
        newest = -1
        for i, step in enumerate(take(edges, 2)):
            index[i] = newest + step
            newest = max(newest, index[i])
        models[name]["index"] = index
    return models
