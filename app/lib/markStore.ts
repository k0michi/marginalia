/**
 * Marks live in IndexedDB in this browser only. All of them are read once
 * and kept in memory; a new mark is added to both.
 */
import { useSyncExternalStore } from "react";
import { idLedger } from "~/wiki";
import { groupMarks, type Grade, type Mark } from "./marks";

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

function done(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

let database: Promise<IDBDatabase> | undefined;
let marks: Mark[] = [];
let groups: Map<string, Mark[]> | undefined;
const listeners = new Set<() => void>();

function changed() {
  groups = groupMarks(marks, idLedger);
  for (const listener of listeners) listener();
}

function load() {
  if (database) return;
  database = openDatabase();
  database
    .then((db) => new Promise<Mark[]>((resolve, reject) => {
      const request = db.transaction(storeName).objectStore(storeName).getAll();
      request.onsuccess = () => resolve(request.result as Mark[]);
      request.onerror = () => reject(request.error);
    }))
    .then((stored) => {
      marks = [...stored, ...marks];
      changed();
    })
    .catch((error) => {
      console.error("Marks could not be read", error);
      changed();
    });
}

export async function addMark(id: string, grade: Grade) {
  const mark: Mark = { id, grade, at: Date.now() };
  marks = [...marks, mark];
  changed();
  load();
  try {
    const db = await database!;
    const transaction = db.transaction(storeName, "readwrite");
    transaction.objectStore(storeName).add(mark);
    await done(transaction);
  } catch (error) {
    console.error("The mark could not be saved", error);
  }
}

const none: Mark[] = [];
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  load();
  return () => {
    listeners.delete(listener);
  };
};

/** The marks of a block, oldest first; undefined until they have been read, and on the server. */
export function useMarks(id: string): Mark[] | undefined {
  return useSyncExternalStore(subscribe, () => (groups ? groups.get(id) ?? none : undefined), () => undefined);
}
