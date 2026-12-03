import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.resolve(here, '..', rel), 'utf8');

const manage = read('src/pages/ManageHabits.jsx');
const hook = read('src/hooks/useCustomHabits.js');
const builtInHook = read('src/hooks/useHabitSchedules.js');
const customApi = read('src/api/customHabitsAPI.js');
const scheduleApi = read('src/api/habitSchedulesAPI.js');
const editor = read('src/components/ScheduleEditor.jsx');
const row = read('src/components/HabitScheduleRow.jsx');

// ── API wrappers ──────────────────────────────────────

test('custom habit schedule is saved with PUT /custom-habits/:id/schedule', () => {
  assert.match(
    customApi,
    /setCustomHabitSchedule\s*=\s*\(id,\s*schedule\)\s*=>\s*api\.put\(`\/custom-habits\/\$\{id\}\/schedule`,\s*\{\s*schedule\s*\}\)/
  );
});

test('the existing custom habit calls are unchanged', () => {
  assert.match(customApi, /api\.get\('\/custom-habits'\)/);
  assert.match(customApi, /api\.post\('\/custom-habits',\s*data\)/);
  assert.match(customApi, /api\.delete\(`\/custom-habits\/\$\{id\}`\)/);
});

test('built-in schedules use /habit-schedules and send only { schedule }', () => {
  assert.match(scheduleApi, /api\.get\('\/habit-schedules'\)/);
  assert.match(
    scheduleApi,
    /api\.put\(`\/habit-schedules\/\$\{encodeURIComponent\(key\)\}`,\s*\{\s*schedule\s*\}\)/
  );
});

// ── Hooks ─────────────────────────────────────────────

test('a schedule is sent on create only for good habits', () => {
  assert.match(hook, /if\s*\(schedule\s*&&\s*type\s*===\s*'good'\)\s*payload\.schedule\s*=\s*schedule/);
});

test('create without a schedule still adds the returned habit to the list', () => {
  assert.match(hook, /setHabits\(prev\s*=>\s*\[\.\.\.prev,\s*res\.data\.habit\]\)/);
});

test('saving a custom schedule updates only that habit from the server response', () => {
  assert.match(hook, /h\._id\s*===\s*id/);
  assert.match(hook, /schedule:\s*res\.data\.schedule/);
  assert.match(hook, /upcomingSchedule:\s*res\.data\.upcomingSchedule\s*\?\?\s*null/);
});

test('saving a built-in schedule updates only that key from the server response', () => {
  assert.match(builtInHook, /\[key\]:\s*\{/);
  assert.match(builtInHook, /schedule:\s*res\.data\.schedule/);
  assert.match(builtInHook, /upcomingSchedule:\s*res\.data\.upcomingSchedule\s*\?\?\s*null/);
});

test('both hooks show the server error message when a save fails', () => {
  assert.match(hook, /err\?\.response\?\.data\?\.message\s*\|\|\s*'Could not save schedule\.'/);
  assert.match(builtInHook, /err\?\.response\?\.data\?\.message\s*\|\|\s*'Could not save schedule\.'/);
});

// ── Page wiring ───────────────────────────────────────

test('the add form shows the schedule editor for good habits only', () => {
  assert.match(manage, /form\.type\s*===\s*'good'\s*&&\s*\(\s*<div>\s*<p[^>]*>\s*How often/s);
});

test('"every day" is sent as no schedule so plain habits are created as before', () => {
  assert.match(manage, /chosen\.type\s*!==\s*SCHEDULE_TYPES\.DAILY/);
  assert.match(manage, /addHabit\(\{\s*\.\.\.form,\s*schedule\s*\}\)/);
});

test('the add button is disabled when a good habit has an invalid schedule', () => {
  assert.match(manage, /form\.type\s*===\s*'good'\s*&&\s*Boolean\(validateScheduleForm\(scheduleForm\)\)/);
});

test('only good custom habits show a schedule row', () => {
  assert.match(manage, /h\.type\s*===\s*'good'\s*&&\s*\(\s*<HabitScheduleRow/s);
});

test('all eight built-in good habits are listed from the catalog', () => {
  assert.match(manage, /GOOD_HABITS\.map\(/);
  assert.match(manage, /builtInSchedules\[key\]\?\.schedule/);
  assert.match(manage, /saveBuiltInSchedule\(key,\s*next\)/);
});

test('bad habits are never offered a schedule', () => {
  assert.doesNotMatch(manage, /BAD_HABITS/);
});

// ── Components ────────────────────────────────────────

test('the editor offers the three schedule types', () => {
  assert.match(editor, /label:\s*'Every day'/);
  assert.match(editor, /label:\s*'Certain days'/);
  assert.match(editor, /label:\s*'X times a week'/);
});

test('the editor is accessible: radio group, pressed state and day names', () => {
  assert.match(editor, /role="radiogroup"/);
  assert.match(editor, /aria-checked=\{active\}/);
  assert.match(editor, /aria-pressed=\{active\}/);
  assert.match(editor, /aria-label=\{long\}/);
});

test('the row cannot save an unchanged or invalid schedule', () => {
  assert.match(row, /disabled=\{saving\s*\|\|\s*invalid\s*\|\|\s*unchanged\}/);
  assert.match(row, /if\s*\(!next\s*\|\|\s*unchanged\)\s*return/);
});

test('the row closes the editor only after a successful save', () => {
  assert.match(row, /const ok = await onSave\(next\);\s*if \(ok\) setEditing\(false\)/);
});

// ── Secrets and debug leftovers ───────────────────────

test('the new files contain no secrets, tokens or debug output', () => {
  const all = [manage, hook, builtInHook, customApi, scheduleApi, editor, row].join('\n');
  assert.doesNotMatch(all, /console\.(log|debug)/);
  assert.doesNotMatch(all, /debugger/);
  assert.doesNotMatch(all, /(api[_-]?key|secret|bearer|password)\s*[:=]/i);
  assert.doesNotMatch(all, /https?:\/\//);
});