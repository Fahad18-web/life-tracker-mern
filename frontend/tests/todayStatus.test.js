import test from 'node:test';
import assert from 'node:assert/strict';

import { getIsoWeekday, getTodayStatus } from '../src/utils/habitSchedule.js';

const weekdays = (...days) => ({ type: 'weekdays', days });
const weekly = (target) => ({ type: 'weekly_target', target });

// Calendar: Mon 2026-11-16, Tue 17, Wed 18, Thu 19, Fri 20, Sat 21, Sun 22.

test('ISO weekday: Monday is 1 and Sunday is 7', () => {
  assert.equal(getIsoWeekday('2026-11-16'), 1);
  assert.equal(getIsoWeekday('2026-11-18'), 3);
  assert.equal(getIsoWeekday('2026-11-21'), 6);
  assert.equal(getIsoWeekday('2026-11-22'), 7);
});

test('ISO weekday on a leap day and a year end', () => {
  assert.equal(getIsoWeekday('2028-02-29'), 2); // Tuesday
  assert.equal(getIsoWeekday('2026-12-31'), 4); // Thursday
});

test('ISO weekday of an invalid date is null', () => {
  for (const v of ['', 'banana', '2026-1-1', '2026-13-01', '2026-11-16T00:00:00Z', null, undefined, 20261116]) {
    assert.equal(getIsoWeekday(v), null, String(v));
  }
});

test('a daily or missing schedule shows nothing', () => {
  for (const s of [undefined, null, { type: 'daily' }, 'x', weekdays(1, 2, 3, 4, 5, 6, 7)]) {
    assert.deepEqual(getTodayStatus(s, '2026-11-16'), { kind: 'daily', text: '' });
  }
});

test('a scheduled day is due', () => {
  assert.deepEqual(
    getTodayStatus(weekdays(1, 3, 5), '2026-11-16'),
    { kind: 'due', text: 'Due today' }
  );
  assert.equal(getTodayStatus(weekdays(1, 3, 5), '2026-11-18').kind, 'due');
  assert.equal(getTodayStatus(weekdays(1, 3, 5), '2026-11-20').kind, 'due');
});

test('an unscheduled day is a rest day', () => {
  assert.deepEqual(
    getTodayStatus(weekdays(1, 3, 5), '2026-11-17'),
    { kind: 'rest', text: 'Rest day' }
  );
  assert.equal(getTodayStatus(weekdays(1, 3, 5), '2026-11-21').kind, 'rest');
});

test('Sunday is weekday 7, not 0', () => {
  assert.equal(getTodayStatus(weekdays(7), '2026-11-22').kind, 'due');
  assert.equal(getTodayStatus(weekdays(1), '2026-11-22').kind, 'rest');
});

test('a weekly target is flexible on every day', () => {
  for (const day of ['2026-11-16', '2026-11-19', '2026-11-22']) {
    assert.deepEqual(getTodayStatus(weekly(3), day), { kind: 'flexible', text: '3× this week' });
  }
  assert.equal(getTodayStatus(weekly(1), '2026-11-16').text, '1× this week');
});

test('an unreadable date never claims a day is due or rest', () => {
  assert.deepEqual(getTodayStatus(weekdays(1), 'banana'), { kind: 'daily', text: '' });
  assert.deepEqual(getTodayStatus(weekdays(1), undefined), { kind: 'daily', text: '' });
});

test('an unreadable schedule shows nothing', () => {
  assert.equal(getTodayStatus(weekdays(), '2026-11-16').text, '');
  assert.equal(getTodayStatus(weekly('x'), '2026-11-16').text, '');
});