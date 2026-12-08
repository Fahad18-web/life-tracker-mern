import { PLAN_MAX_LENGTH } from '../utils/replacementPlan';

const inputClass =
  'w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-brand-500)] focus:ring-2 focus:ring-[var(--color-brand-500)]/20 disabled:opacity-60';

/**
 * The two boxes of an if-then plan. The parent owns the values.
 * "suggestions" are tap-to-fill starting points for the "If" box.
 */
export default function ReplacementPlanFields({
  idPrefix,
  cue,
  action,
  onChange,
  suggestions = [],
  actionPlaceholder = 'do my replacement habit',
  disabled = false
}) {
  return (
    <div className="space-y-3">
      <div>
        <label
          htmlFor={`${idPrefix}-cue`}
          className="mb-1.5 block text-sm text-[var(--color-text-secondary)]"
        >
          If…
        </label>
        <input
          id={`${idPrefix}-cue`}
          type="text"
          value={cue}
          maxLength={PLAN_MAX_LENGTH}
          disabled={disabled}
          onChange={(e) => onChange({ cue: e.target.value, action })}
          placeholder="the moment the urge usually starts"
          className={inputClass}
        />

        {suggestions.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                disabled={disabled}
                onClick={() => onChange({ cue: suggestion, action })}
                className="rounded-full border border-[var(--color-border)] px-2.5 py-1 text-left text-[11px] text-[var(--color-text-secondary)] hover:border-[var(--color-brand-500)] hover:text-[var(--color-text)] disabled:opacity-60"
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-action`}
          className="mb-1.5 block text-sm text-[var(--color-text-secondary)]"
        >
          …then I will
        </label>
        <input
          id={`${idPrefix}-action`}
          type="text"
          value={action}
          maxLength={PLAN_MAX_LENGTH}
          disabled={disabled}
          onChange={(e) => onChange({ cue, action: e.target.value })}
          placeholder={actionPlaceholder}
          className={inputClass}
        />
        <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">
          Leave this empty to use your replacement habit.
        </p>
      </div>
    </div>
  );
}