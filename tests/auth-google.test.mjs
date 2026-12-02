import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderGoogleButton, bindGoogleButton, googleMessage } from '../public/assets/js/auth-google.js';

test('Google entry is a separate accessible button that cannot submit credentials', () => {
  const html = renderGoogleButton();
  assert.match(html, /type="button"/);
  assert.match(html, /Continue with Google/);
  assert.match(html, /aria-describedby="auth-google-note"/);
  assert.match(html, /id="auth-google-note"/);
  assert.doesNotMatch(html, /<input|accounts\.google|onclick=/);
});

test('the button goes to Showlio’s own Google route and carries "Remember me"', () => {
  const handlers = new Map();
  const visited = [];
  const button = { classList: { add() {} }, addEventListener: (event, handler) => handlers.set(event, handler) };
  const remember = { checked: false };
  const root = { querySelector: (selector) => selector === '[data-google]' ? button : remember };
  bindGoogleButton(root, () => {}, (url) => visited.push(url));
  const event = { preventDefault() { this.prevented = true; } };
  handlers.get('click')(event);
  assert.equal(event.prevented, true);
  assert.equal(button.disabled, true, 'no double start');
  assert.deepEqual(visited, ['/api/auth/google?remember=0']);
});

test('reasons from the server become plain messages; unknown ones are ignored', () => {
  assert.match(googleMessage('?google=disabled'), /isn’t switched on/);
  assert.match(googleMessage('?google=cancelled'), /cancelled/);
  assert.equal(googleMessage('?google=<script>'), '');
  assert.equal(googleMessage(''), '');
});
