import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SCHEDULE_TYPES,
  WEEKDAYS,
  formFromSchedule,
  validateScheduleForm,
  scheduleFromForm,
  schedulesEqual,
  describeScheduleText,
  describeUpcoming,
  describeStart,
  formatCalendarDate
} from '../src/utils/habitSchedule.js';

const weekdays = (...days) => ({ type: 'weekdays', days });
const weekly = (target) => ({ type: 'weekly_target', target });

// ── Calendar numbering ────────────────────────────────

test('weekdays are numbered Monday 1 to Sunday 7', () => {
  assert.equal(WEEKDAYS.length, 7);
  assert.deepEqual(WEEKDAYS.map((d) => d.day), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(WEEKDAYS[0].short, 'Mon');
  assert.equal(WEEKDAYS[6].short, 'Sun');
});

// ── Schedule -> form ──────────────────────────────────

test('a missing schedule opens as every day', () => {
  for (const input of [undefined, null, 'x', 7, {}, { type: 5 }]) {
    assert.equal(formFromSchedule(input).type, 'daily');
  }
});

test('weekdays open with their days, sorted and without duplicates', () => {
  const form = formFromSchedule(weekdays(5, 1, 3, 3));
  assert.equal(form.type, 'weekdays');
  assert.deepEqual(form.days, [1, 3, 5]);
});

test('weekdays with unusable days fall back to the default days', () => {
  const form = formFromSchedule(weekdays(0, 9, 'a'));
  assert.equal(form.type, 'weekdays');
  assert.deepEqual(form.days, [1, 2, 3, 4, 5]);
});

test('a weekly target opens with its target', () => {
  const form = formFromSchedule(weekly(4));
  assert.equal(form.type, 'weekly_target');
  assert.equal(form.target, 4);
});

test('an unusable weekly target falls back to 3', () => {
  for (const target of [0, 8, 2.5, 'x', null]) {
    assert.equal(formFromSchedule(weekly(target)).target, 3);
  }
});

test('opening a form never shares the default days array', () => {
  const a = formFromSchedule(undefined);
  a.days.push(6);
  assert.deepEqual(formFromSchedule(undefined).days, [1, 2, 3, 4, 5]);
});

// ── Form validation ───────────────────────────────────

test('daily is always valid', () => {
  assert.equal(validateScheduleForm({ type: 'daily', days: [], target: 99 }), null);
});

test('weekdays need at least one valid day', () => {
  assert.equal(validateScheduleForm({ type: 'weekdays', days: [2] }), null);
  assert.match(validateScheduleForm({ type: 'weekdays', days: [] }), /at least one day/i);
  assert.match(validateScheduleForm({ type: 'weekdays', days: [0, 8] }), /at least one day/i);
  assert.match(validateScheduleForm({ type: 'weekdays' }), /at least one day/i);
});

test('a weekly target must be a whole number from 1 to 7', () => {
  for (const target of [1, 4, 7]) {
    assert.equal(validateScheduleForm({ type: 'weekly_target', target }), null);
  }
  for (const target of [0, 8, -1, 2.5, 'abc', null, undefined, NaN]) {
    assert.match(
      validateScheduleForm({ type: 'weekly_target', target }),
      /from 1 to 7/,
      String(target)
    );
  }
});

test('an unknown type or a missing form is invalid', () => {
  assert.ok(validateScheduleForm({ type: 'monthly' }));
  assert.ok(validateScheduleForm(null));
  assert.ok(validateScheduleForm(undefined));
});

// ── Form -> API body ──────────────────────────────────

test('the API body carries only the fields of the chosen type', () => {
  assert.deepEqual(
    scheduleFromForm({ type: 'daily', days: [1, 2], target: 5 }),
    { type: 'daily' }
  );
  assert.deepEqual(
    scheduleFromForm({ type: 'weekdays', days: [5, 1, 3], target: 5 }),
    { type: 'weekdays', days: [1, 3, 5] }
  );
  assert.deepEqual(
    scheduleFromForm({ type: 'weekly_target', days: [1, 2], target: '3' }),
    { type: 'weekly_target', target: 3 }
  );
});

test('an invalid form produces no API body', () => {
  assert.equal(scheduleFromForm({ type: 'weekdays', days: [] }), null);
  assert.equal(scheduleFromForm({ type: 'weekly_target', target: 9 }), null);
  assert.equal(scheduleFromForm(null), null);
});

test('the API body never contains extra or injected fields', () => {
  const body = scheduleFromForm({
    type: 'weekdays', days: [2], target: 4, userId: 'x', $set: { a: 1 }
  });
  assert.deepEqual(Object.keys(body).sort(), ['days', 'type']);
});

test('building the body does not change the form it was given', () => {
  const form = { type: 'weekdays', days: [5, 1], target: 3 };
  scheduleFromForm(form);
  assert.deepEqual(form.days, [5, 1]);
});

// ── Comparing ─────────────────────────────────────────

test('a missing schedule equals daily', () => {
  assert.equal(schedulesEqual(undefined, { type: 'daily' }), true);
  assert.equal(schedulesEqual(null, { type: 'daily' }), true);
});

test('all seven weekdays equal daily', () => {
  assert.equal(schedulesEqual(weekdays(1, 2, 3, 4, 5, 6, 7), { type: 'daily' }), true);
});

test('day order does not matter', () => {
  assert.equal(schedulesEqual(weekdays(5, 1), weekdays(1, 5)), true);
});

test('different schedules are not equal', () => {
  assert.equal(schedulesEqual(weekdays(1, 5), weekdays(1, 4)), false);
  assert.equal(schedulesEqual(weekly(3), weekly(4)), false);
  assert.equal(schedulesEqual(weekly(3), { type: 'daily' }), false);
  assert.equal(schedulesEqual(weekdays(1), { type: 'daily' }), false);
});

// ── Wording ───────────────────────────────────────────

test('describing common schedules in words', () => {
  assert.equal(describeScheduleText(undefined), 'Every day');
  assert.equal(describeScheduleText({ type: 'daily' }), 'Every day');
  assert.equal(describeScheduleText(weekdays(1, 2, 3, 4, 5, 6, 7)), 'Every day');
  assert.equal(describeScheduleText(weekdays(5, 4, 3, 2, 1)), 'Weekdays');
  assert.equal(describeScheduleText(weekdays(7, 6)), 'Weekends');
  assert.equal(describeScheduleText(weekdays(5, 1, 3)), 'Mon, Wed, Fri');
  assert.equal(describeScheduleText(weekdays(7)), 'Sun');
});

test('describing weekly targets in words', () => {
  assert.equal(describeScheduleText(weekly(1)), 'Once a week');
  assert.equal(describeScheduleText(weekly(3)), '3 times a week');
  assert.equal(describeScheduleText(weekly(7)), '7 times a week');
});

test('unreadable schedules read as every day', () => {
  assert.equal(describeScheduleText({ type: 'weekdays', days: [] }), 'Every day');
  assert.equal(describeScheduleText({ type: 'weekly_target', target: 'x' }), 'Every day');
  assert.equal(describeScheduleText('nonsense'), 'Every day');
});

// ── Dates ─────────────────────────────────────────────

test('calendar dates format the same in every timezone', () => {
  // 2026-11-16 is a Monday.
  assert.equal(formatCalendarDate('2026-11-16'), 'Mon, 16 Nov');
  assert.equal(formatCalendarDate('2026-12-31'), 'Thu, 31 Dec');
});

test('invalid calendar dates give an empty string', () => {
  for (const v of ['', 'banana', '2026-1-1', '2026-11-16T00:00:00Z', null, undefined, 20261116]) {
    assert.equal(formatCalendarDate(v), '', String(v));
  }
});

test('a planned change is described with its start date', () => {
  assert.equal(
    describeUpcoming({ from: '2026-11-16', schedule: weekly(3) }),
    'From Mon, 16 Nov: 3 times a week'
  );
});

test('no or malformed planned change gives an empty string', () => {
  assert.equal(describeUpcoming(null), '');
  assert.equal(describeUpcoming(undefined), '');
  assert.equal(describeUpcoming({ from: 'x', schedule: weekly(3) }), '');
  assert.equal(describeUpcoming({ from: '2026-11-16' }), '');
});

// ── Start-date preview (mirrors the server rule) ──────

test('a change between day-based schedules starts today', () => {
  assert.match(describeStart({ type: 'daily' }, weekdays(1, 3)), /Starts today/);
  assert.match(describeStart(weekdays(1, 3), { type: 'daily' }), /Starts today/);
  assert.match(describeStart(weekdays(1, 3), weekdays(2, 4)), /Starts today/);
});

test('moving to a weekly target starts next Monday', () => {
  assert.match(describeStart({ type: 'daily' }, weekly(3)), /next Monday/);
  assert.match(describeStart(weekdays(1, 3), weekly(3)), /next Monday/);
});

test('moving away from a weekly target starts next Monday', () => {
  assert.match(describeStart(weekly(3), { type: 'daily' }), /next Monday/);
  assert.match(describeStart(weekly(3), weekdays(1)), /next Monday/);
});

test('changing the target of a weekly habit starts next Monday', () => {
  assert.match(describeStart(weekly(3), weekly(4)), /next Monday/);
});

test('no change gives no start note', () => {
  assert.equal(describeStart(undefined, { type: 'daily' }), '');
  assert.equal(describeStart(weekly(3), weekly(3)), '');
  assert.equal(describeStart(weekdays(1, 3), weekdays(3, 1)), '');
  assert.equal(describeStart({ type: 'daily' }, null), '');
});

test('schedule type names are stable', () => {
  assert.deepEqual(
    { ...SCHEDULE_TYPES },
    { DAILY: 'daily', WEEKDAYS: 'weekdays', WEEKLY_TARGET: 'weekly_target' }
  );
});