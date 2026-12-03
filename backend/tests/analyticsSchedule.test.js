'use strict';

/**
 * Stage 3b: schedule-aware per-habit streaks in analyticsService.getStreaks.
 *
 * Calendar used (frozen clock, Asia/Karachi):
 *   today = Sunday 2026-11-15
 *   Mon 09, Tue 10, Wed 11, Thu 12, Fri 13, Sat 14, Sun 15
 * ISO weekdays: Monday = 1 ... Sunday = 7.
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const Entry = require('../models/Entry');
const User = require('../models/User');
const CustomHabit = require('../models/CustomHabit');
const analyticsService = require('../services/analyticsService');
const { addDaysToDateString } = require('../utils/dateUtils');

const NativeDate = global.Date;
const original = {
  entryFind: Entry.find,
  userFindById: User.findById,
  customFind: CustomHabit.find
};

const TZ = 'Asia/Karachi';
const TODAY = '2026-11-15';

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

const entry = (date, good = {}, customHabits = []) => ({
  date, netScore: 50, mood: 3, grade: 'D', good, bad: {}, customHabits
});

const sched = (from, schedule) => ({ from, schedule });
const weekdays = (...days) => ({ type: 'weekdays', days });
const weekly = (target) => ({ type: 'weekly_target', target });
const OLD = '2026-01-01';

/** Wire the stubs and record the calls. */
function setup({ entries = [], habitSchedules, customHabits = [] } = {}) {
  const calls = { userFindById: [], customFind: [] };

  Entry.find = (filter) => query(filter.date.$gte ? entries : []);
  User.findById = (id) => {
    calls.userFindById.push(id);
    return query(habitSchedules ? { preferences: { habitSchedules } } : null);
  };
  CustomHabit.find = (filter) => {
    calls.customFind.push(filter);
    return query(customHabits);
  };
  return calls;
}

test.beforeEach(() => freezeTime());
test.afterEach(() => {
  global.Date = NativeDate;
  Entry.find = original.entryFind;
  User.findById = original.userFindById;
  CustomHabit.find = original.customFind;
});

// ── Built-in habits ───────────────────────────────────

test('a weekday habit skips unscheduled days instead of breaking on them', async () => {
  // Mon/Wed/Fri habit. Tuesday was logged for other habits only.
  setup({
    entries: [
      entry('2026-11-13', { exercise: true }),
      entry('2026-11-11', { exercise: true }),
      entry('2026-11-10', { exercise: false }),
      entry('2026-11-09', { exercise: true })
    ],
    habitSchedules: { exercise: [sched(OLD, weekdays(1, 3, 5))] }
  });

  const result = await analyticsService.getStreaks('u1', TZ);

  assert.equal(result.streaks.exercise, 3);
  assert.deepEqual(result.scheduled.exercise.schedule, {
    type: 'weekdays', days: [1, 3, 5]
  });
  assert.equal(result.scheduled.exercise.unit, 'day');
});

test('a missed scheduled day ends the streak', async () => {
  setup({
    entries: [
      entry('2026-11-13', { exercise: true }),
      entry('2026-11-11', { exercise: false }),
      entry('2026-11-09', { exercise: true })
    ],
    habitSchedules: { exercise: [sched(OLD, weekdays(1, 3, 5))] }
  });

  const result = await analyticsService.getStreaks('u1', TZ);
  assert.equal(result.streaks.exercise, 1);
});

test('a scheduled day that is still open today does not break the streak', async () => {
  // Fri + Sun habit; today is Sunday and not yet done.
  setup({
    entries: [entry('2026-11-13', { exercise: true })],
    habitSchedules: { exercise: [sched(OLD, weekdays(5, 7))] }
  });

  const result = await analyticsService.getStreaks('u1', TZ);
  assert.equal(result.streaks.exercise, 1);
});

test('completing the scheduled day today adds to the streak', async () => {
  setup({
    entries: [
      entry(TODAY, { exercise: true }),
      entry('2026-11-13', { exercise: true })
    ],
    habitSchedules: { exercise: [sched(OLD, weekdays(5, 7))] }
  });

  const result = await analyticsService.getStreaks('u1', TZ);
  assert.equal(result.streaks.exercise, 2);
});

test('a weekly target counts weeks, not days', async () => {
  setup({
    entries: [
      // this week (Mon 09 - Sun 15): three days
      entry('2026-11-09', { reading: true }),
      entry('2026-11-11', { reading: true }),
      entry('2026-11-13', { reading: true }),
      // last week (Mon 02 - Sun 08): three days
      entry('2026-11-02', { reading: true }),
      entry('2026-11-04', { reading: true }),
      entry('2026-11-06', { reading: true })
    ],
    habitSchedules: { reading: [sched('2026-11-02', weekly(3))] }
  });

  const result = await analyticsService.getStreaks('u1', TZ);

  assert.equal(result.streaks.reading, 2);
  assert.equal(result.scheduled.reading.unit, 'week');
  assert.deepEqual(result.scheduled.reading.schedule, { type: 'weekly_target', target: 3 });
});

test('the current week does not break a weekly streak while the target is reachable', async () => {
  // Today is Sunday: 2 of 3 done, today is still open, so one more is possible.
  setup({
    entries: [
      entry('2026-11-02', { reading: true }),
      entry('2026-11-04', { reading: true }),
      entry('2026-11-06', { reading: true }),
      entry('2026-11-09', { reading: true }),
      entry('2026-11-11', { reading: true })
    ],
    habitSchedules: { reading: [sched('2026-11-02', weekly(3))] }
  });

  const result = await analyticsService.getStreaks('u1', TZ);
  assert.equal(result.streaks.reading, 1);
});

test('the streak breaks when the current week can no longer reach its target', async () => {
  // Sunday, only 1 of 3 done: even with today it cannot reach 3.
  setup({
    entries: [
      entry('2026-11-02', { reading: true }),
      entry('2026-11-04', { reading: true }),
      entry('2026-11-06', { reading: true }),
      entry('2026-11-09', { reading: true })
    ],
    habitSchedules: { reading: [sched('2026-11-02', weekly(3))] }
  });

  const result = await analyticsService.getStreaks('u1', TZ);
  assert.equal(result.streaks.reading, 0);
});

test('a finished week below target ends a weekly streak', async () => {
  setup({
    entries: [
      entry('2026-11-02', { reading: true }),
      entry('2026-11-04', { reading: true }),
      entry('2026-11-09', { reading: true }),
      entry('2026-11-11', { reading: true }),
      entry('2026-11-13', { reading: true })
    ],
    habitSchedules: { reading: [sched('2026-11-02', weekly(3))] }
  });

  const result = await analyticsService.getStreaks('u1', TZ);
  // This week met; last week only 2 of 3 -> streak is this week alone.
  assert.equal(result.streaks.reading, 1);
});

test('weeks before a weekly target began are not counted', async () => {
  setup({
    entries: [
      entry('2026-11-09', { reading: true }),
      entry('2026-11-11', { reading: true }),
      entry('2026-11-13', { reading: true }),
      entry('2026-11-02', { reading: true }),
      entry('2026-11-04', { reading: true }),
      entry('2026-11-06', { reading: true }),
      entry('2026-10-26', { reading: true }),
      entry('2026-10-28', { reading: true }),
      entry('2026-10-30', { reading: true })
    ],
    habitSchedules: { reading: [sched('2026-11-02', weekly(3))] }
  });

  const result = await analyticsService.getStreaks('u1', TZ);
  assert.equal(result.streaks.reading, 2);
});

test('a weekly target over the whole window stops at a full Monday', async () => {
  const entries = [];
  for (let i = 0; i < 120; i += 1) {
    entries.push(entry(addDaysToDateString(TODAY, -i), { reading: true }));
  }
  setup({
    entries,
    habitSchedules: { reading: [sched('2026-01-05', weekly(1))] }
  });

  const result = await analyticsService.getStreaks('u1', TZ);
  // Window starts Sun 2026-07-19. The week of Mon 07-13 is only partly inside
  // the window (target 1 would be met by that one Sunday), so it must be left
  // out: the first whole week is Mon 07-20 -> 17 weeks, not 18.
  assert.equal(result.streaks.reading, 17);
});

test('habits with only daily history keep the original calculation', async () => {
  // Original rule: consecutive logged entries. The 10th was logged without it.
  setup({
    entries: [
      entry('2026-11-13', { exercise: true }),
      entry('2026-11-12', { exercise: true }),
      entry('2026-11-10', { exercise: true })
    ],
    habitSchedules: { exercise: [sched(OLD, { type: 'daily' })] }
  });

  const result = await analyticsService.getStreaks('u1', TZ);

  assert.equal(result.streaks.exercise, 3);
  assert.deepEqual(result.scheduled, {});
});

test('users with no schedules get exactly the original result', async () => {
  setup({
    entries: [
      entry('2026-11-13', { exercise: true, reading: true }),
      entry('2026-11-12', { exercise: true }),
      entry('2026-11-11', { exercise: true, reading: true })
    ]
  });

  const result = await analyticsService.getStreaks('u1', TZ);

  assert.equal(result.streaks.exercise, 3);
  assert.equal(result.streaks.reading, 1);
  assert.deepEqual(result.scheduled, {});
  assert.deepEqual(result.customStreaks, {});
});

test('a scheduled habit never changes another habit', async () => {
  setup({
    entries: [
      entry('2026-11-13', { exercise: true, reading: true }),
      entry('2026-11-11', { exercise: true, reading: true }),
      entry('2026-11-10', { exercise: false, reading: true })
    ],
    habitSchedules: { exercise: [sched(OLD, weekdays(1, 3, 5))] }
  });

  const result = await analyticsService.getStreaks('u1', TZ);

  assert.equal(result.streaks.exercise, 2);
  // reading is unscheduled: original entry-by-entry rule -> 3.
  assert.equal(result.streaks.reading, 3);
  assert.deepEqual(Object.keys(result.scheduled), ['exercise']);
});

test('a planned schedule change is reported without altering today', async () => {
  setup({
    entries: [entry('2026-11-13', { exercise: true })],
    habitSchedules: {
      exercise: [
        sched(OLD, weekdays(5, 7)),
        sched('2026-11-16', weekly(3))
      ]
    }
  });

  const result = await analyticsService.getStreaks('u1', TZ);

  assert.equal(result.scheduled.exercise.unit, 'day');
  assert.deepEqual(result.scheduled.exercise.schedule, { type: 'weekdays', days: [5, 7] });
  assert.deepEqual(result.scheduled.exercise.upcomingSchedule, {
    from: '2026-11-16',
    schedule: { type: 'weekly_target', target: 3 }
  });
});

test('unknown keys in stored schedules are ignored', async () => {
  setup({
    entries: [entry('2026-11-13', { exercise: true })],
    habitSchedules: {
      social: [sched(OLD, weekdays(1))],
      toString: [sched(OLD, weekdays(1))]
    }
  });

  const result = await analyticsService.getStreaks('u1', TZ);

  assert.deepEqual(result.scheduled, {});
  assert.equal(result.streaks.social, undefined);
});

test('malformed stored history falls back to the original calculation', async () => {
  setup({
    entries: [entry('2026-11-13', { exercise: true })],
    habitSchedules: { exercise: 'not-an-array', reading: [null, 7, {}] }
  });

  const result = await analyticsService.getStreaks('u1', TZ);

  assert.equal(result.streaks.exercise, 1);
  assert.deepEqual(result.scheduled, {});
});

// ── Custom habits ─────────────────────────────────────

const customEntry = (date, id, completed, type = 'good') =>
  entry(date, {}, [{
    habitId: { toString: () => id }, name: 'Walk', emoji: '🚶', type, completed
  }]);

test('a scheduled custom habit uses the schedule', async () => {
  setup({
    entries: [
      customEntry('2026-11-13', 'c1', true),
      customEntry('2026-11-11', 'c1', true),
      customEntry('2026-11-10', 'c1', false),
      customEntry('2026-11-09', 'c1', true)
    ],
    customHabits: [{ _id: 'c1', scheduleVersions: [sched(OLD, weekdays(1, 3, 5))] }]
  });

  const result = await analyticsService.getStreaks('u1', TZ);

  assert.equal(result.customStreaks.c1.streak, 3);
  assert.equal(result.customStreaks.c1.name, 'Walk');
  assert.equal(result.scheduled.c1.unit, 'day');
});

test('a custom habit without a schedule keeps the original calculation', async () => {
  setup({
    entries: [
      customEntry('2026-11-13', 'c1', true),
      customEntry('2026-11-12', 'c1', true),
      customEntry('2026-11-10', 'c1', true)
    ]
  });

  const result = await analyticsService.getStreaks('u1', TZ);

  assert.equal(result.customStreaks.c1.streak, 3);
  assert.deepEqual(result.scheduled, {});
});

test('a bad custom habit is never scheduled, even if a history exists', async () => {
  setup({
    entries: [
      customEntry('2026-11-13', 'c1', false, 'bad'),
      customEntry('2026-11-12', 'c1', false, 'bad')
    ],
    customHabits: [{ _id: 'c1', scheduleVersions: [sched(OLD, weekdays(1))] }]
  });

  const result = await analyticsService.getStreaks('u1', TZ);

  assert.equal(result.customStreaks.c1.streak, 2);
  assert.deepEqual(result.scheduled, {});
});

test('a custom weekly target counts weeks', async () => {
  setup({
    entries: [
      customEntry('2026-11-09', 'c1', true),
      customEntry('2026-11-11', 'c1', true),
      customEntry('2026-11-02', 'c1', true),
      customEntry('2026-11-04', 'c1', true)
    ],
    customHabits: [{ _id: 'c1', scheduleVersions: [sched('2026-11-02', weekly(2))] }]
  });

  const result = await analyticsService.getStreaks('u1', TZ);

  assert.equal(result.customStreaks.c1.streak, 2);
  assert.equal(result.scheduled.c1.unit, 'week');
});

// ── Queries ───────────────────────────────────────────

test('schedules are loaded for the signed-in user only, good habits only', async () => {
  const calls = setup();

  await analyticsService.getStreaks('user-42', TZ);

  assert.deepEqual(calls.userFindById, ['user-42']);
  assert.equal(calls.customFind.length, 1);
  assert.equal(calls.customFind[0].userId, 'user-42');
  assert.equal(calls.customFind[0].type, 'good');
});