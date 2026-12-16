// Which built-in habits the user tracks. Mirrors the server rules.
// No selection (null / missing / damaged) means "all built-in habits".

import { GOOD_HABITS, BAD_HABITS } from './habitCatalog.js';

export const GOOD_KEYS = Object.freeze(GOOD_HABITS.map(({ key }) => key));
export const BAD_KEYS = Object.freeze(BAD_HABITS.map(({ key }) => key));

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** A stored selection, or null when there is none (or it is damaged). */
export function readSelection(stored) {
  if (!isPlainObject(stored)) return null;
  if (!Array.isArray(stored.good) || !Array.isArray(stored.bad)) return null;
  return {
    good: GOOD_KEYS.filter((key) => stored.good.includes(key)),
    bad: BAD_KEYS.filter((key) => stored.bad.includes(key))
  };
}

/** The tracked keys as full lists (every built-in habit when no selection). */
export function resolveTracked(stored) {
  return readSelection(stored) || { good: [...GOOD_KEYS], bad: [...BAD_KEYS] };
}

/** Add the key if it is missing, remove it if present. Never mutates. */
export const toggleKey = (list, key) =>
  list.includes(key) ? list.filter((k) => k !== key) : [...list, key];

/**
 * What to save for a choice. Choosing every built-in habit saves null (track
 * everything), so habits added to the app later are not silently left out.
 */
export function selectionFromChoice(goodChosen, badChosen) {
  const good = GOOD_KEYS.filter((key) => goodChosen.includes(key));
  const bad = BAD_KEYS.filter((key) => badChosen.includes(key));
  return good.length === GOOD_KEYS.length && bad.length === BAD_KEYS.length ? null : { good, bad };
}
/**
 * Replacement pairs that make sense for today's log. A pair that uses a
 * built-in habit the user does not track is hidden here (it would read as
 * "avoided" or "not done" for a habit that is not on the page). Custom habits
 * are always kept.
 */
export function visiblePairs(pairs, tracked) {
  const t = tracked || { good: GOOD_KEYS, bad: BAD_KEYS };
  return (Array.isArray(pairs) ? pairs : []).filter(
    (p) =>
      (p?.isCustomBad || t.bad.includes(p?.badHabit)) &&
      (p?.isCustomGood || t.good.includes(p?.goodHabit))
  );
}
const sameList = (a, b) => a.length === b.length && a.every((k, i) => k === b[i]);

/** True when the chosen habits differ from what is saved (so Save is needed). */
export function selectionChanged(stored, goodChosen, badChosen) {
  const current = resolveTracked(stored);
  const good = GOOD_KEYS.filter((key) => goodChosen.includes(key));
  const bad = BAD_KEYS.filter((key) => badChosen.includes(key));
  return !sameList(current.good, good) || !sameList(current.bad, bad);
}

/**
 * The user object after saving a selection. Prefers what the server returned;
 * if it returned nothing usable, falls back to the selection that was sent.
 * A null selection (track everything) is stored as null.
 */
export function userWithSelection(user, selection, serverPreferences) {
  const saved =
    serverPreferences && typeof serverPreferences === 'object' && 'trackedHabits' in serverPreferences
      ? serverPreferences.trackedHabits
      : selection;
  return {
    ...user,
    preferences: { ...(user?.preferences || {}), trackedHabits: saved ?? null }
  };
}