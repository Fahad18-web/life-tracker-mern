import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.resolve(here, '..', rel), 'utf8');

const log = read('src/pages/Log.jsx');
const streak = read('src/components/StreakVisualization.jsx');

// ── Log ───────────────────────────────────────────────

test('Log loads the built-in schedules alongside habits and today\'s entry', () => {
  assert.match(log, /import \{ fetchHabitSchedules \} from '\.\.\/api\/habitSchedulesAPI'/);
  assert.match(log, /Promise\.allSettled\(\[\s*fetchCustomHabits\(\),\s*fetchEntryDate\(today\),\s*fetchHabitSchedules\(\)\s*\]\)/);
});

test('a failed schedule request falls back to no schedules', () => {
  assert.match(log, /schedulesRes\.status === 'fulfilled'\s*\?\s*schedulesRes\.value\.data\.schedules \|\| \{\}\s*:\s*\{\}/);
});

test('built-in habits show a hint for today from their schedule', () => {
  assert.match(log, /hint=\{getTodayStatus\(builtInSchedules\[key\]\?\.schedule, today\)\.text\}/);
});

test('custom good habits show a hint from their own schedule', () => {
  assert.match(log, /hint=\{getTodayStatus\(h\.schedule, today\)\.text\}/);
});

test('bad habits never get a schedule hint', () => {
  const hard = log.slice(log.indexOf('{/* Hard Moments */}'), log.indexOf('{/* Mood */}'));
  assert.doesNotMatch(hard, /hint=/);
});

test('the hint is display only: scoring and the saved entry are untouched', () => {
  assert.match(fs.readFileSync(new URL('../src/utils/dayScore.js', import.meta.url), 'utf8'), /Math\.round\(gs - bs \* 0\.5\)/);
  assert.match(log, /calcDayScore\(/);
  assert.match(log, /customHabits:\s*customHabitsPayload/);
  assert.match(log, /good,\s*bad,\s*mood,\s*notes/);
  assert.doesNotMatch(log, /getTodayStatus\([^)]*\)\.kind/);
});

test('a rest-day habit can still be checked', () => {
  // The chip is always clickable; the hint is plain text inside it.
  assert.doesNotMatch(log, /disabled=\{[^}]*(rest|status)/);
});

test('the timezone-aware date handling in Log is preserved', () => {
  assert.match(log, /normalizeTimeZone\(user\?\.timezone\)/);
  assert.match(log, /getDateKey\(currentDate,\s*timeZone\)/);
});

// ── StreakVisualization ───────────────────────────────

test('streak bars come from buildStreakRows and show the unit', () => {
  assert.match(streak, /buildStreakRows\(\{\s*streaks,\s*customStreaks,\s*scheduled,\s*overallStreak\s*\}\)/);
  assert.match(streak, /\{h\.suffix\}/);
  assert.match(streak, /\{h\.scheduleText\}/);
});

test('the component accepts an optional scheduled prop that defaults to empty', () => {
  assert.match(streak, /scheduled = \{\},/);
});

test('the timezone-aware "today" in the streak strip is preserved', () => {
  assert.match(streak, /getDateKey\(new Date\(\),\s*user\?\.timezone\)/);
});

// ── Secrets / debug ───────────────────────────────────

test('the changed files contain no secrets, tokens or debug output', () => {
  const all = [log, streak].join('\n');
  assert.doesNotMatch(all, /console\.(log|debug)/);
  assert.doesNotMatch(all, /debugger/);
  assert.doesNotMatch(all, /(api[_-]?key|secret|bearer|password)\s*[:=]/i);
});