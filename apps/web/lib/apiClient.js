// Short/quick API calls go through the Next.js /backend/* proxy (avoids CORS).
// Long-running calls (analysis) bypass the proxy and hit the API directly —
// the proxy infrastructure times out on multi-minute requests.
const PROXY_BASE  = '/backend';
const DIRECT_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

let cachedToken = null;
let cachedExpiry = 0;
let pendingTokenPromise = null;

async function getUserApiToken() {
  const now = Date.now();
  if (cachedToken && cachedExpiry - now > 30_000) {
    return cachedToken;
  }

  if (!pendingTokenPromise) {
    pendingTokenPromise = fetch('/api/auth/vril-token')
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.token || !data.expiresAt) {
          throw new Error(data.error || 'Unable to authenticate API request.');
        }

        cachedToken = data.token;
        cachedExpiry = data.expiresAt;
        return cachedToken;
      })
      .finally(() => {
        pendingTokenPromise = null;
      });
  }

  return pendingTokenPromise;
}

/**
 * @param {string} path  - API path, e.g. '/payment/access/me'
 * @param {RequestInit} options
 * @param {{ auth?: boolean, direct?: boolean, apiRoute?: boolean }} config
 *   apiRoute: true → call a Next.js /api/ route directly (same-origin, no CORS,
 *                    no proxy timeout — use for long-running requests like analysis)
 *   direct: true   → call the Express API URL directly (legacy, avoid — CORS issues)
 *   default        → route through the Next.js /backend proxy (avoids CORS)
 */
export async function apiFetch(path, options = {}, { auth = true, direct = false, apiRoute = false } = {}) {
  const headers = new Headers(options.headers || {});

  if (auth) {
    headers.set('Authorization', `Bearer ${await getUserApiToken()}`);
  }

  // apiRoute: path is already a full /api/... URL — use as-is (same-origin)
  const base = apiRoute ? '' : direct ? DIRECT_BASE : PROXY_BASE;
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401 && auth) {
    cachedToken = null;
    cachedExpiry = 0;
  }

  return response;
}
