import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  PLAN_MAX_LENGTH,
  SUGGESTED_CUES,
  getSuggestedCues,
  cleanPlanInput,
  validatePlan,
  describePlan,
  planChanged
} from '../src/utils/replacementPlan.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.resolve(here, '..', rel), 'utf8');

const pair = (plan, over = {}) => ({ goodHabitLabel: 'Quality Sleep', badHabit: 'late', plan, ...over });

test('the limit matches the server (120)', () => {
  assert.equal(PLAN_MAX_LENGTH, 120);
});

test('a full plan reads as one sentence', () => {
  const d = describePlan(pair({ cue: 'It is 11 pm', action: 'put the phone away' }));
  assert.equal(d.sentence, 'If it is 11 pm, then I will put the phone away.');
  assert.equal(d.usesHabitName, false);
});

test('leading "if" / "when" and "I will" are not repeated', () => {
  assert.equal(
    describePlan(pair({ cue: 'When I am bored.', action: 'I will read a page!' })).sentence,
    'If I am bored, then I will read a page.'
  );
  assert.equal(describePlan(pair({ cue: 'if tired', action: '' })).sentence, 'If tired, then I will Quality Sleep.');
  assert.equal(describePlan(pair({ cue: 'WHEN late', action: 'sleep' })).sentence, 'If late, then I will sleep.');
});

test('a words that merely start with "if" or "when" are kept', () => {
  assert.equal(describePlan(pair({ cue: 'Iffy mood', action: 'walk' })).sentence, 'If Iffy mood, then I will walk.');
  assert.equal(describePlan(pair({ cue: 'Whenever I scroll', action: 'walk' })).sentence, 'If Whenever I scroll, then I will walk.');
});

test('an empty action falls back to the replacement habit name', () => {
  const d = describePlan(pair({ cue: 'I feel tired', action: '' }));
  assert.equal(d.sentence, 'If I feel tired, then I will Quality Sleep.');
  assert.equal(d.usesHabitName, true);
});

test('no plan, a damaged plan or no usable action means nothing to show', () => {
  for (const p of [undefined, null, {}, { cue: '' }, { cue: '   ', action: 'x' }, { cue: 5, action: 'x' }]) {
    assert.equal(describePlan(pair(p)), null);
  }
  assert.equal(describePlan({ plan: { cue: 'x' } }), null);
  assert.equal(describePlan(undefined), null);
});

test('spaces are tidied in the sentence', () => {
  assert.equal(
    describePlan(pair({ cue: '  I   feel\n tired ', action: ' rest   up ' })).sentence,
    'If I feel tired, then I will rest up.'
  );
});

test('cleanPlanInput tidies both parts and never returns non-text', () => {
  assert.deepEqual(cleanPlanInput({ cue: '  a   b ', action: ' c ' }), { cue: 'a b', action: 'c' });
  assert.deepEqual(cleanPlanInput(undefined), { cue: '', action: '' });
  assert.deepEqual(cleanPlanInput({ cue: 5, action: null }), { cue: '', action: '' });
});

test('validatePlan: empty and full plans are fine', () => {
  assert.equal(validatePlan({ cue: '', action: '' }), '');
  assert.equal(validatePlan({ cue: 'x', action: '' }), '');
  assert.equal(validatePlan({ cue: 'x', action: 'y' }), '');
});

test('validatePlan: an action without a cue is refused', () => {
  assert.match(validatePlan({ cue: '  ', action: 'y' }), /"If" part/);
});

test('validatePlan: 120 is fine, 121 is not, and spaces do not count', () => {
  assert.equal(validatePlan({ cue: 'a'.repeat(120) }), '');
  assert.match(validatePlan({ cue: 'a'.repeat(121) }), /"If".*120/);
  assert.match(validatePlan({ cue: 'x', action: 'b'.repeat(121) }), /"then".*120/);
  assert.equal(validatePlan({ cue: `  ${'a'.repeat(120)}  ` }), '');
  assert.equal(validatePlan({ cue: 'x', action: 'b'.repeat(120) }), '');
});

test('planChanged compares tidied text', () => {
  const p = pair({ cue: 'a', action: 'b' });
  assert.equal(planChanged(p, { cue: ' a ', action: 'b' }), false);
  assert.equal(planChanged(p, { cue: 'a', action: 'c' }), true);
  assert.equal(planChanged(p, { cue: 'z', action: 'b' }), true);
  assert.equal(planChanged(pair(undefined), { cue: '', action: '' }), false);
  assert.equal(planChanged(pair(undefined), { cue: 'a', action: '' }), true);
});

test('suggestions exist for every built-in hard habit and none for custom keys', () => {
  for (const key of ['social', 'procrastination', 'junk', 'late', 'fajr']) {
    assert.equal(getSuggestedCues(key).length, 2, key);
    for (const text of SUGGESTED_CUES[key]) assert.ok(text.length > 0 && text.length <= PLAN_MAX_LENGTH);
  }
  assert.deepEqual(getSuggestedCues('64b000000000000000000001'), []);
  assert.deepEqual(getSuggestedCues('toString'), []);
  assert.deepEqual(getSuggestedCues(undefined), []);
});

// ── Wiring ────────────────────────────────────────────

test('the API calls the plan endpoint with the plan in the body', () => {
  const api = read('src/api/habitReplacementAPI.js');
  assert.match(api, /updatePairPlan = \(id, plan\)/);
  assert.match(api, /api\.patch\(`\/habit-replacements\/\$\{id\}\/plan`, \{ plan \}\)/);
});

test('the page sends the plan when creating a pair and checks it first', () => {
  const page = read('src/pages/HabitReplacementPage.jsx');
  assert.match(page, /plan: cleanPlanInput\(newPlan\)/);
  assert.match(page, /validatePlan\(newPlan\)/);
  assert.ok(page.indexOf('validatePlan(newPlan)') < page.indexOf('await createPair('));
  assert.match(page, /setNewPlan\(\{ cue: '', action: '' \}\)/);
});

test('the page can add, edit and remove a plan on an existing pair', () => {
  const page = read('src/pages/HabitReplacementPage.jsx');
  assert.match(page, /await updatePairPlan\(pair\._id, cleanPlanInput\(draft\)\)/);
  assert.match(page, /savePlan\(pair, planDraft\)/);
  assert.match(page, /savePlan\(pair, \{ cue: '', action: '' \}\)/);
  assert.match(page, /describePlan\(pair\)\?\.sentence/);
  assert.match(page, /Add plan/);
  assert.match(page, /Remove plan/);
});

test('suggestions come only from built-in hard habits', () => {
  const page = read('src/pages/HabitReplacementPage.jsx');
  assert.match(page, /pair\.isCustomBad \? \[\] : getSuggestedCues\(pair\.badHabit\)/);
  assert.match(page, /getSuggestedCues\(selectedBad\)/);
});

test('the fields are labelled inputs with the shared length limit', () => {
  const fields = read('src/components/ReplacementPlanFields.jsx');
  assert.match(fields, /htmlFor=\{`\$\{idPrefix\}-cue`\}/);
  assert.match(fields, /id=\{`\$\{idPrefix\}-cue`\}/);
  assert.match(fields, /htmlFor=\{`\$\{idPrefix\}-action`\}/);
  assert.match(fields, /id=\{`\$\{idPrefix\}-action`\}/);
  assert.equal((fields.match(/maxLength=\{PLAN_MAX_LENGTH\}/g) || []).length, 2);
  assert.doesNotMatch(fields, /dangerouslySetInnerHTML/);
});

test('earlier page behaviour is kept (unlogged dot, window and rules)', () => {
  const page = read('src/pages/HabitReplacementPage.jsx');
  assert.match(page, /unlogged: 'var\(--color-border\)'/);
  assert.match(page, /title=\{d === 'unlogged' \? 'not logged' : d\}/);
  assert.match(page, /handleRulesChange\(pair\._id/);
});

test('a common opening word is lower-cased after "If"; names and "I" are kept', () => {
  const sentence = (cue) => describePlan(pair({ cue, action: 'walk' })).sentence;
  assert.equal(sentence('My alarm rings for Fajr'), 'If my alarm rings for Fajr, then I will walk.');
  assert.equal(sentence('After Isha'), 'If after Isha, then I will walk.');
  assert.equal(sentence('Fajr alarm rings'), 'If Fajr alarm rings, then I will walk.');
  assert.equal(sentence('I am bored'), 'If I am bored, then I will walk.');
  assert.equal(sentence('IT is slow'), 'If IT is slow, then I will walk.');
  assert.equal(sentence('Itchy mood'), 'If Itchy mood, then I will walk.');
  assert.equal(sentence('it is late'), 'If it is late, then I will walk.');
});