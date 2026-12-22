import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import { PLAN_MAX_LENGTH } from '../utils/replacementPlan';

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
    <div className="min-w-0 space-y-3">
      <div className="min-w-0">
        <TextInput
          id={`${idPrefix}-cue`}
          type="text"
          label="If…"
          size="md"
          width="100%"
          value={cue}
          isDisabled={disabled}
          onChange={(value) =>
            onChange({ cue: value.slice(0, PLAN_MAX_LENGTH), action })
          }
          placeholder="the moment the urge usually starts"
        />

        {suggestions.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {suggestions.map((suggestion) => (
              <Button
                key={suggestion}
                label={suggestion}
                variant="secondary"
                size="sm"
                isDisabled={disabled}
                onClick={() => onChange({ cue: suggestion, action })}
                className="max-w-full"
              />
            ))}
          </div>
        )}
      </div>

      <div className="min-w-0">
        <TextInput
          id={`${idPrefix}-action`}
          type="text"
          label="…then I will"
          size="md"
          width="100%"
          value={action}
          isDisabled={disabled}
          onChange={(value) =>
            onChange({ cue, action: value.slice(0, PLAN_MAX_LENGTH) })
          }
          placeholder={actionPlaceholder}
        />
        <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">
          Leave this empty to use your replacement habit.
        </p>
      </div>
    </div>
  );
}