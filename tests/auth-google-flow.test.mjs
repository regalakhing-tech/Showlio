import assert from 'node:assert/strict';
import { test, before, after } from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { startPhp } from '../scripts/lib/php-server.mjs';

// A stand-in for Supabase Auth: Google on or off, and a PKCE exchange that checks the verifier.
let googleOn = true;
let challenge = '';
const fake = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://fake');
  const send = (status, body) => { response.writeHead(status, { 'Content-Type': 'application/json' }); response.end(JSON.stringify(body)); };
  if (url.pathname === '/auth/v1/settings') return send(200, { external: { google: googleOn } });
  if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'pkce') {
    let raw = ''; for await (const chunk of request) raw += chunk;
    const { auth_code: code, code_verifier: verifier } = JSON.parse(raw);
    const ok = code === 'good-code-123' && createHash('sha256').update(verifier).digest('base64url') === challenge;
    return ok ? send(200, { access_token: 'access.token.value', refresh_token: 'refresh-token', expires_in: 3600, user: { id: 'u1', email: 'ana@example.com' } }) : send(400, { error_code: 'bad_code_verifier' });
  }
  send(404, {});
});
let php;
before(async () => {
  fake.listen(0, '127.0.0.1'); await once(fake, 'listening');
  php = await startPhp({ SUPABASE_URL: `http://127.0.0.1:${fake.address().port}`, SUPABASE_PUBLISHABLE_KEY: 'pk', SUPABASE_SECRET_KEY: '', APP_URL: 'https://showlio.example' });
});
after(async () => { await php?.stop(); fake.close(); });

const get = (path, cookie = '') => fetch(`${php.origin}${path}`, { redirect: 'manual', headers: cookie ? { Cookie: cookie } : {} });

test('Google sign-in sends people to Google with PKCE and signs them in on the way back', async () => {
  googleOn = true;
  const start = await get('/api/auth/google?remember=0');
  assert.equal(start.status, 302);
  const to = new URL(start.headers.get('location'));
  assert.equal(to.pathname, '/auth/v1/authorize');
  assert.equal(to.searchParams.get('provider'), 'google');
  assert.equal(to.searchParams.get('redirect_to'), 'https://showlio.example/api/auth/google/callback');
  assert.equal(to.searchParams.get('code_challenge_method'), 's256');
  challenge = to.searchParams.get('code_challenge');
  const cookie = start.headers.get('set-cookie');
  assert.match(cookie, /showlio_oauth=s\.[\w-]+;.*path=\/api\/auth\/google;.*httponly/i);
  const verifierCookie = cookie.split(';')[0];

  const back = await get('/api/auth/google/callback?code=good-code-123', verifierCookie);
  assert.equal(back.status, 302);
  assert.match(back.headers.get('location'), /^\/app\/\?slot=[a-z0-9]{8}#explore$/);
  const cookies = back.headers.getSetCookie().join('\n');
  assert.match(cookies, /showlio_access_[a-z0-9]{8}=access\.token\.value/);
  assert.match(cookies, /showlio_refresh_[a-z0-9]{8}=s\.refresh-token/, '"Remember me" off keeps a browser-session cookie');
  assert.match(cookies, /showlio_oauth=(?:deleted)?;.*Max-Age=0/, 'the one-time verifier is cleared');

  const replay = await get('/api/auth/google/callback?code=good-code-123', 'showlio_oauth=s.' + 'x'.repeat(64));
  assert.equal(replay.headers.get('location'), '/auth/?google=failed#sign-in', 'a code with the wrong verifier is refused');
});

test('Google sign-in explains every way it can stop, without signing anyone in', async () => {
  googleOn = false;
  assert.equal((await get('/api/auth/google')).headers.get('location'), '/auth/?google=disabled#sign-in');
  assert.equal((await get('/api/auth/google/callback?error=access_denied')).headers.get('location'), '/auth/?google=cancelled#sign-in');
  const noStart = await get('/api/auth/google/callback?code=good-code-123');
  assert.equal(noStart.headers.get('location'), '/auth/?google=expired#sign-in');
  assert.doesNotMatch(noStart.headers.getSetCookie().join('\n'), /showlio_access/);
});
