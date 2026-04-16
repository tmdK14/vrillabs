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
  const rawDiscordId         = (req.auth?.discordId || '').trim();
  // Email from auth token takes priority; fall back to form-submitted email
  // (used by unauthenticated Baseline Scan submissions).
  const rawEmail             = (req.auth?.email || req.body.email || '').trim().toLowerCase();
  const peptideStackInterest = req.body.peptide_stack_interest === 'true';

  // Must have either a valid Discord ID or an email
  const hasDiscord = DISCORD_ID_RE.test(rawDiscordId);
  const hasEmail   = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail);

  if (!hasDiscord && !hasEmail) {
    return res.status(400).json({ error: 'An email address is required.' });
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
     WHERE (discord_id = $1 OR email = $2)
       AND status IN ('processing', 'complete')
       AND created_at > NOW() - INTERVAL '7 days'`,
    [hasDiscord ? rawDiscordId : null, hasEmail ? rawEmail : null]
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

  const discordId = hasDiscord ? rawDiscordId : null;
  const email     = hasEmail   ? rawEmail     : null;
  const userKey   = discordId || email;

  try {
    const { rows } = await db.query(
      `INSERT INTO bloodwork_submissions (id, discord_id, email, file_url, file_name, peptide_stack_interest)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, status, created_at`,
      [submissionId, discordId, email, s3Key, req.file.originalname, peptideStackInterest]
    );

    const submission = rows[0];

    await auditLog('upload', userKey, { submission_id: submissionId, ip: req.ip });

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

/**
 * POST /upload-bloodwork/waitlist
 * Stores the file and creates a submission record, but does NOT run the AI
 * analysis and does NOT count against the weekly rate limit.
 * Used exclusively by the waitlist application flow.
 */
async function uploadBloodworkForWaitlist(req, res) {
  const rawDiscordId = (req.auth?.discordId || '').trim();
  const rawEmail     = (req.auth?.email     || '').trim().toLowerCase();

  const hasDiscord = DISCORD_ID_RE.test(rawDiscordId);
  const hasEmail   = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail);

  if (!hasDiscord && !hasEmail) {
    return res.status(400).json({ error: 'A valid discord_id or email is required.' });
  }

  if (!req.file) {
    return res.status(400).json({ error: 'A file is required' });
  }

  try {
    await storage.validateFile(req.file);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }

  const submissionId = uuidv4();
  const discordId    = hasDiscord ? rawDiscordId : null;
  const email        = hasEmail   ? rawEmail     : null;
  const userKey      = discordId || email;

  let s3Key;
  try {
    s3Key = await storage.uploadFile(
      submissionId,
      req.file.originalname,
      req.file.mimetype,
      req.file.buffer
    );
  } catch (err) {
    console.error('[uploadBloodworkForWaitlist] Storage error');
    return res.status(500).json({ error: 'File upload failed. Please try again.' });
  }

  try {
    const { rows } = await db.query(
      `INSERT INTO bloodwork_submissions (id, discord_id, email, file_url, file_name, peptide_stack_interest)
       VALUES ($1, $2, $3, $4, $5, false)
       RETURNING id, status, created_at`,
      [submissionId, discordId, email, s3Key, req.file.originalname]
    );

    await auditLog('waitlist_upload', userKey, { submission_id: submissionId, ip: req.ip });

    return res.status(201).json({
      submission_id: rows[0].id,
      status:        rows[0].status,
      created_at:    rows[0].created_at,
    });
  } catch (err) {
    console.error('[uploadBloodworkForWaitlist] DB error');
    storage.deleteFile(s3Key).catch(() => {});
    return res.status(500).json({ error: 'Failed to save submission. Please try again.' });
  }
}

module.exports = { uploadBloodwork, uploadBloodworkForWaitlist };
