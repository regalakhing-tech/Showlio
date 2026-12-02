// The community feed is kept for a few minutes, so coming back to the workspace opens at once.
// Its signed photo links are reused while they are still valid, so photos come from the browser cache.
const FEED_KEY = 'showlio-feed-v1';
export const FEED_FRESH = 5 * 60 * 1000;
const LINKS_VALID = 11 * 60 * 60 * 1000; // Storage links are signed for 12 hours.
const signedLink = /https:\/\/[^"\s]+\/storage\/v1\/object\/sign\/[^"?\s]+\?[^"\s]*/g;

export function readFeedCache() {
  try { const cached = JSON.parse(localStorage.getItem(FEED_KEY) ?? 'null'); return cached?.data ? cached : null; } catch { return null; }
}

export function saveFeedCache(cache) {
  try { localStorage.setItem(FEED_KEY, JSON.stringify(cache)); } catch { /* Storage full or blocked: the next visit fetches again. */ }
}

/** Any change (a like, a save, a new project…) makes the kept feed out of date; its photo links stay reusable. */
export function staleFeedCache() {
  const cached = readFeedCache();
  if (cached) saveFeedCache({ ...cached, at: 0 });
}

export const feedIsFresh = (cached, now = Date.now()) => Boolean(cached) && now - cached.at < FEED_FRESH;

/** Fresh feed data with each photo link swapped for the kept one to the same file, while kept links are still valid. */
export function keepSignedLinks(data, cached, now = Date.now()) {
  if (!cached || now - cached.signedAt > LINKS_VALID) return { data, signedAt: now };
  const known = new Map((JSON.stringify(cached.data).match(signedLink) ?? []).map(url => [url.split('?')[0], url]));
  return { data: JSON.parse(JSON.stringify(data).replace(signedLink, url => known.get(url.split('?')[0]) ?? url)), signedAt: cached.signedAt };
}
