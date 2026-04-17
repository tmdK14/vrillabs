/**
 * Run all pending migrations in order.
 * Usage: node src/db/migrate.js
 * Also exported as runMigrations() for use at app startup.
 */
require('dotenv').config();
const db = require('./index');

const migrations = [
  {
    name: '000_bloodwork_submissions',
    sql: `
      CREATE TABLE IF NOT EXISTS bloodwork_submissions (
        id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        discord_id             VARCHAR(20),
        email                  VARCHAR(255),
        file_url               TEXT NOT NULL,
        file_name              TEXT NOT NULL,
        peptide_stack_interest BOOLEAN NOT NULL DEFAULT FALSE,
        status                 VARCHAR(20) NOT NULL DEFAULT 'pending',
        created_at             TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        reviewed_at            TIMESTAMP WITH TIME ZONE
      );

      CREATE INDEX IF NOT EXISTS idx_bloodwork_submissions_discord
        ON bloodwork_submissions(discord_id);

      CREATE INDEX IF NOT EXISTS idx_bloodwork_submissions_email
        ON bloodwork_submissions(email);

      CREATE INDEX IF NOT EXISTS idx_bloodwork_submissions_status
        ON bloodwork_submissions(status);
    `,
  },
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
  {
    name: '002_email_login_support',
    sql: `
      CREATE TABLE IF NOT EXISTS email_verifications (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email      VARCHAR(255) NOT NULL,
        otp        VARCHAR(6)   NOT NULL,
        expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
        used       BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_email_verifications_email
        ON email_verifications(email);

      ALTER TABLE bloodwork_submissions
        ALTER COLUMN discord_id DROP NOT NULL;
      ALTER TABLE bloodwork_submissions
        ADD COLUMN IF NOT EXISTS email VARCHAR(255);

      ALTER TABLE bloodwork_analyses
        ALTER COLUMN discord_id DROP NOT NULL;
      ALTER TABLE bloodwork_analyses
        ADD COLUMN IF NOT EXISTS email VARCHAR(255);
    `,
  },
  {
    name: '003_biohacker_analyses',
    sql: `
      CREATE TABLE IF NOT EXISTS biohacker_analyses (
        id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        discord_id              VARCHAR(20),
        email                   VARCHAR(255),
        status                  VARCHAR(20) NOT NULL DEFAULT 'complete',
        result                  JSONB,
        input_file_path         TEXT,
        pdf_file_path           TEXT,
        patient_context         JSONB,
        health_score            INTEGER,
        biological_age_estimate INTEGER,
        created_at              TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        completed_at            TIMESTAMP WITH TIME ZONE
      );

      CREATE INDEX IF NOT EXISTS idx_biohacker_analyses_discord
        ON biohacker_analyses(discord_id);

      CREATE INDEX IF NOT EXISTS idx_biohacker_analyses_email
        ON biohacker_analyses(email);
    `,
  },
  {
    name: '004_biohacker_prior_analysis',
    sql: `
      ALTER TABLE biohacker_analyses
        ADD COLUMN IF NOT EXISTS prior_analysis_id UUID REFERENCES biohacker_analyses(id) ON DELETE SET NULL;

      CREATE INDEX IF NOT EXISTS idx_biohacker_analyses_prior
        ON biohacker_analyses(prior_analysis_id);
    `,
  },
  {
    name: '005_orders',
    sql: `
      CREATE TABLE IF NOT EXISTS orders (
        id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        discord_id    VARCHAR(20),
        email         VARCHAR(255),
        amount_usd    INTEGER NOT NULL DEFAULT 100,
        gateway       VARCHAR(20),
        status        VARCHAR(20) NOT NULL DEFAULT 'pending',
        gateway_ref   TEXT,
        created_at    TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        completed_at  TIMESTAMP WITH TIME ZONE
      );
      CREATE INDEX IF NOT EXISTS idx_orders_discord ON orders(discord_id);
      CREATE INDEX IF NOT EXISTS idx_orders_email   ON orders(email);
      CREATE INDEX IF NOT EXISTS idx_orders_status  ON orders(status);
    `,
  },
  {
    name: '006_crypto_payments',
    sql: `
      CREATE TABLE IF NOT EXISTS crypto_payments (
        id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        discord_id    TEXT,
        email         TEXT,
        chain         VARCHAR(10)  NOT NULL,
        token         VARCHAR(10)  NOT NULL,
        tx_hash       TEXT         NOT NULL UNIQUE,
        amount        NUMERIC      NOT NULL,
        amount_usd    NUMERIC      NOT NULL,
        status        VARCHAR(20)  NOT NULL DEFAULT 'confirmed',
        created_at    TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_crypto_payments_discord ON crypto_payments(discord_id);
      CREATE INDEX IF NOT EXISTS idx_crypto_payments_email   ON crypto_payments(email);
      CREATE INDEX IF NOT EXISTS idx_crypto_payments_tx      ON crypto_payments(tx_hash);
    `,
  },
  {
    name: '007_audit_logs',
    sql: `
      CREATE TABLE IF NOT EXISTS audit_logs (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        action     TEXT NOT NULL,
        actor      TEXT,
        details    JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_audit_logs_action
        ON audit_logs(action);

      CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
        ON audit_logs(created_at DESC);
    `,
  },
  {
    name: '008_waitlist',
    sql: `
      CREATE TABLE IF NOT EXISTS waitlist (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id    TEXT NOT NULL UNIQUE,
        email      TEXT,
        name       TEXT,
        note       TEXT,
        status     VARCHAR(20) NOT NULL DEFAULT 'pending',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_waitlist_status ON waitlist(status);
      CREATE INDEX IF NOT EXISTS idx_waitlist_email  ON waitlist(email);
    `,
  },
  {
    name: '009_waitlist_submission',
    sql: `
      ALTER TABLE waitlist
        ADD COLUMN IF NOT EXISTS submission_id UUID REFERENCES bloodwork_submissions(id) ON DELETE SET NULL;
    `,
  },
  {
    name: '010_waitlist_patient_context',
    sql: `
      ALTER TABLE waitlist
        ADD COLUMN IF NOT EXISTS age     SMALLINT,
        ADD COLUMN IF NOT EXISTS sex     VARCHAR(10),
        ADD COLUMN IF NOT EXISTS goals   TEXT[];
    `,
  },
  {
    name: '011_user_profiles',
    sql: `
      CREATE TABLE IF NOT EXISTS user_profiles (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_key   TEXT NOT NULL UNIQUE,
        email      VARCHAR(255),
        discord_id VARCHAR(20),
        age        SMALLINT,
        sex        VARCHAR(10),
        goals      TEXT[],
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_user_profiles_email     ON user_profiles(email);
      CREATE INDEX IF NOT EXISTS idx_user_profiles_discord   ON user_profiles(discord_id);
    `,
  },
  {
    name: '012_user_profiles_prior_peptides',
    sql: `
      ALTER TABLE user_profiles
        ADD COLUMN IF NOT EXISTS prior_peptides TEXT;
    `,
  },
];

const orderedMigrations = [...migrations].sort((a, b) => a.name.localeCompare(b.name));

async function runMigrations() {
  await db.query('CREATE EXTENSION IF NOT EXISTS pgcrypto');
  await db.query(`
    CREATE TABLE IF NOT EXISTS _migrations (
      name       VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `);

  for (const migration of orderedMigrations) {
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
    console.log(`[migrate] Applied ${migration.name}`);
  }

  console.log('[migrate] All migrations complete.');
}

module.exports = { runMigrations };

if (require.main === module) {
  runMigrations()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[migrate] Fatal error:', err.message);
      process.exit(1);
    });
}
