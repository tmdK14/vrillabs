/**
 * Server-side proxy for POST /analysis/action-plan-pdf.
 * Same rationale as extract-and-run proxy — avoids CORS and proxy timeouts.
 * Streams the PDF binary response back to the browser.
 */

export const maxDuration = 120;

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

    const apiRes = await fetch(`${apiUrl}/analysis/action-plan-pdf`, {
      method: 'POST',
      headers,
      body,
    });

    if (!apiRes.ok) {
      const json = await apiRes.json().catch(() => ({}));
      return res.status(apiRes.status).json({ error: json.error || 'PDF generation failed' });
    }

    // Stream the PDF binary back
    const buffer = Buffer.from(await apiRes.arrayBuffer());
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="vril-action-plan.pdf"');
    res.setHeader('Content-Length', buffer.length);
    return res.status(200).send(buffer);
  } catch (err) {
    console.error('[proxy/action-plan-pdf]', err.message);
    return res.status(500).json({ error: 'PDF proxy failed. Please try again.' });
  }
}
