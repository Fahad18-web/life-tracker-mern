import { Heart, ArrowRight } from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Button } from '@astryxdesign/core/Button';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { buildStreakRecovery } from '../../utils/streakRecovery';

/**
 * Streak recovery surface (Phase B).
 * - start: missed / streak 0 + history
 * - progress: overallStreak 1–2 after a real history
 * Hides when streak ≥ 3 or brand-new user (no history).
 */
export default function MissedDayBanner({
  hasLoggedToday,
  overallStreak,
  hasHistory
}) {
  const recovery = buildStreakRecovery({
    hasLoggedToday: Boolean(hasLoggedToday),
    overallStreak,
    hasHistory: Boolean(hasHistory)
  });

  if (!recovery.active) return null;

  const { mode, day, target, title, message } = recovery;

  return (
    <Card
      padding={4}
      role="status"
      aria-labelledby="streak-recovery-title"
    >
      <div className="flex items-start gap-3">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-brand-500)]/12 text-[var(--color-brand-400)]">
          <Heart className="h-4 w-4" aria-hidden="true" />
        </span>

        <div className="min-w-0 flex-1">
          <h2
            id="streak-recovery-title"
            className="text-sm font-semibold text-[var(--color-text)]"
          >
            {title}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-[var(--color-text-secondary)]">
            {message}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <div className="w-full max-w-xs">
              <ProgressBar
                value={day}
                max={target}
                label="Comeback progress"
                isLabelHidden
                variant="accent"
              />
            </div>
            <span className="text-xs font-medium text-[var(--color-text-muted)]">
              Day {day} of {target}
            </span>
          </div>

          {mode === 'start' || !hasLoggedToday ? (
            <div className="mt-3">
              <Button
                href="/log"
                label="Log today"
                variant="primary"
                size="sm"
                endContent={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
              />
            </div>
          ) : (
            <p className="mt-3 text-xs text-[var(--color-text-muted)]">
              Today is counted. See you tomorrow.
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}