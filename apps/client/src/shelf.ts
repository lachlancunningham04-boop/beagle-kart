// The towns built on this device, and the cards collected on it, kept in the browser's own storage.

import type { TownFile } from "@beagle/town";
import { bumpy } from "./race/towns";

function open(name: string, store: string): Promise<IDBDatabase> {
  return new Promise((done, fail) => {
    const ask = indexedDB.open(name, 1);
    ask.onupgradeneeded = () => ask.result.createObjectStore(store);
    ask.onsuccess = () => done(ask.result);
    ask.onerror = () => fail(ask.error);
  });
}

/** One shelf to itself, so adding another never means moving what's on the first. */
const shelf = (name: string, store: string) => async <T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const db = await open(name, store);
  try {
    return await new Promise<T>((done, fail) => {
      const deal = db.transaction(store, mode);
      const ask = act(deal.objectStore(store));
      deal.oncomplete = () => done(ask.result);
      deal.onabort = deal.onerror = () => fail(deal.error ?? ask.error);
    });
  } finally {
    db.close();
  }
};

const use = shelf("beagle-kart", "towns");
const album = shelf("beagle-kart-cards", "cards");

/** Saves a town under its lap's id, over the top of any earlier go at the same one. */
export const keep = (file: TownFile) => use("readwrite", (store) => store.put(file, file.course.id));

export const take = async (id: string): Promise<TownFile | null> => {
  const file = (await use("readonly", (store) => store.get(id))) as TownFile | undefined;
  return file?.version === 1 ? bumpy(file) : null;
};

export const all = async (): Promise<TownFile[]> => {
  const files = (await use("readonly", (store) => store.getAll())) as TownFile[];
  return files.filter((file) => file.version === 1).map(bumpy);
};

export const drop = (id: string) => use("readwrite", (store) => store.delete(id));

/** A holiday card, from tapping something famous on the way past. */
export interface Card {
  id: string;
  name: string;
  town: string; // where it was seen from
  picture: string;
  moved?: boolean; // the real one was further out of town
  on: number; // when, in milliseconds
}

export const stick = (card: Card) => album("readwrite", (store) => store.put(card, card.id));
export const cards = async (): Promise<Card[]> => (await album("readonly", (store) => store.getAll())) as Card[];
