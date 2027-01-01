import { geo, withElevation, type Facts, type ElevationIndex } from "@beagle/town";

// Keep heavy survey data out of the initial game download. Vite hashes both files.
const files = import.meta.glob<string>("../lidar/*/ground.bin", { query: "?url", import: "default", eager: true });
const metadata = import.meta.glob<ElevationIndex>("../lidar/*/index.json", { import: "default" });
const centres = import.meta.glob<[number,number]>("../lidar/*/centre.json", { eager: true, import: "default" });

export async function localTerrain(facts: Facts, step: (s: string) => void): Promise<Facts> {
  const flat = new geo.Flat(...facts.where);
  let nearest = 1000;
  let selected = "";
  for (const [key, [lat,lon]] of Object.entries(centres)) {
    const distance = Math.hypot(...flat.xy(lon,lat));
    if (distance < nearest) {
      nearest = distance;
      selected = key.replace("centre.json", "index.json");
    }
  }
  const url = files[selected.replace("index.json", "ground.bin")];
  if (!url) return facts;
  step("Fitting the local elevation survey");
  try {
    const [index, response] = await Promise.all([metadata[selected]!(), fetch(url, { signal: AbortSignal.timeout(8000) })]);
    if (!response.ok) throw new Error("Survey unavailable");
    return withElevation(facts,index,await response.arrayBuffer());
  } catch (error) {
    console.warn("Using regular terrain",error);
    return facts;
  }
}
