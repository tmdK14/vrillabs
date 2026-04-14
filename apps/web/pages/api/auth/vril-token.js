import { getServerSession } from 'next-auth/next';
import { authOptions } from './[...nextauth]';
import { signUserApiToken } from '../../../lib/server/userApiToken';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).end();
  }

  const session = await getServerSession(req, res, authOptions);
  const discordId = session?.user?.discordId || null;
  const email = session?.user?.email || null;

  if (!session?.user || (!discordId && !email)) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  const signed = signUserApiToken({
    discordId,
    email,
    authMethod: session.user.authMethod,
  });

  return res.status(200).json(signed);
}
