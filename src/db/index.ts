import fs from 'node:fs';
import path from 'node:path';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres, { type Sql } from 'postgres';
import * as schema from './schema.ts';

declare global {
  var _supabaseSqlClient: Sql | undefined;
  var _supabaseDbHealthy: boolean | undefined;
  var _supabaseDbLastError: string | null | undefined;
  var _supabaseSchemaReady: boolean | undefined;
  var _supabaseSchemaInFlight: Promise<boolean> | undefined;
  var _supabaseFatalConfigError: boolean | undefined;
}

export const isTestEnvironment = (): boolean =>
  Boolean(
    process.env.VITEST ||
      process.env.NODE_TEST_CONTEXT ||
      process.env.NODE_ENV === 'test'
  );

function stripOuterQuotes(value: string): string {
  const trimmed = String(value ?? '').trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

const POSTGRES_URI_PARTS_RE =
  /^(postgres(?:ql)?:\/\/)([^:@/?#\s]+):([\s\S]+)@((?:[A-Za-z0-9.-]+|\[[0-9A-Fa-f:.]+\])(?::\d+)?(?:[/?][^\s@]*)?)$/i;

export function normalizePostgresConnectionString(rawConnStr: string): string {
  const trimmed = stripOuterQuotes(rawConnStr);
  if (!trimmed) return '';

  // Match scheme://username:password@host[:port][/db[?query]]
  // Greedy password capture splits at the final '@' before a valid host authority,
  // safely handling unencoded '/', '?', '#', ':', '[', ']', or '@' in database passwords.
  const match = trimmed.match(POSTGRES_URI_PARTS_RE);
  if (!match) return trimmed;

  const [, scheme, rawUser, rawPassword, hostAndRest] = match;
  // Only percent-encode if the password contains unencoded reserved URI/whitespace characters.
  if (/[/:?@#[\]\\{}|^`\s]/.test(rawPassword)) {
    const safeUser = /%[0-9A-Fa-f]{2}/.test(rawUser) ? rawUser : encodeURIComponent(rawUser);
    return `${scheme}${safeUser}:${encodeURIComponent(rawPassword)}@${hostAndRest}`;
  }
  return trimmed;
}

export function extractPostgresPasswordCandidates(rawConnStr: string): string[] {
  const trimmed = stripOuterQuotes(rawConnStr);
  const match = trimmed.match(POSTGRES_URI_PARTS_RE);
  if (!match) return [];
  const rawPassword = match[3];
  const candidates: string[] = [];
  const pushUnique = (val: string) => {
    if (val && !candidates.includes(val)) {
      candidates.push(val);
    }
  };

  pushUnique(rawPassword);
  if (/%[0-9A-Fa-f]{2}/.test(rawPassword)) {
    try {
      pushUnique(decodeURIComponent(rawPassword));
    } catch {
      // ignore invalid percent sequences
    }
  }
  // Common Supabase copy-paste mistake: replacing YOUR-PASSWORD inside [YOUR-PASSWORD]
  // while leaving the literal square brackets around the password.
  for (const base of [...candidates]) {
    if (base.length > 2 && base.startsWith('[') && base.endsWith(']')) {
      pushUnique(base.slice(1, -1));
    }
  }
  return candidates;
}

function getRawDatabaseConnectionString(): string {
  return stripOuterQuotes(
    process.env.DATABASE_URL ||
      process.env.SUPABASE_DB_URL ||
      process.env.POSTGRES_URL ||
      ''
  );
}

export function getDatabaseConnectionString(): string {
  return normalizePostgresConnectionString(getRawDatabaseConnectionString());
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

function createSqlClientInstance(connStr: string, passwordOverride?: string): Sql {
  return postgres(connStr, {
    ...(passwordOverride !== undefined ? { password: passwordOverride } : {}),
    // Required for Supabase Supavisor Transaction Pooler (port 6543)
    prepare: false,
    max: 8,
    idle_timeout: 20,
    connect_timeout: 15,
    ssl: shouldUseSsl(connStr) ? 'require' : false,
    onnotice: () => {},
  });
}

export function getSqlClient(): Sql | null {
  const connStr = getDatabaseConnectionString();
  if (!isValidPostgresConnectionString(connStr)) return null;
  if (!global._supabaseSqlClient) {
    global._supabaseSqlClient = createSqlClientInstance(connStr);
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

function redactDatabaseSecrets(text: string): string {
  return text
    .replace(/(postgres(?:ql)?:\/\/)([^:@\s]+):([^@\s]+)@/gi, '$1$2:***@')
    .replace(/(ENOTFOUND\s+postgres(?:\.[a-z0-9_-]+)?):[^\s]+/gi, '$1:***(check DATABASE_URL password encoding)');
}

export function formatDatabaseError(error: unknown): string {
  if (!error) return 'Unknown database error';
  const visited = new Set<unknown>();
  const parts: string[] = [];
  let curr: unknown = error;
  while (curr && typeof curr === 'object' && !visited.has(curr)) {
    visited.add(curr);
    const obj = curr as { code?: unknown; message?: unknown; detail?: unknown; cause?: unknown };
    const code = typeof obj.code === 'string' && obj.code ? `[${obj.code}] ` : '';
    const msg = typeof obj.message === 'string' ? obj.message.split('\n')[0] : '';
    const detail = typeof obj.detail === 'string' && obj.detail ? ` (${obj.detail})` : '';
    if (msg) {
      parts.push(redactDatabaseSecrets(`${code}${msg}${detail}`));
    } else if (code) {
      parts.push(code.trim());
    }
    curr = obj.cause;
  }
  if (parts.length === 0) {
    return redactDatabaseSecrets(error instanceof Error ? error.message : String(error));
  }
  // Prefer the deepest Postgres driver cause first so Drizzle's "Failed query: ..." does not mask the root error.
  if (parts.length > 1) {
    return `${parts[parts.length - 1]} — ${parts[0].slice(0, 180)}`;
  }
  return parts[0];
}

export function markDatabaseHealth(healthy: boolean, error?: unknown): void {
  global._supabaseDbHealthy = healthy;
  if (healthy) {
    global._supabaseDbLastError = null;
  } else if (error) {
    global._supabaseDbLastError = formatDatabaseError(error);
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
  global._supabaseSchemaReady = undefined;
  global._supabaseSchemaInFlight = undefined;
  global._supabaseFatalConfigError = undefined;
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

const FATAL_BOOTSTRAP_CODES = new Set(['28P01', '28000', '3D000', 'ENOTFOUND']);

function extractErrorCode(err: unknown): string | undefined {
  let curr: unknown = err;
  const seen = new Set<unknown>();
  while (curr && typeof curr === 'object' && !seen.has(curr)) {
    seen.add(curr);
    const obj = curr as { code?: unknown; cause?: unknown };
    if (typeof obj.code === 'string' && obj.code) return obj.code;
    curr = obj.cause;
  }
  return undefined;
}

export async function ensureOfficialDatabaseSchema(): Promise<boolean> {
  if (!isSupabasePostgresConfigured()) return false;
  if (global._supabaseSchemaReady) return true;
  if (global._supabaseFatalConfigError) return false;
  if (global._supabaseSchemaInFlight) return global._supabaseSchemaInFlight;

  const sql = getSqlClient();
  if (!sql) return false;

  global._supabaseSchemaInFlight = (async () => {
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
      try {
        await sql.unsafe(ddl);
      } catch (migrationErr) {
        // If role grants/RLS statements fail under restricted DB roles, ensure core tables still exist.
        if (ddl !== FALLBACK_BOOTSTRAP_SQL) {
          await sql.unsafe(FALLBACK_BOOTSTRAP_SQL);
        } else {
          throw migrationErr;
        }
      }
      global._supabaseSchemaReady = true;
      global._supabaseFatalConfigError = false;
      markDatabaseHealth(true);
      return true;
    } catch (err) {
      const code = extractErrorCode(err);
      if (code && FATAL_BOOTSTRAP_CODES.has(code)) {
        global._supabaseFatalConfigError = true;
      }
      markDatabaseHealth(false, err);
      console.warn('[Supabase Postgres] Schema bootstrap warning:', formatDatabaseError(err));
      return false;
    } finally {
      global._supabaseSchemaInFlight = undefined;
    }
  })();

  return global._supabaseSchemaInFlight;
}
