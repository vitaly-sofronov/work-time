import type { Interval } from './types';
import { dayKeyOfIso, formatTime, toDayKey } from './time';
import { durationMs } from './logic';

function escapeCell(value: string): string {
  return /[";\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function buildCsv(records: Interval[], nowMs: number): string {
  const rows: string[][] = [['Дата', 'Тип', 'Начало', 'Окончание', 'Длительность (мин)', 'Заметка']];
  const sorted = records
    .filter((r) => !r.deletedAt)
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  for (const r of sorted) {
    const [y, m, d] = dayKeyOfIso(r.startedAt).split('-');
    rows.push([
      `${d}.${m}.${y}`,
      r.kind === 'work' ? 'Работа' : 'Обед',
      formatTime(r.startedAt),
      r.endedAt ? formatTime(r.endedAt) : '',
      String(Math.round(durationMs(r, nowMs) / 60000)),
      r.note ?? '',
    ]);
  }
  return '\uFEFF' + rows.map((row) => row.map(escapeCell).join(';')).join('\r\n');
}

export function downloadCsv(records: Interval[], nowMs: number): void {
  const csv = buildCsv(records, nowMs);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `work-time-${toDayKey(new Date(nowMs))}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
