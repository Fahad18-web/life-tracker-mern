'use strict';

/**
 * Which built-in habits a user tracks.
 *
 * - No selection (null / absent) means "all built-in habits", exactly as the
 *   app always worked, so existing users and old entries are unchanged.
 * - A selection is { good: [keys], bad: [keys] }. A habit that is not selected
 *   is not shown on the Log page and not part of the score.
 * - Each entry keeps a snapshot of the selection it was saved with
 *   (entry.tracked), so changing the selection later never rewrites the score
 *   of past days.
 */

const AppError = require('./AppError');
const { GOOD_HABITS, BAD_HABITS } = require('./habitCatalog');

const GOOD_KEYS = GOOD_HABITS.map(({ key }) => key);
const BAD_KEYS = BAD_HABITS.map(({ key }) => key);

const isPlainObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

function cleanList(value, allowed, label) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    throw new AppError(`${label} habits must be a list.`, 400);
  }

  const chosen = new Set();
  for (const item of value) {
    if (typeof item !== 'string' || !allowed.includes(item)) {
      throw new AppError(`Unknown ${label} habit.`, 400);
    }
    chosen.add(item);
  }

  // Catalog order, no duplicates, so the same choice always stores the same way.
  return allowed.filter((key) => chosen.has(key));
}

/**
 * Validate a selection from a request.
 * @returns {null|{good:string[], bad:string[]}} null clears the selection
 *   (track everything).
 */
function normalizeTrackedHabits(input) {
  if (input === null) return null;
  if (!isPlainObject(input)) {
    throw new AppError('trackedHabits must be an object or null.', 400);
  }

  return {
    good: cleanList(input.good, GOOD_KEYS, 'good'),
    bad: cleanList(input.bad, BAD_KEYS, 'bad')
  };
}

/**
 * Read a stored selection for use. Never throws: anything damaged means
 * "track everything".
 * @returns {null|{good:string[], bad:string[]}}
 */
function readTrackedHabits(stored) {
  if (!isPlainObject(stored)) return null;
  if (!Array.isArray(stored.good) || !Array.isArray(stored.bad)) return null;

  return {
    good: GOOD_KEYS.filter((key) => stored.good.includes(key)),
    bad: BAD_KEYS.filter((key) => stored.bad.includes(key))
  };
}

/** The selection as full lists (all habits when there is no selection). */
function resolveTrackedHabits(stored) {
  return readTrackedHabits(stored) || { good: [...GOOD_KEYS], bad: [...BAD_KEYS] };
}

/**
 * Was this built-in habit tracked on this day?
 * An entry without a snapshot is an old entry: everything counted.
 */
function isTrackedOnEntry(entry, kind, key) {
  const snapshot = readTrackedHabits(entry?.tracked);
  if (!snapshot) return true;
  return (kind === 'good' ? snapshot.good : snapshot.bad).includes(key);
}

module.exports = {
  GOOD_KEYS,
  BAD_KEYS,
  normalizeTrackedHabits,
  readTrackedHabits,
  resolveTrackedHabits,
  isTrackedOnEntry
};