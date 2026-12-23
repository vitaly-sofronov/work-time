import type { Interval } from './types';
import { dayKeyOfIso } from './time';

export function activeInterval(records: Interval[]): Interval | null {
  let active: Interval | null = null;
  for (const r of records) {
    if (r.deletedAt || r.endedAt !== null) continue;
    if (!active || r.startedAt > active.startedAt) active = r;
  }
  return active;
}

export function durationMs(r: Interval, nowMs: number): number {
  const start = Date.parse(r.startedAt);
  const end = r.endedAt ? Date.parse(r.endedAt) : nowMs;
  return Math.max(0, end - start);
}

export interface Totals {
  workMs: number;
  breakMs: number;
  presenceMs: number;
}

export function totalsOf(records: Interval[], nowMs: number): Totals {
  let workMs = 0;
  let breakMs = 0;
  for (const r of records) {
    if (r.deletedAt) continue;
    const d = durationMs(r, nowMs);
    if (r.kind === 'work') workMs += d;
    else breakMs += d;
  }
  return { workMs, breakMs, presenceMs: workMs + breakMs };
}

export function recordsOfDay(records: Interval[], dayKey: string): Interval[] {
  return records
    .filter((r) => !r.deletedAt && dayKeyOfIso(r.startedAt) === dayKey)
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
}

export function recordsInRange(records: Interval[], fromMs: number, toMs: number): Interval[] {
  return records
    .filter((r) => {
      if (r.deletedAt) return false;
      const t = Date.parse(r.startedAt);
      return t >= fromMs && t < toMs;
    })
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
}

export interface DayGroup {
  day: string;
  records: Interval[];
  totals: Totals;
}

/** Дни с записями, новые сверху. День определяется по началу интервала. */
export function groupByDay(records: Interval[], nowMs: number): DayGroup[] {
  const map = new Map<string, Interval[]>();
  for (const r of records) {
    if (r.deletedAt) continue;
    const key = dayKeyOfIso(r.startedAt);
    const list = map.get(key);
    if (list) list.push(r);
    else map.set(key, [r]);
  }
  const groups: DayGroup[] = [];
  for (const [day, list] of map) {
    list.sort((a, b) => a.startedAt.localeCompare(b.startedAt));
    groups.push({ day, records: list, totals: totalsOf(list, nowMs) });
  }
  groups.sort((a, b) => b.day.localeCompare(a.day));
  return groups;
}

/** Слияние по id: побеждает запись с более поздним updatedAt */
export function mergeRecords(local: Interval[], remote: Interval[]): Interval[] {
  const map = new Map<string, Interval>();
  for (const r of local) map.set(r.id, r);
  for (const r of remote) {
    const cur = map.get(r.id);
    if (!cur || r.updatedAt > cur.updatedAt) map.set(r.id, r);
  }
  return [...map.values()];
}

export function recordEquals(a: Interval, b: Interval): boolean {
  return (
    a.id === b.id &&
    a.kind === b.kind &&
    a.startedAt === b.startedAt &&
    a.endedAt === b.endedAt &&
    (a.note ?? '') === (b.note ?? '') &&
    a.updatedAt === b.updatedAt &&
    (a.deletedAt ?? null) === (b.deletedAt ?? null)
  );
}

export function recordsFingerprint(records: Interval[]): string {
  return JSON.stringify(
    [...records]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((r) => [r.id, r.kind, r.startedAt, r.endedAt, r.note ?? '', r.updatedAt, r.deletedAt ?? null]),
  );
}
