// What someone turns up in. The dog isn't theirs to pick: it comes from their account, and the
// server works it out. The clothes and the car are.

export const BREEDS = ["beagle", "kelpie"] as const;
export type Breed = (typeof BREEDS)[number];
/** There are only two of them. Every beagle is Otto, and every kelpie is Zali. */
export const CALLED: Record<Breed, string> = { beagle: "Otto", kelpie: "Zali" };

export const HATS = ["none", "cap", "bucket", "bushie", "beanie", "goggles", "sunnies", "snorkel", "party", "crown", "snag"] as const;
export const TOPS = ["none", "footy", "hivis", "hawaiian", "singlet", "raincoat", "flanno", "suit", "own"] as const;
export const NECKS = ["scarf", "bandana", "bowtie", "lei", "medal", "none"] as const;
export const CARS = ["ute", "banger", "buggy", "hotrod", "tinny"] as const;
export const PATTERNS = ["plain", "stripes", "flames", "checks", "spots", "twotone", "sunset", "rust", "own"] as const;
/** How many colours there are for each. The colours themselves are the phone's business. */
export const DYES = 12;

/** Something they've painted, one letter for each pixel, from the top left. A dot is bare. */
export const INKS = "0123456789abcdef";
export const CANVAS = { top: [24, 20], car: [48, 20] } as const;

export interface Getup {
  dog: number; // 32 bits of luck: which breed, what coat, and where the spots are
  hat: (typeof HATS)[number];
  top: (typeof TOPS)[number];
  neck: (typeof NECKS)[number];
  dye: number; // the clothes
  car: (typeof CARS)[number];
  pattern: (typeof PATTERNS)[number];
  paint: number; // the car, or -1 for whatever colour their spot on the grid is
  mark: number; // and what the pattern's painted in
  ownTop?: string;
  ownCar?: string;
}

export const PLAIN: Getup = { dog: 0, hat: "none", top: "none", neck: "scarf", dye: 0, car: "ute", pattern: "plain", paint: -1, mark: 1 };

/** The luck in an account's name. FNV-1a, stirred a bit more so one letter changes everything. */
export function dogFrom(account: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < account.length; i++) h = Math.imul(h ^ account.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export const breedOf = (dog: number): Breed => BREEDS[(dog >>> 7) & 1]!;

/** Whatever a phone sent, as something that's safe to show everybody else. */
export function tidyGetup(raw: unknown, dog: number): Getup {
  const from = (typeof raw === "object" && raw ? raw : {}) as Record<string, unknown>;
  const one = <T extends string>(list: readonly T[], v: unknown, or: T): T => (list.includes(v as T) ? (v as T) : or);
  const number = (v: unknown, low: number, or: number) => (Number.isInteger(v) && (v as number) >= low && (v as number) < DYES ? (v as number) : or);
  const drawn = (v: unknown, [w, h]: readonly [number, number]) => (typeof v === "string" && v.length === w * h && /^[0-9a-f.]*$/.test(v) ? v : undefined);
  const [ownTop, ownCar] = [drawn(from.ownTop, CANVAS.top), drawn(from.ownCar, CANVAS.car)];
  return {
    dog,
    hat: one(HATS, from.hat, PLAIN.hat),
    top: one(TOPS, from.top, PLAIN.top),
    neck: one(NECKS, from.neck, PLAIN.neck),
    dye: number(from.dye, 0, PLAIN.dye),
    car: one(CARS, from.car, PLAIN.car),
    pattern: one(PATTERNS, from.pattern, PLAIN.pattern),
    paint: number(from.paint, -1, PLAIN.paint),
    mark: number(from.mark, 0, PLAIN.mark),
    ...(ownTop && from.top === "own" ? { ownTop } : {}),
    ...(ownCar && from.pattern === "own" ? { ownCar } : {}),
  };
}

/** The two on the front of the box always look like this when nobody's driving them. */
const REGULARS: Record<string, Getup> = {
  Otto: { ...PLAIN, dog: 1944042536, pattern: "stripes", mark: 0 },
  Zali: { ...PLAIN, dog: 547330494, hat: "goggles", neck: "bandana", dye: 5, car: "buggy", pattern: "flames", mark: 1 },
};

/** Something to wear for a dog nobody's driving, and the same thing every time. */
export function dressUp(name: string): Getup {
  if (REGULARS[name]) return { ...REGULARS[name] };
  const dog = dogFrom(name);
  const pick = <T>(list: readonly T[], salt: string): T => list[dogFrom(name + salt) % list.length]!;
  const painted = PATTERNS.filter((p) => p !== "own");
  return { dog, hat: pick(HATS, "hat"), top: pick(TOPS.filter((t) => t !== "own"), "top"), neck: pick(NECKS, "neck"), dye: dogFrom(`${name}dye`) % DYES, car: pick(CARS, "car"), pattern: pick(painted, "pattern"), paint: -1, mark: dogFrom(`${name}mark`) % DYES };
}
