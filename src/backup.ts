import type { Interval } from './types';
import { importRecords } from './store';
import { APPEARANCES, THEME_IDS, type Appearance, type ThemeId } from './theme';
import { normalizeReminders, type Settings } from './settings';
import { toDayKey } from './time';

export interface BackupSettings {
  normHours: number;
  reminders: Settings['reminders'];
  theme: ThemeId;
  appearance: Appearance;
}

export interface BackupFile {
  app: 'work-time';
  version: 1;
  exportedAt: string;
  /** Все записи, включая корзину (tombstone), чтобы удаления корректно переносились */
  records: Interval[];
  /** Без данных синхронизации и токена */
  settings: BackupSettings;
}

export function buildBackup(records: Interval[], settings: Settings): BackupFile {
  return {
    app: 'work-time',
    version: 1,
    exportedAt: new Date().toISOString(),
    records: records.map((r) => ({ ...r })),
    settings: {
      normHours: settings.normHours,
      reminders: settings.reminders,
      theme: settings.theme,
      appearance: settings.appearance,
    },
  };
}

export function downloadBackup(records: Interval[], settings: Settings): void {
  const json = JSON.stringify(buildBackup(records, settings), null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `work-time-backup-${toDayKey(new Date())}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function parseRecord(raw: unknown): Interval | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id) return null;
  if (r.kind !== 'work' && r.kind !== 'break') return null;
  if (typeof r.startedAt !== 'string' || Number.isNaN(Date.parse(r.startedAt))) return null;
  if (r.endedAt !== null && typeof r.endedAt !== 'string') return null;
  if (typeof r.endedAt === 'string' && Number.isNaN(Date.parse(r.endedAt))) return null;
  return {
    id: r.id,
    kind: r.kind,
    startedAt: r.startedAt,
    endedAt: typeof r.endedAt === 'string' ? r.endedAt : null,
    ...(typeof r.note === 'string' && r.note ? { note: r.note } : {}),
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : new Date().toISOString(),
    ...(typeof r.deletedAt === 'string' ? { deletedAt: r.deletedAt } : {}),
  };
}

export function parseBackup(text: string): BackupFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Файл не является корректным JSON');
  }
  if (!data || typeof data !== 'object') throw new Error('Неверный формат файла');
  const d = data as { app?: unknown; records?: unknown; exportedAt?: unknown; settings?: unknown };
  if (d.app !== 'work-time' || !Array.isArray(d.records)) {
    throw new Error('Это не файл резервной копии «Рабочее время»');
  }
  const records: Interval[] = [];
  for (const raw of d.records) {
    const rec = parseRecord(raw);
    if (rec) records.push(rec);
  }
  if (records.length === 0 && d.records.length > 0) {
    throw new Error('В файле нет корректных записей');
  }
  return {
    app: 'work-time',
    version: 1,
    exportedAt: typeof d.exportedAt === 'string' ? d.exportedAt : '',
    records,
    settings: (d.settings ?? {}) as BackupSettings,
  };
}

export interface ImportResult {
  added: number;
  updated: number;
  settingsApplied: boolean;
}

/** Сливает записи из копии с текущими (LWW) и применяет настройки, не трогая синхронизацию */
export async function importBackup(
  file: BackupFile,
  current: Settings,
  save: (next: Settings) => void,
): Promise<ImportResult> {
  const { added, updated } = await importRecords(file.records);
  let settingsApplied = false;
  const s = file.settings as Partial<BackupSettings> | undefined;
  if (s && typeof s === 'object') {
    const normalizedReminders = normalizeReminders(s.reminders);
    const theme = THEME_IDS.includes(s.theme as ThemeId) ? (s.theme as ThemeId) : current.theme;
    const appearance = APPEARANCES.includes(s.appearance as Appearance)
      ? (s.appearance as Appearance)
      : current.appearance;
    const normHours =
      typeof s.normHours === 'number' && s.normHours >= 0 && s.normHours <= 24
        ? s.normHours
        : current.normHours;
    if (
      normalizedReminders !== null ||
      s.theme !== undefined ||
      s.appearance !== undefined ||
      s.normHours !== undefined
    ) {
      save({
        ...current,
        normHours,
        reminders: normalizedReminders ?? current.reminders,
        theme,
        appearance,
      });
      settingsApplied = true;
    }
  }
  return { added, updated, settingsApplied };
}
