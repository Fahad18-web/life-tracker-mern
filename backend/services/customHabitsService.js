const mongoose = require('mongoose');
const CustomHabit = require('../models/CustomHabit');
const AppError = require('../utils/AppError');
const {
  getMondayDateString,
  getTodayInTimeZone,
  normalizeTimeZone
} = require('../utils/dateUtils');
const {
  SCHEDULE_TYPES,
  normalizeSchedule,
  describeSchedule,
  addScheduleVersion,
  getEffectiveFromDate
} = require('../utils/habitSchedule');

const MAX_CUSTOM_HABITS = 10;

function resolveToday({ timeZone, now = new Date() } = {}) {
  return getTodayInTimeZone(normalizeTimeZone(timeZone), now);
}

// Scheduling means "expected on these days". That has no meaning for a bad
// habit (something to avoid), so only good habits can be scheduled.
function assertSchedulable(type) {
  if (type !== 'good') {
    throw new AppError('Only good habits can be scheduled.', 400);
  }
}

function toPublicHabit(habit, today) {
  const { scheduleVersions, ...rest } = habit;
  return { ...rest, ...describeSchedule(scheduleVersions, today) };
}

class CustomHabitsService {
  async getCustomHabits(userId, options) {
    const today = resolveToday(options);
    const habits = await CustomHabit.find({ userId })
      .sort({ createdAt: 1 })
      .lean();
    return habits.map((habit) => toPublicHabit(habit, today));
  }

  async createCustomHabit(userId, data, options) {
    const { name, emoji, type, schedule } = data;

    if (!name || !type) {
      throw new AppError('Name and type are required.', 400);
    }

    const count = await CustomHabit.countForUser(userId);
    if (count >= MAX_CUSTOM_HABITS) {
      throw new AppError(`Maximum ${MAX_CUSTOM_HABITS} custom habits allowed.`, 400);
    }

    // An optional schedule is validated before anything is written. Daily is
    // the legacy default and is stored as "no history".
    let scheduleVersions;
    if (schedule !== undefined) {
      const normalized = normalizeSchedule(schedule);
      assertSchedulable(type);
      if (normalized.type !== SCHEDULE_TYPES.DAILY) {
        const today = resolveToday(options);
        // A weekly target applies to the whole current week of a new habit.
        const from = normalized.type === SCHEDULE_TYPES.WEEKLY_TARGET
          ? getMondayDateString(today)
          : today;
        scheduleVersions = addScheduleVersion([], normalized, from);
      }
    }

    const habit = await CustomHabit.create({
      userId,
      name: name.trim(),
      emoji: emoji?.trim() || '⭐',
      type,
      ...(scheduleVersions ? { scheduleVersions } : {})
    });

    return habit;
  }

  /**
   * Change one habit's schedule. Only the authenticated user's own habit can
   * be changed, only scheduleVersions is ever written, and the effective date
   * is decided here, never by the client.
   */
  async setSchedule(userId, habitId, schedule, options) {
    const normalized = normalizeSchedule(schedule);

    if (typeof habitId !== 'string' || !mongoose.isValidObjectId(habitId)) {
      throw new AppError('Habit not found.', 404);
    }

    const habit = await CustomHabit.findOne({ _id: habitId, userId });
    if (!habit) {
      throw new AppError('Habit not found.', 404);
    }
    assertSchedulable(habit.type);

    const today = resolveToday(options);
    // toObject() gives plain data, which is what the schedule engine expects.
    const current = (habit.toObject().scheduleVersions || []).map((v) => ({
      from: v.from,
      schedule: v.schedule
    }));

    const effectiveFrom = getEffectiveFromDate(current, normalized, today);
    const next = addScheduleVersion(current, normalized, effectiveFrom);

    if (JSON.stringify(next) !== JSON.stringify(current)) {
      habit.scheduleVersions = next;
      await habit.save();
    }

    return {
      habitId: String(habit._id),
      effectiveFrom,
      ...describeSchedule(next, today)
    };
  }

  async deleteCustomHabit(userId, habitId) {
    const habit = await CustomHabit.findOne({ _id: habitId, userId });

    if (!habit) {
      throw new AppError('Habit not found.', 404);
    }

    await habit.deleteOne();
    return { message: 'Custom habit deleted.' };
  }
}

module.exports = new CustomHabitsService();