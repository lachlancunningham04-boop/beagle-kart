import type { TownFile } from "@beagle/town";
import { picture } from "../scene/canvas";
import { lookOf } from "../scene/looks";

/** Every tree there is, and how it looks from above: its colour, and metres to the edge of it. */
export const TREES: Record<string, [paint: string, reach: number]> = {
  gum: ["#2f9b46", 2.6], gum2: ["#2f9b46", 2.6], fig: ["#2f9b46", 4], pine: ["#1f7f4a", 2.6], palm: ["#2f9b46", 2.6],
  jacaranda: ["#a184ee", 3.4], oak: ["#3a9e48", 3.6], birch: ["#7cc653", 2.2], fir: ["#1f7a50", 2.4], snowfir: ["#cfe4f0", 2.4], bare: ["#a98b7c", 1.8],
  cypress: ["#2f7d4b", 1.2], olive: ["#8aa565", 2.6], mulga: ["#8f9f56", 2.8], cactus: ["#4fa862", 1], coco: ["#35b155", 2.8],
};

/** The round things that stand up in a rail yard or a farm, the same way. */
const ROUND: Record<string, [paint: string, reach: number]> = { silo: ["#eef1f4", 3.9], tank: ["#dfe5ec", 5], watertower: ["#8fc7e8", 3], rotunda: ["#e2604a", 3] };

/** And the long ones: colour, metres along, metres across. */
const LONG: Record<string, [paint: string, long: number, wide: number]> = {
  engine: ["#f0503c", 14, 3], carriage: ["#fff3dc", 14, 3], hopper: ["#9aa5bd", 14, 3], flatcar: ["#ffb03a", 14, 3], container: ["#3f8fd8", 6, 2.4],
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

  // The sea, which the picture of the ground knows nothing about.
  if (file.shore) {
    const { x, y, cell, across, up } = file.shore.near;
    g.fillStyle = "#46c8ee";
    up.forEach((deep, k) => deep > 0 && g.fillRect(x + ((k % across) - 0.5) * cell, y + (Math.floor(k / across) - 0.5) * cell, cell * 1.05, cell * 1.05));
  }

  const trace = (line: Array<[number, number]>) => {
    g.beginPath();
    line.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  const slab = (x: number, y: number, turn: number, w: number, d: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    g.fillRect(-w / 2, -d / 2, w, d);
    g.restore();
  };
  for (const [x, y, turn, long, wide] of file.lines?.bridges ?? []) {
    g.fillStyle = "#c98d5b";
    slab(x, y, turn, long, wide);
  }
  for (const span of file.lines?.spans ?? []) {
    if (span.sort !== "over") continue;
    [g.lineWidth, g.strokeStyle] = [span.wide, span.carries === "rail" ? "#8a5a44" : "#c98d5b"];
    trace(span.line.map(([x, y]) => [x, y]));
  }
  for (const { line, sort } of file.lines?.rails ?? []) {
    if (sort !== "tram") {
      [g.lineWidth, g.strokeStyle] = [2.6, "#8a5a44"];
      g.setLineDash([0.9, 1.5]);
      trace(line);
      g.setLineDash([]);
    }
    [g.lineWidth, g.strokeStyle] = [0.9, sort === "old" ? "#a8705a" : "#5d6785"];
    trace(line);
  }
  for (const [x, y, w, d, turn] of file.lines?.platforms ?? []) {
    g.fillStyle = "#f3ead8";
    slab(x, y, turn, w, d);
  }

  for (const [dx, dy, shade] of [[2.2, -2.2, true], [0, 0, false]] as const) {
    for (const { parts, turn, roof } of file.buildings) {
      g.fillStyle = shade ? "rgb(39 50 90 / 0.22)" : roof;
      for (const [x, y, w, d] of parts) slab(x + dx, y + dy, turn, w, d);
    }
    for (const [kind, [paint, long, wide]] of Object.entries(LONG)) {
      g.fillStyle = shade ? "rgb(39 50 90 / 0.22)" : paint;
      for (const [x, y, turn, size] of file.things[kind] ?? []) slab(x + dx * 0.5, y + dy * 0.5, turn, long * size, wide * size);
    }
    for (const [kind, [paint, reach]] of Object.entries({ ...ROUND, ...TREES })) {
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
  if (file.course.closed) lap.closePath();
  for (const [x, y, island, outer] of file.course.rounds ?? []) {
    const r = (island + outer) / 2;
    lap.moveTo(x + r, y);
    lap.arc(x, y, r, 0, Math.PI * 2);
  }
  g.lineJoin = "round";
  for (const [width, paint] of [[9, "#27408c"], [6, "#ffffff"], [3.5, "#ffd23c"]] as const) {
    g.lineWidth = (width * dense) / scale;
    g.strokeStyle = paint;
    g.stroke(lap);
  }

  // The places anybody would know, best known first, as many as fit.
  const at = g.getTransform();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.font = `${16 * dense}px ${getComputedStyle(canvas).getPropertyValue("--pixel")}`;
  g.textAlign = "center";
  const used: Array<[x: number, y: number, half: number]> = [];
  for (const [name, east, north] of file.famous ?? []) {
    const [x, y, half] = [at.a * east + at.e, at.d * north + at.f, g.measureText(name).width / 2 + 5 * dense];
    if (x < half || x > canvas.width - half || y < 24 * dense || y > canvas.height - 8 * dense) continue;
    if (used.some(([a, b, other]) => Math.abs(a - x) < half + other && Math.abs(b - y) < 24 * dense)) continue;
    used.push([x, y, half]);
    g.fillStyle = "#ff5a3c";
    g.strokeStyle = "#ffffff";
    g.lineWidth = 2 * dense;
    g.beginPath();
    g.arc(x, y, 4.5 * dense, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.lineWidth = 4 * dense;
    g.strokeText(name, x, y - 9 * dense);
    g.fillStyle = "#27408c";
    g.fillText(name, x, y - 9 * dense);
  }
}
