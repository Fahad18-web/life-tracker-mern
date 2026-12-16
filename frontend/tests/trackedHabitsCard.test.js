import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GOOD_KEYS, BAD_KEYS, selectionChanged, userWithSelection } from '../src/utils/trackedHabits.js';

const read = (rel) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

// ── selectionChanged ──────────────────────────────────
test('selectionChanged: nothing saved and everything chosen is not a change', () => {
  assert.equal(selectionChanged(null, [...GOOD_KEYS], [...BAD_KEYS]), false);
  assert.equal(selectionChanged(undefined, [...GOOD_KEYS], [...BAD_KEYS]), false);
});

test('selectionChanged: unticking a habit is a change when nothing was saved', () => {
  assert.equal(selectionChanged(null, GOOD_KEYS.slice(1), [...BAD_KEYS]), true);
  assert.equal(selectionChanged(null, [...GOOD_KEYS], BAD_KEYS.slice(1)), true);
});

test('selectionChanged ignores order and compares against the saved lists', () => {
  const saved = { good: ['morning', 'reading'], bad: ['junk'] };
  assert.equal(selectionChanged(saved, ['reading', 'morning'], ['junk']), false);
  assert.equal(selectionChanged(saved, ['morning'], ['junk']), true);
  assert.equal(selectionChanged(saved, ['morning', 'reading'], []), true);
  assert.equal(selectionChanged(saved, ['morning', 'reading', 'coding'], ['junk']), true);
});

test('selectionChanged treats a damaged saved value as "everything"', () => {
  assert.equal(selectionChanged({ good: 'x' }, [...GOOD_KEYS], [...BAD_KEYS]), false);
});

// ── userWithSelection ─────────────────────────────────
test('userWithSelection keeps the rest of the user and preferences', () => {
  const user = { name: 'A', preferences: { ramadanMode: true, trackedHabits: null } };
  const sel = { good: ['morning'], bad: [] };
  const next = userWithSelection(user, sel, { ramadanMode: true, trackedHabits: sel });
  assert.deepEqual(next, { name: 'A', preferences: { ramadanMode: true, trackedHabits: sel } });
  assert.equal(user.preferences.trackedHabits, null); // not mutated
});

test('userWithSelection stores null when everything is tracked again', () => {
  const user = { preferences: { trackedHabits: { good: ['morning'], bad: [] } } };
  assert.equal(userWithSelection(user, null, { trackedHabits: null }).preferences.trackedHabits, null);
  // Server reply without the key: falls back to what was sent.
  assert.equal(userWithSelection(user, null, {}).preferences.trackedHabits, null);
});

test('userWithSelection falls back to the sent selection without a usable reply', () => {
  const sel = { good: ['coding'], bad: [] };
  assert.deepEqual(userWithSelection({ preferences: {} }, sel, undefined).preferences.trackedHabits, sel);
  assert.deepEqual(userWithSelection({}, sel, null).preferences.trackedHabits, sel);
});

test('userWithSelection prefers the server reply over the sent value', () => {
  const sent = { good: ['coding', 'diet'], bad: [] };
  const served = { good: ['coding'], bad: [] };
  assert.deepEqual(userWithSelection({}, sent, { trackedHabits: served }).preferences.trackedHabits, served);
});

// ── wiring ────────────────────────────────────────────
const card = read('src/components/TrackedHabitsCard.jsx');
const manage = read('src/pages/ManageHabits.jsx');

test('the card saves through PUT /auth/preferences with a null-when-all selection', () => {
  assert.match(card, /selectionFromChoice\(good, bad\)/);
  assert.match(card, /updatePrefs\(\{ trackedHabits: selection \}\)/);
  assert.match(card, /updateUser\(userWithSelection\(user, selection, res\?\.data\?\.preferences\)\)/);
});

test('the card blocks saving without a change or without any good habit', () => {
  assert.match(card, /good\.length \+ customGoodCount === 0/);
  assert.match(card, /isDisabled=\{!changed \|\| noGood\}/);
});

test('the card is built with Astryx and has no raw buttons', () => {
  for (const c of ['Card', 'Button', 'Banner', 'Heading', 'SelectableCard']) {
    assert.match(card, new RegExp(`from '@astryxdesign/core/${c}'`));
  }
  assert.doesNotMatch(card, /<button\b/);
});

test('Manage Habits shows the card and passes the custom good habit count', () => {
  assert.match(manage, /import TrackedHabitsCard from '\.\.\/components\/TrackedHabitsCard'/);
  assert.match(manage, /<TrackedHabitsCard customGoodCount=\{goodHabits\.length\} \/>/);
});

test('userWithSelection never leaves trackedHabits undefined', () => {
  const next = userWithSelection({ preferences: {} }, undefined, undefined);
  assert.equal(Object.hasOwn(next.preferences, 'trackedHabits'), true);
  assert.equal(next.preferences.trackedHabits, null);
});