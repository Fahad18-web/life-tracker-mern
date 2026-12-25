import { ListChecks } from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { describeCustomHabitInsights } from '../utils/customHabitInsights';
import { resolveHabitIcon } from '../utils/habitIcons';

const TREND_CLASS = {
  better: 'text-[var(--color-success)]',
  worse: 'text-[var(--color-warning)]',
  steady: 'text-[var(--color-text-muted)]'
};

/**
 * How each of the user's own habits is going over the last 30 days.
 * Rest days on a weekday schedule are never counted as misses, and days that
 * were not logged are not counted at all.
 */
export default function CustomHabitInsightsCard({ data }) {
  const summary = describeCustomHabitInsights(data);

  return (
    <section
      aria-labelledby="custom-habit-insights-title"
    >
      <Card padding={4}>
        <div className="flex items-start gap-3">
          <ListChecks
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-400)]"
            aria-hidden="true"
          />

          <div className="min-w-0">
            <h2
              id="custom-habit-insights-title"
              className="text-sm font-semibold text-[var(--color-text)]"
            >
              Your own habits
            </h2>

            <p className="mt-1 text-sm text-[var(--color-text)]">{summary.headline}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
              {summary.detail}
            </p>
          </div>
        </div>

      {summary.items.length > 0 && (
        <ul className="mt-4 space-y-3">
          {summary.items.map((item) => {
            const HabitIcon = resolveHabitIcon({
              key: item.key,
              emoji: item.emoji,
              kind: item.kind
            });
            return (
              <li key={`${item.kind}-${item.key}`}>
                <Card variant="muted" padding={3}>
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--color-surface)] text-[var(--color-brand-400)]">
                      <HabitIcon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <p className="min-w-0 flex-1 break-words text-sm font-medium text-[var(--color-text)]">
                      {item.name}
                      {item.kind === 'bad' && (
                        <span className="ml-2 text-[11px] font-normal text-[var(--color-text-muted)]">
                          to avoid
                        </span>
                      )}
                    </p>
                    {item.rateText && (
                      <p className="shrink-0 text-sm font-semibold tabular-nums text-[var(--color-text)]">
                        {item.rateText}
                      </p>
                    )}
                  </div>

              {item.meter !== null && (
                <div className="mt-2">
                  <ProgressBar
                    value={item.meter}
                    max={100}
                    label={`${item.name}: ${item.rateText} of logged days`}
                    isLabelHidden
                    variant={item.kind === 'good' ? 'accent' : 'warning'}
                  />
                </div>
              )}

                  <p className="mt-2 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                    {item.detail}
                  </p>

                  {item.trend && (
                    <p className={`mt-1 text-xs ${TREND_CLASS[item.trend.tone]}`}>{item.trend.text}</p>
                  )}
                  {item.weekdayText && (
                    <p className="mt-1 text-xs text-[var(--color-text-secondary)]">{item.weekdayText}</p>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      </Card>
    </section>
  );
}