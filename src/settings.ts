import { useSyncExternalStore } from 'react';

export interface SyncConfig {
  owner: string;
  repo: string;
  path: string;
  token: string;
}

export interface Settings {
  normHours: number;
  reminderEnabled: boolean;
  reminderTime: string;
  sync: SyncConfig;
}

const KEY = 'work-time:settings';

const DEFAULTS: Settings = {
  normHours: 8,
  reminderEnabled: false,
  reminderTime: '19:00',
  sync: { owner: '', repo: '', path: 'data.json', token: '' },
};

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return {
      ...DEFAULTS,
      ...parsed,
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

export function useSettings(): Settings {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    () => current,
  );
}

export function saveSettings(next: Settings): void {
  current = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  for (const cb of listeners) cb();
}

export function isSyncConfigured(s: Settings = current): boolean {
  return Boolean(s.sync.owner.trim() && s.sync.repo.trim() && s.sync.token.trim());
}
