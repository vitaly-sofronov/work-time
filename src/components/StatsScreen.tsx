import { useState } from 'react';
import type { Interval } from '../types';
import { useNow } from '../hooks';
import { groupByDay, recordsInRange, totalsOf } from '../logic';
import { useSettings } from '../settings';
import { formatDuration, getPeriodRange, type PeriodType } from '../time';
import { ChevronLeftIcon, ChevronRightIcon } from './icons';

interface Props {
  records: Interval[];
}

const PERIODS: { id: PeriodType; label: string }[] = [
  { id: 'day', label: 'День' },
  { id: 'week', label: 'Неделя' },
  { id: 'month', label: 'Месяц' },
];

export function StatsScreen({ records }: Props) {
  const now = useNow(1000);
  const settings = useSettings();
  const [period, setPeriod] = useState<PeriodType>('week');
  const [offset, setOffset] = useState(0);

  const range = getPeriodRange(period, offset, new Date(now));
  const periodRecords = recordsInRange(records, range.from, range.to);
  const totals = totalsOf(periodRecords, now);
  const workedDays = groupByDay(periodRecords, now).filter((g) => g.totals.workMs > 0).length;
  const avgMs = workedDays > 0 ? totals.workMs / workedDays : 0;
  const normMs = settings.normHours > 0 ? settings.normHours * 3600000 * workedDays : 0;
  const diffMs = totals.workMs - normMs;

  return (
    <div>
      <header className="page-head">
        <h1 className="page-title">Статистика</h1>
        <div className="page-sub">Отработанное время и переработки</div>
      </header>

      <div className="segmented">
        {PERIODS.map((p) => (
          <button
            key={p.id}
            className={period === p.id ? 'active' : ''}
            onClick={() => {
              setPeriod(p.id);
              setOffset(0);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="period-nav">
        <button className="icon-btn" onClick={() => setOffset((o) => o - 1)} aria-label="Предыдущий период">
          <ChevronLeftIcon />
        </button>
        <div className="period-label">{range.label}</div>
        <button
          className="icon-btn"
          disabled={offset >= 0}
          onClick={() => setOffset((o) => Math.min(0, o + 1))}
          aria-label="Следующий период"
        >
          <ChevronRightIcon />
        </button>
      </div>

      <section className="stat-hero">
        <div className="stat-hero-label">Отработано</div>
        <div className="stat-hero-value">{formatDuration(totals.workMs)}</div>
      </section>

      {periodRecords.length === 0 && <div className="empty small">За этот период записей нет</div>}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">На работе</div>
          <div className="stat-value">{formatDuration(totals.presenceMs)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Перерывы</div>
          <div className="stat-value">{formatDuration(totals.breakMs)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Рабочих дней</div>
          <div className="stat-value">{workedDays}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Средний день</div>
          <div className="stat-value">{formatDuration(avgMs)}</div>
        </div>
      </div>

      {settings.normHours > 0 && (
        <section className="norm-card">
          <div>
            <div className="stat-label">Норма</div>
            <div className="norm-value">
              {settings.normHours} ч × {workedDays} дн. = {formatDuration(normMs)}
            </div>
          </div>
          <div className={`norm-diff ${diffMs > 0 ? 'over' : diffMs < 0 ? 'under' : 'exact'}`}>
            {diffMs === 0 ? 'В норме' : `${diffMs > 0 ? '+' : '−'}${formatDuration(Math.abs(diffMs))}`}
          </div>
        </section>
      )}
    </div>
  );
}
