import fs from 'node:fs';
import path from 'node:path';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres, { type Sql } from 'postgres';
import * as schema from './schema.ts';

declare global {
  var _supabaseSqlClient: Sql | undefined;
  var _supabaseDbHealthy: boolean | undefined;
  var _supabaseDbLastError: string | null | undefined;
}

export const isTestEnvironment = (): boolean =>
  Boolean(
    process.env.VITEST ||
      process.env.NODE_TEST_CONTEXT ||
      process.env.NODE_ENV === 'test'
  );

export function getDatabaseConnectionString(): string {
  const raw =
    process.env.DATABASE_URL ||
    process.env.SUPABASE_DB_URL ||
    process.env.POSTGRES_URL ||
    '';
  return raw.trim();
}

export function isValidPostgresConnectionString(connStr: string): boolean {
  if (!connStr) return false;
  return /^postgres(?:ql)?:\/\/.+/i.test(connStr);
}

export const isSupabasePostgresConfigured = (): boolean =>
  !isTestEnvironment() && isValidPostgresConnectionString(getDatabaseConnectionString());

function shouldUseSsl(connStr: string): boolean {
  if (/[?&]sslmode=disable/i.test(connStr)) return false;
  if (/localhost|127\.0\.0\.1/i.test(connStr) && !/[?&]sslmode=require/i.test(connStr)) {
    return false;
  }
  return true;
}

export function getSqlClient(): Sql | null {
  const connStr = getDatabaseConnectionString();
  if (!isValidPostgresConnectionString(connStr)) return null;
  if (!global._supabaseSqlClient) {
    global._supabaseSqlClient = postgres(connStr, {
      // Required for Supabase Supavisor Transaction Pooler (port 6543)
      prepare: false,
      max: 8,
      idle_timeout: 20,
      connect_timeout: 15,
      ssl: shouldUseSsl(connStr) ? 'require' : false,
      onnotice: () => {},
    });
  }
  return global._supabaseSqlClient;
}

export function getDrizzleDb(): PostgresJsDatabase<typeof schema> | null {
  const client = getSqlClient();
  if (!client) return null;
  return drizzle(client, { schema });
}

export function getDatabaseHealthState(): {
  configured: boolean;
  healthy: boolean;
  lastError: string | null;
} {
  return {
    configured: isSupabasePostgresConfigured(),
    healthy: Boolean(global._supabaseDbHealthy),
    lastError: global._supabaseDbLastError ?? null,
  };
}

export function markDatabaseHealth(healthy: boolean, error?: unknown): void {
  global._supabaseDbHealthy = healthy;
  if (healthy) {
    global._supabaseDbLastError = null;
  } else if (error) {
    global._supabaseDbLastError = error instanceof Error ? error.message : String(error);
  }
}

export async function closeSqlClient(): Promise<void> {
  if (global._supabaseSqlClient) {
    try {
      await global._supabaseSqlClient.end({ timeout: 2 });
    } catch {
      // ignore close errors
    }
    global._supabaseSqlClient = undefined;
  }
}

const FALLBACK_BOOTSTRAP_SQL = `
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
CREATE INDEX IF NOT EXISTS idx_players_fishing_leaderboard ON players (fishing_score DESC, fish_caught DESC) WHERE is_testing_account = FALSE;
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
CREATE INDEX IF NOT EXISTS idx_announcements_public_order ON announcements (public_visible, sort_order);
CREATE TABLE IF NOT EXISTS app_state (
  key TEXT PRIMARY KEY,
  server_id TEXT NOT NULL DEFAULT 'official' CHECK (server_id = 'official'),
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

export async function ensureOfficialDatabaseSchema(): Promise<boolean> {
  if (!isSupabasePostgresConfigured()) return false;
  const sql = getSqlClient();
  if (!sql) return false;
  try {
    const migrationPath = path.resolve(
      process.cwd(),
      'supabase',
      'migrations',
      '0001_initial_schema.sql'
    );
    const ddl = fs.existsSync(migrationPath)
      ? fs.readFileSync(migrationPath, 'utf8')
      : FALLBACK_BOOTSTRAP_SQL;
    await sql.unsafe(ddl);
    markDatabaseHealth(true);
    return true;
  } catch (err) {
    markDatabaseHealth(false, err);
    console.warn('[Supabase Postgres] Schema bootstrap warning:', err instanceof Error ? err.message : err);
    return false;
  }
}
