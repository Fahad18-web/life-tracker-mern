'use strict';

/**
 * Per-habit summary for the user's own custom habits.
 *
 * For each custom habit that appears in the logged entries:
 *   - how often it was done over the last 30 days,
 *   - how that compares with the 30 days before,
 *   - and, with enough history, which weekday goes best and which is hardest.
 *
 * Rules:
 *  - Only logged days count; a day with no entry says nothing.
 *  - A day whose entry does not mention the habit is skipped (the habit may not
 *    have existed yet, or was not part of that entry).
 *  - A good habit with a weekday schedule is counted only on its expected days,
 *    so a rest day is never a miss.
 *  - A weekly-target habit has no daily rate (it is judged per week, which the
 *    streak card already shows), so it gets counts only.
 *  - For a bad habit a lower rate is better; "direction" says better or worse.
 */

const { addDaysToDateString, isValidDateString } = require('./dateUtils');
const {
  SCHEDULE_TYPES,
  getIsoWeekday,
  getScheduleForDate,
  isExpectedOnDate
} = require('./habitSchedule');

const WINDOW_DAYS = 30;
const WEEKDAY_WINDOW_DAYS = 90;
const MIN_LOGGED = 7;
const MIN_LOGGED_FOR_WEEKDAY = 14;
const MIN_PER_WEEKDAY = 3;
const MIN_WEEKDAY_SPREAD = 25;
const MIN_TREND_CHANGE = 10;
const MAX_HABITS = 10;

const percent = (done, logged) => Math.round((done / logged) * 100);

function habitKey(item) {
  const id = item?.habitId ? String(item.habitId) : '';
  return id || (typeof item?.name === 'string' ? item.name : '');
}

function newStat(key, item) {
  return {
    key,
    name: item.name,
    emoji: item.emoji || '⭐',
    type: item.type,
    metaDate: '',
    current: { logged: 0, done: 0 },
    previous: { logged: 0, done: 0 },
    weekdays: Array.from({ length: 7 }, () => ({ logged: 0, done: 0 })),
    weekdayLogged: 0,
    schedule: SCHEDULE_TYPES.DAILY
  };
}

/**
 * @param {Array<{date: string, customHabits?: Array}>} entries
 * @param {string} today YYYY-MM-DD in the user's timezone
 * @param {{schedules?: Object<string, Array>}} [options]
 *   schedules: schedule history per custom habit id (optional)
 */
function buildCustomHabitInsights(entries, today, { schedules = {} } = {}) {
  const currentFrom = addDaysToDateString(today, -(WINDOW_DAYS - 1));
  const previousFrom = addDaysToDateString(today, -(WINDOW_DAYS * 2 - 1));
  const weekdayFrom = addDaysToDateString(today, -(WEEKDAY_WINDOW_DAYS - 1));
  const earliest = previousFrom < weekdayFrom ? previousFrom : weekdayFrom;

  const stats = new Map();

  for (const entry of Array.isArray(entries) ? entries : []) {
    if (!entry || !isValidDateString(entry.date)) continue;
    if (entry.date < earliest || entry.date > today) continue;
    if (!Array.isArray(entry.customHabits)) continue;

    const seenToday = new Set();

    for (const item of entry.customHabits) {
      if (!item || typeof item.completed !== 'boolean') continue;
      if (item.type !== 'good' && item.type !== 'bad') continue;
      if (typeof item.name !== 'string' || item.name === '') continue;

      const key = habitKey(item);
      // The same habit twice in one entry would count the day twice.
      if (!key || seenToday.has(key)) continue;
      seenToday.add(key);

      let stat = stats.get(key);
      if (!stat) {
        stat = newStat(key, item);
        stats.set(key, stat);
      }
      const versions = item.type === 'good' ? schedules[key] : undefined;
      const schedule = Array.isArray(versions)
        ? getScheduleForDate(versions, entry.date)
        : { type: SCHEDULE_TYPES.DAILY };

      // The newest entry decides the name, emoji, type and schedule shown.
      if (entry.date >= stat.metaDate) {
        stat.metaDate = entry.date;
        stat.name = item.name;
        stat.emoji = item.emoji || '⭐';
        stat.type = item.type;
        stat.schedule = schedule.type;
      }

      // A rest day on a weekday schedule is not a miss.
      if (
        schedule.type === SCHEDULE_TYPES.WEEKDAYS &&
        !isExpectedOnDate(schedule, entry.date)
      ) {
        continue;
      }

      const bucket =
        entry.date >= currentFrom
          ? stat.current
          : entry.date >= previousFrom
            ? stat.previous
            : null;
      if (bucket) {
        bucket.logged += 1;
        if (item.completed) bucket.done += 1;
      }

      if (entry.date >= weekdayFrom) {
        const slot = stat.weekdays[getIsoWeekday(entry.date) - 1];
        slot.logged += 1;
        if (item.completed) slot.done += 1;
        stat.weekdayLogged += 1;
      }
    }
  }

  const habits = [];

  for (const stat of stats.values()) {
    const weekly = stat.schedule === SCHEDULE_TYPES.WEEKLY_TARGET && stat.type === 'good';
    const { logged, done } = stat.current;
    if (logged === 0 && stat.previous.logged === 0 && stat.weekdayLogged === 0) continue;

    const ready = !weekly && logged >= MIN_LOGGED;
    const rate = ready ? percent(done, logged) : null;

    // Trend: this window against the one before, only when both are solid.
    let change = null;
    let direction = null;
    if (ready && stat.previous.logged >= MIN_LOGGED) {
      change = rate - percent(stat.previous.done, stat.previous.logged);
      if (Math.abs(change) < MIN_TREND_CHANGE) {
        direction = 'steady';
      } else {
        const moreIsBetter = stat.type === 'good';
        direction = change > 0 === moreIsBetter ? 'better' : 'worse';
      }
    }

    // Weekday: which day goes best / is hardest, when there is enough history.
    let bestWeekday = null;
    let hardestWeekday = null;
    if (!weekly && stat.weekdayLogged >= MIN_LOGGED_FOR_WEEKDAY) {
      const rows = stat.weekdays
        .map((slot, index) => ({
          isoWeekday: index + 1,
          logged: slot.logged,
          rate: slot.logged >= MIN_PER_WEEKDAY ? percent(slot.done, slot.logged) : null
        }))
        .filter((row) => row.rate !== null);

      if (rows.length >= 2) {
        const moreIsBetter = stat.type === 'good';
        // Ties go to the earlier weekday so the answer never depends on order.
        const favourable = [...rows].sort(
          (a, b) =>
            (moreIsBetter ? b.rate - a.rate : a.rate - b.rate) ||
            a.isoWeekday - b.isoWeekday
        );
        const best = favourable[0];
        const hardest = [...rows].sort(
          (a, b) =>
            (moreIsBetter ? a.rate - b.rate : b.rate - a.rate) ||
            a.isoWeekday - b.isoWeekday
        )[0];
        if (Math.abs(best.rate - hardest.rate) >= MIN_WEEKDAY_SPREAD) {
          bestWeekday = best;
          hardestWeekday = hardest;
        }
      }
    }

    habits.push({
      key: stat.key,
      name: stat.name,
      emoji: stat.emoji,
      type: stat.type,
      scheduleType: stat.schedule,
      logged,
      done,
      ready,
      rate,
      change,
      direction,
      bestWeekday,
      hardestWeekday
    });
  }

  habits.sort(
    (a, b) =>
      (a.type === b.type ? 0 : a.type === 'good' ? -1 : 1) ||
      b.logged - a.logged ||
      a.name.localeCompare(b.name) ||
      a.key.localeCompare(b.key)
  );

  return {
    windowDays: WINDOW_DAYS,
    minLogged: MIN_LOGGED,
    habits: habits.slice(0, MAX_HABITS)
  };
}

module.exports = {
  buildCustomHabitInsights,
  WINDOW_DAYS,
  WEEKDAY_WINDOW_DAYS,
  MIN_LOGGED,
  MIN_LOGGED_FOR_WEEKDAY,
  MIN_PER_WEEKDAY,
  MIN_WEEKDAY_SPREAD,
  MIN_TREND_CHANGE,
  MAX_HABITS
};