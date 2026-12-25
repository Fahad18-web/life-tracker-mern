import { SmilePlus } from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { describeMoodHabitPattern } from '../utils/moodHabitPattern';
import { resolveHabitIcon } from '../utils/habitIcons';

/**
 * Mood on the days a habit was done versus not done (last 90 days).
 * Only days the user logged are used, and the card says plainly that this is a
 * pattern, not a cause.
 */
export default function MoodHabitCard({ pattern }) {
  const summary = describeMoodHabitPattern(pattern);

  return (
    <section
      aria-labelledby="mood-habit-title"
    >
      <Card padding={4}>
        <div className="flex items-start gap-3">
          <SmilePlus
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-400)]"
            aria-hidden="true"
          />

          <div className="min-w-0">
            <h2
              id="mood-habit-title"
              className="text-sm font-semibold text-[var(--color-text)]"
            >
              Mood and habits
            </h2>

            <p className="mt-1 text-sm text-[var(--color-text)]">{summary.headline}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
              {summary.detail}
            </p>
          </div>
        </div>

      {summary.items.length > 0 && (
        <>
          <ul className="mt-4 space-y-3">
            {summary.items.map((item) => {
              const HabitIcon = resolveHabitIcon({
                key: item.key,
                emoji: item.emoji,
                kind: item.kind
              });
              return (
                <li
                  key={`${item.kind}-${item.key}`}
                  className="flex items-start gap-3 rounded-xl bg-[var(--color-bg)]/50 p-3"
                >
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--color-surface)] text-[var(--color-brand-400)]">
                    <HabitIcon className="h-4 w-4" aria-hidden="true" />
                  </span>

                  <div className="min-w-0">
                    <p className="text-sm leading-relaxed text-[var(--color-text)]">{item.text}</p>
                    <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">
                      Based on {item.done} {item.done === 1 ? 'day' : 'days'} with and{' '}
                      {item.notDone} {item.notDone === 1 ? 'day' : 'days'} without
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>

          <p className="mt-3 text-[11px] text-[var(--color-text-muted)]">
            Average mood out of 5, last 90 days. Days you did not log are not counted.
          </p>
        </>
      )}
      </Card>
    </section>
  );
}