'use strict';

/**
 * Schedules for the built-in good habits (morning, exercise, ...).
 *
 * The built-in habits are fixed fields on Entry, not documents, so their
 * schedule history lives on the user: User.preferences.habitSchedules[key].
 * Custom habits keep theirs on the CustomHabit document (customHabitsService).
 */

const User = require('../models/User');
const AppError = require('../utils/AppError');
const { GOOD_HABITS, BAD_HABITS } = require('../utils/habitCatalog');
const { getTodayInTimeZone, normalizeTimeZone } = require('../utils/dateUtils');
const {
  normalizeSchedule,
  describeSchedule,
  addScheduleVersion,
  getEffectiveFromDate
} = require('../utils/habitSchedule');

const SCHEDULABLE_KEYS = new Set(GOOD_HABITS.map((habit) => habit.key));
const BAD_KEYS = new Set(BAD_HABITS.map((habit) => habit.key));

const resolveToday = ({ timeZone, now = new Date() } = {}) =>
  getTodayInTimeZone(normalizeTimeZone(timeZone), now);

async function loadVersions(userId) {
  const user = await User.findById(userId)
    .select('preferences.habitSchedules')
    .lean();

  if (!user) {
    throw new AppError('User not found.', 404);
  }

  return user.preferences?.habitSchedules || {};
}

class HabitScheduleService {
  /** Current (and planned) schedule of every built-in good habit. */
  async getSchedules(userId, options) {
    const today = resolveToday(options);
    const stored = await loadVersions(userId);

    const schedules = {};
    for (const { key } of GOOD_HABITS) {
      schedules[key] = describeSchedule(
        Object.prototype.hasOwnProperty.call(stored, key) ? stored[key] : undefined,
        today
      );
    }
    return schedules;
  }

  /**
   * Change one built-in habit's schedule.
   *  - The key must be one of the built-in good habits (an allowlist, so it can
   *    never address another field).
   *  - Validation happens before any database access.
   *  - Only that one key is written, with $set, so other habits and other
   *    preferences are never overwritten.
   */
  async setSchedule(userId, key, schedule, options) {
    const normalized = normalizeSchedule(schedule);

    if (typeof key !== 'string' || !(SCHEDULABLE_KEYS.has(key) || BAD_KEYS.has(key))) {
      throw new AppError('Habit not found.', 404);
    }
    if (!SCHEDULABLE_KEYS.has(key)) {
      throw new AppError('Only good habits can be scheduled.', 400);
    }

    const today = resolveToday(options);
    const stored = await loadVersions(userId);
    const current = Object.prototype.hasOwnProperty.call(stored, key) ? stored[key] : [];

    const effectiveFrom = getEffectiveFromDate(current, normalized, today);
    const next = addScheduleVersion(current, normalized, effectiveFrom);

    if (JSON.stringify(next) !== JSON.stringify(current)) {
      const updated = await User.findByIdAndUpdate(
        userId,
        { $set: { [`preferences.habitSchedules.${key}`]: next } },
        { runValidators: true }
      );
      if (!updated) {
        throw new AppError('User not found.', 404);
      }
    }

    return { key, effectiveFrom, ...describeSchedule(next, today) };
  }
}

module.exports = new HabitScheduleService();
module.exports.SCHEDULABLE_KEYS = SCHEDULABLE_KEYS;