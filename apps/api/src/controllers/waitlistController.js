'use strict';

const { query } = require('../db');
const { sendWaitlistApproved } = require('../services/emailService');

// ── User endpoints ────────────────────────────────────────────────────────────

/**
 * POST /payment/waitlist
 * Body: { name?, note? }
 */
async function joinWaitlist(req, res) {
  const discordId = req.auth?.discordId || null;
  const email     = req.auth?.email     || null;
  const userId    = discordId || email;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  const name = String(req.body?.name || '').trim().slice(0, 120) || null;
  const note = String(req.body?.note || '').trim().slice(0, 500) || null;

  const { rows: existing } = await query(
    'SELECT id, status FROM waitlist WHERE user_id = $1',
    [userId]
  );
  if (existing.length > 0) {
    return res.status(409).json({ status: existing[0].status, message: 'Already on waitlist' });
  }

  await query(
    `INSERT INTO waitlist (user_id, email, name, note, status)
     VALUES ($1, $2, $3, $4, 'pending')`,
    [userId, email, name, note]
  );
  return res.status(201).json({ status: 'pending' });
}

/**
 * GET /payment/waitlist/me
 */
async function getWaitlistStatus(req, res) {
  const discordId = req.auth?.discordId || null;
  const email     = req.auth?.email     || null;
  const userId    = discordId || email;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  const { rows } = await query(
    'SELECT status, created_at FROM waitlist WHERE user_id = $1',
    [userId]
  );
  if (rows.length === 0) return res.json({ status: null });
  return res.json({ status: rows[0].status, joinedAt: rows[0].created_at });
}

// ── Admin endpoints ───────────────────────────────────────────────────────────

/**
 * GET /admin/waitlist
 */
async function listWaitlist(req, res) {
  const { rows } = await query(
    `SELECT id, user_id, email, name, note, status, created_at, updated_at
     FROM waitlist
     ORDER BY created_at DESC`
  );
  return res.json(rows);
}

/**
 * POST /admin/waitlist/:id/approve
 */
async function approveWaitlist(req, res) {
  const { id } = req.params;
  const { rows } = await query('SELECT * FROM waitlist WHERE id = $1', [id]);
  if (rows.length === 0) return res.status(404).json({ error: 'Not found' });

  const entry = rows[0];
  if (entry.status === 'approved') return res.status(409).json({ error: 'Already approved' });

  await query(
    `UPDATE waitlist SET status = 'approved', updated_at = NOW() WHERE id = $1`,
    [id]
  );

  // Grant access via crypto_payments
  const txHash = `waitlist_${id}`;
  const { rows: existingPmt } = await query(
    'SELECT id FROM crypto_payments WHERE tx_hash = $1', [txHash]
  );
  if (existingPmt.length === 0) {
    const discordId = /^\d+$/.test(entry.user_id || '') ? entry.user_id : null;
    await query(
      `INSERT INTO crypto_payments
         (discord_id, email, chain, token, tx_hash, amount, amount_usd, status)
       VALUES ($1, $2, 'waitlist', 'grant', $3, 0, 0, 'confirmed')`,
      [discordId, entry.email, txHash]
    );
  }

  // Send approval email (non-blocking)
  if (entry.email) {
    sendWaitlistApproved({ to: entry.email, name: entry.name }).catch(err =>
      console.error('[waitlist] approval email failed:', err.message)
    );
  }

  return res.json({ ok: true });
}

/**
 * POST /admin/waitlist/:id/reject
 */
async function rejectWaitlist(req, res) {
  const { id } = req.params;
  const { rows } = await query('SELECT id FROM waitlist WHERE id = $1', [id]);
  if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
  await query(
    `UPDATE waitlist SET status = 'rejected', updated_at = NOW() WHERE id = $1`,
    [id]
  );
  return res.json({ ok: true });
}

module.exports = { joinWaitlist, getWaitlistStatus, listWaitlist, approveWaitlist, rejectWaitlist };
