import { useSyncExternalStore } from 'react';
import type { Interval } from './types';
import { applyRemoteRecords, getRecords, onChange } from './store';
import { getSettings, isSyncConfigured, type SyncConfig } from './settings';
import { mergeRecords, recordsFingerprint } from './logic';

export type SyncStatus = 'off' | 'idle' | 'syncing' | 'ok' | 'error';

export interface SyncState {
  status: SyncStatus;
  message?: string;
  lastSyncAt?: string;
}

const LAST_KEY = 'work-time:last-sync';
const API = 'https://api.github.com';

class HttpError extends Error {
  constructor(public readonly status: number) {
    super(`HTTP ${status}`);
  }
}

const listeners = new Set<() => void>();
let state: SyncState = {
  status: isSyncConfigured() ? 'idle' : 'off',
  lastSyncAt: localStorage.getItem(LAST_KEY) ?? undefined,
};
let inited = false;
let inFlight: Promise<void> | null = null;
let debounceTimer: number | undefined;
let retryTimer: number | undefined;
let retryAttempt = 0;
/** Есть локальные изменения, которые ещё не подтверждены облаком */
let pending = false;

function setState(next: SyncState): void {
  state = next;
  if (next.lastSyncAt) localStorage.setItem(LAST_KEY, next.lastSyncAt);
  for (const cb of listeners) cb();
}

export function getSyncState(): SyncState {
  return state;
}

export function useSyncState(): SyncState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    getSyncState,
  );
}

function clearRetry(): void {
  if (retryTimer !== undefined) {
    window.clearTimeout(retryTimer);
    retryTimer = undefined;
  }
  retryAttempt = 0;
}

function scheduleRetry(): void {
  if (retryTimer !== undefined || !isSyncConfigured()) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  const delay = Math.min(60000, 4000 * 2 ** retryAttempt);
  retryAttempt = Math.min(retryAttempt + 1, 4);
  retryTimer = window.setTimeout(() => {
    retryTimer = undefined;
    void syncNow();
  }, delay);
}

function contentsUrl(s: SyncConfig): string {
  const path = (s.path.trim() || 'data.json').replace(/^\/+/, '');
  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  return `${API}/repos/${encodeURIComponent(s.owner.trim())}/${encodeURIComponent(s.repo.trim())}/contents/${encodedPath}`;
}

function headers(s: SyncConfig): Record<string, string> {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${s.token.trim()}`,
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

function b64encode(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function b64decode(b64: string): string {
  const bin = atob(b64.replace(/\s/g, ''));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

interface RemoteFile {
  sha: string | null;
  records: Interval[];
  fingerprint: string;
}

async function pull(s: SyncConfig, keepalive: boolean): Promise<RemoteFile> {
  const res = await fetch(contentsUrl(s), { headers: headers(s), cache: 'no-store', keepalive });
  if (res.status === 404) return { sha: null, records: [], fingerprint: recordsFingerprint([]) };
  if (!res.ok) throw new HttpError(res.status);
  const json = (await res.json()) as { content?: string; sha?: string };
  const text = b64decode(json.content ?? '');
  let records: Interval[] = [];
  if (text.trim()) {
    const parsed = JSON.parse(text) as { records?: Interval[] };
    if (Array.isArray(parsed.records)) records = parsed.records;
  }
  return { sha: json.sha ?? null, records, fingerprint: recordsFingerprint(records) };
}

async function push(s: SyncConfig, merged: Interval[], sha: string | null, keepalive: boolean): Promise<void> {
  const payload = JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), records: merged });
  const body: Record<string, unknown> = {
    message: `sync: ${new Date().toISOString()}`,
    content: b64encode(payload),
  };
  if (sha) body.sha = sha;
  const res = await fetch(contentsUrl(s), {
    method: 'PUT',
    headers: { ...headers(s), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    keepalive,
  });
  if (!res.ok) throw new HttpError(res.status);
}

function isConflict(err: unknown): boolean {
  return err instanceof HttpError && (err.status === 409 || err.status === 422);
}

function isTransient(err: unknown): boolean {
  if (!(err instanceof HttpError)) return true;
  return err.status >= 500 || err.status === 408 || err.status === 429 || err.status === 409 || err.status === 422;
}

export function describeSyncError(err: unknown): string {
  if (err instanceof HttpError) {
    if (err.status === 401) return 'Неверный токен GitHub';
    if (err.status === 403) return 'Нет прав на запись — проверьте права токена (Contents: Read and write)';
    if (err.status === 404) return 'Репозиторий или файл не найдены — проверьте настройки';
    if (err.status === 409 || err.status === 422) return 'Конфликт версий — попробуйте ещё раз';
    return `Ошибка GitHub (${err.status})`;
  }
  if (err instanceof SyntaxError) return 'Файл данных повреждён';
  return 'Нет связи с GitHub';
}

async function doSync(keepalive: boolean): Promise<void> {
  const s = getSettings().sync;
  if (!isSyncConfigured()) {
    setState({ status: 'off', lastSyncAt: state.lastSyncAt });
    return;
  }
  pending = false;
  setState({ status: 'syncing', lastSyncAt: state.lastSyncAt });
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const remote = await pull(s, keepalive);
      const merged = mergeRecords(getRecords(), remote.records);
      await applyRemoteRecords(merged);
      if (recordsFingerprint(merged) !== remote.fingerprint) {
        await push(s, merged, remote.sha, keepalive);
      }
      clearRetry();
      setState({ status: 'ok', lastSyncAt: new Date().toISOString() });
      return;
    } catch (err) {
      if (isConflict(err) && attempt < 2) continue;
      setState({ status: 'error', message: describeSyncError(err), lastSyncAt: state.lastSyncAt });
      if (isTransient(err)) scheduleRetry();
      return;
    }
  }
  setState({
    status: 'error',
    message: 'Не удалось разрешить конфликт — попробуйте ещё раз',
    lastSyncAt: state.lastSyncAt,
  });
  scheduleRetry();
}

export function syncNow(keepalive = false): Promise<void> {
  if (retryTimer !== undefined) {
    window.clearTimeout(retryTimer);
    retryTimer = undefined;
  }
  if (!inFlight) {
    inFlight = doSync(keepalive).finally(() => {
      inFlight = null;
      if (pending && isSyncConfigured()) {
        // во время синхронизации появились новые изменения — отправим их следом
        window.clearTimeout(debounceTimer);
        debounceTimer = window.setTimeout(() => {
          debounceTimer = undefined;
          void syncNow();
        }, 400);
      }
    });
  }
  return inFlight;
}

export function scheduleSync(): void {
  if (!isSyncConfigured()) return;
  pending = true;
  window.clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(() => {
    debounceTimer = undefined;
    void syncNow();
  }, 600);
}

/** Дослать несохранённые изменения прямо сейчас (используется при уходе со страницы) */
export function flushSync(): void {
  if (!pending || !isSyncConfigured() || inFlight) return;
  window.clearTimeout(debounceTimer);
  debounceTimer = undefined;
  void syncNow(true);
}

export function initSync(): void {
  if (inited) return;
  inited = true;
  setState({
    status: isSyncConfigured() ? 'idle' : 'off',
    lastSyncAt: localStorage.getItem(LAST_KEY) ?? undefined,
  });
  onChange(scheduleSync);
  window.addEventListener('online', () => {
    clearRetry();
    void syncNow();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncNow();
    else flushSync();
  });
  window.addEventListener('pagehide', flushSync);
  void syncNow();
}
