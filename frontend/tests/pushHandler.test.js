import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../public/push-handler.js', import.meta.url), 'utf8');

// Run the real service worker file against a fake worker scope.
function load({ fetchImpl, windows = [] } = {}) {
  const listeners = {};
  const shown = [];
  const fetches = [];
  const opened = [];

  const self = {
    location: { origin: 'https://app.example.com' },
    registration: { showNotification: async (title, options) => { shown.push({ title, options: JSON.parse(JSON.stringify(options)) }); } },
    addEventListener: (type, fn) => { listeners[type] = fn; }
  };
  const clients = {
    matchAll: async () => windows,
    openWindow: async (url) => { opened.push(url); }
  };
  const fetchFn = async (url, init) => {
    fetches.push({ url, init });
    return fetchImpl ? fetchImpl(url, init) : { ok: true, json: async () => ({}) };
  };

  vm.runInNewContext(source, { self, clients, fetch: fetchFn, URL, JSON, Array, Promise }, { filename: 'push-handler.js' });

  const waits = [];
  const event = (extra) => ({ waitUntil: (p) => waits.push(p), ...extra });

  return {
    shown, fetches, opened,
    async push(data, { raw } = {}) {
      const ev = event({ data: raw !== undefined ? { json: () => { throw new Error('bad'); } } : data === undefined ? null : { json: () => data } });
      listeners.push(ev);
      await Promise.all(waits.splice(0));
    },
    async click(notificationData, action = '') {
      let closed = false;
      const ev = event({ action, notification: { data: notificationData, close: () => { closed = true; } } });
      listeners.notificationclick(ev);
      await Promise.all(waits.splice(0));
      return closed;
    }
  };
}

const quick = (over = {}) => ({
  title: 'Log today',
  body: 'One minute keeps your record honest.',
  url: 'https://app.example.com/log',
  actions: [
    { action: 'ql:morning', title: 'Done: Morning Routine' },
    { action: 'ql:exercise', title: 'Done: Exercise' }
  ],
  quickLog: {
    url: 'https://api.example.com/api/push/quick-log',
    tokens: { 'ql:morning': 'tok-m', 'ql:exercise': 'tok-e' }
  },
  ...over
});

// ── showing the notification ─────────────────────────
test('a plain reminder has no buttons and keeps its link', async () => {
  const w = load();
  await w.push({ title: 'Log today', body: 'b', url: '/log' });
  const { options } = w.shown[0];
  assert.equal(options.actions, undefined);
  assert.deepEqual(options.data, { url: '/log' });
});

test('a reminder with quick-log data shows the two buttons', async () => {
  const w = load();
  await w.push(quick());
  const { options } = w.shown[0];
  assert.deepEqual(options.actions, [
    { action: 'ql:morning', title: 'Done: Morning Routine' },
    { action: 'ql:exercise', title: 'Done: Exercise' }
  ]);
  assert.equal(options.data.quickLog.tokens['ql:exercise'], 'tok-e');
});

test('at most two buttons are shown', async () => {
  const w = load();
  const q = quick();
  q.actions.push({ action: 'ql:reading', title: 'Done: Reading' });
  q.quickLog.tokens['ql:reading'] = 'tok-r';
  await w.push(q);
  assert.equal(w.shown[0].options.actions.length, 2);
});

test('buttons are dropped when the endpoint is not https', async () => {
  for (const url of ['http://api.example.com/api/push/quick-log', 'javascript:alert(1)', 'not a url', undefined]) {
    const w = load();
    const q = quick();
    q.quickLog.url = url;
    await w.push(q);
    assert.equal(w.shown[0].options.actions, undefined, String(url));
    assert.equal(w.shown[0].options.data.quickLog, undefined);
  }
});

test('http://localhost is allowed for development', async () => {
  const w = load();
  const q = quick();
  q.quickLog.url = 'http://localhost:5000/api/push/quick-log';
  await w.push(q);
  assert.equal(w.shown[0].options.actions.length, 2);
});

test('a button without a token, or with a foreign action name, is dropped', async () => {
  const w = load();
  const q = quick();
  delete q.quickLog.tokens['ql:morning'];
  q.actions.push({ action: 'open-evil', title: 'Open' });
  await w.push(q);
  assert.deepEqual(w.shown[0].options.actions.map((a) => a.action), ['ql:exercise']);
});

test('unreadable push data still shows the default reminder', async () => {
  const w = load();
  await w.push(undefined, { raw: true });
  assert.equal(w.shown[0].title, 'LifeTracker');
  assert.equal(w.shown[0].options.data.url, '/log');
});

// ── tapping ──────────────────────────────────────────
const notificationData = () => ({ url: '/log', quickLog: quick().quickLog });

test('tapping a button posts only its own token, without credentials', async () => {
  const w = load({ fetchImpl: async () => ({ ok: true, json: async () => ({ success: true, label: 'Exercise', alreadyDone: false }) }) });
  const closed = await w.click(notificationData(), 'ql:exercise');

  assert.equal(closed, true);
  assert.equal(w.fetches.length, 1);
  const { url, init } = w.fetches[0];
  assert.equal(url, 'https://api.example.com/api/push/quick-log');
  assert.equal(init.method, 'POST');
  assert.equal(init.credentials, 'omit');
  assert.equal(init.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(init.body), { token: 'tok-e' });
  assert.equal(init.headers.Authorization, undefined);
});

test('success shows a confirmation that opens the log', async () => {
  const w = load({ fetchImpl: async () => ({ ok: true, json: async () => ({ label: 'Exercise', alreadyDone: false }) }) });
  await w.click(notificationData(), 'ql:exercise');
  assert.equal(w.shown[0].title, 'Saved ✓');
  assert.match(w.shown[0].options.body, /^Exercise is marked done/);
  assert.equal(w.shown[0].options.data.url, '/log');
  assert.equal(w.shown[0].options.tag, 'quick-log-result');
});

test('a habit already done says so', async () => {
  const w = load({ fetchImpl: async () => ({ ok: true, json: async () => ({ label: 'Exercise', alreadyDone: true }) }) });
  await w.click(notificationData(), 'ql:exercise');
  assert.equal(w.shown[0].title, 'Already done');
});

test('a reply that is not JSON still counts as saved', async () => {
  const w = load({ fetchImpl: async () => ({ ok: true, json: async () => { throw new Error('x'); } }) });
  await w.click(notificationData(), 'ql:exercise');
  assert.equal(w.shown[0].title, 'Saved ✓');
  assert.match(w.shown[0].options.body, /^Habit is marked done/);
});

test('a refused request says it could not save', async () => {
  const w = load({ fetchImpl: async () => ({ ok: false, status: 410, json: async () => ({}) }) });
  await w.click(notificationData(), 'ql:exercise');
  assert.equal(w.shown[0].title, 'Could not save');
  assert.equal(w.shown[0].options.data.url, '/log');
});

test('a network failure says it could not save', async () => {
  const w = load({ fetchImpl: async () => { throw new Error('offline'); } });
  await w.click(notificationData(), 'ql:exercise');
  assert.equal(w.shown[0].title, 'Could not save');
});

test('a button with no token opens the log instead of posting', async () => {
  const w = load();
  await w.click({ url: '/log', quickLog: { url: 'https://api.example.com/x', tokens: {} } }, 'ql:exercise');
  assert.equal(w.fetches.length, 0);
  assert.deepEqual(w.opened, ['/log']);
});

test('an unsafe endpoint stored in the notification is never posted to', async () => {
  const w = load();
  await w.click({ url: '/log', quickLog: { url: 'http://evil.example.com', tokens: { 'ql:exercise': 't' } } }, 'ql:exercise');
  assert.equal(w.fetches.length, 0);
  assert.deepEqual(w.opened, ['/log']);
});

test('tapping the body opens the link and posts nothing', async () => {
  const w = load();
  await w.click(notificationData(), '');
  assert.equal(w.fetches.length, 0);
  assert.deepEqual(w.opened, ['/log']);
});

test('an unknown action name posts nothing', async () => {
  const w = load();
  await w.click(notificationData(), 'something-else');
  assert.equal(w.fetches.length, 0);
});

test('tapping the body focuses an open window and navigates it', async () => {
  const calls = [];
  const win = { url: 'https://app.example.com/dashboard', navigate: (u) => calls.push(['navigate', u]), focus: async () => calls.push(['focus']) };
  const w = load({ windows: [win] });
  await w.click({ url: '/log' }, '');
  assert.deepEqual(calls, [['navigate', '/log'], ['focus']]);
  assert.deepEqual(w.opened, []);
});

test('the worker is still registered in the PWA build', () => {
  const cfg = fs.readFileSync(new URL('../vite.config.js', import.meta.url), 'utf8');
  assert.match(cfg, /importScripts: \['push-handler\.js'\]/);
});

test('an action name that is not ql:… is dropped even when it has a token', async () => {
  const w = load();
  const q = quick();
  q.actions.unshift({ action: 'open-evil', title: 'Open' });
  q.quickLog.tokens['open-evil'] = 'tok-x';
  await w.push(q);
  assert.deepEqual(w.shown[0].options.actions.map((a) => a.action), ['ql:morning', 'ql:exercise']);
});