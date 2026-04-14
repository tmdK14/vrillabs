/**
 * Proxy for Solana JSON-RPC.
 *
 * The browser cannot call api.mainnet-beta.solana.com directly — Solana's
 * CDN returns 403 for requests that carry an Origin header (i.e. all
 * browser-initiated fetch calls). Routing through this server-side handler
 * avoids the CORS/403 entirely.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const upstream = await fetch('https://api.mainnet-beta.solana.com', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body),
    });

    const data = await upstream.json();
    res.status(upstream.status).json(data);
  } catch (err) {
    res.status(502).json({ error: 'Solana RPC unreachable', detail: err.message });
  }
}
