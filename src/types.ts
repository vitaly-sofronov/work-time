export type IntervalKind = 'work' | 'break';

export interface Interval {
  id: string;
  kind: IntervalKind;
  /** ISO 8601, UTC */
  startedAt: string;
  /** ISO 8601, UTC; null — интервал ещё идёт */
  endedAt: string | null;
  note?: string;
  updatedAt: string;
  /** Мягкое удаление для синхронизации (tombstone) */
  deletedAt?: string | null;
}
