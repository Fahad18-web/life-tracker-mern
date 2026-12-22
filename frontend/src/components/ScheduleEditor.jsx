import { Minus, Plus } from 'lucide-react';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import {
  SegmentedControl,
  SegmentedControlItem
} from '@astryxdesign/core/SegmentedControl';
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
      <SegmentedControl
        value={value.type}
        onChange={(type) => onChange({ ...value, type })}
        label="How often"
        size="sm"
        layout="fill"
        isDisabled={disabled}
      >
        {OPTIONS.map(({ type, label }) => (
          <SegmentedControlItem key={type} value={type} label={label} />
        ))}
      </SegmentedControl>

      {value.type === SCHEDULE_TYPES.WEEKDAYS && (
        <div>
          <p id={`${idPrefix}-days-label`} className="mb-2 text-xs text-[var(--color-text-muted)]">
            Days this habit is expected
          </p>
          <div role="group" aria-labelledby={`${idPrefix}-days-label`} className="flex flex-wrap gap-1.5">
            {WEEKDAYS.map(({ day, short, long }) => {
              const active = value.days.includes(day);
              return (
                <Button
                  key={day}
                  label={short}
                  variant={active ? 'primary' : 'secondary'}
                  size="sm"
                  aria-pressed={active}
                  aria-label={long}
                  onClick={() => toggleDay(day)}
                  isDisabled={disabled}
                  className="min-w-11"
                />
              );
            })}
          </div>
        </div>
      )}

      {value.type === SCHEDULE_TYPES.WEEKLY_TARGET && (
        <div className="flex items-center gap-3">
          <IconButton
            label="Fewer times per week"
            icon={<Minus className="h-4 w-4" aria-hidden="true" />}
            variant="secondary"
            size="md"
            isDisabled={disabled || value.target <= MIN_WEEKLY_TARGET}
            onClick={() => setTarget(value.target - 1)}
          />

          <p
            id={`${idPrefix}-target`}
            aria-live="polite"
            className="min-w-[8rem] text-center text-sm font-semibold text-[var(--color-text)]"
          >
            {value.target} {value.target === 1 ? 'time' : 'times'} a week
          </p>

          <IconButton
            label="More times per week"
            icon={<Plus className="h-4 w-4" aria-hidden="true" />}
            variant="secondary"
            size="md"
            isDisabled={disabled || value.target >= MAX_WEEKLY_TARGET}
            onClick={() => setTarget(value.target + 1)}
          />
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-[var(--color-danger)]">{error}</p>
      )}
    </div>
  );
}