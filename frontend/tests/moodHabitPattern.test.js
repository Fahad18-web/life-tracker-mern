import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describeMoodHabitPattern } from '../src/utils/moodHabitPattern.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.resolve(here, '..', rel), 'utf8');

const finding = (overrides = {}) => ({
  key: 'exercise', kind: 'good', done: 10, notDone: 12,
  avgMoodDone: 4.2, avgMoodNotDone: 3.4, difference: 0.8, ...overrides
});

const ready = (findings) => ({ minEntries: 14, totalEntries: 40, ready: true, findings });

test('nothing logged shows a friendly empty message', () => {
  for (const input of [undefined, null, {}, { totalEntries: 0 }]) {
    const s = describeMoodHabitPattern(input);
    assert.equal(s.status, 'empty');
    assert.deepEqual(s.items, []);
  }
});

test('too few logged days shows how many are left', () => {
  const s = describeMoodHabitPattern({ totalEntries: 9, minEntries: 14, ready: false, findings: [] });

  assert.equal(s.status, 'collecting');
  assert.match(s.detail, /9 of 14 logged days/);
  assert.match(s.detail, /5 more/);
});

test('the number left is never below one and the minimum falls back to 14', () => {
  assert.match(describeMoodHabitPattern({ totalEntries: 13, ready: false }).detail, /13 of 14.*1 more/);
  assert.match(describeMoodHabitPattern({ totalEntries: 30, minEntries: 14, ready: false }).detail, /1 more/);
});

test('enough days but nothing standing out says so calmly', () => {
  const s = describeMoodHabitPattern(ready([]));

  assert.equal(s.status, 'flat');
  assert.match(s.detail, /steady/i);
});

test('a good habit with a higher mood reads naturally', () => {
  const s = describeMoodHabitPattern(ready([finding()]));

  assert.equal(s.status, 'pattern');
  assert.equal(
    s.items[0].text,
    "On days you did Exercise, your mood averaged 4.2 vs 3.4 on days you didn't."
  );
});

test('a good habit with a lower mood is reported without judgement', () => {
  const s = describeMoodHabitPattern(ready([finding({ avgMoodDone: 3, avgMoodNotDone: 3.8, difference: -0.8 })]));
  assert.equal(
    s.items[0].text,
    "Mood averaged 3 on days you did Exercise, vs 3.8 on days you didn't."
  );
});

test('a bad habit with a lower mood reads naturally', () => {
  const s = describeMoodHabitPattern(ready([
    finding({ key: 'social', kind: 'bad', avgMoodDone: 2.5, avgMoodNotDone: 3.9, difference: -1.4 })
  ]));

  assert.equal(
    s.items[0].text,
    'On days with Excessive Social Media, your mood averaged 2.5 vs 3.9 on days without it.'
  );
});

test('a bad habit with a higher mood is reported as it is', () => {
  const s = describeMoodHabitPattern(ready([
    finding({ key: 'junk', kind: 'bad', avgMoodDone: 4, avgMoodNotDone: 3, difference: 1 })
  ]));

  assert.equal(
    s.items[0].text,
    'Mood averaged 4 on days with Junk Food, vs 3 on days without it.'
  );
});

test('whole numbers are shown without a decimal', () => {
  const s = describeMoodHabitPattern(ready([finding({ avgMoodDone: 4, avgMoodNotDone: 3, difference: 1 })]));
  assert.match(s.items[0].text, /averaged 4 vs 3 on/);
});

test('items keep the server order and carry their counts and emoji', () => {
  const s = describeMoodHabitPattern(ready([
    finding({ key: 'reading', done: 7, notDone: 9 }),
    finding({ key: 'coding', done: 6, notDone: 8 })
  ]));

  assert.deepEqual(s.items.map((i) => i.key), ['reading', 'coding']);
  assert.equal(s.items[0].done, 7);
  assert.equal(s.items[0].notDone, 9);
  assert.ok(s.items[0].emoji);
});

test('the headline always states these are not causes', () => {
  const s = describeMoodHabitPattern(ready([finding()]));
  assert.match(s.detail, /do not prove one causes the other/);
});

test('an unknown habit, an invalid kind or broken numbers are dropped', () => {
  const s = describeMoodHabitPattern(ready([
    finding({ key: 'nonsense' }),
    finding({ key: 'toString' }),
    finding({ key: 'constructor' }),
    finding({ kind: 'weird' }),
    finding({ avgMoodDone: 'high' }),
    finding({ difference: NaN }),
    finding({ done: -1 }),
    finding({ notDone: 2.5 }),
    null,
    undefined,
    'x'
  ]));

  assert.equal(s.status, 'flat');
  assert.deepEqual(s.items, []);
});

test('a good key is never read as a bad habit or the other way round', () => {
  const s = describeMoodHabitPattern(ready([
    finding({ key: 'social', kind: 'good' }),
    finding({ key: 'exercise', kind: 'bad' })
  ]));
  assert.deepEqual(s.items, []);
});

test('findings that are not a list are ignored', () => {
  assert.equal(describeMoodHabitPattern({ totalEntries: 30, ready: true, findings: 'x' }).status, 'flat');
  assert.equal(describeMoodHabitPattern({ totalEntries: 30, ready: true }).status, 'flat');
});

test('the wording never claims a cause or blames the user', () => {
  const all = [
    describeMoodHabitPattern(undefined),
    describeMoodHabitPattern({ totalEntries: 3, ready: false }),
    describeMoodHabitPattern(ready([])),
    describeMoodHabitPattern(ready([
      finding(),
      finding({ key: 'social', kind: 'bad', avgMoodDone: 2, avgMoodNotDone: 4, difference: -2 })
    ]))
  ].map((s) => `${s.headline} ${s.detail} ${s.items.map((i) => i.text).join(' ')}`).join(' ');

  assert.doesNotMatch(all, /\b(because|causes? your|makes? you|lazy|bad mood|fail|worst)\b/i);
});

test('the input is not modified', () => {
  const input = ready([finding()]);
  const copy = JSON.parse(JSON.stringify(input));
  describeMoodHabitPattern(input);
  assert.deepEqual(input, copy);
});

// ── Wiring ────────────────────────────────────────────

test('the Dashboard shows the card in the Insights tab with the API data', () => {
  const dashboard = read('src/pages/Dashboard.jsx');

  assert.match(dashboard, /import MoodHabitCard from '\.\.\/components\/MoodHabitCard'/);
  assert.match(dashboard, /setMoodHabitPattern\(insights\.moodHabitPattern \|\| null\)/);

  const insightsTab = dashboard.slice(dashboard.indexOf("{tab === 'insights' && ("));
  assert.match(insightsTab, /<MoodHabitCard pattern=\{moodHabitPattern\} \/>/);
});

test('the card is accessible and says what it counts', () => {
  const card = read('src/components/MoodHabitCard.jsx');

  assert.match(card, /aria-labelledby="mood-habit-title"/);
  assert.match(card, /Days you did not log are not counted/);
  assert.match(card, /Based on \{item\.done\}/);
});

test('the new files contain no secrets, tokens or debug output', () => {
  const all = [read('src/utils/moodHabitPattern.js'), read('src/components/MoodHabitCard.jsx')].join('\n');

  assert.doesNotMatch(all, /console\.(log|debug)/);
  assert.doesNotMatch(all, /debugger/);
  assert.doesNotMatch(all, /(api[_-]?key|secret|bearer|password)\s*[:=]/i);
  assert.doesNotMatch(all, /https?:\/\//);
});