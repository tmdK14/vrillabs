const db = require('../db');

/**
 * GET /submission-status/:id
 */
async function getSubmissionStatus(req, res) {
  const { id } = req.params;

  // Basic UUID format check
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!UUID_RE.test(id)) {
    return res.status(400).json({ error: 'Invalid submission ID' });
  }

  const { rows } = await db.query(
    `SELECT id, status, created_at, reviewed_at
     FROM bloodwork_submissions
     WHERE id = $1`,
    [id]
  );

  if (rows.length === 0) {
    return res.status(404).json({ error: 'Submission not found' });
  }

  return res.json(rows[0]);
}

module.exports = { getSubmissionStatus };
