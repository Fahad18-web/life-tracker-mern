'use strict';

/**
 * Mood next to habits: for each built-in habit, how mood compares on the days
 * the habit was done and the days it was not.
 *
 * This shows two things that happen together. It does not show that one causes
 * the other, and the wording that uses it must say so.
 *
 * Rules:
 *  - Only days that were logged are used; an unlogged day says nothing.
 *  - A habit missing from an entry (or not a true/false value) is skipped.
 *  - A habit with a weekday schedule is compared only on the days it was
 *    expected, so a rest day is never counted as "not done".
 *  - A habit needs enough days on each side and a clear difference to appear.
 */

const { addDaysToDateString, isValidDateString } = require('./dateUtils');
const { getScheduleForDate, isExpectedOnDate, SCHEDULE_TYPES } = require('./habitSchedule');
const { GOOD_HABITS, BAD_HABITS } = require('./habitCatalog');
const { resolveTrackedHabits, isTrackedOnEntry } = require('./trackedHabits');

const WINDOW_DAYS = 90;
const MIN_TOTAL_ENTRIES = 14;
const MIN_DAYS_PER_SIDE = 5;
const MIN_DIFFERENCE = 0.5;
const MAX_FINDINGS = 3;

const round1 = (value) => Math.round(value * 10) / 10;
const isMood = (value) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 1 && value <= 5;

/**
 * @param {Array<{date: string, mood: number, good?: object, bad?: object}>} entries
 * @param {string} today YYYY-MM-DD in the user's timezone
 * @param {{schedules?: Object<string, Array>}} [options]
 *   schedules: schedule history per built-in good habit key (optional)
 *   tracked: the habits the user tracks now ({good, bad}); others are left out
 */
function buildMoodHabitPattern(entries, today, { schedules = {}, tracked = null } = {}) {
  const selection = resolveTrackedHabits(tracked);
  const from = addDaysToDateString(today, -(WINDOW_DAYS - 1));

  const habits = [
    ...GOOD_HABITS.filter(({ key }) => selection.good.includes(key)).map(({ key }) => ({ key, kind: 'good' })),
    ...BAD_HABITS.filter(({ key }) => selection.bad.includes(key)).map(({ key }) => ({ key, kind: 'bad' }))
  ];

  const stats = new Map(
    habits.map(({ key, kind }) => [
      `${kind}:${key}`,
      { key, kind, done: 0, doneSum: 0, notDone: 0, notDoneSum: 0 }
    ])
  );

  let totalEntries = 0;

  for (const entry of Array.isArray(entries) ? entries : []) {
    if (!entry || !isValidDateString(entry.date)) continue;
    if (entry.date < from || entry.date > today) continue;
    if (!isMood(entry.mood)) continue;

    totalEntries += 1;

    for (const { key, kind } of habits) {
      const value = entry[kind] && typeof entry[kind] === 'object' ? entry[kind][key] : undefined;
      if (typeof value !== 'boolean') continue;

      // A day that did not track this habit says nothing about it.
      if (!isTrackedOnEntry(entry, kind, key)) continue;

      // A weekday habit is only compared on the days it was expected.
      const versions = kind === 'good' ? schedules[key] : undefined;
      if (Array.isArray(versions)) {
        const schedule = getScheduleForDate(versions, entry.date);
        if (schedule.type === SCHEDULE_TYPES.WEEKDAYS && !isExpectedOnDate(schedule, entry.date)) {
          continue;
        }
      }

      const stat = stats.get(`${kind}:${key}`);
      if (value) {
        stat.done += 1;
        stat.doneSum += entry.mood;
      } else {
        stat.notDone += 1;
        stat.notDoneSum += entry.mood;
      }
    }
  }

  const ready = totalEntries >= MIN_TOTAL_ENTRIES;
  const findings = [];

  if (ready) {
    for (const stat of stats.values()) {
      if (stat.done < MIN_DAYS_PER_SIDE || stat.notDone < MIN_DAYS_PER_SIDE) continue;

      const avgDone = stat.doneSum / stat.done;
      const avgNotDone = stat.notDoneSum / stat.notDone;
      const difference = avgDone - avgNotDone;

      if (Math.abs(difference) < MIN_DIFFERENCE) continue;

      findings.push({
        key: stat.key,
        kind: stat.kind,
        done: stat.done,
        notDone: stat.notDone,
        avgMoodDone: round1(avgDone),
        avgMoodNotDone: round1(avgNotDone),
        difference: round1(difference),
        _size: Math.abs(difference)
      });
    }
  }

  // Biggest difference first; ties are settled by kind and key so the order
  // never depends on how the entries arrived.
  findings.sort(
    (a, b) =>
      b._size - a._size ||
      (a.kind === b.kind ? 0 : a.kind === 'good' ? -1 : 1) ||
      a.key.localeCompare(b.key)
  );

  return {
    windowDays: WINDOW_DAYS,
    minEntries: MIN_TOTAL_ENTRIES,
    minDaysPerSide: MIN_DAYS_PER_SIDE,
    totalEntries,
    ready,
    findings: findings.slice(0, MAX_FINDINGS).map(({ _size, ...finding }) => finding)
  };
}

module.exports = {
  buildMoodHabitPattern,
  WINDOW_DAYS,
  MIN_TOTAL_ENTRIES,
  MIN_DAYS_PER_SIDE,
  MIN_DIFFERENCE,
  MAX_FINDINGS
};