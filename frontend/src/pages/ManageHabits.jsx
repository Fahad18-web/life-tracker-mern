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
  CalendarClock,
  Sunrise,
  Dumbbell,
  BookOpen,
  Hand,
  Code2,
  Moon,
  Salad,
  Droplets,
  Target,
  PenLine,
  Smartphone,
  Pizza,
  Gamepad2,
  Coffee,
  AlertTriangle,
  Ban
} from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Badge } from '@astryxdesign/core/Badge';
import { Divider } from '@astryxdesign/core/Divider';
import { Banner } from '@astryxdesign/core/Banner';
import { TextInput } from '@astryxdesign/core/TextInput';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { TimeInput } from '@astryxdesign/core/TimeInput';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Tooltip } from '@astryxdesign/core/Tooltip';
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

const ICON_PRESETS = {
  good: [
    { emoji: '⭐', label: 'Focus', icon: Sparkles },
    { emoji: '🌅', label: 'Morning', icon: Sunrise },
    { emoji: '🏃', label: 'Exercise', icon: Dumbbell },
    { emoji: '📖', label: 'Reading', icon: BookOpen },
    { emoji: '🤲', label: 'Prayer', icon: Hand },
    { emoji: '💻', label: 'Coding', icon: Code2 },
    { emoji: '😴', label: 'Sleep', icon: Moon },
    { emoji: '🥗', label: 'Nutrition', icon: Salad },
    { emoji: '💧', label: 'Hydration', icon: Droplets },
    { emoji: '🎯', label: 'Goal', icon: Target },
    { emoji: '📝', label: 'Journal', icon: PenLine }
  ],
  bad: [
    { emoji: '⚠️', label: 'Warning', icon: AlertTriangle },
    { emoji: '📱', label: 'Screen time', icon: Smartphone },
    { emoji: '⏰', label: 'Delay', icon: Clock3 },
    { emoji: '🍔', label: 'Junk food', icon: Pizza },
    { emoji: '🌙', label: 'Late night', icon: Moon },
    { emoji: '🎮', label: 'Gaming', icon: Gamepad2 },
    { emoji: '☕', label: 'Caffeine', icon: Coffee },
    { emoji: '🚫', label: 'Avoid', icon: Ban }
  ]
};

const BUILTIN_ICONS = {
  morning: Sunrise,
  exercise: Dumbbell,
  reading: BookOpen,
  prayer: Hand,
  coding: Code2,
  sleep: Moon,
  diet: Salad,
  hydration: Droplets
};

function resolveCustomIcon(emoji, type) {
  const list = ICON_PRESETS[type] || ICON_PRESETS.good;
  const match = list.find((item) => item.emoji === emoji);
  return match ? match.icon : type === 'bad' ? AlertTriangle : Sparkles;
}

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
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const goodHabits = habits.filter((h) => h.type === 'good');
  const badHabits = habits.filter((h) => h.type === 'bad');
  const canAddMore = habits.length < 10;

  const handleTypeChange = (nextType) => {
    const defaultEmoji = nextType === 'bad' ? '⚠️' : '⭐';
    setForm((prev) => ({ ...prev, type: nextType, emoji: defaultEmoji }));
  };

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

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await removeHabit(deleteTarget._id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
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
          <p className="font-display text-xl font-semibold text-[var(--color-text)]">{goodHabits.length}</p>
        </Card>

        <Card padding={4}>
          <div className="mb-2 flex items-center gap-2 text-[var(--color-danger)]">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            <span className="text-xs font-medium">Bad</span>
          </div>
          <p className="font-display text-xl font-semibold text-[var(--color-text)]">{badHabits.length}</p>
        </Card>

        <Card padding={4}>
          <div className="mb-2 flex items-center gap-2 text-[var(--color-brand-400)]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span className="text-xs font-medium">Total</span>
          </div>
          <p className="font-display text-xl font-semibold text-[var(--color-text)]">{habits.length}/10</p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Add Habit */}
        <Card padding={5}>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
              <Plus className="h-4 w-4 text-[var(--color-brand-400)]" aria-hidden="true" />
              Add Custom Habit
            </h2>
            <Badge variant={canAddMore ? 'neutral' : 'error'} label={`${habits.length}/10`} />
          </div>

          <Divider className="mb-5" />

          {!canAddMore && (
            <div className="mb-4">
              <Banner
                status="error"
                collapsible={false}
                title="Maximum 10 custom habits reached."
              />
            </div>
          )}

          <form onSubmit={handleAdd} className="space-y-5">
            <div>
              <p className="mb-2 text-sm font-medium text-[var(--color-text-secondary)]">Type</p>

              <SegmentedControl
                value={form.type}
                onChange={handleTypeChange}
                label="Habit type"
                layout="fill"
                size="md"
              >
                <SegmentedControlItem
                  value="good"
                  label="Good Habit"
                  icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                />
                <SegmentedControlItem
                  value="bad"
                  label="Bad Habit"
                  icon={<AlertCircle className="h-4 w-4" aria-hidden="true" />}
                />
              </SegmentedControl>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-[var(--color-text-secondary)]">Icon</p>

              <Card variant="muted" padding={3}>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Choose habit icon">
                  {ICON_PRESETS[form.type].map((preset) => {
                    const Icon = preset.icon;
                    const active = form.emoji === preset.emoji;
                    return (
                      <Tooltip key={preset.label} content={preset.label}>
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, emoji: preset.emoji })}
                          aria-pressed={active}
                          aria-label={preset.label}
                          className={`flex h-9 w-9 items-center justify-center rounded-lg border transition ${
                            active
                              ? 'border-[var(--color-brand-500)] bg-[var(--color-brand-500)]/15 text-[var(--color-brand-400)]'
                              : 'border-transparent text-[var(--color-text-secondary)] hover:border-[var(--color-border)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text)]'
                          }`}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </Tooltip>
                    );
                  })}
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
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1">
                  <TextInput
                    id="habit-name"
                    htmlName="habitName"
                    type="text"
                    label="Habit Name"
                    isRequired
                    size="lg"
                    width="100%"
                    value={form.name}
                    onChange={(value) => setForm({ ...form, name: value.slice(0, 50) })}
                    placeholder={form.type === 'good' ? 'e.g. Journaling' : 'e.g. Skipping lunch'}
                  />
                </div>

                <Button
                  type="submit"
                  label={saving ? 'Adding…' : 'Add'}
                  variant="primary"
                  size="lg"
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
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-[var(--color-text)]">
              Your Custom Habits
            </h2>

            <Badge variant="neutral" label={`${habits.length} total`} />
          </div>
          <Divider className="mb-4" />

          {loading ? (
            <div className="space-y-3" role="status" aria-busy="true">
              <span className="sr-only">Loading custom habits…</span>
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} width="100%" height={56} radius={2} index={i} />
              ))}
            </div>
          ) : habits.length === 0 ? (
            <EmptyState
              isCompact
              icon={<Sparkles className="h-6 w-6" aria-hidden="true" />}
              title="No custom habits yet"
              description="Add one on the left to start tracking it daily."
            />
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
              ].map(({ title, items, color, icon: GroupIcon }) => (
                items.length > 0 && (
                  <div key={title}>
                    <div className="mb-2 flex items-center gap-2">
                      <GroupIcon className="h-4 w-4" style={{ color }} aria-hidden="true" />
                      <Badge
                        variant={title === 'Good Habits' ? 'success' : 'error'}
                        label={`${title} · ${items.length}`}
                      />
                    </div>

                    <div className="space-y-2">
                      {items.map((h) => {
                        const HabitIcon = resolveCustomIcon(h.emoji, h.type);
                        return (
                          <Card
                            key={h._id}
                            variant="muted"
                            padding={3}
                            className="flex items-center gap-3"
                          >
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-surface)] text-[var(--color-brand-400)]">
                              <HabitIcon className="h-4 w-4" aria-hidden="true" />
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
                              onClick={() => setDeleteTarget(h)}
                            />
                          </Card>
                        );
                      })}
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
          <div className="grid gap-2 lg:grid-cols-2" role="status" aria-busy="true">
            <span className="sr-only">Loading habit schedules…</span>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} width="100%" height={56} radius={2} index={i} />
            ))}
          </div>
        ) : (
          <div className="grid gap-2 lg:grid-cols-2">
            {GOOD_HABITS.map(({ key, label }) => {
              const CoreIcon = BUILTIN_ICONS[key] || Sparkles;
              return (
                <Card
                  key={key}
                  variant="muted"
                  padding={3}
                  className="flex items-start gap-3"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-surface)] text-[var(--color-brand-400)]">
                    <CoreIcon className="h-4 w-4" aria-hidden="true" />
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
              );
            })}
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
            <span className="text-sm">Reminder Time</span>
          </div>

          <TimeInput
            label="Reminder Time"
            isLabelHidden
            value={reminderTime || undefined}
            onChange={(val) => {
              if (val) updateReminderTime(val);
            }}
            size="md"
          />

          <span className="text-xs text-[var(--color-text-muted)]">
            Currently <strong className="text-[var(--color-text-secondary)]">{reminderTime}</strong>
          </span>
        </Card>
      </Card>

      <AlertDialog
        isOpen={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
        title="Delete custom habit?"
        description={
          deleteTarget
            ? `This will remove "${deleteTarget.name}" from your active habits. Past daily logs will remain intact.`
            : ''
        }
        cancelLabel="Cancel"
        actionLabel={deleting ? 'Deleting…' : 'Delete'}
        actionVariant="destructive"
        isActionLoading={deleting}
        onAction={handleConfirmDelete}
      />
    </div>
  );
}
