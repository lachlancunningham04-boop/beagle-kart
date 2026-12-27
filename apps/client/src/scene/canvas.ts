// Paints a town from above, from the brush strokes in its file. The same picture goes on the
// ground of the game and on the map in the builder.

import type { Stroke, TownFile } from "@beagle/town";
import { lookOf, type Look } from "./looks";

/** `sharp` is pixels to a metre. */
export function picture(file: Pick<TownFile, "box" | "cover" | "ground" | "environment">, sharp: number): HTMLCanvasElement {
  const { box: [west, south, east, north], cover, ground } = file;
  const { paints } = lookOf(file);
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [Math.round((east - west) * sharp), Math.round((north - south) * sharp)];
  const g = canvas.getContext("2d")!;
  g.fillStyle = paints.lawn;
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.setTransform(sharp, 0, 0, -sharp, -west * sharp, north * sharp);
  for (const stroke of [...cover, ...ground]) lay(g, stroke, paints);
  return canvas;
}

function lay(g: CanvasRenderingContext2D, stroke: Stroke, paints: Look["paints"]): void {
  const trace = (points: ReadonlyArray<readonly [number, number]>) => points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.beginPath();
  if ("fill" in stroke) {
    g.fillStyle = paints[stroke.paint];
    for (const ring of stroke.fill) {
      trace(ring);
      g.closePath();
    }
    g.fill("evenodd");
    return;
  }
  trace(stroke.line);
  g.strokeStyle = paints[stroke.paint];
  g.lineWidth = stroke.width;
  g.setLineDash(stroke.dash ?? []);
  g.lineCap = stroke.dash ? "butt" : "round";
  g.lineJoin = "round";
  g.stroke();
}
