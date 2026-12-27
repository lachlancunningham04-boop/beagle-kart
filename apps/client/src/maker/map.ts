import type { TownFile } from "@beagle/town";
import { picture } from "../scene/canvas";
import { lookOf } from "../scene/looks";

/** Every tree there is, and how it looks from above: its colour, and metres to the edge of it. */
export const TREES: Record<string, [paint: string, reach: number]> = {
  gum: ["#2f9b46", 2.6], gum2: ["#2f9b46", 2.6], fig: ["#2f9b46", 4], pine: ["#1f7f4a", 2.6], palm: ["#2f9b46", 2.6],
  jacaranda: ["#a184ee", 3.4], oak: ["#3a9e48", 3.6], birch: ["#7cc653", 2.2], fir: ["#1f7a50", 2.4], snowfir: ["#cfe4f0", 2.4], bare: ["#a98b7c", 1.8],
  cypress: ["#2f7d4b", 1.2], olive: ["#8aa565", 2.6], mulga: ["#8f9f56", 2.8], cactus: ["#4fa862", 1], coco: ["#35b155", 2.8],
};

/** The whole town from above with its lap on top, filling the canvas. */
export function drawTown(canvas: HTMLCanvasElement, file: TownFile): void {
  const [west, south, east, north] = file.box;
  const dense = Math.min(2, devicePixelRatio);
  [canvas.width, canvas.height] = [Math.round(canvas.clientWidth * dense), Math.round(canvas.clientHeight * dense)];
  const g = canvas.getContext("2d")!;
  canvas.style.background = lookOf(file).paints.lawn; // for past the edges
  const xs = file.course.centreline.map((p) => p[0]);
  const ys = file.course.centreline.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs) - 60, Math.max(...xs) + 60, Math.min(...ys) - 60, Math.max(...ys) + 60];
  const scale = Math.min(canvas.width / (x1 - x0), canvas.height / (y1 - y0));
  g.setTransform(scale, 0, 0, -scale, canvas.width / 2 - ((x0 + x1) / 2) * scale, canvas.height / 2 + ((y0 + y1) / 2) * scale);

  const ground = picture(file, 2);
  g.save();
  g.scale(1, -1);
  g.imageSmoothingQuality = "high";
  g.drawImage(ground, west, -north, east - west, north - south);
  g.restore();

  for (const [dx, dy, shade] of [[2.2, -2.2, true], [0, 0, false]] as const) {
    for (const { parts, turn, roof } of file.buildings) {
      g.fillStyle = shade ? "rgb(39 50 90 / 0.22)" : roof;
      for (const [x, y, w, d] of parts) {
        g.save();
        g.translate(x + dx, y + dy);
        g.rotate(turn);
        g.fillRect(-w / 2, -d / 2, w, d);
        g.restore();
      }
    }
    for (const [kind, [paint, reach]] of Object.entries(TREES)) {
      for (const [x, y, , size] of file.things[kind] ?? []) {
        g.fillStyle = shade ? "rgb(39 50 90 / 0.2)" : paint;
        g.beginPath();
        g.arc(x + dx * 0.6, y + dy * 0.6, reach * size, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  const lap = new Path2D();
  file.course.centreline.forEach(([x, y], i) => (i ? lap.lineTo(x, y) : lap.moveTo(x, y)));
  lap.closePath();
  g.lineJoin = "round";
  for (const [width, paint] of [[9, "#27408c"], [6, "#ffffff"], [3.5, "#ffd23c"]] as const) {
    g.lineWidth = (width * dense) / scale;
    g.strokeStyle = paint;
    g.stroke(lap);
  }
}
