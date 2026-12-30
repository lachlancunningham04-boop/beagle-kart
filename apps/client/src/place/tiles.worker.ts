// Draws one square of the flat map at a time, in the map maker's colours, off to the side so
// dragging the map never waits for it.

import { VectorTile, type VectorTileFeature } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import type { Spot } from "./view";

export interface Ask {
  key: string;
  url: string;
  tile: [z: number, x: number, y: number];
  dots: number; // across the picture
}

/** Somewhere with a name. `rank` is how much it matters, from 1. */
export interface Name {
  name: string;
  kind: string;
  rank: number;
  at: Spot;
}
export type Answer = { key: string; picture: ImageBitmap; names: Name[] } | { key: string; sorry: true };

const port = self as unknown as { onmessage: (e: MessageEvent<Ask>) => void; postMessage(answer: Answer, give?: Transferable[]): void };

const COVER: Record<string, string> = { wood: "#8edb74", grass: "#a6e58a", farmland: "#d3ec9e", sand: "#ffe9b4", ice: "#f6fbff", wetland: "#a4e0b4", rock: "#e0d9c8" };
const USE: Record<string, string> = {
  residential: "#d9edc3", suburb: "#d9edc3", neighbourhood: "#d9edc3", commercial: "#eee6cd", retail: "#f3e2cc", industrial: "#dfdfe2",
  school: "#efe7bd", university: "#efe7bd", college: "#efe7bd", hospital: "#f3dada", stadium: "#a6e58a", pitch: "#7fd468", playground: "#7fd468",
  cemetery: "#b2dfa0", railway: "#dcdce0", military: "#dcd8c2", quarry: "#ddd2bd",
};
const WATER = "#6fd3f0";

/** Each sort of road: how close you have to be to see it, how wide it is really, and the least it's drawn, in points. */
const ROADS: Array<[kind: string, from: number, metres: number, least: number, paint: string]> = [
  ["path", 14, 2.5, 1, "#e9dcb8"],
  ["track", 14, 4, 1, "#e9dcb8"],
  ["service", 14, 5, 1.2, "#ffffff"],
  ["minor", 12, 9, 1, "#ffffff"],
  ["tertiary", 10, 11, 1.2, "#ffffff"],
  ["secondary", 9, 13, 1.5, "#ffffff"],
  ["primary", 7, 14, 1.8, "#fff1a8"],
  ["trunk", 5, 15, 2, "#ffe07a"],
  ["motorway", 4, 18, 2.2, "#ffcb52"],
];

port.onmessage = async ({ data: { key, url, tile, dots } }) => {
  try {
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(`the map said ${answer.status}`);
    // Out at sea there's nothing in it at all.
    const file = new Uint8Array(await answer.arrayBuffer());
    const { picture, names } = draw(new VectorTile(new PbfReader(file)), tile, dots);
    port.postMessage({ key, picture, names }, [picture]);
  } catch {
    port.postMessage({ key, sorry: true });
  }
};

function draw({ layers }: VectorTile, [z, tx, ty]: Ask["tile"], dots: number): { picture: ImageBitmap; names: Name[] } {
  const canvas = new OffscreenCanvas(dots, dots);
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#b9ea9f";
  g.fillRect(0, 0, dots, dots);
  g.lineCap = g.lineJoin = "round";
  const share = dots / 512; // dots in a point
  const north = Math.PI * (1 - (2 * (ty + 0.5)) / 2 ** z);
  const metre = (dots * 2 ** z) / 40075017 / Math.cos(Math.atan(Math.sinh(north))); // dots in a metre

  const each = (name: string, act: (kind: string, feature: VectorTileFeature) => void) => {
    const layer = layers[name];
    for (let i = 0; i < (layer?.length ?? 0); i++) {
      const feature = layer!.feature(i);
      act(String(feature.properties.class ?? ""), feature);
    }
  };
  const trace = (feature: VectorTileFeature) => {
    const size = dots / feature.extent;
    for (const line of feature.loadGeometry()) line.forEach(({ x, y }, i) => (i ? g.lineTo(x * size, y * size) : g.moveTo(x * size, y * size)));
  };
  const fill = (paint: string | undefined, feature: VectorTileFeature) => {
    if (!paint || feature.type !== 3) return;
    g.fillStyle = paint;
    g.beginPath();
    trace(feature);
    g.fill("evenodd");
  };

  each("landcover", (kind, f) => fill(COVER[kind], f));
  each("landuse", (kind, f) => fill(USE[kind], f));
  each("park", (_, f) => fill(z < 9 ? undefined : "#8edb74", f));
  each("water", (_, f) => fill(WATER, f));
  g.strokeStyle = WATER;
  each("waterway", (kind, f) => {
    if (z < 9 || f.type !== 2) return;
    g.lineWidth = Math.max(share, metre * (kind === "river" ? 20 : 4));
    g.beginPath();
    trace(f);
    g.stroke();
  });
  each("aeroway", (_, f) => fill("#d5dae2", f));
  if (z > 13) each("building", (_, f) => fill("#e8ddc9", f));

  const roads = new Map<string, Path2D>();
  each("transportation", (kind, f) => {
    if (f.type !== 2 || f.properties.brunnel === "tunnel") return;
    const path = roads.get(kind) ?? new Path2D();
    roads.set(kind, path);
    const size = dots / f.extent;
    for (const line of f.loadGeometry()) line.forEach(({ x, y }, i) => (i ? path.lineTo(x * size, y * size) : path.moveTo(x * size, y * size)));
  });
  const rail = roads.get("rail");
  if (rail && z > 9) {
    g.strokeStyle = "#7c88a4";
    g.lineWidth = Math.max(share, metre * 3);
    g.stroke(rail);
  }
  for (const edge of [true, false])
    for (const [kind, from, metres, least, paint] of ROADS) {
      const path = roads.get(kind);
      if (!path || z < from) continue;
      g.strokeStyle = edge ? "#c3ccd8" : paint;
      g.lineWidth = Math.max(least * share, metres * metre) + (edge ? 1.4 * share : 0);
      g.stroke(path);
    }

  g.strokeStyle = "rgb(39 64 140 / 0.5)";
  each("boundary", (_, f) => {
    const level = Number(f.properties.admin_level);
    if (f.properties.maritime || level > 4) return;
    g.lineWidth = (level < 3 ? 1.8 : 1.1) * share;
    g.setLineDash(level < 3 ? [] : [5 * share, 5 * share]);
    g.beginPath();
    trace(f);
    g.stroke();
  });

  const names: Name[] = [];
  each("place", (kind, f) => {
    const { x, y } = f.loadGeometry()[0]![0]!;
    if (x < 0 || y < 0 || x >= f.extent || y >= f.extent) return; // next door has it too
    const name = f.properties["name:en"] ?? f.properties["name:latin"] ?? f.properties.name;
    if (name) names.push({ name: String(name), kind, rank: Number(f.properties.rank ?? 20), at: [(tx + x / f.extent) / 2 ** z, (ty + y / f.extent) / 2 ** z] });
  });
  return { picture: canvas.transferToImageBitmap(), names };
}
