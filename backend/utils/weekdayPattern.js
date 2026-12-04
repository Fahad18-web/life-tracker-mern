'use strict';

/**
 * Weekday pattern: how the logged days of each weekday have gone.
 *
 * Only days the user actually logged are counted. A day with no entry is
 * "unlogged", not a bad day, so it never lowers an average.
 *
 * Weekdays are ISO numbers: Monday = 1 ... Sunday = 7.
 */

const { addDaysToDateString, isValidDateString } = require('./dateUtils');
const { getIsoWeekday } = require('./habitSchedule');

const WINDOW_DAYS = 90;
const MIN_TOTAL_ENTRIES = 14;
const MIN_ENTRIES_PER_DAY = 3;
const MIN_SPREAD = 5;

const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);

/**
 * @param {Array<{date: string, netScore: number, mood?: number}>} entries
 * @param {string} today YYYY-MM-DD in the user's timezone
 * @returns {{
 *   windowDays: number,
 *   minEntries: number,
 *   totalEntries: number,
 *   ready: boolean,
 *   days: Array<{weekday: number, entries: number, avgScore: number|null, avgMood: number|null}>,
 *   best: number|null,
 *   worst: number|null
 * }}
 */
function buildWeekdayPattern(entries, today) {
  const from = addDaysToDateString(today, -(WINDOW_DAYS - 1));

  const buckets = Array.from({ length: 7 }, () => ({
    entries: 0,
    scoreSum: 0,
    moodCount: 0,
    moodSum: 0
  }));

  let totalEntries = 0;

  for (const entry of Array.isArray(entries) ? entries : []) {
    if (!entry || !isValidDateString(entry.date)) continue;
    if (entry.date < from || entry.date > today) continue;
    if (!isNumber(entry.netScore)) continue;

    const bucket = buckets[getIsoWeekday(entry.date) - 1];

    bucket.entries += 1;
    bucket.scoreSum += entry.netScore;
    totalEntries += 1;

    if (isNumber(entry.mood)) {
      bucket.moodCount += 1;
      bucket.moodSum += entry.mood;
    }
  }

  const days = buckets.map((bucket, index) => ({
    weekday: index + 1,
    entries: bucket.entries,
    avgScore: bucket.entries ? Math.round(bucket.scoreSum / bucket.entries) : null,
    avgMood: bucket.moodCount
      ? Math.round((bucket.moodSum / bucket.moodCount) * 10) / 10
      : null
  }));

  const ready = totalEntries >= MIN_TOTAL_ENTRIES;

  let best = null;
  let worst = null;

  if (ready) {
    const qualified = days.filter((day) => day.entries >= MIN_ENTRIES_PER_DAY);

    if (qualified.length >= 2) {
      // Ties go to the earlier weekday so the result never depends on order.
      const high = qualified.reduce((a, b) => (b.avgScore > a.avgScore ? b : a));
      const low = qualified.reduce((a, b) => (b.avgScore < a.avgScore ? b : a));

      if (high.avgScore - low.avgScore >= MIN_SPREAD) {
        best = high.weekday;
        worst = low.weekday;
      }
    }
  }

  return {
    windowDays: WINDOW_DAYS,
    minEntries: MIN_TOTAL_ENTRIES,
    totalEntries,
    ready,
    days,
    best,
    worst
  };
}

module.exports = {
  buildWeekdayPattern,
  WINDOW_DAYS,
  MIN_TOTAL_ENTRIES,
  MIN_ENTRIES_PER_DAY,
  MIN_SPREAD
};