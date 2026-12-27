import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ROOM, courseFingerprint, type CourseFile } from "@beagle/protocol";
import express from "express";
import { RaceRoom } from "./room";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export function loadCourse(id: string): CourseFile {
  const course = JSON.parse(readFileSync(here(`../../../tools/course-builder/courses/${id}.json`), "utf8")) as CourseFile;
  if (courseFingerprint(course) !== course.fingerprint) throw new Error("the course file does not match its fingerprint");
  return course;
}

/** The rooms, and the built game if there is one, on a single port. */
export function createServer(course = loadCourse("nelson-bay"), site = here("../../client/dist")): Server {
  const server = new Server({
    greet: false,
    transport: new WebSocketTransport({ maxPayload: 4096, pingInterval: 3000, pingMaxRetries: 2 }),
    express: (app) => {
      app.disable("x-powered-by");
      if (!existsSync(site)) return;
      app.use(
        express.static(site, {
          setHeaders: (res, path) =>
            res.setHeader("Cache-Control", path.endsWith(".html") ? "no-cache" : "public, max-age=31536000, immutable"),
        }),
      );
    },
  });
  server.define(ROOM, RaceRoom, { course });
  return server;
}
