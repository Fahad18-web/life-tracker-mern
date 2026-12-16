/* global self, clients, fetch */

const MAX_ACTIONS = 2;

// The endpoint comes inside the push message. Accept only https (or localhost
// while developing), so a button can never post a token somewhere unexpected.
function isSafeEndpoint(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:') return true;
    return url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
  } catch (_) {
    return false;
  }
}

function readActions(payload) {
  const quick = payload.quickLog;
  if (!Array.isArray(payload.actions) || !quick || !isSafeEndpoint(quick.url) || !quick.tokens) {
    return [];
  }
  return payload.actions
    .filter(
      (a) =>
        a &&
        typeof a.action === 'string' &&
        a.action.startsWith('ql:') &&
        typeof a.title === 'string' &&
        typeof quick.tokens[a.action] === 'string'
    )
    .slice(0, MAX_ACTIONS)
    .map((a) => ({ action: a.action, title: a.title }));
}

self.addEventListener('push', (event) => {
  let payload = {
    title: 'LifeTracker',
    body: "Time to log today's habits.",
    url: '/log'
  };
  try {
    if (event.data) {
      const data = event.data.json();
      payload = { ...payload, ...data };
    }
  } catch (_) {
    /* ignore */
  }

  const actions = readActions(payload);

  event.waitUntil(
    self.registration.showNotification(payload.title || 'LifeTracker', {
      body: payload.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      ...(actions.length > 0 && { actions }),
      data: {
        url: payload.url || '/log',
        ...(actions.length > 0 && { quickLog: payload.quickLog })
      }
    })
  );
});

function openUrl(url) {
  return clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const client of list) {
      if (client.url.includes(self.location.origin) && 'focus' in client) {
        client.navigate(url);
        return client.focus();
      }
    }
    if (clients.openWindow) return clients.openWindow(url);
  });
}

// A button tap: save the habit without opening the app, then say what happened.
async function quickLog(data, action) {
  const quick = data?.quickLog;
  const token = quick?.tokens?.[action];

  if (!token || !isSafeEndpoint(quick?.url)) return openUrl(data?.url || '/log');

  const show = (title, body) =>
    self.registration.showNotification(title, {
      body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: 'quick-log-result',
      data: { url: '/log' }
    });

  try {
    const res = await fetch(quick.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
      credentials: 'omit'
    });

    if (!res.ok) {
      return show('Could not save', 'Tap to open today’s log.');
    }

    const json = await res.json().catch(() => ({}));
    const label = json?.label || 'Habit';
    return show(
      json?.alreadyDone ? 'Already done' : 'Saved ✓',
      `${label} is marked done. Tap to finish today’s log.`
    );
  } catch (_) {
    return show('Could not save', 'Tap to open today’s log.');
  }
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};

  if (typeof event.action === 'string' && event.action.startsWith('ql:')) {
    event.waitUntil(quickLog(data, event.action));
    return;
  }

  event.waitUntil(openUrl(data.url || '/log'));
});