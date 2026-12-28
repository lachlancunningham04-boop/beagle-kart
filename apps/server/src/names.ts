// Strangers don't get to type a name. They get one of these.

import { randomInt } from "node:crypto";

const FIRST = ["Muddy", "Zippy", "Soggy", "Lucky", "Sandy", "Rusty", "Fluffy", "Cheeky", "Speedy", "Sleepy", "Wobbly", "Bouncy"];
const LAST = ["Paws", "Nose", "Tail", "Ears", "Chops", "Socks", "Bone", "Scout"];

/** One nobody else in the race has. All of them fit in NAME_LENGTH. */
export function publicName(taken: readonly string[]): string {
  const free = FIRST.flatMap((a) => LAST.map((b) => `${a} ${b}`)).filter((name) => !taken.includes(name));
  return free[randomInt(free.length)]!;
}
