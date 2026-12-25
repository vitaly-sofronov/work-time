import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { Interval } from '../types';
import { useSyncState, syncNow } from '../sync';
import {
  REMINDER_IDS,
  getSettings,
  isSyncConfigured,
  saveSettings,
  useSettings,
  type ReminderId,
  type ReminderRule,
} from '../settings';
import { groupByDay } from '../logic';
import { restoreInterval } from '../store';
import { downloadCsv } from '../csv';
import { downloadBackup, importBackup, parseBackup } from '../backup';
import { dismissUndo } from '../undo';
import { dayKeyOfIso, formatDayTitle, formatStamp, formatTime } from '../time';
import { THEME_LIST, type Appearance } from '../theme';
import { promptInstall, useInstallState } from '../install';

interface Props {
  records: Interval[];
}

const APPEARANCE_OPTIONS: { id: Appearance; label: string }[] = [
  { id: 'auto', label: 'Система' },
  { id: 'light', label: 'Светлая' },
  { id: 'dark', label: 'Тёмная' },
];

const REMINDER_LABELS: Record<ReminderId, string> = {
  workStart: 'Начало работы',
  lunchStart: 'Начало обеда',
  lunchEnd: 'Конец обеда',
  workEnd: 'Конец работы',
};

const DAY_LABELS: [number, string][] = [
  [1, 'Пн'],
  [2, 'Вт'],
  [3, 'Ср'],
  [4, 'Чт'],
  [5, 'Пт'],
  [6, 'Сб'],
  [7, 'Вс'],
];

function ReminderRow({
  id,
  rule,
  onChange,
}: {
  id: ReminderId;
  rule: ReminderRule;
  onChange: (next: ReminderRule) => void;
}) {
  const handleToggle = async (enabled: boolean) => {
    if (enabled && 'Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
    onChange({ ...getSettings().reminders[id], enabled });
  };

  const toggleDay = (d: number) => {
    const days = rule.days.includes(d)
      ? rule.days.filter((x) => x !== d)
      : [...rule.days, d].sort((a, b) => a - b);
    onChange({ ...rule, days });
  };

  return (
    <div className="reminder-row">
      <div className="reminder-head">
        <label className="check">
          <input type="checkbox" checked={rule.enabled} onChange={(e) => void handleToggle(e.target.checked)} />
          <span>{REMINDER_LABELS[id]}</span>
        </label>
        <input
          className="reminder-time"
          type="time"
          value={rule.time}
          disabled={!rule.enabled}
          aria-label={`Время: ${REMINDER_LABELS[id]}`}
          onChange={(e) => onChange({ ...rule, time: e.target.value })}
        />
      </div>
      <div className="day-chips" role="group" aria-label={`Дни недели: ${REMINDER_LABELS[id]}`}>
        {DAY_LABELS.map(([d, label]) => (
          <button
            key={d}
            type="button"
            className={`day-chip ${rule.days.includes(d) ? 'active' : ''}`}
            disabled={!rule.enabled}
            aria-pressed={rule.days.includes(d)}
            onClick={() => toggleDay(d)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function useStorageStatus(): 'persisted' | 'temporary' | 'unknown' {
  const [status, setStatus] = useState<'persisted' | 'temporary' | 'unknown'>('unknown');
  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      try {
        if (!navigator.storage || typeof navigator.storage.persisted !== 'function') return;
        let ok = await navigator.storage.persisted();
        if (!ok && typeof navigator.storage.persist === 'function') ok = await navigator.storage.persist();
        if (!cancelled) setStatus(ok ? 'persisted' : 'temporary');
      } catch {
        if (!cancelled) setStatus('unknown');
      }
    };
    void check();
    return () => {
      cancelled = true;
    };
  }, []);
  return status;
}

export function SettingsScreen({ records }: Props) {
  const settings = useSettings();
  const sync = useSyncState();
  const install = useInstallState();
  const storageStatus = useStorageStatus();
  const [form, setForm] = useState(settings.sync);
  const [importMessage, setImportMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const configured = isSyncConfigured(settings);
  const visibleCount = records.filter((r) => !r.deletedAt).length;
  const daysCount = groupByDay(records, Date.now()).length;
  const deleted = records
    .filter((r): r is Interval & { deletedAt: string } => Boolean(r.deletedAt))
    .sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));

  let syncText = 'Не настроена';
  if (sync.status === 'idle') syncText = 'Ожидает синхронизации';
  else if (sync.status === 'syncing') syncText = 'Синхронизация…';
  else if (sync.status === 'ok' && sync.lastSyncAt) syncText = `Синхронизировано ${formatStamp(sync.lastSyncAt)}`;
  else if (sync.status === 'error') syncText = sync.message ?? 'Ошибка синхронизации';

  const anyRemindersEnabled = REMINDER_IDS.some((id) => settings.reminders[id].enabled);
  const notificationDenied =
    anyRemindersEnabled && 'Notification' in window && Notification.permission === 'denied';
  const notificationPending =
    anyRemindersEnabled && 'Notification' in window && Notification.permission === 'default';

  const storageText =
    storageStatus === 'persisted'
      ? 'постоянное'
      : storageStatus === 'temporary'
        ? 'временное — браузер может очистить его при нехватке места'
        : 'неизвестно';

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

  const updateReminder = (id: ReminderId, next: ReminderRule) => {
    const cur = getSettings();
    saveSettings({ ...cur, reminders: { ...cur.reminders, [id]: next } });
  };

  const handleRestore = async (id: string) => {
    dismissUndo();
    await restoreInterval(id);
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const backup = parseBackup(await file.text());
      const res = await importBackup(backup, getSettings(), saveSettings);
      setImportMessage({
        type: 'ok',
        text:
          res.added === 0 && res.updated === 0
            ? 'Все записи из копии уже актуальны — изменений нет.'
            : `Импорт завершён: добавлено ${res.added}, обновлено ${res.updated}.`,
      });
    } catch (err) {
      setImportMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Не удалось импортировать файл',
      });
    }
  };

  return (
    <div>
      <header className="page-head">
        <h1 className="page-title">Настройки</h1>
        <div className="page-sub">Тема, напоминания, синхронизация и данные</div>
      </header>

      <section className="settings-section">
        <h2>Внешний вид</h2>
        <div className="segmented">
          {APPEARANCE_OPTIONS.map((a) => (
            <button
              key={a.id}
              className={settings.appearance === a.id ? 'active' : ''}
              onClick={() => saveSettings({ ...settings, appearance: a.id })}
            >
              {a.label}
            </button>
          ))}
        </div>
        <div className="theme-grid" role="radiogroup" aria-label="Цветовая схема">
          {THEME_LIST.map((t) => {
            const selected = settings.theme === t.id;
            return (
              <button
                key={t.id}
                role="radio"
                aria-checked={selected}
                title={t.description}
                className={`theme-option ${selected ? 'active' : ''}`}
                onClick={() => saveSettings({ ...settings, theme: t.id })}
              >
                <span className="theme-swatch" style={{ background: t.light.bg }}>
                  <i style={{ background: t.light.accent }} />
                  <i style={{ background: t.light.amber }} />
                  <i style={{ background: t.light.primary }} />
                </span>
                <span className="theme-name">{t.name}</span>
              </button>
            );
          })}
        </div>
        <div className="hint">
          Схема применяется сразу. При выборе «Система» светлая или тёмная версия включается по настройке
          устройства.
        </div>
      </section>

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
        <h2>Напоминания</h2>
        <div className="hint">
          Приходят, пока приложение открыто (на Android — в установленном приложении, на ПК — даже если вкладка в
          фоне). Выберите дни недели, когда напоминание должно срабатывать.
        </div>
        {REMINDER_IDS.map((id) => (
          <ReminderRow key={id} id={id} rule={settings.reminders[id]} onChange={(next) => updateReminder(id, next)} />
        ))}
        {notificationDenied && <div className="hint error-text">Уведомления запрещены в настройках браузера.</div>}
        {notificationPending && (
          <div className="hint error-text">Разрешение на уведомления не выдано — включите его в настройках сайта.</div>
        )}
        {anyRemindersEnabled && !('Notification' in window) && (
          <div className="hint error-text">Браузер не поддерживает уведомления — напоминания не сработают.</div>
        )}
        <div className="hint">
          «Начало работы» сработает, только если таймер ещё не запущен; «Начало обеда» — если идёт работа; «Конец
          обеда» — если идёт перерыв; «Конец работы» — в любой момент дня, пока таймер идёт. У напоминаний о начале
          работы и обеда есть 30 минут после указанного времени, «Конец работы» догоняет до конца дня.
        </div>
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
          <br />
          Если данные пропали после очистки браузера — введите логин, репозиторий и токен заново: записи
          подтянутся из облака.
        </div>
      </section>

      <section className="settings-section">
        <h2>Приложение</h2>
        {install.installed ? (
          <div className="hint">Приложение уже установлено — вы открываете его как отдельное приложение.</div>
        ) : install.canInstall ? (
          <>
            <button className="btn btn-accent" onClick={() => void promptInstall()}>
              Установить приложение
            </button>
            <div className="hint">Добавит иконку на главный экран и откроет приложение без адресной строки.</div>
          </>
        ) : (
          <div className="hint">
            Установка доступна в Chrome и Edge. Нажмите значок установки в адресной строке или откройте меню
            браузера → «Установить приложение» (на Android — «Добавить на главный экран»).
          </div>
        )}
      </section>

      <section className="settings-section">
        <h2>Данные</h2>
        <div className="hint">
          Записей: {visibleCount} · Дней: {daysCount}
        </div>
        <div className="btn-col">
          <button className="btn btn-primary" onClick={() => downloadBackup(records, settings)}>
            Скачать резервную копию
          </button>
          <button className="btn btn-ghost" onClick={() => fileInputRef.current?.click()}>
            Восстановить из копии
          </button>
          <button className="btn btn-ghost" onClick={() => downloadCsv(records, Date.now())}>
            Экспорт в CSV
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="visually-hidden"
          onChange={(e) => void handleImportFile(e)}
        />
        {importMessage && (
          <div className={`hint ${importMessage.type === 'error' ? 'error-text' : ''}`}>{importMessage.text}</div>
        )}

        <div className="trash-block">
          <div className="trash-title">Корзина ({deleted.length})</div>
          {deleted.length === 0 ? (
            <div className="hint">Удалённых записей нет</div>
          ) : (
            <div className="trash-list">
              {deleted.map((r) => (
                <div key={r.id} className="trash-row">
                  <span className="trash-info">
                    {r.kind === 'work' ? 'Работа' : 'Обед'} · {formatDayTitle(dayKeyOfIso(r.startedAt))},{' '}
                    {formatTime(r.startedAt)}
                    {r.endedAt ? `–${formatTime(r.endedAt)}` : ''}
                  </span>
                  <button className="pill-btn" onClick={() => void handleRestore(r.id)}>
                    Вернуть
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="hint">Хранилище браузера: {storageText}.</div>
        <div className="hint">
          Чтобы данные не пропали: не очищайте «Cookies и данные сайтов» для этого сайта и отключите автоочистку
          при закрытии браузера; не открывайте приложение в инкогнито и встроенных браузерах мессенджеров; перед
          любой чисткой убедитесь, что синхронизация настроена и статус — «Синхронизировано».
        </div>
      </section>
    </div>
  );
}
