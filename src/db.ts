import { openDB, type IDBPDatabase } from 'idb';
import type { Interval } from './types';

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB('work-time', 1, {
      upgrade(db) {
        db.createObjectStore('intervals', { keyPath: 'id' });
      },
    });
  }
  return dbPromise;
}

export async function dbGetAll(): Promise<Interval[]> {
  const db = await getDb();
  return (await db.getAll('intervals')) as Interval[];
}

export async function dbPut(record: Interval): Promise<void> {
  const db = await getDb();
  await db.put('intervals', record);
}

export async function dbBulkPut(records: Interval[]): Promise<void> {
  if (records.length === 0) return;
  const db = await getDb();
  const tx = db.transaction('intervals', 'readwrite');
  for (const r of records) void tx.store.put(r);
  await tx.done;
}
