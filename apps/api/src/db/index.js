const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production'
    ? { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' }
    : false,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('[DB] Unexpected pool error:', err);
});

/**
 * Execute a parameterised query.
 * @param {string} text   - SQL string with $1, $2… placeholders
 * @param {Array}  params
 */
async function query(text, params) {
  const start    = Date.now();
  const res      = await pool.query(text, params);
  const duration = Date.now() - start;

  // Log duration only — never log query text or values to avoid leaking
  // sensitive medical data to log aggregators.
  if (process.env.NODE_ENV !== 'production' && process.env.DEBUG_SQL === 'true') {
    console.log(`[DB] query (${duration}ms) — ${params ? params.length : 0} params`);
  }

  return res;
}

module.exports = { query, pool };
