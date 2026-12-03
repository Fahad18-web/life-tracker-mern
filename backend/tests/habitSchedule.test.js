'use strict';

/**
 * Habit scheduling engine: golden tests.
 *
 * Calendar used (all values worked out by hand):
 *   2026-03-02 Mon ... 2026-03-08 Sun   (previous week)
 *   2026-03-09 Mon  10 Tue  11 Wed  12 Thu  13 Fri  14 Sat  15 Sun
 *   2026-03-16 Mon                        (next week)
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  SCHEDULE_TYPES,
  DAILY_SCHEDULE,
  MAX_SCHEDULE_VERSIONS,
  getIsoWeekday,
  normalizeSchedule,
  getScheduleForDate,
  describeSchedule,
  addScheduleVersion,
  getEffectiveFromDate,
  isExpectedOnDate,
  classifyDate,
  evaluateWeeklyTarget,
  summarizeRange,
  calcScheduledStreak
} = require('../utils/habitSchedule');

const MON = '2026-03-09';
const TUE = '2026-03-10';
const WED = '2026-03-11';
const THU = '2026-03-12';
const FRI = '2026-03-13';
const SAT = '2026-03-14';
const SUN = '2026-03-15';
const NEXT_MON = '2026-03-16';

const weekdays = (...days) => ({ type: 'weekdays', days });
const weekly = (target) => ({ type: 'weekly_target', target });
const v = (from, schedule) => ({ from, schedule });

const isBadRequest = (err) => err.statusCode === 400;

// ── Weekday numbering ─────────────────────────────────

test('ISO weekdays run from 1 (Monday) to 7 (Sunday)', () => {
  assert.equal(getIsoWeekday(MON), 1);
  assert.equal(getIsoWeekday(TUE), 2);
  assert.equal(getIsoWeekday(WED), 3);
  assert.equal(getIsoWeekday(THU), 4);
  assert.equal(getIsoWeekday(FRI), 5);
  assert.equal(getIsoWeekday(SAT), 6);
  assert.equal(getIsoWeekday(SUN), 7);
});

test('weekday numbering is right on a leap day and a year boundary', () => {
  assert.equal(getIsoWeekday('2024-02-29'), 4); // Thursday
  assert.equal(getIsoWeekday('2025-12-31'), 3); // Wednesday
  assert.equal(getIsoWeekday('2026-01-01'), 4); // Thursday
});

// ── Validation ────────────────────────────────────────

test('a daily schedule is accepted', () => {
  assert.deepEqual(normalizeSchedule({ type: 'daily' }), { type: 'daily' });
});

test('selected weekdays are accepted and returned sorted', () => {
  assert.deepEqual(
    normalizeSchedule({ type: 'weekdays', days: [5, 1, 3] }),
    { type: 'weekdays', days: [1, 3, 5] }
  );
});

test('all seven weekdays are accepted', () => {
  assert.deepEqual(
    normalizeSchedule(weekdays(7, 6, 5, 4, 3, 2, 1)).days,
    [1, 2, 3, 4, 5, 6, 7]
  );
});

test('weekly targets from 1 to 7 are accepted', () => {
  for (let target = 1; target <= 7; target += 1) {
    assert.deepEqual(normalizeSchedule(weekly(target)), weekly(target));
  }
});

test('validation does not modify its input', () => {
  const input = { type: 'weekdays', days: [5, 1] };
  normalizeSchedule(input);
  assert.deepEqual(input, { type: 'weekdays', days: [5, 1] });
});

for (const [label, input] of [
  ['null', null],
  ['undefined', undefined],
  ['a string', 'daily'],
  ['a number', 7],
  ['an array', [{ type: 'daily' }]],
  ['a class instance', new (class Schedule { constructor() { this.type = 'daily'; } })()],
  ['an empty object', {}],
  ['a missing type', { days: [1] }],
  ['an unknown type', { type: 'monthly' }],
  ['a type with different case', { type: 'Daily' }],
  ['a non-string type', { type: ['daily'] }],
  ['a prototype-named type', { type: 'constructor' }],
  ['a __proto__ type', { type: '__proto__' }],
  ['a toString type', { type: 'toString' }],
  ['an empty weekday list', weekdays()],
  ['a missing weekday list', { type: 'weekdays' }],
  ['a non-array weekday list', { type: 'weekdays', days: '1,3' }],
  ['an object weekday list', { type: 'weekdays', days: { 0: 1 } }],
  ['weekday 0', weekdays(0, 1)],
  ['weekday 8', weekdays(8)],
  ['a negative weekday', weekdays(-1)],
  ['a fractional weekday', weekdays(1.5)],
  ['a string weekday', weekdays('1')],
  ['a NaN weekday', weekdays(NaN)],
  ['a null weekday', weekdays(null)],
  ['duplicate weekdays', weekdays(1, 1)],
  ['more than seven weekdays', weekdays(1, 2, 3, 4, 5, 6, 7, 1)],
  ['a missing target', { type: 'weekly_target' }],
  ['target 0', weekly(0)],
  ['target 8', weekly(8)],
  ['a negative target', weekly(-3)],
  ['a fractional target', weekly(2.5)],
  ['a string target', weekly('3')],
  ['a NaN target', weekly(NaN)],
  ['an Infinity target', weekly(Infinity)],
  ['a null target', weekly(null)],
  ['days on a daily schedule', { type: 'daily', days: [1] }],
  ['a target on a daily schedule', { type: 'daily', target: 3 }],
  ['a target on a weekdays schedule', { type: 'weekdays', days: [1], target: 3 }],
  ['days on a weekly-target schedule', { type: 'weekly_target', target: 3, days: [1] }],
  ['an injected operator', { type: 'daily', $where: 'true' }],
  ['a protected field', { type: 'daily', userId: 'someone-else' }]
]) {
  test(`invalid schedule is rejected: ${label}`, () => {
    assert.throws(() => normalizeSchedule(input), isBadRequest);
  });
}

// ── Which schedule applies on which date ──────────────

test('a legacy habit with no schedule history is daily', () => {
  assert.deepEqual(getScheduleForDate(undefined, MON), DAILY_SCHEDULE);
  assert.deepEqual(getScheduleForDate(null, MON), DAILY_SCHEDULE);
  assert.deepEqual(getScheduleForDate([], MON), DAILY_SCHEDULE);
});

test('dates before the first schedule keep the legacy daily behaviour', () => {
  const versions = [v(WED, weekdays(1))];
  assert.deepEqual(getScheduleForDate(versions, TUE), DAILY_SCHEDULE);
});

test('a schedule applies from its effective date onwards', () => {
  const versions = [v(WED, weekdays(1))];
  assert.deepEqual(getScheduleForDate(versions, WED), weekdays(1));
  assert.deepEqual(getScheduleForDate(versions, SUN), weekdays(1));
});

test('the latest applicable version wins, whatever the array order', () => {
  const versions = [v(FRI, weekly(2)), v(MON, weekdays(1, 2)), v(WED, weekdays(3))];
  assert.deepEqual(getScheduleForDate(versions, TUE), weekdays(1, 2));
  assert.deepEqual(getScheduleForDate(versions, THU), weekdays(3));
  assert.deepEqual(getScheduleForDate(versions, SAT), weekly(2));
});

test('unreadable history entries are ignored and fall back to daily', () => {
  const versions = [
    null,
    { from: 'banana', schedule: weekdays(1) },
    { from: MON, schedule: { type: 'weekdays', days: [] } }
  ];
  assert.deepEqual(getScheduleForDate(versions, SUN), DAILY_SCHEDULE);
});

// ── Describing a schedule for clients ─────────────────

test('describing a habit with no history gives daily and no planned change', () => {
  const expected = { schedule: { type: 'daily' }, upcomingSchedule: null };
  assert.deepEqual(describeSchedule(undefined, WED), expected);
  assert.deepEqual(describeSchedule([], WED), expected);
  assert.deepEqual(describeSchedule(null, WED), expected);
});

test('describing returns the schedule in force today', () => {
  const result = describeSchedule([v(MON, weekdays(1, 3))], WED);
  assert.deepEqual(result, { schedule: weekdays(1, 3), upcomingSchedule: null });
});

test('a version starting today is current, not upcoming', () => {
  const result = describeSchedule([v(MON, weekdays(1)), v(WED, weekdays(2))], WED);
  assert.deepEqual(result.schedule, weekdays(2));
  assert.equal(result.upcomingSchedule, null);
});

test('a version starting later is reported as the planned change', () => {
  const result = describeSchedule([v(MON, weekdays(1)), v(NEXT_MON, weekly(3))], WED);
  assert.deepEqual(result.schedule, weekdays(1));
  assert.deepEqual(result.upcomingSchedule, { from: NEXT_MON, schedule: weekly(3) });
});

test('with several planned changes the earliest one is reported', () => {
  const result = describeSchedule(
    [v('2026-03-30', weekly(5)), v(NEXT_MON, weekly(3))], WED
  );
  assert.deepEqual(result.upcomingSchedule, { from: NEXT_MON, schedule: weekly(3) });
});

test('describing ignores unreadable history entries', () => {
  const result = describeSchedule(
    [null, { from: 'banana', schedule: weekdays(1) }, { from: NEXT_MON, schedule: { type: 'x' } }],
    WED
  );
  assert.equal(result.schedule.type, 'daily');
});

// ── Recording a change ────────────────────────────────

test('the first change creates one version', () => {
  assert.deepEqual(
    addScheduleVersion(undefined, weekdays(1, 3), WED),
    [v(WED, weekdays(1, 3))]
  );
});

test('a later change keeps the earlier version intact', () => {
  const first = addScheduleVersion([], weekdays(1), MON);
  const second = addScheduleVersion(first, weekly(3), NEXT_MON);
  assert.deepEqual(second, [v(MON, weekdays(1)), v(NEXT_MON, weekly(3))]);
});

test('a change cannot start before the current schedule', () => {
  const versions = [v(WED, weekdays(1))];
  assert.throws(() => addScheduleVersion(versions, weekdays(2), TUE), isBadRequest);
});

test('saving the schedule already in force changes nothing', () => {
  const versions = [v(MON, weekdays(1, 3))];
  assert.deepEqual(addScheduleVersion(versions, weekdays(3, 1), WED), versions);
});

test('saving daily on a habit that has no history changes nothing', () => {
  assert.deepEqual(addScheduleVersion(undefined, { type: 'daily' }, MON), []);
});

test('editing again on the same day replaces that day, not history', () => {
  const versions = [v(MON, weekdays(1)), v(WED, weekdays(3))];
  assert.deepEqual(
    addScheduleVersion(versions, weekdays(5), WED),
    [v(MON, weekdays(1)), v(WED, weekdays(5))]
  );
});

test('recording a change does not modify the array it was given', () => {
  const versions = [v(MON, weekdays(1))];
  const snapshot = JSON.parse(JSON.stringify(versions));
  addScheduleVersion(versions, weekdays(2), WED);
  assert.deepEqual(versions, snapshot);
});

test('an invalid schedule or effective date is rejected', () => {
  assert.throws(() => addScheduleVersion([], weekdays(), MON), isBadRequest);
  assert.throws(() => addScheduleVersion([], weekdays(1), 'banana'), isBadRequest);
  assert.throws(() => addScheduleVersion([], weekdays(1), '2026-02-30'), isBadRequest);
  assert.throws(() => addScheduleVersion([], weekdays(1), undefined), isBadRequest);
});

test('history is capped and the newest versions are kept', () => {
  let versions = [];
  let date = '2025-01-01';
  const { addDaysToDateString } = require('../utils/dateUtils');
  for (let i = 0; i < MAX_SCHEDULE_VERSIONS + 5; i += 1) {
    versions = addScheduleVersion(versions, i % 2 ? weekdays(1) : weekdays(2), date);
    date = addDaysToDateString(date, 1);
  }
  assert.equal(versions.length, MAX_SCHEDULE_VERSIONS);
  assert.equal(versions[versions.length - 1].from, addDaysToDateString('2025-01-01', MAX_SCHEDULE_VERSIONS + 4));
});

// ── When a change takes effect ────────────────────────

test('daily -> weekdays starts today', () => {
  assert.equal(getEffectiveFromDate([], weekdays(1), WED), WED);
});

test('weekdays -> daily starts today', () => {
  assert.equal(getEffectiveFromDate([v(MON, weekdays(1))], { type: 'daily' }, WED), WED);
});

test('moving to a weekly target starts next Monday', () => {
  assert.equal(getEffectiveFromDate([], weekly(3), WED), NEXT_MON);
});

test('moving to a weekly target on a Monday still starts next Monday', () => {
  assert.equal(getEffectiveFromDate([], weekly(3), MON), NEXT_MON);
});

test('moving away from a weekly target starts next Monday', () => {
  assert.equal(
    getEffectiveFromDate([v(MON, weekly(3))], { type: 'daily' }, THU),
    NEXT_MON
  );
});

test('changing the target of a weekly habit starts next Monday', () => {
  assert.equal(
    getEffectiveFromDate([v(MON, weekly(3))], weekly(4), SUN),
    NEXT_MON
  );
});

test('an invalid schedule is rejected before the effective date is computed', () => {
  assert.throws(() => getEffectiveFromDate([], weekly(99), WED), isBadRequest);
});

// ── Expected days ─────────────────────────────────────

test('a daily habit is expected on every day of the week', () => {
  for (const day of [MON, TUE, WED, THU, FRI, SAT, SUN]) {
    assert.equal(isExpectedOnDate(DAILY_SCHEDULE, day), true);
  }
});

test('a weekday habit is expected only on its selected weekdays', () => {
  const schedule = weekdays(1, 3, 5);
  assert.deepEqual(
    [MON, TUE, WED, THU, FRI, SAT, SUN].map((d) => isExpectedOnDate(schedule, d)),
    [true, false, true, false, true, false, false]
  );
});

test('Sunday is weekday 7, not 0', () => {
  assert.equal(isExpectedOnDate(weekdays(7), SUN), true);
  assert.equal(isExpectedOnDate(weekdays(7), MON), false);
  assert.equal(isExpectedOnDate(weekdays(0 + 1), SUN), false);
});

test('a weekly-target habit is never expected on a particular day', () => {
  for (const day of [MON, TUE, WED, THU, FRI, SAT, SUN]) {
    assert.equal(isExpectedOnDate(weekly(3), day), false);
  }
});

// ── Day classification ────────────────────────────────

const classify = (schedule, date, today, completed = false) =>
  classifyDate({ schedule, date, today, completed });

test('day classification for a daily habit', () => {
  assert.equal(classify(DAILY_SCHEDULE, MON, WED, true), 'completed');
  assert.equal(classify(DAILY_SCHEDULE, MON, WED, false), 'missed');
  assert.equal(classify(DAILY_SCHEDULE, WED, WED, false), 'pending');
  assert.equal(classify(DAILY_SCHEDULE, WED, WED, true), 'completed');
});

test('future days are never missed', () => {
  assert.equal(classify(DAILY_SCHEDULE, THU, WED, false), 'future');
  assert.equal(classify(weekdays(4), THU, WED, false), 'future');
  assert.equal(classify(weekly(3), THU, WED, false), 'future');
});

test('unselected weekdays are not missed', () => {
  assert.equal(classify(weekdays(1, 3), TUE, SUN, false), 'not_scheduled');
  assert.equal(classify(weekdays(1, 3), WED, SUN, false), 'missed');
});

test('doing a habit on an unselected day is a bonus, not a completion', () => {
  assert.equal(classify(weekdays(1, 3), TUE, SUN, true), 'bonus');
});

test('weekly-target days are flexible, never missed', () => {
  assert.equal(classify(weekly(3), MON, SUN, false), 'flexible');
  assert.equal(classify(weekly(3), MON, SUN, true), 'completed');
});

// ── Weekly target ─────────────────────────────────────

const week = (completedDates, today, target = 3) =>
  evaluateWeeklyTarget({ target, completedDates, weekStart: MON, today });

test('a target of three is met after three completions', () => {
  const result = week([MON, WED, FRI], FRI);
  assert.equal(result.completed, 3);
  assert.equal(result.met, true);
  assert.equal(result.status, 'met');
  assert.equal(result.remaining, 0);
});

test('two of three is not yet met', () => {
  const result = week([MON, WED], THU);
  assert.equal(result.completed, 2);
  assert.equal(result.met, false);
  assert.equal(result.remaining, 1);
  assert.equal(result.status, 'open');
});

test('duplicate logs on the same day count once', () => {
  const result = week([MON, MON, MON, MON], WED);
  assert.equal(result.completed, 1);
  assert.equal(result.met, false);
});

test('logs outside the week do not count', () => {
  const result = week(['2026-03-08', NEXT_MON, MON], SUN);
  assert.equal(result.completed, 1);
});

test('days after today never count', () => {
  const result = week([MON, FRI, SAT], TUE);
  assert.equal(result.completed, 1);
});

test('invalid dates in the data are ignored', () => {
  const result = week([MON, 'banana', null, 20260310, '2026-02-30'], WED);
  assert.equal(result.completed, 1);
});

test('Monday and Sunday both belong to the week', () => {
  assert.equal(week([MON], SUN).completed, 1);
  assert.equal(week([SUN], SUN).completed, 1);
});

test('a missed weekly target is only reported once the week is over', () => {
  assert.equal(week([MON], SUN).status, 'open');
  assert.equal(week([MON], NEXT_MON).status, 'missed');
});

test('a target that can still be reached is reported as reachable', () => {
  assert.equal(week([MON], SAT).canStillMeet, true);   // Sat + Sun = 2 more -> 3
  assert.equal(week([MON], SUN).canStillMeet, false);  // only Sun left -> 2
});

test('today counts as an opportunity only until it is completed', () => {
  assert.equal(week([MON, TUE], SUN).canStillMeet, true);   // Sun open -> 3
  assert.equal(week([MON, TUE, SUN], SUN).met, true);
});

test('a week that has not started is reported as future', () => {
  const result = evaluateWeeklyTarget({
    target: 3, completedDates: [], weekStart: NEXT_MON, today: SUN
  });
  assert.equal(result.status, 'future');
  assert.equal(result.completed, 0);
});

test('weekly-target days that have no log are not marked missed mid-week', () => {
  // Wednesday, nothing logged yet: Monday and Tuesday must not be missed.
  const summary = summarizeRange({
    versions: [v(MON, weekly(3))], completedDates: [], from: MON, to: SUN, today: WED
  });
  assert.equal(summary.missedDays, 0);
  assert.equal(summary.expectedDays, 0);
  assert.equal(summary.weeksMissed, 0);
});

// ── Range summary ─────────────────────────────────────

test('legacy daily habit: every unlogged past day is missed, today is pending', () => {
  const summary = summarizeRange({
    versions: undefined, completedDates: [MON], from: MON, to: WED, today: WED
  });
  assert.equal(summary.expectedDays, 3);
  assert.equal(summary.completedDays, 1);
  assert.equal(summary.missedDays, 1); // Tuesday only; Wednesday is still open
  assert.equal(summary.notScheduledDays, 0);
});

test('weekday habit: unselected days are not counted as missed', () => {
  const summary = summarizeRange({
    versions: [v(MON, weekdays(1, 3, 5))],
    completedDates: [MON, FRI],
    from: MON, to: SUN, today: SUN
  });
  assert.equal(summary.expectedDays, 3);
  assert.equal(summary.completedDays, 2);
  assert.equal(summary.missedDays, 1);       // Wednesday
  assert.equal(summary.notScheduledDays, 4); // Tue, Thu, Sat, Sun
  assert.equal(summary.bonusDays, 0);
});

test('doing a habit on an unselected day is counted as a bonus', () => {
  const summary = summarizeRange({
    versions: [v(MON, weekdays(1, 3, 5))],
    completedDates: [MON, TUE, FRI],
    from: MON, to: SUN, today: SUN
  });
  assert.equal(summary.bonusDays, 1);
  assert.equal(summary.notScheduledDays, 3);
  assert.equal(summary.completedDays, 2);
});

test('future days are ignored in the summary', () => {
  const summary = summarizeRange({
    versions: [v(MON, weekdays(1, 3, 5))],
    completedDates: [MON],
    from: MON, to: SUN, today: WED
  });
  assert.equal(summary.expectedDays, 2);  // Mon completed, Wed still open
  assert.equal(summary.completedDays, 1);
  assert.equal(summary.missedDays, 0);
  assert.equal(summary.notScheduledDays, 1); // Tuesday
});

test('weekly target: the week is judged as a whole', () => {
  const summary = summarizeRange({
    versions: [v(MON, weekly(3))],
    completedDates: [MON, WED, FRI],
    from: MON, to: SUN, today: SUN
  });
  assert.equal(summary.weeks.length, 1);
  assert.equal(summary.weeksMet, 1);
  assert.equal(summary.weeksMissed, 0);
  assert.equal(summary.missedDays, 0);
});

test('weekly target: a finished week below target is one missed week', () => {
  const summary = summarizeRange({
    versions: [v(MON, weekly(3))],
    completedDates: [MON, WED],
    from: MON, to: SUN, today: NEXT_MON
  });
  assert.equal(summary.weeksMissed, 1);
  assert.equal(summary.missedDays, 0);
});

test('a schedule change inside the range uses the old rule before it', () => {
  const summary = summarizeRange({
    versions: [v(WED, weekdays(3))],
    completedDates: [MON],
    from: MON, to: SUN, today: SUN
  });
  // Mon completed (daily), Tue missed (daily), Wed missed (weekday), Thu-Sun not scheduled
  assert.equal(summary.expectedDays, 3);
  assert.equal(summary.completedDays, 1);
  assert.equal(summary.missedDays, 2);
  assert.equal(summary.notScheduledDays, 4);
});

test('changing a schedule never changes what happened before the change', () => {
  const before = summarizeRange({
    versions: undefined, completedDates: [MON, TUE], from: MON, to: TUE, today: TUE
  });
  const after = summarizeRange({
    versions: [v(WED, weekdays(1))], completedDates: [MON, TUE], from: MON, to: TUE, today: SUN
  });
  assert.deepEqual(after, before);
});

// ── Streaks ───────────────────────────────────────────

const streak = (versions, completedDates, today, earliest) =>
  calcScheduledStreak({ versions, completedDates, today, earliest });

test('weekday streak skips unscheduled days without breaking', () => {
  const result = streak(
    [v('2026-03-01', weekdays(1, 3, 5))],
    [FRI, WED, MON, '2026-03-06'],
    FRI
  );
  // Fri13 Wed11 Mon9 Fri6 done; Wed4 is the first miss
  assert.deepEqual(result, { unit: 'day', count: 4 });
});

test('an open scheduled day today does not break the streak', () => {
  assert.deepEqual(
    streak([v('2026-03-01', weekdays(1, 3, 5))], [WED, MON], FRI),
    { unit: 'day', count: 2 }
  );
});

test('an unscheduled day today neither counts nor breaks the streak', () => {
  assert.deepEqual(
    streak([v('2026-03-01', weekdays(1, 3, 5))], [FRI, WED, MON], SAT),
    { unit: 'day', count: 3 }
  );
});

test('a missed scheduled day ends the streak', () => {
  assert.deepEqual(
    streak([v('2026-03-01', weekdays(1, 3, 5))], [FRI, MON], FRI),
    { unit: 'day', count: 1 }
  );
});

test('a legacy daily habit counts consecutive logged days', () => {
  assert.deepEqual(streak(undefined, [WED, TUE, MON], WED), { unit: 'day', count: 3 });
});

test('a legacy daily habit keeps its streak while today is still open', () => {
  assert.deepEqual(streak(undefined, [TUE, MON], WED), { unit: 'day', count: 2 });
});

test('a gap breaks a daily streak', () => {
  assert.deepEqual(streak(undefined, [WED, MON], WED), { unit: 'day', count: 1 });
});

test('the streak stops at the earliest date it is allowed to look at', () => {
  const dates = ['2026-03-10', '2026-03-11', '2026-03-12', '2026-03-13'];
  assert.equal(streak(undefined, dates, FRI).count, 4);
  assert.equal(streak(undefined, dates, FRI, '2026-03-12').count, 2);
});

test('weekly-target streak counts consecutive weeks that met the target', () => {
  const versions = [v('2026-03-02', weekly(3))];
  const done = ['2026-03-02', '2026-03-04', '2026-03-06', MON, TUE, WED];
  assert.deepEqual(streak(versions, done, WED), { unit: 'week', count: 2 });
});

test('the current week does not break the streak while it can still be met', () => {
  const versions = [v('2026-03-02', weekly(3))];
  const done = ['2026-03-02', '2026-03-04', '2026-03-06', MON];
  assert.deepEqual(streak(versions, done, TUE), { unit: 'week', count: 1 });
});

test('the streak breaks when the current week can no longer be met', () => {
  const versions = [v('2026-03-02', weekly(3))];
  const done = ['2026-03-02', '2026-03-04', '2026-03-06', MON];
  assert.deepEqual(streak(versions, done, SUN), { unit: 'week', count: 0 });
});

test('a missed earlier week ends the weekly streak', () => {
  const versions = [v('2026-03-02', weekly(3))];
  const done = ['2026-03-02', MON, TUE, WED];
  assert.deepEqual(streak(versions, done, WED), { unit: 'week', count: 1 });
});

test('weeks before the weekly-target schedule began are not counted', () => {
  const versions = [v(MON, weekly(1))];
  const done = [MON, '2026-03-04', '2026-03-02'];
  assert.deepEqual(streak(versions, done, WED), { unit: 'week', count: 1 });
});

test('duplicate completion dates do not inflate a streak', () => {
  assert.deepEqual(streak(undefined, [WED, WED, WED], WED), { unit: 'day', count: 1 });
  assert.deepEqual(
    streak([v('2026-03-02', weekly(3))], [MON, MON, MON], WED),
    { unit: 'week', count: 0 }
  );
});

test('completion dates may be an array or a Set', () => {
  assert.equal(streak(undefined, new Set([WED, TUE]), WED).count, 2);
  assert.equal(streak(undefined, [WED, TUE], WED).count, 2);
  assert.equal(streak(undefined, undefined, WED).count, 0);
});

// ── Constants ─────────────────────────────────────────

test('schedule type names are stable', () => {
  assert.deepEqual(SCHEDULE_TYPES, {
    DAILY: 'daily', WEEKDAYS: 'weekdays', WEEKLY_TARGET: 'weekly_target'
  });
});