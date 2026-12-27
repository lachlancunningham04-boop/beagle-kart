"""Painted shapes for Blender. A Heap collects boxes, roofs and panels, each with a colour
and one of the game's own painted skins, and turns into one mesh with soft edges."""

import math
import re

import bpy  # first: bmesh only exists once Blender is up
import bmesh
import numpy as np

from place import HERE

# The skins are drawn in the game. Read their order and size from there so the two agree.
_source = (HERE.parent.parent / "apps" / "client" / "src" / "scene" / "skins.ts").read_text()
_source = _source[_source.index("const SKINS") : _source.index("} satisfies")]
SKINS = {
    name: (i, float(metres))
    for i, (name, metres) in enumerate(re.findall(r"^  (\w+): \{(?:\s*//[^\n]*)?\s*(?://[^\n]*\s*)*metres: ([\d.]+)", _source, re.M))
}


def linear(paint: str) -> tuple[float, float, float]:
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in (int(paint[i : i + 2], 16) / 255 for i in (1, 3, 5)))


class Heap:
    def __init__(self):
        self.verts, self.faces, self.paints, self.uvs, self.soft, self.round = [], [], [], [], [], []
        self.frame = (0.0, 0.0, 0.0, 0.0)

    def stand(self, x, y, z, turn=0.0):
        """Everything added next is measured from here, turned this far."""
        self.frame = (x, y, z, turn)
        return self

    def place(self, p):
        x, y, z, turn = self.frame
        c, s = math.cos(turn), math.sin(turn)
        return (x + p[0] * c - p[1] * s, y + p[0] * s + p[1] * c, z + p[2])

    def add(self, points, faces, paint, skin="plain", uv=None, soft=False, smooth=False):
        base = len(self.verts)
        self.verts += [self.place(p) for p in points]
        layer, metres = SKINS[skin]
        colour = linear(paint)
        for face in faces:
            self.faces.append([base + i for i in face])
            self.paints.append(colour)
            self.soft.append(soft)
            self.round.append(smooth)
            if uv:
                self.uvs.append([(*uv[k], layer) for k in range(len(face))])
                continue
            # Lay the skin flat on the face: level lines stay level, and tiles run down a roof.
            p = np.array([points[i] for i in face], float)
            n = np.cross(p[1] - p[0], p[2] - p[0]) if len(face) == 3 else np.cross(p[2] - p[0], p[3] - p[1])
            n = n / (np.linalg.norm(n) or 1)
            if abs(n[2]) > 0.96:
                across, up = np.array([1.0, 0, 0]), np.array([0, 1.0, 0])
            else:
                across = np.array([-n[1], n[0], 0]) / math.hypot(n[0], n[1])
                up = np.cross(n, across)
            self.uvs.append([(q @ across / metres, q @ up / metres, layer) for q in p])

    def box(self, w, d, h, at, paint, skin="plain", soft=False, bottom=True, top=True, taper=1.0):
        """Middle of its underside at `at`."""
        x, y, z = at
        a, b = w / 2, d / 2
        p = [(x - a, y - b, z), (x + a, y - b, z), (x + a, y + b, z), (x - a, y + b, z)]
        a, b = a * taper, b * taper
        p += [(x - a, y - b, z + h), (x + a, y - b, z + h), (x + a, y + b, z + h), (x - a, y + b, z + h)]
        faces = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        self.add(p, faces + ([(4, 5, 6, 7)] if top else []) + ([(3, 2, 1, 0)] if bottom else []), paint, skin, soft=soft)

    def panel(self, middle, along, w, h, paint, skin="plain", uv=None):
        """An upright flat rectangle. `along` is the way it runs, so it faces to the right of that."""
        (x, y, z), (dx, dy) = middle, (along[0] * w / 2, along[1] * w / 2)
        p = [(x - dx, y - dy, z - h / 2), (x + dx, y + dy, z - h / 2), (x + dx, y + dy, z + h / 2), (x - dx, y - dy, z + h / 2)]
        self.add(p, [(0, 1, 2, 3)], paint, skin, uv=uv or [(0, 0), (1, 0), (1, 1), (0, 1)])

    def slab(self, middle, along, out, w, deep, h, paint, skin="plain", soft=False, drop=0.0):
        """A shelf standing off a wall: awnings, balconies, sills. `drop` slopes its front edge down."""
        x, y, z = middle
        ax, ay, ox, oy = along[0] * w / 2, along[1] * w / 2, out[0] * deep, out[1] * deep
        p = [(x - ax, y - ay, z), (x + ax, y + ay, z), (x + ax + ox, y + ay + oy, z - drop), (x - ax + ox, y - ay + oy, z - drop)]
        p += [(a, b, c + h) for a, b, c in p]
        self.add(p, [(3, 2, 6, 7), (2, 1, 5, 6), (0, 3, 7, 4), (7, 6, 5, 4), (0, 1, 2, 3)], paint, skin, soft=soft)

    def hip(self, w, d, z, rise, eave, paint, skin="roof", under="#f4efe8", gable=False, at=(0, 0)):
        """A pitched roof with overhanging eaves, ridge along the longer side."""
        a, b = w / 2 + eave, d / 2 + eave
        swap = b > a
        if swap:
            a, b = b, a
        ridge = a - (0 if gable else min(a, b) * 0.95)
        thick = 0.22
        p = [(-a, -b, z), (a, -b, z), (a, b, z), (-a, b, z)]
        p += [(q[0], q[1], z + thick) for q in p[:4]] + [(-ridge, 0, z + thick + rise), (ridge, 0, z + thick + rise)]
        turn = lambda q: (at[0] - q[1], at[1] + q[0], q[2]) if swap else (at[0] + q[0], at[1] + q[1], q[2])
        p = [turn(q) for q in p]
        self.add(p, [(4, 5, 9, 8), (6, 7, 8, 9)], paint, skin, soft=True)
        ends = [(5, 6, 9), (7, 4, 8)]
        self.add(p, ends, under if gable else paint, "board" if gable else skin)
        self.add(p, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], "#ffffff")
        self.add(p, [(3, 2, 1, 0)], under)

    def pipe(self, a, b, r0, r1, paint, skin="plain", sides=6, cap=False, smooth=True):
        a, b = np.array(a, float), np.array(b, float)
        way = (b - a) / np.linalg.norm(b - a)
        side = np.cross(way, (0, 0, 1) if abs(way[2]) < 0.9 else (1, 0, 0))
        side /= np.linalg.norm(side)
        other = np.cross(way, side)
        rings = []
        for end, r in ((a, r0), (b, r1)):
            rings += [tuple(end + r * (math.cos(t) * side + math.sin(t) * other)) for t in (math.tau * k / sides for k in range(sides))]
        faces = [(k, (k + 1) % sides, sides + (k + 1) % sides, sides + k) for k in range(sides)]
        self.add(rings, faces + ([tuple(range(sides, sides * 2))] if cap else []), paint, skin, smooth=smooth)

    def blob(self, at, size, paint, skin="leaf", detail=1, lumpy=0.12, seed=0, squash=1.0):
        """A round clump. The lumps come from the seed."""
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=1)
        rng = np.random.default_rng(seed)
        sizes = size if isinstance(size, tuple) else (size, size, size * squash)
        points = [tuple(at[k] + v.co[k] * sizes[k] * (1 + (rng.random() - 0.5) * lumpy * 2) for k in range(3)) for v in bm.verts]
        faces = [tuple(v.index for v in f.verts) for f in bm.faces]
        bm.free()
        self.add(points, faces, paint, skin, smooth=True)

    def __bool__(self):
        return bool(self.faces)

    def mesh(self, name, soften=0.1):
        """One Blender object, with every soft edge rounded off."""
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        colour = mesh.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
        colour.data.foreach_set("color", [v for f, c in zip(self.faces, self.paints) for _ in f for v in (*c, 1)])
        skin = mesh.attributes.new("_skin", "FLOAT_VECTOR", "CORNER")
        skin.data.foreach_set("vector", [v for uv in self.uvs for c in uv for v in c])
        mesh.polygons.foreach_set("use_smooth", self.round)
        thing = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(thing)
        if soften and any(self.soft):
            weight = mesh.attributes.new("bevel_weight_edge", "FLOAT", "EDGE")
            soft = {tuple(sorted(e)) for f, s in zip(self.faces, self.soft) if s for e in zip(f, f[1:] + f[:1])}
            weight.data.foreach_set("value", [float(tuple(sorted(e.vertices)) in soft) for e in mesh.edges])
            bevel = thing.modifiers.new("Soften", "BEVEL")
            bevel.width, bevel.segments, bevel.limit_method = soften, 1, "WEIGHT"
            bevel.harden_normals = False
            solid = bpy.data.meshes.new_from_object(thing.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            thing.modifiers.clear()
            thing.data = solid
            solid.name = name
        return thing
