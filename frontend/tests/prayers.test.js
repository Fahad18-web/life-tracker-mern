import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  PRAYERS, emptyPrayers, allFivePrayed, anyPrayed, prayersFromEntry, togglePrayer,
  getHijriInfo, shouldSuggestRamadan, describePrayerSummary
} from '../src/utils/prayers.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.resolve(here, '..', rel), 'utf8');
const five = (over = {}) => ({ fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true, ...over });

test('five prayers in order', () => {
  assert.deepEqual(PRAYERS.map((p) => p.key), ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
  assert.deepEqual(PRAYERS.map((p) => p.label), ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']);
});

test('emptyPrayers is all false and fresh each time', () => {
  assert.deepEqual(emptyPrayers(), { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false });
  assert.notEqual(emptyPrayers(), emptyPrayers());
});

test('allFivePrayed and anyPrayed', () => {
  assert.equal(allFivePrayed(five()), true);
  assert.equal(allFivePrayed(five({ asr: false })), false);
  assert.equal(allFivePrayed(undefined), false);
  assert.equal(anyPrayed(emptyPrayers()), false);
  assert.equal(anyPrayed({ isha: true }), true);
  assert.equal(anyPrayed(null), false);
});

test('an entry without prayers is "not tracked"; with prayers it is', () => {
  for (const entry of [undefined, null, {}, { prayers: null }, { prayers: {} }, { prayers: 'x' }]) {
    const r = prayersFromEntry(entry);
    assert.equal(r.tracked, false);
    assert.deepEqual(r.prayers, emptyPrayers());
  }
  const r = prayersFromEntry({ prayers: { fajr: true, dhuhr: false } });
  assert.equal(r.tracked, true);
  assert.deepEqual(r.prayers, { fajr: true, dhuhr: false, asr: false, maghrib: false, isha: false });
  assert.equal(prayersFromEntry({ prayers: { fajr: 'yes', asr: true } }).prayers.fajr, false);
});

test('toggling a prayer flips it and keeps Daily Prayer in step', () => {
  let state = { prayers: emptyPrayers(), good: { prayer: false, coding: true } };
  for (const { key } of PRAYERS) {
    state = togglePrayer(state.prayers, state.good, key);
  }
  assert.equal(allFivePrayed(state.prayers), true);
  assert.equal(state.good.prayer, true);
  assert.equal(state.good.coding, true);

  state = togglePrayer(state.prayers, state.good, 'isha');
  assert.equal(state.prayers.isha, false);
  assert.equal(state.good.prayer, false);
});

test('toggling never changes the objects it was given, and ignores unknown keys', () => {
  const prayers = emptyPrayers();
  const good = { prayer: false };
  togglePrayer(prayers, good, 'fajr');
  assert.deepEqual(prayers, emptyPrayers());
  assert.deepEqual(good, { prayer: false });
  const same = togglePrayer(prayers, good, 'witr');
  assert.equal(same.prayers, prayers);
  assert.equal(same.good, good);
});

test('Hijri date: known Ramadan and non-Ramadan days', () => {
  // 1 Ramadan 1447 (Umm al-Qura) fell on 19 Feb 2026; 1 Shawwal on 21 Mar 2026.
  const ram = getHijriInfo(new Date('2026-02-25T12:00:00Z'), 'UTC');
  assert.equal(ram.isRamadan, true);
  assert.equal(ram.month, 9);
  assert.ok(ram.day >= 1 && ram.day <= 30);
  const after = getHijriInfo(new Date('2026-04-15T12:00:00Z'), 'UTC');
  assert.equal(after.isRamadan, false);
  assert.ok(Number.isInteger(after.year));
});

test('Hijri date uses the given timezone for the calendar day', () => {
  // 2026-03-20T20:00Z is already 21 March in Kiritimati (UTC+14), still 20 March in UTC.
  const a = getHijriInfo(new Date('2026-03-20T20:00:00Z'), 'UTC');
  const b = getHijriInfo(new Date('2026-03-20T20:00:00Z'), 'Pacific/Kiritimati');
  assert.notDeepEqual(a, b);
});

test('Hijri date is null for a bad timezone or date', () => {
  assert.equal(getHijriInfo(new Date('2026-03-01T00:00:00Z'), 'Not/AZone'), null);
  assert.equal(getHijriInfo(new Date('nope'), 'UTC'), null);
});

test('Ramadan mode is only suggested in Ramadan and when it is off', () => {
  assert.equal(shouldSuggestRamadan({ isRamadan: true }, false), true);
  assert.equal(shouldSuggestRamadan({ isRamadan: true }, undefined), true);
  assert.equal(shouldSuggestRamadan({ isRamadan: true }, true), false);
  assert.equal(shouldSuggestRamadan({ isRamadan: false }, false), false);
  assert.equal(shouldSuggestRamadan(null, false), false);
});

// ── Summary text ──────────────────────────────────────

const summary = (over = {}) => ({
  windowDays: 30, minTrackedDays: 3, trackedDays: 10, ready: true, fullDays: 4, prayed: 40, possible: 50, rate: 80,
  prayers: [
    { key: 'fajr', prayed: 6, tracked: 10 }, { key: 'dhuhr', prayed: 10, tracked: 10 },
    { key: 'asr', prayed: 9, tracked: 10 }, { key: 'maghrib', prayed: 10, tracked: 10 },
    { key: 'isha', prayed: 5, tracked: 10 }
  ],
  fasting: { loggedDays: 0, fastedDays: 0 }, ...over
});

test('nothing tracked is an empty, friendly message', () => {
  for (const input of [undefined, null, {}, { trackedDays: 0 }]) {
    const v = describePrayerSummary(input);
    assert.equal(v.status, 'empty');
    assert.deepEqual(v.items, []);
    assert.match(v.detail, /not counted/);
  }
});

test('a few days is "collecting" with the count', () => {
  const v = describePrayerSummary(summary({ trackedDays: 2, ready: false }));
  assert.equal(v.status, 'collecting');
  assert.match(v.detail, /2 of 3 logged days/);
  assert.deepEqual(v.items, []);
  assert.match(describePrayerSummary({ trackedDays: 1, ready: false }).detail, /1 of 3/);
});

test('enough days shows each prayer with its percent', () => {
  const v = describePrayerSummary(summary());
  assert.equal(v.status, 'ready');
  assert.match(v.detail, /80% of prayers/);
  assert.match(v.detail, /All five on 4 days of 10 logged days, last 30 days/);
  assert.deepEqual(v.items.map((i) => [i.label, i.prayed, i.tracked, i.percent]), [
    ['Fajr', 6, 10, 60], ['Dhuhr', 10, 10, 100], ['Asr', 9, 10, 90], ['Maghrib', 10, 10, 100], ['Isha', 5, 10, 50]
  ]);
});

test('singular wording for one day', () => {
  const v = describePrayerSummary(summary({ trackedDays: 3, fullDays: 1 }));
  assert.match(v.detail, /All five on 1 day of 3 logged days/);
});

test('damaged prayer rows are dropped', () => {
  const v = describePrayerSummary(summary({ prayers: [
    null, { key: 'witr', prayed: 1, tracked: 1 }, { key: 'fajr', prayed: 11, tracked: 10 },
    { key: 'asr', prayed: 'x', tracked: 10 }, { key: 'isha', prayed: 0, tracked: 0 }, { key: 'dhuhr', prayed: 4, tracked: 8 }
  ] }));
  assert.deepEqual(v.items.map((i) => i.key), ['dhuhr']);
  assert.equal(v.items[0].percent, 50);
});

test('the fast line appears only when logged, and is singular for one day', () => {
  assert.equal(describePrayerSummary(summary()).fastText, null);
  assert.equal(describePrayerSummary(summary({ fasting: { loggedDays: 15, fastedDays: 12 } })).fastText, 'Fasted 12 of 15 logged days.');
  assert.equal(describePrayerSummary(summary({ fasting: { loggedDays: 1, fastedDays: 1 } })).fastText, 'Fasted 1 of 1 logged day.');
  assert.equal(describePrayerSummary({ trackedDays: 0, fasting: { loggedDays: 2, fastedDays: 2 } }).fastText, 'Fasted 2 of 2 logged days.');
  assert.equal(describePrayerSummary(summary({ fasting: { loggedDays: 2, fastedDays: 5 } })).fastText, 'Fasted 0 of 2 logged days.');
});

// ── Wiring ────────────────────────────────────────────

test('Log sends prayers only when ticked, and the fast only in Ramadan mode', () => {
  const log = read('src/pages/Log.jsx');
  assert.match(log, /\.\.\.\(prayersTracked && \{ prayers \}\)/);
  assert.match(log, /\.\.\.\(ramadanMode && fastTracked && \{ ramadan: \{ fasted \} \}\)/);
  assert.match(log, /setPrayersTracked\(true\)/);
  assert.match(log, /setFastTracked\(true\)/);
  assert.match(log, /const savedPrayers = prayersFromEntry\(e\)/);
});

test('Log saves Ramadan mode through the preferences API and updates the user', () => {
  const log = read('src/pages/Log.jsx');
  assert.match(log, /updatePrefs\(\{ ramadanMode: next \}\)/);
  assert.match(log, /updateUser\(\{ \.\.\.user, preferences: \{ \.\.\.user\.preferences, ramadanMode: next \} \}\)/);
  assert.match(log, /role="switch"/);
  assert.match(log, /aria-checked=\{ramadanMode\}/);
});

test('Log still keeps the score formula and the earlier hints', () => {
  const log = read('src/pages/Log.jsx');
  assert.match(fs.readFileSync(new URL('../src/utils/dayScore.js', import.meta.url), 'utf8'), /Math\.round\(gs - bs \* 0\.5\)/);
  assert.match(log, /calcDayScore\(/);
  assert.match(log, /getTodayStatus\(builtInSchedules\[key\]\?\.schedule, today\)/);
  assert.match(log, /function calcScore\(good, bad, customHabits, customStates, tracked\)/);
  assert.match(log, /calcScore\(good, bad, customHabits, customStates, tracked\)/);
});

test('the Dashboard shows the prayer card in the Insights tab', () => {
  const d = read('src/pages/Dashboard.jsx');
  assert.match(d, /import PrayerSummaryCard from '\.\.\/components\/PrayerSummaryCard'/);
  assert.match(d, /setPrayerSummary\(insights\.prayerSummary \|\| null\)/);
  const tab = d.slice(d.indexOf("{tab === 'insights' && ("));
  assert.match(tab, /<PrayerSummaryCard summary=\{prayerSummary\} \/>/);
});

test('the preferences API is the existing endpoint', () => {
  assert.match(read('src/api/authAPI.js'), /updatePrefs = \(data\) => api\.put\('\/auth\/preferences', data\)/);
});

test('the prayer card is accessible', () => {
  const card = read('src/components/PrayerSummaryCard.jsx');
  assert.match(card, /aria-labelledby="prayer-summary-title"/);
  assert.match(card, /id="prayer-summary-title"/);
  assert.match(card, /role="img"/);
  assert.match(card, /describePrayerSummary\(summary\)/);
});

test('a zero or missing minimum falls back to 3', () => {
  assert.match(describePrayerSummary({ trackedDays: 1, ready: false, minTrackedDays: 0 }).detail, /1 of 3/);
  assert.match(describePrayerSummary({ trackedDays: 1, ready: false, minTrackedDays: 5 }).detail, /1 of 5/);
});