import { CalendarRange } from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { buildWeekdayRows, describeWeekdayPattern } from '../utils/weekdayPattern';

/**
 * Average score for each weekday over the last 90 days, from the insights API.
 * Only days the user logged are averaged; a day with no log is not a bad day.
 */
export default function WeekdayPatternCard({ pattern }) {
  const rows = buildWeekdayRows(pattern);
  const summary = describeWeekdayPattern(pattern);
  const hasData = rows.some((row) => row.entries > 0);

  return (
    <section
      aria-labelledby="weekday-pattern-title"
    >
      <Card padding={4}>
        <div className="flex items-start gap-3">
          <CalendarRange
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-400)]"
            aria-hidden="true"
          />

          <div className="min-w-0">
            <h2
              id="weekday-pattern-title"
              className="text-sm font-semibold text-[var(--color-text)]"
            >
              Your week at a glance
            </h2>

            <p className="mt-1 text-sm text-[var(--color-text)]">{summary.headline}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
              {summary.detail}
            </p>
          </div>
        </div>

      {hasData && (
        <>
          <ul className="mt-4 grid grid-cols-7 gap-1.5 sm:gap-2">
            {rows.map((row) => {
              const label = row.entries > 0
                ? `${row.name}: average score ${row.avgScore} over ${row.entries} logged ${row.entries === 1 ? 'day' : 'days'}`
                : `${row.name}: no logged days`;

              return (
                <li
                  key={row.weekday}
                  aria-label={label}
                  title={label}
                  className="flex flex-col items-center gap-1.5"
                >
                  <span className="text-[11px] font-semibold text-[var(--color-text-secondary)]">
                    {row.avgScore ?? '—'}
                  </span>

                  <div className="flex h-20 w-full max-w-[2.25rem] items-end rounded-md bg-[var(--color-border)]/40">
                    <div
                      className={`w-full rounded-md transition-[height] duration-500 motion-reduce:transition-none ${
                        row.isBest
                          ? 'bg-[var(--color-success)]'
                          : row.isWorst
                            ? 'bg-[var(--color-warning)]'
                            : 'bg-[var(--color-brand-500)]'
                      }`}
                      style={{ height: `${row.pct}%` }}
                    />
                  </div>

                  <span
                    className={`text-[10px] font-medium ${
                      row.isBest || row.isWorst
                        ? 'text-[var(--color-text)]'
                        : 'text-[var(--color-text-muted)]'
                    }`}
                  >
                    {row.short}
                  </span>
                </li>
              );
            })}
          </ul>

          <p className="mt-3 text-[11px] text-[var(--color-text-muted)]">
            Average score of the days you logged, last 90 days. Days you did not log are not counted.
          </p>
        </>
      )}
      </Card>
    </section>
  );
}