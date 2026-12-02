import test from 'node:test';
import assert from 'node:assert/strict';
import { keepSignedLinks, feedIsFresh, FEED_FRESH } from '../public/assets/js/workspace-feed-cache.js';

const link = (file, token) => `https://x.supabase.co/storage/v1/object/sign/project-media/u1/${file}?token=${token}`;

test('a kept feed is used only while fresh', () => {
  const now = 1_000_000_000;
  assert.equal(feedIsFresh(null, now), false);
  assert.equal(feedIsFresh({ at: now - FEED_FRESH + 1 }, now), true);
  assert.equal(feedIsFresh({ at: 0 }, now), false, 'a change marks it stale');
});

test('fresh feed data keeps the old photo links to the same files while they are valid', () => {
  const now = 2_000_000_000;
  const cached = { signedAt: now - 60_000, data: { projects: [{ images: [link('a.webp', 'old')] }] } };
  const fresh = { projects: [{ title: 'New title', images: [link('a.webp', 'new'), link('b.webp', 'new')] }] };
  const kept = keepSignedLinks(fresh, cached, now);
  assert.deepEqual(kept.data.projects[0].images, [link('a.webp', 'old'), link('b.webp', 'new')], 'same file keeps its link; a new file gets its own');
  assert.equal(kept.data.projects[0].title, 'New title', 'the rest of the data is the fresh copy');
  assert.equal(kept.signedAt, cached.signedAt);
  const expired = keepSignedLinks(fresh, { ...cached, signedAt: now - 12 * 3600_000 }, now);
  assert.deepEqual(expired.data.projects[0].images, fresh.projects[0].images, 'links near expiry are not reused');
  assert.equal(expired.signedAt, now);
});
