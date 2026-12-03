'use strict';

/**
 * Custom-habit scheduling: model, service, controller and route.
 * Runs against real Mongoose documents (validation included) with the
 * database calls replaced by an in-memory store. No database is needed.
 */

process.env.MONGO_URI ??= 'mongodb://127.0.0.1:27017/life-tracker-test';
process.env.JWT_SECRET ??= 'test-jwt-secret';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

const CustomHabit = require('../models/CustomHabit');
const service = require('../services/customHabitsService');
const { getScheduleForDate } = require('../utils/habitSchedule');

const USER_A = new mongoose.Types.ObjectId();
const USER_B = new mongoose.Types.ObjectId();

// Wed 2026-03-11. Mon 2026-03-09 starts the week; next Monday is 2026-03-16.
const WED = new Date('2026-03-11T08:00:00.000Z');
const FRI = new Date('2026-03-13T08:00:00.000Z');
const opts = (now) => ({ timeZone: 'UTC', now });

const isBadRequest = (err) => err.statusCode === 400;
const isNotFound = (err) => err.statusCode === 404;

/** In-memory replacement for the CustomHabit database calls. */
function useStore(t, docs = []) {
  const original = {
    findOne: CustomHabit.findOne,
    find: CustomHabit.find,
    create: CustomHabit.create,
    countForUser: CustomHabit.countForUser
  };

  const state = { docs, findOneCalls: [], saves: [], created: [], count: docs.length };

  const attachSave = (doc) => {
    doc.save = async function save() {
      await this.validate();
      state.saves.push({ doc: this, modified: this.modifiedPaths() });
      return this;
    };
    return doc;
  };
  docs.forEach(attachSave);

  CustomHabit.findOne = async (query) => {
    state.findOneCalls.push(query);
    return state.docs.find((d) =>
      String(d._id) === String(query._id) && String(d.userId) === String(query.userId)
    ) || null;
  };
  CustomHabit.find = (query) => ({
    sort: () => ({
      lean: async () =>
        state.docs
          .filter((d) => String(d.userId) === String(query.userId))
          .map((d) => d.toObject())
    })
  });
  CustomHabit.countForUser = async () => state.count;
  CustomHabit.create = async (data) => {
    const doc = new CustomHabit(data);
    await doc.validate();
    state.created.push(doc);
    return doc;
  };

  t.after(() => Object.assign(CustomHabit, original));
  return state;
}

// hydrate() builds a document like one loaded from the database (not "new"),
// so modifiedPaths() reports only what the service actually changes.
const makeHabit = (userId, name, extra = {}) =>
  CustomHabit.hydrate(
    new CustomHabit({ userId, name, type: 'good', ...extra }).toObject()
  );

const versionsOf = (doc) => doc.toObject().scheduleVersions;

// ── Model ─────────────────────────────────────────────

test('a legacy habit has no schedule field and stays valid', async () => {
  const habit = makeHabit(USER_A, 'Walk');
  await habit.validate();
  assert.equal(habit.scheduleVersions, undefined);
  assert.equal('scheduleVersions' in habit.toObject(), false);
});

test('a valid schedule history is accepted', async () => {
  const habit = makeHabit(USER_A, 'Walk', {
    scheduleVersions: [{ from: '2026-03-09', schedule: { type: 'weekdays', days: [1, 3] } }]
  });
  await habit.validate();
  assert.deepEqual(versionsOf(habit), [
    { from: '2026-03-09', schedule: { type: 'weekdays', days: [1, 3] } }
  ]);
});

test('the schedule engine reads a habit through toObject()', async () => {
  const habit = makeHabit(USER_A, 'Walk', {
    scheduleVersions: [{ from: '2026-03-09', schedule: { type: 'weekdays', days: [1, 3] } }]
  });
  assert.deepEqual(
    getScheduleForDate(versionsOf(habit), '2026-03-10'),
    { type: 'weekdays', days: [1, 3] }
  );
});

for (const [label, versions] of [
  ['an unknown type', [{ from: '2026-03-09', schedule: { type: 'monthly' } }]],
  ['a malformed date', [{ from: '09/03/2026', schedule: { type: 'daily' } }]],
  ['a missing date', [{ schedule: { type: 'daily' } }]],
  ['a target above 7', [{ from: '2026-03-09', schedule: { type: 'weekly_target', target: 9 } }]]
]) {
  test(`the model rejects ${label}`, async () => {
    const habit = makeHabit(USER_A, 'Walk', { scheduleVersions: versions });
    await assert.rejects(() => habit.validate());
  });
}

test('the model rejects more than 50 schedule versions', async () => {
  const versions = Array.from({ length: 51 }, (_, i) => ({
    from: `2025-01-${String((i % 28) + 1).padStart(2, '0')}`,
    schedule: { type: 'daily' }
  }));
  await assert.rejects(() => makeHabit(USER_A, 'Walk', { scheduleVersions: versions }).validate());
});

// ── Reading habits ────────────────────────────────────

test('listing habits adds the current schedule without leaking history', async (t) => {
  const legacy = makeHabit(USER_A, 'Legacy');
  const scheduled = makeHabit(USER_A, 'Gym', {
    scheduleVersions: [{ from: '2026-03-01', schedule: { type: 'weekdays', days: [1, 3, 5] } }]
  });
  const others = makeHabit(USER_B, 'Not mine');
  useStore(t, [legacy, scheduled, others]);

  const habits = await service.getCustomHabits(USER_A, opts(WED));

  assert.equal(habits.length, 2);
  assert.deepEqual(habits[0].schedule, { type: 'daily' });
  assert.equal(habits[0].upcomingSchedule, null);
  assert.deepEqual(habits[1].schedule, { type: 'weekdays', days: [1, 3, 5] });
  assert.equal(habits.every((h) => !('scheduleVersions' in h)), true);
  assert.equal(habits.some((h) => h.name === 'Not mine'), false);
  // Existing fields are untouched.
  assert.equal(habits[1].name, 'Gym');
  assert.equal(habits[1].type, 'good');
  assert.ok(habits[1]._id);
});

test('listing habits shows a planned change separately from the current schedule', async (t) => {
  const habit = makeHabit(USER_A, 'Gym', {
    scheduleVersions: [
      { from: '2026-03-01', schedule: { type: 'weekdays', days: [1] } },
      { from: '2026-03-16', schedule: { type: 'weekly_target', target: 3 } }
    ]
  });
  useStore(t, [habit]);

  const [listed] = await service.getCustomHabits(USER_A, opts(WED));
  assert.deepEqual(listed.schedule, { type: 'weekdays', days: [1] });
  assert.deepEqual(listed.upcomingSchedule, {
    from: '2026-03-16', schedule: { type: 'weekly_target', target: 3 }
  });
});

// ── Changing a schedule ───────────────────────────────

test('selected weekdays start today', async (t) => {
  const habit = makeHabit(USER_A, 'Gym');
  const store = useStore(t, [habit]);

  const result = await service.setSchedule(
    USER_A, String(habit._id), { type: 'weekdays', days: [5, 1, 3] }, opts(WED)
  );

  assert.equal(result.effectiveFrom, '2026-03-11');
  assert.deepEqual(result.schedule, { type: 'weekdays', days: [1, 3, 5] });
  assert.equal(result.upcomingSchedule, null);
  assert.equal(store.saves.length, 1);
  assert.deepEqual(versionsOf(habit), [
    { from: '2026-03-11', schedule: { type: 'weekdays', days: [1, 3, 5] } }
  ]);
});

test('a weekly target starts next Monday and today keeps the old rule', async (t) => {
  const habit = makeHabit(USER_A, 'Read');
  useStore(t, [habit]);

  const result = await service.setSchedule(
    USER_A, String(habit._id), { type: 'weekly_target', target: 3 }, opts(WED)
  );

  assert.equal(result.effectiveFrom, '2026-03-16');
  assert.deepEqual(result.schedule, { type: 'daily' });
  assert.deepEqual(result.upcomingSchedule, {
    from: '2026-03-16', schedule: { type: 'weekly_target', target: 3 }
  });
});

test('a second change keeps the earlier version unchanged', async (t) => {
  const habit = makeHabit(USER_A, 'Gym');
  useStore(t, [habit]);

  await service.setSchedule(USER_A, String(habit._id), { type: 'weekdays', days: [1, 3] }, opts(WED));
  await service.setSchedule(USER_A, String(habit._id), { type: 'daily' }, opts(FRI));

  assert.deepEqual(versionsOf(habit), [
    { from: '2026-03-11', schedule: { type: 'weekdays', days: [1, 3] } },
    { from: '2026-03-13', schedule: { type: 'daily' } }
  ]);
  // The day the first schedule applied is still judged by it.
  assert.deepEqual(
    getScheduleForDate(versionsOf(habit), '2026-03-12'),
    { type: 'weekdays', days: [1, 3] }
  );
});

test('saving the schedule already in force writes nothing', async (t) => {
  const habit = makeHabit(USER_A, 'Gym', {
    scheduleVersions: [{ from: '2026-03-01', schedule: { type: 'weekdays', days: [1, 3] } }]
  });
  const store = useStore(t, [habit]);

  await service.setSchedule(USER_A, String(habit._id), { type: 'weekdays', days: [3, 1] }, opts(WED));
  assert.equal(store.saves.length, 0);
});

test('choosing daily on a legacy habit writes nothing', async (t) => {
  const habit = makeHabit(USER_A, 'Gym');
  const store = useStore(t, [habit]);

  const result = await service.setSchedule(USER_A, String(habit._id), { type: 'daily' }, opts(WED));
  assert.equal(store.saves.length, 0);
  assert.deepEqual(result.schedule, { type: 'daily' });
  assert.equal(habit.scheduleVersions, undefined);
});

test('only scheduleVersions is written', async (t) => {
  const habit = makeHabit(USER_A, 'Gym', { emoji: '🏋️' });
  const store = useStore(t, [habit]);

  await service.setSchedule(USER_A, String(habit._id), { type: 'weekdays', days: [2] }, opts(WED));

  assert.equal(store.saves.length, 1);
  assert.ok(store.saves[0].modified.length > 0);
  assert.ok(store.saves[0].modified.every((p) => p.startsWith('scheduleVersions')));
  assert.equal(habit.name, 'Gym');
  assert.equal(habit.emoji, '🏋️');
  assert.equal(habit.type, 'good');
  assert.equal(String(habit.userId), String(USER_A));
});

// ── Good habits only ──────────────────────────────────

test('a bad habit cannot be scheduled', async (t) => {
  const habit = makeHabit(USER_A, 'Gaming', { type: 'bad' });
  const store = useStore(t, [habit]);

  await assert.rejects(
    () => service.setSchedule(USER_A, String(habit._id), { type: 'weekdays', days: [1] }, opts(WED)),
    isBadRequest
  );
  assert.equal(store.saves.length, 0);
  assert.equal(habit.scheduleVersions, undefined);
});

test('creating a bad habit with a schedule is rejected', async (t) => {
  const store = useStore(t, []);
  await assert.rejects(
    () => service.createCustomHabit(
      USER_A, { name: 'Gaming', type: 'bad', schedule: { type: 'weekdays', days: [1] } }, opts(WED)
    ),
    isBadRequest
  );
  assert.equal(store.created.length, 0);
});

test('creating a bad habit without a schedule still works', async (t) => {
  const store = useStore(t, []);
  const habit = await service.createCustomHabit(
    USER_A, { name: 'Gaming', type: 'bad' }, opts(WED)
  );
  assert.equal(habit.type, 'bad');
  assert.equal(store.created.length, 1);
});

// ── Authorization and ownership ───────────────────────

test("a user cannot change another user's habit schedule", async (t) => {
  const theirs = makeHabit(USER_B, 'Private');
  const store = useStore(t, [theirs]);

  await assert.rejects(
    () => service.setSchedule(USER_A, String(theirs._id), { type: 'weekdays', days: [1] }, opts(WED)),
    isNotFound
  );
  assert.equal(store.saves.length, 0);
  assert.equal(theirs.scheduleVersions, undefined);
});

test('the owner filter is part of every lookup', async (t) => {
  const mine = makeHabit(USER_A, 'Mine');
  const store = useStore(t, [mine]);

  await service.setSchedule(USER_A, String(mine._id), { type: 'weekdays', days: [1] }, opts(WED));
  assert.equal(store.findOneCalls.length, 1);
  assert.equal(String(store.findOneCalls[0].userId), String(USER_A));
  assert.equal(String(store.findOneCalls[0]._id), String(mine._id));
});

test('an unknown habit id returns not found', async (t) => {
  useStore(t, []);
  await assert.rejects(
    () => service.setSchedule(USER_A, String(new mongoose.Types.ObjectId()), { type: 'daily' }, opts(WED)),
    isNotFound
  );
});

for (const [label, id] of [
  ['text', 'not-an-id'],
  ['an empty string', ''],
  ['undefined', undefined],
  ['a number', 123],
  ['an injected operator object', { $ne: null }],
  ['an injected operator string', '{"$ne":null}'],
  ['an array', [String(new mongoose.Types.ObjectId())]]
]) {
  test(`a habit id that is ${label} never reaches the database`, async (t) => {
    const store = useStore(t, [makeHabit(USER_A, 'Mine')]);
    await assert.rejects(
      () => service.setSchedule(USER_A, id, { type: 'daily' }, opts(WED)),
      isNotFound
    );
    assert.equal(store.findOneCalls.length, 0);
  });
}

// ── Validation ────────────────────────────────────────

for (const [label, schedule] of [
  ['a missing schedule', undefined],
  ['an empty weekday list', { type: 'weekdays', days: [] }],
  ['weekday 0', { type: 'weekdays', days: [0] }],
  ['weekday 8', { type: 'weekdays', days: [8] }],
  ['duplicate weekdays', { type: 'weekdays', days: [1, 1] }],
  ['target 0', { type: 'weekly_target', target: 0 }],
  ['target 8', { type: 'weekly_target', target: 8 }],
  ['a string target', { type: 'weekly_target', target: '3' }],
  ['an unknown type', { type: 'hourly' }],
  ['an owner field inside the schedule', { type: 'daily', userId: String(USER_B) }],
  ['an injected operator', { type: 'daily', $set: { name: 'x' } }]
]) {
  test(`${label} is rejected before the database is touched`, async (t) => {
    const habit = makeHabit(USER_A, 'Mine');
    const store = useStore(t, [habit]);
    await assert.rejects(
      () => service.setSchedule(USER_A, String(habit._id), schedule, opts(WED)),
      isBadRequest
    );
    assert.equal(store.findOneCalls.length, 0);
    assert.equal(store.saves.length, 0);
  });
}

// ── Creating habits ───────────────────────────────────

test('an existing create request without a schedule still works', async (t) => {
  const store = useStore(t, []);
  const habit = await service.createCustomHabit(
    USER_A, { name: ' Stretch ', emoji: '🧘', type: 'good' }, opts(WED)
  );
  assert.equal(habit.name, 'Stretch');
  assert.equal(habit.scheduleVersions, undefined);
  assert.equal(store.created.length, 1);
});

test('creating with a daily schedule stores no history', async (t) => {
  useStore(t, []);
  const habit = await service.createCustomHabit(
    USER_A, { name: 'Stretch', type: 'good', schedule: { type: 'daily' } }, opts(WED)
  );
  assert.equal(habit.scheduleVersions, undefined);
});

test('creating with weekdays starts today', async (t) => {
  useStore(t, []);
  const habit = await service.createCustomHabit(
    USER_A, { name: 'Gym', type: 'good', schedule: { type: 'weekdays', days: [2, 4] } }, opts(WED)
  );
  assert.deepEqual(versionsOf(habit), [
    { from: '2026-03-11', schedule: { type: 'weekdays', days: [2, 4] } }
  ]);
});

test('creating with a weekly target covers the whole current week', async (t) => {
  useStore(t, []);
  const habit = await service.createCustomHabit(
    USER_A, { name: 'Read', type: 'good', schedule: { type: 'weekly_target', target: 3 } }, opts(WED)
  );
  assert.deepEqual(versionsOf(habit), [
    { from: '2026-03-09', schedule: { type: 'weekly_target', target: 3 } }
  ]);
});

test('creating with an invalid schedule saves nothing', async (t) => {
  const store = useStore(t, []);
  await assert.rejects(
    () => service.createCustomHabit(
      USER_A, { name: 'Gym', type: 'good', schedule: { type: 'weekdays', days: [] } }, opts(WED)
    ),
    isBadRequest
  );
  assert.equal(store.created.length, 0);
});

test('creating with an unsupported schedule property is rejected, even for daily', async (t) => {
  const store = useStore(t, []);
  await assert.rejects(
    () => service.createCustomHabit(
      USER_A,
      { name: 'Gym', type: 'good', schedule: { type: 'daily', userId: String(USER_B) } },
      opts(WED)
    ),
    isBadRequest
  );
  assert.equal(store.created.length, 0);
});

test('the limit of ten custom habits still applies', async (t) => {
  const store = useStore(t, []);
  store.count = 10;
  await assert.rejects(
    () => service.createCustomHabit(USER_A, { name: 'One more', type: 'good' }, opts(WED)),
    isBadRequest
  );
});

test('a schedule cannot be used to set protected fields on creation', async (t) => {
  useStore(t, []);
  const habit = await service.createCustomHabit(
    USER_A,
    { name: 'Gym', type: 'good', userId: String(USER_B), schedule: { type: 'daily' } },
    opts(WED)
  );
  assert.equal(String(habit.userId), String(USER_A));
});

// ── Controller ────────────────────────────────────────

function loadController(t, serviceMock) {
  const servicePath = require.resolve('../services/customHabitsService');
  const controllerPath = require.resolve('../controllers/customHabitsController');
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

  return require('../controllers/customHabitsController');
}

const fakeRes = () => {
  const res = { statusCode: 200, body: null };
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (body) => { res.body = body; return res; };
  return res;
};

test('the schedule controller takes the owner from the authenticated user only', async (t) => {
  const calls = [];
  const controller = loadController(t, {
    setSchedule: async (...args) => { calls.push(args); return { ok: true }; }
  });

  const res = fakeRes();
  await controller.setCustomHabitSchedule(
    {
      user: { _id: 'user-a', timezone: 'Asia/Karachi' },
      params: { id: 'habit-1' },
      body: { userId: 'user-b', schedule: { type: 'daily' }, name: 'hacked' }
    },
    res,
    () => { throw new Error('next should not be called'); }
  );

  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], [
    'user-a', 'habit-1', { type: 'daily' }, { timeZone: 'Asia/Karachi' }
  ]);
  assert.equal(res.body.success, true);
});

test('the schedule controller forwards errors', async (t) => {
  const boom = new Error('boom');
  const controller = loadController(t, { setSchedule: async () => { throw boom; } });

  let forwarded;
  await controller.setCustomHabitSchedule(
    { user: { _id: 'u', timezone: 'UTC' }, params: { id: 'h' }, body: {} },
    fakeRes(),
    (err) => { forwarded = err; }
  );
  assert.equal(forwarded, boom);
});

test('the schedule controller survives a missing body', async (t) => {
  const calls = [];
  const controller = loadController(t, {
    setSchedule: async (...args) => { calls.push(args); return {}; }
  });
  await controller.setCustomHabitSchedule(
    { user: { _id: 'u', timezone: 'UTC' }, params: { id: 'h' } },
    fakeRes(),
    () => {}
  );
  assert.equal(calls[0][2], undefined);
});

test('listing and creating pass the user timezone to the service', async (t) => {
  const seen = [];
  const controller = loadController(t, {
    getCustomHabits: async (...a) => { seen.push(['get', a]); return []; },
    createCustomHabit: async (...a) => { seen.push(['create', a]); return {}; }
  });

  const user = { _id: 'u', timezone: 'America/New_York' };
  await controller.getCustomHabits({ user }, fakeRes(), () => {});
  await controller.createCustomHabit({ user, body: { name: 'x' } }, fakeRes(), () => {});

  assert.deepEqual(seen[0][1], ['u', { timeZone: 'America/New_York' }]);
  assert.deepEqual(seen[1][1], ['u', { name: 'x' }, { timeZone: 'America/New_York' }]);
});

// ── Route and authentication ──────────────────────────

test('the schedule route is registered as PUT /:id/schedule', () => {
  const router = require('../routes/customHabits');
  const route = router.stack
    .map((layer) => layer.route)
    .filter(Boolean)
    .find((r) => r.path === '/:id/schedule');

  assert.ok(route, 'route exists');
  assert.deepEqual(Object.keys(route.methods), ['put']);
});

test('existing custom-habit routes are unchanged', () => {
  const router = require('../routes/customHabits');
  const routes = router.stack
    .map((layer) => layer.route)
    .filter(Boolean)
    .map((r) => `${Object.keys(r.methods)[0].toUpperCase()} ${r.path}`);

  for (const expected of ['GET /', 'POST /', 'DELETE /:id']) {
    assert.ok(routes.includes(expected), expected);
  }
});

async function withServer(t) {
  const express = require('express');
  const app = express();
  app.use(express.json());
  app.use('/api/custom-habits', require('../routes/customHabits'));
  app.use((err, req, res, next) => res.status(err.statusCode || 500).json({ success: false })); // eslint-disable-line no-unused-vars

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}`;
}

for (const [method, path] of [
  ['GET', '/api/custom-habits'],
  ['POST', '/api/custom-habits'],
  ['PUT', '/api/custom-habits/507f1f77bcf86cd799439011/schedule'],
  ['DELETE', '/api/custom-habits/507f1f77bcf86cd799439011']
]) {
  test(`${method} ${path.replace(/\/[0-9a-f]{24}/, '/:id')} rejects a request with no token`, async (t) => {
    const base = await withServer(t);
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: method === 'GET' || method === 'DELETE'
        ? undefined
        : JSON.stringify({ schedule: { type: 'daily' } })
    });
    assert.equal(res.status, 401);
  });
}

test('a forged token is rejected on the schedule route', async (t) => {
  const base = await withServer(t);
  const res = await fetch(`${base}/api/custom-habits/507f1f77bcf86cd799439011/schedule`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer not.a.token' },
    body: JSON.stringify({ schedule: { type: 'daily' } })
  });
  assert.equal(res.status, 401);
});