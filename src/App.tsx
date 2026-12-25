import { useEffect, useState } from 'react';
import type { Interval } from './types';
import { initStore, saveInterval, useRecords } from './store';
import { initSync } from './sync';
import { useReminders } from './reminders';
import { activeInterval } from './logic';
import { undoDelete, useUndoState } from './undo';
import { dayKeyOfIso, formatDateTimeShort, parseDayKey, toDayKey } from './time';
import { TodayScreen } from './components/TodayScreen';
import { HistoryScreen } from './components/HistoryScreen';
import { StatsScreen } from './components/StatsScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { ChartIcon, ClockIcon, ListIcon, SettingsIcon } from './components/icons';

type Tab = 'today' | 'history' | 'stats' | 'settings';

const TAB_IDS: Tab[] = ['today', 'history', 'stats', 'settings'];

function tabFromHash(): Tab {
  const value = window.location.hash.replace(/^#\/?/, '');
  return (TAB_IDS as string[]).includes(value) ? (value as Tab) : 'today';
}

const TABS: { id: Tab; label: string; Icon: typeof ClockIcon }[] = [
  { id: 'today', label: 'Сегодня', Icon: ClockIcon },
  { id: 'history', label: 'История', Icon: ListIcon },
  { id: 'stats', label: 'Статистика', Icon: ChartIcon },
  { id: 'settings', label: 'Настройки', Icon: SettingsIcon },
];

function ForgotDayModal({ active, onClose }: { active: Interval; onClose: () => void }) {
  const day = dayKeyOfIso(active.startedAt);
  const startMs = Date.parse(active.startedAt);
  const d = parseDayKey(day);
  const sixPm = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 18, 0).getTime();
  const [endTime, setEndTime] = useState(sixPm > startMs ? '18:00' : '23:59');

  const handleClose = async () => {
    const [hh, mm] = endTime.split(':').map(Number);
    let end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm);
    if (end.getTime() <= startMs) {
      end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59);
    }
    if (end.getTime() <= startMs) {
      end = new Date(startMs + 60000);
    }
    await saveInterval({ ...active, endedAt: end.toISOString() });
    onClose();
  };

  const isWork = active.kind === 'work';
  const label = isWork ? 'Смена' : 'Перерыв';
  return (
    <div className="modal-backdrop">
      <div className="sheet" role="dialog" aria-modal="true">
        <div className="sheet-head">
          <h2>{isWork ? 'Смена не закрыта' : 'Перерыв не закрыт'}</h2>
        </div>
        <p className="sheet-text">
          {label} от {formatDateTimeShort(active.startedAt)} всё ещё {isWork ? 'открыта' : 'открыт'}. Закрыть{' '}
          {isWork ? 'её' : 'его'} в конце рабочего дня?
        </p>
        <label className="field">
          <span>Время окончания</span>
          <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
        </label>
        <div className="sheet-actions">
          <button className="btn btn-accent" onClick={() => void handleClose()}>
            Закрыть день
          </button>
          <button className="btn btn-ghost" onClick={onClose}>
            Оставить открытой
          </button>
        </div>
      </div>
    </div>
  );
}

function UndoToast() {
  const undo = useUndoState();
  if (!undo.id) return null;
  return (
    <div className="undo-toast" role="status">
      <span>{undo.label}</span>
      <button onClick={() => void undoDelete()}>Отменить</button>
    </div>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [tab, setTabState] = useState<Tab>(() => tabFromHash());
  const [forgotDismissed, setForgotDismissed] = useState(false);
  const records = useRecords();
  useReminders();

  const setTab = (next: Tab) => {
    setTabState(next);
    window.history.replaceState(null, '', `#${next}`);
  };

  useEffect(() => {
    initStore().then(() => {
      setReady(true);
      initSync();
    });
  }, []);

  useEffect(() => {
    const onHashChange = () => setTabState(tabFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (!ready) {
    return (
      <div className="app">
        <div className="loader">Загрузка…</div>
      </div>
    );
  }

  const active = activeInterval(records);
  const showForgot = Boolean(active && !forgotDismissed && dayKeyOfIso(active.startedAt) !== toDayKey(new Date()));

  return (
    <div className="app">
      <main className="app-main">
        {tab === 'today' && <TodayScreen records={records} onOpenSettings={() => setTab('settings')} />}
        {tab === 'history' && <HistoryScreen records={records} />}
        {tab === 'stats' && <StatsScreen records={records} />}
        {tab === 'settings' && <SettingsScreen records={records} />}
      </main>

      <nav className="nav">
        {TABS.map((t) => (
          <button key={t.id} className={`nav-btn ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            <t.Icon size={22} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      <UndoToast />
      {showForgot && active && <ForgotDayModal active={active} onClose={() => setForgotDismissed(true)} />}
    </div>
  );
}
