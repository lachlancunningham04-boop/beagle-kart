// Fetches what is known about a place, straight from the open data into the browser: streets and
// shops from OpenStreetMap, buildings and water from Overture, hills from Mapterhorn.

import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { PMTiles } from "pmtiles";
import { heart } from "./downtown";
import { Flat, area, inside, lonLatOf, tileAt } from "./geo";
import type { Area, Dot, Facts, Famous, Outline, Point, Way } from "./types";

/** The usual one, and one to try when that's busy. Both are free and have the whole world. */
const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"] as const;
const GOES = 6;
const SLOW = 30_000; // ms before giving up on an answer
const OVERTURE = "https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com";
const HILLS = "https://tiles.mapterhorn.com";
const SEARCH = "https://nominatim.openstreetmap.org/search";
const WIKIDATA = "https://query.wikidata.org/sparql";

export const REACH = 750; // metres of streets each way: enough for a lap anywhere near the middle
const LOOK = 1800; // how far off the shops may be from where the search puts the town
const VIEW = 1100; // metres of hills each way

export interface Found {
  name: string;
  long: string; // with its state and country
  where: [lat: number, lon: number];
  side?: number; // metres across, when somebody drew a square round the bit they want
}

/** Turns a picture file into its pixels. The browser and the tests each have their own way. */
export type Decode = (file: Uint8Array<ArrayBuffer>) => Promise<{ size: number; rgba: ArrayLike<number> }>;

/**
 * Names matching what somebody typed, in one country ("au") or anywhere. Ask once per search,
 * not per key: it is a shared service.
 */
export async function search(text: string, country = ""): Promise<Found[]> {
  const query = { q: text, format: "jsonv2", limit: "10", featureType: "settlement", ...(country ? { countrycodes: country } : {}) };
  const answer = await get(`${SEARCH}?${new URLSearchParams(query)}`);
  const list = (await answer.json()) as Array<{ name: string; display_name: string; addresstype: string; lat: string; lon: string }>;
  return list
    .filter((p) => !/county|state|region|district|municipality/.test(p.addresstype)) // too big to have a middle
    .slice(0, 6)
    .map((p) => ({ name: p.name, long: p.display_name, where: [Number(p.lat), Number(p.lon)] }));
}

async function get(url: string, init: RequestInit = {}): Promise<Response> {
  const answer = await fetch(url, init);
  if (!answer.ok) throw new Error(`${new URL(url).host} said ${answer.status}`);
  return answer;
}

interface Element {
  type: "node" | "way";
  lat?: number;
  lon?: number;
  nodes?: number[];
  geometry?: Array<{ lat: number; lon: number }>;
  tags?: Record<string, string>;
}

/** Asks one server then the other, since they turn people away for a moment when they are busy. */
export async function overpass(query: string): Promise<Element[]> {
  for (let go = 0; ; go++) {
    try {
      const body = new URLSearchParams({ data: `[out:json][timeout:25];${query}` });
      const answer = await get(OVERPASS[go % 2]!, { method: "POST", body, signal: AbortSignal.timeout(SLOW) });
      const { elements, remark = "" } = (await answer.json()) as { elements: Element[]; remark?: string };
      if (remark.includes("error")) throw new Error(remark); // it ran out of time, and only sent some of the town
      return elements;
    } catch (error) {
      if (go === GOES - 1) throw error;
      if (go % 2) await new Promise((done) => setTimeout(done, 1500 * go));
    }
  }
}

/**
 * The busiest spot nearby. A search gives the middle of the boundary, which for a small town
 * is often out in the bush.
 */
async function mainStreet([lat, lon]: Found["where"]): Promise<Found["where"]> {
  const near = `(around:${LOOK},${lat},${lon})`;
  const shops = await overpass(`(node${near}[shop];node${near}[amenity~"^(cafe|pub|restaurant|bank|fast_food|post_office|pharmacy|townhall|theatre|cinema|library|courthouse)$"];);out;`);
  const flat = new Flat(lat, lon);
  const [mx, my] = flat.lonlat(...heart(shops.map((n) => ({ tags: n.tags ?? {}, at: flat.xy(n.lon!, n.lat!) })), LOOK));
  return [my, mx];
}

const TAGS = [
  "highway", "junction", "tunnel", "bridge", "service", "access", "area", "surface", "crossing", "natural", "landuse", "leisure",
  "man_made", "waterway", "amenity", "shop", "tourism", "historic", "parking", "layer",
  "railway", "power", "office", "craft", "sport", "footway", "leaf_type", "intermittent", "width",
  "religion", "denomination", "gauge", "telecom", "lanes", "oneway", "traffic_calming", "foot", "indoor", "covered",
];

// The things a town runs on. Asked for by name, because the map also has every manhole cover.
const TRACKS = 'railway~"^(rail|light_rail|tram|narrow_gauge|preserved|disused|platform|station|halt|level_crossing)$"';
const PLANT = 'man_made~"^(silo|bunker_silo|storage_tank|water_tower|chimney|mast|tower|lighthouse|flagpole|pumping_station|water_works)$"';
const STONES = 'historic~"^(memorial|monument|cannon)$"';

async function streets(flat: Flat): Promise<{ ways: Way[]; dots: Dot[] }> {
  const near = `(around:${REACH},${flat.lat},${flat.lon})`;
  const ways = [
    "highway", 'natural~"^(coastline|beach|wood|scrub|tree_row)$"', "leisure", 'man_made~"^(pier|breakwater)$"', 'amenity~"^(parking|place_of_worship|school|fuel)$"',
    TRACKS, PLANT, STONES, 'waterway~"^(river|stream|drain|ditch|canal)$"', 'power~"^(line|minor_line|substation)$"', "shop", "office", "craft", "telecom=exchange",
    'amenity~"^(cinema|theatre)$"', "tourism=hotel",
  ];
  const nodes = [
    "natural=tree", "shop", "amenity", "tourism", 'highway~"^(crossing|bus_stop|traffic_signals|street_lamp|mini_roundabout|turning_circle|turning_loop)$"', "traffic_calming",
    TRACKS, PLANT, STONES, "office", "craft", "telecom=exchange", 'leisure~"^(picnic_table|playground|bandstand)$"',
  ];
  const found = await overpass(`(${ways.map((t) => `way${near}[${t}];`).join("")}${nodes.map((t) => `node${near}[${t}];`).join("")});out geom;`);
  // Only the tags the rules use come through. Streets keep their names, to tell the main ones by.
  // Shop names stay behind: nobody asked them.
  const tidy = (tags: Record<string, string> = {}) => Object.fromEntries((tags.highway ? [...TAGS, "name"] : TAGS).flatMap((k) => (tags[k] ? [[k, tags[k]]] : [])));
  return {
    ways: found.flatMap((e) =>
      e.type === "way" && e.geometry ? [{ tags: tidy(e.tags), nodes: e.nodes!, line: e.geometry.map((p) => flat.xy(p.lon, p.lat)) }] : [],
    ),
    dots: found.flatMap((e) => (e.type === "node" ? [{ tags: tidy(e.tags), at: flat.xy(e.lon!, e.lat!) }] : [])),
  };
}

/** Overture only keeps its last couple of releases, so ask which is the newest. */
async function release(): Promise<string> {
  const list = await (await get(`${OVERTURE}/?list-type=2&prefix=tiles/&delimiter=/`)).text();
  const names = [...list.matchAll(/<Prefix>tiles\/([^/<]+)\/<\/Prefix>/g)].map((m) => m[1]!).sort();
  if (!names.length) throw new Error("Overture has no map tiles up");
  return `${OVERTURE}/tiles/${names[names.length - 1]}`;
}

type Seen = (layer: string, props: Record<string, unknown>, rings: Point[][], type: number) => void;

/** Runs through everything within `reach` metres in one of Overture's big files. */
async function tiles(url: string, zoom: number, flat: Flat, reach: number, see: Seen): Promise<void> {
  const file = new PMTiles(url);
  await Promise.all(
    around(flat, zoom, reach).map(async ([tx, ty]) => {
      const tile = await file.getZxy(zoom, tx, ty);
      if (!tile) return;
      const { layers } = new VectorTile(new PbfReader(new Uint8Array(tile.data)));
      for (const [name, layer] of Object.entries(layers)) {
        for (let i = 0; i < layer.length; i++) {
          const thing = layer.feature(i);
          const rings = thing.loadGeometry().map((ring) =>
            ring.map((p): Point => flat.xy(...lonLatOf(zoom, tx + p.x / layer.extent, ty + p.y / layer.extent))),
          );
          see(name, thing.properties, rings, thing.type);
        }
      }
    }),
  );
}

function around(flat: Flat, zoom: number, reach: number): Point[] {
  const [west, south] = tileAt(zoom, ...flat.lonlat(-reach, -reach)).map(Math.floor) as Point;
  const [east, north] = tileAt(zoom, ...flat.lonlat(reach, reach)).map(Math.floor) as Point;
  const out: Point[] = [];
  for (let x = west; x <= east; x++) for (let y = north; y <= south; y++) out.push([x, y]);
  return out;
}

export function paintColor(value: unknown): string | undefined {
  if (typeof value !== "string") return;
  if (/^#[a-f0-9]{6}$/i.test(value)) return value.toLowerCase();
  if (/^#[a-f0-9]{3}$/i.test(value)) return value.toLowerCase().replace(/[a-f0-9]/g, "$&$&");
}

async function buildings(base: string, flat: Flat): Promise<Outline[]> {
  const out = new Map<string, Outline>();
  const pieces = new Map<string, Outline & { of: string }>();
  await tiles(`${base}/buildings.pmtiles`, 14, flat, REACH, (layer, props, rings, type) => {
    if (type !== 3 || props.is_underground) return;
    const shape = rings[0]!.slice(0, -1);
    const id = String(props.id);
    // One that sits across two tiles turns up in both, cut off at the edge: keep the bigger.
    const had = (layer === "building" ? out : pieces).get(id);
    if (shape.length < 3 || (had && Math.abs(area(had.shape)) >= Math.abs(area(shape)))) return;
    const outline = { shape, roofColor: paintColor(props.roof_color), facadeColor: paintColor(props.facade_color), kind: String(props.class ?? props.subtype ?? ""), height: Number(props.height ?? 0), floors: Number(props.num_floors ?? 0) };
    if (layer === "building") out.set(id, outline);
    else if (layer === "building_part") pieces.set(id, { ...outline, of: String(props.building_id) });
  });
  for (const { of, shape, height, floors } of pieces.values()) {
    const whole = out.get(of);
    if (whole) (whole.pieces ??= []).push({ shape, height, floors });
  }
  return [...out.values()].filter(({ shape }) => shape.some(([x, y]) => Math.hypot(x, y) < REACH));
}

/** Something you could stand and look at. The rest are suburbs, councils, tournaments and treaties signed there. */
const SIGHT = /\b(tower|building|skyscraper|high-rise|museum|gallery|library|cathedral|church|synagogue|mosque|temple|theatre|cinema|bridge|hotel|courthouse|prison|monument|memorial|statue|sculpture|fountain|park|garden|square|pier|wharf|jetty|dock|lighthouse|hospital|hall|market|shopping|arcade|stadium|swimming|house|mansion|castle|fort|post office|fire station|railway station|observation|attraction|theme park|landmark|heritage|zoo|aquarium|brewery|mill|cemetery|lookout|waterfall|hill|mountain)/i;

/** Places nearby that anybody has written about. A town does without if they can't be asked. */
async function famous(flat: Flat): Promise<Famous[]> {
  const query = `SELECT ?i ?name ?lat ?lon ?h ?f ?n (GROUP_CONCAT(DISTINCT ?tl; separator="|") AS ?t) WHERE {
    SERVICE wikibase:around { ?i wdt:P625 ?c. bd:serviceParam wikibase:center "Point(${flat.lon} ${flat.lat})"^^geo:wktLiteral; wikibase:radius "${REACH / 1000}". }
    ?i wikibase:sitelinks ?n; wdt:P31 ?ty; rdfs:label ?name. ?ty rdfs:label ?tl. FILTER(LANG(?tl) = "en" && LANG(?name) = "en")
    ?i p:P625/psv:P625 [wikibase:geoLatitude ?lat; wikibase:geoLongitude ?lon].
    OPTIONAL { ?i wdt:P2048 ?h } OPTIONAL { ?i wdt:P1101 ?f } MINUS { ?i wdt:P576 ?gone }
  } GROUP BY ?i ?name ?lat ?lon ?h ?f ?n ORDER BY DESC(?n) LIMIT 90`;
  try {
    const answer = await get(`${WIKIDATA}?${new URLSearchParams({ query, format: "json" })}`, { signal: AbortSignal.timeout(9000) });
    const { results } = (await answer.json()) as { results: { bindings: Array<Record<string, { value: string } | undefined>> } };
    const out = new Map<string, Famous>();
    for (const row of results.bindings) {
      const [of, name, kinds] = [row.i!.value, row.name!.value, row.t?.value ?? ""];
      const number = (key: string) => Number(row[key]?.value) || 0;
      if (out.has(of) || !SIGHT.test(kinds) || (/hotel/i.test(kinds) && !number("n"))) continue;
      out.set(of, { name: name.replace(/ \(.*\)$|, [^,]*$/, ""), at: flat.xy(number("lon"), number("lat")), height: number("h"), floors: number("f"), known: number("n") });
    }
    // The lookout on top of a tower is the same place as the tower.
    const all = [...out.values()].filter(({ at }) => Math.hypot(...at) < REACH);
    return all.filter(({ at }, i) => !all.slice(0, i).some((o) => Math.hypot(o.at[0] - at[0], o.at[1] - at[1]) < 60));
  } catch {
    return [];
  }
}

async function land(base: string, flat: Flat): Promise<Area[]> {
  const out: Area[] = [];
  await tiles(`${base}/base.pmtiles`, 13, flat, VIEW, (layer, props, rings, type) => {
    if (type !== 3 || !["water", "land", "land_use", "land_cover"].includes(layer)) return;
    // A tile lists every outside ring together, each with its holes behind it.
    let last: Area | null = null;
    // Plenty of outback rivers only have water in them after a storm.
    const kind = layer === "water" && props.is_intermittent ? "land:riverbed" : `${layer}:${props.class ?? props.subtype}`;
    const way = Math.sign(area(rings[0]!));
    for (const ring of rings) {
      if (last && Math.sign(area(ring)) !== way) last.rings.push(ring);
      else out.push((last = { kind, rings: [ring] }));
    }
  });
  return out;
}

/** Every metre of hill comes in pictures, with the height hidden in the colours. */
export async function hills(flat: Flat, decode: Decode): Promise<Pick<Facts, "height" | "coarse">> {
  const load = async (zoom: number) => {
    const held = new Map<string, { size: number; rgba: ArrayLike<number> }>();
    await Promise.all(
      around(flat, zoom, VIEW).map(async ([x, y]) => {
        const answer = await fetch(`${HILLS}/${zoom}/${x}/${y}.webp`);
        if (answer.ok) held.set(`${x} ${y}`, await decode(new Uint8Array(await answer.arrayBuffer())));
        else if (answer.status !== 404) throw new Error(`${new URL(HILLS).host} said ${answer.status}`);
      }),
    );
    return { zoom, held, whole: held.size === around(flat, zoom, VIEW).length };
  };
  // Lidar where there is some, the satellites' coarser map where there isn't.
  const fine = await load(14);
  const coarse = fine.whole ? null : await load(12);
  const maps = [fine, coarse].flatMap((map) => {
    const tile = map?.held.values().next().value;
    return map && tile ? [{ ...map, size: tile.size }] : [];
  });
  const first = maps[0];
  if (!first) throw new Error("No hills on the map there");
  return {
    coarse: (40075017 * Math.cos((flat.lat * Math.PI) / 180)) / 2 ** first.zoom / first.size,
    height(x, y) {
      const ll = flat.lonlat(x, y);
      let sum = 0;
      let weight = 0;
      for (const { zoom, held, size } of maps) {
        const [tx, ty] = tileAt(zoom, ...ll);
        const u = tx * size - 0.5, v = ty * size - 0.5;
        const i = Math.floor(u), j = Math.floor(v);
        // Only fill the missing share of the bilinear sample from lower resolution.
        const remaining = 1 - weight;
        for (const px of [i, i + 1]) for (const py of [j, j + 1]) {
          const tile = held.get(`${Math.floor(px / size)} ${Math.floor(py / size)}`);
          if (!tile) continue;
          const k = ((py % size) * size + px % size) * 4;
          const w = remaining * (1 - Math.abs(px - u)) * (1 - Math.abs(py - v));
          sum += w * (tile.rgba[k]! * 256 + tile.rgba[k + 1]! + tile.rgba[k + 2]! / 256 - 32768);
          weight += w;
        }
        if (weight >= 1 - 1e-10) break;
      }
      if (!weight) throw new Error("Missing elevation data inside the town");
      return sum / weight;
    },
  };
}

/** Everything about a place, in one go. `tell` hears what is still to come. */
export async function gather(place: Pick<Found, "name" | "where" | "side">, decode: Decode, tell: (step: string) => void = () => {}): Promise<Facts> {
  if (!place.side) tell("Finding the main street");
  const [where, base] = await Promise.all([place.side ? place.where : mainStreet(place.where), release()]);
  const flat = new Flat(...where);
  tell("Fetching streets, buildings and hills");
  const [{ ways, dots }, outlines, areas, high, known] = await Promise.all([streets(flat), buildings(base, flat), land(base, flat), hills(flat, decode), famous(flat)]);
  // They often know how tall something is when the map doesn't.
  for (const { at, height, floors } of known) {
    const here = height || floors ? outlines.find((o) => !o.height && !o.floors && !o.pieces && inside(...at, o.shape)) : null;
    if (here) [here.height, here.floors] = [height, floors];
  }
  return {
    name: place.name,
    where,
    ...(place.side ? { side: place.side } : {}),
    ways,
    dots,
    areas,
    outlines,
    famous: known,
    ...high,
    credits: ["© OpenStreetMap contributors", "Overture Maps Foundation", "Terrain: Mapterhorn", ...(known.length ? ["Places: Wikidata"] : []), "Climate: NASA POWER"],
  };
}
