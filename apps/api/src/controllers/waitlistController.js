'use strict';

const { query }       = require('../db');
const { sendWaitlistApproved } = require('../services/emailService');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ── User endpoints ────────────────────────────────────────────────────────────

/**
 * POST /payment/waitlist
 * Body: { name?, note?, submission_id }
 * submission_id is required — must belong to the authenticated user.
 */
async function joinWaitlist(req, res) {
  const discordId = req.auth?.discordId || null;
  const email     = req.auth?.email     || null;
  const userId    = discordId || email;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  const name          = String(req.body?.name          || '').trim().slice(0, 120) || null;
  const note          = String(req.body?.note          || '').trim().slice(0, 500) || null;
  const submission_id = String(req.body?.submission_id || '').trim() || null;
  const age           = req.body?.age  ? parseInt(req.body.age,  10) : null;
  const sex           = req.body?.sex  ? String(req.body.sex).trim().slice(0, 10) : null;
  const goals         = Array.isArray(req.body?.goals) ? req.body.goals.map(g => String(g).trim()).filter(Boolean) : null;

  // Validate required fields
  if (!submission_id || !UUID_RE.test(submission_id)) {
    return res.status(400).json({ error: 'A valid bloodwork submission is required to apply.' });
  }
  if (!age || isNaN(age) || age < 1 || age > 120) {
    return res.status(400).json({ error: 'Age is required.' });
  }
  if (!sex) {
    return res.status(400).json({ error: 'Sex is required.' });
  }
  if (!goals || goals.length === 0) {
    return res.status(400).json({ error: 'At least one goal is required.' });
  }

  // Verify the submission belongs to this user
  const { rows: subRows } = await query(
    `SELECT id FROM bloodwork_submissions
     WHERE id = $1
       AND (($2::text IS NOT NULL AND discord_id = $2) OR ($3::text IS NOT NULL AND email = $3))`,
    [submission_id, discordId, email]
  );
  if (subRows.length === 0) {
    return res.status(400).json({ error: 'Bloodwork submission not found or does not belong to your account.' });
  }

  // Already on waitlist?
  const { rows: existing } = await query(
    'SELECT id, status FROM waitlist WHERE user_id = $1',
    [userId]
  );
  if (existing.length > 0) {
    return res.status(409).json({ status: existing[0].status, message: 'Already on waitlist' });
  }

  await query(
    `INSERT INTO waitlist (user_id, email, name, note, submission_id, age, sex, goals, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending')`,
    [userId, email, name, note, submission_id, age, sex, goals]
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
    `SELECT w.status, w.created_at, w.submission_id, w.age, w.sex, w.goals,
            s.file_name AS submission_file_name
     FROM waitlist w
     LEFT JOIN bloodwork_submissions s ON s.id = w.submission_id
     WHERE w.user_id = $1`,
    [userId]
  );
  if (rows.length === 0) return res.json({ status: null });
  const row = rows[0];
  return res.json({
    status:             row.status,
    joinedAt:           row.created_at,
    submissionId:       row.submission_id        || null,
    submissionFileName: row.submission_file_name || null,
    age:                row.age                  || null,
    sex:                row.sex                  || null,
    goals:              row.goals                || [],
  });
}

// ── Admin endpoints ───────────────────────────────────────────────────────────

/**
 * GET /admin/waitlist
 */
async function listWaitlist(req, res) {
  const { rows } = await query(
    `SELECT w.id, w.user_id, w.email, w.name, w.note, w.status,
            w.submission_id, w.created_at, w.updated_at,
            s.file_name AS submission_file_name
     FROM waitlist w
     LEFT JOIN bloodwork_submissions s ON s.id = w.submission_id
     ORDER BY w.created_at DESC`
  );
  return res.json(rows);
}

/**
 * POST /admin/waitlist/:id/approve
 * Grants access, sends email, and auto-runs the biohacker engine on their uploaded bloodwork.
 */
async function approveWaitlist(req, res) {
  const { id } = req.params;
  const { rows } = await query(
    `SELECT w.*, s.file_url, s.file_name, s.discord_id AS sub_discord_id, s.email AS sub_email
     FROM waitlist w
     LEFT JOIN bloodwork_submissions s ON s.id = w.submission_id
     WHERE w.id = $1`,
    [id]
  );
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
