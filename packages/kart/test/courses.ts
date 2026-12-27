import { readFileSync } from "node:fs";
import type { CourseFile } from "@beagle/protocol";

const load = (id: string) =>
  JSON.parse(readFileSync(new URL(`../../../tools/course-builder/courses/${id}.json`, import.meta.url), "utf8")) as CourseFile;

export const chipVanBend = load("chip-van-bend");
export const nelsonBay = load("nelson-bay");
