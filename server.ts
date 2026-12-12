import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { HostedServerManager } from './server/hostedServers.ts';
import { createServerRuntime, type ServerRuntime } from './server/runtime.ts';
import { AuthoritativeWorldStore, getDefaultDataRootDir } from './server/worldStore.ts';
import {
  closeSqlClient,
  ensureOfficialDatabaseSchema,
  getDatabaseHealthState,
  isSupabasePostgresConfigured,
} from './src/db/index.ts';
import { getFishingLeaderboardFromSql, getUsers } from './src/db/users.ts';
import { APP_VERSION, type HostedAccessMode } from './src/game/version.ts';
import {
  isSupabaseAdminConfigured,
  verifySupabaseAccessToken,
} from './src/lib/supabaseAdmin.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

export async function createPixaByteServer(options?: {
  disableVite?: boolean;
  rootDataDir?: string;
}) {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use(express.text({ type: 'text/plain', limit: '64kb' }));

  const rootDataDir = options?.rootDataDir ?? getDefaultDataRootDir();
  const isTestRuntime = Boolean(
    process.env.VITEST || process.env.NODE_TEST_CONTEXT || process.env.NODE_ENV === 'test'
  );

  const officialStore = new AuthoritativeWorldStore({
    serverId: 'official',
    dataDir: rootDataDir,
    enableDatabaseSync: !options?.disableVite && !isTestRuntime,
    seedDefaultAccounts: true,
  });

  if (!isTestRuntime && officialStore.isSqlSyncEnabled()) {
    try {
      await ensureOfficialDatabaseSchema();
    } catch (err) {
      console.warn('Supabase schema bootstrap warning on startup:', err);
    }
    try {
      await officialStore.hydrateFromDatabase();
    } catch (err) {
      console.warn('Database hydration skipped on startup:', err);
    }
    try {
      await officialStore.runHomeworldV2Migration();
    } catch (err) {
      console.warn('Homeworld v2 migration warning on startup:', err);
    }
  }

  const hostedManager = new HostedServerManager(rootDataDir);
  const wsSessionSecret = process.env.WS_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

  const runtimes = new Map<string, ServerRuntime>();
  const officialRuntime = createServerRuntime({
    serverId: 'official',
    store: officialStore,
    hostedManager,
    wsSessionSecret,
  });
  runtimes.set('official', officialRuntime);

  function getRuntimeForServerId(rawServerId: string | undefined): ServerRuntime | null {
    const clean = String(rawServerId ?? 'official').trim().toLowerCase() || 'official';
    if (clean === 'official') return officialRuntime;
    const existing = runtimes.get(clean);
    if (existing) return existing;
    const hostedStore = hostedManager.getOrLoadServerStore(clean);
    if (!hostedStore) return null;
    const runtime = createServerRuntime({
      serverId: clean,
      store: hostedStore,
      hostedManager,
      wsSessionSecret,
    });
    runtimes.set(clean, runtime);
    return runtime;
  }

  function resolveRequestServerId(req: express.Request): string {
    const headerId = req.header('x-server-id');
    const queryId = typeof req.query.serverId === 'string' ? req.query.serverId : undefined;
    const bodyId =
      req.body && typeof req.body === 'object' && typeof (req.body as Record<string, unknown>).serverId === 'string'
        ? ((req.body as Record<string, unknown>).serverId as string)
        : undefined;
    const raw = headerId || queryId || bodyId || 'official';
    return String(raw).trim().toLowerCase() || 'official';
  }

  function resolveRuntime(req: express.Request, res: express.Response): ServerRuntime | null {
    const serverId = resolveRequestServerId(req);
    const runtime = getRuntimeForServerId(serverId);
    if (!runtime) {
      res.status(404).json({ ok: false, message: 'Private hosted server not found.' });
      return null;
    }
    return runtime;
  }

  function extractBearerToken(req: express.Request): string | undefined {
    const auth = req.headers.authorization;
    if (auth && auth.startsWith('Bearer ')) {
      return auth.slice(7).trim();
    }
    return undefined;
  }

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Surrogate-Control', 'no-store');
    next();
  });

  const authRateBuckets = new Map<string, { count: number; resetAt: number }>();
  const checkAuthRateLimit = (
    req: express.Request,
    res: express.Response,
    bucketPrefix: string,
    maxPerMinute = 40
  ): boolean => {
    if (isTestRuntime) return true;
    const now = Date.now();
    const clientIp =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0]
        : req.ip) || 'unknown';
    const key = `${bucketPrefix}:${clientIp.trim()}`;
    const existing = authRateBuckets.get(key);
    if (!existing || existing.resetAt <= now) {
      authRateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
      if (authRateBuckets.size > 1000) {
        for (const [k, v] of authRateBuckets) {
          if (v.resetAt <= now) authRateBuckets.delete(k);
        }
      }
      return true;
    }
    existing.count += 1;
    if (existing.count > maxPerMinute) {
      res.status(429).json({
        ok: false,
        message: 'Too many requests. Please wait a moment before trying again.',
      });
      return false;
    }
    return true;
  };

  app.get('/api/health', (_req, res) => {
    let bundle = isProd ? 'unknown' : 'vite-dev';
    if (isProd) {
      try {
        const html = fs.readFileSync(path.resolve(process.cwd(), 'dist', 'index.html'), 'utf8');
        const match = html.match(/\/assets\/index-([a-zA-Z0-9_-]+)\.js/);
        if (match) bundle = match[1];
      } catch {
        bundle = 'missing-dist';
      }
    }
    res.json({
      ok: true,
      mode: isProd ? 'production' : 'development',
      bundle,
      version: APP_VERSION,
      worlds: officialStore.listWorlds().length,
      hostedServers: hostedManager.getAllServerRecords().length,
      db: getDatabaseHealthState(),
      supabaseAuthConfigured: isSupabaseAdminConfigured(),
    });
  });

  // --- Hosted Server Discovery, Resolution, Creation & Management ---

  app.get('/api/servers/public', (_req, res) => {
    const servers = hostedManager.listPublicServers((sid) => {
      return runtimes.get(sid)?.getOnlinePlayerIds().size ?? 0;
    });
    res.json({ ok: true, servers, version: APP_VERSION });
  });

  app.post('/api/servers/resolve', (req, res) => {
    if (!checkAuthRateLimit(req, res, 'resolve', 60)) return;
    const { query, password } = req.body ?? {};
    const resolved = hostedManager.resolveServer(
      { query: String(query ?? ''), password: typeof password === 'string' ? password : undefined },
      (sid) => runtimes.get(sid)?.getOnlinePlayerIds().size ?? 0
    );
    if (!resolved.ok) {
      res.status(resolved.status).json({ ok: false, message: resolved.message });
      return;
    }
    res.json({
      ok: true,
      server: resolved.server,
      requiresPassword: resolved.requiresPassword,
      authorized: resolved.authorized,
    });
  });

  app.post('/api/servers/create', (req, res) => {
    if (!checkAuthRateLimit(req, res, 'create_server', 20)) return;
    const {
      serverName,
      accessMode,
      roomPassword,
      maxPlayers,
      motd,
      ownerUsername,
      ownerPassword,
      ownerEmail,
    } = req.body ?? {};
    const created = hostedManager.createHostedServer({
      serverName: String(serverName ?? ''),
      accessMode: accessMode as HostedAccessMode,
      roomPassword: typeof roomPassword === 'string' ? roomPassword : undefined,
      maxPlayers: typeof maxPlayers === 'number' ? maxPlayers : Number(maxPlayers),
      motd: typeof motd === 'string' ? motd : undefined,
      ownerUsername: String(ownerUsername ?? ''),
      ownerPassword: String(ownerPassword ?? ''),
      ownerEmail: typeof ownerEmail === 'string' ? ownerEmail : undefined,
    });
    if (!created.ok) {
      res.status(400).json({ ok: false, message: created.message });
      return;
    }
    const runtime = createServerRuntime({
      serverId: created.record.serverId,
      store: created.store,
      hostedManager,
      wsSessionSecret,
    });
    runtimes.set(created.record.serverId, runtime);
    res.json({
      ok: true,
      token: created.token,
      user: runtime.buildAuthUser(created.account),
      serverInfo: created.serverInfo,
      gameConfig: created.store.getGameConfig(),
      announcements: created.store.getAnnouncements(created.account.role),
    });
  });

  app.get('/api/server/info', (req, res) => {
    const runtime = resolveRuntime(req, res);
    if (!runtime) return;
    const token = extractBearerToken(req);
    const caller = token ? runtime.store.getAccountByToken(token) : null;
    res.json({
      ok: true,
      version: APP_VERSION,
      serverInfo: runtime.getServerInfoFor(caller),
    });
  });

  app.get('/api/server/stats', (req, res) => {
    const runtime = resolveRuntime(req, res);
    if (!runtime) return;
    const token = extractBearerToken(req);
    const caller = token ? runtime.store.getAccountByToken(token) : null;
    if (!caller || caller.role !== 'admin') {
      res.status(403).json({ ok: false, message: 'Forbidden: Server administrator access required.' });
      return;
    }
    const storageMode =
      runtime.serverId === 'official'
        ? runtime.store.isSqlSyncEnabled()
          ? 'Supabase Postgres + Local Cache'
          : 'Local Vault Fallback (Official)'
        : `Isolated Instance (${runtime.serverId})`;
    const stats = hostedManager.buildStatsSnapshot({
      serverId: runtime.serverId,
      caller,
      store: runtime.store,
      onlinePlayerIds: runtime.getOnlinePlayerIds(),
      activeWorldCount: runtime.getActiveWorldCount(),
      uptimeMs: Date.now() - runtime.startedAt,
      storageMode,
    });
    if (!stats) {
      res.status(404).json({ ok: false, message: 'Server statistics unavailable.' });
      return;
    }
    res.json({ ok: true, stats });
  });

  app.post('/api/servers/manage/settings', (req, res) => {
    const runtime = resolveRuntime(req, res);
    if (!runtime) return;
    if (runtime.serverId === 'official') {
      res.status(400).json({ ok: false, message: 'Official server cluster settings cannot be modified here.' });
      return;
    }
    const token = extractBearerToken(req);
    const caller = token ? runtime.store.getAccountByToken(token) : null;
    if (!caller) {
      res.status(401).json({ ok: false, message: 'Authentication required.' });
      return;
    }
    const { serverName, accessMode, roomPassword, maxPlayers, motd, rotateInviteCode } = req.body ?? {};
    const updated = hostedManager.updateSettings(runtime.serverId, caller, {
      ...(serverName !== undefined ? { serverName: String(serverName) } : {}),
      ...(accessMode !== undefined ? { accessMode: accessMode as HostedAccessMode } : {}),
      ...(roomPassword !== undefined ? { roomPassword: String(roomPassword) } : {}),
      ...(maxPlayers !== undefined ? { maxPlayers: Number(maxPlayers) } : {}),
      ...(motd !== undefined ? { motd: String(motd) } : {}),
      rotateInviteCode: Boolean(rotateInviteCode),
    });
    if (!updated.ok) {
      res.status(updated.status).json({ ok: false, message: updated.message });
      return;
    }
    for (const s of runtime.sessions) {
      if (s.account) {
        runtime.sendProfileToPlayerId(s.account.id);
      }
    }
    const stats = hostedManager.buildStatsSnapshot({
      serverId: runtime.serverId,
      caller,
      store: runtime.store,
      onlinePlayerIds: runtime.getOnlinePlayerIds(),
      activeWorldCount: runtime.getActiveWorldCount(),
      uptimeMs: Date.now() - runtime.startedAt,
      storageMode: `Isolated Instance (${runtime.serverId})`,
    });
    res.json({
      ok: true,
      notice: updated.notice,
      serverInfo: runtime.getServerInfoFor(caller),
      stats,
    });
  });

  app.post('/api/servers/manage/member', (req, res) => {
    const runtime = resolveRuntime(req, res);
    if (!runtime) return;
    if (runtime.serverId === 'official') {
      res.status(400).json({ ok: false, message: 'Use official Admin Console for official cluster accounts.' });
      return;
    }
    const token = extractBearerToken(req);
    const caller = token ? runtime.store.getAccountByToken(token) : null;
    if (!caller) {
      res.status(401).json({ ok: false, message: 'Authentication required.' });
      return;
    }
    const { action, targetAccountId, role, permissions } = req.body ?? {};
    let notice = '';

    if (action === 'update_permissions') {
      const result = hostedManager.updateMemberPermissions(runtime.serverId, caller, runtime.store, {
        targetAccountId: String(targetAccountId ?? ''),
        role: role === 'admin' ? 'admin' : role === 'player' ? 'player' : undefined,
        permissions,
      });
      if (!result.ok) {
        res.status(result.status).json({ ok: false, message: result.message });
        return;
      }
      notice = result.notice;
      runtime.sendProfileToPlayerId(result.targetAccount.id, notice);
    } else if (action === 'kick' || action === 'ban' || action === 'unban') {
      const result = hostedManager.manageMemberModeration(runtime.serverId, caller, runtime.store, {
        targetAccountId: String(targetAccountId ?? ''),
        action,
      });
      if (!result.ok) {
        res.status(result.status).json({ ok: false, message: result.message });
        return;
      }
      notice = result.notice;
      if (action === 'kick' || action === 'ban') {
        runtime.disconnectAccountFromServer(
          result.targetAccountId,
          action === 'ban' ? 'banned_from_server' : 'kicked_from_server',
          result.notice
        );
      }
    } else {
      res.status(400).json({ ok: false, message: 'Invalid member management action.' });
      return;
    }

    const stats = hostedManager.buildStatsSnapshot({
      serverId: runtime.serverId,
      caller,
      store: runtime.store,
      onlinePlayerIds: runtime.getOnlinePlayerIds(),
      activeWorldCount: runtime.getActiveWorldCount(),
      uptimeMs: Date.now() - runtime.startedAt,
      storageMode: `Isolated Instance (${runtime.serverId})`,
    });
    res.json({
      ok: true,
      notice,
      serverInfo: runtime.getServerInfoFor(caller),
      stats,
    });
  });

  // --- Per-Server Gameplay & Auth Endpoints ---

  app.get('/api/worlds', (req, res) => {
    const runtime = resolveRuntime(req, res);
    if (!runtime) return;
    const token = extractBearerToken(req);
    const caller = token ? runtime.store.getAccountByToken(token) : null;
    res.json({ worlds: runtime.store.listWorldsForCaller(caller) });
  });

  app.get('/api/admin/player-profile', (req, res) => {
    const runtime = resolveRuntime(req, res);
    if (!runtime) return;
    const token = extractBearerToken(req);
    const caller = runtime.store.getAccountByToken(token);
    if (!caller || caller.role !== 'admin') {
      res.status(403).json({ ok: false, message: 'Forbidden: Administrator privileges required.' });
      return;
    }
    const identifier = (req.query.id as string) || (req.query.name as string);
    if (!identifier) {
      res.status(400).json({ ok: false, message: 'Missing target player id or name.' });
      return;
    }
    const profile = runtime.store.getAdminPlayerProfile(identifier);
    if (!profile) {
      res.status(404).json({ ok: false, message: `Player '${identifier}' not found.` });
      return;
    }
    res.json({ ok: true, profile });
  });

  app.get('/api/admin/users', (req, res) => {
    const runtime = resolveRuntime(req, res);
    if (!runtime) return;
    const token = extractBearerToken(req);
    const caller = runtime.store.getAccountByToken(token);
    if (!caller || caller.role !== 'admin') {
      res.status(403).json({ ok: false, message: 'Forbidden: Administrator privileges required.' });
      return;
    }
    const users = runtime.store.listAdminUserProfiles();
    res.json({ ok: true, users });
  });

  app.get('/api/config', (req, res) => {
    const runtime = resolveRuntime(req, res);
    if (!runtime) return;
    res.json({ gameConfig: runtime.store.getGameConfig() });
  });

  app.get('/api/exchange', (req, res) => {
    const runtime = resolveRuntime(req, res);
    if (!runtime) return;
    res.json({ ok: true, exchange: runtime.store.getExchangeSnapshot() });
  });

  app.get('/api/announcements', (req, res) => {
    const runtime = resolveRuntime(req, res);
    if (!runtime) return;
    const token = extractBearerToken(req);
    const caller = token ? runtime.store.getAccountByToken(token) : null;
    res.json({
      ok: true,
      announcements: runtime.store.getAnnouncements(caller?.role),
      meta: runtime.store.getAnnouncementMeta(),
    });
  });

  app.get('/api/leaderboard/fishing', async (req, res) => {
    const runtime = resolveRuntime(req, res);
    if (!runtime) return;
    const rawLimit = Number(req.query.limit ?? 100);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(200, Math.floor(rawLimit))) : 100;
    let entries = runtime.store.getFishingLeaderboard(limit);
    if (runtime.serverId === 'official' && entries.length === 0 && runtime.store.isSqlSyncEnabled()) {
      entries = await getFishingLeaderboardFromSql(limit);
    }
    res.json({ ok: true, entries });
  });

  app.post('/api/auth/register', (req, res) => {
    if (!checkAuthRateLimit(req, res, 'register', 25)) return;
    const runtime = resolveRuntime(req, res);
    if (!runtime) return;
    const { email, username, password, roomPassword, inviteCode } = req.body ?? {};
    if (runtime.serverId !== 'official') {
      const accessCheck = hostedManager.verifyAccessForAuth(runtime.serverId, {
        roomPassword: typeof roomPassword === 'string' ? roomPassword : undefined,
        inviteCode: typeof inviteCode === 'string' ? inviteCode : undefined,
      });
      if (!accessCheck.ok) {
        res.status(accessCheck.status).json({ ok: false, message: accessCheck.message });
        return;
      }
    }
    const result = runtime.store.registerAccount({
      email,
      username,
      password,
      allowOptionalEmail: runtime.serverId !== 'official',
    });
    if (!result.ok) {
      res.status(400).json({ ok: false, message: result.message });
      return;
    }
    res.json({
      ok: true,
      token: result.token,
      user: runtime.buildAuthUser(result.account),
      serverInfo: runtime.getServerInfoFor(result.account),
      gameConfig: runtime.store.getGameConfig(),
      announcements: runtime.store.getAnnouncements(result.account.role),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    if (!checkAuthRateLimit(req, res, 'login', 35)) return;
    const runtime = resolveRuntime(req, res);
    if (!runtime) return;
    const { identifier, password, roomPassword, inviteCode } = req.body ?? {};
    const result = runtime.store.loginAccount({ identifier, password });
    if (!result.ok) {
      res.status(401).json({ ok: false, message: result.message });
      return;
    }
    if (runtime.serverId !== 'official') {
      const accessCheck = hostedManager.verifyAccessForAuth(runtime.serverId, {
        accountId: result.account.id,
        roomPassword: typeof roomPassword === 'string' ? roomPassword : undefined,
        inviteCode: typeof inviteCode === 'string' ? inviteCode : undefined,
      });
      if (!accessCheck.ok) {
        runtime.store.logoutToken(result.token);
        res.status(accessCheck.status).json({ ok: false, message: accessCheck.message });
        return;
      }
    }
    res.json({
      ok: true,
      token: result.token,
      user: runtime.buildAuthUser(result.account),
      serverInfo: runtime.getServerInfoFor(result.account),
      gameConfig: runtime.store.getGameConfig(),
      announcements: runtime.store.getAnnouncements(result.account.role),
    });
  });

  app.get('/api/auth/me', (req, res) => {
    const runtime = resolveRuntime(req, res);
    if (!runtime) return;
    const token = extractBearerToken(req);
    const account = runtime.store.getAccountByToken(token);
    if (!account) {
      res.status(200).json({ ok: false, authenticated: false, message: 'Session expired or invalid.' });
      return;
    }
    if (runtime.serverId !== 'official' && hostedManager.isAccountBanned(runtime.serverId, account.id)) {
      runtime.store.logoutToken(token);
      res.status(403).json({ ok: false, authenticated: false, message: 'This account has been banned from this private server.' });
      return;
    }
    res.json({
      ok: true,
      authenticated: true,
      user: runtime.buildAuthUser(account),
      serverInfo: runtime.getServerInfoFor(account),
      gameConfig: runtime.store.getGameConfig(),
      announcements: runtime.store.getAnnouncements(account.role),
    });
  });

  app.post('/api/auth/supabase', async (req, res) => {
    if (!checkAuthRateLimit(req, res, 'supabase_oauth', 30)) return;
    const runtime = resolveRuntime(req, res);
    if (!runtime) return;
    if (runtime.serverId !== 'official') {
      res.status(400).json({
        ok: false,
        message: 'Supabase OAuth sign-in is only supported on the Official Server.',
      });
      return;
    }
    if (!isSupabaseAdminConfigured()) {
      res.status(503).json({
        ok: false,
        message: 'Supabase Auth is not configured on this Official Server host.',
      });
      return;
    }
    const accessToken = extractBearerToken(req);
    if (!accessToken) {
      res.status(401).json({
        ok: false,
        message: 'Unauthorized: Missing Supabase access token.',
      });
      return;
    }

    const identity = await verifySupabaseAccessToken(accessToken);
    if (!identity) {
      res.status(401).json({
        ok: false,
        message: 'Unauthorized: Invalid or expired Supabase access token.',
      });
      return;
    }

    const result = runtime.store.loginOrCreateSupabaseAccount({
      uid: identity.uid,
      email: identity.email,
      displayName: identity.displayName,
      emailVerified: identity.emailVerified,
    });
    if (!result.ok) {
      res.status(400).json({ ok: false, message: result.message });
      return;
    }
    res.json({
      ok: true,
      token: result.token,
      user: runtime.buildAuthUser(result.account),
      serverInfo: runtime.getServerInfoFor(result.account),
      gameConfig: runtime.store.getGameConfig(),
      announcements: runtime.store.getAnnouncements(result.account.role),
    });
  });

  app.get('/api/users', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user?.uid) {
        res.status(401).json({ error: 'Unauthorized: Missing user identity' });
        return;
      }
      if (!isSupabasePostgresConfigured()) {
        res.json({ users: [] });
        return;
      }
      const allUsers = await getUsers();
      res.json({ users: allUsers });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to fetch users';
      console.error('Failed to fetch users:', error);
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    const runtime = resolveRuntime(req, res);
    if (!runtime) return;
    const token = extractBearerToken(req);
    const account = runtime.store.getAccountByToken(token);
    if (account) {
      for (const s of Array.from(runtime.sessions)) {
        if (s.account?.id === account.id && s.worldName) {
          runtime.leaveCurrentWorld(s, true, {
            broadcastSystemChat: false,
            cleanupTemporary: true,
          });
        }
      }
    }
    if (token) {
      runtime.revokeWsSessionsForAuthToken(token);
    }
    runtime.store.logoutToken(token);

    if (account && runtime.store.isTestingAccount(account)) {
      const purgeRes = runtime.store.purgeTestingAccountAndWorlds(account.id);
      if (purgeRes.deletedWorlds.length > 0) {
        runtime.broadcastWorldsListPerSession();
      }
      res.json({
        ok: true,
        cleanedUp: true,
        deletedAccount: purgeRes.deletedAccount,
        deletedWorlds: purgeRes.deletedWorlds,
      });
      return;
    }

    res.json({ ok: true, cleanedUp: false });
  });

  app.post('/api/announcements/sync-backup', (req, res) => {
    const runtime = resolveRuntime(req, res);
    if (!runtime) return;
    const token = extractBearerToken(req);
    const caller = runtime.store.getAccountByToken(token);
    if (!runtime.hasPermission(caller, 'announcements')) {
      res.status(403).json({ ok: false, message: 'Forbidden: Only Admins with Announcements permission can sync backups.' });
      return;
    }
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const restored = runtime.store.restoreAnnouncementsFromBackupIfUninitialized(items);
    if (restored) {
      runtime.broadcastAnnouncementsToSessions({
        allAnnouncements: runtime.store.getAnnouncements('admin'),
        publicAnnouncements: runtime.store.getAnnouncements('player'),
      });
    }
    res.json({
      ok: true,
      restored,
      announcements: runtime.store.getAnnouncements(caller!.role),
      meta: runtime.store.getAnnouncementMeta(),
    });
  });

  app.post('/api/announcements', (req, res) => {
    const runtime = resolveRuntime(req, res);
    if (!runtime) return;
    const token = extractBearerToken(req);
    const caller = runtime.store.getAccountByToken(token);
    if (!runtime.hasPermission(caller, 'announcements')) {
      res.status(403).json({
        ok: false,
        message: 'Forbidden: Announcements permission required to manage announcements.',
      });
      return;
    }
    const { action, id, direction, status, broadcastToast, announcement } = req.body ?? {};
    const result = runtime.store.manageAnnouncement(caller, {
      action,
      id,
      direction,
      status,
      broadcastToast,
      announcement,
    });
    if (!result.ok) {
      res.status(400).json({ ok: false, message: result.message });
      return;
    }
    runtime.broadcastAnnouncementsToSessions({
      allAnnouncements: result.announcements,
      publicAnnouncements: result.publicAnnouncements,
      notice: result.notice,
      broadcastBanner: result.broadcastBanner,
    });
    res.json({
      ok: true,
      announcements: result.announcements,
      notice: result.notice,
      broadcastBanner: result.broadcastBanner,
      changedAnnouncement: result.changedAnnouncement,
      deletedId: result.deletedId,
      meta: runtime.store.getAnnouncementMeta(),
    });
  });

  app.post('/api/session/disconnect', (req, res) => {
    const runtime = resolveRuntime(req, res);
    if (!runtime) return;
    let bodyObj: Record<string, unknown> = {};
    if (typeof req.body === 'string' && req.body.trim().length > 0) {
      try {
        const parsed = JSON.parse(req.body);
        if (parsed && typeof parsed === 'object') {
          bodyObj = parsed as Record<string, unknown>;
        }
      } catch {
        res.status(400).json({ ok: false, message: 'Invalid disconnect payload.' });
        return;
      }
    } else if (req.body && typeof req.body === 'object') {
      bodyObj = req.body as Record<string, unknown>;
    }

    const wsSessionToken =
      typeof bodyObj.wsSessionToken === 'string' ? bodyObj.wsSessionToken.trim() : '';
    const authToken =
      typeof bodyObj.token === 'string'
        ? bodyObj.token.trim()
        : (extractBearerToken(req) ?? '');

    const validatedWs = wsSessionToken ? runtime.validateWsSessionToken(wsSessionToken) : null;
    const validatedAccount =
      validatedWs?.account ?? (authToken ? runtime.store.getAccountByToken(authToken) : null);

    if (!validatedAccount) {
      res.status(401).json({ ok: false, message: 'Unauthorized disconnect request.' });
      return;
    }

    const disconnectedCount = runtime.disconnectMatchingSession({
      validatedWs,
      validatedAccount,
      authToken,
    });

    res.json({ ok: true, saved: true, disconnected: disconnectedCount });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    let serverId = 'official';
    try {
      const parsedUrl = new URL(req.url ?? '/ws', 'http://localhost');
      const param = parsedUrl.searchParams.get('serverId');
      if (param) {
        serverId = param.trim().toLowerCase() || 'official';
      }
    } catch {
      serverId = 'official';
    }
    const runtime = getRuntimeForServerId(serverId);
    if (!runtime) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'auth_error', message: 'Hosted server not found.' }));
      }
      try {
        ws.close(4004, 'Server not found');
      } catch {
        // ignore
      }
      return;
    }
    runtime.attachSocketSession(ws);
  });

  const simTickTimer = setInterval(() => {
    const now = Date.now();
    for (const runtime of runtimes.values()) {
      runtime.tick250ms(now);
    }
  }, 250);
  simTickTimer.unref();

  const bfgTickTimer = setInterval(() => {
    const now = Date.now();
    for (const runtime of runtimes.values()) {
      runtime.tick2500ms(now);
    }
  }, 2500);
  bfgTickTimer.unref();

  let evictionTickCounter = 0;
  const presenceSyncTimer = setInterval(() => {
    const now = Date.now();
    evictionTickCounter += 1;
    const runIdleEviction = evictionTickCounter % 20 === 0;
    for (const runtime of runtimes.values()) {
      runtime.tick3000ms(now, runIdleEviction);
    }
  }, 3000);
  presenceSyncTimer.unref();

  let viteServer: { close: () => Promise<void> } | null = null;
  let shuttingDown = false;

  const closeAll = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    clearInterval(simTickTimer);
    clearInterval(bfgTickTimer);
    clearInterval(presenceSyncTimer);
    try {
      for (const runtime of runtimes.values()) {
        runtime.shutdown();
      }
    } catch {
      // ignore shutdown error
    }
    await viteServer?.close().catch(() => {});
    await new Promise<void>((resolve) => {
      try {
        wss.close(() => resolve());
      } catch {
        resolve();
      }
    });
    await new Promise<void>((resolve) => {
      try {
        server.close(() => resolve());
      } catch {
        resolve();
      }
    });
    await closeSqlClient().catch(() => {});
  };

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ ok: false, message: 'API route not found.' });
  });

  if (!options?.disableVite) {
    if (!isProd) {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      viteServer = vite;
      app.use(vite.middlewares);
    } else {
      const distDir = path.resolve(process.cwd(), 'dist');
      const assetsDir = path.join(distDir, 'assets');
      const indexHtmlPath = path.join(distDir, 'index.html');

      const applyNoStoreHeaders = (res: express.Response) => {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        res.setHeader('Surrogate-Control', 'no-store');
      };

      app.use(
        '/assets',
        express.static(assetsDir, {
          maxAge: '1y',
          immutable: true,
          fallthrough: false,
        })
      );
      app.use('/assets', (err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
        if (err) {
          applyNoStoreHeaders(res);
          res.status(404).type('text/plain').send('Asset not found');
          return;
        }
        next();
      });

      app.use(
        express.static(distDir, {
          index: false,
          setHeaders: (res, filePath) => {
            if (filePath.endsWith('.html')) {
              applyNoStoreHeaders(res);
            }
          },
        })
      );

      app.get('*', (_req, res) => {
        applyNoStoreHeaders(res);
        res.sendFile(indexHtmlPath);
      });
    }
  }

  return {
    app,
    server,
    wss,
    officialStore,
    hostedManager,
    officialRuntime,
    runtimes,
    close: closeAll,
  };
}

async function startServer() {
  const ctx = await createPixaByteServer();

  const flushOnExit = (signal: string) => {
    const forceExit = setTimeout(() => {
      process.exit(0);
    }, 1500);
    if (typeof forceExit.unref === 'function') forceExit.unref();
    void ctx.close().finally(() => {
      if (signal) process.exit(0);
    });
  };
  process.once('SIGINT', () => flushOnExit('SIGINT'));
  process.once('SIGTERM', () => flushOnExit('SIGTERM'));

  ctx.server.listen(PORT, '0.0.0.0', () => {
    console.log(`PixaByte Realms authoritative server running on http://0.0.0.0:${PORT}`);
  });
}

if (!process.env.VITEST && !process.env.NODE_TEST_CONTEXT) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
