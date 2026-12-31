// Towns built on somebody's phone, held here so their mates can race on exactly the same one.
// The ones in use live in memory, and every one is saved to a folder, so a link to a town still
// works after the race is over or the server has been restarted.

import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rename, rm, stat, utimes, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { gunzip } from "node:zlib";
import { courseFingerprint, withHumps, type CourseFile } from "@beagle/protocol";

/** Real towns come to about 170 KB zipped and 600 KB not. */
export const BIGGEST = 500_000;
const UNZIPPED = 2_500_000;
const MOST = 60; // more than there can be rooms
const SAVED = 2000; // about 350 MB of them
const PER_MINUTE = 40;
const KEY = /^[0-9a-f]{32}$/;
const END = ".json.gz";
const FURTHEST = 5000; // metres from the middle of town

export class BadTown extends Error {}
export class TooBusy extends Error {}

interface Town {
  course: CourseFile;
  zipped: Buffer;
  races: number; // rooms on it right now
}

const unzip = promisify(gunzip);

export class Towns {
  private readonly kept = new Map<string, Town>(); // longest unused first
  private recent: number[] = [];

  /** Without a folder, towns are gone when the server stops. */
  constructor(private readonly folder: string | null = null, private readonly most = SAVED) {}

  /** Checks a town and keeps it. Gives back its key, the same one every time for the same town. */
  async take(zipped: Buffer): Promise<string> {
    const now = Date.now();
    this.recent = this.recent.filter((t) => now - t < 60_000);
    if (this.recent.length >= PER_MINUTE) throw new TooBusy();
    this.recent.push(now);

    const { key, course } = await open(zipped);
    if (!this.held(key)) this.keep(key, { course, zipped, races: 0 });
    await this.save(key, zipped).catch((error: unknown) => console.error("could not save a town:", error)); // they can still race on it
    return key;
  }

  /** The town with this key, from memory or the folder. */
  async get(key: string): Promise<Town | null> {
    if (!KEY.test(key)) return null; // it ends up in a file name
    const town = this.held(key);
    if (town || !this.folder) return town;
    const path = join(this.folder, key + END);
    try {
      const zipped = await readFile(path);
      const saved = await open(zipped); // the rules may have changed since it was saved
      if (saved.key !== key) return null;
      const now = new Date();
      await utimes(path, now, now);
      return this.held(key) ?? this.keep(key, { course: saved.course, zipped, races: 0 });
    } catch {
      return null;
    }
  }

  /** Checks a town that came with the game and keeps it for good. */
  async stock(zipped: Buffer): Promise<{ key: string; course: CourseFile }> {
    const { key, course } = await open(zipped);
    this.keep(key, { course, zipped, races: 1 });
    return { key, course };
  }

  private held(key: string): Town | null {
    const town = this.kept.get(key);
    if (!town) return null;
    this.kept.delete(key);
    this.kept.set(key, town); // to the back of the queue for clearing out
    return town;
  }

  private keep(key: string, town: Town): Town {
    this.kept.set(key, town);
    for (const [old, { races }] of this.kept) {
      if (this.kept.size <= MOST) break;
      if (!races && old !== key) this.kept.delete(old);
    }
    return town;
  }

  /** Writes a town to the folder, and clears out the ones nobody has wanted for longest. */
  private async save(key: string, zipped: Buffer): Promise<void> {
    if (!this.folder) return;
    const { folder } = this;
    await mkdir(folder, { recursive: true });
    const path = join(folder, key + END);
    const half = `${path}.${process.pid}.${Date.now()}`;
    await writeFile(half, zipped);
    await rename(half, path); // all at once, so nobody reads half a town
    const names = (await readdir(folder)).filter((name) => name.endsWith(END));
    if (names.length <= this.most) return;
    const ages = await Promise.all(names.map(async (name) => ({ name, used: (await stat(join(folder, name))).mtimeMs })));
    ages.sort((a, b) => a.used - b.used);
    await Promise.all(ages.slice(0, names.length - this.most).map(({ name }) => rm(join(folder, name), { force: true })));
  }

  /** A room is racing on it, so it stays until `letGo`. */
  hold(key: string): void {
    const town = this.kept.get(key);
    if (town) town.races++;
  }

  letGo(key: string): void {
    const town = this.kept.get(key);
    if (town) town.races--;
  }
}

/** Unzips a town, checks it and works out its key. */
async function open(zipped: Buffer): Promise<{ key: string; course: CourseFile }> {
  let text: Buffer;
  let file: unknown;
  try {
    text = await unzip(zipped, { maxOutputLength: UNZIPPED });
    file = JSON.parse(text.toString("utf8"));
  } catch {
    throw new BadTown("not a town file");
  }
  return { course: checkTown(file), key: createHash("sha256").update(text).digest("hex").slice(0, 32) };
}

/**
 * Makes sure a file from a phone can't trip up the race, or the phones of whoever joins.
 * It checks the road closely, because the race runs on it, and the rest for its shape and size.
 * Gives back only the parts of the course a race needs, so nothing extra stays in memory.
 */
export function checkTown(file: unknown): CourseFile {
  const need = (ok: boolean, what: string) => {
    if (!ok) throw new BadTown(what);
  };
  const thing = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
  const list = (v: unknown, least: number, most: number): v is unknown[] => Array.isArray(v) && v.length >= least && v.length <= most;
  const number = (v: unknown, least: number, most: number): v is number => typeof v === "number" && v >= least && v <= most;
  const place = (v: unknown, size: number): v is number[] =>
    list(v, size, size) && number(v[0], -FURTHEST, FURTHEST) && number(v[1], -FURTHEST, FURTHEST);

  if (!thing(file) || file.version !== 1 || !thing(file.course)) throw new BadTown("not a town file");
  const course = file.course as unknown as CourseFile;
  need(typeof course.id === "string" && /^[\w-]{1,80}$/.test(course.id), "its id");
  need(typeof course.name === "string" && course.name.length > 0 && course.name.length <= 60, "its name");
  need(typeof course.closed === "boolean" && Number.isInteger(course.laps) && number(course.laps, 1, course.closed ? 9 : 1), "its laps");

  const line = course.centreline;
  need(list(line, 50, 2500) && line.every((p) => place(p, 3) && number(p[2], 3, 40)), "its road");
  let long = 0;
  line.forEach(([x, y], i) => {
    if (!course.closed && i === line.length - 1) return; // a sprint stops there
    const [nx, ny] = line[(i + 1) % line.length]!;
    const gap = Math.hypot(nx - x, ny - y);
    need(gap > 0.5 && gap < 4, "a gap in its road");
    long += gap;
  });
  need(list(course.barriers, 0, 8) && course.barriers.every((b) => list(b, 2, 3000) && b.every((p) => place(p, 2))), "its fences");
  const { gates } = course;
  need(list(gates, 2, 12) && gates.every((s, i) => number(s, i ? gates[i - 1]! + 10 : 0, long)), "its gates");
  need(course.closed || gates[gates.length - 1]! < long - 40, "its room to stop");
  need(
    list(course.scentLines, 0, 12) &&
      course.scentLines.every((l) => thing(l) && number(l.width, 1, 10) && list(l.path, 2, 200) && l.path.every((p) => place(p, 2))),
    "its scent lines",
  );
  need(list(course.grid, 8, 8) && course.grid.every((p) => place(p, 3) && number(p[2], -10, 10)), "its grid");
  const { rounds = [] } = course;
  need(
    list(rounds, 0, 12) &&
      rounds.every((r) => place(r, 4) && number(r[2], 2, 40) && number(r[3], r[2] + 4, r[2] + 20) && line.some(([x, y]) => Math.abs(Math.hypot(x - r[0], y - r[1]) - (r[2] + r[3]) / 2) < 6)),
    "its roundabouts",
  );
  const { humps = [], soft = [], forks = [] } = course;
  need(list(humps, 0, 60) && humps.every((s) => number(s, 0, long)), "its humps");
  need(list(soft, 0, 200) && soft.every((r) => list(r, 3, 3) && number(r[0], 0, long) && number(r[1], r[0] + 1, long + 1) && number(r[2], 1, 12)), "its rough");
  need(
    list(forks, 0, 6) &&
      forks.every((f) => thing(f) && /^(street|drain|mine|cave|ice)$/.test(String(f.kind)) && number(f.from, 0, long) && number(f.to, f.from + 40, long) && list(f.path, 20, 500) && f.path.every((p) => place(p, 3) && number(p[2], 3, 20)) && f.path.every(([x, y], i) => !i || number(Math.hypot(x - f.path[i - 1]![0], y - f.path[i - 1]![1]), 0.5, 4))),
    "its other ways round",
  );
  need(courseFingerprint(course) === course.fingerprint, "its fingerprint");

  need(list(file.box, 4, 4) && file.box.every((v) => number(v, -FURTHEST, FURTHEST)), "its edges");
  for (const part of ["road", "cover", "ground", "buildings", "piers", "rocks", "hills", "poles", "crowds", "gates", "bunting", "names", "credits"]) {
    need(list(file[part], 0, 20_000), `its ${part}`);
  }
  const { lanes = [], bumps = [], landmarks = [], fences = [], forks: downs = [] } = file;
  need(list(downs, forks.length, forks.length) && downs.every((ups) => list(ups, 2, 1000) && ups.every((v) => number(v, -FURTHEST, FURTHEST))), "how high its other ways round are");
  need(list(lanes, 0, 500) && lanes.every((l) => list(l, 3, 3) && l.every((v) => number(v, 0, long + 1)) && number(l[2], 0, 8)), "its lanes");
  need(list(bumps, 0, 60) && bumps.every((b) => list(b, 2, 2) && number(b[0], 0, long) && /^(mound|hump|table|raised|rumble|zebra)$/.test(String(b[1]))), "its bumps");
  need(list(landmarks, 0, 12) && landmarks.every((l) => list(l, 5, 5) && typeof l[0] === "string" && /^[a-z0-9]{2,20}$/.test(l[0]) && l.slice(1).every((v) => number(v, -FURTHEST, FURTHEST))), "its landmarks");
  need(list(fences, 0, 2000) && fences.every((f) => list(f, 3, 3) && /^[a-z]{2,20}$/.test(String(f[0])) && number(f[1], 0, 10) && list(f[2], 2, 500) && f[2].every((p) => place(p, 2))), "its garden fences");
  need(thing(file.things) && Object.values(file.things).every((spots) => list(spots, 0, 5000)), "its things");
  const { id, name, fingerprint, closed, laps, centreline, barriers, scentLines, grid } = course;
  const race: CourseFile = {
    id,
    name,
    fingerprint,
    closed,
    laps,
    centreline,
    barriers,
    gates,
    scentLines: scentLines.map(({ path, width }) => ({ path, width })),
    grid,
    ...(rounds.length ? { rounds } : {}),
    ...(course.humps && { humps }),
    ...(course.soft && { soft }),
    ...(course.forks && { forks: forks.map(({ kind, from, to, path }) => ({ kind, from, to, path })) }),
  };
  return withHumps(race, bumps as Array<[number, string]>); // the ones built before anything could jump
}
