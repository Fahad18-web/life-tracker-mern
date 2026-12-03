import test from 'node:test';
import assert from 'node:assert/strict';

import { buildStreakRows, unitSuffix } from '../src/utils/streakRows.js';

const byId = (rows, id) => rows.find((r) => r.id === id);

test('with no schedule data every habit is a plain daily habit', () => {
  const rows = buildStreakRows({
    streaks: { exercise: 5, reading: 2 },
    customStreaks: { abc: { name: 'Walk', emoji: '🚶', type: 'good', streak: 3 } },
    overallStreak: 10
  });

  assert.equal(rows.length, 3);
  for (const row of rows) {
    assert.equal(row.unit, 'day');
    assert.equal(row.suffix, 'd');
    assert.equal(row.scheduleText, '');
  }
});

test('rows are sorted by streak length, longest first', () => {
  const rows = buildStreakRows({ streaks: { morning: 1, exercise: 9, reading: 4 } });
  assert.deepEqual(rows.map((r) => r.id), ['exercise', 'reading', 'morning']);
});

test('built-in habits get their label and custom habits keep their emoji and type', () => {
  const rows = buildStreakRows({
    streaks: { prayer: 1 },
    customStreaks: {
      a: { name: 'Journal', emoji: '📝', type: 'good', streak: 2 },
      b: { name: 'Doomscroll', emoji: '📱', type: 'bad', streak: 4 }
    }
  });

  assert.equal(byId(rows, 'prayer').label, 'Prayer');
  assert.equal(byId(rows, 'c-a').emoji, '📝');
  assert.equal(byId(rows, 'c-a').kind, 'good');
  assert.equal(byId(rows, 'c-b').kind, 'bad');
});

test('a weekday habit still counts days and shows its schedule', () => {
  const rows = buildStreakRows({
    streaks: { exercise: 6 },
    scheduled: {
      exercise: { schedule: { type: 'weekdays', days: [1, 3, 5] }, unit: 'day' }
    }
  });

  assert.equal(rows[0].suffix, 'd');
  assert.equal(rows[0].scheduleText, 'Mon, Wed, Fri');
});

test('a weekly-target habit counts weeks', () => {
  const rows = buildStreakRows({
    streaks: { reading: 4 },
    scheduled: {
      reading: { schedule: { type: 'weekly_target', target: 3 }, unit: 'week' }
    }
  });

  assert.equal(rows[0].unit, 'week');
  assert.equal(rows[0].suffix, 'w');
  assert.equal(rows[0].scheduleText, '3 times a week');
});

test('a scheduled custom habit is matched by its id', () => {
  const rows = buildStreakRows({
    customStreaks: { abc: { name: 'Walk', type: 'good', streak: 2 } },
    scheduled: {
      abc: { schedule: { type: 'weekly_target', target: 2 }, unit: 'week' }
    }
  });

  assert.equal(byId(rows, 'c-abc').suffix, 'w');
});

test('weeks and days are compared in days when sorting', () => {
  const rows = buildStreakRows({
    streaks: { exercise: 10, reading: 2 },
    scheduled: {
      reading: { schedule: { type: 'weekly_target', target: 3 }, unit: 'week' }
    }
  });

  // 2 weeks = 14 days, which is longer than 10 days.
  assert.deepEqual(rows.map((r) => r.id), ['reading', 'exercise']);
});

test('bars are scaled within their own unit', () => {
  const rows = buildStreakRows({
    streaks: { exercise: 40, coding: 20, reading: 3, diet: 1 },
    overallStreak: 40,
    scheduled: {
      reading: { schedule: { type: 'weekly_target', target: 3 }, unit: 'week' },
      diet: { schedule: { type: 'weekly_target', target: 3 }, unit: 'week' }
    }
  });

  assert.equal(byId(rows, 'exercise').pct, 100);
  assert.equal(byId(rows, 'coding').pct, 50);
  // 3 weeks is the longest weekly streak, so it fills its own scale.
  assert.equal(byId(rows, 'reading').pct, 100);
  assert.equal(byId(rows, 'diet').pct, 33);
});

test('the overall logging streak sets the scale for day-based bars', () => {
  const rows = buildStreakRows({ streaks: { exercise: 5 }, overallStreak: 20 });
  assert.equal(rows[0].pct, 25);
});

test('a zero streak draws an empty bar', () => {
  const rows = buildStreakRows({ streaks: { exercise: 0 } });
  assert.equal(rows[0].pct, 0);
});

test('a habit that is not in the scheduled map is not treated as scheduled', () => {
  const rows = buildStreakRows({
    streaks: { exercise: 3, reading: 2 },
    scheduled: {
      reading: { schedule: { type: 'weekdays', days: [1] }, unit: 'day' }
    }
  });

  assert.equal(byId(rows, 'exercise').scheduleText, '');
  assert.equal(byId(rows, 'reading').scheduleText, 'Mon');
});

test('a daily schedule entry shows no schedule text', () => {
  const rows = buildStreakRows({
    streaks: { exercise: 3 },
    scheduled: { exercise: { schedule: { type: 'daily' }, unit: 'day' } }
  });
  assert.equal(rows[0].scheduleText, '');
});

test('inherited object keys are never read as schedule data', () => {
  const rows = buildStreakRows({
    streaks: { toString: 3, constructor: 2 },
    scheduled: {}
  });
  assert.deepEqual(rows.map((r) => r.unit), ['day', 'day']);
});

test('missing, null or malformed input does not throw', () => {
  assert.deepEqual(buildStreakRows(), []);
  assert.deepEqual(buildStreakRows({ streaks: null, customStreaks: null, scheduled: null }), []);
  const rows = buildStreakRows({ streaks: { exercise: 'x' }, scheduled: 'nonsense' });
  assert.equal(rows[0].count, 0);
});

test('the unit suffix is d for days and w for weeks', () => {
  assert.equal(unitSuffix('day'), 'd');
  assert.equal(unitSuffix('week'), 'w');
  assert.equal(unitSuffix(undefined), 'd');
});