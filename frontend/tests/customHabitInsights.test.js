import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describeCustomHabitInsights } from '../src/utils/customHabitInsights.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.resolve(here, '..', rel), 'utf8');

const habit = (over = {}) => ({
  key: 'a', name: 'Journal', emoji: '📓', type: 'good', scheduleType: 'daily',
  logged: 20, done: 15, ready: true, rate: 75,
  change: null, direction: null, bestWeekday: null, hardestWeekday: null, ...over
});
const data = (...habits) => ({ windowDays: 30, minLogged: 7, habits });

test('no habits shows a friendly empty message', () => {
  for (const input of [undefined, null, {}, { habits: [] }, { habits: 'x' }]) {
    const s = describeCustomHabitInsights(input);
    assert.equal(s.status, 'empty');
    assert.deepEqual(s.items, []);
  }
  assert.match(describeCustomHabitInsights({}).detail, /7 days/);
});

test('a habit with a rate shows percent, meter and counts', () => {
  const s = describeCustomHabitInsights(data(habit()));
  assert.equal(s.status, 'ready');
  assert.match(s.detail, /Last 30 days/);
  const [item] = s.items;
  assert.equal(item.rateText, '75%');
  assert.equal(item.meter, 75);
  assert.equal(item.detail, 'Done on 15 of 20 logged days.');
  assert.equal(item.name, 'Journal');
  assert.equal(item.emoji, '📓');
});

test('one logged day is singular', () => {
  const s = describeCustomHabitInsights(data(habit({ logged: 1, done: 1, rate: 100 })));
  assert.equal(s.items[0].detail, 'Done on 1 of 1 logged day.');
});

test('a bad habit says "happened" instead of "done"', () => {
  const [item] = describeCustomHabitInsights(data(habit({ type: 'bad', done: 3, logged: 10, rate: 30 }))).items;
  assert.equal(item.detail, 'Happened on 3 of 10 logged days.');
  assert.equal(item.kind, 'bad');
});

test('a habit still collecting shows progress and no rate or meter', () => {
  const s = describeCustomHabitInsights(data(habit({ logged: 4, done: 4, ready: false, rate: null })));
  assert.equal(s.status, 'collecting');
  const [item] = s.items;
  assert.equal(item.rateText, null);
  assert.equal(item.meter, null);
  assert.match(item.detail, /4 of 7 days logged/);
});

test('a habit with nothing logged lately says so', () => {
  const [item] = describeCustomHabitInsights(data(habit({ logged: 0, done: 0, ready: false, rate: null }))).items;
  assert.match(item.detail, /Not logged in the last 30 days/);
});

test('a weekly-target habit has counts but no percent', () => {
  const s = describeCustomHabitInsights(data(habit({
    scheduleType: 'weekly_target', logged: 30, done: 12, ready: false, rate: null
  })));
  const [item] = s.items;
  assert.equal(s.status, 'collecting');
  assert.equal(item.rateText, null);
  assert.match(item.detail, /Done on 12 of 30 logged days/);
  assert.match(item.detail, /per week/);
});

test('trend wording: up, down, steady, singular and bad habits', () => {
  const t = (over) => describeCustomHabitInsights(data(habit(over))).items[0].trend;
  assert.deepEqual(t({ change: 30, direction: 'better' }), { tone: 'better', text: 'Up 30 points on the 30 days before.' });
  assert.deepEqual(t({ change: -20, direction: 'worse' }), { tone: 'worse', text: 'Down 20 points on the 30 days before.' });
  assert.deepEqual(t({ change: 3, direction: 'steady' }), { tone: 'steady', text: 'About the same as the 30 days before.' });
  assert.equal(t({ change: 1, direction: 'better' }).text, 'Up 1 point on the 30 days before.');
  // A bad habit that dropped is "better" and still reads "Down".
  assert.deepEqual(t({ type: 'bad', change: -40, direction: 'better' }), { tone: 'better', text: 'Down 40 points on the 30 days before.' });
  assert.deepEqual(t({ type: 'bad', change: 15, direction: 'worse' }), { tone: 'worse', text: 'Up 15 points on the 30 days before.' });
});

test('trend is hidden when missing or malformed', () => {
  const t = (over) => describeCustomHabitInsights(data(habit(over))).items[0].trend;
  assert.equal(t({}), null);
  assert.equal(t({ change: 10, direction: 'sideways' }), null);
  assert.equal(t({ change: 'ten', direction: 'better' }), null);
});

test('weekday wording for a good and a bad habit', () => {
  const w = (over) => describeCustomHabitInsights(data(habit(over))).items[0].weekdayText;
  const days = { bestWeekday: { isoWeekday: 1, rate: 100, logged: 9 }, hardestWeekday: { isoWeekday: 5, rate: 40, logged: 9 } };
  assert.equal(w(days), 'Best on Mondays (100%), hardest on Fridays (40%).');
  assert.equal(w({ ...days, type: 'bad' }), 'Least often on Mondays (100%), most often on Fridays (40%).');
  assert.equal(w({ bestWeekday: { isoWeekday: 7, rate: 90 }, hardestWeekday: { isoWeekday: 3, rate: 20 } }), 'Best on Sundays (90%), hardest on Wednesdays (20%).');
});

test('weekday is hidden when missing or malformed', () => {
  const w = (over) => describeCustomHabitInsights(data(habit(over))).items[0].weekdayText;
  assert.equal(w({}), null);
  assert.equal(w({ bestWeekday: { isoWeekday: 1, rate: 90 }, hardestWeekday: null }), null);
  assert.equal(w({ bestWeekday: { isoWeekday: 8, rate: 90 }, hardestWeekday: { isoWeekday: 2, rate: 10 } }), null);
  assert.equal(w({ bestWeekday: { isoWeekday: 1, rate: 190 }, hardestWeekday: { isoWeekday: 2, rate: 10 } }), null);
});

test('trend and weekday are not shown for a habit without a rate', () => {
  const [item] = describeCustomHabitInsights(data(habit({
    ready: false, rate: null, logged: 3, done: 1, change: 20, direction: 'better',
    bestWeekday: { isoWeekday: 1, rate: 100 }, hardestWeekday: { isoWeekday: 2, rate: 0 }
  }))).items;
  assert.equal(item.trend, null);
  assert.equal(item.weekdayText, null);
});

test('malformed habits are dropped, the rest still show', () => {
  const s = describeCustomHabitInsights(data(
    null,
    habit({ type: 'neutral' }),
    habit({ name: '' }),
    habit({ logged: 'x' }),
    habit({ done: 30, logged: 20 }),
    habit({ key: 'ok', name: 'Walk' })
  ));
  assert.deepEqual(s.items.map((i) => i.name), ['Walk']);
});

test('a missing emoji falls back to a star and keys are strings', () => {
  const [item] = describeCustomHabitInsights(data(habit({ emoji: '', key: 12 }))).items;
  assert.equal(item.emoji, '⭐');
  assert.equal(item.key, '12');
});

test('a mix with one rate is "ready" and keeps order', () => {
  const s = describeCustomHabitInsights(data(
    habit({ key: 'a', name: 'A', ready: false, rate: null, logged: 2, done: 2 }),
    habit({ key: 'b', name: 'B' })
  ));
  assert.equal(s.status, 'ready');
  assert.deepEqual(s.items.map((i) => i.name), ['A', 'B']);
});

test('settings fall back when the server omits them', () => {
  const s = describeCustomHabitInsights({ habits: [habit({ ready: false, rate: null, logged: 2, done: 1 })] });
  assert.match(s.items[0].detail, /2 of 7 days/);
  const empty = describeCustomHabitInsights({ habits: [habit({ ready: false, rate: null, logged: 0, done: 0 })] });
  assert.match(empty.items[0].detail, /last 30 days/);
});

test('the Dashboard loads the data and shows the card in the Insights tab', () => {
  const dashboard = read('src/pages/Dashboard.jsx');
  assert.match(dashboard, /import CustomHabitInsightsCard from '\.\.\/components\/CustomHabitInsightsCard'/);
  assert.match(dashboard, /const \[customHabitInsights, setCustomHabitInsights\] = useState\(null\)/);
  assert.match(dashboard, /setCustomHabitInsights\(insights\.customHabitInsights \|\| null\)/);

  const insightsTab = dashboard.slice(dashboard.indexOf("{tab === 'insights' && ("));
  assert.match(insightsTab, /<CustomHabitInsightsCard data=\{customHabitInsights\} \/>/);
  assert.ok(
    insightsTab.indexOf('<CustomHabitInsightsCard') > insightsTab.indexOf('<MoodHabitCard'),
    'shown after the mood card'
  );
});

test('the card is accessible and uses the shared description', () => {
  const card = read('src/components/CustomHabitInsightsCard.jsx');
  assert.match(card, /describeCustomHabitInsights\(data\)/);
  assert.match(card, /aria-labelledby="custom-habit-insights-title"/);
  assert.match(card, /id="custom-habit-insights-title"/);
  assert.match(card, /role="img"/);
  assert.match(card, /aria-hidden="true"/);
  assert.doesNotMatch(card, /color-danger/);
});

test('edge values: done just above logged, rate 101, rate without ready, custom minimum', () => {
  assert.deepEqual(describeCustomHabitInsights(data(habit({ logged: 5, done: 6 }))).items, []);
  const w = describeCustomHabitInsights(data(habit({
    bestWeekday: { isoWeekday: 1, rate: 101 }, hardestWeekday: { isoWeekday: 2, rate: 10 }
  }))).items[0].weekdayText;
  assert.equal(w, null);
  const unready = describeCustomHabitInsights(data(habit({ ready: false, rate: 50, logged: 3, done: 2 }))).items[0];
  assert.equal(unready.meter, null);
  assert.equal(unready.rateText, null);
  const custom = describeCustomHabitInsights({ minLogged: 6, habits: [habit({ ready: false, rate: null, logged: 2, done: 1 })] });
  assert.match(custom.items[0].detail, /2 of 6 days/);
});