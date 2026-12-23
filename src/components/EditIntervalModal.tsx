import { useState } from 'react';
import type { Interval, IntervalKind } from '../types';
import { deleteInterval, saveInterval } from '../store';
import { dayKeyOfIso, formatTime } from '../time';
import { CloseIcon } from './icons';

export interface EditorState {
  dayKey: string;
  kind: IntervalKind;
  record?: Interval;
}

interface Props {
  initial: EditorState;
  onClose: () => void;
}

function combine(dayKey: string, time: string, plusDays = 0): Date {
  const [y, m, d] = dayKey.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d + plusDays, hh, mm, 0, 0);
}

export function EditIntervalModal({ initial, onClose }: Props) {
  const rec = initial.record;
  const wasActive = Boolean(rec && rec.endedAt === null);

  const [kind, setKind] = useState<IntervalKind>(rec?.kind ?? initial.kind);
  const [date, setDate] = useState(rec ? dayKeyOfIso(rec.startedAt) : initial.dayKey);
  const [start, setStart] = useState(rec ? formatTime(rec.startedAt) : '09:00');
  const [end, setEnd] = useState(rec?.endedAt ? formatTime(rec.endedAt) : formatTime(new Date()));
  const [ongoing, setOngoing] = useState(wasActive);
  const [note, setNote] = useState(rec?.note ?? '');
  const [error, setError] = useState('');

  const crossMidnight = !ongoing && Boolean(start && end && end <= start);

  const handleSave = async () => {
    if (!date || !start || (!ongoing && !end)) {
      setError('Заполните дату и время');
      return;
    }
    const startDate = combine(date, start);
    let endDate: Date | null = null;
    if (!ongoing) {
      endDate = combine(date, end, end <= start ? 1 : 0);
    }
    const record: Interval = {
      id: rec?.id ?? crypto.randomUUID(),
      kind,
      startedAt: startDate.toISOString(),
      endedAt: endDate ? endDate.toISOString() : null,
      ...(note.trim() ? { note: note.trim() } : {}),
      updatedAt: new Date().toISOString(),
    };
    await saveInterval(record);
    onClose();
  };

  const handleDelete = async () => {
    if (!rec) return;
    if (!window.confirm('Удалить эту запись?')) return;
    await deleteInterval(rec.id);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h2>{rec ? 'Запись' : 'Новая запись'}</h2>
          <button className="icon-btn round" onClick={onClose} aria-label="Закрыть">
            <CloseIcon />
          </button>
        </div>

        <div className="segmented">
          <button type="button" className={kind === 'work' ? 'active' : ''} onClick={() => setKind('work')}>
            Работа
          </button>
          <button type="button" className={kind === 'break' ? 'active' : ''} onClick={() => setKind('break')}>
            Обед
          </button>
        </div>

        <label className="field">
          <span>Дата</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>

        <div className="field-row">
          <label className="field">
            <span>Начало</span>
            <input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label className="field">
            <span>Окончание</span>
            <input type="time" value={end} disabled={ongoing} onChange={(e) => setEnd(e.target.value)} />
          </label>
        </div>

        {wasActive && (
          <label className="check">
            <input type="checkbox" checked={ongoing} onChange={(e) => setOngoing(e.target.checked)} />
            <span>Ещё идёт</span>
          </label>
        )}

        {crossMidnight && (
          <div className="hint">Конец раньше начала — считаем, что это следующий день.</div>
        )}

        <label className="field">
          <span>Заметка</span>
          <input
            type="text"
            value={note}
            placeholder="Необязательно"
            onChange={(e) => setNote(e.target.value)}
          />
        </label>

        {error && <div className="hint error-text">{error}</div>}

        <div className="sheet-actions">
          <button className="btn btn-accent" onClick={() => void handleSave()}>
            Сохранить
          </button>
          {rec && (
            <button className="btn btn-danger-soft" onClick={() => void handleDelete()}>
              Удалить
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
