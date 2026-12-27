"""The buildings of Nelson Bay, one from each real outline: shops on the main street, flats,
houses, and the few places everybody would know, modelled by hand from the aerial photo."""

import json
import math
import random

import numpy as np

from place import HERE, Lap, SEA
from shapes import Heap

survey = json.loads((HERE / "survey.json").read_text())
lap = Lap()

WHITE, TRIM, GLASS = "#ffffff", "#eef3fb", "#ffffff"
SHOP_WALLS = ["#fff3cf", "#bff0de", "#ffc2cb", "#c4e2ff", "#ffeaa0", "#ffffff", "#ffd3b0"]
HOME_WALLS = ["#fff6e2", "#ffffff", "#ffe9b8", "#d3eaff", "#ffdccf", "#d9f5e6", "#f6e3cc"]
AWNINGS = ["#f4483f", "#3aa0f2", "#19b8ac", "#ff8b2b", "#ffbf2e", "#f56ba0"]
SIGNS = 11  # how many made-up shop names the game has


class Level:
    """Heights off one of the survey's grids."""

    def __init__(self, grid):
        self.x, self.y, self.cell, self.across = (grid[k] for k in ("x", "y", "cell", "across"))
        self.up = np.array(grid["up"]).reshape(-1, self.across) / 100

    def __call__(self, x, y):
        u = min(max((x - self.x) / self.cell, 0), self.across - 1.001)
        v = min(max((y - self.y) / self.cell, 0), len(self.up) - 1.001)
        i, j = int(u), int(v)
        a, b = u - i, v - j
        g = self.up
        # The same two triangles the game draws in every square.
        if a + b <= 1:
            return float(g[j, i] + a * (g[j, i + 1] - g[j, i]) + b * (g[j + 1, i] - g[j, i]))
        return float(g[j + 1, i + 1] + (1 - a) * (g[j + 1, i] - g[j + 1, i + 1]) + (1 - b) * (g[j, i + 1] - g[j + 1, i + 1]))


land = Level(survey["near"])


def road_up(s):
    up = survey["road"]
    t = s / lap.length * len(up)
    i = int(t) % len(up)
    return up[i] + (up[(i + 1) % len(up)] - up[i]) * (t - int(t))


def to_road(x, y):
    """Metres to the edge of the road we race on, the way there, and how far round it is."""
    s, side, half = (float(v[0]) for v in lap.locate([x], [y]))
    i = max(0, int(np.searchsorted(lap.s, s, "right")) - 1)
    dx, dy = lap.dir[i]
    sign = 1 if side > 0 else -1
    return abs(side) - half, (dy * sign, -dx * sign), s


def roof_paint(rgb):
    """The real roof's colour, pushed towards the toy box."""
    r, _, b = rgb
    light = sum(rgb) / 3
    if r - b > 0.12:
        return "#ff8f63" if light > 0.5 else "#e5705a"
    if r - b > 0.045 and light > 0.45:
        return "#ffdcae"
    for least, paint in ((0.8, "#f4f8ff"), (0.66, "#cfdcf0"), (0.52, "#a9bbdb"), (0.38, "#8097c4")):
        if light > least:
            return paint
    return "#64779f"


class Part:
    """One rectangle of a building, with its four walls."""

    def __init__(self, x, y, w, d, turn):
        self.x, self.y, self.w, self.d, self.turn = x, y, w, d, turn
        c, s = math.cos(turn), math.sin(turn)
        self.walls = []
        for ox, oy, length, out in ((0, -1, w, d / 2), (1, 0, d, w / 2), (0, 1, w, d / 2), (-1, 0, d, w / 2)):
            self.walls.append(Wall(self, (ox, oy), length, out, (ox * c - oy * s, ox * s + oy * c)))

    def holds(self, x, y, room=0.0):
        dx, dy = x - self.x, y - self.y
        c, s = math.cos(self.turn), math.sin(self.turn)
        return abs(dx * c + dy * s) < self.w / 2 + room and abs(dy * c - dx * s) < self.d / 2 + room

    def corners(self):
        c, s = math.cos(self.turn), math.sin(self.turn)
        return [(self.x + a * self.w / 2 * c - b * self.d / 2 * s, self.y + a * self.w / 2 * s + b * self.d / 2 * c) for a in (-1, 1) for b in (-1, 1)]


class Wall:
    def __init__(self, part, normal, length, out, world):
        self.part, self.normal, self.length, self.out, self.world = part, normal, length, out, world
        self.along = (-normal[1], normal[0])
        self.gap, way, self.s = to_road(part.x + world[0] * out, part.y + world[1] * out)
        self.towards = world[0] * way[0] + world[1] * way[1]

    def spot(self, t, z, off=0.0):
        """A point on the wall in the part's own frame: t along it, z up, `off` out from it."""
        n, a, k = self.normal, self.along, self.out + off
        return n[0] * k + a[0] * t, n[1] * k + a[1] * t, z

    def real(self, t, off):
        c, s = math.cos(self.part.turn), math.sin(self.part.turn)
        x, y, _ = self.spot(t, 0, off)
        return self.part.x + x * c - y * s, self.part.y + x * s + y * c


class Building:
    def __init__(self, each, dice):
        self.dice, self.near = dice, None
        self.parts = [Part(*p, each["turn"]) for p in each["parts"]]
        self.gap = min(w.gap for p in self.parts for w in p.walls)
        self.near = self.gap < 32
        ups = [land(*c) for p in self.parts for c in p.corners()]
        self.low = min(ups)
        front = min((w for p in self.parts for w in p.walls), key=lambda w: w.gap - w.towards * 6)
        self.front = front
        self.floor = road_up(front.s) + 0.06 if front.gap < 7 else float(np.median(ups)) + 0.12
        self.big, self.small = Heap(), Heap()

    def bare(self, wall, t, off=0.3):
        """Whether that bit of wall can be seen, not buried in the next part."""
        x, y = wall.real(t, off)
        return not any(p.holds(x, y) for p in self.parts if p is not wall.part)

    def on(self, part, extra=0.0):
        for heap in (self.big, self.small):
            heap.stand(part.x, part.y, self.floor + extra, part.turn)

    def body(self, part, h, paint, skin, soft=True, top=False):
        base = min(0, self.low - self.floor) - 0.4
        self.big.box(part.w, part.d, h - base, (0, 0, base), paint, skin, soft=soft and self.near, bottom=False, top=top)

    def windows(self, wall, z, w=1.3, h=1.35, every=3.0, frame=True):
        count = int((wall.length - 0.8) // every)
        for k in range(count):
            t = (k - (count - 1) / 2) * every
            if not all(self.bare(wall, t + e) for e in (-w / 2, w / 2)):
                continue
            x, y = wall.real(t, 0.2)
            if land(x, y) > self.floor + z - h * 0.4:
                continue
            self.big.panel(wall.spot(t, z, 0.05), wall.along, w, h, GLASS, "window")
            if self.near and frame:
                self.big.slab(wall.spot(t, z - h / 2 - 0.13, 0), wall.along, wall.normal, w + 0.35, 0.2, 0.12, WHITE)

    def flat_roof(self, part, h, paint, wall_paint, lift=0.0):
        """A parapet with the roof a little way down inside it."""
        rim, w, d = 0.3, part.w, part.d
        z = h + lift
        self.big.add(
            [(-w / 2 + rim, -d / 2 + rim, z - 0.42), (w / 2 - rim, -d / 2 + rim, z - 0.42), (w / 2 - rim, d / 2 - rim, z - 0.42), (-w / 2 + rim, d / 2 - rim, z - 0.42)],
            [(0, 1, 2, 3)], paint, "metal",
        )
        for wall in part.walls:
            self.big.slab(wall.spot(0, z - 0.45, 0.07), wall.along, (-wall.normal[0], -wall.normal[1]), wall.length + 0.14, rim + 0.07, 0.45, wall_paint, soft=self.near)
        if part.w * part.d > 70:
            for _ in range(1 + int(part.w * part.d > 200)):
                x, y = (self.dice.uniform(-0.3, 0.3) * v for v in (w, d))
                self.big.box(1.7, 1.2, 1.0, (x, y, z - 0.42), "#dfe6f2", soft=self.near, bottom=False)
                self.big.panel((x, y - 0.62, z + 0.1), (1, 0), 0.8, 0.6, "#8ea0c0")


def shop(b: Building, roof, levels, signs):
    count = 0
    for n, part in enumerate(sorted(b.parts, key=lambda p: -p.w * p.d)):
        b.on(part)
        h = 4.1 + (levels - 1) * 3.2 - n * 0.13
        paint = SHOP_WALLS[b.dice.randrange(len(SHOP_WALLS))]
        b.body(part, h - 0.42, paint, "plaster")
        b.flat_roof(part, h, roof, WHITE if n % 2 == 0 else paint)
        for wall in part.walls:
            street = wall.gap < 16 and wall.towards > 0.6
            if not street:
                for level in range(levels):
                    if b.gap < 70:
                        b.windows(wall, 1.9 + level * 3.2, every=4.2, frame=False)
                continue
            fronts = max(1, round(wall.length / 7.5))
            wide = wall.length / fronts
            for k in range(fronts):
                t = (k - (fronts - 1) / 2) * wide
                if not (b.bare(wall, t) and b.bare(wall, t - wide * 0.35) and b.bare(wall, t + wide * 0.35)):
                    continue
                colour = b.dice.choice(AWNINGS)
                b.big.panel(wall.spot(t, 1.42, 0.05), wall.along, wide - 0.7, 2.5, GLASS, "shopfront", uv=[(0, 0), (max(1, round(wide / 3)), 0), (max(1, round(wide / 3)), 1), (0, 1)])
                b.big.slab(wall.spot(t, 0, 0), wall.along, wall.normal, wide - 0.5, 0.16, 0.42, colour, soft=True)
                # Awnings reach over the footpath, but stay clear of the fence.
                reach = min(2.3, max(0.8, wall.gap - 1.9))
                bands = max(4, round(wide / 0.75))
                for j in range(bands):
                    at = t + ((j + 0.5) / bands - 0.5) * (wide - 0.3)
                    b.big.slab(wall.spot(at, 2.95, 0), wall.along, wall.normal, (wide - 0.3) / bands, reach, 0.14, WHITE if j % 2 else colour, drop=0.55)
                x, y = wall.real(t, 0)
                signs.append([round(x, 2), round(y, 2), round(b.floor + 3.62, 2), round(math.atan2(wall.world[1], wall.world[0]), 4), round(min(wide - 0.5, 6.4), 2), (count * 4 + b.dice.randrange(SIGNS)) % SIGNS])
                count += 1
                if wall.gap > 3.2:
                    for side in (-1, 1):
                        p = wall.spot(t + side * (wide / 2 - 0.75), 0, 0.6)
                        b.small.box(0.55, 0.55, 0.5, p, colour, soft=True, bottom=False)
                        b.small.blob((p[0], p[1], 0.8), 0.45, "#35a63f", seed=count)
            for level in range(1, levels):
                b.windows(wall, 2.05 + level * 3.2, 1.35, 1.5, 2.6)


def flats(b: Building, roof, levels):
    paint = b.dice.choice(HOME_WALLS)
    accent = b.dice.choice(["#7cc4ee", "#ffb27a", "#8fe0c8", "#ffc6d0", "#b9c8ea"])
    for n, part in enumerate(sorted(b.parts, key=lambda p: -p.w * p.d)):
        b.on(part)
        h = levels * 3.0 + 0.5 - n * 0.13
        if n and part.w * part.d < 60:
            h -= 3 if levels > 2 else 0
        floors = round((h - 0.4) / 3)
        b.body(part, h - 0.42, paint if n % 2 == 0 else accent, "plaster")
        b.flat_roof(part, h, roof, WHITE)
        # Balconies on the walls that look at the water or at the road.
        views = sorted(part.walls, key=lambda w: -(w.world[1] + (1.2 if w.gap < 14 and w.towards > 0.5 else 0) + w.length * 0.01))[:1 + (b.gap < 14)]
        for wall in part.walls:
            for level in range(floors):
                z = level * 3.0
                if wall not in views or wall.length < 5:
                    b.windows(wall, z + 1.75, 1.4, 1.4, 3.1)
                    continue
                bays = max(1, round(wall.length / 4.6))
                wide = wall.length / bays
                for k in range(bays):
                    t = (k - (bays - 1) / 2) * wide
                    if not (b.bare(wall, t - wide * 0.4, 0.8) and b.bare(wall, t + wide * 0.4, 0.8)):
                        continue
                    b.big.panel(wall.spot(t, z + 1.3, 0.05), wall.along, wide - 1.1, 2.2, GLASS, "shopfront", uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
                    reach = min(1.5, wall.gap - 0.5)
                    if level and reach > 0.7:
                        b.big.slab(wall.spot(t, z - 0.02, 0), wall.along, wall.normal, wide - 0.3, reach, 0.2, WHITE, soft=b.near)
                        b.big.panel(wall.spot(t, z + 0.65, reach - 0.08), wall.along, wide - 0.4, 0.85, accent, "glass")
                        b.big.slab(wall.spot(t, z + 1.06, reach - 0.14), wall.along, wall.normal, wide - 0.3, 0.12, 0.1, WHITE)


def house(b: Building, roof, levels):
    dice = b.dice
    paint = dice.choice(HOME_WALLS)
    skin = dice.choice(["board", "board", "plaster", "brick"])
    if skin == "brick":
        paint = dice.choice(["#ffc9a4", "#f7b294", "#ffe0bd"])
    gable = dice.random() < 0.4
    top = levels * 2.8 + 0.25
    order = sorted(b.parts, key=lambda p: -p.w * p.d)
    for n, part in enumerate(order):
        if n and part.w * part.d < 12:
            continue
        b.on(part)
        h = top - n * 0.16
        b.body(part, h, paint, skin)
        small = min(part.w, part.d)
        b.big.hip(part.w, part.d, h, small * dice.uniform(0.2, 0.27), 0.5, roof, "metal" if gable else "roof", under=paint, gable=gable)
        for wall in part.walls:
            for level in range(levels):
                if b.gap < 90:
                    b.windows(wall, level * 2.8 + 1.6, every=3.3)
    # A front door, a step and a porch on whichever side faces the street.
    wall = b.front
    if b.near and wall.length > 4 and b.bare(wall, 0):
        b.on(wall.part)
        colour = dice.choice(AWNINGS)
        b.big.panel(wall.spot(0, 1.05, 0.09), wall.along, 1.05, 2.1, colour, "board")
        b.big.slab(wall.spot(0, 2.45, 0), wall.along, wall.normal, min(4.4, wall.length - 0.6), 1.7, 0.16, roof, "metal", soft=True, drop=0.35)
        b.big.slab(wall.spot(0, -0.3, 0), wall.along, wall.normal, min(4.4, wall.length - 0.6), 1.7, 0.3, "#e0a468", "plank")
        for side in (-1, 1):
            x, y, _ = wall.spot(side * (min(4.4, wall.length - 0.6) / 2 - 0.15), 0, 1.55)
            b.big.box(0.16, 0.16, 2.5, (x, y, -0.3), WHITE, bottom=False, top=False)
        for side in (-1, 1):
            x, y, _ = wall.spot(side * 1.2, 0, 1.9)
            b.small.blob((x, y, 0.2), 0.55, "#35a63f", seed=dice.randrange(99))


def shed(b: Building, roof, levels):
    """Boat sheds and the co-op, down on the harbour."""
    paint = b.dice.choice(["#ffffff", "#d3eaff", "#fff3cf"])
    for n, part in enumerate(sorted(b.parts, key=lambda p: -p.w * p.d)):
        b.on(part)
        h = 5 - n * 0.4
        b.body(part, h, paint, "board")
        b.big.hip(part.w, part.d, h, min(part.w, part.d) * 0.16, 0.5, roof if n else "#5fa8ee", "metal", under=paint, gable=True)
        for wall in part.walls:
            b.windows(wall, 2.6, 2.2, 1.7, 4.6)


# ---- the places everybody knows ---------------------------------------------------------


def ring(r, sides, turn=0.0):
    return [(r * math.cos(math.tau * k / sides + turn), r * math.sin(math.tau * k / sides + turn)) for k in range(sides)]


def drum(heap, r, z, h, paint, skin="plaster", sides=8, turn=0.0, at=(0, 0), top=True):
    p = [(at[0] + x, at[1] + y, z) for x, y in ring(r, sides, turn)]
    p += [(x, y, z + h) for x, y, _ in p]
    faces = [(k, (k + 1) % sides, sides + (k + 1) % sides, sides + k) for k in range(sides)]
    heap.add(p, faces + ([tuple(range(sides, sides * 2))] if top else []), paint, skin, soft=True)


def cone(heap, r, z, rise, paint, skin="metal", sides=8, turn=0.0, r2=0.0, at=(0, 0)):
    p = [(at[0] + x, at[1] + y, z) for x, y in ring(r, sides, turn)]
    if r2:
        p += [(at[0] + x, at[1] + y, z + rise) for x, y in ring(r2, sides, turn)]
        faces = [(k, (k + 1) % sides, sides + (k + 1) % sides, sides + k) for k in range(sides)]
    else:
        p.append((at[0], at[1], z + rise))
        faces = [(k, (k + 1) % sides, sides) for k in range(sides)]
    heap.add(p, [*faces, tuple(range(sides))[::-1]], paint, skin, soft=True)


def round_windows(heap, r, z, w, h, sides, turn, skin="shopfront", at=(0, 0)):
    flat = r * math.cos(math.pi / sides) + 0.05
    for k in range(sides):
        a = math.tau * (k + 0.5) / sides + turn
        heap.panel((at[0] + math.cos(a) * flat, at[1] + math.sin(a) * flat, z), (-math.sin(a), math.cos(a)), w, h, GLASS, skin)


def visitor_centre(heap):
    """Many-sided, grey roof in two tiers with a white spike on top."""
    x, y = -29.5, -51.5
    heap.stand(x, y, land(x, y) + 0.1, 0.1)
    drum(heap, 9, -1.4, 4.7, "#fff3cf")
    round_windows(heap, 9, 1.6, 4.6, 2.4, 8, 0)
    cone(heap, 11.2, 3.2, 2.5, "#8fa6d2", "metal", r2=4.6)
    drum(heap, 4.4, 5.6, 1.1, WHITE)
    round_windows(heap, 4.4, 6.15, 2.6, 0.7, 8, 0, "glass")
    cone(heap, 5.3, 6.7, 2.9, "#8fa6d2")
    heap.pipe((0, 0, 9.4), (0, 0, 12.4), 0.14, 0.05, WHITE, sides=6)
    heap.blob((0, 0, 9.7), 0.45, "#ffbf2e", "plain")
    heap.box(9, 7, 3.4, (-10.5, -2, -0.2), "#fff3cf", "plaster", soft=True, bottom=False)
    heap.hip(9, 7, 3.2, 1.7, 0.8, "#8fa6d2", "metal", under="#fff3cf", at=(-10.5, -2))
    for t in (-3, 0, 3):
        heap.panel((-10.5 + t, -5.55, 1.6), (1, 0), 1.8, 1.7, GLASS, "window")


def footbridge(heap):
    """Over the parade from the visitor centre to the shops. Karts go under it."""
    a, b = np.array((-43.5, -57.5)), np.array((-35.5, -83.5))
    length, turn = float(np.hypot(*(b - a))), math.atan2(*(b - a)[::-1])
    s, _, _ = lap.locate([-40], [-70])
    deck = road_up(float(s[0])) + 5.7
    heap.stand(*((a + b) / 2), deck, turn)
    heap.box(length, 3, 0.45, (0, 0, 0), "#f2f6ff", soft=True)
    heap.box(length - 0.3, 2.5, 0.04, (0, 0, 0.45), "#e0a468", "plank", bottom=False)
    for side in (-1, 1):
        heap.box(length, 0.14, 0.16, (0, side * 1.42, 1.5), "#19b8ac", soft=True)
        heap.box(length, 0.06, 0.85, (0, side * 1.42, 0.55), "#bfeaff", "glass")
        for t in np.linspace(-length / 2 + 0.2, length / 2 - 0.2, 10):
            heap.box(0.14, 0.18, 1.1, (t, side * 1.42, 0.45), WHITE, bottom=False)
    for end in (-1, 1):
        x, y = (a + b) / 2 + (b - a) / 2 * end * 0.93
        low = land(x, y) - deck - 0.5
        for side in (-1, 1):
            heap.pipe((end * length * 0.465, side, low), (end * length * 0.465, side, 0), 0.32, 0.26, WHITE, sides=8)
        # Stairs down, folded back along the footpath.
        steps = 12
        away = 1 if end > 0 else -1
        for side in (-1, 1):
            x = end * (length / 2 - 1.1) + side * 1.05
            heap.pipe((x, away * 1.2, -0.1), (x, away * (1.9 + steps * 0.5), low + 0.3), 0.15, 0.15, WHITE, sides=6)
            heap.pipe((x, away * 1.2, 1.1), (x, away * (1.9 + steps * 0.5), low + 1.5), 0.07, 0.07, "#19b8ac", sides=5)
            heap.pipe((x, away * (1.7 + steps * 0.5), low - 0.3), (x, away * (1.7 + steps * 0.5), low + 1.5), 0.08, 0.08, WHITE, sides=5)
        for k in range(steps):
            z = -(k + 1) * (-low - 0.5) / steps
            heap.box(2.2, 0.55, 0.2, (end * (length / 2 - 1.1), (1.7 + k * 0.5) * away, z), "#f2f6ff")


def marina_west(heap):
    """The big white one with a hipped roof and a lantern along the ridge."""
    x, y = -94, 58
    heap.stand(x, y, land(x, y) + 0.1, -0.55 + math.pi / 2 - math.pi / 2)
    w, d = 38, 25
    heap.box(w, d, 7.6, (0, 0, -1.2), "#fff8ea", "plaster", soft=True, bottom=False)
    for z, h in ((1.5, 2.5), (4.75, 1.9)):
        for t in np.arange(-w / 2 + 2.6, w / 2 - 1, 4.1):
            for side in (-1, 1):
                heap.panel((t, side * (d / 2 + 0.05), z), (-side * -1, 0) if side < 0 else (-1, 0), 3, h, GLASS, "shopfront")
        for t in np.arange(-d / 2 + 2.8, d / 2 - 1, 4):
            for side in (-1, 1):
                heap.panel((side * (w / 2 + 0.05), t, z), (0, side), 3, h, GLASS, "shopfront")
    for side in (-1, 1):
        heap.slab((0, side * d / 2, 3.1), (1, 0), (0, side), w + 1, 2.6, 0.18, "#3aa0f2", "metal", soft=True, drop=0.5)
        for t in np.arange(-w / 2 + 1, w / 2, 6):
            heap.box(0.2, 0.2, 2.8, (t, side * (d / 2 + 2.4), -0.2), WHITE, bottom=False, top=False)
    heap.hip(w, d, 6.4, 4.6, 1.2, "#f4f8ff", "metal", under=WHITE)
    heap.box(17, 5, 2.1, (0, 0, 9.4), WHITE, soft=True, bottom=False)
    for side in (-1, 1):
        heap.panel((0, side * 2.55, 10.7), (1, 0) if side < 0 else (-1, 0), 15.6, 0.9, GLASS, "glass", uv=[(0, 0), (9, 0), (9, 0.5), (0, 0.5)])
    heap.hip(17, 5, 11.4, 1.3, 0.6, "#5fa8ee", "metal", under=WHITE)


def marina_east(heap):
    """Shops and restaurants stepping down to the water on curved white terraces."""
    x, y = -24, 26
    turn = -0.41
    heap.stand(x, y, land(x, y) + 0.1, turn)
    w, d = 44, 19
    heap.box(w, d, 6, (0, -1, -1.4), "#fff3cf", "plaster", soft=True, bottom=False)
    heap.box(w - 9, d - 6, 3.2, (-2, -2.6, 4.6), "#d3eaff", "plaster", soft=True, bottom=False)
    heap.box(w - 8, d - 5, 0.35, (-2, -2.6, 7.7), "#f4f8ff", "metal", soft=True)
    heap.box(w + 1.2, d + 1, 0.4, (0, -1, 4.4), "#f4f8ff", soft=True)
    for t in np.arange(-w / 2 + 2.6, w / 2 - 1, 4.3):
        heap.panel((t, -1 - d / 2 - 0.05, 1.5), (1, 0), 3.2, 2.5, GLASS, "shopfront")
        heap.panel((t, -1 + d / 2 + 0.05, 1.5), (-1, 0), 3.2, 2.5, GLASS, "shopfront")
        if abs(t + 2) < (w - 9) / 2 - 1:
            heap.panel((t, -2.6 - (d - 6) / 2 - 0.05, 6.2), (1, 0), 3, 1.9, GLASS, "shopfront")
            heap.panel((t, -2.6 + (d - 6) / 2 + 0.05, 6.2), (-1, 0), 3, 1.9, GLASS, "shopfront")
    colours = ["#f4483f", "#3aa0f2", "#ffbf2e", "#19b8ac", "#f56ba0"]
    for i, t in enumerate(np.arange(-w / 2 + 4.5, w / 2, 8.8)):
        for j in range(8):
            heap.slab((t + (j - 3.5) * 0.9, -1 - d / 2, 3.1), (1, 0), (0, -1), 0.9, 2.2, 0.14, WHITE if j % 2 else colours[i % 5], drop=0.6)
    # The curved end, a stack of round decks looking at the boats.
    for r, z in ((9.6, 0), (8.4, 4.4), (6, 7.7)):
        if z == 0:
            drum(heap, r - 0.8, -1.4, 5.8, WHITE, sides=16, at=(w / 2 - 3, 1), top=False)
            round_windows(heap, r - 0.8, 1.5, 2.7, 2.5, 16, 0, at=(w / 2 - 3, 1))
        else:
            drum(heap, r + 1, z, 0.4, "#f4f8ff", "plain", sides=20, at=(w / 2 - 3, 1))
            drum(heap, r + 0.8, z + 0.4, 0.9, "#bfeaff", "glass", sides=20, at=(w / 2 - 3, 1), top=False)
    for k in range(5):
        a = k * 1.25
        px, py = w / 2 - 3 + math.cos(a) * 5.5, 1 + math.sin(a) * 5.5
        heap.pipe((px, py, 4.7), (px, py, 7.1), 0.05, 0.05, WHITE, sides=5)
        cone(heap, 1.5, 6.7, 0.7, colours[k], "plain", at=(px, py))


def pavilion(heap, x, y, size=5.2):
    heap.stand(x, y, land(x, y), -0.41)
    for sx in (-1, 1):
        for sy in (-1, 1):
            heap.box(0.4, 0.4, 3.6, (sx * size * 0.42, sy * size * 0.42, -0.3), WHITE, soft=True, bottom=False)
    heap.hip(size, size, 3.2, size * 0.36, 0.5, "#5fa8ee", "metal", under=WHITE)
    heap.pipe((0, 0, 3.4 + size * 0.36), (0, 0, 4.7 + size * 0.36), 0.08, 0.04, WHITE, sides=5)
    heap.blob((0, 0, 4.8 + size * 0.36), 0.25, "#ffbf2e", "plain")


def shade_sails(heap):
    """The three blue sails over the playground on the beach front, and what is under them."""
    x, y = 104, 44
    up = land(x, y)
    heap.stand(x, y, up, 0.17)
    for i in range(3):
        left, right = -13 + i * 8.6, -13 + i * 8.6 + 8.2
        high, low = 5.4, 3.7
        posts = [(left, -5.6, low), (right, -6.2, high), (right, 5.6, low), (left, 6.2, high)]
        for px, py, z in posts:
            heap.pipe((px, py, -0.6), (px, py, z + 0.25), 0.13, 0.1, WHITE, sides=6)
        # Pulled in along its edges and twisted, the way a tight sail sits.
        n, points, faces = 6, [], []
        for j in range(n + 1):
            for k in range(n + 1):
                u, v = k / n, j / n
                pinch = 0.86 + 0.14 * max(abs(2 * u - 1), abs(2 * v - 1)) ** 2 * (2 * u - 1) ** 2 if j in (0, n) else 1
                mix = [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v]
                p = [sum(m * q[c] for m, q in zip(mix, posts)) for c in range(3)]
                points.append((p[0] + (0.5 - u) * 2.2 * v * (1 - v) * 4 * abs(2 * u - 1), p[1] * pinch, p[2]))
        paint = ("#3aa0f2", "#2f7fe6", "#5fc0f5")[i]
        for flip in (False, True):  # its own corners for the underside
            faces = []
            for j in range(n):
                for k in range(n):
                    a = j * (n + 1) + k
                    face = (a, a + 1, a + n + 2, a + n + 1)
                    faces.append(face[::-1] if flip else face)
            heap.add(points if not flip else [(a, b, c - 0.03) for a, b, c in points], faces, paint, smooth=True)
    # A climbing tower with a slide, and a pair of swings.
    for sx in (-1, 1):
        for sy in (-1, 1):
            heap.box(0.22, 0.22, 3.1, (-7 + sx * 0.9, sy * 0.9, -0.3), "#ffbf2e", soft=True)
    heap.box(2.2, 2.2, 0.18, (-7, 0, 1.2), "#f4483f", soft=True)
    heap.stand(x - 7 * math.cos(0.17), y - 7 * math.sin(0.17), up, 0.17)
    heap.hip(2.1, 2.1, 2.75, 0.8, 0.25, "#f56ba0", "plain", under=WHITE)
    heap.stand(x, y, up, 0.17)
    heap.add([(-5.9, -0.45, 1.35), (-2.9, -0.45, 0.2), (-2.9, 0.45, 0.2), (-5.9, 0.45, 1.35)], [(0, 1, 2, 3)], "#3aa0f2")
    for side in (-0.45, 0.45):
        heap.pipe((-5.9, side, 1.45), (-2.9, side, 0.3), 0.09, 0.09, "#2f7fe6", sides=5)
    for px in (3, 7.4):
        for side in (-1, 1):
            heap.pipe((px, side * 1.1, -0.3), (px, 0, 2.7), 0.1, 0.1, "#f4483f", sides=6)
    heap.pipe((3, 0, 2.7), (7.4, 0, 2.7), 0.1, 0.1, "#f4483f", sides=6)
    for px in (4.4, 6):
        heap.box(0.6, 0.3, 0.08, (px, 0, 0.5), "#3a3d4d", soft=True)
        for side in (-0.26, 0.26):
            heap.pipe((px + side, 0, 0.55), (px + side, 0, 2.7), 0.025, 0.025, "#8ea0c0", sides=3)


def boat_lift(heap):
    """The blue travelling crane in the boatyard, with a boat hanging in it."""
    x, y = -117, 82
    heap.stand(x, y, land(x, y), 0.85)
    for sx in (-3.4, 3.4):
        for sy in (-2.9, 2.9):
            heap.box(0.55, 0.55, 6.6, (sx, sy, 0.6), "#2f7fe6", soft=True)
            heap.pipe((sx, sy - 0.25, 0.55), (sx, sy + 0.25, 0.55), 0.6, 0.6, "#3a3d4d", sides=10, cap=True)
        heap.box(0.6, 6.4, 0.6, (sx, 0, 7), "#2f7fe6", soft=True)
    heap.box(7.4, 0.6, 0.6, (0, 2.9, 7), "#2f7fe6", soft=True)
    hull = [(-3.6, -1.1, 3.4), (2.4, -1.1, 3.4), (4.4, 0, 3.6), (2.4, 1.1, 3.4), (-3.6, 1.1, 3.4), (-3.2, 0, 1.7), (2.2, 0, 1.6)]
    heap.add(hull, [(0, 5, 6, 1), (1, 6, 2), (3, 2, 6), (4, 3, 6, 5), (0, 4, 5), (0, 1, 2, 3, 4)], WHITE)
    heap.box(2.4, 1.5, 1.1, (-0.6, 0, 3.4), "#7cc4ee", "glass", soft=True, bottom=False)
    for x in (-2, 1.6):
        for side in (-1, 1):
            heap.pipe((x, side * 1.15, 3), (x, side * 1.3, 7), 0.05, 0.05, "#ffbf2e", sides=4)


def amphitheatre(heap):
    """Curved stone seats cut into the lawn, looking east over the park."""
    x, y = -118, -30
    for k in range(5):
        r = 6 + k * 2.3
        points, faces = [], []
        for j in range(13):
            a = math.pi - 0.95 + 1.9 * j / 12
            for radius in (r, r + 0.9):
                px, py = x + 12 + math.cos(a) * radius, y + math.sin(a) * radius
                up = land(px, py)
                points += [(px, py, up - 0.4), (px, py, up + 0.42)]
        for j in range(12):
            i = j * 4
            faces += [(i + 1, i + 5, i + 7, i + 3)[::-1], (i, i + 4, i + 5, i + 1)[::-1], (i + 2, i + 3, i + 7, i + 6)[::-1]]
        heap.stand(0, 0, 0).add(points, faces, "#f3e3cd", "rock")


LANDMARKS = {  # the middle of the outlines each one stands in for
    visitor_centre: [(-30.5, -50.9)],
    marina_west: [(-35.8, 34.5), (-91.2, 34.2)],
    shade_sails: [(106, 42.5)],
    marina_east: [], footbridge: [], boat_lift: [], amphitheatre: [],
}


def kind_of(each) -> str:
    x, y = each["at"]
    if y > 80 and x < 0 or (x < -120 and y > 40 and each["area"] < 200):
        return "shed"
    if -200 < x < 14 and y < -78 or (x < 24 and y < -160) or (-200 < x and x < 60 and y < -200 and each["area"] > 220):
        return "shop"
    return "flats" if each["area"] > 330 else "house"


def levels_of(each, kind) -> int:
    """The measured heights read low on the big ones, so those are given the storeys they need."""
    if each["levels"]:
        return min(8, each["levels"])
    h, size = each["height"] or 0, each["area"]
    if kind == "shop":
        return 2 if h > 4.4 or size > 420 else 1
    if kind == "flats":
        return max(2 + (size > 420), min(6, round(h / 2.2)))
    return 2 if h > 3.6 or size > 210 else 1


def build():
    """Yields (name, x, y, big heap, small heap) for every building, and fills in the shop signs."""
    signs, out = [], []
    skip = [p for places in LANDMARKS.values() for p in places]
    for each in survey["buildings"]:
        if any(math.dist(each["at"], p) < 1 for p in skip):
            continue
        dice = random.Random(f"{each['at']}")
        b = Building(each, dice)
        kind = kind_of(each)
        roof, levels = roof_paint(each["roof"]), levels_of(each, kind)
        if kind == "shop":
            shop(b, roof, levels, signs)
        else:
            {"flats": flats, "house": house, "shed": shed}[kind](b, roof, levels)
        out.append((*each["at"], b.big, b.small))
    for model, at in ((visitor_centre, (-30, -51)), (footbridge, (-40, -70)), (marina_west, (-94, 58)), (marina_east, (-24, 26)), (shade_sails, (103, 44)), (boat_lift, (-117, 82)), (amphitheatre, (-112, -30))):
        heap = Heap()
        model(heap)
        out.append((*at, heap, Heap()))
    for x, y in ((-91, 34), (-75, 34), (-45, 64), (137, 50), (254, 107), (258, 109)):
        heap = Heap()
        pavilion(heap, x, y)
        out.append((x, y, heap, Heap()))
    return out, signs
