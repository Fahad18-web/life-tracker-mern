// Words for the custom-habit insights returned by the insights API.
// The server works out the numbers; this only turns them into sentences.

const FALLBACK_MIN_LOGGED = 7;
const FALLBACK_WINDOW_DAYS = 30;

const WEEKDAY_PLURALS = [
  'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'
];

const isCount = (value) => Number.isInteger(value) && value >= 0;
const isPercent = (value) => Number.isInteger(value) && value >= 0 && value <= 100;
const isWeekday = (value) => Number.isInteger(value) && value >= 1 && value <= 7;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function describeTrend(habit) {
  if (!['better', 'worse', 'steady'].includes(habit.direction) || !Number.isInteger(habit.change)) {
    return null;
  }
  if (habit.direction === 'steady') {
    return { tone: 'steady', text: 'About the same as the 30 days before.' };
  }
  const points = Math.abs(habit.change);
  const word = habit.change > 0 ? 'Up' : 'Down';
  return {
    tone: habit.direction,
    text: `${word} ${plural(points, 'point')} on the 30 days before.`
  };
}

function describeWeekday(habit) {
  const best = habit.bestWeekday;
  const hardest = habit.hardestWeekday;
  if (!best || !hardest) return null;
  if (!isWeekday(best.isoWeekday) || !isWeekday(hardest.isoWeekday)) return null;
  if (!isPercent(best.rate) || !isPercent(hardest.rate)) return null;

  const bestName = WEEKDAY_PLURALS[best.isoWeekday - 1];
  const hardestName = WEEKDAY_PLURALS[hardest.isoWeekday - 1];

  return habit.type === 'good'
    ? `Best on ${bestName} (${best.rate}%), hardest on ${hardestName} (${hardest.rate}%).`
    : `Least often on ${bestName} (${best.rate}%), most often on ${hardestName} (${hardest.rate}%).`;
}

function describeHabit(habit, minLogged, windowDays) {
  if (!habit || (habit.type !== 'good' && habit.type !== 'bad')) return null;
  if (typeof habit.name !== 'string' || habit.name === '') return null;
  if (!isCount(habit.logged) || !isCount(habit.done) || habit.done > habit.logged) return null;

  const weekly = habit.scheduleType === 'weekly_target' && habit.type === 'good';
  const hasRate = habit.ready === true && isPercent(habit.rate);
  const good = habit.type === 'good';

  let rateText = null;
  let detail;

  if (weekly) {
    detail = habit.logged === 0
      ? `Not logged in the last ${windowDays} days.`
      : `Done on ${habit.done} of ${plural(habit.logged, 'logged day')}. A weekly target is judged per week, see your streak.`;
  } else if (hasRate) {
    rateText = `${habit.rate}%`;
    detail = good
      ? `Done on ${habit.done} of ${plural(habit.logged, 'logged day')}.`
      : `Happened on ${habit.done} of ${plural(habit.logged, 'logged day')}.`;
  } else if (habit.logged === 0) {
    detail = `Not logged in the last ${windowDays} days.`;
  } else {
    detail = `${habit.logged} of ${minLogged} days logged. The rate appears after ${minLogged}.`;
  }

  return {
    key: String(habit.key),
    kind: habit.type,
    emoji: typeof habit.emoji === 'string' && habit.emoji ? habit.emoji : '⭐',
    name: habit.name,
    rateText,
    // The bar is drawn only when there is a rate.
    meter: hasRate ? habit.rate : null,
    detail,
    trend: hasRate ? describeTrend(habit) : null,
    weekdayText: hasRate ? describeWeekday(habit) : null
  };
}

/**
 * What to show.
 *   empty      - no custom habit has been logged lately
 *   collecting - habits exist but none has enough days for a rate yet
 *   ready      - at least one habit has a rate
 */
export function describeCustomHabitInsights(data) {
  const minLogged = Number.isInteger(data?.minLogged) && data.minLogged > 0
    ? data.minLogged
    : FALLBACK_MIN_LOGGED;
  const windowDays = Number.isInteger(data?.windowDays) && data.windowDays > 0
    ? data.windowDays
    : FALLBACK_WINDOW_DAYS;

  const items = (Array.isArray(data?.habits) ? data.habits : [])
    .map((habit) => describeHabit(habit, minLogged, windowDays))
    .filter(Boolean);

  if (items.length === 0) {
    return {
      status: 'empty',
      headline: 'Habits you add will show up here.',
      detail: `Add a custom habit and log it for ${minLogged} days to see how it is going.`,
      items: []
    };
  }

  if (!items.some((item) => item.rateText !== null)) {
    return {
      status: 'collecting',
      headline: 'Still getting to know your habits.',
      detail: `A rate appears once a habit has ${minLogged} logged days.`,
      items
    };
  }

  return {
    status: 'ready',
    headline: 'How your own habits are going',
    detail: `Last ${windowDays} days. Days you did not log are not counted.`,
    items
  };
}