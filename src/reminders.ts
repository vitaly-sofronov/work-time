import { useEffect } from 'react';
import { REMINDER_IDS, useSettings, type ReminderId } from './settings';
import { activeInterval } from './logic';
import { getRecords, isStoreLoaded, subscribeStore } from './store';
import { toDayKey } from './time';
import type { Interval } from './types';

const TEXTS: Record<ReminderId, string> = {
  workStart: 'Пора отметить начало работы — нажмите «Пришёл».',
  lunchStart: 'Время обеда — не забудьте отметить начало перерыва.',
  lunchEnd: 'Обед закончился — нажмите «Вернулся».',
  workEnd: 'Рабочий день закончился — не забудьте нажать «Ушёл».',
};

/** Окно после назначенного времени для «точечных» напоминаний (начало работы/обеда) */
const WINDOW_MIN = 30;

/** 1 — понедельник … 7 — воскресенье */
function weekdayMon1(d: Date): number {
  return ((d.getDay() + 6) % 7) + 1;
}

function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/** Нужно ли напоминать при текущем состоянии таймера */
function shouldFire(id: ReminderId, active: Interval | null): boolean {
  if (id === 'workStart') return !active;
  if (id === 'lunchStart') return active?.kind === 'work';
  if (id === 'lunchEnd') return active?.kind === 'break';
  return Boolean(active);
}

/** Напоминания по расписанию через Notification API, пока приложение открыто */
export function useReminders(): void {
  const settings = useSettings();

  useEffect(() => {
    if (!('Notification' in window)) return;
    const tick = () => {
      if (Notification.permission !== 'granted') return;
      if (!isStoreLoaded()) return;
      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();
      const weekday = weekdayMon1(now);
      const day = toDayKey(now);
      const active = activeInterval(getRecords());
      for (const id of REMINDER_IDS) {
        const rule = settings.reminders[id];
        if (!rule.enabled || !rule.days.includes(weekday)) continue;
        const ruleMin = toMinutes(rule.time);
        if (nowMin < ruleMin) continue;
        // «Конец работы» догоняет в течение всего дня, остальные — в 30-минутном окне
        if (id !== 'workEnd' && nowMin > ruleMin + WINDOW_MIN) continue;
        if (!shouldFire(id, active)) continue;
        const key = `work-time:reminded:${day}:${id}`;
        if (localStorage.getItem(key)) continue;
        localStorage.setItem(key, '1');
        new Notification('Рабочее время', { body: TEXTS[id], tag: `work-time-${id}` });
      }
    };
    const unsubscribe = subscribeStore(tick);
    tick();
    const timer = window.setInterval(tick, 20000);
    return () => {
      unsubscribe();
      window.clearInterval(timer);
    };
  }, [settings.reminders]);
}
