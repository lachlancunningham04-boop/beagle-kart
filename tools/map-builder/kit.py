"""The pieces that get planted again and again: trees, palms, cars. Each has a close-up model
and a plain one for far away. They stand at the origin, about life size."""

import math

import numpy as np

from shapes import Heap

GUM, GUM_LIGHT, FIG, PINE, FROND = "#4fb648", "#86d356", "#2fa04e", "#1f9a5b", "#4cc04a"
BARK, PALE_BARK, DARK_BARK = "#b98154", "#ecd9c4", "#8f6446"


def gum(seed: int) -> Heap:
    """Spotted gums and angophoras: a pale leaning trunk that forks, and leaves in clumps. 9 m."""
    rng = np.random.default_rng(seed)
    heap = Heap()
    lean = (rng.random(2) - 0.5) * 1.2
    fork = (lean[0], lean[1], 3.4)
    heap.pipe((0, 0, -0.6), fork, 0.34, 0.22, PALE_BARK, "bark")
    for k in range(3):
        a = math.tau * k / 3 + rng.random()
        r = 1.5 + rng.random() * 0.7
        top = (lean[0] + math.cos(a) * r, lean[1] + math.sin(a) * r, 5.4 + rng.random() * 1.4)
        heap.pipe(fork, top, 0.18, 0.09, PALE_BARK, "bark", sides=5)
        heap.blob((top[0], top[1], top[2] + 0.4), (1.9, 1.9, 1.35), GUM if k else GUM_LIGHT, detail=2 if k == 0 else 1, seed=seed + k, lumpy=0.13)
    heap.blob((lean[0], lean[1], 7.8), (2, 2, 1.5), GUM_LIGHT, detail=2, seed=seed + 9, lumpy=0.13)
    return heap


def fig(seed: int) -> Heap:
    """The round, dark, shady ones along the streets and the foreshore. 7 m."""
    rng = np.random.default_rng(seed)
    heap = Heap()
    heap.pipe((0, 0, -0.6), (0, 0, 3), 0.32, 0.24, BARK, "bark")
    heap.blob((0, 0, 4.7), (2.6, 2.6, 2.1), FIG, detail=2, seed=seed, lumpy=0.1)
    for k in range(3):
        a = math.tau * k / 3 + rng.random()
        heap.blob((math.cos(a) * 1.6, math.sin(a) * 1.6, 4.1 + rng.random()), (1.5, 1.5, 1.2), GUM if k == 1 else FIG, seed=seed + k, lumpy=0.12)
    return heap


def pine() -> Heap:
    """Norfolk Island pine: tiers of drooping branches, a star from above. 15 m."""
    heap = Heap()
    heap.pipe((0, 0, -0.6), (0, 0, 15), 0.34, 0.05, DARK_BARK, "bark")
    for tier in range(8):
        z, r = 2.8 + tier * 1.55, 3.1 * (1 - tier / 9)
        points, faces, arms = [(0, 0, z + 0.75), (0, 0, z - 0.1)], [], 7
        for k in range(arms * 2):
            a, out = math.pi * k / arms + tier * 0.4, r if k % 2 == 0 else r * 0.52
            points.append((math.cos(a) * out, math.sin(a) * out, z - 0.05 if k % 2 == 0 else z + 0.25))
        for k in range(arms * 2):
            a, b = 2 + k, 2 + (k + 1) % (arms * 2)
            faces += [(0, a, b), (1, b, a)]
        heap.add(points, faces, PINE if tier % 2 else "#2bab68", "leaf")
    return heap


def palm() -> Heap:
    """Canary Island date palm: thick trunk and a full round head. 7 m."""
    heap = Heap()
    heap.pipe((0, 0, -0.6), (0, 0, 4.6), 0.5, 0.42, BARK, "bark", sides=8)
    heap.blob((0, 0, 4.9), (0.75, 0.75, 0.6), "#d99b4a", "bark")
    for ring, (count, lift, reach) in enumerate(((11, 0.5, 3.3), (9, 1.7, 2.8), (5, 2.6, 1.7))):
        for k in range(count):
            a = math.tau * k / count + ring * 0.3
            c, s = math.cos(a), math.sin(a)
            points = []
            for t in (0, 0.35, 0.7, 1):
                out, up = 0.3 + reach * t, 4.9 + lift * math.sin(t * 2.2) - (1.7 - ring * 0.4) * t * t
                half = 0.42 * math.sin(0.35 + t * 2.6)
                points += [(c * out - s * half, s * out + c * half, up - half * 0.4), (c * out, s * out, up), (c * out + s * half, s * out - c * half, up - half * 0.4)]
            faces = []
            for j in range(3):
                i = j * 3
                for left, right in ((i, i + 1), (i + 1, i + 2)):
                    faces += [(left, right, right + 3, left + 3), (left + 3, right + 3, right, left)]
            heap.add(points, faces, FROND if ring else "#37a548", "leaf")
    return heap


def far_tree(kind: str) -> Heap:
    heap = Heap()
    if kind == "pine":
        heap.pipe((0, 0, -0.6), (0, 0, 3), 0.34, 0.3, DARK_BARK, "bark", sides=4)
        for z, r, h in ((2.4, 3, 6), (6.6, 2.2, 8.4)):
            points = [(math.cos(k) * r, math.sin(k) * r, z) for k in (math.tau * j / 6 for j in range(6))] + [(0, 0, z + h)]
            heap.add(points, [(j, (j + 1) % 6, 6) for j in range(6)], PINE, "leaf", smooth=True)
    elif kind == "palm":
        heap.pipe((0, 0, -0.6), (0, 0, 4.8), 0.5, 0.42, BARK, "bark", sides=5)
        heap.blob((0, 0, 5.2), (3.1, 3.1, 1.3), FROND, detail=1, lumpy=0.25)
    elif kind == "gum":
        heap.pipe((0, 0, -0.6), (0.3, 0, 5), 0.32, 0.16, PALE_BARK, "bark", sides=4)
        heap.blob((0.2, 0.1, 6.4), (3.1, 2.8, 2.5), GUM, detail=1, lumpy=0.24, seed=3)
    else:
        heap.pipe((0, 0, -0.6), (0, 0, 3), 0.32, 0.26, BARK, "bark", sides=4)
        heap.blob((0, 0, 4.5), (2.9, 2.9, 2.3), FIG, detail=1, lumpy=0.16, seed=5)
    return heap


def car(far=False) -> Heap:
    """A fat little hatchback, nose to +x. White, so each one can be tinted."""
    heap = Heap()
    heap.box(3.9, 1.75, 0.72, (0, 0, 0.3), "#ffffff", soft=not far, bottom=False)
    heap.box(2.2, 1.6, 0.62, (-0.2, 0, 1.02), "#5f86b8", "plain", bottom=False, top=False, taper=0.8)
    heap.box(1.85, 1.36, 0.1, (-0.2, 0, 1.6), "#ffffff", soft=not far)
    for x in (-1.2, 1.2):
        for y in (-0.85, 0.85):
            if far:
                heap.box(0.62, 0.12, 0.6, (x, y, 0), "#3a3d4d", bottom=False)
            else:
                heap.pipe((x, y - 0.1, 0.33), (x, y + 0.1, 0.33), 0.35, 0.35, "#3a3d4d", sides=10, cap=y > 0)
                if y < 0:
                    heap.pipe((x, y + 0.1, 0.33), (x, y - 0.11, 0.33), 0.2, 0.2, "#d3dae6", sides=8, cap=True)
    if not far:
        for y in (-0.6, 0.6):
            heap.panel((1.96, y, 0.72), (0, 1), 0.4, 0.2, "#fff6cf")
            heap.panel((-1.96, y, 0.72), (0, -1), 0.4, 0.2, "#f4483f")
    return heap


KIT = {
    "gum": (gum(1), far_tree("gum")),
    "gum2": (gum(8), far_tree("gum")),
    "fig": (fig(2), far_tree("fig")),
    "pine": (pine(), far_tree("pine")),
    "palm": (palm(), far_tree("palm")),
    "car": (car(), car(far=True)),
}
