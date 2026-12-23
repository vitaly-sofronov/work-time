import { useSyncExternalStore } from 'react';
import { APPEARANCES, THEME_IDS, type Appearance, type ThemeId } from './theme';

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
  theme: ThemeId;
  appearance: Appearance;
  sync: SyncConfig;
}

const KEY = 'work-time:settings';

const DEFAULTS: Settings = {
  normHours: 8,
  reminderEnabled: false,
  reminderTime: '19:00',
  theme: 'mint',
  appearance: 'auto',
  sync: { owner: '', repo: '', path: 'data.json', token: '' },
};

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    const theme = THEME_IDS.includes(parsed.theme as ThemeId) ? (parsed.theme as ThemeId) : DEFAULTS.theme;
    const appearance = APPEARANCES.includes(parsed.appearance as Appearance)
      ? (parsed.appearance as Appearance)
      : DEFAULTS.appearance;
    return {
      ...DEFAULTS,
      ...parsed,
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
