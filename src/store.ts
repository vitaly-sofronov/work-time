import { useSyncExternalStore } from 'react';
import type { Interval, IntervalKind } from './types';
import { dbBulkPut, dbGetAll } from './db';
import { activeInterval, recordEquals } from './logic';

let records: Interval[] = [];
let loaded = false;

const listeners = new Set<() => void>();
const changeListeners = new Set<() => void>();

/** Синхронизация между открытыми вкладками одного браузера */
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('work-time') : null;

async function reloadFromDb(): Promise<void> {
  records = await dbGetAll();
  emit(false);
}

if (channel) {
  channel.onmessage = () => {
    void reloadFromDb();
  };
}

export function subscribeStore(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function getRecords(): Interval[] {
  return records;
}

export function isStoreLoaded(): boolean {
  return loaded;
}

export function useRecords(): Interval[] {
  return useSyncExternalStore(subscribeStore, getRecords);
}

/** Подписка на локальные изменения (для планирования синхронизации) */
export function onChange(cb: () => void): () => void {
  changeListeners.add(cb);
  return () => {
    changeListeners.delete(cb);
  };
}

function emit(notifyChange = true): void {
  for (const cb of listeners) cb();
  if (notifyChange) for (const cb of changeListeners) cb();
}

export async function initStore(): Promise<void> {
  if (loaded) return;
  records = await dbGetAll();
  loaded = true;
  emit(false);
}

function makeInterval(kind: IntervalKind, startMs: number, endMs: number | null, note?: string): Interval {
  return {
    id: crypto.randomUUID(),
    kind,
    startedAt: new Date(startMs).toISOString(),
    endedAt: endMs === null ? null : new Date(endMs).toISOString(),
    ...(note ? { note } : {}),
    updatedAt: new Date().toISOString(),
  };
}

async function commit(updated: Interval[], notifyChange = true): Promise<void> {
  await dbBulkPut(updated);
  const byId = new Map(updated.map((r) => [r.id, r]));
  const rest = records.filter((r) => !byId.has(r.id));
  records = [...rest, ...updated];
  emit(notifyChange);
  channel?.postMessage('changed');
}

function endRecord(active: Interval, nowMs: number): Interval {
  const startMs = Date.parse(active.startedAt);
  const endMs = Math.max(nowMs, startMs);
  return { ...active, endedAt: new Date(endMs).toISOString(), updatedAt: new Date().toISOString() };
}

export async function startWork(nowMs: number = Date.now()): Promise<void> {
  if (activeInterval(records)) return;
  await commit([makeInterval('work', nowMs, null)]);
}

async function switchActive(nextKind: IntervalKind, expected: IntervalKind, nowMs: number): Promise<void> {
  const active = activeInterval(records);
  if (!active || active.kind !== expected) return;
  const finished = endRecord(active, nowMs);
  const next = makeInterval(nextKind, Date.parse(finished.endedAt!), null);
  await commit([finished, next]);
}

export async function startBreak(nowMs: number = Date.now()): Promise<void> {
  await switchActive('break', 'work', nowMs);
}

export async function resumeWork(nowMs: number = Date.now()): Promise<void> {
  await switchActive('work', 'break', nowMs);
}

export async function stopActive(nowMs: number = Date.now()): Promise<void> {
  const active = activeInterval(records);
  if (!active) return;
  await commit([endRecord(active, nowMs)]);
}

export async function saveInterval(record: Interval): Promise<void> {
  await commit([{ ...record, updatedAt: new Date().toISOString() }]);
}

export async function deleteInterval(id: string): Promise<void> {
  const rec = records.find((r) => r.id === id);
  if (!rec) return;
  const ts = new Date().toISOString();
  await commit([{ ...rec, deletedAt: ts, updatedAt: ts }]);
}

export async function restoreInterval(id: string): Promise<void> {
  const rec = records.find((r) => r.id === id);
  if (!rec || !rec.deletedAt) return;
  await commit([{ ...rec, deletedAt: null, updatedAt: new Date().toISOString() }]);
}

/** Импорт записей из резервной копии: слияние по id, побеждает более поздняя запись */
export async function importRecords(imported: Interval[]): Promise<{ added: number; updated: number }> {
  const current = new Map(records.map((r) => [r.id, r]));
  let added = 0;
  let updated = 0;
  const changed: Interval[] = [];
  for (const rec of imported) {
    const cur = current.get(rec.id);
    if (!cur) {
      changed.push(rec);
      added++;
    } else if (rec.updatedAt > cur.updatedAt && !recordEquals(cur, rec)) {
      changed.push(rec);
      updated++;
    }
  }
  if (changed.length) await commit(changed);
  return { added, updated };
}

/** Применяет результат слияния с облаком: изменённые записи пишутся в базу */
export async function applyRemoteRecords(merged: Interval[]): Promise<void> {
  const current = new Map(records.map((r) => [r.id, r]));
  const changed = merged.filter((r) => {
    const cur = current.get(r.id);
    return !cur || !recordEquals(cur, r);
  });
  if (changed.length === 0 && merged.length === records.length) return;
  await dbBulkPut(changed);
  records = merged;
  emit(false);
  if (changed.length) channel?.postMessage('changed');
}
