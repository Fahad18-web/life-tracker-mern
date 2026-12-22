import { RefreshCw, ArrowRight } from 'lucide-react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';

/**
 * Highlights the weakest (or only) replacement pair — product USP, no AI.
 */
export default function ReplacementFocusCard({ focus }) {
  if (!focus) return null;

  const rate = focus.rate;

  return (
    <section
      aria-labelledby="replacement-focus-title"
    >
      <Card padding={5}>
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand-600)]/15 text-[var(--color-brand-400)]">
            <RefreshCw className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p
              id="replacement-focus-title"
              className="text-xs font-semibold uppercase tracking-wider text-[var(--color-brand-400)]"
            >
              Replacement focus
            </p>
            <p className="mt-1 font-display text-lg font-semibold text-[var(--color-text)]">
              {focus.label}
              {rate != null && (
                <span className="ml-2 text-sm font-medium text-[var(--color-text-muted)]">
                  {rate}%
                </span>
              )}
            </p>
            {focus.progressLabel && (
              <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                {focus.progressLabel}
              </p>
            )}
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-text-secondary)]">
              {focus.message}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                href="/log"
                label="Log today"
                variant="primary"
                size="md"
                endContent={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
              />
              <Button
                href="/replacements"
                label="View pairs"
                variant="secondary"
                size="md"
              />
            </div>
          </div>
        </div>
      </Card>
    </section>
  );
}