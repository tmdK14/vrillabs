const db             = require('../db');
const storage        = require('../services/storageService');
const { assignRole } = require('../services/discordService');
const { auditLog }   = require('../middleware/auditLog');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validateId(id, res) {
  if (!UUID_RE.test(id)) {
    res.status(400).json({ error: 'Invalid submission ID format' });
    return false;
  }
  return true;
}

/**
 * GET /admin/submissions
 */
async function listSubmissions(req, res) {
  const { rows } = await db.query(
    `SELECT id, discord_id, file_name, status, created_at, reviewed_at
     FROM bloodwork_submissions
     ORDER BY created_at DESC`
  );
  await auditLog('admin_list_submissions', null, { ip: req.ip, count: rows.length });
  return res.json(rows);
}

/**
 * GET /admin/submission/:id/view-url
 */
async function getViewUrl(req, res) {
  const { id } = req.params;
  if (!validateId(id, res)) return;

  const { rows } = await db.query(
    `SELECT file_url, discord_id FROM bloodwork_submissions WHERE id = $1`,
    [id]
  );

  if (rows.length === 0) {
    return res.status(404).json({ error: 'Submission not found' });
  }

  try {
    const url = await storage.getSignedViewUrl(rows[0].file_url);
    await auditLog('admin_view_url', rows[0].discord_id, { submission_id: id, ip: req.ip });
    return res.json({ url });
  } catch (err) {
    console.error('[getViewUrl] Storage error');
    return res.status(500).json({ error: 'Could not generate view URL' });
  }
}

/**
 * POST /admin/approve/:id
 */
async function approveSubmission(req, res) {
  const { id } = req.params;
  if (!validateId(id, res)) return;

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
  await auditLog('admin_approve', submission.discord_id, { submission_id: id, ip: req.ip });

  try {
    await assignRole(submission.discord_id);
  } catch (err) {
    console.error('[approveSubmission] Discord role assignment failed');
    return res.json({
      ...submission,
      discord_warning: 'Role assignment failed. Please assign manually.',
    });
  }

  return res.json(submission);
}

/**
 * POST /admin/reject/:id
 */
async function rejectSubmission(req, res) {
  const { id } = req.params;
  if (!validateId(id, res)) return;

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

  await auditLog('admin_reject', rows[0].discord_id, { submission_id: id, ip: req.ip });
  return res.json(rows[0]);
}

module.exports = { listSubmissions, getViewUrl, approveSubmission, rejectSubmission };
