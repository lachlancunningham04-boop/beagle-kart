"""What every model goes through on its way out of Blender: soft shade painted into its corners,
then a small tidy file."""

import math

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import pack

RAYS, REACH = 28, 7.0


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


def planted(kit):
    """The kit's models as Blender objects, each one shaded by itself and the ground under it."""
    things = []
    for name, (near, far) in kit.items():
        for suffix, heap in (("near", near), ("far", far)):
            thing = heap.mesh(f"{name} {suffix}", soften=0.16 if name == "car" else 0)
            mesh = thing.data
            floor = [(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)]
            own = BVHTree.FromPolygons([tuple(v.co) for v in mesh.vertices] + floor, [tuple(p.vertices) for p in mesh.polygons] + [tuple(len(mesh.vertices) + k for k in range(4))])
            shade(thing, own, reach=2.5, deepest=0.5)
            things.append(thing)
    return things


def dress(things):
    material = bpy.data.materials.new("painted")
    for thing in things:
        thing.data.materials.append(material)
        thing.data.color_attributes.active_color_name = "Color"
        thing.data.color_attributes.render_color_index = 0


def export(path):
    """Everything in the scene, in our own small format (pack.py)."""
    glb = path.with_name("export.glb")
    bpy.ops.export_scene.gltf(
        filepath=str(glb), export_format="GLB", export_yup=True, export_attributes=True, export_vertex_color="ACTIVE",
        export_all_vertex_colors=False, export_texcoords=False, export_animations=False, export_materials="PLACEHOLDER",
    )
    pack.write(path, pack.from_glb(glb.read_bytes()))
    glb.unlink()
