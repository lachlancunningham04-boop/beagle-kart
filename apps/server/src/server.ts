import { existsSync, readFileSync, readdirSync } from "node:fs";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";
import { Server, matchMaker } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { FEATURED, QUICK, RACES, ROOM, TOWNS, courseFingerprint, type CourseFile, type FeaturedTown, type QuickRace, type TownKey } from "@beagle/protocol";
import express from "express";
import { feature } from "./featured";
import { RaceRoom } from "./room";
import { BIGGEST, BadTown, TooBusy, Towns } from "./towns";

/** Smallest first. Browsers only ask for br over https. */
const SMALL = [["br", ".br"], ["gzip", ".gz"]] as const;

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export function loadCourse(id: string): CourseFile {
  const course = JSON.parse(readFileSync(here(`../../../tools/course-builder/courses/${id}.json`), "utf8")) as CourseFile;
  if (courseFingerprint(course) !== course.fingerprint) throw new Error("the course file does not match its fingerprint");
  return course;
}

/** The rooms, the towns people have built, and the built game if there is one, on a single port. `saved` is the folder the towns go in. */
export function createServer(course = loadCourse("nelson-bay"), site = here("../../client/dist"), saved: string | null = null): Server {
  const towns = new Towns(saved);
  const featured = feature(course, towns, here("../featured"));
  let turn = 0; // so public races don't all start in the same town
  let making: Promise<string> | null = null;
  const server = new Server({
    greet: false,
    transport: new WebSocketTransport({ maxPayload: 4096, pingInterval: 3000, pingMaxRetries: 2 }),
    express: (app) => {
      app.disable("x-powered-by");
      app.post(`/${TOWNS}`, express.raw({ type: "application/gzip", limit: BIGGEST }), async (req, res) => {
        try {
          if (!Buffer.isBuffer(req.body)) throw new BadTown("nothing sent");
          res.json({ key: await towns.take(req.body) } satisfies TownKey);
        } catch (error) {
          if (error instanceof BadTown) res.status(400).json({ error: `Something is wrong with ${error.message}` });
          else if (error instanceof TooBusy) res.status(429).json({ error: "Too many towns at once" });
          else throw error;
        }
      });
      app.get(`/${TOWNS}/:key`, async (req, res) => {
        const town = await towns.get(req.params.key);
        if (!town) return void res.status(404).json({ error: "No such town" });
        res.set({ "Content-Type": "application/json", "Content-Encoding": "gzip", "Cache-Control": "public, max-age=31536000, immutable" });
        res.end(town.zipped);
      });
      app.get(`/${RACES}/:code`, (req, res) => {
        const race = RaceRoom.find(req.params.code);
        res.set("Cache-Control", "no-store");
        if (race) res.json(race);
        else res.status(404).json({ error: "No such race" });
      });
      app.get(`/${FEATURED}`, async (_req, res) => {
        res.json((await featured).map(({ key, name, dog }): FeaturedTown => ({ key, name, dog })));
      });
      app.get(`/${QUICK}`, async (_req, res) => {
        res.set("Cache-Control", "no-store");
        const all = await featured;
        try {
          // Two people asking at once get the same new one.
          const code = RaceRoom.seat() ?? (await (making ??= matchMaker.createRoom(ROOM, { mode: "quick", town: all[turn++ % all.length]!.key ?? undefined }).then((r) => r.roomId).finally(() => (making = null))));
          res.json({ code, ...RaceRoom.find(code)! } satisfies QuickRace);
        } catch {
          res.status(503).json({ error: "Too many races on right now" });
        }
      });
      if (!existsSync(site)) return;
      // The build leaves small copies of the pages and scripts (see vite.config.ts).
      const files = new Set(readdirSync(site, { recursive: true, encoding: "utf8" }).map((name) => `/${name.replaceAll("\\", "/")}`));
      app.use((req, res, next) => {
        const path = req.path.endsWith("/") ? `${req.path}index.html` : req.path;
        if (files.has(path + SMALL[0]![1])) res.vary("Accept-Encoding");
        const small = SMALL.find(([coding, end]) => files.has(path + end) && req.acceptsEncodings(coding));
        if (small && (req.method === "GET" || req.method === "HEAD")) {
          req.url = path + small[1];
          res.set("Content-Encoding", small[0]).type(extname(path));
        }
        next();
      });
      app.use(
        express.static(site, {
          setHeaders: (res, path) =>
            res.setHeader("Cache-Control", /\.html(\.br|\.gz)?$/.test(path) ? "no-cache" : "public, max-age=31536000, immutable"),
        }),
      );
    },
  });
  server.define(ROOM, RaceRoom, { course, towns, featured });
  return server;
}
