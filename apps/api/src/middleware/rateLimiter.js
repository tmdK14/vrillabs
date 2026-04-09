const rateLimit = require('express-rate-limit');

/**
 * Upload endpoint: 5 submissions per 15 minutes per IP.
 * Prevents storage exhaustion and spam uploads.
 */
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many uploads. Please try again later.' },
});

/**
 * Submission status: 60 requests per 15 minutes per IP.
 * Prevents enumeration of submission IDs.
 */
const statusLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' },
});

/**
 * Admin endpoints: 30 requests per 15 minutes per IP.
 * Only counts failed requests to slow brute-force without penalising legit admins.
 */
const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many failed requests. Please try again later.' },
});

module.exports = { uploadLimiter, statusLimiter, adminLimiter };
