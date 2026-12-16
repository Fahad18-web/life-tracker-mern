'use strict';

const { GOOD_HABITS } = require('./habitCatalog');
const { resolveTrackedHabits } = require('./trackedHabits');
const { getScheduleForDate, isExpectedOnDate } = require('./habitSchedule');

const MAX_QUICK_HABITS = 2;

// Prayer has its own five-prayer log, and ticking it here would skip that.
const EXCLUDED = new Set(['prayer']);

/**
 * Which built-in good habits get a quick-log button today: tracked, expected
 * today by their schedule, and not already done. Catalog order, at most two.
 *
 * @param {{preferences?: Object}} user
 * @param {{good?: Object}|null} entry today's entry, if any
 * @param {string} date the user's local date (YYYY-MM-DD)
 */
function pickQuickHabits({ user, entry = null, date, limit = MAX_QUICK_HABITS }) {
  const tracked = resolveTrackedHabits(user?.preferences?.trackedHabits).good;
  const schedules = user?.preferences?.habitSchedules || {};

  return GOOD_HABITS
    .filter(({ key }) => !EXCLUDED.has(key))
    .filter(({ key }) => tracked.includes(key))
    .filter(({ key }) => isExpectedOnDate(getScheduleForDate(schedules[key], date), date))
    .filter(({ key }) => !entry?.good?.[key])
    .slice(0, limit);
}

module.exports = { pickQuickHabits, MAX_QUICK_HABITS, EXCLUDED };