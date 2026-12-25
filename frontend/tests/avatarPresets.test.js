import test from 'node:test';
import assert from 'node:assert/strict';
import { AVATAR_PRESETS, getAvatarUrl } from '../src/config/avatarPresets.js';

test('each avatar preset resolves to a unique bundled SVG illustration', () => {
  const urls = AVATAR_PRESETS.map(({ id }) => getAvatarUrl(id));

  assert.equal(urls.length, AVATAR_PRESETS.length);
  assert.equal(new Set(urls).size, AVATAR_PRESETS.length);

  for (const url of urls) {
    assert.match(url, /^data:image\/svg\+xml,/);
    assert.match(decodeURIComponent(url.slice(url.indexOf(',') + 1)), /^<svg /);
    assert.doesNotMatch(url, /dicebear|https?:\/\/api/i);
  }
});

test('missing or unknown avatars use the Astryx initials fallback', () => {
  assert.equal(getAvatarUrl(null), null);
  assert.equal(getAvatarUrl('unknown'), null);
});
