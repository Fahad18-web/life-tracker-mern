'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const Entry = require('../models/Entry');
const User = require('../models/User');
const authService = require('../services/authService');
const {
  GOOD_KEYS, BAD_KEYS, normalizeTrackedHabits, readTrackedHabits, resolveTrackedHabits, isTrackedOnEntry
} = require('../utils/trackedHabits');

const bad = (e) => e.statusCode === 400;
const read = (rel) => fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf8');

// ── utils ─────────────────────────────────────────────

test('the built-in keys match the catalog', () => {
  assert.deepEqual(GOOD_KEYS, ['morning', 'exercise', 'reading', 'prayer', 'coding', 'sleep', 'diet', 'hydration']);
  assert.deepEqual(BAD_KEYS, ['social', 'procrastination', 'junk', 'late', 'fajr']);
});

test('null clears the selection; objects are validated', () => {
  assert.equal(normalizeTrackedHabits(null), null);
  assert.deepEqual(normalizeTrackedHabits({ good: ['reading'], bad: ['social'] }), { good: ['reading'], bad: ['social'] });
  assert.deepEqual(normalizeTrackedHabits({}), { good: [], bad: [] });
  assert.deepEqual(normalizeTrackedHabits({ good: null, bad: undefined }), { good: [], bad: [] });
});

test('a selection is stored in catalog order without duplicates', () => {
  assert.deepEqual(
    normalizeTrackedHabits({ good: ['hydration', 'morning', 'morning', 'reading'], bad: ['fajr', 'social'] }),
    { good: ['morning', 'reading', 'hydration'], bad: ['social', 'fajr'] }
  );
});

test('anything that is not a known habit or a list is refused', () => {
  for (const input of [undefined, 'all', 5, true, ['reading']]) assert.throws(() => normalizeTrackedHabits(input), bad);
  assert.throws(() => normalizeTrackedHabits({ good: 'reading' }), bad);
  assert.throws(() => normalizeTrackedHabits({ good: ['yoga'] }), (e) => bad(e) && /good/.test(e.message));
  assert.throws(() => normalizeTrackedHabits({ bad: ['reading'] }), (e) => bad(e) && /bad/.test(e.message)); // a good key in the bad list
  assert.throws(() => normalizeTrackedHabits({ good: [{ $gt: '' }] }), bad);
  assert.throws(() => normalizeTrackedHabits({ good: [5] }), bad);
  assert.throws(() => normalizeTrackedHabits({ good: ['constructor'] }), bad);
});

test('readTrackedHabits never throws; damage means "track everything"', () => {
  for (const stored of [undefined, null, 'x', 5, [], {}, { good: [] }, { bad: [] }, { good: 'a', bad: [] }]) {
    assert.equal(readTrackedHabits(stored), null);
  }
  assert.deepEqual(readTrackedHabits({ good: ['reading', 'yoga'], bad: [] }), { good: ['reading'], bad: [] });
  assert.deepEqual(readTrackedHabits({ good: [], bad: [] }), { good: [], bad: [] });
});

test('resolveTrackedHabits returns full lists when there is no selection', () => {
  assert.deepEqual(resolveTrackedHabits(null), { good: GOOD_KEYS, bad: BAD_KEYS });
  assert.notEqual(resolveTrackedHabits(null).good, GOOD_KEYS);
  assert.deepEqual(resolveTrackedHabits({ good: ['sleep'], bad: [] }), { good: ['sleep'], bad: [] });
});

test('isTrackedOnEntry: old entries count everything, snapshots only their habits', () => {
  assert.equal(isTrackedOnEntry({}, 'good', 'reading'), true);
  assert.equal(isTrackedOnEntry(undefined, 'bad', 'social'), true);
  const entry = { tracked: { good: ['reading'], bad: ['social'] } };
  assert.equal(isTrackedOnEntry(entry, 'good', 'reading'), true);
  assert.equal(isTrackedOnEntry(entry, 'good', 'sleep'), false);
  assert.equal(isTrackedOnEntry(entry, 'bad', 'social'), true);
  assert.equal(isTrackedOnEntry(entry, 'bad', 'junk'), false);
  assert.equal(isTrackedOnEntry({ tracked: { good: [], bad: [] } }, 'good', 'reading'), false);
});

// ── score ─────────────────────────────────────────────

const preSave = (doc) => new Promise((resolve) => doc.constructor.schema.s.hooks.execPre('save', doc, [], resolve));
const base = {
  userId: '64b000000000000000000001', date: '2026-11-15', mood: 3,
  good: { morning: true, exercise: true, reading: false, prayer: false, coding: false, sleep: false, diet: false, hydration: false },
  bad: { social: true, procrastination: false, junk: false, late: false, fajr: false }
};

test('an old entry (no snapshot) scores exactly as before: 2/8 good, 1/5 bad', async () => {
  const doc = new Entry(base);
  await preSave(doc);
  assert.equal(doc.netScore, Math.round((2 / 8) * 100 - (1 / 5) * 100 * 0.5)); // 25 - 10 = 15
  assert.equal(doc.netScore, 15);
  assert.equal(doc.grade, 'F');
});

test('with a selection only the chosen habits count', async () => {
  const doc = new Entry({ ...base, tracked: { good: ['morning', 'exercise', 'reading'], bad: ['social', 'junk'] } });
  await preSave(doc);
  // good 2/3 = 66.67, bad 1/2 = 50 -> 66.67 - 25 = 41.67 -> 42
  assert.equal(doc.netScore, 42);
  assert.equal(doc.grade, 'D');
});

test('a habit that is not selected can neither help nor hurt', async () => {
  const a = new Entry({ ...base, tracked: { good: ['morning'], bad: [] } });
  const b = new Entry({ ...base, good: { ...base.good, sleep: true, diet: true }, bad: { ...base.bad, junk: true }, tracked: { good: ['morning'], bad: [] } });
  await preSave(a);
  await preSave(b);
  assert.equal(a.netScore, 100);
  assert.equal(b.netScore, 100);
});

test('custom habits still count next to a selection', async () => {
  const doc = new Entry({
    ...base, tracked: { good: ['morning'], bad: [] },
    customHabits: [{ name: 'Walk', type: 'good', completed: true }, { name: 'Phone', type: 'bad', completed: true }]
  });
  await preSave(doc);
  // good: morning(done)+Walk(done) = 2/2 = 100 ; bad: Phone done = 1/1 = 100 -> 100 - 50 = 50
  assert.equal(doc.netScore, 50);
});

test('selecting nothing gives good 0 without dividing by zero', async () => {
  const doc = new Entry({ ...base, tracked: { good: [], bad: [] } });
  await preSave(doc);
  assert.equal(doc.netScore, 0);
  assert.equal(doc.grade, 'F');
});

test('every built-in selected scores like no selection', async () => {
  const all = new Entry({ ...base, tracked: { good: GOOD_KEYS, bad: BAD_KEYS } });
  const none = new Entry(base);
  await preSave(all);
  await preSave(none);
  assert.equal(all.netScore, none.netScore);
});

test('the models store no selection by default', () => {
  assert.equal(new Entry(base).tracked, undefined);
  assert.equal(new User({ name: 'a', email: 'a@example.com', passwordHash: 'x' }).preferences.trackedHabits, undefined);
  const u = new User({ name: 'a', email: 'a@example.com', passwordHash: 'x', preferences: { trackedHabits: { good: ['reading'], bad: [] } } });
  assert.deepEqual(u.preferences.trackedHabits.toObject(), { good: ['reading'], bad: [] });
});

// ── saveEntry snapshot ────────────────────────────────

const servicePath = require.resolve('../services/entriesService');
const modelPath = require.resolve('../models/Entry');

function loadService(t, { existing = null } = {}) {
  const originalService = require.cache[servicePath];
  const originalModel = require.cache[modelPath];
  const calls = { created: [] };
  function FakeEntry(data) { Object.assign(this, data); calls.created.push(data); this.save = async () => this; }
  FakeEntry.findOne = async () => { if (existing) existing.save = async () => existing; return existing; };
  require.cache[modelPath] = { id: modelPath, filename: modelPath, loaded: true, exports: FakeEntry };
  delete require.cache[servicePath];
  t.after(() => {
    delete require.cache[servicePath];
    if (originalService) require.cache[servicePath] = originalService;
    if (originalModel) require.cache[modelPath] = originalModel; else delete require.cache[modelPath];
  });
  return { service: require('../services/entriesService'), calls };
}

const NOW = new Date('2026-03-10T08:00:00.000Z');
const body = (date) => ({ date, good: { morning: true }, bad: {}, mood: 3 });
const pick = { good: ['reading', 'morning'], bad: ['social'] };

test('a new entry stores a snapshot of the current selection', async (t) => {
  const { service, calls } = loadService(t);
  await service.saveEntry('u1', body('2026-03-10'), { timeZone: 'UTC', now: NOW, trackedHabits: pick });
  assert.deepEqual(calls.created[0].tracked, { good: ['morning', 'reading'], bad: ['social'] });
});

test('a new entry without a selection stores no snapshot', async (t) => {
  const { service, calls } = loadService(t);
  for (const trackedHabits of [undefined, null, 'junk']) {
    await service.saveEntry('u1', body('2026-03-10'), { timeZone: 'UTC', now: NOW, trackedHabits });
  }
  assert.ok(calls.created.every((c) => !('tracked' in c)));
});

test('a past day keeps its original snapshot when edited', async (t) => {
  const stored = { tracked: { good: ['sleep'], bad: [] } };
  const { service } = loadService(t, { existing: stored });
  await service.saveEntry('u1', body('2026-03-09'), { timeZone: 'UTC', now: NOW, trackedHabits: pick });
  assert.deepEqual(stored.tracked, { good: ['sleep'], bad: [] });
});

test('a past day without a snapshot stays "everything counted"', async (t) => {
  const stored = {};
  const { service } = loadService(t, { existing: stored });
  await service.saveEntry('u1', body('2026-03-09'), { timeZone: 'UTC', now: NOW, trackedHabits: pick });
  assert.equal('tracked' in stored, false);
});

test("today's entry follows the current selection, and clears it when there is none", async (t) => {
  const stored = { tracked: { good: ['sleep'], bad: [] } };
  const first = loadService(t, { existing: stored });
  await first.service.saveEntry('u1', body('2026-03-10'), { timeZone: 'UTC', now: NOW, trackedHabits: pick });
  assert.deepEqual(stored.tracked, { good: ['morning', 'reading'], bad: ['social'] });

  const stored2 = { tracked: { good: ['sleep'], bad: [] } };
  const second = loadService(t, { existing: stored2 });
  await second.service.saveEntry('u1', body('2026-03-10'), { timeZone: 'UTC', now: NOW, trackedHabits: null });
  assert.equal(stored2.tracked, undefined);
});

test('"today" is the user calendar day', async (t) => {
  // 20:00 UTC on 9 March is already 10 March in Karachi.
  const late = new Date('2026-03-09T20:00:00.000Z');
  const stored = { tracked: { good: ['sleep'], bad: [] } };
  const { service } = loadService(t, { existing: stored });
  await service.saveEntry('u1', body('2026-03-10'), { timeZone: 'Asia/Karachi', now: late, trackedHabits: pick });
  assert.deepEqual(stored.tracked, { good: ['morning', 'reading'], bad: ['social'] });
});

test('the controller passes the saved selection to the service', () => {
  assert.match(read('controllers/entriesController.js'), /trackedHabits: req\.user\.preferences\?\.trackedHabits/);
});

// ── preferences ───────────────────────────────────────

function useUser(t) {
  const original = { findById: User.findById, findByIdAndUpdate: User.findByIdAndUpdate };
  const updates = [];
  User.findByIdAndUpdate = async (id, update) => { updates.push(update); return { preferences: {} }; };
  User.findById = () => ({ select: async () => ({ preferences: {} }) });
  t.after(() => Object.assign(User, original));
  return updates;
}

test('trackedHabits is saved as its own key, cleaned', async (t) => {
  const updates = useUser(t);
  await authService.updatePreferences('u1', { trackedHabits: { good: ['hydration', 'reading'], bad: [] } });
  assert.deepEqual(updates[0], { $set: { 'preferences.trackedHabits': { good: ['reading', 'hydration'], bad: [] } } });
  await authService.updatePreferences('u1', { trackedHabits: null });
  assert.deepEqual(updates[1], { $set: { 'preferences.trackedHabits': null } });
});

test('a bad selection is refused and nothing is saved', async (t) => {
  const updates = useUser(t);
  for (const value of ['all', 5, [], { good: ['yoga'] }, { bad: ['reading'] }]) {
    await assert.rejects(authService.updatePreferences('u1', { trackedHabits: value }), bad);
  }
  assert.equal(updates.length, 0);
});

test('other preferences are not disturbed by a selection', async (t) => {
  const updates = useUser(t);
  await authService.updatePreferences('u1', { ramadanMode: true, trackedHabits: { good: [], bad: [] } });
  assert.deepEqual(Object.keys(updates[0].$set).sort(), ['preferences.ramadanMode', 'preferences.trackedHabits']);
});