'use strict';

/**
 * Schedules for the built-in good habits: model, service, controller, routes.
 * Real Mongoose models are used (validation and update casting included); only
 * the database calls are replaced, so no database is needed.
 */

process.env.MONGO_URI ??= 'mongodb://127.0.0.1:27017/life-tracker-test';
process.env.JWT_SECRET ??= 'test-jwt-secret';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const mongoose = require('mongoose');

const User = require('../models/User');
const service = require('../services/habitScheduleService');
const { GOOD_HABITS, BAD_HABITS } = require('../utils/habitCatalog');

const USER_ID = new mongoose.Types.ObjectId();

// Wed 2026-03-11; the next Monday is 2026-03-16.
const WED = new Date('2026-03-11T08:00:00.000Z');
const FRI = new Date('2026-03-13T08:00:00.000Z');
const opts = (now) => ({ timeZone: 'UTC', now });

const isBadRequest = (err) => err.statusCode === 400;
const isNotFound = (err) => err.statusCode === 404;

const v = (from, schedule) => ({ from, schedule });
const weekdays = (...days) => ({ type: 'weekdays', days });

/** Replaces the User database calls with an in-memory user. */
function useUser(t, userDoc) {
  const original = { findById: User.findById, findByIdAndUpdate: User.findByIdAndUpdate };
  const state = { user: userDoc, reads: 0, updates: [] };

  User.findById = () => ({
    select: () => ({
      lean: async () => { state.reads += 1; return state.user; }
    })
  });
  User.findByIdAndUpdate = async (id, update, options) => {
    state.updates.push({ id, update, options });
    return state.user ? { _id: id } : null;
  };

  t.after(() => Object.assign(User, original));
  return state;
}

const userWith = (habitSchedules) => ({
  _id: USER_ID,
  preferences: habitSchedules ? { habitSchedules } : {}
});

// ── Model ─────────────────────────────────────────────

const baseUser = (preferences) => new User({
  name: 'Fahad', email: 'fahad@example.com', passwordHash: 'x', preferences
});

test('users without schedules validate and expose no schedule data', async () => {
  for (const preferences of [undefined, {}, { theme: 'light' }]) {
    const user = baseUser(preferences);
    await user.validate();
    assert.equal('habitSchedules' in user.toObject().preferences, false);
  }
});

test('the user model only keeps the built-in good habit keys', async () => {
  const user = baseUser({
    habitSchedules: {
      exercise: [v('2026-03-09', { type: 'daily' })],
      swimming: [v('2026-03-09', { type: 'daily' })],
      junk: [v('2026-03-09', { type: 'daily' })]
    }
  });
  await user.validate();
  assert.deepEqual(
    Object.keys(JSON.parse(JSON.stringify(user.toObject().preferences.habitSchedules))),
    ['exercise']
  );
});

test('the user model accepts a valid schedule history', async () => {
  const user = baseUser({
    habitSchedules: { exercise: [v('2026-03-09', weekdays(1, 3))] }
  });
  await user.validate();
  assert.deepEqual(
    JSON.parse(JSON.stringify(user.toObject().preferences.habitSchedules)),
    { exercise: [v('2026-03-09', weekdays(1, 3))] }
  );
});

for (const [label, history] of [
  ['an unknown schedule type', [v('2026-03-09', { type: 'monthly' })]],
  ['a malformed date', [v('9 March', { type: 'daily' })]],
  ['a target above 7', [v('2026-03-09', { type: 'weekly_target', target: 9 })]]
]) {
  test(`the user model rejects ${label}`, async () => {
    await assert.rejects(() => baseUser({ habitSchedules: { exercise: history } }).validate());
  });
}

test('the $set update used by the service casts for the schedule path', () => {
  const next = [v('2026-03-11', weekdays(1, 3, 5))];
  const query = User.findByIdAndUpdate(
    USER_ID,
    { $set: { 'preferences.habitSchedules.exercise': next } },
    { runValidators: true }
  );
  const cast = JSON.parse(JSON.stringify(query._castUpdate(query._update)));
  assert.deepEqual(cast, { $set: { 'preferences.habitSchedules.exercise': next } });
});

// ── server.js wiring (guards against a forgotten hand-edit) ──

test('server.js mounts the habit-schedules router', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.ok(
    source.includes("app.use('/api/habit-schedules', require('./routes/habitSchedules'));")
  );
});

// ── Reading ───────────────────────────────────────────

test('a user who never scheduled anything sees every good habit as daily', async (t) => {
  useUser(t, userWith(undefined));
  const schedules = await service.getSchedules(USER_ID, opts(WED));

  assert.deepEqual(Object.keys(schedules), GOOD_HABITS.map((h) => h.key));
  for (const entry of Object.values(schedules)) {
    assert.deepEqual(entry, { schedule: { type: 'daily' }, upcomingSchedule: null });
  }
});

test('bad habits never appear in the schedule list', async (t) => {
  useUser(t, userWith(undefined));
  const schedules = await service.getSchedules(USER_ID, opts(WED));
  for (const { key } of BAD_HABITS) {
    assert.equal(key in schedules, false);
  }
});

test('stored schedules are returned, with a planned change shown separately', async (t) => {
  useUser(t, userWith({
    exercise: [v('2026-03-01', weekdays(1, 3, 5))],
    reading: [
      v('2026-03-01', weekdays(2)),
      v('2026-03-16', { type: 'weekly_target', target: 3 })
    ]
  }));
  const schedules = await service.getSchedules(USER_ID, opts(WED));

  assert.deepEqual(schedules.exercise.schedule, weekdays(1, 3, 5));
  assert.equal(schedules.exercise.upcomingSchedule, null);
  assert.deepEqual(schedules.reading.schedule, weekdays(2));
  assert.deepEqual(schedules.reading.upcomingSchedule, {
    from: '2026-03-16', schedule: { type: 'weekly_target', target: 3 }
  });
  assert.deepEqual(schedules.morning.schedule, { type: 'daily' });
});

test('reading schedules for a missing user returns not found', async (t) => {
  useUser(t, null);
  await assert.rejects(() => service.getSchedules(USER_ID, opts(WED)), isNotFound);
});

// ── Changing a schedule ───────────────────────────────

test('selected weekdays start today and only that key is written', async (t) => {
  const state = useUser(t, userWith(undefined));

  const result = await service.setSchedule(USER_ID, 'exercise', weekdays(5, 1, 3), opts(WED));

  assert.equal(result.effectiveFrom, '2026-03-11');
  assert.deepEqual(result.schedule, weekdays(1, 3, 5));
  assert.equal(state.updates.length, 1);
  assert.equal(state.updates[0].id, USER_ID);
  assert.deepEqual(state.updates[0].update, {
    $set: { 'preferences.habitSchedules.exercise': [v('2026-03-11', weekdays(1, 3, 5))] }
  });
  assert.equal(state.updates[0].options.runValidators, true);
});

test('a weekly target starts next Monday and today keeps the old rule', async (t) => {
  const state = useUser(t, userWith(undefined));

  const result = await service.setSchedule(
    USER_ID, 'reading', { type: 'weekly_target', target: 3 }, opts(WED)
  );

  assert.equal(result.effectiveFrom, '2026-03-16');
  assert.deepEqual(result.schedule, { type: 'daily' });
  assert.deepEqual(result.upcomingSchedule, {
    from: '2026-03-16', schedule: { type: 'weekly_target', target: 3 }
  });
  assert.deepEqual(state.updates[0].update.$set['preferences.habitSchedules.reading'], [
    v('2026-03-16', { type: 'weekly_target', target: 3 })
  ]);
});

test('a second change keeps the earlier version unchanged', async (t) => {
  const state = useUser(t, userWith({ exercise: [v('2026-03-11', weekdays(1, 3))] }));

  await service.setSchedule(USER_ID, 'exercise', { type: 'daily' }, opts(FRI));

  assert.deepEqual(
    state.updates[0].update.$set['preferences.habitSchedules.exercise'],
    [v('2026-03-11', weekdays(1, 3)), v('2026-03-13', { type: 'daily' })]
  );
});

test('changing one habit never touches another habit', async (t) => {
  const state = useUser(t, userWith({ reading: [v('2026-03-01', weekdays(2))] }));

  await service.setSchedule(USER_ID, 'exercise', weekdays(1), opts(WED));

  const keys = Object.keys(state.updates[0].update.$set);
  assert.deepEqual(keys, ['preferences.habitSchedules.exercise']);
});

test('saving the schedule already in force writes nothing', async (t) => {
  const state = useUser(t, userWith({ exercise: [v('2026-03-01', weekdays(1, 3))] }));
  await service.setSchedule(USER_ID, 'exercise', weekdays(3, 1), opts(WED));
  assert.equal(state.updates.length, 0);
});

test('choosing daily on an unscheduled habit writes nothing', async (t) => {
  const state = useUser(t, userWith(undefined));
  const result = await service.setSchedule(USER_ID, 'exercise', { type: 'daily' }, opts(WED));
  assert.equal(state.updates.length, 0);
  assert.deepEqual(result.schedule, { type: 'daily' });
});

test('changing the schedule of a missing user returns not found', async (t) => {
  useUser(t, null);
  await assert.rejects(
    () => service.setSchedule(USER_ID, 'exercise', weekdays(1), opts(WED)),
    isNotFound
  );
});

// ── Keys and validation ───────────────────────────────

for (const { key } of GOOD_HABITS) {
  test(`built-in good habit "${key}" can be scheduled`, async (t) => {
    const state = useUser(t, userWith(undefined));
    await service.setSchedule(USER_ID, key, weekdays(2), opts(WED));
    assert.equal(state.updates.length, 1);
  });
}

for (const { key } of BAD_HABITS) {
  test(`built-in bad habit "${key}" cannot be scheduled`, async (t) => {
    const state = useUser(t, userWith(undefined));
    await assert.rejects(
      () => service.setSchedule(USER_ID, key, weekdays(2), opts(WED)),
      isBadRequest
    );
    assert.equal(state.reads, 0);
    assert.equal(state.updates.length, 0);
  });
}

for (const [label, key] of [
  ['an unknown key', 'swimming'],
  ['a dotted path', 'exercise.days'],
  ['a nested path', 'exercise.0.schedule'],
  ['a $ operator', '$where'],
  ['a prototype key', '__proto__'],
  ['a constructor key', 'constructor'],
  ['a toString key', 'toString'],
  ['an empty key', ''],
  ['a key with different case', 'Exercise'],
  ['a key with whitespace', 'exercise '],
  ['an object key', { $ne: null }],
  ['an array key', ['exercise']],
  ['a number key', 7],
  ['an undefined key', undefined]
]) {
  test(`${label} never reaches the database`, async (t) => {
    const state = useUser(t, userWith(undefined));
    await assert.rejects(
      () => service.setSchedule(USER_ID, key, weekdays(2), opts(WED)),
      isNotFound
    );
    assert.equal(state.reads, 0);
    assert.equal(state.updates.length, 0);
  });
}

for (const [label, schedule] of [
  ['a missing schedule', undefined],
  ['an empty weekday list', weekdays()],
  ['weekday 0', weekdays(0)],
  ['weekday 8', weekdays(8)],
  ['duplicate weekdays', weekdays(1, 1)],
  ['target 0', { type: 'weekly_target', target: 0 }],
  ['target 8', { type: 'weekly_target', target: 8 }],
  ['a string target', { type: 'weekly_target', target: '3' }],
  ['an unknown type', { type: 'hourly' }],
  ['an extra owner field', { type: 'daily', userId: String(new mongoose.Types.ObjectId()) }],
  ['an injected operator', { type: 'daily', $set: { role: 'admin' } }]
]) {
  test(`${label} is rejected before the database is touched`, async (t) => {
    const state = useUser(t, userWith(undefined));
    await assert.rejects(
      () => service.setSchedule(USER_ID, 'exercise', schedule, opts(WED)),
      isBadRequest
    );
    assert.equal(state.reads, 0);
    assert.equal(state.updates.length, 0);
  });
}

// ── Controller ────────────────────────────────────────

function loadController(t, serviceMock) {
  const servicePath = require.resolve('../services/habitScheduleService');
  const controllerPath = require.resolve('../controllers/habitScheduleController');
  const originalService = require.cache[servicePath];
  const originalController = require.cache[controllerPath];

  require.cache[servicePath] = {
    id: servicePath, filename: servicePath, loaded: true, exports: serviceMock
  };
  delete require.cache[controllerPath];

  t.after(() => {
    delete require.cache[controllerPath];
    if (originalController) require.cache[controllerPath] = originalController;
    if (originalService) require.cache[servicePath] = originalService;
    else delete require.cache[servicePath];
  });

  return require('../controllers/habitScheduleController');
}

const fakeRes = () => {
  const res = { statusCode: 200, body: null };
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (body) => { res.body = body; return res; };
  return res;
};

test('the controller takes the owner from the authenticated user only', async (t) => {
  const calls = [];
  const controller = loadController(t, {
    setSchedule: async (...args) => { calls.push(args); return { key: 'exercise' }; }
  });

  const res = fakeRes();
  await controller.setHabitSchedule(
    {
      user: { _id: 'user-a', timezone: 'Asia/Karachi' },
      params: { key: 'exercise' },
      body: { userId: 'user-b', schedule: { type: 'daily' }, preferences: { theme: 'x' } }
    },
    res,
    () => { throw new Error('next should not be called'); }
  );

  assert.deepEqual(calls[0], [
    'user-a', 'exercise', { type: 'daily' }, { timeZone: 'Asia/Karachi' }
  ]);
  assert.equal(res.body.success, true);
});

test('the controller forwards errors and survives a missing body', async (t) => {
  const boom = new Error('boom');
  const controller = loadController(t, {
    setSchedule: async () => { throw boom; },
    getSchedules: async () => { throw boom; }
  });

  const forwarded = [];
  await controller.setHabitSchedule(
    { user: { _id: 'u', timezone: 'UTC' }, params: { key: 'exercise' } },
    fakeRes(), (err) => forwarded.push(err)
  );
  await controller.getHabitSchedules(
    { user: { _id: 'u', timezone: 'UTC' } }, fakeRes(), (err) => forwarded.push(err)
  );
  assert.deepEqual(forwarded, [boom, boom]);
});

test('the list controller passes the user timezone and wraps the result', async (t) => {
  const seen = [];
  const controller = loadController(t, {
    getSchedules: async (...args) => { seen.push(args); return { exercise: {} }; }
  });

  const res = fakeRes();
  await controller.getHabitSchedules(
    { user: { _id: 'u', timezone: 'America/New_York' } }, res, () => {}
  );

  assert.deepEqual(seen[0], ['u', { timeZone: 'America/New_York' }]);
  assert.deepEqual(res.body, { success: true, schedules: { exercise: {} } });
});

// ── Routes and authentication ─────────────────────────

test('the router exposes GET / and PUT /:key only', () => {
  const router = require('../routes/habitSchedules');
  const routes = router.stack
    .map((layer) => layer.route)
    .filter(Boolean)
    .map((r) => `${Object.keys(r.methods)[0].toUpperCase()} ${r.path}`);

  assert.deepEqual(routes.sort(), ['GET /', 'PUT /:key']);
});

async function withServer(t) {
  const express = require('express');
  const app = express();
  app.use(express.json());
  app.use('/api/habit-schedules', require('../routes/habitSchedules'));
  app.use((err, req, res, next) => res.status(err.statusCode || 500).json({ success: false })); // eslint-disable-line no-unused-vars

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}`;
}

for (const [method, urlPath] of [
  ['GET', '/api/habit-schedules'],
  ['PUT', '/api/habit-schedules/exercise']
]) {
  test(`${method} ${urlPath} rejects a request with no token`, async (t) => {
    const base = await withServer(t);
    const res = await fetch(base + urlPath, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: method === 'GET' ? undefined : JSON.stringify({ schedule: { type: 'daily' } })
    });
    assert.equal(res.status, 401);
  });
}

test('a forged token is rejected on the schedule routes', async (t) => {
  const base = await withServer(t);
  const res = await fetch(`${base}/api/habit-schedules/exercise`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer not.a.token' },
    body: JSON.stringify({ schedule: { type: 'daily' } })
  });
  assert.equal(res.status, 401);
});