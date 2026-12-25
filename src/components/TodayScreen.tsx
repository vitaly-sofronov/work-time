import { useState } from 'react';
import type { Interval } from '../types';
import { useNow } from '../hooks';
import { activeInterval, durationMs, recordsOfDay, totalsOf } from '../logic';
import { startBreak, resumeWork, startWork, stopActive } from '../store';
import { isSyncConfigured, useSettings } from '../settings';
import { syncNow, useSyncState } from '../sync';
import {
  dayKeyOfIso,
  formatDateTimeShort,
  formatDayLong,
  formatDuration,
  formatStamp,
  formatStopwatch,
  formatTime,
  toDayKey,
} from '../time';
import { EditIntervalModal, type EditorState } from './EditIntervalModal';
import { CloudIcon } from './icons';

interface Props {
  records: Interval[];
  onOpenSettings: () => void;
}

const STALE_MS = 24 * 3600000;

export function TodayScreen({ records, onOpenSettings }: Props) {
  const now = useNow(1000);
  const settings = useSettings();
  const sync = useSyncState();
  const [editor, setEditor] = useState<EditorState | null>(null);
  const todayKey = toDayKey(new Date(now));
  const active = activeInterval(records);
  const todayRecords = recordsOfDay(records, todayKey);
  const totals = totalsOf(todayRecords, now);
  const status: 'idle' | 'work' | 'break' = !active ? 'idle' : active.kind;

  let statusText = 'Не на работе';
  if (active) {
    const sameDay = dayKeyOfIso(active.startedAt) === todayKey;
    if (active.kind === 'work') {
      statusText = sameDay
        ? `Работаю с ${formatTime(active.startedAt)}`
        : `Смена с ${formatDateTimeShort(active.startedAt)} не закрыта`;
    } else {
      statusText = sameDay
        ? `На обеде с ${formatTime(active.startedAt)}`
        : `Перерыв с ${formatDateTimeShort(active.startedAt)} не закрыт`;
    }
  }

  const activeDuration = active ? durationMs(active, now) : 0;

  const configured = isSyncConfigured(settings);
  const lastSyncMs = sync.lastSyncAt ? Date.parse(sync.lastSyncAt) : null;
  const showNoCloud = !configured;
  const showError = configured && sync.status === 'error';
  const stale =
    configured && sync.status === 'ok' && lastSyncMs !== null && now - lastSyncMs > STALE_MS;
  const showCloudOk = configured && !showError && !stale;

  return (
    <div>
      <header className="page-head">
        <h1 className="page-title">Сегодня</h1>
        <div className="page-sub">{formatDayLong(todayKey)}</div>
      </header>

      {showNoCloud && (
        <div className="cloud-banner warn">
          <div className="cloud-banner-title">Нет облачной копии</div>
          <div>
            Данные хранятся только в этом браузере — очистка cookies и данных сайта их удалит. Уже пользовались
            приложением? Подключите синхронизацию, и записи подтянутся из облака.
          </div>
          <button className="btn btn-primary btn-sm" onClick={onOpenSettings}>
            Настроить синхронизацию
          </button>
        </div>
      )}

      {showError && (
        <div className="cloud-banner error">
          <div className="cloud-banner-title">Не удалось сохранить в облако</div>
          <div>{sync.message ?? 'Проверьте подключение и настройки синхронизации.'}</div>
          <button className="btn btn-primary btn-sm" onClick={() => void syncNow()}>
            Повторить
          </button>
        </div>
      )}

      {stale && sync.lastSyncAt && (
        <div className="cloud-banner warn">
          <div className="cloud-banner-title">Облачная копия устарела</div>
          <div>Последняя синхронизация: {formatStamp(sync.lastSyncAt)}.</div>
          <button className="btn btn-primary btn-sm" onClick={() => void syncNow()}>
            Синхронизировать
          </button>
        </div>
      )}

      <section className="status-card">
        <div className={`status-line ${status}`}>
          <span className="dot" />
          {statusText}
        </div>
        <div className="stopwatch">{formatStopwatch(totals.workMs)}</div>
        <div className="stopwatch-label">рабочее время сегодня</div>
        <div className="status-meta">
          <span>На работе {formatDuration(totals.presenceMs)}</span>
          <span>Перерыв {formatDuration(totals.breakMs)}</span>
        </div>
      </section>

      {showCloudOk && (
        <div className="cloud-ok">
          <CloudIcon size={14} />
          <span>
            {sync.status === 'syncing'
              ? 'Сохраняем в облако…'
              : sync.lastSyncAt
                ? `В облаке: ${formatStamp(sync.lastSyncAt)}`
                : 'Синхронизация ожидает'}
          </span>
        </div>
      )}

      {active && activeDuration > 14 * 3600000 && (
        <div className="hint-warn">
          {active.kind === 'work' ? 'Смена' : 'Перерыв'} идёт уже {formatDuration(activeDuration)}. Если забыли
          нажать «Ушёл» — нажмите на запись ниже и поправьте время.
        </div>
      )}

      {status === 'idle' && (
        <button className="btn btn-accent btn-hero btn-full" onClick={() => void startWork()}>
          Пришёл
        </button>
      )}

      {status === 'work' && (
        <div className="actions">
          <button className="btn btn-primary btn-hero" onClick={() => void stopActive()}>
            Ушёл
          </button>
          <button className="btn btn-amber btn-hero" onClick={() => void startBreak()}>
            Обед
          </button>
        </div>
      )}

      {status === 'break' && (
        <div className="actions">
          <button className="btn btn-accent btn-hero" onClick={() => void resumeWork()}>
            Вернулся
          </button>
          <button className="btn btn-primary btn-hero" onClick={() => void stopActive()}>
            Ушёл
          </button>
        </div>
      )}

      <section className="section">
        <div className="section-title">Записи за сегодня</div>
        {todayRecords.length === 0 ? (
          <div className="empty small">Пока пусто — нажмите «Пришёл», чтобы начать день</div>
        ) : (
          <div className="card">
            {todayRecords.map((r) => (
              <button
                key={r.id}
                className="interval-row"
                onClick={() => setEditor({ dayKey: todayKey, kind: r.kind, record: r })}
              >
                <span className={`badge badge-${r.kind}`}>{r.kind === 'work' ? 'Работа' : 'Обед'}</span>
                <span className="interval-time">
                  {formatTime(r.startedAt)} — {r.endedAt ? formatTime(r.endedAt) : 'сейчас'}
                </span>
                <span className="interval-dur">{formatDuration(durationMs(r, now))}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {editor && <EditIntervalModal initial={editor} onClose={() => setEditor(null)} />}
    </div>
  );
}
