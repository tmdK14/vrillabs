// All API calls go through the Next.js /backend/* rewrite (server-to-server proxy).
// This avoids CORS entirely — no cross-origin requests from the browser.
const API = '/backend';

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

export async function apiFetch(path, options = {}, { auth = true } = {}) {
  const headers = new Headers(options.headers || {});

  if (auth) {
    headers.set('Authorization', `Bearer ${await getUserApiToken()}`);
  }

  const response = await fetch(`${API}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401 && auth) {
    cachedToken = null;
    cachedExpiry = 0;
  }

  return response;
}
