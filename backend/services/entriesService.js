const Entry = require('../models/Entry');
const AppError = require('../utils/AppError');
const { readTrackedHabits } = require('../utils/trackedHabits');
const {
  normalizePrayers,
  normalizeRamadan,
  applyPrayerRules
} = require('../utils/prayerLog');
const {
  isValidDateString,
  getTodayInTimeZone,
  normalizeTimeZone
} = require('../utils/dateUtils');

class EntriesService {
  async getEntries(userId, { page = 1, limit = 30 }) {
    const skip = (page - 1) * limit;

    const [total, entries] = await Promise.all([
      Entry.countDocuments({ userId }),
      Entry.find({ userId })
        .sort({ date: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
    ]);

    return {
      total,
      page,
      pages: Math.ceil(total / limit),
      entries
    };
  }

  async getEntryByDate(userId, date) {
    const entry = await Entry.findOne({ userId, date }).lean();
    return entry; // null if not found
  }

  /**
   * @param {string} userId
   * @param {object} data      request body
   * @param {object} [options]
   * @param {string} [options.timeZone] user's IANA timezone (falls back to Asia/Karachi)
   * @param {Date}   [options.now]      injectable clock for tests
   * @param {object|null} [options.trackedHabits] the user's saved habit selection
   */
  async saveEntry(userId, data, { timeZone, now = new Date(), trackedHabits } = {}) {
    const { date, good, bad, mood, notes, customHabits = [] } = data;

    // Optional extras. undefined means "not sent": whatever is stored stays.
    const prayers = normalizePrayers(data.prayers);
    const ramadan = normalizeRamadan(data.ramadan);
    const goodWithPrayer = applyPrayerRules(good, prayers);

    if (!date || !mood) {
      throw new AppError('Date and mood are required', 400);
    }

    if (typeof date !== 'string' || !isValidDateString(date)) {
      throw new AppError('Valid date (YYYY-MM-DD) is required', 400);
    }

    // YYYY-MM-DD strings compare correctly as text. "Today" is the user's
    // calendar day, never the server's or UTC's.
    const today = getTodayInTimeZone(normalizeTimeZone(timeZone), now);
    if (date > today) {
      throw new AppError('Entries cannot be saved for a future date', 400);
    }

    // The selection this day is saved with (null = every built-in habit).
    const selection = readTrackedHabits(trackedHabits);

    let entry = await Entry.findOne({ userId, date });

    if (entry) {
      entry.good = goodWithPrayer;
      entry.bad = bad;
      entry.mood = mood;
      entry.notes = notes || '';
      entry.customHabits = customHabits;
      // A full log replaces whatever a notification button saved.
      entry.quickLog = undefined;
      // Today follows the current selection; a past day keeps the one it was
      // saved with, so its score never changes behind the user's back.
      if (date === today) entry.tracked = selection || undefined;
      if (prayers !== undefined) entry.prayers = prayers;
      if (ramadan !== undefined) entry.ramadan = ramadan;
    } else {
      entry = new Entry({
        userId,
        date,
        good: goodWithPrayer,
        bad,
        mood,
        notes: notes || '',
        customHabits,
        ...(selection && { tracked: selection }),
        ...(prayers !== undefined && { prayers }),
        ...(ramadan !== undefined && { ramadan })
      });
    }

    await entry.save();
    return entry;
  }

  async deleteEntry(userId, entryId) {
    const entry = await Entry.findOne({ _id: entryId, userId });

    if (!entry) {
      throw new AppError('Entry not found', 404);
    }

    await entry.deleteOne();
    return { message: 'Entry deleted' };
  }
}

module.exports = new EntriesService();