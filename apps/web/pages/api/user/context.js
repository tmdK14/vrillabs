import { getServerSession } from 'next-auth/next';
import { authOptions } from '../auth/[...nextauth]';
import { signUserApiToken } from '../../../lib/server/userApiToken';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'PUT') {
    return res.status(405).end();
  }

  const session = await getServerSession(req, res, authOptions);
  const email = session?.user?.email || null;

  if (!email) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  // Generate a fresh server-side token — avoids any client-side caching issues.
  const { token } = signUserApiToken({ email });

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };

  try {
    if (req.method === 'GET') {
      const apiRes = await fetch(`${API}/user/context`, { method: 'GET', headers });
      const data = await apiRes.json().catch(() => ({}));
      return res.status(apiRes.status).json(data);
    }

    // PUT
    const { age, sex, goals, priorPeptides } = req.body || {};
    const apiRes = await fetch(`${API}/user/context`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ age, sex, goals, priorPeptides }),
    });
    const data = await apiRes.json().catch(() => ({}));
    return res.status(apiRes.status).json(data);
  } catch (err) {
    console.error('[api/user/context]', err.message);
    return res.status(500).json({ error: 'Failed to process request.' });
  }
}
