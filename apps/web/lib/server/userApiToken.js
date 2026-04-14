import crypto from 'crypto';

const TOKEN_TTL_SECONDS = 5 * 60;

function base64UrlEncode(value) {
  return Buffer.from(value).toString('base64url');
}

function getRequiredSecret() {
  if (!process.env.USER_API_TOKEN_SECRET) {
    throw new Error('Missing required environment variable: USER_API_TOKEN_SECRET');
  }

  return process.env.USER_API_TOKEN_SECRET;
}

export function signUserApiToken({ discordId, email, authMethod }) {
  if (!discordId && !email) {
    throw new Error('Cannot sign API token without a user identity');
  }

  const issuedAt = Math.floor(Date.now() / 1000);
  const expiresAt = issuedAt + TOKEN_TTL_SECONDS;
  const headerSegment = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'VRIL' }));
  const payloadSegment = base64UrlEncode(JSON.stringify({
    discordId: discordId || null,
    email: email || null,
    authMethod: authMethod || (discordId ? 'discord' : 'email'),
    iat: issuedAt,
    exp: expiresAt,
  }));
  const signature = crypto
    .createHmac('sha256', getRequiredSecret())
    .update(`${headerSegment}.${payloadSegment}`)
    .digest('base64url');

  return {
    token: `${headerSegment}.${payloadSegment}.${signature}`,
    expiresAt: expiresAt * 1000,
  };
}
