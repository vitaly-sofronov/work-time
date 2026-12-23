import { useSyncExternalStore } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface InstallState {
  canInstall: boolean;
  installed: boolean;
}

const listeners = new Set<() => void>();
let deferred: BeforeInstallPromptEvent | null = null;
let wasInstalled = false;

function isStandalone(): boolean {
  if (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) {
    return true;
  }
  return (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function compute(): InstallState {
  return { canInstall: deferred !== null, installed: wasInstalled || isStandalone() };
}

let state: InstallState = compute();

function update(): void {
  state = compute();
  for (const cb of listeners) cb();
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    update();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    wasInstalled = true;
    update();
  });
  if (typeof window.matchMedia === 'function') {
    window.matchMedia('(display-mode: standalone)').addEventListener('change', update);
  }
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function useInstallState(): InstallState {
  return useSyncExternalStore(subscribe, () => state);
}

export async function promptInstall(): Promise<void> {
  const evt = deferred;
  if (!evt) return;
  deferred = null;
  try {
    await evt.prompt();
    await evt.userChoice;
  } finally {
    update();
  }
}
