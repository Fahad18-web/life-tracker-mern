// Pure helpers for habit schedules (no React, no network), so they can be
// tested directly. The server is the source of truth: it validates every
// schedule and decides the start date. These helpers only shape the form,
// describe a schedule in words and give a preview of when a change begins.

export const SCHEDULE_TYPES = Object.freeze({
  DAILY: 'daily',
  WEEKDAYS: 'weekdays',
  WEEKLY_TARGET: 'weekly_target'
});

// ISO weekdays: Monday = 1 ... Sunday = 7 (the same numbering the API uses).
export const WEEKDAYS = Object.freeze([
  { day: 1, short: 'Mon', long: 'Monday' },
  { day: 2, short: 'Tue', long: 'Tuesday' },
  { day: 3, short: 'Wed', long: 'Wednesday' },
  { day: 4, short: 'Thu', long: 'Thursday' },
  { day: 5, short: 'Fri', long: 'Friday' },
  { day: 6, short: 'Sat', long: 'Saturday' },
  { day: 7, short: 'Sun', long: 'Sunday' }
]);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const MIN_WEEKLY_TARGET = 1;
export const MAX_WEEKLY_TARGET = 7;

export const DEFAULT_SCHEDULE_FORM = Object.freeze({
  type: SCHEDULE_TYPES.DAILY,
  days: [1, 2, 3, 4, 5],
  target: 3
});

const sortedUnique = (days) =>
  [...new Set(Array.isArray(days) ? days : [])]
    .filter((d) => Number.isInteger(d) && d >= 1 && d <= 7)
    .sort((a, b) => a - b);

const isSchedule = (value) =>
  value !== null && typeof value === 'object' && typeof value.type === 'string';

/** Turns a schedule from the API into the editor's form state. */
export function formFromSchedule(schedule) {
  if (!isSchedule(schedule)) return { ...DEFAULT_SCHEDULE_FORM, days: [...DEFAULT_SCHEDULE_FORM.days] };

  if (schedule.type === SCHEDULE_TYPES.WEEKDAYS) {
    const days = sortedUnique(schedule.days);
    return {
      type: SCHEDULE_TYPES.WEEKDAYS,
      days: days.length ? days : [...DEFAULT_SCHEDULE_FORM.days],
      target: DEFAULT_SCHEDULE_FORM.target
    };
  }

  if (schedule.type === SCHEDULE_TYPES.WEEKLY_TARGET) {
    const target = Number(schedule.target);
    return {
      type: SCHEDULE_TYPES.WEEKLY_TARGET,
      days: [...DEFAULT_SCHEDULE_FORM.days],
      target: Number.isInteger(target) && target >= MIN_WEEKLY_TARGET && target <= MAX_WEEKLY_TARGET
        ? target
        : DEFAULT_SCHEDULE_FORM.target
    };
  }

  return { ...DEFAULT_SCHEDULE_FORM, days: [...DEFAULT_SCHEDULE_FORM.days] };
}

/** Returns an error message for a form that cannot be saved, otherwise null. */
export function validateScheduleForm(form) {
  if (!form || typeof form !== 'object') return 'Choose a schedule.';

  if (form.type === SCHEDULE_TYPES.DAILY) return null;

  if (form.type === SCHEDULE_TYPES.WEEKDAYS) {
    return sortedUnique(form.days).length > 0 ? null : 'Pick at least one day.';
  }

  if (form.type === SCHEDULE_TYPES.WEEKLY_TARGET) {
    const target = Number(form.target);
    return Number.isInteger(target) && target >= MIN_WEEKLY_TARGET && target <= MAX_WEEKLY_TARGET
      ? null
      : `Choose a target from ${MIN_WEEKLY_TARGET} to ${MAX_WEEKLY_TARGET}.`;
  }

  return 'Choose a schedule.';
}

/**
 * Builds the exact object the API expects: only the fields that belong to the
 * chosen type, nothing else. Returns null when the form is not valid.
 */
export function scheduleFromForm(form) {
  if (validateScheduleForm(form)) return null;

  if (form.type === SCHEDULE_TYPES.WEEKDAYS) {
    return { type: SCHEDULE_TYPES.WEEKDAYS, days: sortedUnique(form.days) };
  }
  if (form.type === SCHEDULE_TYPES.WEEKLY_TARGET) {
    return { type: SCHEDULE_TYPES.WEEKLY_TARGET, target: Number(form.target) };
  }
  return { type: SCHEDULE_TYPES.DAILY };
}

/** A missing or unreadable schedule is the legacy default: every day. */
export function normalizeForCompare(schedule) {
  if (!isSchedule(schedule)) return { type: SCHEDULE_TYPES.DAILY };

  if (schedule.type === SCHEDULE_TYPES.WEEKDAYS) {
    const days = sortedUnique(schedule.days);
    // No usable day, or every day, both mean "every day".
    return days.length === 0 || days.length === 7
      ? { type: SCHEDULE_TYPES.DAILY }
      : { type: SCHEDULE_TYPES.WEEKDAYS, days };
  }
  if (schedule.type === SCHEDULE_TYPES.WEEKLY_TARGET) {
    const target = Number(schedule.target);
    return Number.isInteger(target) && target >= MIN_WEEKLY_TARGET && target <= MAX_WEEKLY_TARGET
      ? { type: SCHEDULE_TYPES.WEEKLY_TARGET, target }
      : { type: SCHEDULE_TYPES.DAILY };
  }
  return { type: SCHEDULE_TYPES.DAILY };
}

export function schedulesEqual(a, b) {
  return JSON.stringify(normalizeForCompare(a)) === JSON.stringify(normalizeForCompare(b));
}

const sameDays = (days, expected) =>
  days.length === expected.length && days.every((d, i) => d === expected[i]);

/** "Every day", "Weekdays", "Mon, Wed, Fri", "3 times a week". */
export function describeScheduleText(schedule) {
  const s = normalizeForCompare(schedule);

  if (s.type === SCHEDULE_TYPES.WEEKLY_TARGET) {
    if (s.target === 1) return 'Once a week';
    return `${s.target} times a week`;
  }

  if (s.type === SCHEDULE_TYPES.WEEKDAYS) {
    if (sameDays(s.days, [1, 2, 3, 4, 5])) return 'Weekdays';
    if (sameDays(s.days, [6, 7])) return 'Weekends';
    return s.days.map((d) => WEEKDAYS[d - 1].short).join(', ');
  }

  return 'Every day';
}

/** "Mon, 16 Nov". The date is a calendar date, so it is formatted in UTC. */
export function formatCalendarDate(dateString) {
  if (typeof dateString !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return '';

  const date = new Date(`${dateString}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return '';

  // Built by hand so the text does not depend on the browser's locale data.
  const weekday = WEEKDAYS[((date.getUTCDay() + 6) % 7)].short;
  return `${weekday}, ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
}

/** One line about a planned change, or '' when there is none. */
export function describeUpcoming(upcoming) {
  if (!upcoming || !isSchedule(upcoming.schedule)) return '';

  const when = formatCalendarDate(upcoming.from);
  if (!when) return '';

  return `From ${when}: ${describeScheduleText(upcoming.schedule)}`;
}

/**
 * Preview of when a change will start. This mirrors the server rule (moving to
 * or from a weekly target starts next Monday, anything else starts today), but
 * the server decides; the real date comes back in the save response.
 * Returns '' when nothing would change.
 */
export function describeStart(currentSchedule, nextSchedule) {
  if (!nextSchedule || schedulesEqual(currentSchedule, nextSchedule)) return '';

  const current = normalizeForCompare(currentSchedule);
  const next = normalizeForCompare(nextSchedule);

  const touchesWeekly =
    current.type === SCHEDULE_TYPES.WEEKLY_TARGET ||
    next.type === SCHEDULE_TYPES.WEEKLY_TARGET;

  return touchesWeekly
    ? 'Starts next Monday. Weekly targets always begin on a Monday.'
    : 'Starts today. Earlier days keep their old schedule.';
}

/** ISO weekday (Monday 1 ... Sunday 7) of a YYYY-MM-DD calendar date, or null. */
export function getIsoWeekday(dateKey) {
  if (typeof dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;

  const date = new Date(`${dateKey}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;

  const day = date.getUTCDay(); // Sunday 0 ... Saturday 6
  return day === 0 ? 7 : day;
}

/**
 * What a habit's schedule means for one day, for the daily log.
 *   daily     -> nothing to show
 *   due       -> expected today
 *   rest      -> not expected today (doing it anyway is a bonus)
 *   flexible  -> weekly target, any day counts
 * It only describes the day; it never changes the score.
 */
export function getTodayStatus(schedule, dateKey) {
  const s = normalizeForCompare(schedule);

  if (s.type === SCHEDULE_TYPES.WEEKLY_TARGET) {
    return { kind: 'flexible', text: `${s.target}× this week` };
  }

  if (s.type === SCHEDULE_TYPES.WEEKDAYS) {
    const weekday = getIsoWeekday(dateKey);
    if (weekday === null) return { kind: 'daily', text: '' };
    return s.days.includes(weekday)
      ? { kind: 'due', text: 'Due today' }
      : { kind: 'rest', text: 'Rest day' };
  }

  return { kind: 'daily', text: '' };
}