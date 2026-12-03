'use strict';

/**
 * Entry-save date validation.
 *
 * Rules under test (services/entriesService.js -> saveEntry):
 *  - date must be a real calendar day in YYYY-MM-DD form
 *  - date must not be later than "today" in the USER's timezone
 *  - past dates remain allowed (users can back-fill and edit)
 *  - nothing reaches the database when validation fails
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const servicePath = require.resolve('../services/entriesService');
const modelPath = require.resolve('../models/Entry');

function loadService(t, { existing = null } = {}) {
  const originalService = require.cache[servicePath];
  const originalModel = require.cache[modelPath];

  const calls = { findOne: [], saved: [], created: [] };

  function FakeEntry(data) {
    Object.assign(this, data);
    calls.created.push(data);
    this.save = async () => { calls.saved.push(this); return this; };
  }

  FakeEntry.findOne = async (query) => {
    calls.findOne.push(query);
    if (!existing) return null;
    existing.save = async () => { calls.saved.push(existing); return existing; };
    return existing;
  };

  require.cache[modelPath] = {
    id: modelPath, filename: modelPath, loaded: true, exports: FakeEntry
  };
  delete require.cache[servicePath];

  t.after(() => {
    delete require.cache[servicePath];
    if (originalService) require.cache[servicePath] = originalService;
    if (originalModel) require.cache[modelPath] = originalModel;
    else delete require.cache[modelPath];
  });

  return { service: require('../services/entriesService'), calls };
}

const GOOD = { morning: true };
const BAD = {};
const body = (date, extra = {}) => ({ date, good: GOOD, bad: BAD, mood: 3, ...extra });

// 2026-03-10 20:00 UTC is already 2026-03-11 01:00 in Asia/Karachi
const NOW = new Date('2026-03-10T20:00:00.000Z');

test('a valid past date is saved', async (t) => {
  const { service, calls } = loadService(t);
  await service.saveEntry('u1', body('2026-03-01'), { timeZone: 'UTC', now: NOW });
  assert.equal(calls.saved.length, 1);
  assert.equal(calls.created[0].date, '2026-03-01');
});

test('today in the user timezone is saved', async (t) => {
  const { service, calls } = loadService(t);
  await service.saveEntry('u1', body('2026-03-11'), { timeZone: 'Asia/Karachi', now: NOW });
  assert.equal(calls.saved.length, 1);
});

test('tomorrow in the user timezone is rejected', async (t) => {
  const { service, calls } = loadService(t);
  await assert.rejects(
    () => service.saveEntry('u1', body('2026-03-12'), { timeZone: 'Asia/Karachi', now: NOW }),
    (err) => err.statusCode === 400 && /future/i.test(err.message)
  );
  assert.equal(calls.saved.length, 0);
  assert.equal(calls.findOne.length, 0);
});

test('the same instant is "tomorrow" in Karachi but "today" in UTC', async (t) => {
  const { service, calls } = loadService(t);
  // 2026-03-11 is today for Karachi, but still the future for a UTC user
  await assert.rejects(
    () => service.saveEntry('u1', body('2026-03-11'), { timeZone: 'UTC', now: NOW }),
    (err) => err.statusCode === 400
  );
  assert.equal(calls.saved.length, 0);
});

test('a far-future date is rejected', async (t) => {
  const { service, calls } = loadService(t);
  await assert.rejects(
    () => service.saveEntry('u1', body('2099-01-01'), { timeZone: 'UTC', now: NOW }),
    (err) => err.statusCode === 400
  );
  assert.equal(calls.saved.length, 0);
});

for (const bad of [
  '2026-02-30',   // impossible day
  '2026-13-01',   // impossible month
  '2025-02-29',   // not a leap year
  '2026-3-1',     // not zero padded
  '03/10/2026',   // wrong format
  '2026-03-10T00:00:00Z', // timestamp, not a date
  'banana',
  '',
  ' 2026-03-10',
  null,
  undefined,
  20260310,
  {},
  ['2026-03-10']
]) {
  test(`invalid date ${JSON.stringify(bad)} is rejected before any database access`, async (t) => {
    const { service, calls } = loadService(t);
    await assert.rejects(
      () => service.saveEntry('u1', body(bad), { timeZone: 'UTC', now: NOW }),
      (err) => err.statusCode === 400
    );
    assert.equal(calls.findOne.length, 0);
    assert.equal(calls.saved.length, 0);
  });
}

test('a valid leap day is accepted', async (t) => {
  const { service, calls } = loadService(t);
  await service.saveEntry('u1', body('2024-02-29'), { timeZone: 'UTC', now: NOW });
  assert.equal(calls.saved.length, 1);
});

test('missing mood is still rejected with the existing message', async (t) => {
  const { service } = loadService(t);
  await assert.rejects(
    () => service.saveEntry('u1', { date: '2026-03-01', good: GOOD, bad: BAD }, { timeZone: 'UTC', now: NOW }),
    (err) => err.statusCode === 400 && err.message === 'Date and mood are required'
  );
});

test('an invalid or missing timezone falls back to Asia/Karachi', async (t) => {
  const { service, calls } = loadService(t);
  // Karachi today is 2026-03-11, so it is accepted when the zone is junk
  await service.saveEntry('u1', body('2026-03-11'), { timeZone: 'Not/AZone', now: NOW });
  await service.saveEntry('u1', body('2026-03-11'), { now: NOW });
  assert.equal(calls.saved.length, 2);
  await assert.rejects(
    () => service.saveEntry('u1', body('2026-03-12'), { now: NOW }),
    (err) => err.statusCode === 400
  );
});

test('an existing past entry can still be edited', async (t) => {
  const existing = { good: {}, bad: {}, mood: 1, notes: 'old', customHabits: [] };
  const { service, calls } = loadService(t, { existing });
  await service.saveEntry('u1', body('2026-03-01', { notes: 'new' }), { timeZone: 'UTC', now: NOW });
  assert.equal(calls.saved.length, 1);
  assert.equal(existing.notes, 'new');
  assert.equal(existing.mood, 3);
});

test('the controller passes the user timezone to the service', async (t) => {
  const servicePathLocal = require.resolve('../services/entriesService');
  const controllerPath = require.resolve('../controllers/entriesController');
  const originalService = require.cache[servicePathLocal];
  const originalController = require.cache[controllerPath];
  const seen = [];

  require.cache[servicePathLocal] = {
    id: servicePathLocal, filename: servicePathLocal, loaded: true,
    exports: { saveEntry: async (...args) => { seen.push(args); return { _id: 'e1' }; } }
  };
  delete require.cache[controllerPath];

  t.after(() => {
    delete require.cache[controllerPath];
    if (originalController) require.cache[controllerPath] = originalController;
    if (originalService) require.cache[servicePathLocal] = originalService;
    else delete require.cache[servicePathLocal];
  });

  const { saveEntry } = require('../controllers/entriesController');
  const res = { status() { return this; }, json() { return this; } };
  await saveEntry({ user: { _id: 'u1', timezone: 'America/New_York' }, body: { date: '2026-03-01' } }, res, () => {});

  assert.equal(seen.length, 1);
  assert.equal(seen[0][0], 'u1');
  assert.deepEqual(seen[0][1], { date: '2026-03-01' });
  assert.equal(seen[0][2].timeZone, 'America/New_York');
});