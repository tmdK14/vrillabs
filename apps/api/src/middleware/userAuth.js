const crypto = require('crypto');

function base64UrlEncode(value) {
  return Buffer.from(value).toString('base64url');
}

function base64UrlDecode(value) {
  return Buffer.from(value, 'base64url').toString('utf8');
}

function safeCompare(a, b) {
  const left = Buffer.from(a || '');
  const right = Buffer.from(b || '');
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function signSegment(headerSegment, payloadSegment, secret) {
  return crypto
    .createHmac('sha256', secret)
    .update(`${headerSegment}.${payloadSegment}`)
    .digest('base64url');
}

function verifyUserApiToken(token, secret) {
  if (!token || !secret) {
    throw new Error('Missing token secret');
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed token');
  }

  const [headerSegment, payloadSegment, signatureSegment] = parts;
  const expectedSignature = signSegment(headerSegment, payloadSegment, secret);

  if (!safeCompare(signatureSegment, expectedSignature)) {
    throw new Error('Invalid token signature');
  }

  const header = JSON.parse(base64UrlDecode(headerSegment));
  const payload = JSON.parse(base64UrlDecode(payloadSegment));

  if (header.alg !== 'HS256' || header.typ !== 'VRIL') {
    throw new Error('Unsupported token header');
  }

  const now = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp <= now) {
    throw new Error('Token expired');
  }

  const discordId = payload.discordId || null;
  const email = payload.email || null;
  if (!discordId && !email) {
    throw new Error('Token missing identity');
  }

  return {
    discordId,
    email,
    authMethod: payload.authMethod || (discordId ? 'discord' : 'email'),
    userKey: discordId || email,
  };
}

function parseBearerToken(req) {
  const auth = req.headers.authorization || '';
  const [scheme, token] = auth.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return null;
  }
  return token;
}

function requireAuthenticatedUser(req, res, next) {
  const token = parseBearerToken(req);
  if (!token) {
    const authHeader = req.headers.authorization;
    console.warn('[requireAuthenticatedUser] no bearer token | path:', req.path, '| auth header present:', !!authHeader, '| first 30 chars:', authHeader ? String(authHeader).slice(0, 30) : 'MISSING');
    return res.status(401).json({ error: 'Authentication required.' });
  }

  try {
    req.auth = verifyUserApiToken(token, process.env.USER_API_TOKEN_SECRET || '');
    return next();
  } catch (err) {
    const rawSecret = process.env.USER_API_TOKEN_SECRET || '';
    const secretHash = require('crypto').createHash('sha256').update(rawSecret).digest('hex').slice(0, 8);
    console.warn('[requireAuthenticatedUser] token rejected:', err.message, '| path:', req.path, '| secret_len:', rawSecret.length, '| secret_hash:', secretHash, '| token first 20:', String(token).slice(0, 20));
    return res.status(401).json({ error: 'Invalid or expired session.' });
  }
}

function requireInternalApi(req, res, next) {
  const provided = req.headers['x-internal-api-secret'];
  const expected = process.env.INTERNAL_API_SECRET || '';

  if (!provided || !expected || !safeCompare(String(provided), expected)) {
    return res.status(401).json({ error: 'Unauthorised' });
  }

  return next();
}

/**
 * Like requireAuthenticatedUser but never blocks — sets req.auth if the token
 * is valid, leaves req.auth = null otherwise. Use for public endpoints that
 * optionally benefit from knowing who the user is.
 */
function optionalUserAuth(req, _res, next) {
  const token = parseBearerToken(req);
  if (token) {
    try {
      req.auth = verifyUserApiToken(token, process.env.USER_API_TOKEN_SECRET || '');
    } catch {
      req.auth = null;
    }
  } else {
    req.auth = null;
  }
  return next();
}

module.exports = {
  requireAuthenticatedUser,
  optionalUserAuth,
  requireInternalApi,
};
