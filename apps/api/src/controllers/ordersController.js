'use strict';

const crypto = require('crypto');
const db     = require('../db');

// ── createOrder ───────────────────────────────────────────────────────────────
// POST /orders/create
// Body: { discord_id, email }
async function createOrder(req, res) {
  const { discord_id, email } = req.body || {};

  const { rows } = await db.query(
    `INSERT INTO orders (discord_id, email, amount_usd, status)
     VALUES ($1, $2, 99, 'pending')
     RETURNING id, status, amount_usd`,
    [discord_id || null, email || null]
  );

  res.status(201).json(rows[0]);
}

// ── getAccess ─────────────────────────────────────────────────────────────────
// GET /orders/access/:userKey  (userKey is discord_id or email)
async function getAccess(req, res) {
  const { userKey } = req.params;

  const { rows: orderRows } = await db.query(
    `SELECT id FROM orders
     WHERE (discord_id = $1 OR email = $1)
       AND status = 'complete'
     LIMIT 1`,
    [userKey]
  );
  const hasAccess = orderRows.length > 0;

  // Check whether the user has already completed their initial (non-follow-up) biohacker test
  let hasInitialTest = false;
  if (hasAccess) {
    const { rows: testRows } = await db.query(
      `SELECT id FROM biohacker_analyses
       WHERE (discord_id = $1 OR email = $1)
         AND prior_analysis_id IS NULL
       LIMIT 1`,
      [userKey]
    );
    hasInitialTest = testRows.length > 0;
  }

  res.json({ hasAccess, hasInitialTest });
}

// ── confirmPrivyTx ────────────────────────────────────────────────────────────
// POST /orders/:id/confirm-privy
// Body: { txHash, privyToken? }
// If PRIVY_APP_SECRET is set, verifies the Privy JWT before accepting the tx hash.
async function confirmPrivyTx(req, res) {
  const { id } = req.params;
  const { txHash, privyToken } = req.body || {};

  if (!txHash) {
    return res.status(400).json({ error: 'txHash is required' });
  }

  // Verify Privy auth token when secret is configured
  const appSecret = process.env.PRIVY_APP_SECRET;
  if (appSecret) {
    if (!privyToken) {
      return res.status(401).json({ error: 'privyToken is required' });
    }
    try {
      // Privy tokens are signed JWTs — verify with HMAC-SHA256
      const [header, payload, signature] = privyToken.split('.');
      if (!header || !payload || !signature) throw new Error('Malformed token');
      const expected = crypto
        .createHmac('sha256', appSecret)
        .update(`${header}.${payload}`)
        .digest('base64url');
      if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
        return res.status(401).json({ error: 'Invalid Privy token' });
      }
    } catch {
      return res.status(401).json({ error: 'Invalid Privy token' });
    }
  }

  const { rows } = await db.query(
    `UPDATE orders
     SET gateway     = 'privy',
         gateway_ref = $2,
         status      = 'complete',
         completed_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [id, txHash]
  );

  if (rows.length === 0) {
    return res.status(404).json({ error: 'Order not found' });
  }

  res.json(rows[0]);
}

// ── moonpayWebhook ────────────────────────────────────────────────────────────
// POST /orders/webhook/moonpay
// Receives raw body for HMAC verification.
async function moonpayWebhook(req, res) {
  const key = process.env.MOONPAY_WEBHOOK_KEY;
  const sig = req.headers['x-moonpay-signature-v2'];

  if (key && sig) {
    const rawBody = req.body instanceof Buffer ? req.body : Buffer.from(JSON.stringify(req.body));
    const expected = crypto
      .createHmac('sha256', key)
      .update(rawBody)
      .digest('hex');

    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return res.status(401).json({ error: 'Invalid signature' });
    }
  }

  let payload;
  try {
    payload = req.body instanceof Buffer ? JSON.parse(req.body.toString()) : req.body;
  } catch {
    return res.status(400).json({ error: 'Invalid JSON' });
  }

  const { type, data } = payload || {};
  const orderId = data?.externalTransactionId;
  const moonpayTxId = data?.id;

  if (!orderId) {
    return res.status(200).json({ received: true });
  }

  if (type === 'transaction_completed') {
    await db.query(
      `UPDATE orders
       SET gateway      = 'moonpay',
           gateway_ref  = $2,
           status       = 'complete',
           completed_at = NOW()
       WHERE id = $1`,
      [orderId, moonpayTxId || null]
    );
  } else if (type === 'transaction_failed') {
    await db.query(
      `UPDATE orders SET status = 'failed' WHERE id = $1`,
      [orderId]
    );
  }

  res.status(200).json({ received: true });
}

// ── paydropWebhook ────────────────────────────────────────────────────────────
// POST /orders/webhook/paydrop
async function paydropWebhook(req, res) {
  const key = process.env.PAYDROP_WEBHOOK_KEY;
  const sig = req.headers['x-paydrop-signature'];

  if (key && sig) {
    const rawBody = req.body instanceof Buffer ? req.body : Buffer.from(JSON.stringify(req.body));
    const expected = crypto
      .createHmac('sha256', key)
      .update(rawBody)
      .digest('hex');

    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return res.status(401).json({ error: 'Invalid signature' });
    }
  }

  let payload;
  try {
    payload = req.body instanceof Buffer ? JSON.parse(req.body.toString()) : req.body;
  } catch {
    return res.status(400).json({ error: 'Invalid JSON' });
  }

  const { status, transaction_id, id: paydropId, orderId } = payload || {};
  const resolvedOrderId = orderId || payload?.order_id;
  const gatewayRef = transaction_id || paydropId || null;

  if (status === 'paid' && resolvedOrderId) {
    await db.query(
      `UPDATE orders
       SET gateway      = 'paydrop',
           gateway_ref  = $2,
           status       = 'complete',
           completed_at = NOW()
       WHERE id = $1`,
      [resolvedOrderId, gatewayRef]
    );
  }

  res.status(200).json({ received: true });
}

// ── listOrders ────────────────────────────────────────────────────────────────
// GET /admin/orders
async function listOrders(req, res) {
  const { rows } = await db.query(
    `SELECT * FROM orders ORDER BY created_at DESC LIMIT 100`
  );
  res.json(rows);
}

module.exports = {
  createOrder,
  getAccess,
  confirmPrivyTx,
  moonpayWebhook,
  paydropWebhook,
  listOrders,
};
