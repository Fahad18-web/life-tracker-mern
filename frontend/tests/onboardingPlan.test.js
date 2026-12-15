import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  GOOD_KEYS, BAD_KEYS, readSelection, resolveTracked, toggleKey, selectionFromChoice
} from '../src/utils/trackedHabits.js';
import { calcDayScore } from '../src/utils/dayScore.js';
import {
  MAX_ONBOARDING_CUSTOM, addCustomDraft, removeCustomDraft, canContinueFromHabits,
  pairOptions, canOfferPair, keepOrFirst
} from '../src/utils/onboardingPlan.js';

// ── trackedHabits ─────────────────────────────────────
test('catalog keys match the server catalog', () => {
  assert.deepEqual([...GOOD_KEYS], ['morning', 'exercise', 'reading', 'prayer', 'coding', 'sleep', 'diet', 'hydration']);
  assert.deepEqual([...BAD_KEYS], ['social', 'procrastination', 'junk', 'late', 'fajr']);
});

test('readSelection: missing or damaged means no selection', () => {
  for (const v of [undefined, null, 'x', 5, [], {}, { good: 'a', bad: [] }, { good: [], bad: null }]) {
    assert.equal(readSelection(v), null);
  }
});

test('readSelection keeps catalog order and drops unknown keys', () => {
  assert.deepEqual(readSelection({ good: ['reading', 'bogus', 'morning'], bad: ['junk', 'social'] }),
    { good: ['morning', 'reading'], bad: ['social', 'junk'] });
});

test('readSelection keeps an intentionally empty bad list', () => {
  assert.deepEqual(readSelection({ good: ['morning'], bad: [] }), { good: ['morning'], bad: [] });
});

test('resolveTracked: no selection tracks everything', () => {
  assert.deepEqual(resolveTracked(null), { good: [...GOOD_KEYS], bad: [...BAD_KEYS] });
  assert.deepEqual(resolveTracked({ good: ['coding'], bad: [] }), { good: ['coding'], bad: [] });
});

test('toggleKey adds and removes without mutating', () => {
  const a = ['x'];
  assert.deepEqual(toggleKey(a, 'y'), ['x', 'y']);
  assert.deepEqual(toggleKey(a, 'x'), []);
  assert.deepEqual(a, ['x']);
});

test('selectionFromChoice: everything chosen saves null, otherwise the lists', () => {
  assert.equal(selectionFromChoice([...GOOD_KEYS], [...BAD_KEYS]), null);
  assert.deepEqual(selectionFromChoice(['reading', 'morning'], []), { good: ['morning', 'reading'], bad: [] });
  assert.notEqual(selectionFromChoice([...GOOD_KEYS], BAD_KEYS.slice(1)), null);
  assert.notEqual(selectionFromChoice(GOOD_KEYS.slice(1), [...BAD_KEYS]), null);
});

// ── dayScore ──────────────────────────────────────────
const allGood = Object.fromEntries(GOOD_KEYS.map((k) => [k, false]));
const allBad = Object.fromEntries(BAD_KEYS.map((k) => [k, false]));

test('score without a selection is the old formula over all built-ins', () => {
  const good = { ...allGood, morning: true, exercise: true, reading: true, prayer: true };
  const bad = { ...allBad, social: true };
  // good 4/8 = 50, bad 1/5 = 20 -> 50 - 10 = 40
  assert.equal(calcDayScore({ good, bad, customHabits: [], customStates: {} }), 40);
});

test('score counts only tracked built-ins', () => {
  const good = { ...allGood, morning: true };
  const tracked = { good: ['morning', 'exercise'], bad: [] };
  assert.equal(calcDayScore({ good, bad: allBad, customHabits: [], customStates: {}, tracked }), 50);
});

test('an untracked habit that is ticked does not count', () => {
  const good = { ...allGood, morning: true, coding: true };
  const tracked = { good: ['morning'], bad: [] };
  assert.equal(calcDayScore({ good, bad: allBad, customHabits: [], customStates: {}, tracked }), 100);
});

test('custom habits join the denominators', () => {
  const customHabits = [{ _id: 'a', type: 'good' }, { _id: 'b', type: 'bad' }];
  const tracked = { good: ['morning'], bad: [] };
  const s = calcDayScore({ good: { ...allGood, morning: true }, bad: allBad, customHabits, customStates: { a: true, b: true }, tracked });
  assert.equal(s, 100 - 50); // good 2/2 = 100, bad 1/1 = 100 -> 100 - 50
});

test('no habits in a group gives 0 for that side, never NaN', () => {
  const s = calcDayScore({ good: allGood, bad: allBad, customHabits: [], customStates: {}, tracked: { good: [], bad: [] } });
  assert.equal(s, 0);
});

test('rounding follows Math.round (half up)', () => {
  // 1 of 8 good = 12.5 -> 13
  assert.equal(calcDayScore({ good: { ...allGood, morning: true }, bad: allBad, customHabits: [], customStates: {} }), 13);
});

// ── onboardingPlan ────────────────────────────────────
test('addCustomDraft trims, tags the type and gives an emoji', () => {
  const r = addCustomDraft([], '  Walk   30 min ', 'good');
  assert.deepEqual(r.drafts, [{ name: 'Walk 30 min', type: 'good', emoji: '✨' }]);
  assert.equal(addCustomDraft([], 'Vape', 'bad').drafts[0].emoji, '⚠️');
});

test('addCustomDraft rejects empty, bad type, duplicates and built-in names', () => {
  assert.ok(addCustomDraft([], '   ', 'good').error);
  assert.ok(addCustomDraft([], 'x', 'other').error);
  const one = addCustomDraft([], 'Journal', 'good').drafts;
  assert.ok(addCustomDraft(one, ' journal ', 'bad').error);
  assert.ok(addCustomDraft([], 'exercise', 'good').error);
});

test('addCustomDraft enforces the onboarding limit at the boundary', () => {
  let d = [];
  for (let i = 0; i < MAX_ONBOARDING_CUSTOM; i += 1) d = addCustomDraft(d, `Habit ${i}`, 'good').drafts;
  assert.equal(d.length, MAX_ONBOARDING_CUSTOM);
  assert.ok(addCustomDraft(d, 'One more', 'good').error);
});

test('addCustomDraft keeps names within the 40 character cap', () => {
  assert.equal(addCustomDraft([], 'a'.repeat(60), 'good').drafts[0].name.length, 40);
});

test('removeCustomDraft removes by name only', () => {
  const d = [{ name: 'a', type: 'good' }, { name: 'b', type: 'bad' }];
  assert.deepEqual(removeCustomDraft(d, 'a'), [{ name: 'b', type: 'bad' }]);
});

test('canContinueFromHabits needs one good habit, built-in or custom', () => {
  assert.equal(canContinueFromHabits({ goodChosen: [], customDrafts: [] }), false);
  assert.equal(canContinueFromHabits({ goodChosen: [], customDrafts: [{ type: 'bad' }] }), false);
  assert.equal(canContinueFromHabits({ goodChosen: [], customDrafts: [{ type: 'good' }] }), true);
  assert.equal(canContinueFromHabits({ goodChosen: ['morning'], customDrafts: [] }), true);
});

test('pairOptions only offers selected built-ins, in catalog order', () => {
  const o = pairOptions({ goodChosen: ['reading', 'morning'], badChosen: ['late'] });
  assert.deepEqual(o.good.map((h) => h.key), ['morning', 'reading']);
  assert.deepEqual(o.bad.map((h) => h.key), ['late']);
});

test('canOfferPair needs both sides; keepOrFirst repairs a stale choice', () => {
  assert.equal(canOfferPair({ bad: [], good: [{ key: 'a' }] }), false);
  assert.equal(canOfferPair({ bad: [{ key: 'b' }], good: [] }), false);
  assert.equal(canOfferPair({ bad: [{ key: 'b' }], good: [{ key: 'a' }] }), true);
  assert.equal(keepOrFirst('x', [{ key: 'a' }, { key: 'b' }]), 'a');
  assert.equal(keepOrFirst('b', [{ key: 'a' }, { key: 'b' }]), 'b');
  assert.equal(keepOrFirst('x', []), '');
});

// ── wiring ────────────────────────────────────────────
const log = readFileSync(new URL('../src/pages/Log.jsx', import.meta.url), 'utf8');

test('Log shows only tracked built-in habits and scores on them', () => {
  assert.match(log, /resolveTracked\(user\?\.preferences\?\.trackedHabits\)/);
  assert.match(log, /Object\.keys\(INITIAL_GOOD\)\.filter\(\(key\) => tracked\.good\.includes\(key\)\)/);
  assert.match(log, /Object\.keys\(INITIAL_BAD\)\.filter\(\(key\) => tracked\.bad\.includes\(key\)\)/);
  assert.match(log, /calcScore\(good, bad, customHabits, customStates, tracked\)/);
});

const onb = readFileSync(new URL('../src/pages/Onboarding.jsx', import.meta.url), 'utf8');

test('Onboarding uses Astryx components and no raw Tailwind buttons', () => {
  for (const c of ['Card', 'Button', 'Stepper', 'SelectableCard', 'TextInput', 'Banner', 'Heading']) {
    assert.match(onb, new RegExp(`from '@astryxdesign/core/${c}'`));
  }
  assert.doesNotMatch(onb, /<button\b/);
});

test('Onboarding saves the selection first, then custom habits, pair, completion', () => {
  const order = ['updatePrefs({ trackedHabits: selection })', 'createCustomHabit(', 'createPair(', 'completeOnboarding()']
    .map((s) => onb.indexOf(s));
  assert.ok(order.every((i) => i > 0));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
});

test('Onboarding saves null when everything is chosen, and never duplicates custom habits on retry', () => {
  assert.match(onb, /selectionFromChoice\(goodChosen, badChosen\)/);
  assert.match(onb, /created\.current\.has\(d\.name\)/);
  assert.match(onb, /err\?\.response\?\.status !== 400/);
});

test('Onboarding keeps the saved selection in the user object', () => {
  assert.match(onb, /prefsRes\?\.data\?\.preferences/);
});
// ── Stage 3: replacement pairs on the Log page ────────
import { visiblePairs } from '../src/utils/trackedHabits.js';

test('visiblePairs hides pairs that use an untracked built-in habit', () => {
  const pairs = [
    { _id: 1, badHabit: 'social', goodHabit: 'reading' },
    { _id: 2, badHabit: 'junk', goodHabit: 'reading' },
    { _id: 3, badHabit: 'social', goodHabit: 'coding' }
  ];
  const tracked = { good: ['reading'], bad: ['social'] };
  assert.deepEqual(visiblePairs(pairs, tracked).map((p) => p._id), [1]);
});

test('visiblePairs always keeps custom habit sides', () => {
  const pairs = [
    { _id: 1, badHabit: 'abc', isCustomBad: true, goodHabit: 'reading' },
    { _id: 2, badHabit: 'social', goodHabit: 'xyz', isCustomGood: true },
    { _id: 3, badHabit: 'a', isCustomBad: true, goodHabit: 'b', isCustomGood: true }
  ];
  const tracked = { good: ['reading'], bad: ['social'] };
  assert.deepEqual(visiblePairs(pairs, tracked).map((p) => p._id), [1, 2, 3]);
  assert.deepEqual(visiblePairs(pairs, { good: [], bad: [] }).map((p) => p._id), [3]);
});

test('visiblePairs shows everything without a selection and tolerates bad input', () => {
  const pairs = [{ _id: 1, badHabit: 'junk', goodHabit: 'diet' }];
  assert.equal(visiblePairs(pairs, null).length, 1);
  assert.deepEqual(visiblePairs(undefined, null), []);
  assert.deepEqual(visiblePairs([null], null), []);
});

test('ReplacementCoach filters pairs by what is tracked and Log passes the selection', () => {
  const coach = readFileSync(new URL('../src/components/log/ReplacementCoach.jsx', import.meta.url), 'utf8');
  assert.match(coach, /visiblePairs\(allPairs, tracked\)/);
  assert.match(coach, /allPairs\.length > 0 && pairs\.length === 0\) return null/);
  assert.match(log, /tracked=\{tracked\}/);
});