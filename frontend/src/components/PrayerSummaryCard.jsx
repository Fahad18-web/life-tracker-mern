import { Moon } from 'lucide-react';
import { describePrayerSummary } from '../utils/prayers';

/**
 * The five prayers over the last 30 days, plus the fast when it was logged.
 * Only days where prayers were ticked are counted.
 */
export default function PrayerSummaryCard({ summary }) {
  const view = describePrayerSummary(summary);

  return (
    <section
      aria-labelledby="prayer-summary-title"
      className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <Moon className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-400)]" aria-hidden="true" />
        <div className="min-w-0">
          <h2 id="prayer-summary-title" className="text-sm font-semibold text-[var(--color-text)]">
            Prayers
          </h2>
          <p className="mt-1 text-sm text-[var(--color-text)]">{view.headline}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">{view.detail}</p>
        </div>
      </div>

      {view.items.length > 0 && (
        <ul className="mt-4 space-y-2.5">
          {view.items.map((item) => (
            <li key={item.key}>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--color-text)]">{item.label}</span>
                <span className="tabular-nums text-[var(--color-text-secondary)]">
                  {item.prayed}/{item.tracked}
                </span>
              </div>
              <div
                className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--color-border)]"
                role="img"
                aria-label={`${item.label}: ${item.percent}% of logged days`}
              >
                <div
                  className="h-full rounded-full bg-[var(--color-brand-400)]"
                  style={{ width: `${item.percent}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {view.fastText && (
        <p className="mt-4 rounded-xl bg-[var(--color-bg)]/50 p-3 text-xs text-[var(--color-text-secondary)]">
          {view.fastText}
        </p>
      )}
    </section>
  );
}