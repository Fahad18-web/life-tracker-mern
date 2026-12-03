import { Minus, Plus } from 'lucide-react';
import {
  SCHEDULE_TYPES,
  WEEKDAYS,
  MIN_WEEKLY_TARGET,
  MAX_WEEKLY_TARGET,
  validateScheduleForm
} from '../utils/habitSchedule';

const OPTIONS = [
  { type: SCHEDULE_TYPES.DAILY, label: 'Every day' },
  { type: SCHEDULE_TYPES.WEEKDAYS, label: 'Certain days' },
  { type: SCHEDULE_TYPES.WEEKLY_TARGET, label: 'X times a week' }
];

/**
 * Controlled editor for one schedule. It only edits form state; saving is up
 * to the parent. `value` is { type, days, target } (see utils/habitSchedule).
 */
export default function ScheduleEditor({ value, onChange, disabled = false, idPrefix = 'schedule' }) {
  const error = validateScheduleForm(value);

  const toggleDay = (day) => {
    const has = value.days.includes(day);
    const days = has ? value.days.filter((d) => d !== day) : [...value.days, day];
    onChange({ ...value, days: days.sort((a, b) => a - b) });
  };

  const setTarget = (next) => {
    const target = Math.min(MAX_WEEKLY_TARGET, Math.max(MIN_WEEKLY_TARGET, next));
    onChange({ ...value, target });
  };

  return (
    <div className="space-y-3">
      <div
        role="radiogroup"
        aria-label="How often"
        className="grid grid-cols-1 gap-2 sm:grid-cols-3"
      >
        {OPTIONS.map(({ type, label }) => {
          const active = value.type === type;
          return (
            <button
              key={type}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onChange({ ...value, type })}
              className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition disabled:opacity-50 ${
                active
                  ? 'border-[var(--color-brand-500)] bg-[var(--color-brand-500)]/10 text-[var(--color-brand-400)]'
                  : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text-secondary)] hover:border-[var(--color-brand-500)]/40'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {value.type === SCHEDULE_TYPES.WEEKDAYS && (
        <div>
          <p id={`${idPrefix}-days-label`} className="mb-2 text-xs text-[var(--color-text-muted)]">
            Days this habit is expected
          </p>
          <div role="group" aria-labelledby={`${idPrefix}-days-label`} className="flex flex-wrap gap-1.5">
            {WEEKDAYS.map(({ day, short, long }) => {
              const active = value.days.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={active}
                  aria-label={long}
                  disabled={disabled}
                  onClick={() => toggleDay(day)}
                  className={`h-10 w-12 rounded-lg border text-xs font-semibold transition disabled:opacity-50 ${
                    active
                      ? 'border-[var(--color-brand-500)] bg-[var(--color-brand-500)]/15 text-[var(--color-brand-400)]'
                      : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text-muted)] hover:border-[var(--color-brand-500)]/40'
                  }`}
                >
                  {short}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {value.type === SCHEDULE_TYPES.WEEKLY_TARGET && (
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Fewer times per week"
            disabled={disabled || value.target <= MIN_WEEKLY_TARGET}
            onClick={() => setTarget(value.target - 1)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text-secondary)] transition hover:border-[var(--color-brand-500)]/40 disabled:opacity-40"
          >
            <Minus className="h-4 w-4" />
          </button>

          <p
            id={`${idPrefix}-target`}
            aria-live="polite"
            className="min-w-[8rem] text-center text-sm font-semibold text-[var(--color-text)]"
          >
            {value.target} {value.target === 1 ? 'time' : 'times'} a week
          </p>

          <button
            type="button"
            aria-label="More times per week"
            disabled={disabled || value.target >= MAX_WEEKLY_TARGET}
            onClick={() => setTarget(value.target + 1)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text-secondary)] transition hover:border-[var(--color-brand-500)]/40 disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-[var(--color-danger)]">{error}</p>
      )}
    </div>
  );
}