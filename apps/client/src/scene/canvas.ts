// Paints a town from above, from the brush strokes in its file. The same picture goes on the
// ground of the game and on the map in the builder.

import type { Paint, Stroke, TownFile } from "@beagle/town";

const PAINTS: Record<Paint, string> = {
  lawn: "#62cf45",
  dry: "#a5cf63",
  scrub: "#3f9f43",
  sand: "#ffe9b4",
  water: "#2fdcd6",
  pool: "#46c8ee",
  pitch: "#7fdc4f",
  slab: "#dcdee6",
  path: "#f1e4d6",
  kerb: "#e9ecf4",
  lot: "#a4aec4",
  street: "#929cb3",
  line: "#ffffff",
  brick: "#f2b7a2",
};

/** `sharp` is pixels to a metre. */
export function picture({ box: [west, south, east, north], cover, ground }: Pick<TownFile, "box" | "cover" | "ground">, sharp: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [Math.round((east - west) * sharp), Math.round((north - south) * sharp)];
  const g = canvas.getContext("2d")!;
  g.fillStyle = PAINTS.lawn;
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.setTransform(sharp, 0, 0, -sharp, -west * sharp, north * sharp);
  for (const stroke of [...cover, ...ground]) lay(g, stroke);
  return canvas;
}

function lay(g: CanvasRenderingContext2D, stroke: Stroke): void {
  const trace = (points: ReadonlyArray<readonly [number, number]>) => points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.beginPath();
  if ("fill" in stroke) {
    g.fillStyle = PAINTS[stroke.paint];
    for (const ring of stroke.fill) {
      trace(ring);
      g.closePath();
    }
    g.fill("evenodd");
    return;
  }
  trace(stroke.line);
  g.strokeStyle = PAINTS[stroke.paint];
  g.lineWidth = stroke.width;
  g.setLineDash(stroke.dash ?? []);
  g.lineCap = stroke.dash ? "butt" : "round";
  g.lineJoin = "round";
  g.stroke();
}
