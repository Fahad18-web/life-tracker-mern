'use strict';

// Signed, short-lived tokens for notification quick-log buttons.
//
// A service worker cannot read the user's login token, so each button carries
// its own credential. A token allows exactly one thing: ticking ONE built-in
// habit on ONE date for ONE user. It is signed with a key derived from
// JWT_SECRET under a separate label, so it can never be used as a login token
// and a login token can never be used as one of these.

const crypto = require('node:crypto');

const VERSION = 1;
const TTL_MS = 12 * 60 * 60 * 1000;
const LABEL = 'lifetracker:quick-log:v1';
const MAX_TOKEN_LENGTH = 512;

function signingKey() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is required to sign quick-log tokens.');
  return crypto.createHmac('sha256', secret).update(LABEL).digest();
}

const b64 = (buffer) => Buffer.from(buffer).toString('base64url');

function sign(payloadPart) {
  return b64(crypto.createHmac('sha256', signingKey()).update(payloadPart).digest());
}

/** Create a token for one user, local date and habit key. */
function createQuickLogToken({ userId, date, habit }, now = Date.now()) {
  const payload = b64(
    JSON.stringify({ v: VERSION, u: String(userId), d: date, h: habit, x: now + TTL_MS })
  );
  return `${payload}.${sign(payload)}`;
}

/**
 * Check a token. Returns { userId, date, habit } or null. Never throws, and
 * never says why it failed.
 */
function verifyQuickLogToken(token, now = Date.now()) {
  try {
    if (typeof token !== 'string' || token.length === 0 || token.length > MAX_TOKEN_LENGTH) return null;

    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, signature] = parts;

    const expected = Buffer.from(sign(payload));
    const given = Buffer.from(signature);
    if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;

    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (data?.v !== VERSION) return null;
    if (typeof data.u !== 'string' || typeof data.d !== 'string' || typeof data.h !== 'string') return null;
    if (!Number.isFinite(data.x) || data.x <= now) return null;

    return { userId: data.u, date: data.d, habit: data.h };
  } catch {
    return null;
  }
}

module.exports = { createQuickLogToken, verifyQuickLogToken, TTL_MS, MAX_TOKEN_LENGTH };