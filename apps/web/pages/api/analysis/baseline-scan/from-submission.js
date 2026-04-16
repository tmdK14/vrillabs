/**
 * Server-side proxy for POST /analysis/baseline-scan/from-submission.
 *
 * The Vercel rewrite proxy has a timeout that kills long-running
 * analysis calls; this Next.js API route uses maxDuration to run to
 * completion. Mirrors pages/api/analysis/from-submission.js.
 */

export const maxDuration = 300;

export const config = {
  api: {
    bodyParser: false,
    responseLimit: false,
  },
};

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

    const headers = {};
    if (req.headers['content-type'])  headers['content-type']  = req.headers['content-type'];
    if (req.headers['authorization']) headers['authorization'] = req.headers['authorization'];

    const apiRes = await fetch(`${apiUrl}/analysis/baseline-scan/from-submission`, {
      method: 'POST',
      headers,
      body,
    });

    const json = await apiRes.json();
    return res.status(apiRes.status).json(json);
  } catch (err) {
    console.error('[proxy/baseline-scan/from-submission]', err.message);
    return res.status(500).json({ error: 'Analysis proxy failed. Please try again.' });
  }
}
