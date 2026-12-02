import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync } from 'node:fs';

test('assistant source links require a real UUID, safe handle and a single target', async () => {
  assert.equal(existsSync('public/assets/js/assistant-links.js'), true);
  const { assistantLink } = await import('../public/assets/js/assistant-links.js');
  const id = '11111111-1111-4111-8111-111111111111';
  assert.deepEqual(assistantLink(`?creator=${id}&u=web_maker`), { type: 'creator', id, username: 'web_maker' });
  assert.deepEqual(assistantLink(`?project=${id}&u=web_maker`), { type: 'project', id, username: 'web_maker' });
  for (const value of ['', '?creator=sample&u=web_maker', `?creator=${id}&project=${id}&u=web_maker`, `?creator=${id}&u=javascript:alert(1)`, `?creator=${id}`]) assert.equal(assistantLink(value), null);
});
