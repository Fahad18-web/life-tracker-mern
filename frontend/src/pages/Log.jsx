import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Sun,
  Dumbbell,
  BookOpen,
  Hand,
  Code2,
  Moon,
  Salad,
  Droplets,
  Smartphone,
  Clock3,
  Pizza,
  AlarmClock,
  Mosque,
  NotebookPen,
  Check
} from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Button } from '@astryxdesign/core/Button';
import { Divider } from '@astryxdesign/core/Divider';
import { fetchEntryDate, saveEntry } from '../api/entriesAPI';
import { fetchCustomHabits } from '../api/customHabitsAPI';
import { fetchHabitSchedules } from '../api/habitSchedulesAPI';
import { updatePrefs } from '../api/authAPI';
import { useNotification } from '../contexts/NotificationContext';
import { useAuth } from '../contexts/AuthContext';
import { getDateKey, normalizeTimeZone } from '../utils/dateKey';
import ReplacementCoach from '../components/log/ReplacementCoach';
import { getTodayStatus } from '../utils/habitSchedule';
import {
  PRAYERS,
  emptyPrayers,
  getHijriInfo,
  prayersFromEntry,
  shouldSuggestRamadan,
  togglePrayer
} from '../utils/prayers';

const INITIAL_GOOD = {
  morning: false,
  exercise: false,
  reading: false,
  prayer: false,
  coding: false,
  sleep: false,
  diet: false,
  hydration: false
};

const INITIAL_BAD = {
  social: false,
  procrastination: false,
  junk: false,
  late: false,
  fajr: false
};

const GOOD_META = {
  morning: { label: 'Morning routine', icon: Sun },
  exercise: { label: 'Exercise', icon: Dumbbell },
  reading: { label: 'Quran & reading', icon: BookOpen },
  prayer: { label: 'Daily prayer', icon: Hand },
  coding: { label: 'Coding', icon: Code2 },
  sleep: { label: 'Quality sleep', icon: Moon },
  diet: { label: 'Healthy diet', icon: Salad },
  hydration: { label: 'Hydration', icon: Droplets }
};

const BAD_META = {
  social: { label: 'Social media', icon: Smartphone },
  procrastination: { label: 'Procrastination', icon: Clock3 },
  junk: { label: 'Junk food', icon: Pizza },
  late: { label: 'Sleeping late', icon: AlarmClock },
  fajr: { label: 'Missing Fajr', icon: Mosque }
};

function calcScore(good, bad, customHabits, customStates) {
  const goodKeys = Object.keys(good);
  const badKeys = Object.keys(bad);

  const goodDone = goodKeys.filter((k) => good[k]).length;
  const badDone = badKeys.filter((k) => bad[k]).length;

  const customGoodTotal = customHabits.filter((h) => h.type === 'good').length;
  const customBadTotal = customHabits.filter((h) => h.type === 'bad').length;

  const customGoodDone = customHabits.filter(
    (h) => h.type === 'good' && customStates[h._id]
  ).length;

  const customBadDone = customHabits.filter(
    (h) => h.type === 'bad' && customStates[h._id]
  ).length;

  const totalGood = goodKeys.length + customGoodTotal;
  const totalBad = badKeys.length + customBadTotal;

  const gs = totalGood > 0
    ? ((goodDone + customGoodDone) / totalGood) * 100
    : 0;

  const bs = totalBad > 0
    ? ((badDone + customBadDone) / totalBad) * 100
    : 0;

  return Math.round(gs - bs * 0.5);
}

function scoreColor(score) {
  if (score >= 85) return 'text-[var(--color-success)]';
  if (score >= 70) return 'text-lime-400';
  if (score >= 55) return 'text-[var(--color-warning)]';
  if (score >= 40) return 'text-orange-400';
  return 'text-[var(--color-danger)]';
}

function HabitChip({ active, bad = false, hint = '', onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex min-w-0 items-center justify-between gap-2.5 rounded-[var(--radius-control)] border px-3.5 py-3 text-left text-sm transition ${
        active
          ? bad
            ? 'border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 text-[var(--color-danger)]'
            : 'border-[var(--color-success)]/40 bg-[var(--color-success)]/10 text-[var(--color-success)]'
          : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-hover)] hover:text-[var(--color-text)]'
      }`}
    >
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-2.5">
          {children}
        </span>

        {hint && (
          <span className="pl-[1.65rem] text-[11px] font-normal opacity-70">
            {hint}
          </span>
        )}
      </span>

      {active && (
        <Check
          size={16}
          className="shrink-0"
          aria-hidden="true"
        />
      )}
    </button>
  );
}

export default function Log() {
  const { markLogged } = useNotification();
  const { user } = useAuth();
  const { updateUser } = useAuth();
  const navigate = useNavigate();

  const [good, setGood] = useState({ ...INITIAL_GOOD });
  const [bad, setBad] = useState({ ...INITIAL_BAD });
  const [mood, setMood] = useState(3);
  const [notes, setNotes] = useState('');
  const [customHabits, setCustomHabits] = useState([]);
  const [customStates, setCustomStates] = useState({});
  // Schedules of the built-in good habits. Empty when unavailable, which means
  // every habit is treated as daily and no hint is shown.
  const [builtInSchedules, setBuiltInSchedules] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [existingId, setExistingId] = useState(null);
  // Prayers and the fast are optional. They are sent only when the user has
  // ticked something (or the day already had them), so an untouched section is
  // never saved as "missed".
  const [prayers, setPrayers] = useState(emptyPrayers());
  const [prayersTracked, setPrayersTracked] = useState(false);
  const [fasted, setFasted] = useState(false);
  const [fastTracked, setFastTracked] = useState(false);
  const [ramadanSaving, setRamadanSaving] = useState(false);
  const ramadanMode = user?.preferences?.ramadanMode === true;

  // Resolve today's date using the authenticated user's timezone.
  const currentDate = new Date();
  const timeZone = normalizeTimeZone(user?.timezone);
  const today = getDateKey(currentDate, timeZone);

  const formattedDate = currentDate.toLocaleDateString('en-PK', {
    timeZone,
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      const [habitsRes, entryRes, schedulesRes] = await Promise.allSettled([
        fetchCustomHabits(),
        fetchEntryDate(today),
        fetchHabitSchedules()
      ]);

      setBuiltInSchedules(
        schedulesRes.status === 'fulfilled'
          ? schedulesRes.value.data.schedules || {}
          : {}
      );

      const habits =
        habitsRes.status === 'fulfilled'
          ? habitsRes.value.data.habits
          : [];

      setCustomHabits(habits);

      if (entryRes.status === 'fulfilled' && entryRes.value.data.entry) {
        const e = entryRes.value.data.entry;

        setGood({ ...INITIAL_GOOD, ...e.good });
        setBad({ ...INITIAL_BAD, ...e.bad });
        setMood(e.mood);
        setNotes(e.notes || '');
        setExistingId(e._id);

        const savedPrayers = prayersFromEntry(e);
        setPrayers(savedPrayers.prayers);
        setPrayersTracked(savedPrayers.tracked);
        setFasted(e.ramadan?.fasted === true);
        setFastTracked(typeof e.ramadan?.fasted === 'boolean');

        const savedMap = Object.fromEntries(
          (e.customHabits || []).map((h) => [
            h.habitId?.toString(),
            h.completed
          ])
        );

        setCustomStates(
          Object.fromEntries(
            habits.map((h) => [h._id, savedMap[h._id] ?? false])
          )
        );
      } else {
        setCustomStates(
          Object.fromEntries(habits.map((h) => [h._id, false]))
        );
      }
    } catch {
      // Preserve the existing behavior for load failures.
    } finally {
      setLoading(false);
    }
  }, [today]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleGood = (key) => setGood((p) => ({ ...p, [key]: !p[key] }));
  const toggleBad = (key) => setBad((p) => ({ ...p, [key]: !p[key] }));

  const togglePrayerKey = (key) => {
    const next = togglePrayer(prayers, good, key);
    setPrayers(next.prayers);
    setGood(next.good);
    setPrayersTracked(true);
  };

  const toggleFast = () => {
    setFasted((v) => !v);
    setFastTracked(true);
  };

  const hijri = getHijriInfo(currentDate, timeZone);

  const changeRamadanMode = async (next) => {
    setRamadanSaving(true);
    try {
      await updatePrefs({ ramadanMode: next });
      if (user) updateUser({ ...user, preferences: { ...user.preferences, ramadanMode: next } });
    } catch {
      toast.error('Could not change Ramadan mode.');
    } finally {
      setRamadanSaving(false);
    }
  };

  const toggleCustom = (id) =>
    setCustomStates((p) => ({ ...p, [id]: !p[id] }));

  const score = calcScore(good, bad, customHabits, customStates);

  const handleSave = async () => {
    setSaving(true);

    try {
      const customHabitsPayload = customHabits.map((h) => ({
        habitId: h._id,
        name: h.name,
        emoji: h.emoji,
        type: h.type,
        completed: customStates[h._id] ?? false
      }));

      await saveEntry({
        date: today,
        good,
        bad,
        mood,
        notes,
        customHabits: customHabitsPayload,
        ...(prayersTracked && { prayers }),
        ...(ramadanMode && fastTracked && { ramadan: { fasted } })
      });

      toast.success(existingId ? 'Entry updated' : 'Entry saved');
      markLogged();
      navigate('/dashboard');
    } catch {
      toast.error('Could not save entry. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="page-loader">Loading today&apos;s log…</div>;
  }

  const customGood = customHabits.filter((h) => h.type === 'good');
  const customBad = customHabits.filter((h) => h.type === 'bad');

  return (
    <div className="min-w-0 space-y-[var(--space-section)] pb-8">

      {/* Header + Live Score */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-1 inline-flex items-center gap-2 text-[var(--color-brand-400)]">
            <NotebookPen className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              Daily log
            </span>
          </div>

          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--color-text)] sm:text-3xl">
            Today&apos;s log
          </h1>

          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            {formattedDate}
          </p>

          <p className="mt-1 max-w-md text-sm text-[var(--color-text-muted)]">
            Check what you did. Be honest — the score is a mirror, not a prize.
          </p>
        </div>

        <Card padding={4} className="flex shrink-0 items-center justify-between gap-4 sm:min-w-[170px] sm:flex-col sm:items-end">
          <div>
            <p className="text-[11px] font-medium text-[var(--color-text-muted)]">
              Live score
            </p>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Updates as you check
            </p>
          </div>

          <p className={`font-display text-3xl font-semibold ${scoreColor(score)}`}>
            {score}
          </p>
        </Card>
      </div>

      <ReplacementCoach
        good={good}
        bad={bad}
        customStates={customStates}
      />

      {/* Five prayers (optional) */}
      <Card padding={5} aria-labelledby="prayers-title">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 id="prayers-title" className="text-base font-semibold text-[var(--color-text)]">
              Five prayers{' '}
              <span className="font-normal text-[var(--color-text-muted)]">(optional)</span>
            </h2>
            <p className="text-sm text-[var(--color-text-muted)]">
              Tick what you prayed. Daily prayer follows these once you tick one.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={ramadanMode}
            disabled={ramadanSaving}
            onClick={() => changeRamadanMode(!ramadanMode)}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition disabled:opacity-60 ${
              ramadanMode
                ? 'border-[var(--color-brand-500)] bg-[var(--color-brand-600)]/15 text-[var(--color-text)]'
                : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text)]'
            }`}
          >
            Ramadan mode: {ramadanMode ? 'On' : 'Off'}
          </button>
        </div>

        <Divider className="mb-4" />

        {shouldSuggestRamadan(hijri, ramadanMode) && (
          <Card
            variant="muted"
            padding={3}
            className="mb-3 text-xs text-[var(--color-text-secondary)]"
          >
            It looks like Ramadan (day {hijri.day}, approximate). Turn on Ramadan mode to log your fast.
          </Card>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {PRAYERS.map(({ key, label }) => (
            <HabitChip key={key} active={prayers[key]} onClick={() => togglePrayerKey(key)}>
              <span className="font-medium">{label}</span>
            </HabitChip>
          ))}
        </div>

        {ramadanMode && (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <HabitChip
              active={fasted}
              hint={hijri?.isRamadan ? `Ramadan day ${hijri.day} (approximate)` : ''}
              onClick={toggleFast}
            >
              <Moon className="h-4 w-4 shrink-0 opacity-80" />
              <span className="font-medium">Fasted today</span>
            </HabitChip>
          </div>
        )}
      </Card>

      {/* Good Habits */}
      <Card padding={5}>
        <div className="mb-4 space-y-1">
          <h2 className="text-base font-semibold text-[var(--color-text)]">Good habits</h2>
          <p className="text-sm text-[var(--color-text-muted)]">What you did today</p>
        </div>
        <Divider className="mb-4" />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Object.keys(INITIAL_GOOD).map((key) => {
            const Icon = GOOD_META[key].icon;

            return (
              <HabitChip
                key={key}
                active={good[key]}
                hint={getTodayStatus(builtInSchedules[key]?.schedule, today).text}
                onClick={() => toggleGood(key)}
              >
                <Icon className="h-4 w-4 shrink-0 opacity-80" />
                <span className="font-medium">
                  {GOOD_META[key].label}
                </span>
              </HabitChip>
            );
          })}
        </div>

        {customGood.length > 0 && (
          <>
            <p className="mb-3 mt-5 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              Your good habits
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {customGood.map((h) => (
                <HabitChip
                  key={h._id}
                  active={!!customStates[h._id]}
                  hint={getTodayStatus(h.schedule, today).text}
                  onClick={() => toggleCustom(h._id)}
                >
                  <span className="text-base leading-none">{h.emoji}</span>
                  <span className="font-medium">{h.name}</span>
                </HabitChip>
              ))}
            </div>
          </>
        )}
      </Card>

      {/* Hard Moments */}
      <Card padding={5}>
        <div className="mb-4 space-y-1">
          <h2 className="text-base font-semibold text-[var(--color-text)]">Hard moments</h2>
          <p className="text-sm text-[var(--color-text-muted)]">
            What you slipped on — no shame, just data
          </p>
        </div>
        <Divider className="mb-4" />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Object.keys(INITIAL_BAD).map((key) => {
            const Icon = BAD_META[key].icon;

            return (
              <HabitChip
                key={key}
                bad
                active={bad[key]}
                onClick={() => toggleBad(key)}
              >
                <Icon className="h-4 w-4 shrink-0 opacity-80" />
                <span className="font-medium">
                  {BAD_META[key].label}
                </span>
              </HabitChip>
            );
          })}
        </div>

        {customBad.length > 0 && (
          <>
            <p className="mb-3 mt-5 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              Your hard habits
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {customBad.map((h) => (
                <HabitChip
                  key={h._id}
                  bad
                  active={!!customStates[h._id]}
                  onClick={() => toggleCustom(h._id)}
                >
                  <span className="text-base leading-none">{h.emoji}</span>
                  <span className="font-medium">{h.name}</span>
                </HabitChip>
              ))}
            </div>
          </>
        )}
      </Card>

      {/* Mood */}
      <Card padding={5}>
        <div className="mb-4 space-y-1">
          <h2 className="text-base font-semibold text-[var(--color-text)]">Mood</h2>
          <p className="text-sm text-[var(--color-text-muted)]">How the day felt overall</p>
        </div>
        <Divider className="mb-4" />

        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setMood(n)}
              aria-label={`Mood ${n} of 5`}
              aria-pressed={mood === n}
              className={`flex h-12 w-12 items-center justify-center rounded-[var(--radius-control)] border text-xl transition ${
                mood === n
                  ? 'scale-105 border-[var(--color-brand-500)] bg-[var(--color-brand-600)]/15 shadow-sm'
                  : 'border-[var(--color-border)] bg-[var(--color-bg)] hover:border-[var(--color-brand-500)]/50 hover:bg-[var(--color-surface)]'
              }`}
            >
              {['😞', '😕', '😐', '🙂', '😄'][n - 1]}
            </button>
          ))}
        </div>
      </Card>

      {/* Notes */}
      <Card padding={5}>
        <div className="mb-4 space-y-1">
          <h2 className="text-base font-semibold text-[var(--color-text)]">
            Notes{' '}
            <span className="font-normal text-[var(--color-text-muted)]">
              (optional)
            </span>
          </h2>

          <p className="text-sm text-[var(--color-text-muted)]">One line is enough</p>
        </div>
        <Divider className="mb-4" />

        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={1000}
          rows={4}
          placeholder="What mattered today?"
          className="w-full min-w-0 resize-y rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-3 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] outline-none transition focus:border-[var(--color-brand-500)] focus:ring-2 focus:ring-[var(--color-brand-500)]/20"
        />

        <p className="mt-2 text-right text-xs text-[var(--color-text-muted)]">
          {notes.length}/1000
        </p>
      </Card>

      {/* Save */}
      <Button
        label={saving ? 'Saving…' : existingId ? 'Update entry' : 'Save entry'}
        variant="primary"
        size="lg"
        width="100%"
        isLoading={saving}
        isDisabled={saving}
        onClick={handleSave}
      />
    </div>
  );
}