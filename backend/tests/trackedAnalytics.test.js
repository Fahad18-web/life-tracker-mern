'use strict';

// Stage 3: reports follow the habits the user tracks. A habit a day did not
// track is not a missed habit, and a dropped habit is never recommended.

const test = require('node:test');
const assert = require('node:assert/strict');

const Entry = require('../models/Entry');
const User = require('../models/User');
const CustomHabit = require('../models/CustomHabit');
const WeeklyReview = require('../models/WeeklyReview');
const analyticsService = require('../services/analyticsService');
const weeklyReviewService = require('../services/weeklyReviewService');
const exportService = require('../services/exportService');
const { buildMoodHabitPattern } = require('../utils/moodHabitPattern');

const NativeDate = global.Date;
const original = {
  entryFind: Entry.find,
  userFindById: User.findById,
  customFind: CustomHabit.find,
  reviewFindOne: WeeklyReview.findOne
};

function freezeTime(instant = '2026-11-14T20:00:00.000Z') {
  const fixed = NativeDate.parse(instant);
  class FrozenDate extends NativeDate {
    constructor(...args) { if (args.length === 0) super(fixed); else super(...args); }
    static now() { return fixed; }
  }
  global.Date = FrozenDate;
}

const query = (data) => ({
  select() { return this; },
  sort() { return this; },
  limit() { return this; },
  lean() { return Promise.resolve(data); },
  catch() { return Promise.resolve(data); }
});

const withSelection = (trackedHabits) =>
  (User.findById = () => query({ preferences: { trackedHabits } }));

test.beforeEach(() => {
  freezeTime();
  User.findById = () => query(null);
  CustomHabit.find = () => query([]);
});
test.afterEach(() => {
  global.Date = NativeDate;
  Entry.find = original.entryFind;
  User.findById = original.userFindById;
  CustomHabit.find = original.customFind;
  WeeklyReview.findOne = original.reviewFindOne;
});

const GOOD = ['morning', 'exercise', 'reading', 'prayer', 'coding', 'sleep', 'diet', 'hydration'];
const BAD = ['social', 'procrastination', 'junk', 'late', 'fajr'];
const flags = (keys, on = []) => Object.fromEntries(keys.map((k) => [k, on.includes(k)]));
const day = (date, goodOn = [], badOn = [], extra = {}) => ({
  date, netScore: 50, mood: 3, grade: 'C',
  good: flags(GOOD, goodOn), bad: flags(BAD, badOn), ...extra
});
// Frozen clock is 2026-11-15 in Karachi, so the 7-day window is Nov 9-15.
const WEEK = ['2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15'];

// ── weekly insight ───────────────────────────────────
test('weekly insight never names a habit the user does not track', async () => {
  // Reading is tracked and done 5 days; every other habit is untracked.
  withSelection({ good: ['reading', 'morning'], bad: [] });
  Entry.find = () => query(WEEK.slice(0, 5).map((d) => day(d, ['reading'])));

  const { insight } = await analyticsService.getInsights('u1', 'Asia/Karachi');

  assert.equal(insight.type, 'strength');
  assert.match(insight.message, /^Reading led this week \(5\/7 days\)/);
});

test('with no selection the weekly insight is unchanged (all habits compete)', async () => {
  Entry.find = () => query(WEEK.slice(0, 5).map((d) => day(d, ['reading'])));
  const { insight } = await analyticsService.getInsights('u1', 'Asia/Karachi');
  assert.equal(insight.type, 'strength');
  assert.match(insight.message, /^Reading led/);
});

test('a day that did not track a habit does not count it as missed', async () => {
  // Morning is tracked now, but 4 of the 5 days were saved before it was.
  withSelection({ good: ['morning'], bad: [] });
  const snap = { good: ['reading'], bad: [] };
  Entry.find = () => query([
    day('2026-11-10', [], [], { tracked: snap }), day('2026-11-11', [], [], { tracked: snap }),
    day('2026-11-12', [], [], { tracked: snap }), day('2026-11-13', [], [], { tracked: snap }),
    day('2026-11-14', ['morning'])
  ]);
  const { insight } = await analyticsService.getInsights('u1', 'Asia/Karachi');
  // morning counted once (the only day that tracked it), so no "gentle focus" for 4 missed days
  assert.notEqual(insight.type, 'focus');
});

test('a user with only custom habits (no built-in good habit) still gets an insight', async () => {
  withSelection({ good: [], bad: [] });
  Entry.find = () => query(WEEK.slice(0, 4).map((d) => day(d)));
  const { insight, personalFocus } = await analyticsService.getInsights('u1', 'Asia/Karachi');
  assert.ok(['best', 'consistency'].includes(insight.type));
  assert.equal(personalFocus.type, 'empty');
  assert.equal(personalFocus.habitKey, null);
});

// ── personal focus ───────────────────────────────────
test('personal focus picks the weakest of the tracked good habits only', async () => {
  // Exercise is untracked and always false: it must not be the "weakest".
  withSelection({ good: ['reading', 'morning'], bad: [] });
  Entry.find = () => query(WEEK.slice(0, 4).map((d) => day(d, ['reading', 'morning'])).concat(
    [day('2026-11-12', ['reading'])]));
  const { personalFocus } = await analyticsService.getInsights('u1', 'Asia/Karachi');
  assert.equal(personalFocus.kind, 'good');
  assert.equal(personalFocus.habitKey, 'morning');
});

test('personal focus ignores a bad habit the user does not track', async () => {
  withSelection({ good: ['reading'], bad: ['junk'] });
  // Social media is untracked but ticked 5 days; it must not become the focus.
  Entry.find = () => query(WEEK.slice(0, 5).map((d) => day(d, ['reading'], ['social'])));
  const { personalFocus } = await analyticsService.getInsights('u1', 'Asia/Karachi');
  assert.notEqual(personalFocus.habitKey, 'social');
  assert.equal(personalFocus.habitKey, 'reading');
});

test('personal focus can still reduce a tracked bad habit', async () => {
  withSelection({ good: ['reading'], bad: ['junk'] });
  Entry.find = () => query(WEEK.slice(0, 4).map((d) => day(d, [], ['junk'])));
  const { personalFocus } = await analyticsService.getInsights('u1', 'Asia/Karachi');
  assert.equal(personalFocus.type, 'reduce_bad');
  assert.equal(personalFocus.habitKey, 'junk');
});

test('with only bad habits tracked and little data, focus is empty rather than crashing', async () => {
  withSelection({ good: [], bad: ['junk'] });
  Entry.find = () => query([day('2026-11-13')]);
  const { personalFocus } = await analyticsService.getInsights('u1', 'Asia/Karachi');
  assert.equal(personalFocus.type, 'empty');
});

// ── records ──────────────────────────────────────────
test('"most habits in a day" counts only tracked habits', async () => {
  withSelection({ good: ['reading', 'morning'], bad: [] });
  Entry.find = () => query([day('2026-11-13', ['reading', 'morning', 'exercise', 'coding'])]);
  const { records } = await analyticsService.getInsights('u1', 'Asia/Karachi');
  assert.equal(records.mostHabitsInDay, 2);
});

test('records are unchanged without a selection', async () => {
  Entry.find = () => query([day('2026-11-13', ['reading', 'morning', 'exercise'])]);
  const { records } = await analyticsService.getInsights('u1', 'Asia/Karachi');
  assert.equal(records.mostHabitsInDay, 3);
});

// ── streaks ──────────────────────────────────────────
test('streaks list only the tracked good habits', async () => {
  withSelection({ good: ['reading'], bad: [] });
  Entry.find = () => query([day('2026-11-14', ['reading', 'exercise']), day('2026-11-13', ['reading', 'exercise'])]);
  const result = await analyticsService.getStreaks('u1', 'Asia/Karachi');
  assert.deepEqual(Object.keys(result.streaks), ['reading']);
  assert.equal(result.streaks.reading, 2);
});

test('streaks list every built-in habit when nothing was chosen', async () => {
  Entry.find = () => query([day('2026-11-14', ['reading'])]);
  const result = await analyticsService.getStreaks('u1', 'Asia/Karachi');
  assert.deepEqual(Object.keys(result.streaks).sort(), [...GOOD].sort());
});

// ── mood x habit ─────────────────────────────────────
const moodDays = (n, snap) => Array.from({ length: n }, (_, i) => {
  const d = new NativeDate(NativeDate.UTC(2026, 10, 14 - i)).toISOString().slice(0, 10);
  const on = i % 2 === 0;
  return { date: d, mood: on ? 5 : 3, good: { exercise: on, reading: on }, bad: {}, ...(snap && { tracked: snap }) };
});

test('mood pattern skips days that did not track the habit', () => {
  // Reading is only tracked on the snapshot days (none): no data -> no finding.
  const entries = moodDays(20, { good: ['exercise'], bad: [] });
  const r = buildMoodHabitPattern(entries, '2026-11-14');
  assert.deepEqual(r.findings.map((f) => f.key), ['exercise']);
});

test('mood pattern leaves out a habit that is not tracked now', () => {
  const entries = moodDays(20);
  const r = buildMoodHabitPattern(entries, '2026-11-14', { tracked: { good: ['reading'], bad: [] } });
  assert.deepEqual(r.findings.map((f) => f.key), ['reading']);
});

test('mood pattern without options still reports every habit (unchanged)', () => {
  const r = buildMoodHabitPattern(moodDays(20), '2026-11-14');
  assert.deepEqual(r.findings.map((f) => f.key).sort(), ['exercise', 'reading']);
});

// ── weekly review ────────────────────────────────────
test('weekly review does not count untracked habits as missed', async () => {
  const snap = { good: ['reading'], bad: ['junk'] };
  Entry.find = () => query([{
    date: '2026-11-09', netScore: 100, mood: 4, grade: 'A',
    good: flags(GOOD, ['reading']), bad: flags(BAD), customHabits: [], tracked: snap
  }]);
  WeeklyReview.findOne = () => ({ lean: () => Promise.resolve(null) });

  const r = await weeklyReviewService.getWeek('u1', '2026-11-11', 'Asia/Karachi');
  assert.equal(r.overview.goodCompleted, 1);
  assert.equal(r.overview.goodCompletionPct, 100);
});

test('weekly review without a snapshot still counts every built-in habit', async () => {
  Entry.find = () => query([{
    date: '2026-11-09', netScore: 10, mood: 4, grade: 'F',
    good: flags(GOOD, ['reading']), bad: flags(BAD), customHabits: []
  }]);
  WeeklyReview.findOne = () => ({ lean: () => Promise.resolve(null) });
  const r = await weeklyReviewService.getWeek('u1', '2026-11-11', 'Asia/Karachi');
  assert.equal(r.overview.goodCompletionPct, 13); // 1 of 8
});

// ── export ───────────────────────────────────────────
test('CSV leaves a habit the day did not track empty, not false', async () => {
  Entry.find = () => query([day('2026-11-13', ['reading'], [], { tracked: { good: ['reading'], bad: [] } })]);
  CustomHabit.find = () => query([]);
  const { body } = await exportService.buildCsv('u1');
  const [header, row] = body.split('\n');
  const cols = header.split(',');
  const cells = row.split(',');
  const cell = (name) => cells[cols.indexOf(name)];
  assert.equal(cell('reading'), 'true');
  assert.equal(cell('morning'), '');
  assert.equal(cell('social'), '');
});

test('CSV for an entry with no snapshot still writes true/false', async () => {
  Entry.find = () => query([day('2026-11-13', ['reading'])]);
  CustomHabit.find = () => query([]);
  const { body } = await exportService.buildCsv('u1');
  const [header, row] = body.split('\n');
  const cols = header.split(',');
  const cells = row.split(',');
  assert.equal(cells[cols.indexOf('morning')], 'false');
  assert.equal(cells[cols.indexOf('reading')], 'true');
});

// ── a habit tracked for only part of the week ────────
test('a habit not tracked on any day this week is not picked as the weakest', async () => {
  withSelection({ good: ['reading', 'morning'], bad: [] });
  const snap = { good: ['reading'], bad: [] };
  Entry.find = () => query(WEEK.slice(0, 4).map((d) => day(d, ['reading'], [], { tracked: snap })));
  const { personalFocus } = await analyticsService.getInsights('u1', 'Asia/Karachi');
  // Morning has 0 tracked days, so it is skipped; reading is 4/4, the only candidate.
  assert.equal(personalFocus.habitKey, 'reading');
  assert.match(personalFocus.message, /4\/4 day\(s\)/);
});

test('the focus message uses the days the habit was tracked, not every logged day', async () => {
  withSelection({ good: ['reading', 'morning'], bad: [] });
  const snap = { good: ['reading'], bad: [] };
  const old = WEEK.slice(0, 3).map((d) => day(d, ['reading'], [], { tracked: snap }));
  const added = WEEK.slice(3, 5).map((d) => day(d, ['reading']));
  Entry.find = () => query([...old, ...added]);
  const { personalFocus } = await analyticsService.getInsights('u1', 'Asia/Karachi');
  assert.equal(personalFocus.habitKey, 'morning');
  assert.match(personalFocus.message, /0\/2 day\(s\)/);
});

test('the weekly "gentle focus" needs three days of that habit, not three logged days', async () => {
  withSelection({ good: ['morning'], bad: [] });
  const snap = { good: ['reading'], bad: [] };
  const old = WEEK.slice(0, 3).map((d) => day(d, [], [], { tracked: snap }));
  const added = WEEK.slice(3, 5).map((d) => day(d));
  Entry.find = () => query([...old, ...added]);
  const { insight } = await analyticsService.getInsights('u1', 'Asia/Karachi');
  assert.notEqual(insight.type, 'focus'); // morning was tracked on 2 days only

  Entry.find = () => query([...WEEK.slice(0, 3).map((d) => day(d))]);
  const again = await analyticsService.getInsights('u1', 'Asia/Karachi');
  assert.equal(again.insight.type, 'focus'); // tracked on 3 days, done on 0
  assert.match(again.insight.message, /^Morning routine only 0 day/);
});

test('a bad habit leads the focus only when it showed up at least as often as the good habit was missed', async () => {
  withSelection({ good: ['reading'], bad: ['junk'] });
  // reading done 1 of 5 days (missed 4); junk on 2 days -> good habit leads.
  Entry.find = () => query([
    day(WEEK[0], ['reading'], ['junk']), day(WEEK[1], [], ['junk']), day(WEEK[2]), day(WEEK[3]), day(WEEK[4])
  ]);
  const a = await analyticsService.getInsights('u1', 'Asia/Karachi');
  assert.equal(a.personalFocus.type, 'build_good');

  // reading missed on 2 days; junk on 2 days -> bad habit leads.
  Entry.find = () => query([
    day(WEEK[0], ['reading']), day(WEEK[1], ['reading']), day(WEEK[2], ['reading'], ['junk']),
    day(WEEK[3], [], ['junk']), day(WEEK[4], [], [])
  ].map((e, i) => (i === 4 ? day(WEEK[4], ['reading']) : e)));
  const b = await analyticsService.getInsights('u1', 'Asia/Karachi');
  assert.equal(b.personalFocus.type, 'reduce_bad');
});
// ── notification quick-log entries ────────────────────
test('a quick-log day is not a score record, but it is a logged day', async () => {
  withSelection({ good: ['reading', 'morning'], bad: [] });
  const quick = day('2026-11-14', ['reading'], [], { quickLog: true, mood: 3, netScore: 100, grade: 'A', tracked: { good: ['reading'], bad: [] } });
  const full = day('2026-11-13', ['reading', 'morning'], [], { netScore: 80, grade: 'B' });
  Entry.find = () => query([full, quick]);

  const r = await analyticsService.getInsights('u1', 'Asia/Karachi');

  assert.equal(r.records.bestScore, 80);
  assert.equal(r.records.bestScoreDate, '2026-11-13');
  assert.equal(r.records.firstAGradeDate, null);
  assert.equal(r.records.totalEntries, 2);
  assert.equal(r.records.longestStreak, 2);
});

test('a quick-log day stays out of the weekday pattern and its ticks still count for the week', async () => {
  withSelection({ good: ['reading', 'morning'], bad: [] });
  const quick = day('2026-11-14', ['reading'], [], { quickLog: true, mood: 3, netScore: 100, tracked: { good: ['reading'], bad: [] } });
  const full = day('2026-11-13', ['reading', 'morning'], [], { netScore: 80 });
  Entry.find = () => query([full, quick]);

  const r = await analyticsService.getInsights('u1', 'Asia/Karachi');

  assert.equal(r.weekdayPattern.days.reduce((n, d) => n + d.entries, 0), 1);
  assert.equal(r.personalFocus.habitKey, 'morning');
  assert.match(r.personalFocus.message, /1\/1 day/);
});