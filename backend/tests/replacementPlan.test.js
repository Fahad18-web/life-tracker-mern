'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const HabitReplacement = require('../models/HabitReplacement');
const Entry = require('../models/Entry');
const habitReplacementService = require('../services/habitReplacementService');
const controller = require('../controllers/habitReplacementController');
const { normalizePlan, readPlan, PLAN_MAX_LENGTH } = require('../utils/replacementPlan');

const read = (rel) => fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf8');

// ── normalizePlan ─────────────────────────────────────

test('the limit is 120 characters', () => {
  assert.equal(PLAN_MAX_LENGTH, 120);
});

test('no plan, null and an empty object are all "no plan"', () => {
  for (const input of [undefined, null, {}, { cue: '', action: '' }, { cue: '   ', action: ' ' }]) {
    assert.deepEqual(normalizePlan(input), { cue: '', action: '' });
  }
});

test('a plan is trimmed and has its spaces tidied', () => {
  assert.deepEqual(
    normalizePlan({ cue: '  I open   social media \n at night ', action: '\tgo for\ta walk  ' }),
    { cue: 'I open social media at night', action: 'go for a walk' }
  );
});

test('control characters are replaced by spaces', () => {
  assert.equal(normalizePlan({ cue: 'a\u0000b\u0007c' }).cue, 'a b c');
});

test('a cue alone is allowed (the action then defaults on screen)', () => {
  assert.deepEqual(normalizePlan({ cue: 'I feel tired' }), { cue: 'I feel tired', action: '' });
});

test('an action without a cue is rejected', () => {
  assert.throws(() => normalizePlan({ action: 'walk' }), (e) => e.statusCode === 400 && /If/.test(e.message));
  assert.throws(() => normalizePlan({ cue: '  ', action: 'walk' }), (e) => e.statusCode === 400);
});

test('exactly 120 characters is accepted, 121 is rejected', () => {
  assert.equal(normalizePlan({ cue: 'a'.repeat(120) }).cue.length, 120);
  assert.throws(() => normalizePlan({ cue: 'a'.repeat(121) }), (e) => e.statusCode === 400 && /120/.test(e.message));
  assert.throws(() => normalizePlan({ cue: 'x', action: 'b'.repeat(121) }), (e) => e.statusCode === 400);
});

test('length is checked after tidying, so extra spaces do not count', () => {
  assert.equal(normalizePlan({ cue: `  ${'a'.repeat(120)}  ` }).cue.length, 120);
});

test('non-text parts are rejected (no operator objects reach the database)', () => {
  for (const bad of [5, true, ['a'], { $gt: '' }]) {
    assert.throws(() => normalizePlan({ cue: bad }), (e) => e.statusCode === 400);
    assert.throws(() => normalizePlan({ cue: 'x', action: bad }), (e) => e.statusCode === 400);
  }
});

test('a plan that is not an object is rejected', () => {
  for (const bad of ['text', 5, true, ['a']]) {
    assert.throws(() => normalizePlan(bad), (e) => e.statusCode === 400);
  }
});

test('unknown properties are dropped', () => {
  assert.deepEqual(normalizePlan({ cue: 'x', action: 'y', $set: { a: 1 }, extra: 1 }), { cue: 'x', action: 'y' });
});

test('readPlan never throws and hides a damaged plan', () => {
  assert.deepEqual(readPlan(undefined), { cue: '', action: '' });
  assert.deepEqual(readPlan(null), { cue: '', action: '' });
  assert.deepEqual(readPlan({ cue: 5, action: 'x' }), { cue: '', action: '' });
  assert.deepEqual(readPlan({ cue: 'a', action: 7 }), { cue: 'a', action: '' });
  assert.deepEqual(readPlan({ cue: 'a', action: 'b' }), { cue: 'a', action: 'b' });
  assert.deepEqual(readPlan({ action: 'b' }), { cue: '', action: '' });
});

// ── Model ─────────────────────────────────────────────

test('the model stores a plan and caps it at 120 characters', () => {
  const doc = new HabitReplacement({
    userId: '64b000000000000000000001', badHabit: 'late', badHabitLabel: 'Late',
    goodHabit: 'sleep', goodHabitLabel: 'Sleep'
  });
  assert.deepEqual(doc.plan.toObject(), { cue: '', action: '' });

  doc.plan = { cue: 'a'.repeat(121), action: 'x' };
  const err = doc.validateSync();
  assert.ok(err?.errors['plan.cue']);

  doc.plan = { cue: 'ok', action: 'x' };
  assert.equal(doc.validateSync(), undefined);
});

// ── Service ───────────────────────────────────────────

const originals = {
  find: HabitReplacement.find,
  findOne: HabitReplacement.findOne,
  create: HabitReplacement.create,
  count: HabitReplacement.countForUser,
  entryFind: Entry.find
};
test.afterEach(() => {
  HabitReplacement.find = originals.find;
  HabitReplacement.findOne = originals.findOne;
  HabitReplacement.create = originals.create;
  HabitReplacement.countForUser = originals.count;
  Entry.find = originals.entryFind;
});

const base = {
  badHabit: 'late', badHabitLabel: 'Sleeping Late',
  goodHabit: 'sleep', goodHabitLabel: 'Quality Sleep'
};

test('createPair stores a cleaned plan', async () => {
  let saved;
  HabitReplacement.countForUser = async () => 0;
  HabitReplacement.create = async (doc) => { saved = doc; return { toObject: () => doc }; };

  await habitReplacementService.createPair('u1', { ...base, plan: { cue: '  It is 11pm ', action: 'put the phone away' } });

  assert.deepEqual(saved.plan, { cue: 'It is 11pm', action: 'put the phone away' });
});

test('createPair without a plan stores an empty plan', async () => {
  let saved;
  HabitReplacement.countForUser = async () => 0;
  HabitReplacement.create = async (doc) => { saved = doc; return { toObject: () => doc }; };

  await habitReplacementService.createPair('u1', base);

  assert.deepEqual(saved.plan, { cue: '', action: '' });
});

test('createPair with a bad plan stores nothing and does not count pairs', async () => {
  let created = false;
  let counted = false;
  HabitReplacement.countForUser = async () => { counted = true; return 0; };
  HabitReplacement.create = async () => { created = true; };

  await assert.rejects(
    habitReplacementService.createPair('u1', { ...base, plan: { cue: 'x'.repeat(200) } }),
    (e) => e.statusCode === 400
  );

  assert.equal(created, false);
  assert.equal(counted, false);
});

function pairDoc(plan) {
  const doc = {
    plan, saved: 0,
    async save() { this.saved += 1; },
    toObject() { return { plan: this.plan }; }
  };
  return doc;
}

test('updatePairPlan saves the cleaned plan for the signed-in user only', async () => {
  const doc = pairDoc({ cue: '', action: '' });
  let filter;
  HabitReplacement.findOne = async (f) => { filter = f; return doc; };

  const result = await habitReplacementService.updatePairPlan('u1', 'p1', { cue: ' When bored ', action: ' read ' });

  assert.deepEqual(filter, { _id: 'p1', userId: 'u1' });
  assert.deepEqual(doc.plan, { cue: 'When bored', action: 'read' });
  assert.equal(doc.saved, 1);
  assert.deepEqual(result.plan, { cue: 'When bored', action: 'read' });
});

test('updatePairPlan with an empty plan clears it', async () => {
  const doc = pairDoc({ cue: 'a', action: 'b' });
  HabitReplacement.findOne = async () => doc;

  await habitReplacementService.updatePairPlan('u1', 'p1', { cue: '', action: '' });
  assert.deepEqual(doc.plan, { cue: '', action: '' });

  const doc2 = pairDoc({ cue: 'a', action: 'b' });
  HabitReplacement.findOne = async () => doc2;
  await habitReplacementService.updatePairPlan('u1', 'p1', undefined);
  assert.deepEqual(doc2.plan, { cue: '', action: '' });
});

test('updatePairPlan on a missing pair is a 404 and saves nothing', async () => {
  HabitReplacement.findOne = async () => null;
  await assert.rejects(
    habitReplacementService.updatePairPlan('u1', 'nope', { cue: 'x' }),
    (e) => e.statusCode === 404
  );
});

test('updatePairPlan with a bad plan is a 400 and never looks the pair up', async () => {
  let looked = false;
  HabitReplacement.findOne = async () => { looked = true; return pairDoc({}); };
  await assert.rejects(
    habitReplacementService.updatePairPlan('u1', 'p1', { cue: { $gt: '' } }),
    (e) => e.statusCode === 400
  );
  assert.equal(looked, false);
});

const chain = (data) => ({ sort() { return this; }, lean() { return Promise.resolve(data); } });

test('getPairs returns a plan for every pair, even old ones without one', async () => {
  HabitReplacement.find = () => chain([
    { _id: 'a', userId: 'u1', badHabit: 'late', goodHabit: 'sleep', createdAt: new Date('2026-01-01') },
    { _id: 'b', userId: 'u1', badHabit: 'social', goodHabit: 'reading', createdAt: new Date('2026-01-01'),
      plan: { cue: 'After Isha', action: 'read' } }
  ]);
  Entry.find = () => chain([]);

  const pairs = await habitReplacementService.getPairs('u1', 'Asia/Karachi');

  assert.deepEqual(pairs[0].plan, { cue: '', action: '' });
  assert.deepEqual(pairs[1].plan, { cue: 'After Isha', action: 'read' });
});

// ── Controller and route ──────────────────────────────

test('the controller passes only the plan from the body', async () => {
  const original = habitReplacementService.updatePairPlan;
  let args;
  habitReplacementService.updatePairPlan = async (...a) => { args = a; return { _id: 'p1' }; };
  const res = { status() { return this; }, json(body) { this.body = body; return this; } };

  await controller.updatePairPlan(
    { user: { _id: 'u1' }, params: { id: 'p1' }, body: { plan: { cue: 'x' }, userId: 'attacker' } },
    res, (e) => { throw e; }
  );
  habitReplacementService.updatePairPlan = original;

  assert.deepEqual(args, ['u1', 'p1', { cue: 'x' }]);
});

test('the controller hands errors to next', async () => {
  const original = habitReplacementService.updatePairPlan;
  const boom = new Error('boom');
  habitReplacementService.updatePairPlan = async () => { throw boom; };
  let got;
  await controller.updatePairPlan({ user: { _id: 'u' }, params: { id: 'p' }, body: {} }, {}, (e) => { got = e; });
  habitReplacementService.updatePairPlan = original;
  assert.equal(got, boom);
});

test('the route is a protected PATCH /:id/plan', () => {
  const routes = read('routes/habitReplacements.js');
  assert.match(routes, /router\.use\(protect\)/);
  assert.match(routes, /router\.patch\('\/:id\/plan', updatePairPlan\)/);
  assert.ok(routes.indexOf('router.use(protect)') < routes.indexOf("router.patch('/:id/plan'"));
});