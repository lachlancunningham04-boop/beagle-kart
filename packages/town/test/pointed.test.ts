import { expect, test } from "vitest";
import { LANDMARKS, PARTS, known, pointedAt, type Famed } from "../src";
import { Flat } from "../src/geo";

const all = Object.keys(LANDMARKS) as Famed[];

test.each(all)("%s is still itself from over the road and from out of town", (id) => {
  const { at: [lat, lon], as, high, name } = known(id);
  const what = as ? `${as}${Math.round(high)}` : id;
  for (const [up, across] of [[0.0008, 0.0004], [-0.0006, 0.0009]] as const) {
    const where: [number, number] = [lat + up, lon + across];
    const [x, y] = new Flat(...where).xy(lon, lat);
    expect(pointedAt(where, "Somewhere", [what, x, y, 0, 0])).toEqual({ id, name });
  }
  const where: [number, number] = [lat + 0.03, lon + 0.02];
  const [x, y] = new Flat(...where).xy(lon, lat);
  const far = 2200 / Math.hypot(x, y); // the skyline ones are stood closer than they are
  const seen = pointedAt(where, "Somewhere", [what, x * far, y * far, 0, 0]);
  if (seen.id !== id) expect(known(seen.id as Famed).as).toBe(as); // one just like it, nearly in line
});

test("a town's own big thing belongs to that town", () => {
  const one = (town: string) => pointedAt([-31.09, 150.93], town, ["prawn01211", 40, 60, 0, 0]);
  expect(one("Tamworth").name).toBe("The Big Prawn");
  expect(one("Tamworth").id).not.toBe(one("Nundle").id);
});

test("the parts of the coast go in the order the landmarks do", () => {
  const starts = PARTS.map(([, from]) => all.indexOf(from));
  expect(starts[0]).toBe(0);
  expect(starts).toEqual([...starts].sort((a, b) => a - b));
  expect(new Set(starts).size).toBe(PARTS.length);
});
