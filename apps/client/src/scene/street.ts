// The road itself and everything bolted to it: paint, kerbs, fences and the start line.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Road, Way } from "@beagle/kart";
import type { Bump, Surface, TownFile } from "@beagle/town";
import { dimmed } from "./hours";
import { coast, type Look } from "./looks";
import { Ball, Drum } from "./lowpoly";
import { paved } from "./grain";
import { BUMPS, ground, hop, rise } from "./relief";
import { PAINT, brush, paintedTexture, ribbon, seeded, skirting, toWorld, type Batch } from "./kit";
import { LONG, PANELS, type Beside, type Rail, type Sides } from "./trackside";
import { outdoors } from "./weather";

export const halfWidth = (road: Road) => (s: number) => road.at(s).width / 2;

/** Whether there is water just over the fence: 1 is the left hand side and -1 the right. */
export type Bay = (s: number, side: 1 | -1) => boolean;

/** One tile of road, 12 m long: on asphalt that is a 3 m dash and a 9 m gap. */
function surface(of: Surface, lanes: number, { tar, paints }: Look): THREE.Texture {
  const [WIDE, HIGH] = [256, 512];
  return paintedTexture(WIDE, HIGH, (g) => {
    const random = seeded(19);
    const wear = (paint: string) => {
      g.fillStyle = paint;
      // Tyres, fading out to both sides.
      for (const x of [64, 103, 155, 194]) for (const r of [12, 8, 4]) g.fillRect(x - r, 0, r * 2, HIGH);
    };
    /** Whatever is on the ground next to the road, blown over the edges of it. */
    const dusty = (paint: string) => {
      for (let i = 0; i < 260; i++) {
        const out = random() ** 2 * 46;
        g.fillStyle = `${paint}${out < 12 ? "38" : "18"}`;
        const [x, y, r] = [i % 2 ? out : WIDE - out, random() * HIGH, 4 + random() * 12];
        for (const wrap of [-HIGH, 0, HIGH]) {
          g.beginPath();
          g.ellipse(x, y + wrap, r * 0.5, r * 1.6, 0, 0, 7);
          g.fill();
        }
      }
    };
    const edges = () => {
      g.fillRect(8, 0, 5, HIGH);
      g.fillRect(243, 0, 5, HIGH);
    };
    if (of === "setts") {
      // Rows of little stones, every other row half a stone along.
      g.fillStyle = shaded(paints.setts, -0.22);
      g.fillRect(0, 0, WIDE, HIGH);
      for (let row = 0; row < 32; row++) {
        for (let i = -1; i < 11; i++) {
          g.fillStyle = shaded(paints.setts, (random() - 0.5) * 0.2);
          g.beginPath();
          g.roundRect(((i + (row % 2) / 2) * WIDE) / 10 + 1.5, row * 16 + 1.5, WIDE / 10 - 3, 13, 4);
          g.fill();
        }
      }
      wear("rgba(70,70,90,.03)");
      return;
    }
    if (of === "dirt") {
      g.fillStyle = paints.dirt;
      g.fillRect(0, 0, WIDE, HIGH);
      brush(g, WIDE, HIGH, 240, [0.1, -0.08, 0.16, -0.13].map((by) => shaded(paints.dirt, by)), 0.1, 3);
      ruts(g, WIDE, HIGH, paints.dirt, random);
      return;
    }
    if (of === "sand") {
      beach(g, WIDE, HIGH, paints.sand, random);
      return;
    }
    const base = of === "concrete" ? paints.concrete : tar.base;
    g.fillStyle = base;
    g.fillRect(0, 0, WIDE, HIGH);
    brush(g, WIDE, HIGH, 240, of === "concrete" ? [0.05, -0.04, 0.08, -0.06].map((by) => shaded(base, by)) : tar.dabs, 0.07, 3);
    wear("rgba(70,80,120,.045)");
    if (of === "concrete") {
      // It is poured a slab at a time, and the edges of each one get grubby.
      const grubby = (x: number, y: number, w: number, h: number, across: boolean) => {
        const fade = across ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h);
        fade.addColorStop(0, "rgba(64,52,70,0)");
        fade.addColorStop(0.5, "rgba(64,52,70,.2)");
        fade.addColorStop(1, "rgba(64,52,70,0)");
        g.fillStyle = fade;
        g.fillRect(x, y, w, h);
      };
      for (const y of [1, 172, 342, 513]) grubby(0, y - 22, WIDE, 44, false);
      grubby(114, 0, 28, HIGH, true);
      g.fillStyle = shaded(base, -0.42);
      for (const y of [0, 171, 341]) g.fillRect(0, y, WIDE, 3);
      g.fillRect(127, 0, 2, HIGH);
    } else if (lanes > 1) {
      g.fillStyle = PAINT.line;
      const thin = lanes > 2 ? 5 : 8; // the picture is stretched over a wider road
      for (let i = 1; i < lanes; i++) {
        const x = 10 + (236 * i) / lanes;
        if (lanes > 2 && i * 2 === lanes) {
          g.fillRect(x - 6, 0, 4, HIGH); // two lines down the middle of a big road
          g.fillRect(x + 2, 0, 4, HIGH);
          continue;
        }
        g.beginPath();
        g.roundRect(x - thin / 2, 2, thin, 124, thin / 2);
        g.fill();
      }
    }
    // The gutter, tucked in under the kerb.
    for (const [from, to] of [[0, 30], [WIDE, WIDE - 30]] as const) {
      const gutter = g.createLinearGradient(from, 0, to, 0);
      gutter.addColorStop(0, "rgba(34,34,66,.4)");
      gutter.addColorStop(1, "rgba(30,30,66,0)");
      g.fillStyle = gutter;
      g.fillRect(Math.min(from, to), 0, 30, HIGH);
    }
    if (!lanes) return; // nobody paints lines on a footpath
    g.fillStyle = PAINT.line;
    edges();
    if (tar.dust) dusty(tar.dust);
  });
}

/** Two deep wheel ruts that wander about a bit, and the loose stones they've been throwing out. */
function ruts(g: CanvasRenderingContext2D, wide: number, high: number, dirt: string, random: () => number): void {
  g.lineCap = "round";
  for (const [x, w, paint] of [[84, 34, "2e"], [172, 34, "2e"], [80, 15, "4a"], [176, 15, "4a"], [128, 12, "1c"]] as const) {
    g.strokeStyle = `${shaded(dirt, -0.3)}${paint}`;
    g.lineWidth = w;
    g.beginPath();
    // Once round the wave in one tile, so the next one carries on from it.
    for (let y = -20; y <= high + 20; y += 8) g.lineTo(x + Math.sin((y / high) * Math.PI * 2 + x) * 7, y);
    g.stroke();
  }
  for (let i = 0; i < 150; i++) {
    const [x, y, r] = [random() * wide, random() * high, 1 + random() * 2.4];
    g.fillStyle = shaded(dirt, -0.28);
    g.fillRect(x, y + r, r * 1.6, r * 0.8);
    g.fillStyle = shaded(dirt, 0.32);
    g.fillRect(x, y, r * 1.6, r);
  }
}

/** Hard wet sand: ripples left by the tide, and tyre tracks all over the place, because there's room. */
function beach(g: CanvasRenderingContext2D, wide: number, high: number, sand: string, random: () => number): void {
  const wet = damp(sand);
  g.fillStyle = wet;
  g.fillRect(0, 0, wide, high);
  brush(g, wide, high, 200, [0.16, -0.05, 0.24, -0.09].map((by) => shaded(wet, by)), 0.1, 3);
  g.lineCap = "round";
  for (let i = 0; i < 88; i++) {
    const [x, y, long] = [random() * wide, (i / 88) * high, 16 + random() * 34];
    for (const [paint, down] of [[shaded(wet, -0.16), 0], [shaded(wet, 0.42), 2.5]] as const) {
      g.strokeStyle = `${paint}80`;
      g.lineWidth = 2;
      g.beginPath();
      for (let k = -long; k <= long; k += 6) g.lineTo(x + k, y + down + Math.sin((x + k) * 0.09) * 3 + (k * k) / 420);
      g.stroke();
    }
  }
  for (const [x, w, sway, paint] of [[70, 22, 10, "24"], [146, 22, 10, "24"], [112, 18, 16, "1e"], [196, 18, 13, "1e"], [73, 9, 10, "3c"], [149, 9, 10, "3c"], [112, 7, 16, "30"], [196, 7, 13, "30"]] as const) {
    g.strokeStyle = `${shaded(sand, -0.42)}${paint}`;
    g.lineWidth = w;
    g.beginPath();
    for (let y = -20; y <= high + 20; y += 8) g.lineTo(x + Math.sin((y / high) * Math.PI * 2 + sway) * sway, y);
    g.stroke();
  }
  // Shell grit.
  for (let i = 0; i < 90; i++) {
    g.fillStyle = i % 3 ? shaded(sand, 0.7) : shaded(sand, -0.4);
    g.fillRect(random() * wide, random() * high, 2.4, 1.6);
  }
}

/** What's beside a road with no fence: bare dirt next to it, coming to bits as it gets out into the grass. Or the loose sand on a beach. */
function rough({ paints }: Look, sandy: boolean): THREE.Texture {
  const bare = sandy ? blend(paints.sand, "#dba85c", 0.16) : paints.dirt;
  const [WIDE, HIGH] = [128, 256];
  return paintedTexture(WIDE, HIGH, (g) => {
    const random = seeded(41);
    const sheet = document.createElement("canvas");
    [sheet.width, sheet.height] = [WIDE, HIGH];
    const d = sheet.getContext("2d")!;
    d.fillStyle = bare;
    d.fillRect(0, 0, WIDE, HIGH);
    brush(d, WIDE, HIGH, 110, [0.1, -0.08, 0.16, -0.16].map((by) => shaded(bare, by)), 0.12, 3);
    // Bites out of it, small near the road and all of it by the far side.
    d.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 520; i++) {
      const out = random() ** 0.55;
      const r = 2 + out * out * 15 * random();
      const y = random() * HIGH;
      for (const wrap of [-HIGH, 0, HIGH]) {
        d.beginPath();
        d.ellipse(34 + out * (WIDE - 34) + r, y + wrap, r, r * (1 + random()), 0, 0, 7);
        d.fill();
      }
    }
    d.fillRect(WIDE - 5, 0, 5, HIGH);
    g.drawImage(sheet, 0, 0);
    if (sandy) return;
    // Tufts hanging on in it.
    for (let i = 0; i < 46; i++) {
      const [x, y] = [30 + random() * 70, random() * (HIGH - 12)];
      for (const [k, paint] of [paints.scrub, paints.park, paints.dry].entries()) {
        g.fillStyle = paint;
        g.fillRect(x + k * 3 - 3, y + (k % 2) * 2, 2, 7);
      }
    }
  });
}

const sortOf = (of: Surface) => (of === "asphalt" || of === "concrete" ? of : "other");

const blend = (one: string, other: string, by: number) => `#${new THREE.Color(one).lerp(new THREE.Color(other), by).getHexString()}`;

/** Sand the tide's been over: browner, not greyer. */
const damp = (sand: string) => blend(sand, "#d09a4e", 0.42);

/** A colour made lighter, or darker below 0. */
function shaded(paint: string, by: number): string {
  return `#${new THREE.Color(paint).lerp(new THREE.Color(by > 0 ? "#ffffff" : "#40343c"), Math.abs(by)).getHexString()}`;
}

/** Another way round, with what's along it. */
export interface Branch {
  way: Way;
  beside: Sides;
  corners: number[];
}

/** The road, its kerbs and its verges, and the same down every fork that isn't underground. */
export function tarmac(road: Road, corners: number[], beside: Sides, look: Look = coast, [bright, light]: readonly [string, string] = [PAINT.red, PAINT.white], patches: TownFile["surfaces"] = [], counts: TownFile["lanes"] = [], bumps: TownFile["bumps"] = [], branches: Branch[] = []): THREE.Mesh[] {
  const half = halfWidth(road);
  const end = road.length;
  const whole = (metres: number) => end / Math.round(end / metres); // so nothing jumps at the join
  const parts = branches.map((b) => ({ ...b, open: b.way.kind === "street" ? [[0, b.way.road.length] as const] : [[0, b.way.apart[0]] as const, [b.way.apart[1], b.way.road.length] as const] }));
  const receive = (geo: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = new THREE.Mesh(geo, material);
    mesh.receiveShadow = true;
    return mesh;
  };
  const on = <T>(list: Array<[number, number, T]>, s: number) => list.find(([from, to]) => s >= from && s < to)?.[2];
  const lying = (s: number) => {
    const of = on(patches, s) ?? "asphalt";
    return `${of} ${on(counts, s) ?? 2}`;
  };
  const bumpy = (s: number) => bumps.some(([at]) => Math.abs(road.between(at, road.wrap(s + 0.5))) < 5);
  const lengths = new Map<string, THREE.BufferGeometry[]>();
  for (const [a, b, of] of stretches(end, lying)) {
    for (const [from, to, rough] of stretches(b - a, (s) => bumpy(a + s))) {
      const edge = (side: 1 | -1) => (s: number) => ({ lateral: side * half(s), up: hop(s) });
      const piece = ribbon(road, a + from, a + to, edge(1), edge(-1), whole(12), rough ? 0.35 : 1.5);
      lengths.set(of, [...(lengths.get(of) ?? []), piece]);
    }
  }
  for (const { way: { road: other }, open } of parts) {
    for (const [from, to] of open) {
      const edge = (side: 1 | -1) => (s: number) => {
        const { x, y } = other.edge(s, side, 0);
        return { lateral: (side * other.at(s).width) / 2, up: Math.max(-0.045, ground(x, y) + 0.05 - rise(s, other)) }; // just under the lap where they overlap
      };
      const of = `asphalt ${other.at((from + to) / 2).width > 6.5 ? 2 : 1}`;
      lengths.set(of, [...(lengths.get(of) ?? []), ribbon(other, from, to, edge(1), edge(-1), 12)]);
    }
  }
  const out: THREE.Mesh[] = [...lengths].map(([key, pieces]) => {
    const [of, lanes] = key.split(" ") as [Surface, string];
    return receive(mergeGeometries(pieces), outdoors(paved(new THREE.MeshLambertMaterial({ map: surface(of, Number(lanes), look) }), sortOf(of), true), 1));
  });
  if (road.rings.length) out.push(...circles(road, look, (s) => on(patches, s) ?? "asphalt"));
  // Between the kerb and past the fence: pavers outside the shops, boardwalk along the bay, a strip of
  // grass and a footpath past people's houses, and gravel out where there's nothing.
  const pavers = new THREE.MeshLambertMaterial({
    map: paintedTexture(64, 128, (g) => {
      for (let j = 0; j < 4; j++) {
        for (let i = 0; i < 2; i++) {
          g.fillStyle = look.verge[0];
          g.fillRect(i * 32, j * 32, 32, 32);
          g.fillStyle = look.verge[(i + j) % 2 ? 1 : 2]!;
          g.beginPath();
          g.roundRect(i * 32 + 1.5, j * 32 + 1.5, 29, 29, 5);
          g.fill();
          g.fillStyle = "rgba(255,255,255,.4)";
          g.fillRect(i * 32 + 6, j * 32 + 5, 19, 3);
        }
      }
    }),
  });
  const boards = new THREE.MeshLambertMaterial({
    map: paintedTexture(64, 128, (g) => {
      const random = seeded(23);
      for (let j = 0; j < 8; j++) {
        g.fillStyle = ["#f3c48c", "#e8b57b", "#f7cd99", "#e2ac72"][j % 4]!;
        g.fillRect(0, j * 16, 64, 16);
        g.fillStyle = "rgba(150,95,50,.25)";
        for (let i = 0; i < 7; i++) g.fillRect(random() * 40, j * 16 + 4 + random() * 10, 10 + random() * 24, 1);
        g.fillStyle = "#9c6840";
        g.fillRect(0, j * 16, 64, 2);
        g.fillStyle = "rgba(255,244,220,.7)"; // the corner of the board, worn smooth
        g.fillRect(0, j * 16 + 2, 64, 1.5);
      }
    }),
  });
  // Both of these start at the kerb on the left of the picture.
  const footpath = new THREE.MeshLambertMaterial({
    map: paintedTexture(128, 128, (g) => {
      const random = seeded(29);
      const { park, scrub, slab } = look.paints;
      g.fillStyle = park;
      g.fillRect(0, 0, 128, 128);
      brush(g, 128, 128, 60, [0.12, -0.08, 0.2, -0.12].map((by) => shaded(park, by)), 0.2, 3);
      for (let i = 0; i < 70; i++) {
        g.fillStyle = i % 3 ? shaded(park, 0.25) : scrub;
        g.fillRect(random() * 66, random() * 122, 1.5, 5);
      }
      g.fillStyle = slab;
      g.fillRect(64, 0, 64, 128);
      for (let i = 0; i < 90; i++) {
        g.fillStyle = shaded(slab, i % 2 ? 0.3 : -0.12);
        g.fillRect(66 + random() * 60, random() * 126, 2, 1.5);
      }
      g.fillStyle = shaded(slab, -0.35);
      for (const y of [0, 64]) g.fillRect(64, y, 64, 2);
      g.fillRect(63, 0, 2.5, 128);
    }),
  });
  const gravel = new THREE.MeshLambertMaterial({
    map: paintedTexture(128, 128, (g) => {
      const random = seeded(31);
      const { dirt, park, scrub, dry } = look.paints;
      g.fillStyle = dirt;
      g.fillRect(0, 0, 128, 128);
      brush(g, 128, 128, 80, [0.12, -0.1, 0.2, -0.16].map((by) => shaded(dirt, by)), 0.2, 3);
      for (let i = 0; i < 150; i++) {
        g.fillStyle = shaded(dirt, i % 2 ? 0.4 : -0.3);
        g.fillRect(random() * 126, random() * 126, 2.5, 2);
      }
      // Weeds, more of them the further from the road.
      for (let i = 0; i < 190; i++) {
        g.fillStyle = [park, dry, scrub][i % 3]!;
        g.fillRect(127 - random() ** 1.8 * 120, random() * 120, 2, 7);
      }
    }),
  });
  // Kerbs are cast a length at a time, darker in the joints and along both edges.
  const plain = new THREE.MeshLambertMaterial({
    map: paintedTexture(32, 128, (g) => {
      g.fillStyle = look.kerb;
      g.fillRect(0, 0, 32, 128);
      const fade = (x: number, y: number, dx: number, dy: number, w: number, h: number, dark: number) => {
        const to = g.createLinearGradient(x, y, x + dx, y + dy);
        to.addColorStop(0, `rgba(84,78,104,${dark})`);
        to.addColorStop(1, "rgba(84,78,104,0)");
        g.fillStyle = to;
        g.fillRect(Math.min(x, x + dx), Math.min(y, y + dy), w, h);
      };
      fade(0, 0, 9, 0, 9, 128, 0.26);
      fade(32, 0, -9, 0, 9, 128, 0.26);
      fade(0, 0, 0, 12, 32, 12, 0.3);
      fade(0, 128, 0, -12, 32, 12, 0.3);
      g.fillStyle = "rgba(70,64,90,.6)";
      g.fillRect(0, 0, 32, 2);
    }),
  });
  const stripes = new THREE.MeshLambertMaterial({
    map: paintedTexture(8, 64, (g) => {
      g.fillStyle = bright;
      g.fillRect(0, 0, 8, 32);
      g.fillStyle = light;
      g.fillRect(0, 32, 8, 32);
    }),
  });
  const strips = new Map<THREE.Material, THREE.BufferGeometry[]>([[plain, []], [stripes, []], [pavers, []], [boards, []], [footpath, []], [gravel, []]]);
  const bendy = (s: number) => corners.some((c) => Math.abs(road.between(c, s)) < 26) || road.rings.some((r) => Math.abs(road.between(r.from + r.span / 2, s)) < r.span / 2 + 6);
  const wild = (s: number) => road.isSoft(s);
  for (const sandy of [false, true]) {
    const spread: THREE.BufferGeometry[] = [];
    for (const [a, b] of stretches(end, (s) => wild(s) && (on(patches, s) === "sand") === sandy).filter(([, , is]) => is)) {
      for (const [from, to, lumpy] of stretches(b - a, (s) => bumpy(a + s))) {
        // The near side is under the edge of the road, so it's never a straight line.
        for (const side of [1, -1] as const) spread.push(skirting(road, side, a + from, a + to, [-0.7, (s) => hop(s) + 0.03], [2.6, 0.03], 9, lumpy ? 0.35 : 1.5));
      }
    }
    if (spread.length) {
      // Both sides have the road at the same edge of the picture.
      const [near, far] = [mergeGeometries(spread.filter((_, i) => i % 2 === 0)), mergeGeometries(spread.filter((_, i) => i % 2))];
      mirrored(near);
      const lift = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 };
      out.push(receive(mergeGeometries([near, far]), outdoors(paved(new THREE.MeshLambertMaterial({ map: rough(look, sandy), ...lift }), "other"), 0.8)));
    }
  }
  const under: Record<Beside, THREE.Material> = { water: boards, shops: pavers, homes: footpath, bush: gravel, open: gravel };
  const kerbing = (on: Road, side: 1 | -1, beside: Sides, tight: (s: number) => boolean, bare: (s: number) => boolean) => {
    const strip = (a: number, b: number, from: [number, number], to: [number, number], repeat: number, step: number) => skirting(on, side, a, b, from, to, repeat, step);
    /** Only where there's a kerb, so not across the way into a fork. `at` is how far out to look. */
    const kerbed = <T>(at: number, test: (s: number) => T) =>
      stretches(on.length, (s) => {
        const p = on.edge(s, side, at);
        return bare(s) || on.opens(p.x, p.y, s) ? null : test(s);
      }).filter((each): each is [number, number, T] => each[2] !== null);
    for (const [a, b, striped] of kerbed(0.3, tight)) {
      strips.get(striped ? stripes : plain)!.push(strip(a, b, [0, 0.01], [0.55, 0.16], 2.4, striped ? 0.6 : 1.5));
    }
    for (const [a, b, what] of kerbed(1.3, (s) => beside(s, side))) {
      const [laid, rim] = [strip(a, b, [0.5, 0.02], [2.6, 0.02], 3.2, 1.5), strip(a, b, [2.6, 0.02], [2.75, -0.8], 3.2, 1.5)]; // the second goes down to the ground
      if (side > 0) for (const geo of [laid, rim]) mirrored(geo);
      strips.get(under[what])!.push(laid);
      strips.get(what === "water" ? boards : plain)!.push(rim);
    }
  };
  for (const side of [1, -1] as const) {
    kerbing(road, side, beside, bendy, wild);
    for (const { way, beside, corners, open } of parts) kerbing(way.road, side, beside, (s) => corners.some((c) => Math.abs(c - s) < 20), (s) => !open.some(([from, to]) => s >= from && s <= to));
  }
  for (const [material, parts] of strips) if (parts.length) out.push(receive(mergeGeometries(parts), outdoors(paved(material, material === boards ? "other" : "concrete"), 0.5)));
  return out;
}

/** Turns the picture on a strip round, left for right. */
function mirrored(geo: THREE.BufferGeometry): void {
  const uv = geo.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
}

/** The roundabouts: one big ring of tarmac each, laid over the street, with a gap in its paint where you can get out. */
function circles(road: Road, look: Look, of: (s: number) => Surface): THREE.Mesh[] {
  const lift = { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 };
  const [tar, white] = [new Map<Surface, THREE.BufferGeometry[]>(), [] as THREE.BufferGeometry[]];
  for (const ring of road.rings) {
    const { x, y, island, outer, from, span, start, turn } = ring;
    const up = rise(from + span / 2);
    const arc = (a: number, b: number, first: number, round: number) => new THREE.RingGeometry(a, b, Math.max(1, Math.ceil(Math.abs(round) * 9)), 1, Math.min(first, first + round), Math.abs(round)).toNonIndexed();
    const lay = (geo: THREE.BufferGeometry, high: number) => geo.rotateX(-Math.PI / 2).translate(x, up + high, -y);
    const disc = arc(island - 0.4, outer, 0, Math.PI * 2);
    // Bend the picture of a road round it, so the tyre marks go round too.
    const [at, uv] = [disc.getAttribute("position"), disc.getAttribute("uv")];
    const tiles = Math.round((Math.PI * (island + outer)) / 12);
    for (let i = 0; i < at.count; i += 6) {
      const middle = Math.atan2(at.getY(i + 1) + at.getY(i + 2), at.getX(i + 1) + at.getX(i + 2));
      for (let k = i; k < i + 6; k++) {
        const off = Math.atan2(at.getY(k), at.getX(k)) - middle;
        const angle = middle + Math.atan2(Math.sin(off), Math.cos(off));
        uv.setXY(k, Math.hypot(at.getX(k), at.getY(k)) > (island + outer) / 2 ? 1 : 0, (angle / (Math.PI * 2)) * tiles);
      }
    }
    const what = of(road.wrap(from));
    tar.set(what, [...(tar.get(what) ?? []), lay(disc, 0.02)]);

    const paint = (geo: THREE.BufferGeometry) => void white.push(lay(geo, 0.035));
    paint(arc(island + 0.35, island + 0.52, 0, Math.PI * 2));
    const kerbs = road.kerbs(ring);
    for (const [first, round] of kerbs) if (round) paint(arc(outer - 0.52, outer - 0.35, first, round));
    // Dashes across the two ways out.
    const [[a, along], [b, back]] = kerbs as [[number, number], [number, number]];
    for (const [one, other] of [[a, b], [a + along, b + back]] as const) {
      const wide = Math.atan2(Math.sin(other - one), Math.cos(other - one));
      const count = Math.max(1, Math.round((Math.abs(wide) * outer) / 1.3));
      for (let i = 0; i < count; i++) paint(arc(outer - 0.6, outer - 0.25, one + (wide * (i + 0.25)) / count, (wide * 0.5) / count));
    }
    // And an arrow each way as you come in: take your pick.
    const ride = (island + outer) / 2;
    for (const way of [1, -1]) {
      const [tail, tip] = [start + way * turn * 0.16, start + way * turn * 0.42];
      paint(arc(ride - 0.16, ride + 0.16, tail, way * turn * 0.26));
      const head = [[ride - 0.6, tip], [ride + 0.6, tip], [ride, tip + way * turn * 0.14]].map(([r, t]) => [Math.cos(t!) * r!, Math.sin(t!) * r!, 0]);
      if (way * turn < 0) head.reverse();
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(head.flat(), 3));
      geo.setAttribute("normal", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 2));
      paint(geo);
    }
  }
  const mesh = (pieces: THREE.BufferGeometry[], material: THREE.Material) => {
    const made = new THREE.Mesh(mergeGeometries(pieces), material);
    made.receiveShadow = true;
    return made;
  };
  return [
    ...[...tar].map(([what, pieces]) => mesh(pieces, outdoors(paved(new THREE.MeshLambertMaterial({ map: surface(what, 0, look), ...lift }), sortOf(what), true), 1))),
    mesh(white, outdoors(new THREE.MeshLambertMaterial({ color: PAINT.line, ...lift, polygonOffsetUnits: -5 }), 1)),
  ];
}

/** Cuts the lap into runs where `test` gives the same answer. */
function stretches<T>(end: number, test: (s: number) => T): Array<[number, number, T]> {
  const out: Array<[number, number, T]> = [];
  let from = 0;
  for (let s = 1; s <= end; s++) {
    const now = test(s - 1);
    if (s + 1 <= end && test(s) === now) continue;
    const to = s + 1 > end ? end : s;
    out.push([from, to, now]);
    from = to;
    if (to === end) break;
  }
  return out;
}

/** The chequered line and the grid boxes, just above the tarmac. */
export function roadPaint(road: Road, startLine: number): THREE.Group {
  const half = halfWidth(road);
  const group = new THREE.Group();
  const paint = (geo: THREE.BufferGeometry, map: THREE.Texture | null = null) => {
    const material = new THREE.MeshLambertMaterial({
      color: map ? "#ffffff" : PAINT.line,
      map,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const mesh = new THREE.Mesh(geo, material);
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  const checks = paintedTexture(256, 64, (g) => {
    for (let i = 0; i < 12; i++) {
      for (let j = 0; j < 3; j++) {
        g.fillStyle = (i + j) % 2 ? "#3b4668" : PAINT.line;
        g.fillRect((i * 256) / 12, (j * 64) / 3, 22, 22);
      }
    }
  });
  const edge = (side: 1 | -1) => (s: number) => ({ lateral: side * (half(s) - 0.5), up: 0.03 });
  const { closed, gates } = road.course;
  for (const at of closed ? [startLine] : [startLine, gates[gates.length - 1]!]) {
    const flag = ribbon(road, at, at + 2.4, edge(1), edge(-1), 1, 1);
    const uv = flag.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) - at) / 2.4);
    paint(flag, checks);
  }
  const boxes = road.course.grid.flatMap(([x, y]) => {
    const { s, lateral } = road.locate(x, y);
    const line = (from: number, to: number, a: number, b: number) =>
      ribbon(road, s + from, s + to, () => ({ lateral: lateral + a, up: 0.03 }), () => ({ lateral: lateral + b, up: 0.03 }));
    return [line(1.55, 1.75, 1.2, -1.2), line(0.5, 1.6, 1.2, 1.02), line(0.5, 1.6, -1.02, -1.2)];
  });
  paint(mergeGeometries(boxes));
  return group;
}

const BRICK = "#d9785f";

/** What's painted on the speed humps and crossings, so you see them coming. */
export function bumpPaint(road: Road, bumps: NonNullable<TownFile["bumps"]>, look: Look = coast, sand: (s: number) => boolean = () => false): THREE.Mesh[] {
  const half = halfWidth(road);
  const sorts = new Map<Bump | "dune", THREE.BufferGeometry[]>();
  for (const [at, what] of bumps) {
    const { reach } = BUMPS[what];
    const edge = (side: 1 | -1) => (s: number) => ({ lateral: side * (half(s) - 0.05), up: hop(s) + 0.025 });
    const geo = ribbon(road, at - reach, at + reach, edge(1), edge(-1), 1, 0.35);
    const uv = geo.getAttribute("uv");
    // As many stripes as there is road for, and the same size on every one.
    const wide = Math.max(2, Math.round((half(at) * 2) / (what === "mound" ? 3.5 : 1.3)));
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * wide, (uv.getY(i) - at + reach) / (reach * 2));
    const of = what === "mound" && sand(at) ? "dune" : what;
    sorts.set(of, [...(sorts.get(of) ?? []), geo]);
  }
  return [...sorts].map(([what, pieces]) => {
    const map = paintedTexture(64, 256, (g) => {
      if (what === "mound" || what === "dune") {
        // Fresh earth: dark up the face so you can see it coming, pale and packed along the top.
        const dirt = what === "dune" ? damp(look.paints.sand) : look.paints.dirt;
        const slope = g.createLinearGradient(0, 0, 0, 256);
        for (const [at, by, alpha] of [[0, -0.2, "00"], [0.1, -0.3, "ff"], [0.4, -0.12, "ff"], [0.46, 0.45, "ff"], [0.56, 0.4, "ff"], [0.6, -0.2, "ff"], [0.9, -0.3, "ff"], [1, -0.2, "00"]] as const) slope.addColorStop(at, `${shaded(dirt, by)}${alpha}`);
        g.fillStyle = slope;
        g.fillRect(0, 0, 64, 256);
        // Clods in it, and the way everyone's gone up.
        for (let i = 0; i < 46; i++) {
          const y = 26 + ((i * 67) % 200);
          g.fillStyle = `${shaded(dirt, i % 3 ? -0.45 : 0.2)}88`;
          g.fillRect((i * 23) % 62, y, 2 + (i % 2), 5 + (i % 4));
        }
        return;
      }
      const bars = (from: number, to: number) => {
        g.fillStyle = PAINT.line;
        g.fillRect(14, from, 36, to - from);
      };
      const arrow = (foot: number, tip: number) => {
        g.fillStyle = PAINT.line;
        g.beginPath();
        g.moveTo(8, foot);
        g.lineTo(56, foot);
        g.lineTo(32, tip);
        g.fill();
      };
      if (what === "table" || what === "raised") {
        g.fillStyle = BRICK;
        g.fillRect(0, 0, 64, 256);
        g.fillStyle = "rgba(120,50,50,.22)";
        for (let y = 0; y < 256; y += 16) g.fillRect(0, y, 64, 2);
        for (const y of [8, 248]) arrow(y, y < 128 ? 44 : 212);
        if (what === "raised") bars(58, 198);
      } else if (what === "hump") {
        arrow(6, 104);
        arrow(250, 152);
      } else if (what === "zebra") bars(0, 256);
      else {
        g.fillStyle = PAINT.line;
        for (let y = 8; y < 256; y += 48) g.fillRect(0, y, 64, 18);
      }
    });
    map.wrapS = THREE.RepeatWrapping;
    const mesh = new THREE.Mesh(mergeGeometries(pieces), outdoors(new THREE.MeshLambertMaterial({ map, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 1));
    mesh.receiveShadow = true;
    return mesh;
  });
}

/** A fence all the way round, in whatever `rail` says. `open` says where there is a gap: a railway goes through, or a bridge has rails of its own. */
export function fences(batch: Batch, road: Road, rail: (s: number, side: 1 | -1) => Rail, paint: readonly [string, string] = [PAINT.red, PAINT.white], open: (s: number, side: 1 | -1) => boolean = () => false, ends = true): void {
  type Post = { s: number; side: 1 | -1; out?: number };
  const along = (side: 1 | -1) => {
    const spots: Post[] = [{ s: 0, side }];
    for (let s = 0; (s = road.next(s, side, 1.3, LONG)) < road.length - 1; ) spots.push({ s, side });
    return spots;
  };
  // A sprint gets one long fence, up one side, across the end and back down the other.
  const across = (s: number, side: 1 | -1): Post[] => {
    const half = road.at(s).width / 2 + 1.3;
    const parts = Math.max(1, Math.round((half * 2) / LONG));
    return Array.from({ length: parts }, (_, i) => ({ s, side, out: side * half * (1 - (2 * i) / parts) }));
  };
  const loose = !road.course.closed && !ends; // two fences that just stop
  const runs = road.course.closed || loose
    ? [along(1), along(-1)]
    : [[...along(1), ...across(road.length, 1), ...along(-1).slice(1).reverse(), ...across(0, -1)]];
  for (const spots of runs) {
    const count = spots.length;
    const of = (i: number) => spots[(i + count) % count]!;
    const post = (i: number) => {
      const { s, side, out } = of(i);
      const p = out === undefined ? road.edge(s, side, 1.3) : road.beside(s, out);
      return toWorld(p.x, p.y, rise(s, road));
    };
    const gone = (i: number) => {
      if (loose && (i + 1) % count === 0) return true;
      const [{ s, side, out }, next] = [of(i), of(i + 1)];
      if (out !== undefined || next.side !== side) return false;
      const middle = road.wrap(s + road.between(s, next.s) / 2);
      const p = road.edge(middle, side, 1.3);
      return road.opens(p.x, p.y, middle) || open(middle, side);
    };
    const kind = (i: number) => rail(of(i).s, of(i).side);
    for (let i = 0; i < count; i++) {
      if (gone(i) && gone(i - 1)) continue;
      const a = post(i);
      const x = post(i + 1).sub(a).multiplyScalar(1 / LONG);
      const flat = Math.hypot(x.x, x.z);
      // It leans along the hill and its posts stay upright.
      const frame = new THREE.Matrix4().makeBasis(x, new THREE.Vector3(0, 1, 0), new THREE.Vector3(-x.z / flat, 0, x.x / flat)).setPosition(a);
      const face = road.course.closed || loose ? of(i).side : 1;
      batch.within(frame, () => {
        PANELS[kind(i)](batch, i, face, paint, gone(i));
        // The one before stops here, so it needs a post of its own to stop on.
        if (!gone(i) && !gone(i - 1) && kind(i - 1) !== kind(i)) PANELS[kind(i - 1)](batch, i, face, paint, true);
      });
    }
  }
}

export function gateway(batch: Batch, road: Road, s: number, paint: string): void {
  const half = halfWidth(road);
  for (const side of [1, -1]) {
    const p = road.beside(s, side * (half(s) + 1.8));
    const at = toWorld(p.x, p.y, rise(s) + 3.2);
    batch.add(new Drum(0.24, 0.3, 6.8, 12), PAINT.white, { at: [at.x, at.y, at.z] });
    batch.add(new Ball(0.5, 14, 10), paint, { at: [at.x, at.y + 3.6, at.z] });
  }
}

export function bunting(road: Road, s: number): THREE.Mesh {
  const reach = halfWidth(road)(s) + 1.8;
  const positions: number[] = [];
  const colours: number[] = [];
  const paints = [PAINT.mustard, PAINT.blue, PAINT.white, PAINT.red, PAINT.teal].map((c) => new THREE.Color(c));
  for (const [row, drop] of [[0, 1.1], [7, 1.5]] as const) {
    for (let i = 0; i < 18; i++) {
      const t = (i + 0.5) / 18;
      const p = road.beside(s + row, reach * (1 - 2 * t));
      const up = rise(s + row) + 6.2 - 4 * t * (1 - t) * drop;
      const along = (reach / 18) * 0.8;
      const a = road.beside(s + row, reach * (1 - 2 * t) + along);
      const b = road.beside(s + row, reach * (1 - 2 * t) - along);
      positions.push(a.x, up, -a.y, b.x, up, -b.y, p.x, up - 0.85, -p.y);
      const c = paints[i % paints.length]!;
      for (let k = 0; k < 3; k++) colours.push(c.r, c.g, c.b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  return new THREE.Mesh(geo, dimmed(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
}

export function banner(road: Road, s: number, text: string, bright: string = PAINT.red): THREE.Mesh {
  const reach = halfWidth(road)(s) + 1.6;
  const frame = road.at(s);
  const geo = new THREE.PlaneGeometry(reach * 2, 1.7, 28, 3);
  const position = geo.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const sag = 0.45 * (1 - (x / reach) ** 2);
    position.setY(i, position.getY(i) - sag);
    position.setZ(i, Math.sin(x * 1.4) * 0.16);
  }
  geo.computeVertexNormals();
  const map = paintedTexture(1024, 128, (g) => {
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 ? PAINT.white : bright;
      g.fillRect(i * 64, 0, 64, 128);
    }
    g.fillStyle = PAINT.white;
    g.fillRect(256, 0, 512, 128);
    g.fillStyle = PAINT.navy;
    g.font = "72px 'Titan One', 'Arial Black', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, 512, 68, 420);
  });
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map }));
  // The same again from behind, or it'd read backwards to a camera up the road.
  const behind = new THREE.Mesh(geo, mesh.material);
  behind.rotation.y = Math.PI;
  behind.castShadow = true;
  mesh.add(behind);
  mesh.position.copy(toWorld(frame.x, frame.y, rise(s) + 5.5));
  mesh.rotation.y = frame.heading - Math.PI / 2; // reads the right way to a driver arriving
  mesh.castShadow = true;
  return mesh;
}
