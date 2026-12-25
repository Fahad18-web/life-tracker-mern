import { Flame } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getDateKey } from '../utils/dateKey';
import { buildStreakRows } from '../utils/streakRows';
import { resolveHabitIcon } from '../utils/habitIcons';

const GRADE_FILL = {
  A: 'bg-[var(--color-success)]',
  B: 'bg-[#84cc16]',
  C: 'bg-[var(--color-warning)]',
  D: 'bg-[#f97316]',
  F: 'bg-[var(--color-danger)]'
};

/**
 * Visual habit streaks: 7-day activity strip + relative streak bars.
 */
export default function StreakVisualization({
  weekly = [],
  streaks = {},
  customStreaks = {},
  scheduled = {},
  overallStreak = 0
}) {
  const { user } = useAuth();
  const todayStr = getDateKey(new Date(), user?.timezone);

  // Habits with a schedule count days or weeks as the API says; every other
  // habit is a plain daily habit and is shown as before.
  const allHabits = buildStreakRows({ streaks, customStreaks, scheduled, overallStreak });

  if (weekly.length === 0 && allHabits.length === 0) {
    return null;
  }

  return (
    <section className="space-y-4" aria-labelledby="streak-viz-title">
      <div className="flex items-center gap-2">
        <Flame className="h-4 w-4 text-[var(--color-warning)]" />
        <h2
          id="streak-viz-title"
          className="text-sm font-semibold text-[var(--color-text)]"
        >
          Streak visualization
        </h2>
      </div>

      {/* 7-day logging activity */}
      {weekly.length > 0 && (
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              This week
            </p>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Overall streak{' '}
              <span className="font-semibold text-[var(--color-brand-400)]">
                {overallStreak}d
              </span>
            </p>
          </div>
          <div className="flex items-end justify-between gap-1.5 sm:gap-2">
            {weekly.map((d) => {
              const logged = d.netScore != null || d.grade;
              const isToday = d.date === todayStr;
              const dayLabel = new Date(d.date + 'T12:00:00').toLocaleDateString(
                'en-PK',
                { weekday: 'short' }
              );
              const fill = logged
                ? GRADE_FILL[d.grade] || 'bg-[var(--color-brand-500)]'
                : 'bg-[var(--color-border)]';

              return (
                <div
                  key={d.date}
                  className="flex flex-1 flex-col items-center gap-1.5"
                  title={
                    logged
                      ? `${d.date}: score ${d.netScore ?? '—'} (${d.grade || '—'})`
                      : `${d.date}: not logged`
                  }
                >
                  <div
                    className={`h-8 w-full max-w-[2.25rem] rounded-md sm:h-10 ${fill} ${isToday ? 'ring-2 ring-[var(--color-brand-400)] ring-offset-1 ring-offset-[var(--color-surface)]' : ''
                      }`}
                    style={{
                      opacity: logged ? 1 : 0.35
                    }}
                  />
                  <span
                    className={`text-[10px] font-medium ${isToday
                        ? 'text-[var(--color-brand-400)]'
                        : 'text-[var(--color-text-muted)]'
                      }`}
                  >
                    {dayLabel}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-[11px] text-[var(--color-text-muted)]">
            Taller color = logged day (by grade). Grey = not logged.
          </p>
        </div>
      )}

      {/* Per-habit streak bars */}
      {allHabits.length > 0 && (
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
            Habit streaks
          </p>
          <ul className="space-y-3">
            {allHabits.map((h) => {
              const pct = h.pct;
              const barColor =
                h.kind === 'bad'
                  ? 'bg-[var(--color-danger)]'
                  : 'bg-[var(--color-warning)]';

              const HabitIcon = resolveHabitIcon({
                key: h.id,
                emoji: h.emoji,
                kind: h.kind
              });

              return (
                <li key={h.id}>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-xs font-medium text-[var(--color-text-secondary)]">
                      <HabitIcon className="h-3.5 w-3.5 shrink-0 text-[var(--color-brand-400)]" aria-hidden="true" />
                      <span className="truncate">{h.label}</span>
                      {h.scheduleText && (
                        <span className="ml-1 text-[10px] text-[var(--color-text-muted)]">
                          ({h.scheduleText})
                        </span>
                      )}
                      {h.kind === 'bad' && (
                        <span className="ml-1 text-[10px] text-[var(--color-text-muted)]">
                          (avoid)
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 font-display text-sm font-semibold text-[var(--color-text)]">
                      {h.count}
                      <span className="ml-0.5 text-[10px] font-medium text-[var(--color-text-muted)]">
                        {h.suffix}
                      </span>
                    </span>
                  </div>
                  <div
                    className="h-2 overflow-hidden rounded-full bg-[var(--color-border)]/60"
                    role="presentation"
                  >
                    <div
                      className={`h-full rounded-full transition-[width] duration-500 ease-out ${barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}