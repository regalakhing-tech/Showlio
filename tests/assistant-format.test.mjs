import test from 'node:test';
import assert from 'node:assert/strict';
import { avatarSrc, richReply } from '../public/assets/js/assistant.js';

// A tiny stand-in for the DOM: enough to see which elements and text the reply becomes.
const node = (tag) => ({ tag, children: [], className: '', textContent: '', append(...items) { this.children.push(...items); } });
const doc = { createDocumentFragment: () => node('#fragment'), createElement: node, createTextNode: (text) => ({ tag: '#text', text }) };
const flat = (item) => item.tag === '#text' ? item.text : item.textContent || item.children.map(flat).join('');

test('replies become paragraphs, lists and highlighted words, never markup', () => {
  const out = richReply('Meet **Ana Cruz**, a <b>designer</b>.\n\n- **Figma** expert\n- Builds shops\n\n1. Open her profile', doc);
  assert.deepEqual(out.children.map((child) => child.tag), ['p', 'ul', 'ol']);
  const [paragraph, bullets, steps] = out.children;
  assert.equal(paragraph.children[1].tag, 'strong');
  assert.equal(paragraph.children[1].textContent, 'Ana Cruz');
  assert.match(flat(paragraph), /<b>designer<\/b>/, 'tags stay as plain text');
  assert.equal(bullets.children.length, 2);
  assert.equal(flat(bullets.children[0]), 'Figma expert');
  assert.equal(flat(steps.children[0]), 'Open her profile');
  assert.equal(flat(richReply('Stray ** marks', doc)), 'Stray  marks');
});

test('creator photos come only from public Showlio avatar storage', () => {
  assert.equal(avatarSrc('https://x.supabase.co/storage/v1/object/public/avatars/u1/me.webp'), 'https://x.supabase.co/storage/v1/object/public/avatars/u1/me.webp');
  for (const bad of ['http://x.supabase.co/storage/v1/object/public/avatars/u1/me.webp', 'https://evil.test/a.png', 'javascript:alert(1)', 'https://x.supabase.co/storage/v1/object/public/avatars/me.svg', 'https://x.supabase.co/storage/v1/object/public/avatars/a.png?x=1', undefined]) assert.equal(avatarSrc(bad), '', String(bad));
});
