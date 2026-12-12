import { and, desc, eq, gt, inArray, isNull, or } from 'drizzle-orm';
import type { GameAnnouncement } from '../game/announcements.ts';
import type { WorldState } from '../game/worldGen.ts';
import {
  ensureOfficialDatabaseSchema,
  formatDatabaseError,
  getDrizzleDb,
  isSupabasePostgresConfigured,
  markDatabaseHealth,
} from './index.ts';
import {
  accounts,
  announcements,
  appState,
  players,
  sessions,
  worlds,
} from './schema.ts';

export { isSupabasePostgresConfigured };

export const DEFAULT_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface SqlAccountInput {
  accountId: string;
  email: string;
  username: string;
  usernameLower: string;
  passwordHash: string;
  role: 'player' | 'admin';
  supabaseAuthUid?: string;
  createdAt: number;
}

export interface SqlSessionInput {
  token: string;
  accountId: string;
  createdAt: number;
  expiresAt?: number;
}

export interface SqlPlayerSnapshotInput {
  uid: string;
  email: string;
  username: string;
  role: string;
  gems: number;
  xp: number;
  level: number;
  fishingScore?: number;
  fishCaught?: number;
  isTestingAccount?: boolean;
  profileData: Record<string, unknown>;
}

function toSafeJsonb<T>(input: T): Record<string, unknown> {
  try {
    return JSON.parse(JSON.stringify(input ?? {})) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function normalizeRole(role: string | undefined): 'player' | 'admin' {
  return role === 'admin' ? 'admin' : 'player';
}

function getPgErrorCode(err: unknown): string | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const obj = err as { code?: unknown; cause?: { code?: unknown } };
  if (typeof obj.code === 'string') return obj.code;
  if (obj.cause && typeof obj.cause.code === 'string') return obj.cause.code;
  return undefined;
}

const NON_RETRYABLE_PG_CODES = new Set([
  '23503', // foreign_key_violation
  '23505', // unique_violation
  '23514', // check_violation
  '22P02', // invalid_text_representation
  '28P01', // invalid_password
  '28000', // invalid_authorization_specification
  '3D000', // invalid_catalog_name
  '42501', // insufficient_privilege
  '42P01', // undefined_table
  'ENOTFOUND',
  'EAI_AGAIN',
  'ECONNREFUSED',
]);

async function withSqlRetry<T>(operation: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const result = await operation();
      markDatabaseHealth(true);
      return result;
    } catch (err) {
      lastError = err;
      const code = getPgErrorCode(err);
      if (code && NON_RETRYABLE_PG_CODES.has(code)) {
        markDatabaseHealth(false, err);
        throw err;
      }
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 350 * attempt));
      }
    }
  }
  markDatabaseHealth(false, lastError);
  throw lastError;
}

export async function getOrCreateUser(uid: string, email: string, username?: string) {
  const db = getDrizzleDb();
  if (!db) {
    throw new Error('Supabase Postgres is not configured.');
  }
  const safeName = (username || email.split('@')[0] || 'Explorer').slice(0, 32);
  try {
    const result = await withSqlRetry(() =>
      db
        .insert(players)
        .values({
          uid,
          serverId: 'official',
          email: (email || '').trim().toLowerCase(),
          username: safeName,
          role: 'player',
          gems: 0,
          xp: 0,
          level: 1,
          fishingScore: 0,
          fishCaught: 0,
          isTestingAccount: false,
          profileData: { id: uid, name: safeName, email: (email || '').trim().toLowerCase() },
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: players.uid,
          set: {
            email: (email || '').trim().toLowerCase(),
            ...(username ? { username: safeName } : {}),
            updatedAt: new Date(),
          },
        })
        .returning({
          uid: players.uid,
          username: players.username,
          role: players.role,
          level: players.level,
          xp: players.xp,
          fishingScore: players.fishingScore,
          fishCaught: players.fishCaught,
          createdAt: players.createdAt,
          updatedAt: players.updatedAt,
        })
    );
    return result[0];
  } catch (error) {
    console.warn('[Supabase Postgres] Player upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getUsers() {
  const db = getDrizzleDb();
  if (!db) return [];
  try {
    return await withSqlRetry(() =>
      db
        .select({
          uid: players.uid,
          username: players.username,
          role: players.role,
          level: players.level,
          xp: players.xp,
          fishingScore: players.fishingScore,
          fishCaught: players.fishCaught,
          createdAt: players.createdAt,
          updatedAt: players.updatedAt,
        })
        .from(players)
        .where(eq(players.isTestingAccount, false))
        .orderBy(desc(players.updatedAt))
    );
  } catch (error) {
    console.warn('[Supabase Postgres] Player list query failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getUserByUid(uid: string) {
  const db = getDrizzleDb();
  if (!db) return null;
  try {
    const rows = await withSqlRetry(() =>
      db
        .select({
          uid: players.uid,
          username: players.username,
          role: players.role,
          level: players.level,
          xp: players.xp,
          fishingScore: players.fishingScore,
          fishCaught: players.fishCaught,
          createdAt: players.createdAt,
          updatedAt: players.updatedAt,
        })
        .from(players)
        .where(eq(players.uid, uid))
        .limit(1)
    );
    return rows[0] ?? null;
  } catch (error) {
    console.warn('[Supabase Postgres] Player lookup failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function syncAccountToSql(cred: SqlAccountInput): Promise<void> {
  if (!(await ensureOfficialDatabaseSchema())) return;
  const db = getDrizzleDb();
  if (!db) return;
  try {
    await withSqlRetry(() =>
      db
        .insert(accounts)
        .values({
          accountId: cred.accountId,
          serverId: 'official',
          email: cred.email.trim().toLowerCase(),
          username: cred.username,
          usernameLower: cred.usernameLower.trim().toLowerCase(),
          passwordHash: cred.passwordHash,
          role: normalizeRole(cred.role),
          supabaseAuthUid: cred.supabaseAuthUid ?? null,
          createdAt: new Date(cred.createdAt || Date.now()),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: accounts.accountId,
          set: {
            email: cred.email.trim().toLowerCase(),
            username: cred.username,
            usernameLower: cred.usernameLower.trim().toLowerCase(),
            passwordHash: cred.passwordHash,
            role: normalizeRole(cred.role),
            supabaseAuthUid: cred.supabaseAuthUid ?? null,
            updatedAt: new Date(),
          },
        })
    );
  } catch (err) {
    console.warn('[Supabase Postgres] Account sync warning:', formatDatabaseError(err));
  }
}

export async function deleteAccountFromSql(accountId: string): Promise<boolean> {
  if (!isSupabasePostgresConfigured()) return false;
  const db = getDrizzleDb();
  if (!db) return false;
  const cleanId = String(accountId ?? '').trim();
  if (!cleanId) return false;
  try {
    await withSqlRetry(() => db.delete(accounts).where(eq(accounts.accountId, cleanId)));
    return true;
  } catch {
    return false;
  }
}

export async function syncSessionToSql(session: SqlSessionInput): Promise<void> {
  if (!(await ensureOfficialDatabaseSchema())) return;
  const db = getDrizzleDb();
  if (!db) return;
  const createdAtMs = session.createdAt || Date.now();
  const expiresAtMs = session.expiresAt ?? createdAtMs + DEFAULT_SESSION_TTL_MS;
  try {
    await withSqlRetry(() =>
      db
        .insert(sessions)
        .values({
          token: session.token,
          serverId: 'official',
          accountId: session.accountId,
          expiresAt: new Date(expiresAtMs),
          revokedAt: null,
          createdAt: new Date(createdAtMs),
        })
        .onConflictDoUpdate({
          target: sessions.token,
          set: {
            expiresAt: new Date(expiresAtMs),
            revokedAt: null,
          },
        })
    );
  } catch (err) {
    if (getPgErrorCode(err) !== '23503') {
      console.warn('[Supabase Postgres] Session sync warning:', formatDatabaseError(err));
    }
  }
}

export async function revokeSessionInSql(token: string): Promise<void> {
  if (!isSupabasePostgresConfigured()) return;
  const db = getDrizzleDb();
  if (!db) return;
  const cleanToken = String(token ?? '').trim();
  if (!cleanToken) return;
  try {
    await withSqlRetry(() =>
      db
        .update(sessions)
        .set({ revokedAt: new Date() })
        .where(eq(sessions.token, cleanToken))
    );
  } catch {
    // best-effort session revocation
  }
}

export async function revokeAccountSessionsInSql(accountId: string): Promise<void> {
  if (!isSupabasePostgresConfigured()) return;
  const db = getDrizzleDb();
  if (!db) return;
  const cleanId = String(accountId ?? '').trim();
  if (!cleanId) return;
  try {
    await withSqlRetry(() =>
      db
        .update(sessions)
        .set({ revokedAt: new Date() })
        .where(and(eq(sessions.accountId, cleanId), isNull(sessions.revokedAt)))
    );
  } catch {
    // best-effort revocation
  }
}

export async function syncPlayerSnapshotToSql(input: SqlPlayerSnapshotInput): Promise<void> {
  if (!(await ensureOfficialDatabaseSchema())) return;
  const db = getDrizzleDb();
  if (!db) return;
  const safeProfile = toSafeJsonb(input.profileData);
  const profileStats =
    safeProfile.stats && typeof safeProfile.stats === 'object'
      ? (safeProfile.stats as Record<string, unknown>)
      : undefined;
  const safeGems = Math.max(0, Math.round(Number(input.gems) || 0));
  const safeXp = Math.max(0, Math.round(Number(input.xp) || 0));
  const safeLevel = Math.max(1, Math.round(Number(input.level) || 1));
  const safeFishingScore = Math.max(
    0,
    Number(input.fishingScore ?? safeProfile.fishingScore ?? 0) || 0
  );
  const safeFishCaught = Math.max(
    0,
    Math.floor(Number(input.fishCaught ?? profileStats?.fishCaught ?? 0) || 0)
  );
  const safeIsTesting = Boolean(input.isTestingAccount ?? safeProfile.isTestingAccount ?? false);
  const safeRole = normalizeRole(input.role);
  const safeEmail = (input.email || '').trim().toLowerCase();

  try {
    await withSqlRetry(() =>
      db
        .insert(players)
        .values({
          uid: input.uid,
          serverId: 'official',
          email: safeEmail,
          username: input.username,
          role: safeRole,
          gems: safeGems,
          xp: safeXp,
          level: safeLevel,
          fishingScore: safeFishingScore,
          fishCaught: safeFishCaught,
          isTestingAccount: safeIsTesting,
          profileData: safeProfile,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: players.uid,
          set: {
            email: safeEmail,
            username: input.username,
            role: safeRole,
            gems: safeGems,
            xp: safeXp,
            level: safeLevel,
            fishingScore: safeFishingScore,
            fishCaught: safeFishCaught,
            isTestingAccount: safeIsTesting,
            profileData: safeProfile,
            updatedAt: new Date(),
          },
        })
    );
  } catch (err) {
    console.warn('[Supabase Postgres] Player snapshot sync warning:', formatDatabaseError(err));
  }
}

export async function syncWorldSnapshotToSql(state: WorldState): Promise<void> {
  if (!(await ensureOfficialDatabaseSchema())) return;
  const db = getDrizzleDb();
  if (!db) return;
  const safeName = String(state.name ?? '').trim().toUpperCase();
  if (!safeName) return;
  const safeState = toSafeJsonb(state);
  const safeRevision = Math.max(1, Math.round(Number(state.revision) || 1));
  const safeWidth = Math.max(1, Math.round(Number(state.width) || 100));
  const safeHeight = Math.max(1, Math.round(Number(state.height) || 60));
  const ownerUid = state.worldLock?.ownerId ? String(state.worldLock.ownerId) : null;
  const ownerName = state.worldLock?.ownerName ?? null;
  const worldKind = state.worldKind ?? 'standard';
  const isPersonalRealm = Boolean(state.isPersonalRealm);
  const publicAccess = state.worldLock ? state.worldLock.publicAccess !== false : true;

  const upsertWorld = (resolvedOwnerUid: string | null) =>
    withSqlRetry(() =>
      db
        .insert(worlds)
        .values({
          name: safeName,
          serverId: 'official',
          ownerUid: resolvedOwnerUid,
          ownerName,
          revision: safeRevision,
          width: safeWidth,
          height: safeHeight,
          worldKind,
          isPersonalRealm,
          publicAccess,
          stateData: safeState,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: worlds.name,
          set: {
            ownerUid: resolvedOwnerUid,
            ownerName,
            revision: safeRevision,
            width: safeWidth,
            height: safeHeight,
            worldKind,
            isPersonalRealm,
            publicAccess,
            stateData: safeState,
            updatedAt: new Date(),
          },
        })
    );

  try {
    await upsertWorld(ownerUid);
  } catch (err) {
    // Owner player row may not have flushed yet; retry without FK reference rather than dropping world state.
    if (ownerUid && getPgErrorCode(err) === '23503') {
      try {
        await upsertWorld(null);
        return;
      } catch (retryErr) {
        console.warn('[Supabase Postgres] World snapshot retry warning:', formatDatabaseError(retryErr));
        return;
      }
    }
    console.warn('[Supabase Postgres] World snapshot sync warning:', formatDatabaseError(err));
  }
}

export async function syncAnnouncementsToSql(
  items: readonly GameAnnouncement[],
  deletedId?: string
): Promise<void> {
  if (!(await ensureOfficialDatabaseSchema())) return;
  const db = getDrizzleDb();
  if (!db) return;

  try {
    const cleanDeletedId = String(deletedId ?? '').trim();
    if (cleanDeletedId) {
      await withSqlRetry(() => db.delete(announcements).where(eq(announcements.id, cleanDeletedId)));
    }

    for (const item of items) {
      if (!item?.id || typeof item.id !== 'string') continue;
      const status = item.status === 'draft' ? 'draft' : 'published';
      const expiresAtNum =
        typeof item.expiresAt === 'number' && Number.isFinite(item.expiresAt)
          ? Math.floor(item.expiresAt)
          : null;
      const publicVisible =
        status === 'published' && (expiresAtNum === null || expiresAtNum > Date.now());
      const payload = toSafeJsonb(item);

      await withSqlRetry(() =>
        db
          .insert(announcements)
          .values({
            id: item.id,
            serverId: 'official',
            title: String(item.title ?? '').slice(0, 200),
            category: String(item.category ?? 'news').slice(0, 64),
            status,
            publicVisible,
            pinned: Boolean(item.pinned),
            frontPageFeatured: Boolean(item.frontPageFeatured),
            sortOrder: Math.max(0, Math.floor(Number(item.sortOrder ?? 0))),
            expiresAt: expiresAtNum,
            payload,
            updatedAt: new Date(Number(item.updatedAt) || Date.now()),
          })
          .onConflictDoUpdate({
            target: announcements.id,
            set: {
              title: String(item.title ?? '').slice(0, 200),
              category: String(item.category ?? 'news').slice(0, 64),
              status,
              publicVisible,
              pinned: Boolean(item.pinned),
              frontPageFeatured: Boolean(item.frontPageFeatured),
              sortOrder: Math.max(0, Math.floor(Number(item.sortOrder ?? 0))),
              expiresAt: expiresAtNum,
              payload,
              updatedAt: new Date(Number(item.updatedAt) || Date.now()),
            },
          })
      );
    }
  } catch (err) {
    console.warn('[Supabase Postgres] Announcements sync warning:', formatDatabaseError(err));
  }
}

const pendingAppStateChains = new Map<string, Promise<void>>();

export async function syncAppStateToSql(key: string, value: Record<string, unknown>): Promise<void> {
  if (!(await ensureOfficialDatabaseSchema())) return;
  const db = getDrizzleDb();
  if (!db) return;
  const safeKey = String(key ?? '').trim();
  if (!safeKey) return;
  const safeValue = toSafeJsonb(value);

  const prev = pendingAppStateChains.get(safeKey) ?? Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(async () => {
      try {
        await withSqlRetry(() =>
          db
            .insert(appState)
            .values({
              key: safeKey,
              serverId: 'official',
              value: safeValue,
              updatedAt: new Date(),
            })
            .onConflictDoUpdate({
              target: appState.key,
              set: {
                value: safeValue,
                updatedAt: new Date(),
              },
            })
        );
        if (safeKey === 'announcements' && Array.isArray(safeValue.items)) {
          const deletedId =
            typeof safeValue.deletedId === 'string' ? safeValue.deletedId : undefined;
          await syncAnnouncementsToSql(safeValue.items as GameAnnouncement[], deletedId);
        }
      } catch (err) {
        console.warn('[Supabase Postgres] app_state sync warning:', formatDatabaseError(err));
      }
    });

  pendingAppStateChains.set(safeKey, next);
  await next;
}

export async function loadAllSnapshotsFromSql(): Promise<{
  accounts: SqlAccountInput[];
  sessions: SqlSessionInput[];
  userProfiles: Array<{ uid: string; profileData: Record<string, unknown> }>;
  worldStates: WorldState[];
  announcementRows: GameAnnouncement[];
  appStates: Record<string, Record<string, unknown>>;
}> {
  if (!(await ensureOfficialDatabaseSchema())) {
    return {
      accounts: [],
      sessions: [],
      userProfiles: [],
      worldStates: [],
      announcementRows: [],
      appStates: {},
    };
  }
  const db = getDrizzleDb();
  if (!db) {
    return {
      accounts: [],
      sessions: [],
      userProfiles: [],
      worldStates: [],
      announcementRows: [],
      appStates: {},
    };
  }

  try {
    const [accountRows, sessionRows, playerRows, worldRows, annRows, stateRows] = await withSqlRetry(
      () =>
        Promise.all([
          db.select().from(accounts),
          db
            .select()
            .from(sessions)
            .where(and(isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date()))),
          db.select().from(players),
          db.select().from(worlds),
          db.select().from(announcements),
          db.select().from(appState),
        ])
    );

    const parsedAccounts: SqlAccountInput[] = accountRows.map((row) => ({
      accountId: row.accountId,
      email: row.email,
      username: row.username,
      usernameLower: row.usernameLower,
      passwordHash: row.passwordHash,
      role: normalizeRole(row.role),
      supabaseAuthUid: row.supabaseAuthUid ?? undefined,
      createdAt: row.createdAt ? row.createdAt.getTime() : Date.now(),
    }));

    const parsedSessions: SqlSessionInput[] = sessionRows.map((row) => ({
      token: row.token,
      accountId: row.accountId,
      createdAt: row.createdAt ? row.createdAt.getTime() : Date.now(),
      expiresAt: row.expiresAt ? row.expiresAt.getTime() : undefined,
    }));

    const userProfiles: Array<{ uid: string; profileData: Record<string, unknown> }> = [];
    for (const row of playerRows) {
      if (row.profileData && typeof row.profileData === 'object') {
        userProfiles.push({
          uid: row.uid,
          profileData: row.profileData as Record<string, unknown>,
        });
      }
    }

    const worldStates: WorldState[] = [];
    for (const row of worldRows) {
      if (row.stateData && typeof row.stateData === 'object') {
        worldStates.push(row.stateData as unknown as WorldState);
      }
    }

    const announcementRows: GameAnnouncement[] = [];
    for (const row of annRows) {
      if (row.payload && typeof row.payload === 'object') {
        announcementRows.push(row.payload as unknown as GameAnnouncement);
      }
    }

    const appStates: Record<string, Record<string, unknown>> = {};
    for (const row of stateRows) {
      if (row.value && typeof row.value === 'object') {
        appStates[row.key] = row.value as Record<string, unknown>;
      }
    }

    return {
      accounts: parsedAccounts,
      sessions: parsedSessions,
      userProfiles,
      worldStates,
      announcementRows,
      appStates,
    };
  } catch (err) {
    console.warn('[Supabase Postgres] Initial hydration warning:', formatDatabaseError(err));
    return {
      accounts: [],
      sessions: [],
      userProfiles: [],
      worldStates: [],
      announcementRows: [],
      appStates: {},
    };
  }
}

export async function getFishingLeaderboardFromSql(limit = 100): Promise<
  Array<{
    uid: string;
    playerName: string;
    fishingScore: number;
    fishCaught: number;
    updatedAt: number;
  }>
> {
  if (!isSupabasePostgresConfigured()) return [];
  const db = getDrizzleDb();
  if (!db) return [];
  const safeLimit = Math.max(1, Math.min(200, Math.floor(Number(limit) || 100)));
  try {
    const rows = await withSqlRetry(() =>
      db
        .select({
          uid: players.uid,
          username: players.username,
          fishingScore: players.fishingScore,
          fishCaught: players.fishCaught,
          updatedAt: players.updatedAt,
        })
        .from(players)
        .where(
          and(
            eq(players.isTestingAccount, false),
            or(gt(players.fishCaught, 0), gt(players.fishingScore, 0))
          )
        )
        .orderBy(desc(players.fishingScore), desc(players.fishCaught))
        .limit(safeLimit)
    );
    return rows.map((r) => ({
      uid: r.uid,
      playerName: (r.username || 'Explorer').slice(0, 32),
      fishingScore: Number(r.fishingScore) || 0,
      fishCaught: Math.max(0, Math.floor(Number(r.fishCaught) || 0)),
      updatedAt: r.updatedAt ? r.updatedAt.getTime() : Date.now(),
    }));
  } catch {
    return [];
  }
}

export async function deletePlayerSnapshotFromSql(uid: string): Promise<boolean> {
  if (!isSupabasePostgresConfigured()) return false;
  const db = getDrizzleDb();
  if (!db) return false;
  const cleanUid = String(uid ?? '').trim();
  if (!cleanUid) return false;
  try {
    await withSqlRetry(() => db.delete(players).where(eq(players.uid, cleanUid)));
    return true;
  } catch {
    return false;
  }
}

export async function deleteWorldSnapshotFromSql(worldName: string): Promise<boolean> {
  if (!isSupabasePostgresConfigured()) return false;
  const db = getDrizzleDb();
  if (!db) return false;
  const cleanName = String(worldName ?? '').trim().toUpperCase();
  if (!cleanName) return false;
  try {
    await withSqlRetry(() => db.delete(worlds).where(eq(worlds.name, cleanName)));
    return true;
  } catch {
    return false;
  }
}

export async function deleteTestingSnapshotsFromSql(
  uids: string[],
  worldNames: string[]
): Promise<{ deletedUsers: number; deletedWorlds: number }> {
  if (!isSupabasePostgresConfigured()) {
    return { deletedUsers: 0, deletedWorlds: 0 };
  }
  const db = getDrizzleDb();
  if (!db) {
    return { deletedUsers: 0, deletedWorlds: 0 };
  }

  const uniqueUids = Array.from(
    new Set(uids.map((id) => String(id ?? '').trim()).filter(Boolean))
  );
  const uniqueWorlds = Array.from(
    new Set(worldNames.map((w) => String(w ?? '').trim().toUpperCase()).filter(Boolean))
  );

  let deletedUsers = 0;
  let deletedWorlds = 0;
  const CHUNK_SIZE = 100;

  for (let i = 0; i < uniqueUids.length; i += CHUNK_SIZE) {
    const chunk = uniqueUids.slice(i, i + CHUNK_SIZE);
    try {
      const removed = await withSqlRetry(() =>
        db.delete(players).where(inArray(players.uid, chunk)).returning({ uid: players.uid })
      );
      await withSqlRetry(() =>
        db.delete(accounts).where(inArray(accounts.accountId, chunk))
      ).catch(() => {});
      deletedUsers += removed.length;
    } catch {
      // Best-effort chunk deletion
    }
  }

  for (let i = 0; i < uniqueWorlds.length; i += CHUNK_SIZE) {
    const chunk = uniqueWorlds.slice(i, i + CHUNK_SIZE);
    try {
      const removed = await withSqlRetry(() =>
        db.delete(worlds).where(inArray(worlds.name, chunk)).returning({ name: worlds.name })
      );
      deletedWorlds += removed.length;
    } catch {
      // Best-effort chunk deletion
    }
  }

  return { deletedUsers, deletedWorlds };
}
