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
