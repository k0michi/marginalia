/**
 * Marks live in IndexedDB in this browser only. All of them are read once
 * and kept in memory; every change goes to both.
 */
import { useSyncExternalStore } from "react";
import { idLedger } from "~/marginalia";
import { groupMarks, newMarks, type Grade, type Mark } from "./marks";

/** A mark with its key in the database, to delete it by. */
export type StoredMark = Mark & { key: IDBValidKey };

const databaseName = "marginalia";
const storeName = "marks";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName, { autoIncrement: true });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

const result = <T,>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

function done(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

type State = { marks: StoredMark[]; groups: Map<string, Mark[]> };

let database: Promise<IDBDatabase> | undefined;
let state: State | undefined;
const listeners = new Set<() => void>();

function set(marks: StoredMark[]) {
  state = { marks, groups: groupMarks(marks, idLedger) };
  for (const listener of listeners) listener();
}

/** Opens the database and reads every mark once; resolves when both are done. */
function load() {
  database ??= openDatabase().then(async (db) => {
    try {
      const store = db.transaction(storeName).objectStore(storeName);
      const [values, keys] = await Promise.all([result(store.getAll()), result(store.getAllKeys())]);
      set((values as Mark[]).map((mark, index) => ({ ...mark, key: keys[index] })));
    } catch (error) {
      console.error("Marks could not be read", error);
      set([]);
    }
    return db;
  });
  // Without IndexedDB (private windows in some browsers) the page still works, with no marks.
  database.catch((error) => {
    console.error("Marks are not available", error);
    set([]);
  });
  return database;
}

/** Adds marks in one transaction and returns them with their keys. */
async function store(marks: Mark[]): Promise<StoredMark[]> {
  const db = await load();
  const transaction = db.transaction(storeName, "readwrite");
  const objects = transaction.objectStore(storeName);
  const keys = Promise.all(marks.map((mark) => result(objects.add(mark))));
  await done(transaction);
  const resolved = await keys;
  return marks.map((mark, index) => ({ ...mark, key: resolved[index] }));
}

export async function addMark(id: string, grade: Grade) {
  try {
    const [stored] = await store([{ id, grade, at: Date.now() }]);
    set([...(state?.marks ?? []), stored]);
  } catch (error) {
    console.error("The mark could not be saved", error);
  }
}

export async function deleteMark(key: IDBValidKey) {
  const db = await load();
  const transaction = db.transaction(storeName, "readwrite");
  transaction.objectStore(storeName).delete(key);
  await done(transaction);
  set((state?.marks ?? []).filter((mark) => mark.key !== key));
}

/** Adds the marks this browser does not have yet; returns how many were added. */
export async function importMarks(marks: Mark[]) {
  await load();
  const added = newMarks(state?.marks ?? [], marks);
  if (added.length > 0) set([...(state?.marks ?? []), ...(await store(added))]);
  return added.length;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  void load();
  return () => {
    listeners.delete(listener);
  };
};

const none: Mark[] = [];

/** The marks of a block, oldest first; undefined until they have been read, and on the server. */
export function useMarks(id: string): Mark[] | undefined {
  return useSyncExternalStore(subscribe, () => (state ? state.groups.get(id) ?? none : undefined), () => undefined);
}

/** Every stored mark in the order it was added; undefined until read, and on the server. */
export function useAllMarks(): StoredMark[] | undefined {
  return useSyncExternalStore(subscribe, () => state?.marks, () => undefined);
}
