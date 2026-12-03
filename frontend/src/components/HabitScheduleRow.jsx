import { useState } from 'react';
import { CalendarClock } from 'lucide-react';
import ScheduleEditor from './ScheduleEditor';
import {
  describeScheduleText,
  describeStart,
  describeUpcoming,
  formFromSchedule,
  scheduleFromForm,
  schedulesEqual,
  validateScheduleForm
} from '../utils/habitSchedule';

/**
 * One habit's schedule: the current rule in words, a planned change if there
 * is one, and an inline editor. `onSave(schedule)` returns true on success.
 */
export default function HabitScheduleRow({
  idPrefix,
  schedule,
  upcomingSchedule,
  saving = false,
  onSave
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => formFromSchedule(schedule));

  const next = scheduleFromForm(form);
  const invalid = Boolean(validateScheduleForm(form));
  const unchanged = next ? schedulesEqual(schedule, next) : true;
  const startNote = describeStart(schedule, next);
  const upcoming = describeUpcoming(upcomingSchedule);

  const open = () => {
    setForm(formFromSchedule(schedule));
    setEditing(true);
  };

  const handleSave = async () => {
    if (!next || unchanged) return;
    const ok = await onSave(next);
    if (ok) setEditing(false);
  };

  return (
    <div className="mt-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
          <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{describeScheduleText(schedule)}</span>
        </span>

        {!editing && (
          <button
            type="button"
            onClick={open}
            className="text-xs font-medium text-[var(--color-brand-400)] hover:underline"
          >
            Change schedule
          </button>
        )}
      </div>

      {upcoming && (
        <p className="mt-1 text-xs text-[var(--color-warning,var(--color-text-muted))]">{upcoming}</p>
      )}

      {editing && (
        <div className="mt-3 space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
          <ScheduleEditor
            value={form}
            onChange={setForm}
            disabled={saving}
            idPrefix={idPrefix}
          />

          {startNote && !invalid && (
            <p className="text-xs text-[var(--color-text-muted)]">{startNote}</p>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || invalid || unchanged}
              className="rounded-lg bg-[var(--color-brand-600)] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[var(--color-brand-500)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save schedule'}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              disabled={saving}
              className="rounded-lg border border-[var(--color-border)] px-3 py-2 text-xs font-medium text-[var(--color-text-secondary)] transition hover:border-[var(--color-brand-500)]/40 disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}