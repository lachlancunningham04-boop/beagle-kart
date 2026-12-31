import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { withElevation, type ElevationIndex, type Facts } from "../src/index";

const base: Facts = {
  name: "Test", where: [0,0], coarse: 10, height: () => 12, credits: [],
  ways: [], dots: [], areas: [],
  outlines: [{ kind: "house", floors: 0, height: 0, shape: [[-5,-5],[5,-5],[5,5],[-5,5]] }],
};
const index: ElevationIndex = {
  version: 1, centre: [0,0], credit: "Survey", crowns: [[30,40,12]],
  roofs: [[1,1,8],[1,-1,9],[-1,1,7],[-1,-1,8],[35,35,30]],
};
const bytes = new ArrayBuffer(601*601*5);
const data = new DataView(bytes);
const centre = (300*601+300)*5;
data.setInt32(centre,-200,true);
data.setUint8(centre+4,255);

test("signed elevation, feathered voids and fallback outside the sheet", () => {
  const f = withElevation(base,index,bytes);
  expect(f.height(0,0)).toBe(-2);
  expect(f.height(2.5,0)).toBeCloseTo(5);
  expect(f.height(5,0)).toBe(12);
  expect(f.height(1900,0)).toBe(12);
  expect(f.credits).toEqual(["Survey"]);
  expect(withElevation({...base,where:[10,0]},index,bytes).surveyedGround).toBeUndefined();
  expect(() => withElevation(base,index,new ArrayBuffer(4))).toThrow();
});

test("only fill missing heights and transform crowns into the town frame", () => {
  const known = { ...base.outlines[0]!, height: 14 };
  const f = withElevation({...base,outlines:[...base.outlines,known]},index,bytes);
  expect(f.outlines.map(o => o.height)).toEqual([8,14]);
  expect(f.crowns![0]![0]).toBeCloseTo(30);
  expect(f.crowns![0]![1]).toBeCloseTo(40);
  expect(base.outlines[0]!.height).toBe(0);
});

test("Nelson Bay extracts the correct NSW grid cell and preserves the sea fallback", () => {
  const dir = new URL("../../../apps/client/src/lidar/nelson-bay/",import.meta.url);
  const meta = JSON.parse(readFileSync(new URL("index.json",dir),"utf8"));
  const buffer = Uint8Array.from(readFileSync(new URL("ground.bin",dir))).buffer;
  const f = withElevation({...base,where:meta.centre},meta,buffer);
  expect(f.height(0,0)).toBeCloseTo(8.09);
  expect(f.height(0,1200)).toBe(12);
});
