const db             = require('../db');
const storage        = require('../services/storageService');
const { assignRole } = require('../services/discordService');

/**
 * GET /admin/submissions
 * Returns all submissions sorted newest first.
 */
async function listSubmissions(req, res) {
  const { rows } = await db.query(
    `SELECT id, discord_id, file_name, status, created_at, reviewed_at
     FROM bloodwork_submissions
     ORDER BY created_at DESC`
  );
  return res.json(rows);
}

/**
 * GET /admin/submission/:id/view-url
 * Returns a short-lived signed S3 URL for viewing the file.
 */
async function getViewUrl(req, res) {
  const { id } = req.params;

  const { rows } = await db.query(
    `SELECT file_url FROM bloodwork_submissions WHERE id = $1`,
    [id]
  );

  if (rows.length === 0) {
    return res.status(404).json({ error: 'Submission not found' });
  }

  try {
    const url = await storage.getSignedViewUrl(rows[0].file_url);
    return res.json({ url });
  } catch (err) {
    console.error('[getViewUrl] S3 error:', err);
    return res.status(500).json({ error: 'Could not generate view URL' });
  }
}

/**
 * POST /admin/approve/:id
 */
async function approveSubmission(req, res) {
  const { id } = req.params;

  const { rows } = await db.query(
    `UPDATE bloodwork_submissions
     SET status = 'approved', reviewed_at = NOW()
     WHERE id = $1 AND status = 'pending'
     RETURNING id, discord_id, status, reviewed_at`,
    [id]
  );

  if (rows.length === 0) {
    return res.status(404).json({ error: 'Submission not found or already reviewed' });
  }

  const submission = rows[0];

  // Assign Discord role — non-blocking; log failures instead of crashing
  try {
    await assignRole(submission.discord_id);
  } catch (err) {
    console.error(`[approveSubmission] Discord role assignment failed for ${submission.discord_id}:`, err.message);
    // Still return success; admin can retry role manually
    return res.json({
      ...submission,
      discord_warning: `Role assignment failed: ${err.message}`,
    });
  }

  return res.json(submission);
}

/**
 * POST /admin/reject/:id
 */
async function rejectSubmission(req, res) {
  const { id } = req.params;

  const { rows } = await db.query(
    `UPDATE bloodwork_submissions
     SET status = 'rejected', reviewed_at = NOW()
     WHERE id = $1 AND status = 'pending'
     RETURNING id, discord_id, status, reviewed_at`,
    [id]
  );

  if (rows.length === 0) {
    return res.status(404).json({ error: 'Submission not found or already reviewed' });
  }

  return res.json(rows[0]);
}

module.exports = { listSubmissions, getViewUrl, approveSubmission, rejectSubmission };
