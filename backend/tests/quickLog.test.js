'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

const Entry = require('../models/Entry');
const User = require('../models/User');
const { createQuickLogToken, verifyQuickLogToken, TTL_MS } = require('../utils/quickLogToken');
const { pickQuickHabits } = require('../utils/quickLogPlan');
const quickLogService = require('../services/quickLogService');

const NOW = new Date('2026-11-15T10:00:00.000Z'); // 15:00 on 2026-11-15 in Karachi
const DATE = '2026-11-15';
const UID = '64b000000000000000000001';

// ── token ─────────────────────────────────────────────
test('a token round-trips user, date and habit', () => {
  const t = createQuickLogToken({ userId: UID, date: DATE, habit: 'exercise' }, NOW.getTime());
  assert.deepEqual(verifyQuickLogToken(t, NOW.getTime()), { userId: UID, date: DATE, habit: 'exercise' });
});

test('a token expires after 12 hours, exactly', () => {
  const t = createQuickLogToken({ userId: UID, date: DATE, habit: 'exercise' }, NOW.getTime());
  assert.ok(verifyQuickLogToken(t, NOW.getTime() + TTL_MS - 1));
  assert.equal(verifyQuickLogToken(t, NOW.getTime() + TTL_MS), null);
});

test('a changed payload or signature is rejected', () => {
  const t = createQuickLogToken({ userId: UID, date: DATE, habit: 'exercise' }, NOW.getTime());
  const [payload, sig] = t.split('.');
  const forged = Buffer.from(JSON.stringify({ v: 1, u: UID, d: DATE, h: 'reading', x: NOW.getTime() + TTL_MS })).toString('base64url');
  assert.equal(verifyQuickLogToken(`${forged}.${sig}`, NOW.getTime()), null);
  assert.equal(verifyQuickLogToken(`${payload}.${sig.slice(0, -2)}AA`, NOW.getTime()), null);
  assert.equal(verifyQuickLogToken(`${payload}.`, NOW.getTime()), null);
});

test('a token signed under another secret is rejected', () => {
  const t = createQuickLogToken({ userId: UID, date: DATE, habit: 'exercise' }, NOW.getTime());
  const original = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'a-different-secret';
  try {
    assert.equal(verifyQuickLogToken(t, NOW.getTime()), null);
  } finally {
    process.env.JWT_SECRET = original;
  }
});

test('a login token is not a quick-log token', () => {
  const login = jwt.sign({ id: UID }, process.env.JWT_SECRET);
  assert.equal(verifyQuickLogToken(login, NOW.getTime()), null);
});

test('malformed input is rejected without throwing', () => {
  for (const v of [undefined, null, 5, {}, '', 'abc', 'a.b.c', '.', 'x'.repeat(600)]) {
    assert.equal(verifyQuickLogToken(v, NOW.getTime()), null);
  }
});

// A correctly signed token with an unexpected shape, built with the same key
// derivation the service uses, to prove the shape checks matter on their own.
const crypto = require('node:crypto');
function signed(payloadObj, { extra = '' } = {}) {
  const key = crypto.createHmac('sha256', process.env.JWT_SECRET).update('lifetracker:quick-log:v1').digest();
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto.createHmac('sha256', key).update(payload).digest('base64url');
  return `${payload}.${sig}${extra}`;
}
const good = (over = {}) => ({ v: 1, u: UID, d: DATE, h: 'exercise', x: NOW.getTime() + 1000, ...over });

test('a correctly signed token is accepted (control for the shape checks)', () => {
  assert.deepEqual(verifyQuickLogToken(signed(good()), NOW.getTime()), { userId: UID, date: DATE, habit: 'exercise' });
});

test('a signed token of another version is rejected', () => {
  assert.equal(verifyQuickLogToken(signed(good({ v: 2 })), NOW.getTime()), null);
  assert.equal(verifyQuickLogToken(signed(good({ v: undefined })), NOW.getTime()), null);
});

test('a token with a missing or wrongly typed field is rejected', () => {
  assert.equal(verifyQuickLogToken(signed(good({ u: 5 })), NOW.getTime()), null);
  assert.equal(verifyQuickLogToken(signed(good({ d: undefined })), NOW.getTime()), null);
  assert.equal(verifyQuickLogToken(signed(good({ h: null })), NOW.getTime()), null);
  assert.equal(verifyQuickLogToken(signed(good({ x: 'soon' })), NOW.getTime()), null);
});

test('extra parts after a valid token are rejected', () => {
  const valid = createQuickLogToken({ userId: UID, date: DATE, habit: 'exercise' }, NOW.getTime());
  assert.ok(verifyQuickLogToken(valid, NOW.getTime()));
  assert.equal(verifyQuickLogToken(`${valid}.extra`, NOW.getTime()), null);
});

test('an over-long token is rejected even when correctly signed', () => {
  const long = signed(good({ pad: 'x'.repeat(600) }));
  assert.ok(long.length > 512);
  assert.equal(verifyQuickLogToken(long, NOW.getTime()), null);
});

// ── plan ──────────────────────────────────────────────
const user = (preferences = {}) => ({ _id: UID, timezone: 'Asia/Karachi', preferences });
const keys = (list) => list.map((h) => h.key);

test('buttons are the first two tracked habits, never prayer', () => {
  assert.deepEqual(keys(pickQuickHabits({ user: user(), date: DATE })), ['morning', 'exercise']);
  const p = user({ trackedHabits: { good: ['prayer', 'reading', 'coding', 'diet'], bad: [] } });
  assert.deepEqual(keys(pickQuickHabits({ user: p, date: DATE })), ['reading', 'coding']);
});

test('habits already done today get no button', () => {
  const entry = { good: { morning: true, exercise: false } };
  assert.deepEqual(keys(pickQuickHabits({ user: user(), entry, date: DATE })), ['exercise', 'reading']);
});

test('only habits scheduled for today get a button', () => {
  // 2026-11-15 is a Sunday (ISO weekday 7). Morning: Mon-Fri only.
  const prefs = {
    habitSchedules: { morning: [{ from: '2026-01-01', schedule: { type: 'weekdays', days: [1, 2, 3, 4, 5] } }] }
  };
  assert.deepEqual(keys(pickQuickHabits({ user: user(prefs), date: DATE })), ['exercise', 'reading']);
  assert.ok(keys(pickQuickHabits({ user: user(prefs), date: '2026-11-16', limit: 8 })).includes('morning'));
});

test('weekly-target habits are not offered', () => {
  const prefs = { habitSchedules: { morning: [{ from: '2026-01-01', schedule: { type: 'weekly_target', target: 3 } }] } };
  assert.ok(!keys(pickQuickHabits({ user: user(prefs), date: DATE, limit: 8 })).includes('morning'));
});

test('nothing is offered when no good habit qualifies', () => {
  const p = user({ trackedHabits: { good: ['prayer'], bad: [] } });
  assert.deepEqual(pickQuickHabits({ user: p, date: DATE }), []);
  assert.deepEqual(pickQuickHabits({ user: user({ trackedHabits: { good: [], bad: [] } }), date: DATE }), []);
});

// ── push extras ───────────────────────────────────────
function withEnv(vars, fn) {
  const saved = {};
  for (const k of Object.keys(vars)) { saved[k] = process.env[k]; if (vars[k] === undefined) delete process.env[k]; else process.env[k] = vars[k]; }
  try { return fn(); } finally {
    for (const k of Object.keys(vars)) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
  }
}
const extras = (env) => withEnv(env, () => quickLogService.buildPushExtras({ user: user(), date: DATE, now: NOW.getTime() }));

test('no PUBLIC_API_URL means no buttons', () => {
  assert.equal(extras({ PUBLIC_API_URL: undefined }), null);
  assert.equal(extras({ PUBLIC_API_URL: '' }), null);
});

test('the endpoint must be https in production, and a clean URL', () => {
  assert.equal(extras({ PUBLIC_API_URL: 'http://api.example.com/api', NODE_ENV: 'production' }), null);
  assert.equal(extras({ PUBLIC_API_URL: 'http://localhost:5000/api', NODE_ENV: 'production' }), null);
  assert.equal(extras({ PUBLIC_API_URL: 'not a url', NODE_ENV: 'production' }), null);
  assert.equal(extras({ PUBLIC_API_URL: 'https://api.example.com/api?x=1', NODE_ENV: 'production' }), null);
  assert.ok(extras({ PUBLIC_API_URL: 'http://localhost:5000/api', NODE_ENV: 'development' }));
});

test('extras carry two buttons, each with its own valid token', () => {
  const e = extras({ PUBLIC_API_URL: 'https://api.example.com/api/', NODE_ENV: 'production' });
  assert.equal(e.quickLog.url, 'https://api.example.com/api/push/quick-log');
  assert.deepEqual(e.actions.map((a) => a.action), ['ql:morning', 'ql:exercise']);
  assert.deepEqual(e.actions.map((a) => a.title), ['Done: Morning Routine', 'Done: Exercise']);
  assert.equal(verifyQuickLogToken(e.quickLog.tokens['ql:exercise'], NOW.getTime()).habit, 'exercise');
  assert.notEqual(e.quickLog.tokens['ql:morning'], e.quickLog.tokens['ql:exercise']);
  // Small enough to sit well inside a push message.
  assert.ok(JSON.stringify(e).length < 1500);
});

test('no extras when no habit qualifies', () => {
  const none = withEnv({ PUBLIC_API_URL: 'https://api.example.com/api' }, () =>
    quickLogService.buildPushExtras({ user: user({ trackedHabits: { good: ['prayer'], bad: [] } }), date: DATE }));
  assert.equal(none, null);
});

// ── redeem ────────────────────────────────────────────
const originals = { findById: User.findById, findOne: Entry.findOne, save: Entry.prototype.save };
test.afterEach(() => {
  User.findById = originals.findById;
  Entry.findOne = originals.findOne;
  Entry.prototype.save = originals.save;
});

const tokenFor = (habit, date = DATE, at = NOW.getTime()) => createQuickLogToken({ userId: UID, date, habit }, at);

function setup({ userDoc = user(), existing = null, saveErrors = [] } = {}) {
  const saved = [];
  User.findById = () => ({ select: () => ({ lean: async () => userDoc }) });
  let calls = 0;
  Entry.findOne = async () => {
    calls += 1;
    if (!existing) return null;
    existing.save = async () => { saved.push(existing); return existing; };
    return existing;
  };
  Entry.prototype.save = async function () {
    if (saveErrors.length) throw saveErrors.shift();
    saved.push(this);
    return this;
  };
  return { saved, findOneCalls: () => calls };
}

const rejectsWith = (status) => (e) => e.statusCode === status;

test('an invalid token is a 401 and saves nothing', async () => {
  const { saved } = setup();
  await assert.rejects(quickLogService.redeem('nope', { now: NOW }), rejectsWith(401));
  assert.equal(saved.length, 0);
});

test('a token for another day is a 410', async () => {
  const { saved } = setup();
  await assert.rejects(quickLogService.redeem(tokenFor('exercise', '2026-11-14'), { now: NOW }), rejectsWith(410));
  assert.equal(saved.length, 0);
});

test('the day is the user\'s own day, not UTC', async () => {
  // 20:00 UTC on Nov 14 is already Nov 15 in Karachi.
  const at = new Date('2026-11-14T20:00:00.000Z');
  const { saved } = setup();
  const r = await quickLogService.redeem(tokenFor('exercise', '2026-11-15', at.getTime()), { now: at });
  assert.equal(r.created, true);
  assert.equal(saved[0].date, '2026-11-15');
});

test('an unknown user is a 401', async () => {
  setup({ userDoc: null });
  await assert.rejects(quickLogService.redeem(tokenFor('exercise'), { now: NOW }), rejectsWith(401));
});

test('prayer and unknown habits are refused', async () => {
  setup();
  await assert.rejects(quickLogService.redeem(tokenFor('prayer'), { now: NOW }), rejectsWith(400));
  await assert.rejects(quickLogService.redeem(tokenFor('social'), { now: NOW }), rejectsWith(400));
});

test('a habit the user no longer tracks is a 409', async () => {
  const { saved } = setup({ userDoc: user({ trackedHabits: { good: ['reading'], bad: [] } }) });
  await assert.rejects(quickLogService.redeem(tokenFor('exercise'), { now: NOW }), rejectsWith(409));
  assert.equal(saved.length, 0);
});

test('with no entry today a quick entry is created that counts only the tapped habit', async () => {
  const { saved } = setup();
  const r = await quickLogService.redeem(tokenFor('exercise'), { now: NOW });
  assert.deepEqual(r, { habit: 'exercise', label: 'Exercise', created: true, alreadyDone: false });

  const e = saved[0];
  assert.equal(e.good.exercise, true);
  assert.equal(e.good.morning, false); // schema default, not "missed": see tracked below
  assert.deepEqual([...e.tracked.good], ['exercise']);
  assert.deepEqual([...e.tracked.bad], []);
  assert.equal(e.quickLog, true);
  assert.equal(e.mood, 3);
  assert.equal(e.validateSync(), undefined);
});

test('a quick entry\'s other habits are not counted as missed', async () => {
  const { saved } = setup();
  await quickLogService.redeem(tokenFor('exercise'), { now: NOW });
  const { isTrackedOnEntry } = require('../utils/trackedHabits');
  assert.equal(isTrackedOnEntry(saved[0], 'good', 'exercise'), true);
  assert.equal(isTrackedOnEntry(saved[0], 'good', 'morning'), false);
  assert.equal(isTrackedOnEntry(saved[0], 'bad', 'social'), false);
});

test('an existing full entry just gets the habit ticked', async () => {
  const existing = new Entry({ userId: UID, date: DATE, mood: 5, notes: 'kept', good: { morning: true }, bad: { junk: true } });
  const { saved } = setup({ existing });
  const r = await quickLogService.redeem(tokenFor('exercise'), { now: NOW });
  assert.deepEqual(r, { habit: 'exercise', label: 'Exercise', created: false, alreadyDone: false });
  assert.equal(saved[0], existing);
  assert.equal(existing.good.exercise, true);
  assert.equal(existing.good.morning, true);
  assert.equal(existing.bad.junk, true);
  assert.equal(existing.mood, 5);
  assert.equal(existing.notes, 'kept');
  assert.equal(existing.tracked, undefined);
  assert.equal(existing.quickLog, undefined);
});

test('a habit already ticked reports alreadyDone and saves nothing', async () => {
  const existing = new Entry({ userId: UID, date: DATE, mood: 4, good: { exercise: true } });
  const { saved } = setup({ existing });
  const r = await quickLogService.redeem(tokenFor('exercise'), { now: NOW });
  assert.equal(r.alreadyDone, true);
  assert.equal(saved.length, 0);
});

test('a second tap on another habit joins the same quick entry', async () => {
  const existing = new Entry({
    userId: UID, date: DATE, mood: 3, quickLog: true,
    good: { exercise: true }, tracked: { good: ['exercise'], bad: [] }
  });
  setup({ existing });
  await quickLogService.redeem(tokenFor('morning'), { now: NOW });
  assert.deepEqual([...existing.tracked.good], ['exercise', 'morning']);
  assert.equal(existing.good.morning, true);
  assert.equal(existing.quickLog, true);
});

test('a day saved with a smaller selection gets the habit added to it', async () => {
  const existing = new Entry({ userId: UID, date: DATE, mood: 4, good: { reading: true }, tracked: { good: ['reading'], bad: [] } });
  setup({ existing });
  await quickLogService.redeem(tokenFor('exercise'), { now: NOW });
  assert.deepEqual([...existing.tracked.good], ['reading', 'exercise']);
});

test('two taps at once: the loser of the create race ticks the winner\'s entry', async () => {
  const winner = new Entry({ userId: UID, date: DATE, mood: 3, quickLog: true, good: { morning: true }, tracked: { good: ['morning'], bad: [] } });
  const dup = Object.assign(new Error('E11000'), { code: 11000 });
  setup({ saveErrors: [dup] });
  let n = 0;
  Entry.findOne = async () => {
    n += 1;
    if (n === 1) return null;
    winner.save = async () => winner;
    return winner;
  };
  const r = await quickLogService.redeem(tokenFor('exercise'), { now: NOW });
  assert.equal(r.created, false);
  assert.equal(winner.good.exercise, true);
});

test('other database errors are not swallowed', async () => {
  setup({ saveErrors: [new Error('db down')] });
  await assert.rejects(quickLogService.redeem(tokenFor('exercise'), { now: NOW }), /db down/);
});

test('a quick entry still gets a score from the habits it counts', async () => {
  const e = new Entry({ userId: UID, date: DATE, mood: 3, good: { exercise: true }, bad: {}, tracked: { good: ['exercise'], bad: [] }, quickLog: true });
  await new Promise((resolve) => Entry.schema.s.hooks.execPre('save', e, [], resolve));
  assert.equal(e.netScore, 100);
});

// ── full log clears the flag ──────────────────────────
test('saving the full log clears the quick-log flag', async (t) => {
  const servicePath = require.resolve('../services/entriesService');
  const modelPath = require.resolve('../models/Entry');
  const origService = require.cache[servicePath];
  const origModel = require.cache[modelPath];
  const existing = { quickLog: true, tracked: { good: ['exercise'], bad: [] } };
  function FakeEntry() {}
  FakeEntry.findOne = async () => { existing.save = async () => existing; return existing; };
  require.cache[modelPath] = { id: modelPath, filename: modelPath, loaded: true, exports: FakeEntry };
  delete require.cache[servicePath];
  t.after(() => {
    delete require.cache[servicePath];
    if (origService) require.cache[servicePath] = origService;
    if (origModel) require.cache[modelPath] = origModel; else delete require.cache[modelPath];
  });

  const service = require('../services/entriesService');
  await service.saveEntry('u1', { date: '2026-03-01', good: { coding: true }, bad: {}, mood: 4 }, { timeZone: 'UTC', now: new Date('2026-03-10T20:00:00Z') });
  assert.equal(existing.quickLog, undefined);
  assert.equal(existing.mood, 4);
});

// ── endpoint ──────────────────────────────────────────
const { quickLog } = require('../controllers/pushController');

function run(body) {
  return new Promise((resolve) => {
    const res = {
      statusCode: 200,
      status(c) { this.statusCode = c; return this; },
      json(b) { resolve({ status: this.statusCode, body: b, error: null }); return this; }
    };
    quickLog({ body }, res, (error) => resolve({ error }));
  });
}

test('the endpoint needs a token string', async () => {
  for (const body of [undefined, {}, { token: '' }, { token: 5 }, { token: ['a'] }]) {
    const r = await run(body);
    assert.equal(r.error.statusCode, 400);
  }
});

test('the endpoint returns the redeem result', async () => {
  const original = quickLogService.redeem;
  quickLogService.redeem = async (token) => ({ habit: 'exercise', label: 'Exercise', created: false, alreadyDone: false, seen: token });
  try {
    const r = await run({ token: 'abc' });
    assert.ok(!r.error);
    assert.equal(r.body.success, true);
    assert.equal(r.body.label, 'Exercise');
    assert.equal(r.body.seen, 'abc');
  } finally {
    quickLogService.redeem = original;
  }
});

test('a rejected token reaches the error handler with its status', async () => {
  const r = await run({ token: 'garbage' });
  assert.equal(r.error.statusCode, 401);
});

test('the route is public but rate limited', () => {
  const fs = require('node:fs');
  const route = fs.readFileSync(require.resolve('../routes/push.js'), 'utf8');
  assert.match(route, /router\.post\('\/quick-log', quickLogLimiter, quickLog\)/);
  assert.doesNotMatch(route, /quick-log'[^)]*protect/);
});