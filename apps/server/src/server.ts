import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { RACES, ROOM, TOWNS, courseFingerprint, type CourseFile, type TownKey } from "@beagle/protocol";
import express from "express";
import { RaceRoom } from "./room";
import { BIGGEST, BadTown, TooBusy, Towns } from "./towns";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export function loadCourse(id: string): CourseFile {
  const course = JSON.parse(readFileSync(here(`../../../tools/course-builder/courses/${id}.json`), "utf8")) as CourseFile;
  if (courseFingerprint(course) !== course.fingerprint) throw new Error("the course file does not match its fingerprint");
  return course;
}

/** The rooms, the towns people have built, and the built game if there is one, on a single port. */
export function createServer(course = loadCourse("nelson-bay"), site = here("../../client/dist")): Server {
  const towns = new Towns();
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
      app.get(`/${TOWNS}/:key`, (req, res) => {
        const town = towns.get(req.params.key);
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
      if (!existsSync(site)) return;
      app.use(
        express.static(site, {
          setHeaders: (res, path) =>
            res.setHeader("Cache-Control", path.endsWith(".html") ? "no-cache" : "public, max-age=31536000, immutable"),
        }),
      );
    },
  });
  server.define(ROOM, RaceRoom, { course, towns });
  return server;
}
