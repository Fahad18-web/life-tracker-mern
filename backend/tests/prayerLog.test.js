'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const Entry = require('../models/Entry');
const User = require('../models/User');
const authService = require('../services/authService');
const analyticsService = require('../services/analyticsService');
const CustomHabit = require('../models/CustomHabit');
const {
  PRAYER_KEYS, normalizePrayers, normalizeRamadan, allFivePrayed, anyPrayed, applyPrayerRules
} = require('../utils/prayerLog');
const { buildPrayerSummary, WINDOW_DAYS, MIN_TRACKED_DAYS } = require('../utils/prayerSummary');
const { addDaysToDateString } = require('../utils/dateUtils');

const bad = (e) => e.statusCode === 400;
const five = (over = {}) => ({ fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true, ...over });

// ── prayerLog ─────────────────────────────────────────

test('the five prayers, in order', () => {
  assert.deepEqual([...PRAYER_KEYS], ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
});

test('prayers not sent means "leave as stored"', () => {
  assert.equal(normalizePrayers(undefined), undefined);
  assert.equal(normalizePrayers(null), undefined);
});

test('prayers are filled in: missing ones are false, unknown ones dropped', () => {
  assert.deepEqual(normalizePrayers({ fajr: true, extra: true, $set: 1 }), {
    fajr: true, dhuhr: false, asr: false, maghrib: false, isha: false
  });
  assert.deepEqual(normalizePrayers({}), { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false });
});

test('prayers must be an object of true/false', () => {
  for (const input of ['x', 5, true, ['fajr']]) assert.throws(() => normalizePrayers(input), bad);
  for (const value of ['true', 1, 0, null, {}, []]) {
    if (value === null) continue; // null is treated as "not sent" only for the whole object
    assert.throws(() => normalizePrayers({ fajr: value }), (e) => bad(e) && /fajr/.test(e.message));
  }
  assert.throws(() => normalizePrayers({ isha: 'yes' }), (e) => bad(e) && /isha/.test(e.message));
});

test('ramadan: not sent, valid and invalid', () => {
  assert.equal(normalizeRamadan(undefined), undefined);
  assert.equal(normalizeRamadan(null), undefined);
  assert.deepEqual(normalizeRamadan({ fasted: true, extra: 1 }), { fasted: true });
  assert.deepEqual(normalizeRamadan({ fasted: false }), { fasted: false });
  for (const input of ['x', 5, [], {}, { fasted: 'true' }, { fasted: 1 }, { fasted: null }]) {
    assert.throws(() => normalizeRamadan(input), bad);
  }
});

test('allFivePrayed and anyPrayed', () => {
  assert.equal(allFivePrayed(five()), true);
  assert.equal(allFivePrayed(five({ isha: false })), false);
  assert.equal(allFivePrayed(undefined), false);
  assert.equal(allFivePrayed({}), false);
  assert.equal(anyPrayed({ asr: true }), true);
  assert.equal(anyPrayed(five({ fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false })), false);
  assert.equal(anyPrayed(undefined), false);
});

test('Daily Prayer follows the prayers once any prayer is logged', () => {
  assert.deepEqual(applyPrayerRules({ prayer: false, coding: true }, five()), { prayer: true, coding: true });
  assert.deepEqual(applyPrayerRules({ prayer: true }, five({ isha: false })), { prayer: false });
});

test('with no prayer logged as done, Daily Prayer stays as the user set it', () => {
  const none = normalizePrayers({});
  const good = { prayer: true };
  assert.equal(applyPrayerRules(good, none), good);
  assert.equal(applyPrayerRules(good, undefined), good);
  assert.deepEqual(applyPrayerRules(undefined, five()), { prayer: true });
  assert.deepEqual(applyPrayerRules('junk', five({ asr: false })), { prayer: false });
});

test('applyPrayerRules never changes the object it was given', () => {
  const good = { prayer: false, coding: true };
  applyPrayerRules(good, five());
  assert.deepEqual(good, { prayer: false, coding: true });
});

// ── Model ─────────────────────────────────────────────

test('the entry model has optional prayers and ramadan with no defaults', () => {
  const doc = new Entry({ userId: '64b000000000000000000001', date: '2026-11-15', mood: 3 });
  const plain = doc.toObject();
  assert.equal(plain.prayers, undefined);
  assert.equal(plain.ramadan, undefined);

  doc.prayers = five();
  doc.ramadan = { fasted: true };
  assert.equal(doc.validateSync(), undefined);
  assert.equal(doc.toObject().prayers.isha, true);
});

test('prayers do not change the score', async () => {
  const base = { userId: '64b000000000000000000001', date: '2026-11-15', mood: 3, good: { morning: true, prayer: true }, bad: { social: true } };
  const a = new Entry(base);
  const b = new Entry({ ...base, prayers: five(), ramadan: { fasted: true } });
  await new Promise((resolve) => a.constructor.schema.s.hooks.execPre('save', a, [], resolve));
  await new Promise((resolve) => b.constructor.schema.s.hooks.execPre('save', b, [], resolve));
  assert.equal(a.netScore, b.netScore);
  assert.equal(a.grade, b.grade);
});

// ── saveEntry ─────────────────────────────────────────

const servicePath = require.resolve('../services/entriesService');
const modelPath = require.resolve('../models/Entry');

function loadService(t, { existing = null } = {}) {
  const originalService = require.cache[servicePath];
  const originalModel = require.cache[modelPath];
  const calls = { created: [], saved: [] };

  function FakeEntry(data) {
    Object.assign(this, data);
    calls.created.push(data);
    this.save = async () => { calls.saved.push(this); return this; };
  }
  FakeEntry.findOne = async () => {
    if (!existing) return null;
    existing.save = async () => { calls.saved.push(existing); return existing; };
    return existing;
  };
  require.cache[modelPath] = { id: modelPath, filename: modelPath, loaded: true, exports: FakeEntry };
  delete require.cache[servicePath];
  t.after(() => {
    delete require.cache[servicePath];
    if (originalService) require.cache[servicePath] = originalService;
    if (originalModel) require.cache[modelPath] = originalModel; else delete require.cache[modelPath];
  });
  return { service: require('../services/entriesService'), calls };
}

const NOW = new Date('2026-03-10T20:00:00.000Z');
const body = (extra = {}) => ({ date: '2026-03-01', good: { prayer: false, coding: true }, bad: {}, mood: 3, ...extra });
const opts = { timeZone: 'UTC', now: NOW };

test('a new entry stores the prayers and the fast, and Daily Prayer follows', async (t) => {
  const { service, calls } = loadService(t);
  await service.saveEntry('u1', body({ prayers: five(), ramadan: { fasted: true } }), opts);
  assert.deepEqual(calls.created[0].prayers, five());
  assert.deepEqual(calls.created[0].ramadan, { fasted: true });
  assert.deepEqual(calls.created[0].good, { prayer: true, coding: true });
});

test('a new entry without prayers has no prayers key (not tracked)', async (t) => {
  const { service, calls } = loadService(t);
  await service.saveEntry('u1', body(), opts);
  assert.equal('prayers' in calls.created[0], false);
  assert.equal('ramadan' in calls.created[0], false);
  assert.deepEqual(calls.created[0].good, { prayer: false, coding: true });
});

test('updating without prayers keeps the stored prayers', async (t) => {
  const stored = { prayers: five(), ramadan: { fasted: true } };
  const { service } = loadService(t, { existing: stored });
  await service.saveEntry('u1', body(), opts);
  assert.deepEqual(stored.prayers, five());
  assert.deepEqual(stored.ramadan, { fasted: true });
});

test('updating with prayers replaces them and re-derives Daily Prayer', async (t) => {
  const stored = { prayers: five() };
  const { service } = loadService(t, { existing: stored });
  await service.saveEntry('u1', body({ prayers: five({ isha: false }), ramadan: { fasted: false } }), opts);
  assert.equal(stored.prayers.isha, false);
  assert.deepEqual(stored.ramadan, { fasted: false });
  assert.equal(stored.good.prayer, false);
});

test('updating with all prayers cleared sends false for each', async (t) => {
  const stored = { prayers: five() };
  const { service } = loadService(t, { existing: stored });
  await service.saveEntry('u1', body({ prayers: {} }), opts);
  assert.deepEqual(stored.prayers, { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false });
  assert.equal(stored.good.prayer, false); // left as sent
});

test('bad prayers or ramadan are refused before anything is stored', async (t) => {
  const { service, calls } = loadService(t);
  await assert.rejects(service.saveEntry('u1', body({ prayers: { fajr: 'yes' } }), opts), bad);
  await assert.rejects(service.saveEntry('u1', body({ ramadan: { fasted: 'x' } }), opts), bad);
  assert.equal(calls.saved.length, 0);
});

// ── Preferences ───────────────────────────────────────

function useUser(t) {
  const original = { findById: User.findById, findByIdAndUpdate: User.findByIdAndUpdate };
  const updates = [];
  User.findByIdAndUpdate = async (id, update) => { updates.push(update); return { preferences: { ramadanMode: true } }; };
  User.findById = () => ({ select: async () => ({ preferences: {} }) });
  t.after(() => Object.assign(User, original));
  return updates;
}

test('ramadanMode is saved as its own key', async (t) => {
  const updates = useUser(t);
  await authService.updatePreferences('u1', { ramadanMode: true });
  assert.deepEqual(updates[0], { $set: { 'preferences.ramadanMode': true } });
  await authService.updatePreferences('u1', { ramadanMode: false });
  assert.deepEqual(updates[1], { $set: { 'preferences.ramadanMode': false } });
});

test('ramadanMode must be a real boolean', async (t) => {
  const updates = useUser(t);
  for (const value of ['false', 'true', 1, 0, null, {}, []]) {
    await assert.rejects(authService.updatePreferences('u1', { ramadanMode: value }), bad);
  }
  assert.equal(updates.length, 0);
});

test('the user model defaults ramadanMode to false', () => {
  assert.equal(new User({ name: 'a', email: 'a@example.com', passwordHash: 'x' }).preferences.ramadanMode, false);
});

// ── Summary ───────────────────────────────────────────

const TODAY = '2026-11-15';
const ago = (i) => addDaysToDateString(TODAY, -i);
const day = (i, prayers, ramadan) => ({ date: ago(i), ...(prayers && { prayers }), ...(ramadan && { ramadan }) });
const none = { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false };

test('the summary settings are fixed', () => {
  assert.equal(WINDOW_DAYS, 30);
  assert.equal(MIN_TRACKED_DAYS, 3);
});

test('nothing logged gives an empty, not-ready summary', () => {
  const s = buildPrayerSummary([], TODAY);
  assert.equal(s.trackedDays, 0);
  assert.equal(s.ready, false);
  assert.equal(s.rate, null);
  assert.equal(s.possible, 0);
  assert.deepEqual(s.fasting, { loggedDays: 0, fastedDays: 0 });
  assert.equal(s.prayers.length, 5);
  assert.deepEqual(buildPrayerSummary(undefined, TODAY).prayers.map((p) => p.prayed), [0, 0, 0, 0, 0]);
});

test('counts per prayer, full days and the rate', () => {
  const entries = [
    day(0, five()),
    day(1, five({ fajr: false })),
    day(2, five({ fajr: false, isha: false })),
    day(3, none)
  ];
  const s = buildPrayerSummary(entries, TODAY);
  assert.equal(s.trackedDays, 4);
  assert.equal(s.fullDays, 1);
  assert.equal(s.prayed, 5 + 4 + 3 + 0);
  assert.equal(s.possible, 20);
  assert.equal(s.rate, 60);
  assert.deepEqual(s.prayers.map((p) => p.prayed), [1, 3, 3, 3, 2]);
  assert.ok(s.prayers.every((p) => p.tracked === 4));
  assert.equal(s.ready, true);
});

test('days without prayers are not counted as missed', () => {
  const entries = [day(0, five()), day(1), day(2), day(3), day(4, five())];
  const s = buildPrayerSummary(entries, TODAY);
  assert.equal(s.trackedDays, 2);
  assert.equal(s.rate, 100);
  assert.equal(s.ready, false);
});

test('ready from 3 tracked days', () => {
  assert.equal(buildPrayerSummary([day(0, five()), day(1, five())], TODAY).ready, false);
  assert.equal(buildPrayerSummary([day(0, five()), day(1, five()), day(2, none)], TODAY).ready, true);
});

test('window edges: day 29 in, day 30 out, tomorrow out', () => {
  const s = buildPrayerSummary([day(29, five()), day(30, five()), day(-1, five())], TODAY);
  assert.equal(s.trackedDays, 1);
});

test('fasting counts logged and fasted days, inside the window', () => {
  const s = buildPrayerSummary([
    day(0, null, { fasted: true }), day(1, null, { fasted: true }), day(2, null, { fasted: false }),
    day(3, null, {}), day(4, null, { fasted: 'yes' }), day(40, null, { fasted: true })
  ], TODAY);
  assert.deepEqual(s.fasting, { loggedDays: 3, fastedDays: 2 });
});

test('damaged entries are ignored', () => {
  const s = buildPrayerSummary([null, {}, { date: 'x', prayers: five() }, { date: ago(1), prayers: 'x' }, { date: ago(2), prayers: {} }], TODAY);
  assert.equal(s.trackedDays, 0);
});

// ── Insights wiring ───────────────────────────────────

const q = (data) => ({ select() { return this; }, sort() { return this; }, lean() { return Promise.resolve(data); } });

test('insights include the prayer summary and ask for the new fields', async (t) => {
  const orig = { find: Entry.find, uf: User.findById, cf: CustomHabit.find };
  t.after(() => { Entry.find = orig.find; User.findById = orig.uf; CustomHabit.find = orig.cf; });
  let selected = '';
  Entry.find = () => ({
    select(f) { selected = f; return this; }, sort() { return this; },
    lean() { return Promise.resolve([{ date: '2026-11-14', mood: 3, prayers: five(), ramadan: { fasted: true }, good: {}, bad: {} }]); }
  });
  User.findById = () => q(null);
  CustomHabit.find = () => q([]);

  const result = await analyticsService.getInsights('u1', 'UTC');

  assert.match(selected, /\bprayers\b/);
  assert.match(selected, /\bramadan\b/);
  assert.equal(result.prayerSummary.windowDays, 30);
  assert.equal(result.prayerSummary.prayers.length, 5);
});