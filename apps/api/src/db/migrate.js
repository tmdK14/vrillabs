/**
 * Run all pending migrations in order.
 * Usage: node src/db/migrate.js
 */
require('dotenv').config();
const db = require('./index');

const migrations = [
  {
    name: '001_create_bloodwork_analyses',
    sql: `
      CREATE TABLE IF NOT EXISTS bloodwork_analyses (
        id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        submission_id   UUID NOT NULL REFERENCES bloodwork_submissions(id) ON DELETE CASCADE,
        discord_id      VARCHAR(20) NOT NULL,
        status          VARCHAR(20) NOT NULL DEFAULT 'processing',
        biomarkers      JSONB,
        insights        JSONB,
        peptide_stack   JSONB,
        overall_score   INTEGER,
        biological_age  INTEGER,
        error_message   TEXT,
        created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        completed_at    TIMESTAMP WITH TIME ZONE
      );

      CREATE INDEX IF NOT EXISTS idx_bloodwork_analyses_submission
        ON bloodwork_analyses(submission_id);

      CREATE INDEX IF NOT EXISTS idx_bloodwork_analyses_discord
        ON bloodwork_analyses(discord_id);
    `,
  },
];

async function runMigrations() {
  // Ensure migrations tracking table exists
  await db.query(`
    CREATE TABLE IF NOT EXISTS _migrations (
      name       VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `);

  for (const migration of migrations) {
    const { rows } = await db.query(
      'SELECT name FROM _migrations WHERE name = $1',
      [migration.name]
    );

    if (rows.length > 0) {
      console.log(`[migrate] Skipping ${migration.name} (already applied)`);
      continue;
    }

    console.log(`[migrate] Applying ${migration.name}...`);
    await db.query(migration.sql);
    await db.query('INSERT INTO _migrations (name) VALUES ($1)', [migration.name]);
    console.log(`[migrate] ✓ ${migration.name}`);
  }

  console.log('[migrate] All migrations complete.');
  process.exit(0);
}

runMigrations().catch((err) => {
  console.error('[migrate] Fatal error:', err.message);
  process.exit(1);
});
