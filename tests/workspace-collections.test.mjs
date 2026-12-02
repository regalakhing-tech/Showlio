import test from 'node:test';
import assert from 'node:assert/strict';
import { collectionsFrom } from '../public/assets/js/workspace-explore.js';

test('collections come from the real projects: biggest first, empty disciplines left out', () => {
  const projects = [
    { id: 1, creator: 'ana', categories: ['Design'], image: '/a.webp', likes: 2, tools: ['Figma'] },
    { id: 2, creator: 'ben', categories: ['Development'], image: '/b.webp', likes: 1, tools: ['React', 'PHP'] },
    { id: 3, creator: 'ana', categories: ['Development'], image: '/c.webp', likes: 9, tools: ['React'] },
    { id: 4, owner: true, categories: ['Development'], cover: { type: 'code' }, likes: 50, tools: ['React'] },
  ];
  const [first, second, ...rest] = collectionsFrom(projects);
  assert.equal(first.id, 'Development');
  assert.equal(first.count, 3);
  assert.equal(first.creators, 3, 'your own projects count as one creator');
  assert.equal(first.cover, '/c.webp', 'cover is the best-liked photo, not a code cover');
  assert.deepEqual(first.tools, ['React', 'PHP']);
  assert.equal(second.id, 'Design');
  assert.equal(rest.length, 0, 'disciplines without work are not shown');
  assert.deepEqual(collectionsFrom([]), []);
});

test('"For you" mixes creators so one person never fills the top, and keeps every project', async () => {
  const { mixByCreator, filterProjects } = await import('../public/assets/js/workspace-model.js');
  const projects = ['a', 'a', 'a', 'b', 'b', 'c'].map((creator, index) => ({ id: `p${index}`, creator, categories: ['Design'], likes: 0, views: 0 }));
  let seed = 7;
  const mixed = mixByCreator(projects, () => (seed = (seed * 9301 + 49297) % 233280) / 233280);
  assert.equal(mixed.length, projects.length);
  assert.deepEqual(new Set(mixed.map((project) => project.id)), new Set(projects.map((project) => project.id)));
  assert.deepEqual(mixed.slice(0, 3).map((project) => project.creator).sort(), ['a', 'b', 'c'], 'every creator gets a turn before anyone repeats');
  const order = mixed.map((project) => project.id);
  const fresh = { id: 'new', creator: 'a', categories: ['Design'], likes: 0, views: 0 };
  assert.equal(filterProjects([...projects, fresh], { sort: 'for-you' }, [], order)[0].id, 'new', 'just-posted work comes first');
  assert.deepEqual(filterProjects(projects, { sort: 'for-you' }, [], order).map((project) => project.id), order);
  assert.deepEqual(filterProjects(projects, { sort: 'for-you', mineOnly: true }, [], order), [], 'your own list keeps its own order');
});
