'use strict';

/**
 * Prayer and fasting summary for the insights page (last 30 days).
 *
 * Only days where prayers were actually logged count. A day without prayers
 * says nothing, so it never lowers the numbers.
 */

const { addDaysToDateString, isValidDateString } = require('./dateUtils');
const { PRAYER_KEYS } = require('./prayerLog');

const WINDOW_DAYS = 30;
const MIN_TRACKED_DAYS = 3;

const isTracked = (prayers) =>
  !!prayers &&
  typeof prayers === 'object' &&
  PRAYER_KEYS.some((key) => typeof prayers[key] === 'boolean');

function buildPrayerSummary(entries, today) {
  const from = addDaysToDateString(today, -(WINDOW_DAYS - 1));

  const perPrayer = Object.fromEntries(PRAYER_KEYS.map((key) => [key, 0]));
  let trackedDays = 0;
  let fullDays = 0;
  let fastLoggedDays = 0;
  let fastedDays = 0;

  for (const entry of Array.isArray(entries) ? entries : []) {
    if (!entry || !isValidDateString(entry.date)) continue;
    if (entry.date < from || entry.date > today) continue;

    if (isTracked(entry.prayers)) {
      trackedDays += 1;
      let done = 0;
      for (const key of PRAYER_KEYS) {
        if (entry.prayers[key] === true) {
          perPrayer[key] += 1;
          done += 1;
        }
      }
      if (done === PRAYER_KEYS.length) fullDays += 1;
    }

    if (typeof entry.ramadan?.fasted === 'boolean') {
      fastLoggedDays += 1;
      if (entry.ramadan.fasted) fastedDays += 1;
    }
  }

  const prayed = PRAYER_KEYS.reduce((sum, key) => sum + perPrayer[key], 0);
  const possible = trackedDays * PRAYER_KEYS.length;

  return {
    windowDays: WINDOW_DAYS,
    minTrackedDays: MIN_TRACKED_DAYS,
    trackedDays,
    ready: trackedDays >= MIN_TRACKED_DAYS,
    fullDays,
    prayed,
    possible,
    rate: possible > 0 ? Math.round((prayed / possible) * 100) : null,
    prayers: PRAYER_KEYS.map((key) => ({
      key,
      prayed: perPrayer[key],
      tracked: trackedDays
    })),
    fasting: { loggedDays: fastLoggedDays, fastedDays }
  };
}

module.exports = { buildPrayerSummary, WINDOW_DAYS, MIN_TRACKED_DAYS };