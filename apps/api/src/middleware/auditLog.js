const db = require('../db');

/**
 * Write an immutable audit log entry for any sensitive action.
 * Failures are logged but never thrown — audit logging must never break
 * the main request flow.
 *
 * @param {string} action      - e.g. 'upload', 'approve', 'reject', 'view_url'
 * @param {string|null} actor  - Discord ID of the subject (if known)
 * @param {object} details     - Arbitrary extra context (submission_id, ip, etc.)
 */
async function auditLog(action, actor, details = {}) {
  try {
    await db.query(
      `INSERT INTO audit_logs (action, actor, details)
       VALUES ($1, $2, $3)`,
      [action, actor || null, JSON.stringify(details)]
    );
  } catch (err) {
    console.error('[auditLog] Failed to write audit entry:', err.message);
  }
}

module.exports = { auditLog };
