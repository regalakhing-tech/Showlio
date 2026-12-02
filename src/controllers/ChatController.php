<?php

declare(strict_types=1);

function chat_respond(array $app): never
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $expected = (request_is_https() ? 'https' : 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? '');
    if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site' || ($origin !== '' && !assistant_origin_allowed($origin, $expected))) {
        json_response(['error' => 'Open Showlio to use the assistant.'], 403);
    }
    // Covers worst-case escaped UTF-8 in the bounded history accepted below.
    $body = read_json_body(768 * 1024);
    try {
        $input = assistant_input($body);
    } catch (InvalidArgumentException $error) {
        json_response(['error' => $error->getMessage()], 422);
    }
    $token = $input['context'] === 'workspace' ? user_token($app['supabase']) : null;
    if ($app['gemini']['key'] === '') {
        json_response(['error' => 'The assistant is being set up. Please try again later.'], 503);
    }
    // Use the existing durable rate counter: Vercel instances do not share memory.
    $limits = [attempt_key('chat-ip', client_ip()) => $token === null ? 10 : 40];
    if ($token !== null) {
        $limits[attempt_key('chat-user', (string) (token_claims($token)['sub'] ?? 'unknown'))] = 25;
    }
    [$status, $wait] = supabase_request($app['supabase'], 'POST', '/rest/v1/rpc/auth_attempt', ['keys' => array_keys($limits), 'limits' => array_values($limits), 'window_seconds' => 900], secret: true);
    if ($status !== 200 || !is_int($wait)) {
        json_response(['error' => 'The assistant is temporarily unavailable. Please try again shortly.'], 503);
    }
    if ($wait > 0) {
        header('Retry-After: ' . $wait);
        json_response(['error' => 'You’ve sent several questions. Please try again in a few minutes.'], 429);
    }
    try {
        $question = implode(' ', array_map(static fn (array $turn): string => $turn['role'] === 'user' ? $turn['content'] : '', array_slice($input['history'], -4))) . ' ' . $input['message'];
        $sources = $token !== null ? assistant_retrieve($app['supabase'], $token, $question) : [];
        json_response(assistant_generate($app['gemini'], $input, $sources));
    } catch (RuntimeException $error) {
        json_response(['error' => $error->getMessage()], 503);
    }
}
