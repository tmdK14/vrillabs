/**
 * Server-side proxy for POST /analysis/extract-and-run.
 *
 * The browser calls this Next.js API route (same origin, no CORS).
 * This route forwards the raw multipart body to the Express API
 * server-to-server, then returns the JSON result.
 *
 * This sidesteps two problems:
 *   1. CORS — browser never touches bio.vrillabs.com directly.
 *   2. Proxy timeout — Next.js API routes are not subject to the
 *      rewrite-proxy timeout that kills long-running analysis calls.
 *
 * On Vercel: set maxDuration to the maximum your plan allows (300s = Pro).
 * On a custom server: no limit — Node.js has no default HTTP timeout.
 */

// Vercel: allow up to 5 minutes for the AI analysis to complete.
export const maxDuration = 300;

export const config = {
  api: {
    bodyParser: false,       // pass the raw multipart stream through
    responseLimit: false,    // don't cap the response size
  },
};

/** Read the incoming request body into a single Buffer. */
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end',  ()      => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

  try {
    const body = await readBody(req);

    // Forward only the headers the Express API cares about.
    const headers = {};
    if (req.headers['content-type'])  headers['content-type']  = req.headers['content-type'];
    if (req.headers['authorization']) headers['authorization'] = req.headers['authorization'];

    const apiRes = await fetch(`${apiUrl}/analysis/extract-and-run`, {
      method: 'POST',
      headers,
      body,
    });

    const json = await apiRes.json();
    return res.status(apiRes.status).json(json);
  } catch (err) {
    console.error('[proxy/extract-and-run]', err.message);
    return res.status(500).json({ error: 'Analysis proxy failed. Please try again.' });
  }
}
