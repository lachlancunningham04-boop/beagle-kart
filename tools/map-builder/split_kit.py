"""Copies the trees and cars out of the Nelson Bay model into a small file of their own, for the
towns that are made in the browser. Run it after build.py.

    python split_kit.py           writes art/kit/plants.glb.gz"""

import gzip
import json
import struct
from pathlib import Path

ART = Path(__file__).resolve().parent.parent.parent / "art"


def split(whole):
    size = struct.unpack_from("<I", whole, 12)[0]
    head = json.loads(whole[20 : 20 + size])
    data = whole[20 + size + 8 :]
    nodes = [n for n in head["nodes"] if "mesh" in n and not n["name"].startswith(("block", "detail"))]
    body, views, accessors, moved = b"", [], [], {}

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

    meshes = []
    for node in nodes:
        parts = []
        for part in head["meshes"][node["mesh"]]["primitives"]:
            parts.append({"attributes": {k: take(v) for k, v in part["attributes"].items()}, "indices": take(part["indices"])})
        meshes.append({"primitives": parts})
        node["mesh"] = len(meshes) - 1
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


if __name__ == "__main__":
    small = split(gzip.decompress((ART / "nelson-bay" / "town.glb.gz").read_bytes()))
    path = ART / "kit" / "plants.glb.gz"
    path.parent.mkdir(exist_ok=True)
    path.write_bytes(gzip.compress(small, 9, mtime=0))
    print(f"{path.name}: {path.stat().st_size / 1000:.0f} KB")
