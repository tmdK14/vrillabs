-- VRIL Bloodwork Submissions Schema
-- Run once against your PostgreSQL database

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

DO $$ BEGIN
  CREATE TYPE submission_status AS ENUM ('pending', 'approved', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS bloodwork_submissions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  discord_id   TEXT NOT NULL,
  file_url     TEXT NOT NULL,
  file_name    TEXT NOT NULL,
  status       submission_status NOT NULL DEFAULT 'pending',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at  TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_submissions_status      ON bloodwork_submissions (status);
CREATE INDEX IF NOT EXISTS idx_submissions_discord_id  ON bloodwork_submissions (discord_id);
CREATE INDEX IF NOT EXISTS idx_submissions_created_at  ON bloodwork_submissions (created_at DESC);

-- ── Audit log ─────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS audit_logs (
  id         BIGSERIAL   PRIMARY KEY,
  action     TEXT        NOT NULL,
  actor      TEXT,
  details    JSONB       NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_action     ON audit_logs (action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor      ON audit_logs (actor);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs (created_at DESC);

-- ── Migrations ────────────────────────────────────────────────────────────────

ALTER TABLE bloodwork_submissions
  ADD COLUMN IF NOT EXISTS peptide_stack_interest BOOLEAN NOT NULL DEFAULT FALSE;
