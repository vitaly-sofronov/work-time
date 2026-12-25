const pad = (n: number) => String(n).padStart(2, '0');

const weekdayShortFmt = new Intl.DateTimeFormat('ru-RU', { weekday: 'short' });
const weekdayLongFmt = new Intl.DateTimeFormat('ru-RU', { weekday: 'long' });
const dayMonthFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' });
const dayMonthShortFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' });
const monthYearFmt = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' });

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function plural(n: number, forms: [string, string, string]): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return forms[2];
  if (last > 1 && last < 5) return forms[1];
  if (last === 1) return forms[0];
  return forms[2];
}

export function toDayKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function dayKeyOfIso(iso: string): string {
  return toDayKey(new Date(iso));
}

export function parseDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

/** Понедельник — первый день недели */
export function startOfWeek(d: Date): Date {
  const s = startOfDay(d);
  const wd = (s.getDay() + 6) % 7;
  return addDays(s, -wd);
}

export function formatTime(value: string | Date): string {
  const d = typeof value === 'string' ? new Date(value) : value;
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** «22 дек. 09:12» */
export function formatDateTimeShort(value: string | Date): string {
  const d = typeof value === 'string' ? new Date(value) : value;
  return `${dayMonthShortFmt.format(d)} ${formatTime(d)}`;
}

/** «сегодня в 14:22», «вчера в 18:05» или «22 дек. 09:12» */
export function formatStamp(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  const day = toDayKey(d);
  const time = formatTime(d);
  if (day === toDayKey(now)) return `сегодня в ${time}`;
  if (day === toDayKey(addDays(now, -1))) return `вчера в ${time}`;
  return formatDateTimeShort(d);
}

/** «Сегодня», «Вчера» или «пн, 23 декабря» */
export function formatDayTitle(key: string, now: Date = new Date()): string {
  const d = parseDayKey(key);
  const diff = Math.round((startOfDay(d).getTime() - startOfDay(now).getTime()) / 86400000);
  if (diff === 0) return 'Сегодня';
  if (diff === -1) return 'Вчера';
  if (diff === 1) return 'Завтра';
  const base = `${weekdayShortFmt.format(d)}, ${dayMonthFmt.format(d)}`;
  return d.getFullYear() === now.getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

/** «Понедельник, 23 декабря» */
export function formatDayLong(key: string): string {
  const d = parseDayKey(key);
  return capitalize(`${weekdayLongFmt.format(d)}, ${dayMonthFmt.format(d)}`);
}

export function formatDuration(ms: number): string {
  const totalMin = Math.round(Math.max(0, ms) / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m} мин`;
  if (m === 0) return `${h} ч`;
  return `${h} ч ${m} мин`;
}

export function formatStopwatch(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

export type PeriodType = 'day' | 'week' | 'month';

export interface PeriodRange {
  /** включительно, мс */
  from: number;
  /** исключительно, мс */
  to: number;
  label: string;
}

export function getPeriodRange(type: PeriodType, offset: number, now: Date): PeriodRange {
  if (type === 'day') {
    const start = addDays(startOfDay(now), offset);
    const end = addDays(start, 1);
    let label: string;
    if (offset === 0) label = 'Сегодня';
    else if (offset === -1) label = 'Вчера';
    else {
      const base = `${weekdayShortFmt.format(start)}, ${dayMonthFmt.format(start)}`;
      label = capitalize(
        start.getFullYear() === now.getFullYear() ? base : `${base} ${start.getFullYear()}`,
      );
    }
    return { from: start.getTime(), to: end.getTime(), label };
  }
  if (type === 'week') {
    const start = addDays(startOfWeek(now), offset * 7);
    const last = addDays(start, 6);
    const end = addDays(start, 7);
    const label =
      start.getMonth() === last.getMonth()
        ? `${start.getDate()}–${dayMonthShortFmt.format(last)}`
        : `${dayMonthShortFmt.format(start)} – ${dayMonthShortFmt.format(last)}`;
    return { from: start.getTime(), to: end.getTime(), label };
  }
  const start = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const end = new Date(now.getFullYear(), now.getMonth() + offset + 1, 1);
  const label = capitalize(monthYearFmt.format(start).replace(/\s*г\.$/, ''));
  return { from: start.getTime(), to: end.getTime(), label };
}
