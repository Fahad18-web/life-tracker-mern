'use strict';

/**
 * Calendar: today = Sunday 2026-11-15 (ISO weekday 7).
 *   Mon 11-09, Tue 11-10, Wed 11-11, Thu 11-12, Fri 11-13, Sat 11-14.
 * The 90-day window starts on Tuesday 2026-08-18; 2026-08-17 is outside it.
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  buildWeekdayPattern,
  WINDOW_DAYS,
  MIN_TOTAL_ENTRIES,
  MIN_ENTRIES_PER_DAY,
  MIN_SPREAD
} = require('../utils/weekdayPattern');

const TODAY = '2026-11-15';
const e = (date, netScore, mood) => ({ date, netScore, ...(mood === undefined ? {} : { mood }) });
const day = (pattern, weekday) => pattern.days.find((d) => d.weekday === weekday);

// Three of each Monday-Friday (15 entries). Monday averages 80, Tuesday 50.
function fixture() {
  return [
    e('2026-11-09', 90), e('2026-11-02', 80), e('2026-10-26', 70),   // Mon -> 80
    e('2026-11-10', 50), e('2026-11-03', 60), e('2026-10-27', 40),   // Tue -> 50
    e('2026-11-11', 60), e('2026-11-04', 60), e('2026-10-28', 60),   // Wed -> 60
    e('2026-11-12', 70), e('2026-11-05', 70), e('2026-10-29', 70),   // Thu -> 70
    e('2026-11-13', 65), e('2026-11-06', 65), e('2026-10-30', 65)    // Fri -> 65
  ];
}

test('the thresholds are fixed', () => {
  assert.equal(WINDOW_DAYS, 90);
  assert.equal(MIN_TOTAL_ENTRIES, 14);
  assert.equal(MIN_ENTRIES_PER_DAY, 3);
  assert.equal(MIN_SPREAD, 5);
});

test('no entries gives seven empty days and no conclusion', () => {
  const p = buildWeekdayPattern([], TODAY);

  assert.equal(p.windowDays, 90);
  assert.equal(p.minEntries, 14);
  assert.equal(p.totalEntries, 0);
  assert.equal(p.ready, false);
  assert.equal(p.best, null);
  assert.equal(p.worst, null);
  assert.deepEqual(p.days.map((d) => d.weekday), [1, 2, 3, 4, 5, 6, 7]);
  assert.ok(p.days.every((d) => d.entries === 0 && d.avgScore === null && d.avgMood === null));
});

test('each weekday is averaged from its own logged days', () => {
  const p = buildWeekdayPattern(fixture(), TODAY);

  assert.equal(p.totalEntries, 15);
  assert.equal(p.ready, true);
  assert.equal(day(p, 1).avgScore, 80);
  assert.equal(day(p, 2).avgScore, 50);
  assert.equal(day(p, 3).avgScore, 60);
  assert.equal(day(p, 4).avgScore, 70);
  assert.equal(day(p, 5).avgScore, 65);
  assert.equal(day(p, 1).entries, 3);
  assert.equal(day(p, 6).entries, 0);
  assert.equal(day(p, 6).avgScore, null);
});

test('the best and worst weekday are found', () => {
  const p = buildWeekdayPattern(fixture(), TODAY);
  assert.equal(p.best, 1);  // Monday
  assert.equal(p.worst, 2); // Tuesday
});

test('Sunday is weekday 7', () => {
  const entries = [
    e('2026-11-15', 100), e('2026-11-08', 100), e('2026-11-01', 100), // Sun
    ...fixture().filter((x) => x.date !== '2026-11-09' && x.date !== '2026-11-02' && x.date !== '2026-10-26')
  ];
  const p = buildWeekdayPattern(entries, TODAY);

  assert.equal(day(p, 7).entries, 3);
  assert.equal(day(p, 7).avgScore, 100);
  assert.equal(p.best, 7);
});

test('a weekday with too few entries is shown but never named best or worst', () => {
  const p = buildWeekdayPattern([...fixture(), e('2026-11-14', 100), e('2026-11-07', 100)], TODAY);

  assert.equal(day(p, 6).avgScore, 100);
  assert.equal(day(p, 6).entries, 2);
  assert.equal(p.best, 1); // Saturday has only 2 entries, so Monday stays best
});

test('with fewer than 14 logged days no conclusion is drawn', () => {
  const p = buildWeekdayPattern(fixture().slice(0, 13), TODAY);

  assert.equal(p.totalEntries, 13);
  assert.equal(p.ready, false);
  assert.equal(p.best, null);
  assert.equal(p.worst, null);
  assert.ok(day(p, 1).avgScore !== null); // the averages are still returned
});

test('exactly 14 logged days is enough', () => {
  const p = buildWeekdayPattern(fixture().slice(0, 14), TODAY);
  assert.equal(p.ready, true);
});

test('similar weekdays give no best or worst', () => {
  // Monday 70, Tuesday 66, Saturday 68, Sunday 68: the spread is 4, below 5.
  const entries = [
    e('2026-11-09', 70), e('2026-11-02', 70), e('2026-10-26', 70),
    e('2026-11-10', 66), e('2026-11-03', 66), e('2026-10-27', 66),
    e('2026-11-14', 68), e('2026-11-07', 68), e('2026-10-31', 68), e('2026-10-24', 68),
    e('2026-11-15', 68), e('2026-11-08', 68), e('2026-11-01', 68), e('2026-10-25', 68)
  ];
  const p = buildWeekdayPattern(entries, TODAY);

  assert.equal(p.totalEntries, 14);
  assert.equal(p.ready, true);
  assert.equal(p.best, null);
  assert.equal(p.worst, null);
});

test('a spread of exactly 5 is enough', () => {
  const entries = [
    e('2026-11-09', 75), e('2026-11-02', 75), e('2026-10-26', 75), // Mon 75
    e('2026-11-10', 70), e('2026-11-03', 70), e('2026-10-27', 70), // Tue 70
    e('2026-11-11', 72), e('2026-11-04', 72), e('2026-10-28', 72), // Wed 72
    e('2026-11-12', 72), e('2026-11-05', 72)                        // Thu 72 (2 entries)
  ];
  entries.push(e('2026-11-13', 72), e('2026-11-06', 72), e('2026-10-30', 72)); // Fri 72
  const p = buildWeekdayPattern(entries, TODAY);

  assert.equal(p.best, 1);
  assert.equal(p.worst, 2);
});

test('only one weekday with enough entries gives no conclusion', () => {
  const entries = [
    e('2026-11-09', 90), e('2026-11-02', 90), e('2026-10-26', 90), // Mon x3
    e('2026-11-10', 20), e('2026-11-03', 20),                       // Tue x2
    e('2026-11-11', 20), e('2026-11-04', 20),                       // Wed x2
    e('2026-11-12', 20), e('2026-11-05', 20),                       // Thu x2
    e('2026-11-13', 20), e('2026-11-06', 20),                       // Fri x2
    e('2026-11-14', 20), e('2026-11-07', 20),                       // Sat x2
    e('2026-11-15', 20), e('2026-11-08', 20)                        // Sun x2
  ];
  const p = buildWeekdayPattern(entries, TODAY);

  assert.equal(p.totalEntries, 15);
  assert.equal(p.ready, true);
  assert.equal(p.best, null);
  assert.equal(p.worst, null);
});

test('ties go to the earlier weekday', () => {
  const entries = [
    e('2026-11-09', 80), e('2026-11-02', 80), e('2026-10-26', 80), // Mon 80
    e('2026-11-11', 80), e('2026-11-04', 80), e('2026-10-28', 80), // Wed 80
    e('2026-11-10', 50), e('2026-11-03', 50), e('2026-10-27', 50), // Tue 50
    e('2026-11-12', 50), e('2026-11-05', 50), e('2026-10-29', 50), // Thu 50
    e('2026-11-13', 65), e('2026-11-06', 65)                        // Fri 65 (2 entries)
  ];
  const p = buildWeekdayPattern(entries, TODAY);

  assert.equal(p.best, 1);  // Monday, not Wednesday
  assert.equal(p.worst, 2); // Tuesday, not Thursday
});

test('the result does not depend on the order of entries', () => {
  const forward = buildWeekdayPattern(fixture(), TODAY);
  const backward = buildWeekdayPattern(fixture().reverse(), TODAY);
  assert.deepEqual(forward, backward);
});

test('the 90-day window includes its first day and excludes the day before', () => {
  const p = buildWeekdayPattern([e('2026-08-18', 60), e('2026-08-17', 100)], TODAY);

  assert.equal(p.totalEntries, 1);
  assert.equal(day(p, 2).entries, 1); // 2026-08-18 is a Tuesday
  assert.equal(day(p, 1).entries, 0); // 2026-08-17 (Monday) is outside
});

test('today is included and tomorrow is not', () => {
  const p = buildWeekdayPattern([e('2026-11-15', 60), e('2026-11-16', 100)], TODAY);

  assert.equal(p.totalEntries, 1);
  assert.equal(day(p, 7).entries, 1);
  assert.equal(day(p, 1).entries, 0);
});

test('entries with an unusable date or score are ignored', () => {
  const p = buildWeekdayPattern(
    [
      e('2026-11-09', 80),
      e('2026-13-01', 50),
      e('banana', 50),
      e(undefined, 50),
      e('2026-11-10', null),
      e('2026-11-10', undefined),
      e('2026-11-10', '70'),
      e('2026-11-10', NaN),
      e('2026-11-10', Infinity),
      null,
      undefined,
      42
    ],
    TODAY
  );

  assert.equal(p.totalEntries, 1);
  assert.equal(day(p, 1).avgScore, 80);
  assert.equal(day(p, 2).entries, 0);
});

test('non-array input is treated as empty', () => {
  for (const input of [null, undefined, 'x', 5, {}]) {
    assert.equal(buildWeekdayPattern(input, TODAY).totalEntries, 0);
  }
});

test('mood is averaged to one decimal and skipped when missing', () => {
  const p = buildWeekdayPattern(
    [e('2026-11-09', 80, 4), e('2026-11-02', 80, 5), e('2026-10-26', 80), e('2026-11-10', 50)],
    TODAY
  );

  assert.equal(day(p, 1).avgMood, 4.5); // the entry without mood is skipped
  assert.equal(day(p, 2).avgMood, null);
});

test('averages round to a whole number', () => {
  const p = buildWeekdayPattern([e('2026-11-09', 71), e('2026-11-02', 70)], TODAY);
  assert.equal(day(p, 1).avgScore, 71); // 70.5 rounds up
});

test('negative scores are averaged as they are', () => {
  const p = buildWeekdayPattern([e('2026-11-09', -50), e('2026-11-02', -30)], TODAY);
  assert.equal(day(p, 1).avgScore, -40);
});

test('unlogged days never lower an average', () => {
  // Only one Monday in the window is logged; the other Mondays are simply absent.
  const p = buildWeekdayPattern([e('2026-11-09', 90)], TODAY);
  assert.equal(day(p, 1).avgScore, 90);
  assert.equal(day(p, 1).entries, 1);
});

test('the input entries are not modified', () => {
  const entries = fixture();
  const copy = JSON.parse(JSON.stringify(entries));
  buildWeekdayPattern(entries, TODAY);
  assert.deepEqual(entries, copy);
});