'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const Entry = require('../models/Entry');
const User = require('../models/User');
const CustomHabit = require('../models/CustomHabit');
const analyticsService = require('../services/analyticsService');

const NativeDate = global.Date;
const originalFind = Entry.find;
const originalUserFindById = User.findById;
const originalCustomFind = CustomHabit.find;

function freezeTime(instant = '2026-11-14T20:00:00.000Z') {
  const fixed = NativeDate.parse(instant);
  class FrozenDate extends NativeDate {
    constructor(...args) {
      if (args.length === 0) super(fixed);
      else super(...args);
    }
    static now() { return fixed; }
  }
  global.Date = FrozenDate;
}

const query = (data) => ({
  select() { return this; },
  sort() { return this; },
  lean() { return Promise.resolve(data); }
});

test.beforeEach(() => {
  freezeTime();
  // No schedules: every habit keeps the original behaviour.
  User.findById = () => query(null);
  CustomHabit.find = () => query([]);
});
test.afterEach(() => {
  global.Date = NativeDate;
  Entry.find = originalFind;
  User.findById = originalUserFindById;
  CustomHabit.find = originalCustomFind;
});

const entry = (date, netScore) => ({
  date, netScore, mood: 3, grade: 'C', good: {}, bad: {}
});

test('insights include the weekday pattern next to the existing fields', async () => {
  Entry.find = () => query([entry('2026-11-09', 80), entry('2026-11-10', 50)]);

  const result = await analyticsService.getInsights('u1', 'Asia/Karachi');

  assert.deepEqual(
    Object.keys(result).sort(),
    ['customHabitInsights', 'insight', 'moodHabitPattern', 'personalFocus', 'prayerSummary', 'records', 'weekdayPattern']
  );
  assert.equal(result.weekdayPattern.totalEntries, 2);
  assert.equal(result.weekdayPattern.days.length, 7);
  assert.equal(result.weekdayPattern.days[0].avgScore, 80); // Monday
  assert.equal(result.weekdayPattern.days[1].avgScore, 50); // Tuesday
});

test('the pattern uses the user\'s local "today" for its window', async () => {
  // 2026-11-14T20:00Z is already Sunday 2026-11-15 in Karachi.
  Entry.find = () => query([entry('2026-11-15', 70)]);

  const karachi = await analyticsService.getInsights('u1', 'Asia/Karachi');
  assert.equal(karachi.weekdayPattern.totalEntries, 1);

  // In New York it is still Saturday 2026-11-14, so 11-15 is the future.
  const newYork = await analyticsService.getInsights('u1', 'America/New_York');
  assert.equal(newYork.weekdayPattern.totalEntries, 0);
});

test('the existing insight fields are unchanged by the new pattern', async () => {
  Entry.find = () => query([]);

  const result = await analyticsService.getInsights('u1', 'Asia/Karachi');

  assert.ok('insight' in result && 'records' in result && 'personalFocus' in result);
  assert.equal(result.weekdayPattern.ready, false);
  assert.equal(result.weekdayPattern.best, null);
});

// ── Mood × habit ──────────────────────────────────────

const moodEntry = (i, mood, exercise) => {
  const d = new NativeDate(NativeDate.parse('2026-11-15T12:00:00Z') - i * 86400000);
  return {
    date: d.toISOString().slice(0, 10), mood, netScore: 50, grade: 'D',
    good: { exercise }, bad: {}
  };
};

test('insights include the mood and habit pattern', async () => {
  const entries = Array.from({ length: 20 }, (_, i) => moodEntry(i, i % 2 === 0 ? 4 : 3, i % 2 === 0));
  Entry.find = () => query(entries);

  const { moodHabitPattern } = await analyticsService.getInsights('u1', 'Asia/Karachi');

  assert.equal(moodHabitPattern.ready, true);
  assert.equal(moodHabitPattern.findings.length, 1);
  assert.equal(moodHabitPattern.findings[0].key, 'exercise');
  assert.equal(moodHabitPattern.findings[0].difference, 1);
});

test('the user\'s weekday schedules are used for the mood and habit pattern', async () => {
  // Exercise scheduled on Mondays only. Every other day is a rest day, so the
  // habit is compared on Mondays alone and has too few days to report.
  const entries = Array.from({ length: 20 }, (_, i) => moodEntry(i, i % 2 === 0 ? 4 : 3, i % 2 === 0));
  Entry.find = () => query(entries);
  User.findById = () => query({
    preferences: {
      habitSchedules: {
        exercise: [{ from: '2026-01-01', schedule: { type: 'weekdays', days: [1] } }]
      }
    }
  });

  const { moodHabitPattern } = await analyticsService.getInsights('u1', 'Asia/Karachi');

  assert.deepEqual(moodHabitPattern.findings, []);
});

test('schedules are loaded for the signed-in user', async () => {
  const seen = [];
  Entry.find = () => query([]);
  User.findById = (id) => { seen.push(id); return query(null); };

  await analyticsService.getInsights('user-77', 'Asia/Karachi');

  assert.deepEqual(seen, ['user-77']);
});
// ── Custom habit insights ─────────────────────────────

const customEntry = (i, completed, habitId = 'c1') => {
  const d = new NativeDate(NativeDate.parse('2026-11-15T12:00:00Z') - i * 86400000);
  return {
    date: d.toISOString().slice(0, 10), mood: 3, netScore: 50, grade: 'D',
    good: {}, bad: {},
    customHabits: [{ habitId, name: 'Journal', emoji: '📓', type: 'good', completed }]
  };
};

test('insights include the custom habit insights', async () => {
  Entry.find = () => query(Array.from({ length: 10 }, (_, i) => customEntry(i, i < 7)));

  const { customHabitInsights } = await analyticsService.getInsights('u1', 'Asia/Karachi');

  assert.equal(customHabitInsights.habits.length, 1);
  assert.equal(customHabitInsights.habits[0].name, 'Journal');
  assert.equal(customHabitInsights.habits[0].logged, 10);
  assert.equal(customHabitInsights.habits[0].rate, 70);
});

test('custom habit schedules are used for the custom habit insights', async () => {
  // Scheduled for Mondays only: of the 10 days 6..15 Nov only Monday 9 Nov counts.
  Entry.find = () => query(Array.from({ length: 10 }, (_, i) => customEntry(i, true)));
  CustomHabit.find = () => query([{
    _id: 'c1',
    scheduleVersions: [{ from: '2026-01-01', schedule: { type: 'weekdays', days: [1] } }]
  }]);

  const { customHabitInsights } = await analyticsService.getInsights('u1', 'Asia/Karachi');

  assert.equal(customHabitInsights.habits[0].scheduleType, 'weekdays');
  assert.equal(customHabitInsights.habits[0].logged, 1); // only Monday 9 Nov in 6..15 Nov
  assert.equal(customHabitInsights.habits[0].ready, false);
});

test('the entry query asks for the custom habits', async () => {
  let selected = '';
  Entry.find = () => ({
    select(fields) { selected = fields; return this; },
    sort() { return this; },
    lean() { return Promise.resolve([]); }
  });

  await analyticsService.getInsights('u1', 'Asia/Karachi');

  assert.match(selected, /\bcustomHabits\b/);
});