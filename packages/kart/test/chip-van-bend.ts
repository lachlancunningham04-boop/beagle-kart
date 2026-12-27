import { readFileSync } from "node:fs";
import type { CourseFile } from "@beagle/protocol";

const file = new URL("../../../tools/course-builder/courses/chip-van-bend.json", import.meta.url);
export const course = JSON.parse(readFileSync(file, "utf8")) as CourseFile;
