'use strict';

/**
 * Today = Sunday 2026-11-15. i days before today = addDays(TODAY, -i).
 * All expected values below were worked out by hand.
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  buildMoodHabitPattern,
  WINDOW_DAYS,
  MIN_TOTAL_ENTRIES,
  MIN_DAYS_PER_SIDE,
  MIN_DIFFERENCE,
  MAX_FINDINGS
} = require('../utils/moodHabitPattern');
const { addDaysToDateString } = require('../utils/dateUtils');

const TODAY = '2026-11-15';
const ago = (i) => addDaysToDateString(TODAY, -i);
const entry = (i, mood, good = {}, bad = {}) => ({ date: ago(i), mood, good, bad });

/** n days (0..n-1) whose habit flag and mood come from the callbacks. */
const days = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const find = (p, key) => p.findings.find((f) => f.key === key);

test('the thresholds are fixed', () => {
  assert.equal(WINDOW_DAYS, 90);
  assert.equal(MIN_TOTAL_ENTRIES, 14);
  assert.equal(MIN_DAYS_PER_SIDE, 5);
  assert.equal(MIN_DIFFERENCE, 0.5);
  assert.equal(MAX_FINDINGS, 3);
});

test('no entries gives nothing', () => {
  const p = buildMoodHabitPattern([], TODAY);
  assert.equal(p.totalEntries, 0);
  assert.equal(p.ready, false);
  assert.deepEqual(p.findings, []);
  assert.equal(p.minEntries, 14);
  assert.equal(p.minDaysPerSide, 5);
});

test('a habit with a higher mood on the days it was done is found', () => {
  // 20 days: exercise done on even days (mood 4), not done on odd days (mood 3).
  const entries = days(20, (i) => entry(i, i % 2 === 0 ? 4 : 3, { exercise: i % 2 === 0 }));
  const p = buildMoodHabitPattern(entries, TODAY);

  assert.equal(p.ready, true);
  assert.equal(p.findings.length, 1);
  assert.deepEqual(p.findings[0], {
    key: 'exercise',
    kind: 'good',
    done: 10,
    notDone: 10,
    avgMoodDone: 4,
    avgMoodNotDone: 3,
    difference: 1
  });
});

test('a bad habit with a lower mood on the days it happened is found', () => {
  // social happened on 8 days (mood 2), did not on 12 days (mood 4).
  const entries = days(20, (i) => entry(i, i < 8 ? 2 : 4, {}, { social: i < 8 }));
  const f = find(buildMoodHabitPattern(entries, TODAY), 'social');

  assert.equal(f.kind, 'bad');
  assert.equal(f.done, 8);
  assert.equal(f.notDone, 12);
  assert.equal(f.avgMoodDone, 2);
  assert.equal(f.avgMoodNotDone, 4);
  assert.equal(f.difference, -2);
});

test('a good habit with a lower mood on the days it was done is reported as it is', () => {
  const entries = days(20, (i) => entry(i, i % 2 === 0 ? 2 : 4, { reading: i % 2 === 0 }));
  const f = find(buildMoodHabitPattern(entries, TODAY), 'reading');

  assert.equal(f.difference, -2);
});

test('a difference of exactly 0.5 is enough, 0.4 is not', () => {
  // done: 5 fours + 5 threes = 3.5 ; not done: ten threes = 3.0  -> 0.5
  const half = days(20, (i) => entry(i, i < 10 ? (i < 5 ? 4 : 3) : 3, { exercise: i < 10 }));
  assert.equal(find(buildMoodHabitPattern(half, TODAY), 'exercise').difference, 0.5);

  // done: 4 fours + 6 threes = 3.4 ; not done: 3.0 -> 0.4
  const small = days(20, (i) => entry(i, i < 10 ? (i < 4 ? 4 : 3) : 3, { exercise: i < 10 }));
  assert.equal(find(buildMoodHabitPattern(small, TODAY), 'exercise'), undefined);
});

test('a habit needs 5 days on each side', () => {
  // 4 done days against 16 not done.
  const few = days(20, (i) => entry(i, i < 4 ? 5 : 2, { exercise: i < 4 }));
  assert.equal(find(buildMoodHabitPattern(few, TODAY), 'exercise'), undefined);

  // 5 done days against 15 not done is enough.
  const enough = days(20, (i) => entry(i, i < 5 ? 5 : 2, { exercise: i < 5 }));
  assert.ok(find(buildMoodHabitPattern(enough, TODAY), 'exercise'));
});

test('fewer than 14 logged days gives no findings', () => {
  const entries = days(13, (i) => entry(i, i % 2 === 0 ? 5 : 1, { exercise: i % 2 === 0 }));
  const p = buildMoodHabitPattern(entries, TODAY);

  assert.equal(p.totalEntries, 13);
  assert.equal(p.ready, false);
  assert.deepEqual(p.findings, []);
});

test('exactly 14 logged days is enough', () => {
  const entries = days(14, (i) => entry(i, i < 7 ? 5 : 1, { exercise: i < 7 }));
  const p = buildMoodHabitPattern(entries, TODAY);
  assert.equal(p.ready, true);
  assert.ok(find(p, 'exercise'));
});

test('findings are ordered by size and capped at three', () => {
  // Even days: mood 5 when i % 4 === 0, 3 when i % 4 === 2. Odd days: mood 2.
  // exercise, reading, coding, prayer are done on even days (avg 4 vs 2).
  // morning is done only on i % 4 === 0 (mood 5 vs avg 2.333).
  const entries = days(20, (i) => entry(
    i,
    i % 2 === 1 ? 2 : (i % 4 === 0 ? 5 : 3),
    {
      morning: i % 4 === 0,
      exercise: i % 2 === 0,
      reading: i % 2 === 0,
      coding: i % 2 === 0,
      prayer: i % 2 === 0
    }
  ));
  const p = buildMoodHabitPattern(entries, TODAY);

  assert.deepEqual(p.findings.map((f) => f.key), ['morning', 'coding', 'exercise']);
  assert.equal(p.findings[0].difference, 2.7); // 5 - 2.333 = 2.667
  assert.equal(p.findings[1].difference, 2);
});

test('equal differences are ordered good before bad, then by name', () => {
  const entries = days(20, (i) => entry(
    i,
    i % 2 === 0 ? 4 : 2,
    { reading: i % 2 === 0, coding: i % 2 === 0 },
    { social: i % 2 === 1 }
  ));
  const p = buildMoodHabitPattern(entries, TODAY);

  // coding +2, reading +2 (good, alphabetical), then social -2 (bad).
  assert.deepEqual(p.findings.map((f) => f.key), ['coding', 'reading', 'social']);
});

test('the result does not depend on the order of the entries', () => {
  const entries = days(20, (i) => entry(i, i % 2 === 0 ? 4 : 3, { exercise: i % 2 === 0 }));
  assert.deepEqual(
    buildMoodHabitPattern(entries, TODAY),
    buildMoodHabitPattern([...entries].reverse(), TODAY)
  );
});

test('entries outside the 90-day window or in the future are ignored', () => {
  const old = entry(90, 1, { exercise: true });     // 91st day back: outside
  const first = entry(89, 5, { exercise: true });   // 90th day: inside
  const future = { ...entry(0, 5, { exercise: true }), date: '2026-11-16' };
  const p = buildMoodHabitPattern([old, first, future], TODAY);

  assert.equal(p.totalEntries, 1);
});

test('an unusable mood is ignored; 1 and 5 are accepted', () => {
  const p = buildMoodHabitPattern(
    [
      entry(0, 0), entry(1, 6), entry(2, NaN), entry(3, Infinity),
      entry(4, '3'), entry(5, null), entry(6, undefined), entry(7, -1),
      entry(8, 1), entry(9, 5), entry(10, 2.5)
    ],
    TODAY
  );
  assert.equal(p.totalEntries, 3);
});

test('a habit missing from an entry, or not true/false, is skipped', () => {
  const entries = days(20, (i) => entry(
    i,
    i % 2 === 0 ? 4 : 3,
    { exercise: i % 2 === 0 ? true : null, reading: undefined }
  ));
  const p = buildMoodHabitPattern(entries, TODAY);

  // exercise has 10 done days; null is not a usable "not done" day.
  assert.equal(find(p, 'exercise'), undefined);
  assert.equal(find(p, 'reading'), undefined);
});

test('entries with a bad date or shape are ignored', () => {
  const p = buildMoodHabitPattern(
    [null, undefined, 5, 'x', { date: 'banana', mood: 3 }, { date: '2026-13-01', mood: 3 }, { mood: 3 }],
    TODAY
  );
  assert.equal(p.totalEntries, 0);
});

test('non-array input is treated as empty', () => {
  for (const input of [null, undefined, 'x', 5, {}]) {
    assert.equal(buildMoodHabitPattern(input, TODAY).totalEntries, 0);
  }
});

test('averages are rounded to one decimal', () => {
  // done: 5 days at mood 4 plus 1 at mood 3 -> 23/6 = 3.83 ; not done: 14 days at mood 2.
  const entries = days(20, (i) => entry(i, i < 5 ? 4 : i === 5 ? 3 : 2, { exercise: i < 6 }));
  const f = find(buildMoodHabitPattern(entries, TODAY), 'exercise');

  assert.equal(f.avgMoodDone, 3.8);
  assert.equal(f.avgMoodNotDone, 2);
  assert.equal(f.difference, 1.8); // 3.833 - 2 = 1.833
});

test('the input entries are not modified', () => {
  const entries = days(20, (i) => entry(i, i % 2 === 0 ? 4 : 3, { exercise: i % 2 === 0 }));
  const copy = JSON.parse(JSON.stringify(entries));
  buildMoodHabitPattern(entries, TODAY);
  assert.deepEqual(entries, copy);
});

// ── Schedules ─────────────────────────────────────────
// Four full weeks, Monday 2026-10-19 to Sunday 2026-11-15 (28 days).
// Exercise is scheduled Mon/Wed/Fri: 12 expected days, 16 rest days.
// Expected days: 6 done (mood 4) and 6 skipped (mood 3). Rest days: not done, mood 1.

const MWF = [{ from: '2026-01-01', schedule: { type: 'weekdays', days: [1, 3, 5] } }];

function scheduledWeeks() {
  const out = [];
  let expectedIndex = 0;
  for (let i = 0; i < 28; i += 1) {
    const date = ago(i);
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay(); // Sun 0
    const expected = [1, 3, 5].includes(weekday);
    if (expected) {
      const done = expectedIndex % 2 === 0;
      expectedIndex += 1;
      out.push({ date, mood: done ? 4 : 3, good: { exercise: done }, bad: {} });
    } else {
      out.push({ date, mood: 1, good: { exercise: false }, bad: {} });
    }
  }
  return out;
}

test('a weekday habit is compared only on the days it was expected', () => {
  const p = buildMoodHabitPattern(scheduledWeeks(), TODAY, { schedules: { exercise: MWF } });
  const f = find(p, 'exercise');

  assert.equal(f.done, 6);
  assert.equal(f.notDone, 6);   // rest days are not "not done"
  assert.equal(f.avgMoodDone, 4);
  assert.equal(f.avgMoodNotDone, 3);
  assert.equal(f.difference, 1);
});

test('without a schedule every day counts, so rest days pull the "not done" mood down', () => {
  const f = find(buildMoodHabitPattern(scheduledWeeks(), TODAY), 'exercise');

  assert.equal(f.done, 6);
  assert.equal(f.notDone, 22);
  assert.ok(f.difference > 2);
});

test('a weekly-target habit is compared on every day', () => {
  const weekly = [{ from: '2026-01-01', schedule: { type: 'weekly_target', target: 3 } }];
  const f = find(buildMoodHabitPattern(scheduledWeeks(), TODAY, { schedules: { exercise: weekly } }), 'exercise');

  assert.equal(f.notDone, 22);
});

test('a daily schedule history changes nothing', () => {
  const daily = [{ from: '2026-01-01', schedule: { type: 'daily' } }];
  assert.deepEqual(
    buildMoodHabitPattern(scheduledWeeks(), TODAY, { schedules: { exercise: daily } }),
    buildMoodHabitPattern(scheduledWeeks(), TODAY)
  );
});

test('a schedule that starts later only applies from its start date', () => {
  // The weekday schedule starts on 2026-11-02: before that every day counts.
  const later = [{ from: '2026-11-02', schedule: { type: 'weekdays', days: [1, 3, 5] } }];
  const withLater = find(buildMoodHabitPattern(scheduledWeeks(), TODAY, { schedules: { exercise: later } }), 'exercise');
  const never = find(buildMoodHabitPattern(scheduledWeeks(), TODAY), 'exercise');

  assert.ok(withLater.notDone < never.notDone);
  assert.ok(withLater.notDone > 6);
});

test('a schedule on one habit never affects another habit', () => {
  const entries = scheduledWeeks().map((e) => ({ ...e, good: { ...e.good, reading: e.good.exercise } }));
  const p = buildMoodHabitPattern(entries, TODAY, { schedules: { exercise: MWF } });

  assert.equal(find(p, 'exercise').notDone, 6);
  assert.equal(find(p, 'reading').notDone, 22);
});

test('a schedule is never applied to a bad habit', () => {
  const entries = days(20, (i) => entry(i, i % 2 === 0 ? 2 : 4, {}, { social: i % 2 === 0 }));
  const p = buildMoodHabitPattern(entries, TODAY, { schedules: { social: MWF } });

  assert.equal(find(p, 'social').done, 10);
  assert.equal(find(p, 'social').notDone, 10);
});

test('unreadable schedule data falls back to counting every day', () => {
  const entries = scheduledWeeks();
  const base = buildMoodHabitPattern(entries, TODAY);

  for (const bad of ['x', 5, {}, null, [null], [{}]]) {
    assert.deepEqual(
      buildMoodHabitPattern(entries, TODAY, { schedules: { exercise: bad } }),
      base
    );
  }
});