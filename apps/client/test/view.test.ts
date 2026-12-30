import { describe, expect, it } from "vitest";
import { across, flight, latOf, lonOf, metresAt, onScreen, pixels, spotOf, under, zoomFor, type View } from "../src/place/view";

const SYDNEY = spotOf(-33.87, 151.21);
const SUVA = spotOf(-18.14, 178.44);
const APIA = spotOf(-13.83, -171.76);

describe("looking about", () => {
  it("gets a place back from where it is on the map", () => {
    expect(latOf(SYDNEY)).toBeCloseTo(-33.87, 6);
    expect(lonOf(SYDNEY)).toBeCloseTo(151.21, 6);
  });

  it("finds what's under a finger, and where to draw it", () => {
    const view: View = { at: SYDNEY, z: 14 };
    const [x, y] = onScreen(view, under(view, [120, -80]));
    expect(x).toBeCloseTo(120, 4);
    expect(y).toBeCloseTo(-80, 4);
  });

  it("measures the ground", () => {
    expect(metresAt({ at: SYDNEY, z: zoomFor(SYDNEY, 3) })).toBeCloseTo(3, 6);
    const view = { at: SYDNEY, z: 15 };
    // A kilometre north is a hundredth and a bit of a degree.
    expect(Math.abs(onScreen(view, spotOf(-33.87 + 1000 / 111195, 151.21))[1]) * metresAt(view)).toBeCloseTo(1000, -1);
  });

  it("goes the short way over the date line", () => {
    expect(Math.abs(across(SUVA[0], APIA[0]))).toBeLessThan(0.03);
  });
});

describe("flying somewhere", () => {
  for (const [name, from, to] of [
    ["across the sea", { at: SYDNEY, z: 12 }, { at: APIA, z: 14 }],
    ["straight down", { at: SYDNEY, z: 3 }, { at: SYDNEY, z: 14 }],
    ["next door", { at: SYDNEY, z: 13 }, { at: spotOf(-33.88, 151.22), z: 13 }],
  ] as Array<[string, View, View]>)
    it(`sets off from here and gets there, ${name}`, () => {
      const trip = flight(from, to, 400);
      for (const [t, end] of [[0, from], [1, to]] as const) {
        const { at, z } = trip.at(t);
        expect(z).toBeCloseTo(end.z, 5);
        expect(Math.hypot(...onScreen({ at, z }, end.at))).toBeLessThan(0.5);
      }
    });

  it("goes up to get a long way", () => {
    expect(flight({ at: SYDNEY, z: 12 }, { at: APIA, z: 12 }, 400).at(0.5).z).toBeLessThan(7);
    expect(pixels(3)).toBe(2048);
  });
});
