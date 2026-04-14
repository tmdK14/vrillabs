'use strict';

const crypto = require('crypto');
const db     = require('../db');
const { sendPaymentConfirmation } = require('../services/emailService');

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
    const { rows: updated } = await db.query(
      `UPDATE orders
       SET gateway      = 'moonpay',
           gateway_ref  = $2,
           status       = 'complete',
           completed_at = NOW()
       WHERE id = $1
       RETURNING email, discord_id`,
      [orderId, moonpayTxId || null]
    );
    // Send confirmation email (best-effort — don't fail the webhook response)
    const recipient = updated[0]?.email;
    if (recipient) {
      sendPaymentConfirmation({ to: recipient })
        .catch(err => console.warn('[webhook] Payment confirmation email failed:', err.message));
    }
  } else if (type === 'transaction_failed') {
    await db.query(
      `UPDATE orders SET status = 'failed' WHERE id = $1`,
      [orderId]
    );
  }

  res.status(200).json({ received: true });
}

// ── helioWebhook ──────────────────────────────────────────────────────────────
// POST /orders/webhook/helio
// MoonPay Commerce (hel.io) notifies us when a payment link is paid.
// We match the order by buyer email and mark it complete.
async function helioWebhook(req, res) {
  let payload;
  try {
    payload = req.body instanceof Buffer ? JSON.parse(req.body.toString()) : req.body;
  } catch {
    return res.status(400).json({ error: 'Invalid JSON' });
  }

  // Heli.io webhook shape: { event, transaction: { id, paylinkId, senderEmail, ... } }
  const event       = payload?.event || payload?.type;
  const transaction = payload?.transaction || payload?.data || {};
  const txId        = transaction.id || transaction.transactionId || null;
  const email       = transaction.senderEmail || transaction.customerEmail || transaction.email || null;

  const isPaid = ['PAYMENT_REQUEST_PAID', 'payment:completed', 'transaction_completed'].includes(event);
  if (!isPaid) return res.status(200).json({ received: true });

  if (email) {
    // Match the most recent pending order for this email
    await db.query(
      `UPDATE orders
       SET gateway      = 'helio',
           gateway_ref  = $2,
           status       = 'complete',
           completed_at = NOW()
       WHERE id = (
         SELECT id FROM orders
         WHERE email = $1 AND status = 'pending'
         ORDER BY created_at DESC
         LIMIT 1
       )`,
      [email, txId]
    );

    // Send confirmation email (best-effort)
    sendPaymentConfirmation({ to: email })
      .catch(err => console.warn('[helio-webhook] Confirmation email failed:', err.message));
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
  helioWebhook,
  listOrders,
};
