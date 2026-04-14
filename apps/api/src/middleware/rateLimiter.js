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

/**
 * OTP send: 5 requests per 15 minutes per IP.
 * Prevents email spam/abuse.
 */
const otpSendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many OTP requests. Please wait 15 minutes before trying again.' },
});

/**
 * OTP verify: 10 attempts per 15 minutes per IP.
 * Prevents brute-force of 6-digit codes.
 */
const otpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true, // only count failures
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many failed attempts. Please request a new code.' },
});

/**
 * Analysis endpoints: 20 requests per 15 minutes per IP.
 * Protects expensive Anthropic/Biohacker workloads.
 */
const analysisLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many analysis requests. Please try again later.' },
});

/**
 * PDF generation: 10 requests per 15 minutes per IP.
 * Prevents CPU and storage exhaustion.
 */
const pdfLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many PDF requests. Please try again later.' },
});

/**
 * Payment verification: 15 requests per 15 minutes per IP.
 * Protects price APIs and chain explorers from abuse.
 */
const paymentVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many payment verification attempts. Please try again later.' },
});

/**
 * Build Solana transaction: 10 requests per 15 minutes per IP.
 * Each call hits the Solana RPC to fetch blockhash and ATA state.
 */
const buildTxLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many transaction build requests. Please try again later.' },
});

module.exports = {
  uploadLimiter,
  statusLimiter,
  adminLimiter,
  otpSendLimiter,
  otpVerifyLimiter,
  analysisLimiter,
  pdfLimiter,
  paymentVerifyLimiter,
  buildTxLimiter,
};
