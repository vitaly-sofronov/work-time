import { useState } from 'react';
import type { Interval } from '../types';
import { useSyncState, syncNow } from '../sync';
import { isSyncConfigured, saveSettings, useSettings } from '../settings';
import { groupByDay } from '../logic';
import { downloadCsv } from '../csv';
import { formatDateTimeShort, formatTime, toDayKey } from '../time';

interface Props {
  records: Interval[];
}

function formatStamp(iso: string): string {
  const d = new Date(iso);
  if (toDayKey(d) === toDayKey(new Date())) return `сегодня в ${formatTime(d)}`;
  return formatDateTimeShort(d);
}

export function SettingsScreen({ records }: Props) {
  const settings = useSettings();
  const sync = useSyncState();
  const [form, setForm] = useState(settings.sync);

  const configured = isSyncConfigured(settings);
  const visibleCount = records.filter((r) => !r.deletedAt).length;
  const daysCount = groupByDay(records, Date.now()).length;

  let syncText = 'Не настроена';
  if (sync.status === 'idle') syncText = 'Ожидает синхронизации';
  else if (sync.status === 'syncing') syncText = 'Синхронизация…';
  else if (sync.status === 'ok' && sync.lastSyncAt) syncText = `Синхронизировано ${formatStamp(sync.lastSyncAt)}`;
  else if (sync.status === 'error') syncText = sync.message ?? 'Ошибка синхронизации';

  const notificationDenied =
    settings.reminderEnabled && 'Notification' in window && Notification.permission === 'denied';
  const notificationPending =
    settings.reminderEnabled && 'Notification' in window && Notification.permission === 'default';

  const handleSaveSync = async () => {
    const next = {
      owner: form.owner.trim(),
      repo: form.repo.trim(),
      path: form.path.trim() || 'data.json',
      token: form.token.trim(),
    };
    saveSettings({ ...settings, sync: next });
    setForm(next);
    await syncNow();
  };

  const handleReminderToggle = async (enabled: boolean) => {
    if (enabled && 'Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
    saveSettings({ ...settings, reminderEnabled: enabled });
  };

  return (
    <div>
      <header className="page-head">
        <h1 className="page-title">Настройки</h1>
        <div className="page-sub">Норма, синхронизация и данные</div>
      </header>

      <section className="settings-section">
        <h2>Учёт</h2>
        <div className="field-row">
          <label className="field">
            <span>Норма часов в день</span>
            <input
              type="number"
              min={0}
              max={24}
              step={0.5}
              defaultValue={settings.normHours}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              }}
              onBlur={(e) => {
                const v = Math.min(24, Math.max(0, Number(e.target.value) || 0));
                e.target.value = String(v);
                saveSettings({ ...settings, normHours: v });
              }}
            />
          </label>
        </div>
        <div className="hint">Используется в статистике для расчёта переработки. 0 — не учитывать норму.</div>
      </section>

      <section className="settings-section">
        <h2>Синхронизация (GitHub)</h2>
        <div className={`sync-row ${sync.status}`}>
          <span className="sync-dot" />
          <span>{syncText}</span>
        </div>
        <div className="field-row">
          <label className="field">
            <span>Владелец (логин)</span>
            <input
              type="text"
              value={form.owner}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder="username"
              onChange={(e) => setForm({ ...form, owner: e.target.value })}
            />
          </label>
          <label className="field">
            <span>Репозиторий</span>
            <input
              type="text"
              value={form.repo}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder="work-time-data"
              onChange={(e) => setForm({ ...form, repo: e.target.value })}
            />
          </label>
        </div>
        <label className="field">
          <span>Файл в репозитории</span>
          <input
            type="text"
            value={form.path}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="data.json"
            onChange={(e) => setForm({ ...form, path: e.target.value })}
          />
        </label>
        <label className="field">
          <span>Токен (fine-grained PAT)</span>
          <input
            type="password"
            value={form.token}
            autoComplete="off"
            placeholder="github_pat_…"
            onChange={(e) => setForm({ ...form, token: e.target.value })}
          />
        </label>
        <button className="btn btn-accent" onClick={() => void handleSaveSync()} disabled={sync.status === 'syncing'}>
          Сохранить и синхронизировать
        </button>
        {configured && (
          <button className="btn btn-ghost" onClick={() => void syncNow()} disabled={sync.status === 'syncing'}>
            Синхронизировать сейчас
          </button>
        )}
        <div className="hint">
          Данные хранятся в вашем приватном репозитории:
          <br />
          1. Создайте приватный репозиторий, например work-time-data.
          <br />
          2. GitHub → Settings → Developer settings → Fine-grained tokens: доступ только к этому репозиторию, право
          Contents: Read and write.
          <br />
          3. Вставьте логин, имя репозитория и токен сюда. Токен хранится только в этом браузере.
        </div>
      </section>

      <section className="settings-section">
        <h2>Напоминание</h2>
        <label className="check">
          <input
            type="checkbox"
            checked={settings.reminderEnabled}
            onChange={(e) => void handleReminderToggle(e.target.checked)}
          />
          <span>Напоминать, если смена не закрыта</span>
        </label>
        <label className="field">
          <span>Время напоминания</span>
          <input
            type="time"
            value={settings.reminderTime}
            disabled={!settings.reminderEnabled}
            onChange={(e) => saveSettings({ ...settings, reminderTime: e.target.value })}
          />
        </label>
        {notificationDenied && <div className="hint error-text">Уведомления запрещены в настройках браузера.</div>}
        {notificationPending && (
          <div className="hint error-text">Разрешение на уведомления не выдано — включите его в настройках сайта.</div>
        )}
        {settings.reminderEnabled && !('Notification' in window) && (
          <div className="hint">Браузер не поддерживает уведомления — напоминание появится при следующем открытии.</div>
        )}
        <div className="hint">
          Уведомление приходит, пока приложение открыто (на Android — в установленном приложении, на ПК — даже если
          вкладка в фоне).
        </div>
      </section>

      <section className="settings-section">
        <h2>Данные</h2>
        <div className="hint">
          Записей: {visibleCount} · Дней: {daysCount}
        </div>
        <button className="btn btn-ghost" onClick={() => downloadCsv(records, Date.now())}>
          Экспорт в CSV
        </button>
      </section>
    </div>
  );
}
