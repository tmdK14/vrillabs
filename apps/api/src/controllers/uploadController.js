const { v4: uuidv4 }         = require('uuid');
const db                     = require('../db');
const storage                = require('../services/storageService');
const { auditLog }           = require('../middleware/auditLog');
const { runAnalysis }        = require('./analysisController');

// Discord snowflake IDs are 17–19 digit integers
const DISCORD_ID_RE = /^\d{17,19}$/;

/**
 * POST /upload-bloodwork
 * Body: multipart/form-data { file, discord_id }
 */
async function uploadBloodwork(req, res) {
  const rawDiscordId          = (req.body.discord_id || '').trim();
  const peptideStackInterest  = req.body.peptide_stack_interest === 'true';

  if (!rawDiscordId) {
    return res.status(400).json({ error: 'discord_id is required' });
  }

  if (!DISCORD_ID_RE.test(rawDiscordId)) {
    return res.status(400).json({ error: 'Invalid discord_id format' });
  }

  if (!req.file) {
    return res.status(400).json({ error: 'A file is required' });
  }

  // Validate file type, size, and magic bytes
  try {
    await storage.validateFile(req.file);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }

  // Rate limit: max 2 analyses per user per rolling 7-day window
  const { rows: recentRows } = await db.query(
    `SELECT COUNT(*) AS cnt
     FROM bloodwork_analyses
     WHERE discord_id = $1
       AND status IN ('processing', 'complete')
       AND created_at > NOW() - INTERVAL '7 days'`,
    [rawDiscordId]
  );
  if (parseInt(recentRows[0].cnt, 10) >= 2) {
    return res.status(429).json({
      error: 'Weekly limit reached. You can submit 2 analyses per 7-day period.',
    });
  }

  const submissionId = uuidv4();

  let s3Key;
  try {
    s3Key = await storage.uploadFile(
      submissionId,
      req.file.originalname,
      req.file.mimetype,
      req.file.buffer
    );
  } catch (err) {
    console.error('[uploadBloodwork] Storage error');
    return res.status(500).json({ error: 'File upload failed. Please try again.' });
  }

  try {
    const { rows } = await db.query(
      `INSERT INTO bloodwork_submissions (id, discord_id, file_url, file_name, peptide_stack_interest)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, status, created_at`,
      [submissionId, rawDiscordId, s3Key, req.file.originalname, peptideStackInterest]
    );

    const submission = rows[0];

    await auditLog('upload', rawDiscordId, { submission_id: submissionId, ip: req.ip });

    // Fire-and-forget: run Claude analysis in background — don't block the response
    if (process.env.ANTHROPIC_API_KEY) {
      runAnalysis(submissionId).catch((err) =>
        console.error('[uploadBloodwork] Analysis background job failed:', err.message)
      );
    } else {
      console.warn('[uploadBloodwork] ANTHROPIC_API_KEY not set — skipping analysis');
    }

    return res.status(201).json({
      submission_id: submission.id,
      status:        submission.status,
      created_at:    submission.created_at,
      message:       'Your bloodwork has been submitted. Analysis is running.',
    });
  } catch (err) {
    console.error('[uploadBloodwork] DB error');
    storage.deleteFile(s3Key).catch(() => {});
    return res.status(500).json({ error: 'Failed to save submission. Please try again.' });
  }
}

module.exports = { uploadBloodwork };
