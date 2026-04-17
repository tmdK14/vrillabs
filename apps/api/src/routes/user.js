const express = require('express');
const db = require('../db');
const { asyncHandler } = require('../middleware/errorHandler');
const { requireAuthenticatedUser } = require('../middleware/userAuth');

const router = express.Router();

// GET /user/context — fetch saved patient context for the authenticated user
router.get('/user/context', requireAuthenticatedUser, asyncHandler(async (req, res) => {
  const { email, discordId, userKey } = req.auth;

  const { rows } = await db.query(
    `SELECT age, sex, goals, prior_peptides AS "priorPeptides"
     FROM user_profiles WHERE user_key = $1 LIMIT 1`,
    [userKey]
  );

  if (rows.length === 0) {
    return res.status(200).json({ context: null });
  }

  return res.status(200).json({ context: rows[0] });
}));

// GET /user/last-bloodwork — metadata for the user's most recent uploaded
// bloodwork file (across both baseline scans and biohacker analyses).
// Returns { bloodwork: { type, id, file_name, created_at, status } | null }.
router.get('/user/last-bloodwork', requireAuthenticatedUser, asyncHandler(async (req, res) => {
  const { email, discordId } = req.auth;

  const { rows } = await db.query(
    `
    SELECT * FROM (
      SELECT
        'bloodwork'::text                                AS type,
        s.id::text                                       AS id,
        s.file_name                                      AS file_name,
        s.created_at                                     AS created_at,
        COALESCE(a.status::text, s.status::text)         AS status
      FROM bloodwork_submissions s
      LEFT JOIN bloodwork_analyses a ON a.submission_id = s.id
      WHERE ($1::text IS NOT NULL AND s.discord_id = $1)
         OR ($2::text IS NOT NULL AND s.email      = $2)

      UNION ALL

      SELECT
        'biohacker'::text                                AS type,
        b.id::text                                       AS id,
        COALESCE(NULLIF(regexp_replace(b.input_file_path, '.*/', ''), ''), 'Biohacker upload') AS file_name,
        b.created_at                                     AS created_at,
        b.status::text                                   AS status
      FROM biohacker_analyses b
      WHERE ($1::text IS NOT NULL AND b.discord_id = $1)
         OR ($2::text IS NOT NULL AND b.email      = $2)
    ) combined
    ORDER BY created_at DESC
    LIMIT 1
    `,
    [discordId || null, email || null]
  );

  if (rows.length === 0) {
    return res.status(200).json({ bloodwork: null });
  }

  return res.status(200).json({ bloodwork: rows[0] });
}));

// PUT /user/context — save/update patient context for the authenticated user
router.put('/user/context', requireAuthenticatedUser, asyncHandler(async (req, res) => {
  const { email, discordId, userKey } = req.auth;
  const { age, sex, goals, priorPeptides } = req.body;

  const priorPeptidesValue =
    typeof priorPeptides === 'string' && priorPeptides.trim()
      ? priorPeptides.trim()
      : null;

  await db.query(
    `INSERT INTO user_profiles (user_key, email, discord_id, age, sex, goals, prior_peptides, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
     ON CONFLICT (user_key) DO UPDATE SET
       age            = EXCLUDED.age,
       sex            = EXCLUDED.sex,
       goals          = EXCLUDED.goals,
       prior_peptides = EXCLUDED.prior_peptides,
       updated_at     = NOW()`,
    [userKey, email || null, discordId || null, age || null, sex || null, goals || null, priorPeptidesValue]
  );

  return res.status(200).json({ ok: true });
}));

module.exports = router;
