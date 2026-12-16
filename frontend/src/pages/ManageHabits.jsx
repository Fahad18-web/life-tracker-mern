import { useState } from 'react';
import {
  Plus,
  Settings2,
  Bell,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Clock3,
  CalendarClock
} from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Badge } from '@astryxdesign/core/Badge';
import { Divider } from '@astryxdesign/core/Divider';
import { Banner } from '@astryxdesign/core/Banner';
import { Spinner } from '@astryxdesign/core/Spinner';
import { useCustomHabits } from '../hooks/useCustomHabits';
import { useHabitSchedules } from '../hooks/useHabitSchedules';
import { useNotification } from '../contexts/NotificationContext';
import ScheduleEditor from '../components/ScheduleEditor';
import TrackedHabitsCard from '../components/TrackedHabitsCard';
import HabitScheduleRow from '../components/HabitScheduleRow';
import { GOOD_HABITS } from '../utils/habitCatalog';
import {
  DEFAULT_SCHEDULE_FORM,
  SCHEDULE_TYPES,
  scheduleFromForm,
  validateScheduleForm
} from '../utils/habitSchedule';

const EMOJI_SUGGESTIONS = {
  good: ['🌅', '🏃', '📖', '🤲', '💻', '😴', '🥗', '💧', '🎯', '📝', '🧘', '🚶', '🌿', '⭐', '🎵', '🏋️'],
  bad: ['📱', '⏰', '🍔', '🌙', '🎮', '☕', '🍺', '😤', '💸', '🛌', '🍕', '🚬']
};

export default function ManageHabits() {
  const {
    habits, loading, saving, scheduleSavingId,
    addHabit, removeHabit, saveSchedule: saveCustomSchedule
  } = useCustomHabits();
  const {
    schedules: builtInSchedules,
    loading: builtInLoading,
    savingKey: builtInSavingKey,
    saveSchedule: saveBuiltInSchedule
  } = useHabitSchedules();
  const { reminderTime, updateReminderTime } = useNotification();

  const [form, setForm] = useState({ name: '', emoji: '⭐', type: 'good' });
  const [scheduleForm, setScheduleForm] = useState({
    ...DEFAULT_SCHEDULE_FORM,
    days: [...DEFAULT_SCHEDULE_FORM.days]
  });
  const [deleteId, setDeleteId] = useState(null);

  const goodHabits = habits.filter((h) => h.type === 'good');
  const badHabits = habits.filter((h) => h.type === 'bad');
  const canAddMore = habits.length < 10;

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;

    // Only good habits can be scheduled. "Every day" is the default and is sent
    // as nothing, so a plain habit is created exactly as before.
    let schedule;
    if (form.type === 'good') {
      const chosen = scheduleFromForm(scheduleForm);
      if (!chosen) return;
      if (chosen.type !== SCHEDULE_TYPES.DAILY) schedule = chosen;
    }

    const ok = await addHabit({ ...form, schedule });
    if (ok) {
      setForm({ name: '', emoji: '⭐', type: 'good' });
      setScheduleForm({ ...DEFAULT_SCHEDULE_FORM, days: [...DEFAULT_SCHEDULE_FORM.days] });
    }
  };

  const handleDelete = async (id) => {
    setDeleteId(id);
    await removeHabit(id);
    setDeleteId(null);
  };

  return (
    <div className="min-w-0 space-y-6">
      {/* Header */}
      <div>
        <div className="mb-1 inline-flex items-center gap-2 text-[var(--color-brand-400)]">
          <Settings2 className="h-4 w-4" aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-wider">Habits</span>
        </div>

        <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--color-text)] sm:text-3xl">
          Manage Habits
        </h1>

        <p className="mt-1 text-sm text-[var(--color-text-muted)]">
          Add up to 10 custom habits and set your daily reminder.
        </p>
      </div>
      <TrackedHabitsCard customGoodCount={goodHabits.length} />
      {/* Habit Overview */}
      <div className="grid grid-cols-3 gap-3">
        <Card padding={4}>
          <div className="mb-2 flex items-center gap-2 text-[var(--color-success)]">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span className="text-xs font-medium">Good</span>
          </div>
          <p className="text-xl font-semibold text-[var(--color-text)]">{goodHabits.length}</p>
        </Card>

        <Card padding={4}>
          <div className="mb-2 flex items-center gap-2 text-[var(--color-danger)]">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            <span className="text-xs font-medium">Bad</span>
          </div>
          <p className="text-xl font-semibold text-[var(--color-text)]">{badHabits.length}</p>
        </Card>

        <Card padding={4}>
          <div className="mb-2 flex items-center gap-2 text-[var(--color-brand-400)]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span className="text-xs font-medium">Total</span>
          </div>
          <p className="text-xl font-semibold text-[var(--color-text)]">{habits.length}/10</p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Add Habit */}
        <Card padding={5}>
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
              <Plus className="h-4 w-4 text-[var(--color-brand-400)]" aria-hidden="true" />
              Add Custom Habit
            </h2>
            <Badge variant={canAddMore ? 'neutral' : 'error'} label={`${habits.length}/10`} />
          </div>

          {!canAddMore && (
            <Banner
              status="error"
              title="Maximum 10 custom habits reached."
              className="mb-4"
            />
          )}

          <form onSubmit={handleAdd} className="space-y-5">
            <div>
              <p className="mb-2 text-sm font-medium text-[var(--color-text-secondary)]">Type</p>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  label="Good Habit"
                  variant={form.type === 'good' ? 'primary' : 'secondary'}
                  size="md"
                  icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => setForm({ ...form, type: 'good' })}
                  aria-pressed={form.type === 'good'}
                />
                <Button
                  label="Bad Habit"
                  variant={form.type === 'bad' ? 'primary' : 'secondary'}
                  size="md"
                  icon={<AlertCircle className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => setForm({ ...form, type: 'bad' })}
                  aria-pressed={form.type === 'bad'}
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-[var(--color-text-secondary)]">Emoji</p>

              <Card variant="muted" padding={3}>
                <div className="mb-3 flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--color-surface)] text-2xl">
                    {form.emoji || '⭐'}
                  </span>

                  <input
                    type="text"
                    value={form.emoji}
                    maxLength={2}
                    onChange={(e) => setForm({ ...form, emoji: e.target.value })}
                    className="w-16 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-2 text-center text-sm outline-none focus:border-[var(--color-brand-500)]"
                  />

                  <span className="text-xs text-[var(--color-text-muted)]">
                    Choose an emoji
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {EMOJI_SUGGESTIONS[form.type].map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setForm({ ...form, emoji: em })}
                      aria-pressed={form.emoji === em}
                      aria-label={`Choose ${em}`}
                      className={`flex h-9 w-9 items-center justify-center rounded-lg border text-base transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-500)] ${form.emoji === em
                        ? 'border-[var(--color-brand-500)] bg-[var(--color-brand-500)]/10'
                        : 'border-transparent hover:border-[var(--color-border)] hover:bg-[var(--color-surface)]'
                        }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </Card>
            </div>

            {form.type === 'good' && (
              <div>
                <p className="mb-2 text-sm font-medium text-[var(--color-text-secondary)]">
                  How often
                </p>
                <ScheduleEditor
                  value={scheduleForm}
                  onChange={setScheduleForm}
                  disabled={saving}
                  idPrefix="new-habit"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="habit-name"
                className="mb-2 block text-sm font-medium text-[var(--color-text-secondary)]"
              >
                Habit Name
              </label>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="habit-name"
                  name="habitName"
                  type="text"
                  required
                  maxLength={50}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={form.type === 'good' ? 'e.g. Journaling' : 'e.g. Skipping lunch'}
                  className="min-w-0 flex-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm outline-none transition focus:border-[var(--color-brand-500)] focus:ring-2 focus:ring-[var(--color-brand-500)]/20"
                />

                <Button
                  type="submit"
                  label={saving ? 'Adding…' : 'Add'}
                  variant="primary"
                  size="md"
                  icon={<Plus className="h-4 w-4" aria-hidden="true" />}
                  isLoading={saving}
                  isDisabled={
                    saving ||
                    !canAddMore ||
                    !form.name.trim() ||
                    (form.type === 'good' && Boolean(validateScheduleForm(scheduleForm)))
                  }
                />
              </div>

              <p className="mt-2 text-right text-xs text-[var(--color-text-muted)]">
                {habits.length}/10 habits used
              </p>
            </div>
          </form>
        </Card>

        {/* Habit List */}
        <Card padding={5}>
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-[var(--color-text)]">
              Your Custom Habits
            </h2>

            <Badge variant="neutral" label={`${habits.length} total`} />
          </div>
          <Divider className="mb-4" />

          {loading ? (
            <div className="flex justify-center py-8">
              <Spinner size="md" label="Loading custom habits" />
            </div>
          ) : habits.length === 0 ? (
            <Card variant="muted" padding={6} className="text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-brand-500)]/10">
                <Sparkles className="h-6 w-6 text-[var(--color-brand-400)]" aria-hidden="true" />
              </div>
              <p className="text-sm text-[var(--color-text-secondary)]">
                No custom habits yet. Add one on the left.
              </p>
            </Card>
          ) : (
            <div className="space-y-5">
              {[
                {
                  title: 'Good Habits',
                  items: goodHabits,
                  color: 'var(--color-success)',
                  icon: CheckCircle2
                },
                {
                  title: 'Bad Habits',
                  items: badHabits,
                  color: 'var(--color-danger)',
                  icon: AlertCircle
                }
              ].map(({ title, items, color, icon: Icon }) => (
                items.length > 0 && (
                  <div key={title}>
                    <div className="mb-2 flex items-center gap-2">
                      <Icon className="h-4 w-4" style={{ color }} aria-hidden="true" />
                      <Badge
                        variant={title === 'Good Habits' ? 'success' : 'error'}
                        label={`${title} · ${items.length}`}
                      />
                    </div>

                    <div className="space-y-2">
                      {items.map((h) => (
                        <Card
                          key={h._id}
                          variant="muted"
                          padding={3}
                          className="flex items-center gap-3"
                        >
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--color-surface)] text-lg">
                            {h.emoji}
                          </span>

                          <div className="min-w-0 flex-1">
                            <span className="text-sm font-medium text-[var(--color-text)]">
                              {h.name}
                            </span>

                            {h.type === 'good' && (
                              <HabitScheduleRow
                                idPrefix={`custom-${h._id}`}
                                schedule={h.schedule}
                                upcomingSchedule={h.upcomingSchedule}
                                saving={scheduleSavingId === h._id}
                                onSave={(next) => saveCustomSchedule(h._id, next)}
                              />
                            )}
                          </div>

                          <IconButton
                            label={`Delete ${h.name}`}
                            variant="destructive"
                            size="sm"
                            icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                            isDisabled={deleteId === h._id}
                            onClick={() => handleDelete(h._id)}
                          />
                        </Card>
                      ))}
                    </div>
                  </div>
                )
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Built-in habit schedules */}
      <Card padding={5}>
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-brand-500)]/12">
            <CalendarClock className="h-5 w-5 text-[var(--color-brand-400)]" aria-hidden="true" />
          </div>

          <div>
            <h2 className="text-sm font-semibold text-[var(--color-text)]">
              Schedules for your core habits
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">
              Choose which days each habit is expected. Other days are never counted as missed.
            </p>
          </div>
        </div>
        <Divider className="mb-4" />

        {builtInLoading ? (
          <div className="flex justify-center py-6">
            <Spinner size="md" label="Loading habit schedules" />
          </div>
        ) : (
          <div className="grid gap-2 lg:grid-cols-2">
            {GOOD_HABITS.map(({ key, label, emoji }) => (
              <Card
                key={key}
                variant="muted"
                padding={3}
                className="flex items-start gap-3"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--color-surface)] text-lg">
                  {emoji}
                </span>

                <div className="min-w-0 flex-1">
                  <span className="text-sm font-medium text-[var(--color-text)]">{label}</span>

                  <HabitScheduleRow
                    idPrefix={`builtin-${key}`}
                    schedule={builtInSchedules[key]?.schedule}
                    upcomingSchedule={builtInSchedules[key]?.upcomingSchedule}
                    saving={builtInSavingKey === key}
                    onSave={(next) => saveBuiltInSchedule(key, next)}
                  />
                </div>
              </Card>
            ))}
          </div>
        )}
      </Card>

      {/* Daily Reminder */}
      <Card padding={5}>
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-brand-500)]/12">
            <Bell className="h-5 w-5 text-[var(--color-brand-400)]" aria-hidden="true" />
          </div>

          <div>
            <h2 className="text-sm font-semibold text-[var(--color-text)]">
              Daily Reminder
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">
              Configure your daily logging reminder.
            </p>
          </div>
        </div>

        <Divider className="mb-4" />

        <p className="mb-4 text-sm text-[var(--color-text-muted)]">
          A banner appears after this time if you haven&apos;t logged today.
        </p>

        <Card variant="muted" padding={3} className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-[var(--color-text-secondary)]">
            <Clock3 className="h-4 w-4 text-[var(--color-brand-400)]" aria-hidden="true" />
            <label htmlFor="reminder-time" className="text-sm">
              Reminder Time
            </label>
          </div>

          <input
            id="reminder-time"
            name="reminderTime"
            type="time"
            value={reminderTime}
            onChange={(e) => updateReminderTime(e.target.value)}
            className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none transition focus:border-[var(--color-brand-500)]"
          />

          <span className="text-xs text-[var(--color-text-muted)]">
            Currently <strong className="text-[var(--color-text-secondary)]">{reminderTime}</strong>
          </span>
        </Card>
      </Card>
    </div>
  );
}