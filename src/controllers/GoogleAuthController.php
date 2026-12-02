<?php

declare(strict_types=1);

// "Continue with Google" through Supabase Auth with PKCE. The browser goes to Google and back to
// /api/auth/google/callback; the one-time code is exchanged here on the server, so tokens only ever
// land in the usual HttpOnly session cookies. Nothing here trusts a URL or value the browser sends.
const OAUTH_COOKIE = 'showlio_oauth';
const OAUTH_PATH = '/api/auth/google';

function google_redirect(string $location): never
{
    header('Cache-Control: no-store');
    header('Location: ' . $location, true, 302);
    exit;
}

/** Back to the sign-in page with a short reason the page turns into a message. */
function google_back(string $reason): never
{
    google_redirect('/auth/?google=' . rawurlencode($reason) . '#sign-in');
}

function google_base64url(string $bytes): string
{
    return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
}

/** @param array{url: string, publishable_key: string, secret_key: string} $supabase */
function google_start(array $supabase, string $appUrl): never
{
    // Supabase answers with an error page when the provider is off, so check first and explain instead.
    [$status, $settings] = supabase_request($supabase, 'GET', '/auth/v1/settings');
    if ($status !== 200 || !is_array($settings)) {
        google_back('unavailable');
    }
    if (($settings['external']['google'] ?? false) !== true) {
        google_back('disabled');
    }
    $verifier = google_base64url(random_bytes(48));
    $remember = ($_GET['remember'] ?? '1') !== '0';
    setcookie(OAUTH_COOKIE, ($remember ? 'p.' : 's.') . $verifier, [
        'expires' => time() + 600, 'path' => OAUTH_PATH, 'secure' => request_is_https(), 'httponly' => true, 'samesite' => 'Lax',
    ]);
    $query = http_build_query([
        'provider' => 'google',
        'redirect_to' => rtrim($appUrl, '/') . OAUTH_PATH . '/callback',
        'code_challenge' => google_base64url(hash('sha256', $verifier, true)),
        'code_challenge_method' => 's256',
    ], '', '&', PHP_QUERY_RFC3986);
    google_redirect(rtrim($supabase['url'], '/') . '/auth/v1/authorize?' . $query);
}

/** @param array{url: string, publishable_key: string, secret_key: string} $supabase */
function google_callback(array $supabase): never
{
    $stored = $_COOKIE[OAUTH_COOKIE] ?? '';
    setcookie(OAUTH_COOKIE, '', ['expires' => 1, 'path' => OAUTH_PATH, 'secure' => request_is_https(), 'httponly' => true, 'samesite' => 'Lax']);
    if (isset($_GET['error'])) {
        google_back(($_GET['error'] ?? '') === 'access_denied' ? 'cancelled' : 'failed');
    }
    $code = $_GET['code'] ?? '';
    if (!is_string($code) || preg_match('/^[A-Za-z0-9_-]{8,512}$/', $code) !== 1
        || !is_string($stored) || preg_match('/^[ps]\.[A-Za-z0-9_-]{43,128}$/', $stored) !== 1) {
        google_back('expired'); // No matching start in this browser, or it took longer than ten minutes.
    }
    [$status, $session] = auth_request($supabase, 'POST', '/auth/v1/token?grant_type=pkce', [
        'auth_code' => $code,
        'code_verifier' => substr($stored, 2),
    ]);
    if ($status !== 200 || !is_session($session)) {
        error_log(sprintf('Google sign-in exchange answered %d (%s).', $status, supabase_error_code($session) ?: 'no code'));
        google_back('failed');
    }
    $slot = new_session_slot();
    set_session_cookies($session, str_starts_with($stored, 'p.'), $slot);
    // The workspace tab takes this session as its own, the same as after an email sign-in.
    google_redirect('/app/?slot=' . $slot . '#explore');
}
