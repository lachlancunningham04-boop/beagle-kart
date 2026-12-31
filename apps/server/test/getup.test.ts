import { BREEDS, CANVAS, PLAIN, breedOf, dogFrom, dressUp, tidyGetup } from "@beagle/protocol";
import { expect, test } from "vitest";

test("an account is always the same dog, and there are about as many of each", () => {
  expect(dogFrom("biscuit")).toBe(dogFrom("biscuit"));
  const dogs = Array.from({ length: 4000 }, (_, i) => dogFrom(`account ${i}`));
  expect(new Set(dogs).size).toBeGreaterThan(3990);
  for (const breed of BREEDS) expect(dogs.filter((dog) => breedOf(dog) === breed).length).toBeGreaterThan(1800);
});

test("nobody can pick their own dog, or wear something we don't sell", () => {
  expect(tidyGetup({ dog: 5, hat: "crown", top: "tuxedo", dye: 99, paint: -1, mark: 1.5 }, 7)).toEqual({ ...PLAIN, dog: 7, hat: "crown" });
  for (const rubbish of [null, undefined, "hat", 4, []]) expect(tidyGetup(rubbish, 1)).toEqual({ ...PLAIN, dog: 1 });
});

test("a drawing has to be the right size, in our colours, and worn", () => {
  const ownTop = "3".repeat(CANVAS.top[0] * CANVAS.top[1]);
  expect(tidyGetup({ top: "own", ownTop }, 1).ownTop).toBe(ownTop);
  expect(tidyGetup({ top: "own", ownTop: ownTop.slice(1) }, 1).ownTop).toBeUndefined();
  expect(tidyGetup({ top: "own", ownTop: `<${ownTop.slice(1)}` }, 1).ownTop).toBeUndefined();
  expect(tidyGetup({ top: "suit", ownTop }, 1).ownTop).toBeUndefined();
});

test("Otto's a beagle and Zali's a kelpie, even when nobody's driving", () => {
  expect(breedOf(dressUp("Otto").dog)).toBe("beagle");
  expect(breedOf(dressUp("Zali").dog)).toBe("kelpie");
  expect(dressUp("Pip")).toEqual(dressUp("Pip"));
});
