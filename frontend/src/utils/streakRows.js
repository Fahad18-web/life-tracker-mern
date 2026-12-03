import { describeScheduleText, SCHEDULE_TYPES, normalizeForCompare } from './habitSchedule.js';

const HABIT_LABELS = {
  morning: 'Morning',
  exercise: 'Exercise',
  reading: 'Reading',
  prayer: 'Prayer',
  coding: 'Coding',
  sleep: 'Sleep',
  diet: 'Diet',
  hydration: 'Hydration'
};

const unitOf = (info) => (info?.unit === 'week' ? 'week' : 'day');

/** Short suffix shown after a streak number: "d" for days, "w" for weeks. */
export const unitSuffix = (unit) => (unit === 'week' ? 'w' : 'd');

/**
 * Rows for the habit-streak bars.
 *
 * `scheduled` (from the streaks API) says which habits use a schedule and what
 * their streak counts. A habit that is not listed there is a plain daily habit
 * and is shown exactly as before.
 *
 * Bars are scaled within their own unit: a 3-week streak is never drawn against
 * a 40-day one. Sorting compares them in days (a week counts as 7).
 */
export function buildStreakRows({
  streaks = {},
  customStreaks = {},
  scheduled = {},
  overallStreak = 0
} = {}) {
  const info = scheduled && typeof scheduled === 'object' ? scheduled : {};

  const rowFor = ({ id, key, label, count, kind, emoji }) => {
    const entry = Object.prototype.hasOwnProperty.call(info, key) ? info[key] : null;
    const unit = unitOf(entry);
    const schedule = entry ? normalizeForCompare(entry.schedule) : null;

    return {
      id,
      label,
      count,
      kind,
      emoji,
      unit,
      suffix: unitSuffix(unit),
      scheduleText:
        schedule && schedule.type !== SCHEDULE_TYPES.DAILY
          ? describeScheduleText(entry.schedule)
          : ''
    };
  };

  const rows = [
    ...Object.entries(streaks || {}).map(([key, count]) =>
      rowFor({
        id: key,
        key,
        label: HABIT_LABELS[key] || key,
        count: Number(count) || 0,
        kind: 'good'
      })
    ),
    ...Object.entries(customStreaks || {}).map(([key, data]) =>
      rowFor({
        id: `c-${key}`,
        key,
        label: data?.name || key,
        count: Number(data?.streak) || 0,
        kind: data?.type === 'bad' ? 'bad' : 'good',
        emoji: data?.emoji
      })
    )
  ];

  const rank = (row) => (row.unit === 'week' ? row.count * 7 : row.count);
  rows.sort((a, b) => rank(b) - rank(a));

  const maxDay = Math.max(Number(overallStreak) || 0, ...rows.filter((r) => r.unit === 'day').map((r) => r.count), 1);
  const maxWeek = Math.max(...rows.filter((r) => r.unit === 'week').map((r) => r.count), 1);

  return rows.map((row) => {
    const max = row.unit === 'week' ? maxWeek : maxDay;
    return { ...row, pct: Math.min(100, Math.round((row.count / max) * 100)) };
  });
}