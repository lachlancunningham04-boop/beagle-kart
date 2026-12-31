// Handing a built town to the race server, and getting one back, so everyone races on the same file.

import { QUICK, RACES, TOWNS, withHumps, type QuickRace, type RaceNotice, type TownKey } from "@beagle/protocol";
import type { TownFile } from "@beagle/town";

/** Puts our town on the server, squeezed to the size of a photo, and gives back its key. */
export async function shareTown(town: TownFile): Promise<string> {
  const squeezed = new Blob([JSON.stringify(town)]).stream().pipeThrough(new CompressionStream("gzip"));
  const body = await new Response(squeezed).arrayBuffer();
  const answer = await fetch(`./${TOWNS}`, { method: "POST", headers: { "Content-Type": "application/gzip" }, body });
  if (answer.ok) return ((await answer.json()) as TownKey).key;
  throw answer.status === 429
    ? trouble(503, "Too many towns on the go right now. Try again in a minute.")
    : trouble(409, "The race server can't use this town. Build it again and have another go.");
}

/** Which road the race with this code is on. */
export async function findRace(code: string): Promise<RaceNotice> {
  const answer = await fetch(`./${RACES}/${code}`);
  if (!answer.ok) throw trouble(answer.status, "no such race");
  return (await answer.json()) as RaceNotice;
}

/** A public race with a seat going. There always is one, unless the server is full. */
export async function findQuick(): Promise<QuickRace> {
  const answer = await fetch(`./${QUICK}`);
  if (!answer.ok) throw trouble(503, "Every race is full right now. Try again in a minute.");
  return (await answer.json()) as QuickRace;
}

/** Whether this is a town's key on the server, not the name of one built on this phone. */
export const isKey = (text: string | null): text is string => /^[0-9a-f]{32}$/.test(text ?? "");

export async function fetchTown(key: string): Promise<TownFile> {
  const answer = await fetch(`./${TOWNS}/${key}`);
  if (!answer.ok) throw trouble(answer.status, "no such town");
  return bumpy((await answer.json()) as TownFile);
}

/** A town built before you could jump off things has its bumps on the road already, and only needs telling. */
export const bumpy = (file: TownFile): TownFile => ({ ...file, course: withHumps(file.course, file.bumps) });

const trouble = (code: number, message: string) => Object.assign(new Error(message), { code });
