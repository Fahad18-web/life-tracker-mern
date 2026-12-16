'use strict';

const User = require('../models/User');
const Entry = require('../models/Entry');
const AppError = require('../utils/AppError');
const { GOOD_HABITS } = require('../utils/habitCatalog');
const { resolveTrackedHabits } = require('../utils/trackedHabits');
const { getTodayInTimeZone, normalizeTimeZone } = require('../utils/dateUtils');
const { createQuickLogToken, verifyQuickLogToken } = require('../utils/quickLogToken');
const { pickQuickHabits, EXCLUDED } = require('../utils/quickLogPlan');

const NEUTRAL_MOOD = 3; // Entry requires a mood; the full log replaces it.
const REJECTED = 'This quick-log link is invalid or has expired.';

/**
 * Where the service worker sends the tap. Optional: with no usable URL the
 * notification simply has no buttons. Production requires https.
 */
function quickLogEndpoint() {
  const base = process.env.PUBLIC_API_URL;
  if (!base) return null;

  try {
    const url = new URL(base);
    const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (url.protocol !== 'https:' && !(isLocal && process.env.NODE_ENV !== 'production')) return null;
    if (url.search || url.hash) return null;
    return `${url.origin}${url.pathname.replace(/\/+$/, '')}/push/quick-log`;
  } catch {
    return null;
  }
}

/**
 * The extra push fields for a reminder: up to two buttons, each with its own
 * token. Returns null when there is nothing to offer.
 */
function buildPushExtras({ user, entry = null, date, now = Date.now() }) {
  const url = quickLogEndpoint();
  if (!url) return null;

  const habits = pickQuickHabits({ user, entry, date });
  if (habits.length === 0) return null;

  const actions = [];
  const tokens = {};

  for (const habit of habits) {
    const action = `ql:${habit.key}`;
    actions.push({ action, title: `Done: ${habit.label}`.slice(0, 40) });
    tokens[action] = createQuickLogToken({ userId: user._id, date, habit: habit.key }, now);
  }

  return { actions, quickLog: { url, tokens } };
}

const isDuplicateKey = (error) => error?.code === 11000;

async function tickOnEntry({ userId, date, habit }) {
  const entry = await Entry.findOne({ userId, date });

  if (entry) {
    if (entry.good?.[habit]) return { entry, created: false, alreadyDone: true };

    entry.good[habit] = true;
    // A day saved with a smaller selection (or a quick one) now includes it.
    if (entry.tracked && !entry.tracked.good.includes(habit)) {
      entry.tracked = { good: [...entry.tracked.good, habit], bad: [...entry.tracked.bad] };
    }
    await entry.save();
    return { entry, created: false, alreadyDone: false };
  }

  // Only the ticked habit counts for this day, so the others are not "missed".
  const fresh = new Entry({
    userId,
    date,
    good: { [habit]: true },
    bad: {},
    mood: NEUTRAL_MOOD,
    tracked: { good: [habit], bad: [] },
    quickLog: true
  });
  await fresh.save();
  return { entry: fresh, created: true, alreadyDone: false };
}

class QuickLogService {
  buildPushExtras(args) {
    return buildPushExtras(args);
  }

  async redeem(token, { now = new Date() } = {}) {
    const parsed = verifyQuickLogToken(token, now.getTime());
    if (!parsed) throw new AppError(REJECTED, 401);

    const user = await User.findById(parsed.userId).select('timezone preferences').lean();
    if (!user) throw new AppError(REJECTED, 401);

    // The token is only good on the day it was made for, in the user's own day.
    const today = getTodayInTimeZone(normalizeTimeZone(user.timezone), now);
    if (parsed.date !== today) throw new AppError(REJECTED, 410);

    const habit = GOOD_HABITS.find(({ key }) => key === parsed.habit);
    if (!habit || EXCLUDED.has(habit.key)) throw new AppError(REJECTED, 400);

    if (!resolveTrackedHabits(user.preferences?.trackedHabits).good.includes(habit.key)) {
      throw new AppError('That habit is not tracked any more.', 409);
    }

    const ids = { userId: parsed.userId, date: today, habit: habit.key };

    let result;
    try {
      result = await tickOnEntry(ids);
    } catch (error) {
      // Two taps at once: the other one created today's entry first.
      if (!isDuplicateKey(error)) throw error;
      result = await tickOnEntry(ids);
    }

    return { habit: habit.key, label: habit.label, created: result.created, alreadyDone: result.alreadyDone };
  }
}

module.exports = new QuickLogService();
module.exports.quickLogEndpoint = quickLogEndpoint;