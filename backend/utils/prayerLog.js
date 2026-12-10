'use strict';

/**
 * Five daily prayers and the Ramadan fast, stored on each day's entry.
 *
 * Rules
 *  - Prayers and the fast are optional. An entry saved without them says
 *    nothing about them: it is "not tracked", never "missed".
 *  - "Daily Prayer" (good.prayer) follows the five prayers: when at least one
 *    prayer is logged as done, Daily Prayer is true exactly when all five are.
 *    When no prayer is logged as done, Daily Prayer is left as the user set it.
 *  - The score formula is unchanged. These fields are not part of it.
 */

const AppError = require('./AppError');

const PRAYER_KEYS = Object.freeze(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);

const isPlainObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * Validate the prayers from a request.
 * @returns {undefined|{fajr:boolean,dhuhr:boolean,asr:boolean,maghrib:boolean,isha:boolean}}
 *   undefined means "not sent": leave whatever is stored.
 */
function normalizePrayers(input) {
  if (input === undefined || input === null) return undefined;
  if (!isPlainObject(input)) {
    throw new AppError('Prayers must be an object.', 400);
  }

  const out = {};
  for (const key of PRAYER_KEYS) {
    const value = input[key];
    if (value !== undefined && typeof value !== 'boolean') {
      throw new AppError(`Prayer "${key}" must be true or false.`, 400);
    }
    out[key] = value === true;
  }
  return out;
}

/** Validate the Ramadan fast from a request; undefined means "not sent". */
function normalizeRamadan(input) {
  if (input === undefined || input === null) return undefined;
  if (!isPlainObject(input)) {
    throw new AppError('Ramadan must be an object.', 400);
  }
  if (typeof input.fasted !== 'boolean') {
    throw new AppError('Ramadan "fasted" must be true or false.', 400);
  }
  return { fasted: input.fasted };
}

const allFivePrayed = (prayers) =>
  !!prayers && PRAYER_KEYS.every((key) => prayers[key] === true);

const anyPrayed = (prayers) =>
  !!prayers && PRAYER_KEYS.some((key) => prayers[key] === true);

/** The "good" habits with Daily Prayer following the five prayers. */
function applyPrayerRules(good, prayers) {
  if (!prayers || !anyPrayed(prayers)) return good;
  return { ...(isPlainObject(good) ? good : {}), prayer: allFivePrayed(prayers) };
}

module.exports = {
  PRAYER_KEYS,
  normalizePrayers,
  normalizeRamadan,
  allFivePrayed,
  anyPrayed,
  applyPrayerRules
};