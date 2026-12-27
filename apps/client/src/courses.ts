import type { CourseFile } from "@beagle/protocol";
import nelsonBayFile from "../../../tools/course-builder/courses/nelson-bay.json";
import placeFile from "../../../art/nelson-bay/place.json";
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

/** Heights in centimetres on a square grid, row by row from the south-west corner. */
export interface Grid {
  x: number;
  y: number;
  cell: number;
  across: number;
  up: number[];
}

/** What tools/map-builder measured and laid out. Metres; turns are anticlockwise from east. */
export interface Place {
  road: number[]; // heights, evenly spaced round the lap
  near: Grid;
  far: Grid;
  boats: Array<[x: number, y: number, along: number, length: number]>;
  signs: Array<[x: number, y: number, up: number, facing: number, width: number, shop: number]>;
  plants: Record<string, Array<[x: number, y: number, scale: number, turn: number, tint: number]>>;
  cars: Array<[x: number, y: number, facing: number]>;
  taken: Array<[x: number, y: number, w: number, d: number, turn: number]>; // buildings
}

export const nelsonBay = nelsonBayFile as unknown as CourseFile;
export const place = placeFile as unknown as Place;
export const surroundings = surroundingsFile as unknown as Surroundings;
