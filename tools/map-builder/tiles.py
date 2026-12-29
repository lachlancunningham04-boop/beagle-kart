"""Turns big paintings into the small tiles and clouds the game wears.

    python tiles.py <folder of paintings>

Wants grass, leaf, sand, rock, bark, meadow, plaster and clouds (.png, clouds on black) and writes
art/kit/tiles.webp, clouds.webp and clouds.json. The first set came out of an image generator, asked
for "hand-painted, soft airbrushed, low-frequency, no fine noise".
"""

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

KIT = Path(__file__).parents[2] / "art" / "kit"
SIZE = 128

# How much of the painting to keep, how strong, how much of its own colour, and the average it ends
# up as. Tiles get multiplied by the colour of whatever wears them, so they stay pale. Same order as `PAINTED` in skins.ts.
TILES = {
    "grass": (0.6, 0.9, 0.3, "#d8e6bd"),
    "leaf": (0.6, 0.62, 0.25, "#b4c99f"),
    "sand": (1.0, 0.8, 0.5, "#faf3e4"),
    "rock": (1.0, 0.85, 0.7, "#e2d6cd"),
    "bark": (0.55, 0.8, 0.5, "#e9d8c7"),
    "meadow": (1.0, 0.8, 0.35, "#e4f0cc"),
    "plaster": (1.0, 0.7, 0.4, "#f8f6f4"),
}


def seamless(a):
    """Fades each edge into the opposite one."""
    n = len(a)
    rim = n // 6
    for axis in (0, 1):
        a = np.moveaxis(a, axis, 0)
        k = (np.arange(rim) / rim)[:, None, None]
        body = a[: n - rim].copy()
        body[:rim] = body[:rim] * k + a[n - rim :] * (1 - k)
        a = np.moveaxis(body, 0, axis)
    return a


def tile(path, keep, strong, colour, average):
    im = Image.open(path).convert("RGB")
    side = int(im.width * keep)
    a = seamless(np.asarray(im.crop((0, 0, side, side)), dtype=float))
    a = np.asarray(Image.fromarray(a.astype("uint8")).resize((SIZE, SIZE), Image.LANCZOS), dtype=float)
    grey = a @ [0.3, 0.59, 0.11]
    a = a / a.mean((0, 1)) * (colour) + (grey / grey.mean())[..., None] * (1 - colour)
    want = np.array([int(average[i : i + 2], 16) for i in (1, 3, 5)])
    return np.clip((1 + (a - 1) * strong) * want, 0, 255).astype("uint8")


def clouds(path):
    im = Image.open(path).convert("RGB")
    im = im.resize((1024, im.height * 1024 // im.width), Image.LANCZOS)
    a = np.asarray(im, dtype=float) / 255
    seen = a.max(2)
    alpha = np.clip((seen - 0.3) / 0.45, 0, 1)
    paint = np.clip(a / np.maximum(seen, 0.05)[..., None] * (0.88 + 0.12 * np.clip((seen - 0.7) / 0.25, 0, 1))[..., None], 0, 1)
    # The soft edge was fading to black, so it gets a clean white of its own.
    k = (alpha**2)[..., None]
    paint = paint * k + np.array([0.95, 0.975, 1.0]) * (1 - k)
    small = np.asarray(Image.fromarray((alpha * 255).astype("uint8")).filter(ImageFilter.MaxFilter(5))) > 20
    left = small.copy()
    boxes = []
    for y, x in zip(*np.nonzero(small)):
        if not left[y, x]:
            continue
        todo, xs, ys = [(y, x)], [], []
        left[y, x] = False
        while todo:
            j, i = todo.pop()
            ys.append(j), xs.append(i)
            for b, c in ((j + 1, i), (j - 1, i), (j, i + 1), (j, i - 1)):
                if 0 <= b < left.shape[0] and 0 <= c < left.shape[1] and left[b, c]:
                    left[b, c] = False
                    todo.append((b, c))
        box = [int(min(xs)), int(min(ys)), int(max(xs) - min(xs) + 1), int(max(ys) - min(ys) + 1)]
        # Whole ones only, and big enough to be worth drawing.
        if box[2] > 60 and box[0] > 2 and box[0] + box[2] < 1022:
            boxes.append(box)
    top = min(b[1] for b in boxes)
    end = max(b[1] + b[3] for b in boxes)
    out = np.dstack([paint, alpha])[top:end]
    Image.fromarray((out * 255).astype("uint8"), "RGBA").save(KIT / "clouds.webp", quality=82, method=6)
    boxes = sorted(([x, y - top, w, h] for x, y, w, h in boxes), key=lambda b: -b[2])
    (KIT / "clouds.json").write_text(json.dumps(boxes) + "\n")
    print(len(boxes), "clouds")


if __name__ == "__main__":
    raw = Path(sys.argv[1])
    strip = np.concatenate([tile(raw / f"{name}.png", *how) for name, how in TILES.items()], axis=1)
    Image.fromarray(strip).save(KIT / "tiles.webp", quality=88, method=6)
    clouds(raw / "clouds.png")
