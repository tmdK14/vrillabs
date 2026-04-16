const express = require('express');
const db = require('../db');
const { asyncHandler } = require('../middleware/errorHandler');
const { requireAuthenticatedUser } = require('../middleware/userAuth');

const router = express.Router();

// GET /user/context — fetch saved patient context for the authenticated user
router.get('/user/context', requireAuthenticatedUser, asyncHandler(async (req, res) => {
  const { email, discordId, userKey } = req.auth;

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
router.put('/user/context', requireAuthenticatedUser, asyncHandler(async (req, res) => {
  const { email, discordId, userKey } = req.auth;
  const { age, sex, goals } = req.body;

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
