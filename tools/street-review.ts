// Run with npx tsx tools/street-review.ts <town.json> [spacing in metres]
import { readFileSync } from "node:fs";
import { Road } from "@beagle/kart";
import { geo, type TownFile } from "@beagle/town";

const town: TownFile = JSON.parse(readFileSync(process.argv[2]!, "utf8"));
const road = new Road(town.course);
const flat = new geo.Flat(...town.where);
const step = Number(process.argv[3] ?? 50);
if (!Number.isFinite(step) || step < 1) throw new Error("Choose at least one metre between views");
console.log("distance_m,width_m,latitude,longitude,heading_deg,street_view");
for (let s = 0; s < road.length; s += step) {
  const { x, y, heading, width } = road.at(s);
  const [lon, lat] = flat.lonlat(x, y).map(v => v.toFixed(7));
  const bearing = ((90 - heading * 180 / Math.PI) % 360 + 360) % 360;
  const query = new URLSearchParams({ api: "1", map_action: "pano", viewpoint: lat + "," + lon, heading: bearing.toFixed(2), pitch: "-2", fov: "87" });
  console.log([s, width.toFixed(2), lat, lon, bearing.toFixed(2), "https://www.google.com/maps/@" + "?" + query].join(","));
}
