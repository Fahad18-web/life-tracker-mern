'use strict';

/**
 * Golden tests for Entry scoring and grading.
 *
 * Formula under test (models/Entry.js, pre-save hook):
 *   goodScore = goodDone / goodTotal * 100
 *   badScore  = badDone  / badTotal  * 100
 *   netScore  = Math.round(goodScore - badScore * 0.5)
 *   grade     = A >= 85, B >= 70, C >= 55, D >= 40, otherwise F
 *
 * Expected values below were calculated by hand, NOT by calling the formula,
 * so a silent change to the weights or thresholds will fail these tests.
 *
 * Default habits: 8 good + 5 bad. Custom habits are added to the denominators
 * whether or not they were completed.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const Entry = require('../models/Entry');

const GOOD_KEYS = [
  'morning', 'exercise', 'reading', 'prayer',
  'coding', 'sleep', 'diet', 'hydration'
];
const BAD_KEYS = ['social', 'procrastination', 'junk', 'late', 'fajr'];

/**
 * Builds an entry and runs only the model's pre-save hook (no database).
 *
 * @param {object} o
 * @param {number} [o.good=0]       default good habits done (0-8)
 * @param {number} [o.bad=0]        default bad habits done (0-5)
 * @param {boolean[]} [o.customGood=[]] one flag per custom good habit (completed?)
 * @param {boolean[]} [o.customBad=[]]  one flag per custom bad habit (completed?)
 */
async function score({ good = 0, bad = 0, customGood = [], customBad = [] } = {}) {
  const doc = new Entry({
    userId: new mongoose.Types.ObjectId(),
    date: '2026-03-10',
    mood: 3,
    good: Object.fromEntries(GOOD_KEYS.map((k, i) => [k, i < good])),
    bad: Object.fromEntries(BAD_KEYS.map((k, i) => [k, i < bad])),
    customHabits: [
      ...customGood.map((completed, i) => ({
        name: `good-${i}`, type: 'good', completed
      })),
      ...customBad.map((completed, i) => ({
        name: `bad-${i}`, type: 'bad', completed
      }))
    ]
  });

  await new Promise((resolve, reject) => {
    Entry.schema.s.hooks.execPre('save', doc, [], (err) =>
      err ? reject(err) : resolve()
    );
  });

  return { netScore: doc.netScore, grade: doc.grade };
}

const flags = (done, total) => Array.from({ length: total }, (_, i) => i < done);

// ── Golden table ──────────────────────────────────────
// [description, input, expected netScore, expected grade]
const GOLDEN = [
  // Extremes
  ['nothing logged',                      {},                                           0,   'F'],
  ['all good, no bad',                    { good: 8 },                                  100, 'A'],
  ['all good and all bad',                { good: 8, bad: 5 },                          50,  'D'],
  ['no good, all bad (score can be negative)', { bad: 5 },                              -50, 'F'],

  // Default habits only
  ['7/8 good (87.5 rounds up)',           { good: 7 },                                  88,  'A'],
  ['6/8 good',                            { good: 6 },                                  75,  'B'],
  ['5/8 good (62.5 rounds up)',           { good: 5 },                                  63,  'C'],
  ['4/8 good',                            { good: 4 },                                  50,  'D'],
  ['3/8 good (37.5 rounds up)',           { good: 3 },                                  38,  'F'],
  ['all good, 1/5 bad',                   { good: 8, bad: 1 },                          90,  'A'],
  ['all good, 2/5 bad',                   { good: 8, bad: 2 },                          80,  'B'],
  ['all good, 3/5 bad',                   { good: 8, bad: 3 },                          70,  'B'],
  ['all good, 4/5 bad',                   { good: 8, bad: 4 },                          60,  'C'],

  // Exact grade boundaries and the value just below each
  ['boundary A: exactly 85',              { good: 8, customBad: flags(3, 5) },          85,  'A'],
  ['just below A: 84',                    { good: 7, customBad: flags(1, 9) },          84,  'B'],
  ['boundary B: exactly 70',              { good: 8, bad: 3 },                          70,  'B'],
  ['just below B: 69',                    { good: 8, customBad: flags(8, 8) },          69,  'C'],
  ['boundary C: exactly 55',              { good: 6, bad: 2 },                          55,  'C'],
  ['just below C: 54',                    { good: 6, customBad: flags(5, 7) },          54,  'D'],
  ['boundary D: exactly 40',              { good: 4, bad: 1 },                          40,  'D'],
  ['just below D: 39',                    { good: 4, customBad: flags(2, 4) },          39,  'F'],

  // Custom habits
  ['custom good habits both done',        { customGood: [true, true] },                 20,  'F'],
  ['9 of 10 good (one custom skipped)',   { good: 8, customGood: [true, false] },       90,  'A'],
  ['uncompleted custom good lowers score', { good: 8, customGood: [false, false] },     80,  'B'],
  ['completed custom good keeps 100',     { good: 8, customGood: [true, true] },        100, 'A'],
  ['uncompleted custom bad habits carry no penalty',
                                          { good: 8, customBad: [false, false] },       100, 'A'],
  ['custom bad done adds penalty',        { good: 8, customBad: [true] },               92,  'A']
];

for (const [description, input, expectedScore, expectedGrade] of GOLDEN) {
  test(`golden: ${description} -> ${expectedScore} / ${expectedGrade}`, async () => {
    const result = await score(input);
    assert.equal(result.netScore, expectedScore);
    assert.equal(result.grade, expectedGrade);
  });
}

// ── Behavioural properties ────────────────────────────

test('score is recomputed from current values on every save', async () => {
  const doc = new Entry({
    userId: new mongoose.Types.ObjectId(),
    date: '2026-03-10',
    mood: 3,
    good: { morning: true, exercise: true, reading: true, prayer: true }
  });
  const run = () =>
    new Promise((resolve, reject) =>
      Entry.schema.s.hooks.execPre('save', doc, [], (e) => (e ? reject(e) : resolve()))
    );

  await run();
  assert.equal(doc.netScore, 50);
  assert.equal(doc.grade, 'D');

  doc.good.coding = true;
  doc.good.sleep = true;
  await run();
  assert.equal(doc.netScore, 75);
  assert.equal(doc.grade, 'B');
});

test('a missing customHabits list behaves like an empty list', async () => {
  const doc = new Entry({
    userId: new mongoose.Types.ObjectId(),
    date: '2026-03-10',
    mood: 3,
    good: { morning: true }
  });
  doc.customHabits = undefined;
  await new Promise((resolve, reject) =>
    Entry.schema.s.hooks.execPre('save', doc, [], (e) => (e ? reject(e) : resolve()))
  );
  assert.equal(doc.netScore, 13); // 1/8 = 12.5 -> 13
  assert.equal(doc.grade, 'F');
});

test('a bad habit never raises the score', async () => {
  for (let good = 0; good <= 8; good++) {
    const clean = await score({ good });
    const withBad = await score({ good, bad: 1 });
    assert.ok(withBad.netScore < clean.netScore, `good=${good}`);
  }
});

test('a good habit never lowers the score', async () => {
  for (let bad = 0; bad <= 5; bad++) {
    let previous = -Infinity;
    for (let good = 0; good <= 8; good++) {
      const { netScore } = await score({ good, bad });
      assert.ok(netScore > previous, `bad=${bad} good=${good}`);
      previous = netScore;
    }
  }
});

test('grade is always one of A, B, C, D or F and matches the score band', async () => {
  for (let good = 0; good <= 8; good++) {
    for (let bad = 0; bad <= 5; bad++) {
      const { netScore, grade } = await score({ good, bad });
      const expected =
        netScore >= 85 ? 'A' :
        netScore >= 70 ? 'B' :
        netScore >= 55 ? 'C' :
        netScore >= 40 ? 'D' : 'F';
      assert.equal(grade, expected, `good=${good} bad=${bad} score=${netScore}`);
    }
  }
});