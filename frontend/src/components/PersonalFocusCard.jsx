import { Target, ArrowRight } from 'lucide-react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';

/**
 * Personalized weekly focus from analytics (rule-based, no AI).
 */
export default function PersonalFocusCard({ focus }) {
  if (!focus) return null;

  return (
    <section
      aria-labelledby="personal-focus-title"
    >
      <Card padding={5} className="border-[var(--color-brand-500)]/35 bg-[var(--color-brand-600)]/10">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand-600)]/20 text-[var(--color-brand-400)]">
            <Target className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p
              id="personal-focus-title"
              className="text-xs font-semibold uppercase tracking-wider text-[var(--color-brand-400)]"
            >
              {focus.title || 'This week’s focus'}
            </p>

            {focus.habitLabel && (
              <p className="mt-1 font-display text-lg font-semibold text-[var(--color-text)]">
                {focus.habitLabel}
                {focus.kind === 'good' && focus.loggedDays > 0 && (
                  <span className="ml-2 text-sm font-medium text-[var(--color-text-muted)]">
                    {focus.count}/{focus.loggedDays} days
                  </span>
                )}
                {focus.kind === 'bad' && focus.loggedDays > 0 && (
                  <span className="ml-2 text-sm font-medium text-[var(--color-text-muted)]">
                    slipped {focus.count}/{focus.loggedDays}
                  </span>
                )}
              </p>
            )}

            <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-text-secondary)]">
              {focus.message}
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              {focus.cta?.to && (
                <Button
                  href={focus.cta.to}
                  label={focus.cta.label || 'Log today'}
                  variant="primary"
                  size="md"
                  endContent={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
                />
              )}
              {focus.secondaryCta?.to && (
                <Button
                  href={focus.secondaryCta.to}
                  label={focus.secondaryCta.label}
                  variant="secondary"
                  size="md"
                />
              )}
            </div>
          </div>
        </div>
      </Card>
    </section>
  );
}