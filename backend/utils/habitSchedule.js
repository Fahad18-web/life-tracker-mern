'use strict';

/**
 * Habit scheduling engine (pure functions, no database access).
 *
 * Three schedule types:
 *   - daily          expected every day (this is also the legacy default)
 *   - weekdays       expected only on the chosen weekdays
 *   - weekly_target  N successful days per week, on any days (never a fixed day)
 *
 * Conventions
 *   - Weekdays use ISO numbers everywhere: 1 = Monday ... 7 = Sunday.
 *     JavaScript's getUTCDay() (0 = Sunday) is converted in exactly one place.
 *   - A week runs Monday..Sunday, matching utils/dateUtils getMondayDateString.
 *   - All dates are YYYY-MM-DD calendar dates in the user's timezone. Callers
 *     pass `today` already resolved with getTodayInTimeZone().
 *
 * Schedule history
 *   A habit's schedule is stored as versions: [{ from, schedule }]. The schedule
 *   for a date is the latest version whose `from` is <= that date. Dates before
 *   the first version, and habits with no versions at all (legacy habits), are
 *   daily. Logs are never touched, so old days keep the meaning they had.
 */

const AppError = require('./AppError');
const {
  addDaysToDateString,
  getMondayDateString,
  isValidDateString,
  parseDateString
} = require('./dateUtils');

const SCHEDULE_TYPES = Object.freeze({
  DAILY: 'daily',
  WEEKDAYS: 'weekdays',
  WEEKLY_TARGET: 'weekly_target'
});

const WEEKDAY = Object.freeze({
  MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6, SUN: 7
});

const MIN_WEEKLY_TARGET = 1;
const MAX_WEEKLY_TARGET = 7;
const MAX_SCHEDULE_VERSIONS = 50;
const MAX_STREAK_LOOKBACK_DAYS = 400;

const DAILY_SCHEDULE = Object.freeze({ type: SCHEDULE_TYPES.DAILY });

const ALLOWED_KEYS = Object.freeze({
  [SCHEDULE_TYPES.DAILY]: ['type'],
  [SCHEDULE_TYPES.WEEKDAYS]: ['type', 'days'],
  [SCHEDULE_TYPES.WEEKLY_TARGET]: ['type', 'target']
});

const reject = (message) => new AppError(message, 400);

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** ISO weekday (1 = Monday ... 7 = Sunday) of a YYYY-MM-DD date. */
function getIsoWeekday(dateString) {
  const jsDay = parseDateString(dateString).getUTCDay(); // 0 = Sunday
  return jsDay === 0 ? 7 : jsDay;
}

/**
 * Validate a schedule from user input and return its canonical form.
 * Rejects unknown properties, duplicate or out-of-range weekdays, empty
 * weekday lists and out-of-range targets. Never trusts the client.
 */
function normalizeSchedule(input) {
  if (!isPlainObject(input)) {
    throw reject('Schedule must be an object.');
  }

  const { type } = input;
  const allowed = typeof type === 'string' ? ALLOWED_KEYS[type] : undefined;

  if (!allowed || !Object.prototype.hasOwnProperty.call(ALLOWED_KEYS, type)) {
    throw reject('Schedule type must be daily, weekdays or weekly_target.');
  }

  const unexpected = Object.keys(input).filter((key) => !allowed.includes(key));
  if (unexpected.length > 0) {
    throw reject('Schedule contains unsupported properties.');
  }

  if (type === SCHEDULE_TYPES.DAILY) {
    return { type };
  }

  if (type === SCHEDULE_TYPES.WEEKDAYS) {
    const { days } = input;

    if (!Array.isArray(days) || days.length === 0) {
      throw reject('Select at least one weekday.');
    }
    if (days.length > 7) {
      throw reject('A schedule cannot have more than 7 weekdays.');
    }
    if (!days.every((day) => Number.isInteger(day) && day >= 1 && day <= 7)) {
      throw reject('Weekdays must be whole numbers from 1 (Monday) to 7 (Sunday).');
    }
    if (new Set(days).size !== days.length) {
      throw reject('Weekdays must not contain duplicates.');
    }

    return { type, days: [...days].sort((a, b) => a - b) };
  }

  const { target } = input;
  if (
    !Number.isInteger(target) ||
    target < MIN_WEEKLY_TARGET ||
    target > MAX_WEEKLY_TARGET
  ) {
    throw reject(
      `Weekly target must be a whole number from ${MIN_WEEKLY_TARGET} to ${MAX_WEEKLY_TARGET}.`
    );
  }

  return { type, target };
}

function schedulesEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * The schedule in force on `date`. Missing, empty or unreadable history means
 * the legacy behaviour: daily.
 */
function getScheduleForDate(versions, date) {
  if (!Array.isArray(versions) || versions.length === 0) {
    return DAILY_SCHEDULE;
  }

  let best = null;

  for (const version of versions) {
    if (!version || !isValidDateString(version.from) || version.from > date) {
      continue;
    }
    if (!best || version.from >= best.from) {
      best = version;
    }
  }

  if (!best) return DAILY_SCHEDULE;

  try {
    return normalizeSchedule(best.schedule);
  } catch {
    return DAILY_SCHEDULE;
  }
}

/**
 * What a client needs to show: the schedule in force today, plus the next
 * planned change (if any) so the UI can say "changes on Monday".
 */
function describeSchedule(versions, today) {
  const list = Array.isArray(versions) ? versions : [];

  const upcoming = list
    .filter((v) => v && isValidDateString(v.from) && v.from > today)
    .sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0))[0];

  return {
    schedule: getScheduleForDate(list, today),
    upcomingSchedule: upcoming
      ? { from: upcoming.from, schedule: getScheduleForDate(list, upcoming.from) }
      : null
  };
}

/**
 * Return a new versions array with `schedule` starting on `effectiveFrom`.
 *  - Past versions are never edited or removed (history stays intact).
 *  - A change cannot start before the latest existing version.
 *  - Re-saving the schedule already in force changes nothing.
 */
function addScheduleVersion(versions, schedule, effectiveFrom) {
  const normalized = normalizeSchedule(schedule);

  if (!isValidDateString(effectiveFrom)) {
    throw reject('A valid effective date is required.');
  }

  const existing = Array.isArray(versions)
    ? versions
        .filter((v) => v && isValidDateString(v.from))
        .map((v) => ({ from: v.from, schedule: v.schedule }))
        .sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0))
    : [];

  const latest = existing[existing.length - 1];

  if (latest && effectiveFrom < latest.from) {
    throw reject('A schedule change cannot start before the current schedule.');
  }

  const inForce = getScheduleForDate(existing, effectiveFrom);
  if (schedulesEqual(inForce, normalized) && !(latest && latest.from === effectiveFrom)) {
    return existing;
  }

  const next = existing.filter((v) => v.from !== effectiveFrom);
  next.push({ from: effectiveFrom, schedule: normalized });

  return next.length > MAX_SCHEDULE_VERSIONS
    ? next.slice(next.length - MAX_SCHEDULE_VERSIONS)
    : next;
}

/**
 * When a schedule change takes effect. Anything involving a weekly target
 * starts on the next Monday so no week is judged by two different rules;
 * other changes start today.
 */
function getEffectiveFromDate(versions, newSchedule, today) {
  const normalized = normalizeSchedule(newSchedule);
  const current = getScheduleForDate(versions, today);

  const touchesWeeklyTarget =
    current.type === SCHEDULE_TYPES.WEEKLY_TARGET ||
    normalized.type === SCHEDULE_TYPES.WEEKLY_TARGET;

  if (!touchesWeeklyTarget) return today;

  return addDaysToDateString(getMondayDateString(today), 7);
}

/**
 * Is the habit expected (counts as a missed opportunity if skipped) on `date`?
 * Weekly-target habits are never expected on a specific day.
 */
function isExpectedOnDate(schedule, date) {
  switch (schedule.type) {
    case SCHEDULE_TYPES.WEEKDAYS:
      return schedule.days.includes(getIsoWeekday(date));
    case SCHEDULE_TYPES.WEEKLY_TARGET:
      return false;
    default:
      return true;
  }
}

function toDateSet(completedDates) {
  const set = new Set();
  for (const date of completedDates || []) {
    if (isValidDateString(date)) set.add(date);
  }
  return set;
}

/**
 * Day level status:
 *   future | completed | bonus | pending | missed | not_scheduled | flexible
 * "bonus" = done on a day it was not expected. "flexible" = weekly-target
 * habit, judged by the week instead of the day.
 */
function classifyDate({ schedule, date, today, completed }) {
  if (date > today) return 'future';
  if (completed) {
    if (schedule.type === SCHEDULE_TYPES.WEEKLY_TARGET) return 'completed';
    return isExpectedOnDate(schedule, date) ? 'completed' : 'bonus';
  }
  if (schedule.type === SCHEDULE_TYPES.WEEKLY_TARGET) return 'flexible';
  if (!isExpectedOnDate(schedule, date)) return 'not_scheduled';
  return date === today ? 'pending' : 'missed';
}

/**
 * Progress of a weekly target for the week starting on `weekStart` (Monday).
 * Duplicate dates count once; days after `today` never count.
 */
function evaluateWeeklyTarget({ target, completedDates, weekStart, today }) {
  const completed = toDateSet(completedDates);
  const weekEnd = addDaysToDateString(weekStart, 6);

  if (weekStart > today) {
    return {
      weekStart, weekEnd, target, completed: 0, remaining: target,
      met: false, canStillMeet: true, status: 'future'
    };
  }

  let count = 0;
  let openDays = 0;
  for (let d = weekStart; d <= weekEnd; d = addDaysToDateString(d, 1)) {
    if (d > today) {
      openDays += 1;
    } else if (completed.has(d)) {
      count += 1;
    } else if (d === today) {
      openDays += 1;
    }
  }

  const met = count >= target;
  const weekOver = weekEnd < today;

  return {
    weekStart,
    weekEnd,
    target,
    completed: count,
    remaining: Math.max(0, target - count),
    met,
    canStillMeet: met || (!weekOver && count + openDays >= target),
    status: met ? 'met' : weekOver ? 'missed' : 'open'
  };
}

/**
 * Counts for a date range, honouring schedule changes inside the range.
 * Unscheduled days are never counted as missed; future days are ignored.
 */
function summarizeRange({ versions, completedDates, from, to, today }) {
  const completed = toDateSet(completedDates);
  const last = to < today ? to : today;

  const summary = {
    expectedDays: 0, completedDays: 0, missedDays: 0,
    bonusDays: 0, notScheduledDays: 0, weeks: [], weeksMet: 0, weeksMissed: 0
  };

  const seenWeeks = new Set();

  for (let d = from; d <= last; d = addDaysToDateString(d, 1)) {
    const schedule = getScheduleForDate(versions, d);
    const done = completed.has(d);
    const status = classifyDate({ schedule, date: d, today, completed: done });

    if (schedule.type !== SCHEDULE_TYPES.WEEKLY_TARGET) {
      if (status === 'completed') {
        summary.expectedDays += 1;
        summary.completedDays += 1;
      } else if (status === 'missed') {
        summary.expectedDays += 1;
        summary.missedDays += 1;
      } else if (status === 'pending') {
        summary.expectedDays += 1;
      } else if (status === 'bonus') {
        summary.bonusDays += 1;
      } else if (status === 'not_scheduled') {
        summary.notScheduledDays += 1;
      }
      continue;
    }

    const weekStart = getMondayDateString(d);
    if (seenWeeks.has(weekStart)) continue;
    seenWeeks.add(weekStart);

    const weekSchedule = getScheduleForDate(versions, weekStart);
    if (weekSchedule.type !== SCHEDULE_TYPES.WEEKLY_TARGET) continue;

    const week = evaluateWeeklyTarget({
      target: weekSchedule.target, completedDates: completed, weekStart, today
    });
    summary.weeks.push(week);
    if (week.status === 'met') summary.weeksMet += 1;
    if (week.status === 'missed') summary.weeksMissed += 1;
  }

  return summary;
}

/**
 * Schedule-aware current streak.
 *   daily / weekdays  -> unit "day": consecutive expected days completed.
 *                        Unscheduled days neither count nor break it, and
 *                        today does not break it while still open.
 *   weekly_target     -> unit "week": consecutive weeks whose target was met.
 *                        The current week does not break it while the target
 *                        can still be met.
 * `earliest` (YYYY-MM-DD) stops the walk, so history before the habit
 * existed is never treated as missed.
 */
function calcScheduledStreak({ versions, completedDates, today, earliest }) {
  const completed = toDateSet(completedDates);
  const floor = earliest && isValidDateString(earliest) ? earliest : null;
  const limit = addDaysToDateString(today, -MAX_STREAK_LOOKBACK_DAYS);

  const current = getScheduleForDate(versions, today);

  if (current.type === SCHEDULE_TYPES.WEEKLY_TARGET) {
    let count = 0;
    let weekStart = getMondayDateString(today);

    for (let i = 0; i < Math.ceil(MAX_STREAK_LOOKBACK_DAYS / 7); i += 1) {
      const schedule = getScheduleForDate(versions, weekStart);
      if (schedule.type !== SCHEDULE_TYPES.WEEKLY_TARGET) break;
      if (floor && addDaysToDateString(weekStart, 6) < floor) break;

      const week = evaluateWeeklyTarget({
        target: schedule.target, completedDates: completed, weekStart, today
      });

      if (week.met) {
        count += 1;
      } else if (!(i === 0 && week.canStillMeet)) {
        break;
      }
      weekStart = addDaysToDateString(weekStart, -7);
    }
    return { unit: 'week', count };
  }

  let count = 0;
  for (let d = today; d >= limit; d = addDaysToDateString(d, -1)) {
    if (floor && d < floor) break;

    const schedule = getScheduleForDate(versions, d);
    if (schedule.type === SCHEDULE_TYPES.WEEKLY_TARGET) break;
    if (!isExpectedOnDate(schedule, d)) continue;

    if (completed.has(d)) count += 1;
    else if (d === today) continue;
    else break;
  }
  return { unit: 'day', count };
}

module.exports = {
  SCHEDULE_TYPES,
  WEEKDAY,
  DAILY_SCHEDULE,
  MIN_WEEKLY_TARGET,
  MAX_WEEKLY_TARGET,
  MAX_SCHEDULE_VERSIONS,
  getIsoWeekday,
  normalizeSchedule,
  getScheduleForDate,
  describeSchedule,
  addScheduleVersion,
  getEffectiveFromDate,
  isExpectedOnDate,
  classifyDate,
  evaluateWeeklyTarget,
  summarizeRange,
  calcScheduledStreak
};