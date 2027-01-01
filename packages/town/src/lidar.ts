import { Flat, inside } from "./geo";
import type { Facts, Point } from "./types";

export type ReturnSample = [east: number, north: number, height: number];
export interface ElevationIndex {
  version: number;
  centre: Point;
  credit: string;
  roofs: ReturnSample[];
  crowns: ReturnSample[];
}

// Local survey grids are 3 km square, centred on the extraction point.
// Store observations on Facts only. Racing still uses standard TownFiles.
export function withElevation(base: Facts, index: ElevationIndex, bytes: ArrayBuffer): Facts {
  if (index.version !== 1 || bytes.byteLength !== 601 * 601 * 5) throw new Error("Invalid elevation sheet");
  const sheet = new Flat(...index.centre);
  const town = new Flat(...base.where);
  const [ox, oy] = sheet.xy(town.lon, town.lat);
  if (Math.max(Math.abs(ox), Math.abs(oy)) > 1000) return base;
  const data = new DataView(bytes);
  const local = ([x, y, h]: ReturnSample): ReturnSample => [...town.xy(...sheet.lonlat(x, y)), h];
  const crowns = index.crowns.map(local).filter(([x,y]) => Math.abs(x)<900 && Math.abs(y)<900);
  const roofs = new Map<number, ReturnSample[]>();
  const key = (i: number, j: number) => i * 10000 + j;
  for (const point of index.roofs.map(local)) {
    const k = key(Math.floor(point[0]/30), Math.floor(point[1]/30));
    if (!roofs.has(k)) roofs.set(k, []);
    roofs.get(k)!.push(point);
  }
  const outlines = base.outlines.map(o => {
    if (!roofs.size || o.floors || o.pieces || o.height) return o;
    const xs = o.shape.map(p => p[0]), ys = o.shape.map(p => p[1]);
    const samples: number[] = [];
    const right = Math.floor(Math.max(...xs)/30), top = Math.floor(Math.max(...ys)/30);
    for (let i = Math.floor(Math.min(...xs)/30); i<=right; i++) {
      for (let j = Math.floor(Math.min(...ys)/30); j<=top; j++) {
        for (const [x,y,h] of roofs.get(key(i,j)) ?? []) if (inside(x,y,o.shape)) samples.push(h);
      }
    }
    if (samples.length < 4) return o;
    samples.sort((a,b) => a-b);
    return { ...o, height: samples[Math.floor(samples.length * 0.5)]! };
  });
  return {
    ...base, outlines, crowns, surveyedGround: true, credits: [...base.credits, index.credit],
    height(x,y) {
      const [a,b] = sheet.xy(...town.lonlat(x,y));
      const u = 300+a/5, v = 300+b/5;
      if (u<0 || u>=600 || v<0 || v>=600) return base.height(x,y);
      const i = Math.floor(u), j = Math.floor(v);
      let total = 0, weight = 0;
      for (const px of [i,i+1]) for (const py of [j,j+1]) {
        const offset = (py*601+px)*5;
        const w = (1-Math.abs(px-u))*(1-Math.abs(py-v))*data.getUint8(offset+4)/255;
        total += w*data.getInt32(offset,true)/100;
        weight += w;
      }
      return weight >= 1-1e-10 ? total : total + (1-weight)*base.height(x,y);
    },
  };
}
