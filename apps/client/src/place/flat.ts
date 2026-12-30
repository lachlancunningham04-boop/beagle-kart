// The flat map, for once we're too close for the Earth. The tiles are OpenFreeMap's.

import { LANDMARKS } from "@beagle/town";
import type { Answer, Ask, Name } from "./tiles.worker";
import { clamp, metresAt, onScreen, pixels, spotOf, under, type Spot, type View } from "./view";

const SOURCE = "https://tiles.openfreemap.org/planet";
const [LEAST, MOST] = [3, 14]; // how deep the tiles go. Zoom 2 is over half a megabyte.
const KEPT = 40;
const BUSY = 6; // at once

interface Tile {
  tile: [z: number, x: number, y: number];
  picture: ImageBitmap | null;
  names: Name[];
  used: number;
  since: number; // when it turned up, to fade it in
}

/** Bigger places first, and from how close each sort's name is worth having. */
const KINDS: Record<string, [weight: number, from: number, size: number]> = {
  continent: [0, 99, 0], country: [1, 2, 20], state: [3, 5, 16], province: [3, 5, 16], city: [2, 4.5, 20], town: [4, 7.5, 17], village: [5, 10, 15], suburb: [6, 11.5, 15], hamlet: [7, 12.5, 14],
  quarter: [8, 13.5, 14], neighbourhood: [8, 13.5, 14], island: [5, 9, 15], isolated_dwelling: [9, 13.5, 14],
};
/** What a square can be named after, and how far away it still counts, against a town. */
const CALLED: Record<string, number> = { city: 0.7, town: 1, village: 1.2, suburb: 1.3, hamlet: 0.9, quarter: 0.8, neighbourhood: 0.7, island: 0.5 };

const SIGHTS = Object.values(LANDMARKS).map(({ name, at }) => ({ name, at: spotOf(at[0], at[1]) }));

export class Flat {
  /** Something new to draw. */
  dirty = true;
  /** The map's servers aren't answering. */
  lost = false;
  private readonly tiles = new Map<string, Tile>();
  private readonly asking = new Set<string>();
  private readonly failed = new Map<string, number>(); // and when to have another go
  private readonly known = new Map<string, Name>(); // every place we've come across
  private readonly worker = new Worker(new URL("./tiles.worker.ts", import.meta.url), { type: "module" });
  private readonly g: CanvasRenderingContext2D;
  private address: string | null = null;
  private sharp = 1;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.g = canvas.getContext("2d", { alpha: false })!;
    this.worker.onmessage = ({ data }: MessageEvent<Answer>) => this.got(data);
    void this.find();
  }

  /** Where the tiles are this month. It moves whenever they do the map again. */
  private async find(): Promise<void> {
    try {
      const { tiles } = (await (await fetch(SOURCE)).json()) as { tiles: string[] };
      this.address = tiles[0]!;
      this.lost = false;
    } catch {
      this.lost = true;
      setTimeout(() => void this.find(), 4000);
    }
    this.dirty = true;
  }

  private got(answer: Answer): void {
    this.asking.delete(answer.key);
    this.dirty = true;
    this.lost = "sorry" in answer;
    if ("sorry" in answer) return void this.failed.set(answer.key, performance.now() + 5000);
    const [z, x, y] = answer.key.split("/").map(Number) as Tile["tile"];
    this.tiles.set(answer.key, { tile: [z, x, y], picture: answer.picture, names: answer.names, used: performance.now(), since: performance.now() });
    for (const name of answer.names) this.known.set(`${name.name}:${name.at.map((v) => v.toFixed(3)).join()}`, name);
  }

  resize(wide: number, high: number): void {
    this.sharp = Math.min(devicePixelRatio, 2);
    this.canvas.width = Math.round(wide * this.sharp);
    this.canvas.height = Math.round(high * this.sharp);
    this.dirty = true;
  }

  /** Whether there's anything to see in the middle yet. */
  covers({ at }: View): boolean {
    return [...this.tiles.values()].some(({ tile: [z, x, y] }) => Math.floor(at[0] * 2 ** z) === x && Math.floor(at[1] * 2 ** z) === y);
  }

  /** The nearest thing with a name, the bigger the better, or "" out in the middle of nowhere. */
  nameOf(at: Spot): string {
    const metres = metresAt({ at, z: 0 });
    let [best, near] = ["", 15_000];
    for (const { name, kind, at: spot } of this.known.values()) {
      const far = (Math.hypot(...onScreen({ at, z: 0 }, spot)) * metres) / (CALLED[kind] ?? 0.01);
      if (far < near) [best, near] = [name, far];
    }
    return best;
  }

  private wanted(view: View, wide: number, high: number): Array<Tile["tile"]> {
    const z = clamp(Math.floor(view.z - 0.5), LEAST, MOST);
    const many = 2 ** z;
    const [[left, top], half] = [under(view, [-wide / 2, -high / 2]), [wide, high].map((v) => v / pixels(view.z))];
    const out: Array<Tile["tile"]> = [];
    for (let y = Math.floor(top * many); y <= Math.floor((top + half[1]!) * many); y++)
      for (let x = Math.floor(left * many); x <= Math.floor((left + Math.min(half[0]!, 1)) * many); x++) if (y >= 0 && y < many) out.push([z, x % many, y]);
    const [cx, cy] = [view.at[0] * many - 0.5, view.at[1] * many - 0.5];
    return out.sort((a, b) => Math.hypot(a[1] - cx, a[2] - cy) - Math.hypot(b[1] - cx, b[2] - cy)); // the middle first
  }

  private ask(tile: Tile["tile"]): void {
    const key = tile.join("/");
    const [z, x, y] = tile;
    if (!this.address || this.tiles.has(key) || this.asking.has(key) || this.asking.size >= BUSY || (this.failed.get(key) ?? 0) > performance.now()) return;
    this.asking.add(key);
    const url = this.address.replace("{z}", String(z)).replace("{x}", String(x)).replace("{y}", String(y));
    this.worker.postMessage({ key, url, tile, dots: z === MOST ? 1024 : Math.round(512 * Math.min(1.5, this.sharp)) } satisfies Ask);
  }

  /** `wide` and `high` are in points. Draws nothing if nothing has moved. */
  draw(view: View, wide: number, high: number, moved: boolean): void {
    if (!moved && !this.dirty) return;
    this.dirty = this.asking.size === 0 && this.failed.size > 0 && this.lost; // keep trying
    const { g } = this;
    const now = performance.now();
    g.setTransform(this.sharp, 0, 0, this.sharp, (wide / 2) * this.sharp, (high / 2) * this.sharp);
    g.fillStyle = "#6fd3f0";
    g.fillRect(-wide / 2, -high / 2, wide, high);

    const wanted = this.wanted(view, wide, high);
    const all = new Set(wanted.map((t) => t.join("/")));
    for (const tile of wanted) this.ask(tile);
    // Whatever we've got goes down first, from furthest out to closest in, so there's never a hole.
    const spots = (tile: Tile["tile"]): [Spot, number] => {
      const size = pixels(view.z) / 2 ** tile[0];
      const middle = onScreen(view, [(tile[1] + 0.5) / 2 ** tile[0], (tile[2] + 0.5) / 2 ** tile[0]]);
      return [[middle[0] - size / 2, middle[1] - size / 2], size];
    };
    const sorted = [...this.tiles].sort(([a, p], [b, q]) => Number(all.has(a)) - Number(all.has(b)) || p.tile[0] - q.tile[0]);
    for (const [key, each] of sorted) {
      const [[x, y], size] = spots(each.tile);
      if (!each.picture || x > wide / 2 || y > high / 2 || x + size < -wide / 2 || y + size < -high / 2) continue;
      each.used = now;
      const fresh = all.has(key) ? clamp((now - each.since) / 220, 0, 1) : 1;
      if (fresh < 1) this.dirty = true;
      g.globalAlpha = fresh;
      g.drawImage(each.picture, x, y, size + 0.6, size + 0.6);
    }
    g.globalAlpha = 1;
    this.words(view, wide, high, wanted[0]?.[0] ?? LEAST);
    this.forget();
  }

  /** Town names, then a pin for each of our own landmarks. Whatever doesn't fit is left off. */
  private words(view: View, wide: number, high: number, depth: number): void {
    const { g } = this;
    const taken: Array<[number, number, number, number]> = [];
    const fits = (box: [number, number, number, number]) => {
      if (taken.some(([a, b, c, d]) => box[0] < c && box[2] > a && box[1] < d && box[3] > b)) return false;
      taken.push(box);
      return true;
    };
    const seen = ([x, y]: Spot) => Math.abs(x) < wide / 2 + 60 && Math.abs(y) < high / 2 + 20;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    const write = (text: string, x: number, y: number, size: number, paint: string) => {
      g.font = `${size}px "Titan One"`;
      const half = g.measureText(text).width / 2 + 5;
      if (!fits([x - half, y - size * 0.7, x + half, y + size * 0.7])) return false;
      g.strokeStyle = "rgb(255 255 255 / 0.92)";
      g.lineWidth = 5;
      g.strokeText(text, x, y);
      g.fillStyle = paint;
      g.fillText(text, x, y);
      return true;
    };
    if (view.z > 5.5)
      for (const { name, at } of SIGHTS) {
        const [x, y] = onScreen(view, at);
        if (!seen([x, y]) || !fits([x - 10, y - 26, x + 10, y + 2])) continue;
        g.beginPath();
        g.moveTo(x, y);
        g.arc(x, y - 16, 10, 0.75 * Math.PI, 2.25 * Math.PI);
        g.closePath();
        g.fillStyle = "#f4483f";
        g.strokeStyle = "#fff";
        g.lineWidth = 4;
        g.stroke();
        g.fill();
        star(g, x, y - 16);
        if (view.z > 10.5) write(name, x, y + 12, 14, "#b3271f");
      }
    const near = [...this.tiles.values()].filter(({ tile: [z] }) => z === depth || z === depth - 1).flatMap(({ names }) => names);
    near.sort((a, b) => (KINDS[a.kind]?.[0] ?? 9) - (KINDS[b.kind]?.[0] ?? 9) || a.rank - b.rank);
    const said = new Set<string>();
    for (const { name, kind, rank, at } of near) {
      const [, from, size] = KINDS[kind] ?? [9, 14, 14];
      const [x, y] = onScreen(view, at);
      if (view.z < from + (kind === "city" ? Math.max(0, rank - 5) * 0.35 : 0) || said.has(name) || !seen([x, y])) continue;
      if (write(name, x, y, size, kind === "state" || kind === "province" || kind === "country" ? "#58789c" : "#27408c")) said.add(name);
    }
  }

  private forget(): void {
    if (this.tiles.size <= KEPT) return;
    const old = [...this.tiles].filter(([, { tile }]) => tile[0] > LEAST).sort(([, a], [, b]) => a.used - b.used);
    for (const [key, { picture }] of old.slice(0, this.tiles.size - KEPT)) {
      picture?.close();
      this.tiles.delete(key);
    }
  }
}

function star(g: CanvasRenderingContext2D, x: number, y: number): void {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const [turn, far] = [(i * Math.PI) / 5 - Math.PI / 2, i % 2 ? 2.7 : 6];
    g.lineTo(x + Math.cos(turn) * far, y + Math.sin(turn) * far);
  }
  g.fillStyle = "#ffe07a";
  g.fill();
}
