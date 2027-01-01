import { afterEach, expect, test, vi } from "vitest";
import { Flat } from "../src/geo";
import { hills, paintColor } from "../src/gather";
import { widthOf } from "../src/streets";

afterEach(() => { vi.unstubAllGlobals(); });

test("convert feet before applying road width limits", () => {
  const wide = (width: string) => widthOf({ tags: { highway: "residential", width }, nodes: [], line: [] });
  expect(wide("22 ft")).toBeCloseTo(6.7056);
  expect(wide("22'6\"")).toBeCloseTo(6.858);
  expect(wide("8.2 m")).toBe(8.2);
  expect(wide("12;14")).toBe(7);
});

test("only use valid hex paint from tiles", () => {
  expect(paintColor("#AbC")).toBe("#aabbcc");
  expect(paintColor("#12AB56")).toBe("#12ab56");
  expect(paintColor("unknown")).toBeUndefined();
});

test("missing eastern tile keeps western detail and blends the seam", async () => {
  vi.stubGlobal("fetch", async (url: string) => {
    const fine = url.includes("/14/");
    if (fine && url.includes("/8192/")) return new Response(null, { status: 404 });
    return new Response(new Uint8Array([fine ? 80 : 60]));
  });
  const map = await hills(new Flat(0, 0), async ([h]) => ({
    size: 16, rgba: Array.from({ length: 1024 }, (_, i) => [128, h!, 0, 255][i % 4]!),
  }));
  expect(map.height(-300, 0)).toBeCloseTo(80);
  expect(map.height(0, 0)).toBeCloseTo(70);
  expect(map.height(300, 0)).toBeCloseTo(60);
});
