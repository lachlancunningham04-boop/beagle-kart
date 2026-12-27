// The towns built on this device, kept in the browser's own storage.

import type { TownFile } from "@beagle/town";

const STORE = "towns";

function open(): Promise<IDBDatabase> {
  return new Promise((done, fail) => {
    const ask = indexedDB.open("beagle-kart", 1);
    ask.onupgradeneeded = () => ask.result.createObjectStore(STORE);
    ask.onsuccess = () => done(ask.result);
    ask.onerror = () => fail(ask.error);
  });
}

async function use<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((done, fail) => {
      const deal = db.transaction(STORE, mode);
      const ask = act(deal.objectStore(STORE));
      deal.oncomplete = () => done(ask.result);
      deal.onabort = deal.onerror = () => fail(deal.error ?? ask.error);
    });
  } finally {
    db.close();
  }
}

/** Saves a town under its lap's id, over the top of any earlier go at the same one. */
export const keep = (file: TownFile) => use("readwrite", (store) => store.put(file, file.course.id));

export const take = async (id: string): Promise<TownFile | null> => {
  const file = (await use("readonly", (store) => store.get(id))) as TownFile | undefined;
  return file?.version === 1 ? file : null;
};

export const all = async (): Promise<TownFile[]> => {
  const files = (await use("readonly", (store) => store.getAll())) as TownFile[];
  return files.filter((file) => file.version === 1);
};

export const drop = (id: string) => use("readwrite", (store) => store.delete(id));
