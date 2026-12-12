-- PixaByte Realms (Official Server) — Supabase PostgreSQL Initial Schema
-- Strict Official-Server tenancy (server_id = 'official') with Row Level Security enabled.
-- Private Hosted Servers remain on local host disk (Choice 1B); Offline Local Host uses IndexedDB.

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT
);

CREATE TABLE IF NOT EXISTS accounts (
  account_id TEXT PRIMARY KEY,
  server_id TEXT NOT NULL DEFAULT 'official' CHECK (server_id = 'official'),
  email TEXT NOT NULL,
  username TEXT NOT NULL,
  username_lower TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'player' CHECK (role IN ('player', 'admin')),
  supabase_auth_uid TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_accounts_email ON accounts (email);
CREATE INDEX IF NOT EXISTS idx_accounts_supabase_uid ON accounts (supabase_auth_uid) WHERE supabase_auth_uid IS NOT NULL;

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  server_id TEXT NOT NULL DEFAULT 'official' CHECK (server_id = 'official'),
  account_id TEXT NOT NULL REFERENCES accounts(account_id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sessions_account_id ON sessions (account_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at);

CREATE TABLE IF NOT EXISTS players (
  uid TEXT PRIMARY KEY,
  server_id TEXT NOT NULL DEFAULT 'official' CHECK (server_id = 'official'),
  email TEXT NOT NULL,
  username TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'player' CHECK (role IN ('player', 'admin')),
  gems INTEGER NOT NULL DEFAULT 0 CHECK (gems >= 0),
  xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
  level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
  fishing_score DOUBLE PRECISION NOT NULL DEFAULT 0,
  fish_caught INTEGER NOT NULL DEFAULT 0 CHECK (fish_caught >= 0),
  is_testing_account BOOLEAN NOT NULL DEFAULT FALSE,
  profile_data JSONB NOT NULL,
  snapshot_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_players_fishing_leaderboard
  ON players (fishing_score DESC, fish_caught DESC)
  WHERE is_testing_account = FALSE;

CREATE TABLE IF NOT EXISTS worlds (
  name TEXT PRIMARY KEY,
  server_id TEXT NOT NULL DEFAULT 'official' CHECK (server_id = 'official'),
  owner_uid TEXT REFERENCES players(uid) ON DELETE SET NULL,
  owner_name TEXT,
  revision INTEGER NOT NULL DEFAULT 1,
  width INTEGER NOT NULL DEFAULT 100,
  height INTEGER NOT NULL DEFAULT 60,
  world_kind TEXT NOT NULL DEFAULT 'standard',
  is_personal_realm BOOLEAN NOT NULL DEFAULT FALSE,
  public_access BOOLEAN NOT NULL DEFAULT TRUE,
  state_data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_worlds_owner_uid ON worlds (owner_uid) WHERE owner_uid IS NOT NULL;

CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  server_id TEXT NOT NULL DEFAULT 'official' CHECK (server_id = 'official'),
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('published', 'draft')),
  public_visible BOOLEAN NOT NULL DEFAULT FALSE,
  pinned BOOLEAN NOT NULL DEFAULT FALSE,
  front_page_featured BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  expires_at BIGINT,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_announcements_public_order
  ON announcements (public_visible, sort_order);

CREATE TABLE IF NOT EXISTS app_state (
  key TEXT PRIMARY KEY,
  server_id TEXT NOT NULL DEFAULT 'official' CHECK (server_id = 'official'),
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security on every application table.
-- Authoritative gameplay & account operations run strictly via the trusted Node.js server;
-- direct untrusted anon/authenticated PostgREST writes are blocked on all tables.
ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE worlds ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_state ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON schema_migrations FROM anon, authenticated;
REVOKE ALL ON accounts FROM anon, authenticated;
REVOKE ALL ON sessions FROM anon, authenticated;
REVOKE ALL ON players FROM anon, authenticated;
REVOKE ALL ON worlds FROM anon, authenticated;
REVOKE ALL ON announcements FROM anon, authenticated;
REVOKE ALL ON app_state FROM anon, authenticated;

-- Optional safe read-only policy for published announcements if queried via Data API
GRANT SELECT ON announcements TO anon, authenticated;
DROP POLICY IF EXISTS announcements_public_read ON announcements;
CREATE POLICY announcements_public_read
  ON announcements
  FOR SELECT
  TO anon, authenticated
  USING (public_visible = TRUE AND status = 'published' AND server_id = 'official');

INSERT INTO schema_migrations (version, notes)
VALUES ('0001_initial_schema', 'Initial PixaByte Realms Official Server schema on Supabase PostgreSQL')
ON CONFLICT (version) DO NOTHING;
