import { useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Button } from '@astryxdesign/core/Button';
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
          <Button
            label="Change schedule"
            variant="ghost"
            size="sm"
            onClick={open}
          />
        )}
      </div>

      {upcoming && (
        <p className="mt-1 text-xs text-[var(--color-warning,var(--color-text-muted))]">{upcoming}</p>
      )}

      {editing && (
        <Card variant="muted" padding={3} className="mt-3 space-y-3">
          <ScheduleEditor
            value={form}
            onChange={setForm}
            disabled={saving}
            idPrefix={idPrefix}
          />

          {startNote && !invalid && (
            <p className="text-xs text-[var(--color-text-muted)]">{startNote}</p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              label={saving ? 'Saving…' : 'Save schedule'}
              variant="primary"
              size="sm"
              isLoading={saving}
              isDisabled={saving || invalid || unchanged}
              onClick={handleSave}
            />
            <Button
              label="Cancel"
              variant="secondary"
              size="sm"
              isDisabled={saving}
              onClick={() => setEditing(false)}
            />
          </div>
        </Card>
      )}
    </div>
  );
}