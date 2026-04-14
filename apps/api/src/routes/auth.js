/**
 * Auth routes for email OTP login
 * POST /auth/otp          — store a new OTP
 * POST /auth/otp/verify   — verify an OTP and return the email
 */
const express      = require('express');
const db           = require('../db');
const { asyncHandler } = require('../middleware/errorHandler');
const { otpSendLimiter, otpVerifyLimiter } = require('../middleware/rateLimiter');
const { requireInternalApi } = require('../middleware/userAuth');

const router = express.Router();

// Store OTP (called by Next.js send-otp route, internal)
router.post('/auth/otp', requireInternalApi, otpSendLimiter, asyncHandler(async (req, res) => {
  const { email, otp } = req.body;
  if (!email || !otp) return res.status(400).json({ error: 'email and otp required' });

  // Expire any previous unused OTPs for this email
  await db.query(
    `UPDATE email_verifications SET used = TRUE
     WHERE email = $1 AND used = FALSE`,
    [email]
  );

  await db.query(
    `INSERT INTO email_verifications (email, otp, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '10 minutes')`,
    [email, otp]
  );

  return res.status(201).json({ ok: true });
}));

// Verify OTP (called by NextAuth Credentials provider)
router.post('/auth/otp/verify', otpVerifyLimiter, asyncHandler(async (req, res) => {
  const { email, otp } = req.body;
  if (!email || !otp) return res.status(400).json({ error: 'email and otp required' });

  const { rows } = await db.query(
    `SELECT id FROM email_verifications
     WHERE email = $1
       AND otp = $2
       AND used = FALSE
       AND expires_at > NOW()
     LIMIT 1`,
    [email, otp]
  );

  if (rows.length === 0) {
    return res.status(401).json({ error: 'Invalid or expired code.' });
  }

  // Mark as used
  await db.query(
    `UPDATE email_verifications SET used = TRUE WHERE id = $1`,
    [rows[0].id]
  );

  return res.status(200).json({ ok: true, email });
}));

module.exports = router;
