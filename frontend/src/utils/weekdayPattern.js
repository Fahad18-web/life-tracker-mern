// Display helpers for the weekday pattern returned by the insights API.
// The server decides whether a pattern exists (enough logged days, a real
// difference between weekdays); these helpers only turn that into words and bars.

const SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const PLURAL = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'];
const FALLBACK_MIN_ENTRIES = 14;

const isWeekday = (value) => Number.isInteger(value) && value >= 1 && value <= 7;
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);

/** Seven rows, Monday first, ready for drawing. Always seven, even with no data. */
export function buildWeekdayRows(pattern) {
  const byWeekday = new Map();

  for (const day of Array.isArray(pattern?.days) ? pattern.days : []) {
    if (day && isWeekday(day.weekday)) byWeekday.set(day.weekday, day);
  }

  return SHORT.map((short, index) => {
    const weekday = index + 1;
    const day = byWeekday.get(weekday);
    const entries = Number.isInteger(day?.entries) && day.entries > 0 ? day.entries : 0;
    const avgScore = entries > 0 && isNumber(day?.avgScore) ? day.avgScore : null;

    return {
      weekday,
      short,
      name: PLURAL[index],
      entries,
      avgScore,
      avgMood: entries > 0 && isNumber(day?.avgMood) ? day.avgMood : null,
      // Scores run from 0 to 100 (they can dip below 0, which draws as empty).
      pct: avgScore === null ? 0 : Math.min(100, Math.max(0, Math.round(avgScore))),
      isBest: pattern?.best === weekday,
      isWorst: pattern?.worst === weekday
    };
  });
}

/**
 * What to say about the pattern.
 *   empty      - nothing logged in the window
 *   collecting - not enough logged days yet
 *   flat       - enough days, but no weekday stands out
 *   pattern    - a strongest and a most challenging weekday
 */
export function describeWeekdayPattern(pattern) {
  const total = Number.isInteger(pattern?.totalEntries) && pattern.totalEntries > 0
    ? pattern.totalEntries
    : 0;
  const min = Number.isInteger(pattern?.minEntries) && pattern.minEntries > 0
    ? pattern.minEntries
    : FALLBACK_MIN_ENTRIES;

  if (total === 0) {
    return {
      status: 'empty',
      headline: 'Your weekday pattern will appear here.',
      detail: 'Log a few days and we will show which weekdays suit you best.'
    };
  }

  if (!pattern?.ready) {
    const left = Math.max(1, min - total);
    return {
      status: 'collecting',
      headline: 'Still learning your week.',
      detail: `${total} of ${min} logged days so far. ${left} more and your pattern appears.`
    };
  }

  if (isWeekday(pattern.best) && isWeekday(pattern.worst) && pattern.best !== pattern.worst) {
    const rows = buildWeekdayRows(pattern);
    const best = rows[pattern.best - 1];
    const worst = rows[pattern.worst - 1];

    return {
      status: 'pattern',
      headline: `${best.name} are your strongest day (average ${best.avgScore}).`,
      detail: `${worst.name} are the most challenging (average ${worst.avgScore}). A small plan for ${worst.name} could help.`
    };
  }

  return {
    status: 'flat',
    headline: 'Your days look alike.',
    detail: 'No weekday stands out yet. That is steady, and steady is good.'
  };
}