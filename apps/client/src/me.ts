// Who's playing on this phone: an account number nobody ever sees, and what they turn up in.
// There's nothing to sign up for yet. The number is made up the first time and kept here, and
// whichever dog comes out of it is theirs.

import { CALLED, CANVAS, type Getup, PLAIN, breedOf, dogFrom, tidyGetup } from "@beagle/protocol";

const ACCOUNT = "beagle-kart:account";
const GETUP = "beagle-kart:getup";
const DRAWN = "beagle-kart:drawn:";

function kept(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // Private window: a different dog every time.
  }
}

function keep(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // As above.
  }
}

function signUp(): string {
  const made = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
  keep(ACCOUNT, made);
  return made;
}

export const account = kept(ACCOUNT) ?? signUp();
const dog = dogFrom(account);
export const breed = breedOf(dog);
/** Otto or Zali. */
export const called = CALLED[breed];

function read(): unknown {
  try {
    return JSON.parse(kept(GETUP) ?? "null") ?? PLAIN;
  } catch {
    return PLAIN;
  }
}

let wearing = tidyGetup(read(), dog);
export const getup = (): Getup => wearing;
export function wear(next: Getup): void {
  wearing = tidyGetup(next, dog);
  keep(GETUP, JSON.stringify(wearing));
}

export type Canvas = keyof typeof CANVAS;
/** What they've painted. It's kept whether they've got it on or not. */
export function drawing(what: Canvas): string | null {
  const drawn = kept(DRAWN + what);
  const [wide, high] = CANVAS[what];
  return drawn?.length === wide * high ? drawn : null;
}
export const keepDrawing = (what: Canvas, drawn: string): void => keep(DRAWN + what, drawn);
