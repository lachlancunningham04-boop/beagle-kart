import type { TownFile } from "@beagle/town";
import { picture } from "../scene/canvas";

/** The whole town from above with its lap on top, filling the canvas. */
export function drawTown(canvas: HTMLCanvasElement, file: TownFile): void {
  const [west, south, east, north] = file.box;
  const dense = Math.min(2, devicePixelRatio);
  [canvas.width, canvas.height] = [Math.round(canvas.clientWidth * dense), Math.round(canvas.clientHeight * dense)];
  const g = canvas.getContext("2d")!;
  const xs = file.course.centreline.map((p) => p[0]);
  const ys = file.course.centreline.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs) - 60, Math.max(...xs) + 60, Math.min(...ys) - 60, Math.max(...ys) + 60];
  const fit = Math.min(canvas.width / (x1 - x0), canvas.height / (y1 - y0));
  const scale = Math.max(fit, canvas.width / (east - west), canvas.height / (north - south));
  // As much of the lap as fits, without going past the edge of what is painted.
  const hold = (middle: number, low: number, high: number, half: number) => Math.min(high - half, Math.max(low + half, middle));
  const [mx, my] = [hold((x0 + x1) / 2, west, east, canvas.width / 2 / scale), hold((y0 + y1) / 2, south, north, canvas.height / 2 / scale)];
  g.setTransform(scale, 0, 0, -scale, canvas.width / 2 - mx * scale, canvas.height / 2 + my * scale);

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
    for (const kind of ["gum", "gum2", "fig", "pine", "palm"]) {
      for (const [x, y, , size] of file.things[kind] ?? []) {
        g.fillStyle = shade ? "rgb(39 50 90 / 0.2)" : kind === "pine" ? "#1f7f4a" : "#2f9b46";
        g.beginPath();
        g.arc(x + dx * 0.6, y + dy * 0.6, (kind === "fig" ? 4 : 2.6) * size, 0, Math.PI * 2);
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
