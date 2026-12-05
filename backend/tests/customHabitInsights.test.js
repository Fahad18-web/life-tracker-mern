'use strict';

/**
 * Today = Sunday 2026-11-15. ago(i) = i days before today.
 * Current window = ago(0)..ago(29); previous window = ago(30)..ago(59).
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  buildCustomHabitInsights,
  WINDOW_DAYS,
  WEEKDAY_WINDOW_DAYS,
  MIN_LOGGED,
  MIN_LOGGED_FOR_WEEKDAY,
  MIN_PER_WEEKDAY,
  MIN_WEEKDAY_SPREAD,
  MIN_TREND_CHANGE,
  MAX_HABITS
} = require('../utils/customHabitInsights');
const { addDaysToDateString } = require('../utils/dateUtils');

const TODAY = '2026-11-15';
const ago = (i) => addDaysToDateString(TODAY, -i);
const item = (id, completed, over = {}) => ({
  habitId: id, name: `Habit ${id}`, emoji: '📚', type: 'good', completed, ...over
});
const entry = (i, ...customHabits) => ({ date: ago(i), customHabits });
const days = (from, to, make) =>
  Array.from({ length: to - from + 1 }, (_, k) => make(from + k));
const only = (result, key) => result.habits.find((h) => h.key === key);

test('the thresholds are fixed', () => {
  assert.equal(WINDOW_DAYS, 30);
  assert.equal(WEEKDAY_WINDOW_DAYS, 90);
  assert.equal(MIN_LOGGED, 7);
  assert.equal(MIN_LOGGED_FOR_WEEKDAY, 14);
  assert.equal(MIN_PER_WEEKDAY, 3);
  assert.equal(MIN_WEEKDAY_SPREAD, 25);
  assert.equal(MIN_TREND_CHANGE, 10);
  assert.equal(MAX_HABITS, 10);
});

test('no entries, bad input and entries without custom habits give nothing', () => {
  assert.deepEqual(buildCustomHabitInsights([], TODAY).habits, []);
  assert.deepEqual(buildCustomHabitInsights(undefined, TODAY).habits, []);
  assert.deepEqual(buildCustomHabitInsights([null, {}, { date: 'x' }, { date: ago(1) }], TODAY).habits, []);
  assert.deepEqual(buildCustomHabitInsights([{ date: ago(1), customHabits: [] }], TODAY).habits, []);
});

test('a habit with enough days gets a rate (3 of 10 -> 30%)', () => {
  const entries = days(0, 9, (i) => entry(i, item('a', i < 3)));
  const h = only(buildCustomHabitInsights(entries, TODAY), 'a');
  assert.equal(h.logged, 10);
  assert.equal(h.done, 3);
  assert.equal(h.ready, true);
  assert.equal(h.rate, 30);
  assert.equal(h.name, 'Habit a');
  assert.equal(h.emoji, '📚');
});

test('fewer than 7 days has counts but no rate', () => {
  const entries = days(0, 5, (i) => entry(i, item('a', true)));
  const h = only(buildCustomHabitInsights(entries, TODAY), 'a');
  assert.equal(h.logged, 6);
  assert.equal(h.ready, false);
  assert.equal(h.rate, null);
  const exactly7 = days(0, 6, (i) => entry(i, item('a', true)));
  assert.equal(only(buildCustomHabitInsights(exactly7, TODAY), 'a').rate, 100);
});

test('a day with no entry is not a miss; a day without the habit is skipped', () => {
  // 7 entries, every other day: 7 logged days, all done.
  const spaced = days(0, 6, (i) => entry(i * 2, item('a', true)));
  assert.equal(only(buildCustomHabitInsights(spaced, TODAY), 'a').rate, 100);
  const withGaps = [...spaced, entry(1, item('other', true))];
  const h = only(buildCustomHabitInsights(withGaps, TODAY), 'a');
  assert.equal(h.logged, 7);
});

test('window edges: ago(29) is current, ago(30) is previous, ago(60) is out', () => {
  const entries = [
    entry(29, item('a', true)),
    entry(30, item('a', true)),
    entry(60, item('a', true)),
    entry(-1, item('a', true)) // tomorrow
  ];
  const h = only(buildCustomHabitInsights(entries, TODAY), 'a');
  assert.equal(h.logged, 1);
  // ago(60) belongs to the 90-day weekday window only, never to a rate.
  const edge = days(0, 6, (i) => entry(60 + i, item('b', true)));
  const b = only(buildCustomHabitInsights(edge, TODAY), 'b');
  assert.equal(b.logged, 0);
  assert.equal(b.rate, null);
});

test('trend compares with the previous 30 days', () => {
  const up = [
    ...days(0, 9, (i) => entry(i, item('a', i < 8))), // 80%
    ...days(30, 39, (i) => entry(i, item('a', i < 35))) // 50%
  ];
  const h = only(buildCustomHabitInsights(up, TODAY), 'a');
  assert.equal(h.rate, 80);
  assert.equal(h.change, 30);
  assert.equal(h.direction, 'better');

  const down = [
    ...days(0, 9, (i) => entry(i, item('a', i < 5))), // 50%
    ...days(30, 39, (i) => entry(i, item('a', i < 38))) // 80%
  ];
  const d = only(buildCustomHabitInsights(down, TODAY), 'a');
  assert.equal(d.change, -30);
  assert.equal(d.direction, 'worse');
});

test('a change under 10 points is steady; exactly 10 is not', () => {
  const make = (prevDone) => [
    ...days(0, 9, (i) => entry(i, item('a', i < 5))), // 50%
    ...days(30, 39, (i) => entry(i, item('a', i - 30 < prevDone)))
  ];
  assert.equal(only(buildCustomHabitInsights(make(4), TODAY), 'a').direction, 'better'); // +10
  assert.equal(only(buildCustomHabitInsights(make(5), TODAY), 'a').direction, 'steady'); // 0
  const eleven = make(3); // 50% vs 30% -> +20
  assert.equal(only(buildCustomHabitInsights(eleven, TODAY), 'a').change, 20);
});

test('no trend when the previous window is too small', () => {
  const entries = [
    ...days(0, 9, (i) => entry(i, item('a', true))),
    ...days(30, 35, (i) => entry(i, item('a', false))) // only 6 days
  ];
  const h = only(buildCustomHabitInsights(entries, TODAY), 'a');
  assert.equal(h.change, null);
  assert.equal(h.direction, null);
});

test('for a bad habit a lower rate is better', () => {
  const entries = [
    ...days(0, 9, (i) => entry(i, item('s', i < 2, { type: 'bad' }))), // 20%
    ...days(30, 39, (i) => entry(i, item('s', i < 36, { type: 'bad' }))) // 60%
  ];
  const h = only(buildCustomHabitInsights(entries, TODAY), 's');
  assert.equal(h.type, 'bad');
  assert.equal(h.rate, 20);
  assert.equal(h.change, -40);
  assert.equal(h.direction, 'better');
});

test('a weekday schedule counts only expected days', () => {
  // Mon/Wed/Fri habit; 14 straight days ending Sunday 15 Nov.
  const versions = [{ from: '2026-01-01', schedule: { type: 'weekdays', days: [1, 3, 5] } }];
  const entries = days(0, 27, (i) => entry(i, item('a', true)));
  const h = only(buildCustomHabitInsights(entries, TODAY, { schedules: { a: versions } }), 'a');
  assert.equal(h.logged, 12); // 3 per week x 4 weeks
  assert.equal(h.rate, 100);
  assert.equal(h.scheduleType, 'weekdays');
});

test('a weekday habit missed on an expected day counts as a miss', () => {
  const versions = [{ from: '2026-01-01', schedule: { type: 'weekdays', days: [1, 3, 5] } }];
  // 28 days = 4 full weeks = 12 expected days; Friday 13 Nov is missed.
  const entries = days(0, 27, (i) => {
    const miss = i === 2; // Friday 13 Nov
    return entry(i, item('a', !miss));
  });
  const h = only(buildCustomHabitInsights(entries, TODAY, { schedules: { a: versions } }), 'a');
  assert.equal(h.logged, 12);
  assert.equal(h.done, 11);
  assert.equal(h.rate, 92);
});

test('the schedule in force on each date is used (history)', () => {
  const versions = [
    { from: '2026-01-01', schedule: { type: 'daily' } },
    { from: '2026-11-09', schedule: { type: 'weekdays', days: [1] } }
  ];
  // 9..15 Nov is weekdays [Mon]; 2..8 Nov was daily.
  const entries = days(0, 13, (i) => entry(i, item('a', true)));
  const h = only(buildCustomHabitInsights(entries, TODAY, { schedules: { a: versions } }), 'a');
  assert.equal(h.logged, 7 + 1); // 7 daily days + Monday 9 Nov
});

test('a weekly-target habit gets counts but no daily rate or weekday', () => {
  const versions = [{ from: '2026-01-01', schedule: { type: 'weekly_target', target: 3 } }];
  const entries = days(0, 29, (i) => entry(i, item('a', i % 2 === 0)));
  const h = only(buildCustomHabitInsights(entries, TODAY, { schedules: { a: versions } }), 'a');
  assert.equal(h.scheduleType, 'weekly_target');
  assert.equal(h.logged, 30);
  assert.equal(h.done, 15);
  assert.equal(h.ready, false);
  assert.equal(h.rate, null);
  assert.equal(h.bestWeekday, null);
  assert.equal(h.direction, null);
});

test('a bad habit ignores any schedule', () => {
  const versions = [{ from: '2026-01-01', schedule: { type: 'weekdays', days: [1] } }];
  const entries = days(0, 9, (i) => entry(i, item('a', true, { type: 'bad' })));
  const h = only(buildCustomHabitInsights(entries, TODAY, { schedules: { a: versions } }), 'a');
  assert.equal(h.logged, 10);
  assert.equal(h.scheduleType, 'daily');
});

test('best and hardest weekday need history and a clear gap', () => {
  // 63 days (9 weeks): done on Mondays only -> Monday 100%, other days 0%.
  const entries = days(0, 62, (i) => entry(i, item('a', new Date(ago(i) + 'T00:00:00Z').getUTCDay() === 1)));
  const h = only(buildCustomHabitInsights(entries, TODAY), 'a');
  assert.equal(h.bestWeekday.isoWeekday, 1);
  assert.equal(h.bestWeekday.rate, 100);
  assert.equal(h.bestWeekday.logged, 9);
  assert.equal(h.hardestWeekday.rate, 0);
  // Ties on the hardest end go to the earlier weekday (Tuesday = 2).
  assert.equal(h.hardestWeekday.isoWeekday, 2);
});

test('weekday: tie at the best end goes to the earlier weekday', () => {
  // 63 days: done on Tue and Thu, not on other days.
  const done = (i) => [2, 4].includes(new Date(ago(i) + 'T00:00:00Z').getUTCDay());
  const entries = days(0, 62, (i) => entry(i, item('a', done(i))));
  const h = only(buildCustomHabitInsights(entries, TODAY), 'a');
  assert.equal(h.bestWeekday.isoWeekday, 2);
  assert.equal(h.bestWeekday.rate, 100);
});

test('weekday: a small gap shows nothing', () => {
  // done 7 of 9 on Monday (78%), 5 of 9 elsewhere... build via counts below.
  const entries = days(0, 62, (i) => entry(i, item('a', i % 5 !== 0)));
  const h = only(buildCustomHabitInsights(entries, TODAY), 'a');
  assert.equal(h.bestWeekday, null);
  assert.equal(h.hardestWeekday, null);
});

test('weekday: under 14 logged days shows nothing', () => {
  const entries = days(0, 12, (i) => entry(i, item('a', new Date(ago(i) + 'T00:00:00Z').getUTCDay() === 1)));
  const h = only(buildCustomHabitInsights(entries, TODAY), 'a');
  assert.equal(h.bestWeekday, null);
});

test('weekday: a weekday with under 3 days is ignored', () => {
  // 14 days, 2 of each weekday: no weekday reaches 3.
  const entries = days(0, 13, (i) => entry(i, item('a', new Date(ago(i) + 'T00:00:00Z').getUTCDay() === 1)));
  assert.equal(only(buildCustomHabitInsights(entries, TODAY), 'a').bestWeekday, null);
});

test('for a bad habit the best weekday is the one with the lowest rate', () => {
  // Bad habit happens only on Fridays (JS day 5).
  const entries = days(0, 62, (i) =>
    entry(i, item('s', new Date(ago(i) + 'T00:00:00Z').getUTCDay() === 5, { type: 'bad' })));
  const h = only(buildCustomHabitInsights(entries, TODAY), 's');
  assert.equal(h.hardestWeekday.isoWeekday, 5);
  assert.equal(h.hardestWeekday.rate, 100);
  assert.equal(h.bestWeekday.rate, 0);
  assert.equal(h.bestWeekday.isoWeekday, 1); // earliest of the zero days
});

test('a habit twice in one entry counts the day once', () => {
  const entries = days(0, 6, (i) => entry(i, item('a', true), item('a', false)));
  const h = only(buildCustomHabitInsights(entries, TODAY), 'a');
  assert.equal(h.logged, 7);
  assert.equal(h.done, 7);
});

test('a habit without an id is keyed by name', () => {
  const entries = days(0, 6, (i) => entry(i, { name: 'Walk', type: 'good', completed: true }));
  const result = buildCustomHabitInsights(entries, TODAY);
  assert.equal(result.habits[0].key, 'Walk');
  assert.equal(result.habits[0].emoji, '⭐');
});

test('invalid items are ignored', () => {
  const entries = days(0, 6, (i) => entry(i,
    item('a', true),
    item('b', 'yes'),
    item('c', true, { type: 'neutral' }),
    item('d', true, { name: '' }),
    null));
  const result = buildCustomHabitInsights(entries, TODAY);
  assert.deepEqual(result.habits.map((h) => h.key), ['a']);
});

test('the newest entry decides name and emoji', () => {
  const entries = [
    entry(10, item('a', true, { name: 'Old', emoji: '🅾️' })),
    entry(1, item('a', true, { name: 'New', emoji: '🆕' }))
  ];
  const h = only(buildCustomHabitInsights(entries, TODAY), 'a');
  assert.equal(h.name, 'New');
  assert.equal(h.emoji, '🆕');
  const reversed = buildCustomHabitInsights([...entries].reverse(), TODAY);
  assert.equal(only(reversed, 'a').name, 'New');
});

test('ordering: good first, then most logged, then name; capped at 10', () => {
  const many = [];
  for (let n = 0; n < 12; n += 1) {
    many.push(item(`g${String(n).padStart(2, '0')}`, true));
  }
  const entries = [entry(0, ...many, item('bad1', true, { type: 'bad' }))];
  const result = buildCustomHabitInsights(entries, TODAY);
  assert.equal(result.habits.length, 10);
  assert.ok(result.habits.every((h) => h.type === 'good'));
  assert.equal(result.habits[0].key, 'g00');

  const mixed = [
    ...days(0, 2, (i) => entry(i, item('x', true, { type: 'bad' }), item('b', true), item('a', true))),
    entry(3, item('c', true))
  ];
  assert.deepEqual(
    buildCustomHabitInsights(mixed, TODAY).habits.map((h) => h.key),
    ['a', 'b', 'c', 'x']
  );
});

test('the result carries the window settings', () => {
  const r = buildCustomHabitInsights([], TODAY);
  assert.equal(r.windowDays, 30);
  assert.equal(r.minLogged, 7);
});

test('weekday: a gap of exactly 25 points is enough', () => {
  // 28 days (4 of each weekday). Monday always done; every other weekday has
  // exactly one miss (in the last 7 days) -> Monday 100%, the rest 75%.
  const entries = days(0, 27, (i) =>
    entry(i, item('a', new Date(ago(i) + 'T00:00:00Z').getUTCDay() === 1 || i >= 7)));
  const h = only(buildCustomHabitInsights(entries, TODAY), 'a');
  assert.equal(h.bestWeekday.isoWeekday, 1);
  assert.equal(h.bestWeekday.rate, 100);
  assert.equal(h.hardestWeekday.rate, 75);
  assert.equal(h.hardestWeekday.isoWeekday, 2);
});