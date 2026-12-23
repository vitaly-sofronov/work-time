import { useState } from 'react';
import type { Interval } from '../types';
import { useNow } from '../hooks';
import { durationMs, groupByDay } from '../logic';
import { formatDayTitle, formatDuration, formatTime, plural, toDayKey } from '../time';
import { EditIntervalModal, type EditorState } from './EditIntervalModal';
import { PlusIcon } from './icons';

interface Props {
  records: Interval[];
}

export function HistoryScreen({ records }: Props) {
  const now = useNow(1000);
  const [editor, setEditor] = useState<EditorState | null>(null);

  const groups = groupByDay(records, now);
  const workedDays = groups.filter((g) => g.totals.workMs > 0).length;
  const totalWork = groups.reduce((sum, g) => sum + g.totals.workMs, 0);

  return (
    <div>
      <header className="page-head with-action">
        <div>
          <h1 className="page-title">История</h1>
          <div className="page-sub">
            {workedDays} {plural(workedDays, ['день', 'дня', 'дней'])} · {formatDuration(totalWork)}
          </div>
        </div>
        <button
          className="icon-btn"
          aria-label="Добавить запись"
          title="Добавить запись"
          onClick={() => setEditor({ dayKey: toDayKey(new Date()), kind: 'work' })}
        >
          <PlusIcon size={20} />
        </button>
      </header>

      {groups.length === 0 ? (
        <div className="empty">
          Пока нет записей.
          <br />
          Нажмите «Пришёл» на вкладке «Сегодня», чтобы начать день.
        </div>
      ) : (
        <div className="days">
          {groups.map((g) => (
            <section key={g.day} className="day-card">
              <div className="day-head">
                <div>
                  <div className="day-title">{formatDayTitle(g.day)}</div>
                  <div className="day-sub">На работе {formatDuration(g.totals.presenceMs)}</div>
                </div>
                <div className="day-total">{formatDuration(g.totals.workMs)}</div>
              </div>
              <div className="intervals">
                {g.records.map((r) => (
                  <button
                    key={r.id}
                    className="interval-row"
                    onClick={() => setEditor({ dayKey: g.day, kind: r.kind, record: r })}
                  >
                    <span className={`badge badge-${r.kind}`}>{r.kind === 'work' ? 'Работа' : 'Обед'}</span>
                    <span className="interval-time">
                      {formatTime(r.startedAt)} — {r.endedAt ? formatTime(r.endedAt) : 'сейчас'}
                      {r.note ? <span className="interval-note">{r.note}</span> : null}
                    </span>
                    <span className="interval-dur">{formatDuration(durationMs(r, now))}</span>
                  </button>
                ))}
              </div>
              <button className="add-link" onClick={() => setEditor({ dayKey: g.day, kind: 'work' })}>
                <PlusIcon size={16} /> Добавить запись
              </button>
            </section>
          ))}
        </div>
      )}

      {editor && <EditIntervalModal initial={editor} onClose={() => setEditor(null)} />}
    </div>
  );
}
