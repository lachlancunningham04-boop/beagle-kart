import type { CourseFile } from "@beagle/protocol";
import nelsonBayFile from "../../../tools/course-builder/courses/nelson-bay.json";
import surroundingsFile from "../../../tools/course-builder/courses/nelson-bay.scenery.json";

export type Point = [number, number];

/** What really stands around the course, from OpenStreetMap. Metres, like the course file. */
export interface Surroundings {
  coast: Point[][]; // land on the left
  breakwaters: Point[][];
  piers: Point[][];
  buildings: Point[][];
  streets: Array<{ name: string; width: number; line: Point[] }>;
  island: [number, number, number]; // the roundabout: x, y, radius
  corners: Record<string, number>; // metres along the road to the middle of each corner
}

export const nelsonBay = nelsonBayFile as unknown as CourseFile;
export const surroundings = surroundingsFile as unknown as Surroundings;
