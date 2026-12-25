import { useSyncExternalStore } from 'react';
import { restoreInterval } from './store';

export interface UndoState {
  id: string | null;
  label: string;
}

let state: UndoState = { id: null, label: '' };
const listeners = new Set<() => void>();
let timer: number | undefined;

function emit(): void {
  for (const cb of listeners) cb();
}

function clearTimer(): void {
  if (timer !== undefined) {
    window.clearTimeout(timer);
    timer = undefined;
  }
}

/** Показать плашку «Запись удалена · Отменить» на 8 секунд */
export function showUndo(id: string, label = 'Запись удалена'): void {
  clearTimer();
  state = { id, label };
  emit();
  timer = window.setTimeout(() => {
    timer = undefined;
    state = { id: null, label: '' };
    emit();
  }, 8000);
}

export function dismissUndo(): void {
  clearTimer();
  state = { id: null, label: '' };
  emit();
}

export async function undoDelete(): Promise<void> {
  const id = state.id;
  dismissUndo();
  if (id) await restoreInterval(id);
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function useUndoState(): UndoState {
  return useSyncExternalStore(subscribe, () => state);
}
