const express = require('express');
const db = require('../db');
const { asyncHandler } = require('../middleware/errorHandler');
const { requireInternalApi } = require('../middleware/userAuth');

const router = express.Router();

// GET /user/context — fetch saved patient context for the authenticated user
// Called server-side from the Next.js API route with INTERNAL_API_SECRET + X-User-Email
router.get('/user/context', requireInternalApi, asyncHandler(async (req, res) => {
  const email = req.query.email || req.headers['x-user-email'] || null;
  if (!email) return res.status(400).json({ error: 'Missing user email.' });

  const userKey = email;

  const { rows } = await db.query(
    `SELECT age, sex, goals FROM user_profiles WHERE user_key = $1 LIMIT 1`,
    [userKey]
  );

  if (rows.length === 0) {
    return res.status(200).json({ context: null });
  }

  return res.status(200).json({ context: rows[0] });
}));

// PUT /user/context — save/update patient context for the authenticated user
// Called server-side from the Next.js API route with INTERNAL_API_SECRET + body.email
router.put('/user/context', requireInternalApi, asyncHandler(async (req, res) => {
  const email = req.body?.email || req.headers['x-user-email'] || null;
  if (!email) return res.status(400).json({ error: 'Missing user email.' });

  const discordId = null;
  const userKey = email;
  const { age, sex, goals } = req.body || {};

  await db.query(
    `INSERT INTO user_profiles (user_key, email, discord_id, age, sex, goals, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, NOW())
     ON CONFLICT (user_key) DO UPDATE SET
       age        = EXCLUDED.age,
       sex        = EXCLUDED.sex,
       goals      = EXCLUDED.goals,
       updated_at = NOW()`,
    [userKey, email || null, discordId || null, age || null, sex || null, goals || null]
  );

  return res.status(200).json({ ok: true });
}));

module.exports = router;
