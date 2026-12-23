import { useEffect } from 'react';
import { useSettings } from './settings';
import { activeInterval } from './logic';
import { getRecords, subscribeStore } from './store';
import { toDayKey } from './time';

/** Напоминание «смена не закрыта» через Notification API, пока приложение открыто */
export function useReminders(): void {
  const settings = useSettings();

  useEffect(() => {
    if (!settings.reminderEnabled) return;
    if (!('Notification' in window)) return;
    const tick = () => {
      if (Notification.permission !== 'granted') return;
      const now = new Date();
      const [h, m] = settings.reminderTime.split(':').map(Number);
      const nowMin = now.getHours() * 60 + now.getMinutes();
      if (nowMin < h * 60 + m) return;
      if (!activeInterval(getRecords())) return;
      const key = `work-time:reminded:${toDayKey(now)}`;
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, '1');
      new Notification('Рабочее время', {
        body: 'Смена всё ещё открыта — не забудьте нажать «Ушёл».',
        tag: 'work-time-reminder',
      });
    };
    const unsubscribe = subscribeStore(tick);
    tick();
    const id = window.setInterval(tick, 20000);
    return () => {
      unsubscribe();
      window.clearInterval(id);
    };
  }, [settings.reminderEnabled, settings.reminderTime]);
}
