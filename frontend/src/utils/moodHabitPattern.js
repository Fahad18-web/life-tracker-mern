import { GOOD_HABITS, BAD_HABITS } from './habitCatalog.js';

// Words for the mood-and-habit pattern returned by the insights API.
// The server decides what is worth showing; this only turns it into sentences.
// These are two things that happen together, never a claim that one causes the
// other, so the wording stays neutral.

const FALLBACK_MIN_ENTRIES = 14;

const LABELS = {
  good: Object.fromEntries(GOOD_HABITS.map(({ key, label, emoji }) => [key, { label, emoji }])),
  bad: Object.fromEntries(BAD_HABITS.map(({ key, label, emoji }) => [key, { label, emoji }]))
};

const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);
const isCount = (value) => Number.isInteger(value) && value >= 0;
const format = (value) => (Number.isInteger(value) ? String(value) : value.toFixed(1));

function describeFinding(raw) {
  if (!raw || (raw.kind !== 'good' && raw.kind !== 'bad')) return null;
  if (!isNumber(raw.avgMoodDone) || !isNumber(raw.avgMoodNotDone) || !isNumber(raw.difference)) return null;
  if (!isCount(raw.done) || !isCount(raw.notDone)) return null;

  const known = Object.prototype.hasOwnProperty.call(LABELS[raw.kind], raw.key)
    ? LABELS[raw.kind][raw.key]
    : null;
  if (!known) return null;

  const withHabit = format(raw.avgMoodDone);
  const without = format(raw.avgMoodNotDone);
  const higherWith = raw.difference > 0;

  let text;
  if (raw.kind === 'good') {
    text = higherWith
      ? `On days you did ${known.label}, your mood averaged ${withHabit} vs ${without} on days you didn't.`
      : `Mood averaged ${withHabit} on days you did ${known.label}, vs ${without} on days you didn't.`;
  } else {
    text = higherWith
      ? `Mood averaged ${withHabit} on days with ${known.label}, vs ${without} on days without it.`
      : `On days with ${known.label}, your mood averaged ${withHabit} vs ${without} on days without it.`;
  }

  return {
    key: raw.key,
    kind: raw.kind,
    emoji: known.emoji,
    label: known.label,
    text,
    done: raw.done,
    notDone: raw.notDone,
    // Used only to draw the small gauge: which side was higher.
    higherWith
  };
}

/**
 * What to show.
 *   empty      - nothing logged in the window
 *   collecting - not enough logged days yet
 *   flat       - enough days, but no habit stands out against mood
 *   pattern    - one to three habits with a clear difference
 */
export function describeMoodHabitPattern(pattern) {
  const total = Number.isInteger(pattern?.totalEntries) && pattern.totalEntries > 0
    ? pattern.totalEntries
    : 0;
  const min = Number.isInteger(pattern?.minEntries) && pattern.minEntries > 0
    ? pattern.minEntries
    : FALLBACK_MIN_ENTRIES;

  if (total === 0) {
    return {
      status: 'empty',
      headline: 'Mood and habits will connect here.',
      detail: 'Log your mood each day and we will show which habits go with your better days.',
      items: []
    };
  }

  if (!pattern?.ready) {
    const left = Math.max(1, min - total);
    return {
      status: 'collecting',
      headline: 'Still learning what goes with your good days.',
      detail: `${total} of ${min} logged days so far. ${left} more and this appears.`,
      items: []
    };
  }

  const items = (Array.isArray(pattern.findings) ? pattern.findings : [])
    .map(describeFinding)
    .filter(Boolean);

  if (items.length === 0) {
    return {
      status: 'flat',
      headline: 'No habit stands out against your mood yet.',
      detail: 'Your mood looks steady whether or not you do a given habit.',
      items: []
    };
  }

  return {
    status: 'pattern',
    headline: 'Habits that go with your mood',
    detail: 'These happen together. They do not prove one causes the other.',
    items
  };
}