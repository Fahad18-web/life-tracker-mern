import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildWeekdayRows, describeWeekdayPattern } from '../src/utils/weekdayPattern.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.resolve(here, '..', rel), 'utf8');

const day = (weekday, entries, avgScore, avgMood = null) => ({ weekday, entries, avgScore, avgMood });

const full = (overrides = {}) => ({
  windowDays: 90,
  minEntries: 14,
  totalEntries: 30,
  ready: true,
  best: 1,
  worst: 2,
  days: [
    day(1, 5, 80), day(2, 5, 50), day(3, 5, 60), day(4, 5, 70),
    day(5, 5, 65), day(6, 3, 72), day(7, 2, 40)
  ],
  ...overrides
});

// ── Rows ──────────────────────────────────────────────

test('there are always seven rows, Monday first', () => {
  for (const input of [undefined, null, {}, { days: null }, { days: 'x' }, full()]) {
    const rows = buildWeekdayRows(input);
    assert.equal(rows.length, 7);
    assert.deepEqual(rows.map((r) => r.short), ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    assert.deepEqual(rows.map((r) => r.weekday), [1, 2, 3, 4, 5, 6, 7]);
  }
});

test('rows carry each weekday\'s average and entry count', () => {
  const rows = buildWeekdayRows(full());

  assert.equal(rows[0].avgScore, 80);
  assert.equal(rows[0].entries, 5);
  assert.equal(rows[6].avgScore, 40);
  assert.equal(rows[6].name, 'Sundays');
});

test('the strongest and the most challenging weekday are flagged', () => {
  const rows = buildWeekdayRows(full());

  assert.equal(rows[0].isBest, true);
  assert.equal(rows[1].isWorst, true);
  assert.equal(rows.filter((r) => r.isBest).length, 1);
  assert.equal(rows.filter((r) => r.isWorst).length, 1);
});

test('a weekday with no logged days has no score and an empty bar', () => {
  const rows = buildWeekdayRows({ days: [day(3, 0, null)] });

  assert.equal(rows[2].avgScore, null);
  assert.equal(rows[2].entries, 0);
  assert.equal(rows[2].pct, 0);
});

test('bar height follows the score and stays between 0 and 100', () => {
  const rows = buildWeekdayRows({
    days: [day(1, 3, 80), day(2, 3, -40), day(3, 3, 140), day(4, 3, 0), day(5, 3, 62.4)]
  });

  assert.equal(rows[0].pct, 80);
  assert.equal(rows[1].pct, 0);   // negative scores draw empty
  assert.equal(rows[2].pct, 100); // never taller than the box
  assert.equal(rows[3].pct, 0);
  assert.equal(rows[4].pct, 62);
});

test('unreadable day data is ignored', () => {
  const rows = buildWeekdayRows({
    days: [
      null, 7, 'x',
      { weekday: 0, entries: 3, avgScore: 99 },
      { weekday: 8, entries: 3, avgScore: 99 },
      { weekday: 'a', entries: 3, avgScore: 99 },
      { weekday: 2, entries: 3, avgScore: 'high' },
      { weekday: 3, entries: -1, avgScore: 50 },
      { weekday: 4, entries: 2.5, avgScore: 50 }
    ]
  });

  assert.ok(rows.every((r) => r.avgScore === null));
  // Only Tuesday has a usable count (its score is unreadable, so no score).
  assert.deepEqual(rows.map((r) => r.entries), [0, 3, 0, 0, 0, 0, 0]);
});

test('building rows does not change the input', () => {
  const input = full();
  const copy = JSON.parse(JSON.stringify(input));
  buildWeekdayRows(input);
  assert.deepEqual(input, copy);
});

// ── Wording ───────────────────────────────────────────

test('nothing logged shows a friendly empty message', () => {
  for (const input of [undefined, null, {}, { totalEntries: 0 }]) {
    assert.equal(describeWeekdayPattern(input).status, 'empty');
  }
});

test('too few logged days shows how many are left', () => {
  const s = describeWeekdayPattern({ totalEntries: 9, minEntries: 14, ready: false });

  assert.equal(s.status, 'collecting');
  assert.match(s.detail, /9 of 14 logged days/);
  assert.match(s.detail, /5 more/);
});

test('the number left is never below one and the minimum falls back to 14', () => {
  const s = describeWeekdayPattern({ totalEntries: 13, ready: false });
  assert.match(s.detail, /13 of 14/);
  assert.match(s.detail, /1 more/);

  const over = describeWeekdayPattern({ totalEntries: 20, minEntries: 14, ready: false });
  assert.match(over.detail, /1 more/);
});

test('a real pattern names the strongest and the most challenging day', () => {
  const s = describeWeekdayPattern(full());

  assert.equal(s.status, 'pattern');
  assert.equal(s.headline, 'Mondays are your strongest day (average 80).');
  assert.match(s.detail, /^Tuesdays are the most challenging \(average 50\)\./);
  assert.match(s.detail, /small plan for Tuesdays/);
});

test('Sunday is named correctly', () => {
  const s = describeWeekdayPattern(full({ best: 7, worst: 3 }));
  assert.match(s.headline, /^Sundays are/);
  assert.match(s.detail, /^Wednesdays are/);
});

test('enough days but no standout weekday is called steady, never bad', () => {
  const s = describeWeekdayPattern(full({ best: null, worst: null }));

  assert.equal(s.status, 'flat');
  assert.match(s.detail, /steady/i);
});

test('the same best and worst weekday is not presented as a pattern', () => {
  assert.equal(describeWeekdayPattern(full({ best: 2, worst: 2 })).status, 'flat');
});

test('an invalid best or worst weekday is not presented as a pattern', () => {
  for (const [best, worst] of [[0, 2], [1, 9], ['1', 2], [1.5, 2], [null, 2], [1, undefined]]) {
    assert.equal(describeWeekdayPattern(full({ best, worst })).status, 'flat', `${best}/${worst}`);
  }
});

test('the wording never blames the user', () => {
  const all = [
    describeWeekdayPattern(undefined),
    describeWeekdayPattern({ totalEntries: 4, ready: false }),
    describeWeekdayPattern(full()),
    describeWeekdayPattern(full({ best: null, worst: null }))
  ].map((s) => `${s.headline} ${s.detail}`).join(' ');

  assert.doesNotMatch(all, /\b(worst|bad|fail|lazy|missed|weak)\b/i);
});

// ── Wiring ────────────────────────────────────────────

test('the Dashboard shows the card in the Insights tab with the API data', () => {
  const dashboard = read('src/pages/Dashboard.jsx');

  assert.match(dashboard, /import WeekdayPatternCard from '\.\.\/components\/WeekdayPatternCard'/);
  assert.match(dashboard, /setWeekdayPattern\(insights\.weekdayPattern \|\| null\)/);

  const insightsTab = dashboard.slice(dashboard.indexOf("{tab === 'insights' && ("));
  assert.match(insightsTab, /<WeekdayPatternCard pattern=\{weekdayPattern\} \/>/);
});

test('the card is accessible and states what it counts', () => {
  const card = read('src/components/WeekdayPatternCard.jsx');

  assert.match(card, /aria-labelledby="weekday-pattern-title"/);
  assert.match(card, /aria-label=\{label\}/);
  assert.match(card, /Days you did not log are not counted/);
});

test('the new files contain no secrets, tokens or debug output', () => {
  const all = [
    read('src/utils/weekdayPattern.js'),
    read('src/components/WeekdayPatternCard.jsx')
  ].join('\n');

  assert.doesNotMatch(all, /console\.(log|debug)/);
  assert.doesNotMatch(all, /debugger/);
  assert.doesNotMatch(all, /(api[_-]?key|secret|bearer|password)\s*[:=]/i);
  assert.doesNotMatch(all, /https?:\/\//);
});