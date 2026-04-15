'use strict';

const path            = require('path');
const { query }       = require('../db');
const storage         = require('../services/storageService');
const { sendWaitlistApproved } = require('../services/emailService');

const ENGINE_DIST = path.join(__dirname, '..', '..', 'vendor', 'vril-biohacker-engine', 'dist');
const { analyzeBiohackerLab }        = require(path.join(ENGINE_DIST, 'index.js'));
const { extractBiomarkersFromBuffer } = require('../services/analysisService');
const { normalizeBiohackerResult }    = require('../utils/biohackerResult');
const { storeBiohackerAnalysis }      = require('./analysisController');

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

  // Validate submission_id
  if (!submission_id || !UUID_RE.test(submission_id)) {
    return res.status(400).json({ error: 'A valid bloodwork submission is required to apply.' });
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
    `INSERT INTO waitlist (user_id, email, name, note, submission_id, status)
     VALUES ($1, $2, $3, $4, $5, 'pending')`,
    [userId, email, name, note, submission_id]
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
    `SELECT w.status, w.created_at, w.submission_id, s.file_name AS submission_file_name
     FROM waitlist w
     LEFT JOIN bloodwork_submissions s ON s.id = w.submission_id
     WHERE w.user_id = $1`,
    [userId]
  );
  if (rows.length === 0) return res.json({ status: null });
  const row = rows[0];
  return res.json({
    status:               row.status,
    joinedAt:             row.created_at,
    submissionId:         row.submission_id   || null,
    submissionFileName:   row.submission_file_name || null,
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

  // Auto-run biohacker engine on their bloodwork (non-blocking)
  if (entry.submission_id && entry.file_url) {
    const discordId = /^\d+$/.test(entry.user_id || '') ? entry.user_id : null;
    const email     = entry.email || null;
    runBiohackerInBackground({
      submissionId: entry.submission_id,
      fileUrl:      entry.file_url,
      fileName:     entry.file_name || 'bloodwork',
      discordId,
      email,
    });
  }

  return res.json({ ok: true });
}

/**
 * Fire-and-forget: download bloodwork from storage, run engine, persist result.
 */
async function runBiohackerInBackground({ submissionId, fileUrl, fileName, discordId, email }) {
  try {
    console.log(`[waitlist] Running biohacker engine for submission ${submissionId}`);

    // 1. Download file from Supabase storage
    const buffer = await storage.downloadFile(fileUrl);

    // 2. Derive mimetype from filename
    const ext     = (fileName || '').split('.').pop().toLowerCase();
    const MIME_MAP = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
    const mimetype = MIME_MAP[ext] || 'application/pdf';

    // 3. Extract biomarkers via Claude
    const extracted = await extractBiomarkersFromBuffer({ buffer, mimetype });
    if (!extracted.biomarkers || extracted.biomarkers.length === 0) {
      console.warn(`[waitlist] No biomarkers extracted for submission ${submissionId}`);
      return;
    }

    // 4. Convert to labData key-value map
    const labData = {};
    for (const b of extracted.biomarkers) {
      if (b.name && b.value != null) labData[b.name] = b.value;
    }

    // 5. Run biohacker engine
    const result = await analyzeBiohackerLab({
      labData,
      patientContext: {},
      apiKey: process.env.ANTHROPIC_API_KEY,
    });

    if (!result.success) {
      console.error(`[waitlist] Engine failed for submission ${submissionId}:`, result.error);
      return;
    }

    // 6. Persist result
    const normalizedData = normalizeBiohackerResult(result.data);
    const analysisId = await storeBiohackerAnalysis({
      engineData:      normalizedData,
      buffer,
      mimetype,
      patientContext:  {},
      discord_id:      discordId,
      email,
      priorAnalysisId: null,
    });

    console.log(`[waitlist] ✓ Biohacker analysis complete: ${analysisId}`);
  } catch (err) {
    console.error('[waitlist] Background engine run failed:', err.message);
  }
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
