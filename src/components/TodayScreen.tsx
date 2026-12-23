import { useState } from 'react';
import type { Interval } from '../types';
import { useNow } from '../hooks';
import { activeInterval, durationMs, recordsOfDay, totalsOf } from '../logic';
import { startBreak, resumeWork, startWork, stopActive } from '../store';
import {
  dayKeyOfIso,
  formatDateTimeShort,
  formatDayLong,
  formatDuration,
  formatStopwatch,
  formatTime,
  toDayKey,
} from '../time';
import { EditIntervalModal, type EditorState } from './EditIntervalModal';

interface Props {
  records: Interval[];
}

export function TodayScreen({ records }: Props) {
  const now = useNow(1000);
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

  return (
    <div>
      <header className="page-head">
        <h1 className="page-title">Сегодня</h1>
        <div className="page-sub">{formatDayLong(todayKey)}</div>
      </header>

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
