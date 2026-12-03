import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.resolve(here, '..', rel), 'utf8');

const streak = read('src/components/StreakVisualization.jsx');
const replacements = read('src/pages/HabitReplacementPage.jsx');
const recovery = read('src/utils/streakRecovery.js');

test('the weekly strip calls an empty day "not logged", not "missed"', () => {
  assert.match(streak, /Grey = not logged\./);
  assert.doesNotMatch(streak, /Grey = missed/);
});

test('an unlogged replacement day is a neutral dot, not a red one', () => {
  assert.match(replacements, /unlogged:\s*'var\(--color-border\)'/);
  // A day that is not logged must never be drawn with the danger colour.
  assert.doesNotMatch(replacements, /unlogged:\s*'var\(--color-danger\)'/);
  // Real slips keep their red dot.
  assert.match(replacements, /failed:\s*'var\(--color-danger\)'/);
});

test('the unlogged dot has a friendly tooltip', () => {
  assert.match(replacements, /title=\{d === 'unlogged' \? 'not logged' : d\}/);
});

test('the comeback message does not say the user missed a day', () => {
  assert.match(recovery, /You have not logged for a day \(or more\)\./);
  assert.doesNotMatch(recovery, /You missed a day/);
});

test('the comeback message keeps its encouraging, no-guilt tone', () => {
  assert.match(recovery, /no guilt, just show up/);
});