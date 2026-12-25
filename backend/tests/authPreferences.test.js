'use strict';

/**
 * authService.updatePreferences writes only the keys that changed.
 *
 * Replacing the whole `preferences` object would overwrite habit schedules
 * (and anything else stored under preferences) with a stale copy.
 */

process.env.MONGO_URI ??= 'mongodb://127.0.0.1:27017/life-tracker-test';
process.env.JWT_SECRET ??= 'test-jwt-secret';

const test = require('node:test');
const assert = require('node:assert/strict');

const User = require('../models/User');
const authService = require('../services/authService');

const isBadRequest = (err) => err.statusCode === 400;
const isNotFound = (err) => err.statusCode === 404;

function useUser(t, { exists = true } = {}) {
  const original = { findById: User.findById, findByIdAndUpdate: User.findByIdAndUpdate };
  const state = { updates: [], reads: 0 };
  const result = { preferences: { theme: 'light', themePreset: 'teal' } };

  User.findByIdAndUpdate = async (id, update, options) => {
    state.updates.push({ id, update, options });
    return exists ? result : null;
  };
  User.findById = () => ({
    select: async () => { state.reads += 1; return exists ? result : null; }
  });

  t.after(() => Object.assign(User, original));
  return state;
}

test('a theme change writes only that key', async (t) => {
  const state = useUser(t);
  const preferences = await authService.updatePreferences('u1', { theme: 'light' });

  assert.equal(state.updates.length, 1);
  assert.deepEqual(state.updates[0].update, { $set: { 'preferences.theme': 'light' } });
  assert.equal(state.updates[0].options.new, true);
  assert.equal(state.updates[0].options.runValidators, true);
  assert.deepEqual(preferences, { theme: 'light', themePreset: 'teal' });
});

test('several preferences are each written as their own key', async (t) => {
  const state = useUser(t);
  await authService.updatePreferences('u1', {
    theme: 'dark',
    themePreset: 'ocean',
    activeStatusEnabled: false,
    dailyReminderEnabled: true,
    dailyReminderHour: 19
  });

  assert.deepEqual(state.updates[0].update, {
    $set: {
      'preferences.theme': 'dark',
      'preferences.themePreset': 'ocean',
      'preferences.activeStatusEnabled': false,
      'preferences.dailyReminderEnabled': true,
      'preferences.dailyReminderHour': 19
    }
  });
});

test('active status is enabled by default', () => {
  const user = new User({
    name: 'A',
    email: 'a@example.com',
    passwordHash: 'x'
  });

  assert.equal(user.preferences.activeStatusEnabled, true);
});

test('the whole preferences object is never replaced', async (t) => {
  const state = useUser(t);
  await authService.updatePreferences('u1', { theme: 'light' });
  assert.equal('preferences' in state.updates[0].update, false);
  assert.equal('preferences' in state.updates[0].update.$set, false);
});

test('habit schedules and unknown fields cannot be written through preferences', async (t) => {
  const state = useUser(t);
  await authService.updatePreferences('u1', {
    theme: 'light',
    habitSchedules: { exercise: [{ from: '2026-01-01', schedule: { type: 'daily' } }] },
    preferences: { theme: 'x' },
    role: 'admin',
    $set: { isAdmin: true }
  });

  assert.deepEqual(Object.keys(state.updates[0].update.$set), ['preferences.theme']);
});

test('custom habits are normalised as before and written as one key', async (t) => {
  const state = useUser(t);
  await authService.updatePreferences('u1', {
    customHabits: [{ name: '  Evening   Walk ', category: 'good' }, { name: 'Gaming', category: 'bad' }]
  });

  assert.deepEqual(state.updates[0].update.$set['preferences.customHabits'], [
    { key: 'evening-walk', name: 'Evening Walk', category: 'good' },
    { key: 'gaming', name: 'Gaming', category: 'bad' }
  ]);
});

for (const [label, body] of [
  ['an invalid theme', { theme: 'neon' }],
  ['an invalid theme preset', { themePreset: 'pink' }],
  ['an invalid active status value', { activeStatusEnabled: 'false' }],
  ['a reminder hour of 24', { dailyReminderHour: 24 }],
  ['a fractional reminder hour', { dailyReminderHour: 7.5 }],
  ['a negative reminder hour', { dailyReminderHour: -1 }]
]) {
  test(`${label} is rejected without any write`, async (t) => {
    const state = useUser(t);
    await assert.rejects(() => authService.updatePreferences('u1', body), isBadRequest);
    assert.equal(state.updates.length, 0);
  });
}

test('an empty update changes nothing and returns the current preferences', async (t) => {
  const state = useUser(t);
  const preferences = await authService.updatePreferences('u1', {});
  assert.equal(state.updates.length, 0);
  assert.equal(state.reads, 1);
  assert.deepEqual(preferences, { theme: 'light', themePreset: 'teal' });
});

test('a missing user returns not found, with or without changes', async (t) => {
  useUser(t, { exists: false });
  await assert.rejects(() => authService.updatePreferences('u1', { theme: 'light' }), isNotFound);
  await assert.rejects(() => authService.updatePreferences('u1', {}), isNotFound);
});