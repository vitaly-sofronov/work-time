import { useSyncExternalStore } from 'react';
import { APPEARANCES, THEME_IDS, type Appearance, type ThemeId } from './theme';

export interface SyncConfig {
  owner: string;
  repo: string;
  path: string;
  token: string;
}

export const REMINDER_IDS = ['workStart', 'lunchStart', 'lunchEnd', 'workEnd'] as const;
export type ReminderId = (typeof REMINDER_IDS)[number];

export interface ReminderRule {
  enabled: boolean;
  time: string;
  /** Дни недели: 1 — понедельник … 7 — воскресенье */
  days: number[];
}

export type ReminderRules = Record<ReminderId, ReminderRule>;

export const DEFAULT_DAYS = [1, 2, 3, 4, 5];
export const DEFAULT_REMINDER_TIMES: Record<ReminderId, string> = {
  workStart: '09:00',
  lunchStart: '13:00',
  lunchEnd: '14:00',
  workEnd: '18:00',
};

export interface Settings {
  normHours: number;
  reminders: ReminderRules;
  theme: ThemeId;
  appearance: Appearance;
  sync: SyncConfig;
}

const KEY = 'work-time:settings';
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function defaultReminders(): ReminderRules {
  return {
    workStart: { enabled: false, time: DEFAULT_REMINDER_TIMES.workStart, days: [...DEFAULT_DAYS] },
    lunchStart: { enabled: false, time: DEFAULT_REMINDER_TIMES.lunchStart, days: [...DEFAULT_DAYS] },
    lunchEnd: { enabled: false, time: DEFAULT_REMINDER_TIMES.lunchEnd, days: [...DEFAULT_DAYS] },
    workEnd: { enabled: false, time: DEFAULT_REMINDER_TIMES.workEnd, days: [...DEFAULT_DAYS] },
  };
}

const DEFAULTS: Settings = {
  normHours: 8,
  reminders: defaultReminders(),
  theme: 'mint',
  appearance: 'auto',
  sync: { owner: '', repo: '', path: 'data.json', token: '' },
};

/** Приводит произвольный объект к корректным правилам напоминаний; null — если данных нет */
export function normalizeReminders(input: unknown): ReminderRules | null {
  if (!input || typeof input !== 'object') return null;
  const src = input as Record<string, unknown>;
  const result = defaultReminders();
  let anyValid = false;
  for (const id of REMINDER_IDS) {
    const raw = src[id];
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as { enabled?: unknown; time?: unknown; days?: unknown };
    const time = typeof r.time === 'string' && TIME_RE.test(r.time) ? r.time : DEFAULT_REMINDER_TIMES[id];
    const days = Array.isArray(r.days)
      ? [
          ...new Set(
            r.days.filter((d): d is number => typeof d === 'number' && Number.isInteger(d) && d >= 1 && d <= 7),
          ),
        ].sort((a, b) => a - b)
      : [...DEFAULT_DAYS];
    result[id] = { enabled: Boolean(r.enabled), time, days };
    anyValid = true;
  }
  return anyValid ? result : null;
}

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<Settings> & {
      reminderEnabled?: boolean;
      reminderTime?: string;
    };
    const theme = THEME_IDS.includes(parsed.theme as ThemeId) ? (parsed.theme as ThemeId) : DEFAULTS.theme;
    const appearance = APPEARANCES.includes(parsed.appearance as Appearance)
      ? (parsed.appearance as Appearance)
      : DEFAULTS.appearance;
    const normHours =
      typeof parsed.normHours === 'number' && parsed.normHours >= 0 && parsed.normHours <= 24
        ? parsed.normHours
        : DEFAULTS.normHours;
    let reminders = normalizeReminders(parsed.reminders);
    if (!reminders) {
      reminders = defaultReminders();
      // Миграция старого напоминания «смена не закрыта» → «Конец работы»
      if (parsed.reminderEnabled === true) {
        reminders.workEnd = {
          enabled: true,
          time:
            typeof parsed.reminderTime === 'string' && TIME_RE.test(parsed.reminderTime)
              ? parsed.reminderTime
              : '19:00',
          days: [1, 2, 3, 4, 5, 6, 7],
        };
      }
    }
    return {
      normHours,
      reminders,
      theme,
      appearance,
      sync: { ...DEFAULTS.sync, ...(parsed.sync ?? {}) },
    };
  } catch {
    return DEFAULTS;
  }
}

let current: Settings = load();
const listeners = new Set<() => void>();

export function getSettings(): Settings {
  return current;
}

export function subscribeSettings(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribeSettings, () => current);
}

export function saveSettings(next: Settings): void {
  current = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  for (const cb of listeners) cb();
}

export function isSyncConfigured(s: Settings = current): boolean {
  return Boolean(s.sync.owner.trim() && s.sync.repo.trim() && s.sync.token.trim());
}
