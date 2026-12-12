import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { AuthoritativeWorldStore, type LiveWorld, type PlayerAccount } from './server/worldStore.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { isCloudSqlConfigured } from './src/db/index.ts';
import {
  getOrCreateUser,
  getUsers,
  syncAppStateToSql,
  syncPlayerSnapshotToSql,
  syncWorldSnapshotToSql,
} from './src/db/users.ts';
import type {
  ClientMessage,
  ResumePosition,
  ServerMessage,
  TileActionKind,
} from './src/game/network.ts';
import type { ShareLockPermissions } from './src/game/shareLocks.ts';
import { ITEM_IDS, isShifterOrbItem } from './src/game/catalog.ts';
import { TILE_SIZE } from './src/game/constants.ts';
import { addXp, inBoundsWorld, tileIndexIn, worldHeight, worldWidth } from './src/game/rules.ts';

interface WsSessionRecord {
  sessionId: string;
  accountId: string;
  authToken: string;
  issuedAt: number;
  expiresAt: number;
}

interface ClientSession {
  ws: WebSocket;
  account: PlayerAccount | null;
  worldName: string | null;
  lastSeenAt: number;
  lastActivityAt: number;
  backgroundSince: number | null;
  isAfk: boolean;
  afkWarned: boolean;
  wsToken: string | null;
  wsSessionId: string | null;
  authToken: string | null;
  sessionExpiresAt: number | null;
  lastTeleportAt?: number;
}

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';
const DEAD_SOCKET_TIMEOUT_MS = 18_000;
const BACKGROUND_GRACE_MS = 20_000;
const AFK_WARN_MS = 5 * 60 * 1000;
const AFK_KICK_MS = 10 * 60 * 1000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use(express.text({ type: 'text/plain', limit: '64kb' }));

  const store = new AuthoritativeWorldStore();
  try {
    await store.hydrateFromDatabase();
  } catch (err) {
    console.warn('Database hydration skipped on startup:', err);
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
      worlds: store.listWorlds().length,
    });
  });

  app.get('/api/worlds', (req, res) => {
    const token = extractBearerToken(req);
    const caller = token ? store.getAccountByToken(token) : null;
    res.json({ worlds: store.listWorldsForCaller(caller) });
  });

  app.get('/api/admin/player-profile', (req, res) => {
    const token = extractBearerToken(req);
    const caller = store.getAccountByToken(token);
    // Enforce admin privileges if token is supplied
    if (caller && caller.role !== 'admin') {
      res.status(403).json({ ok: false, message: 'Forbidden: Administrator privileges required.' });
      return;
    }
    const identifier = (req.query.id as string) || (req.query.name as string);
    if (!identifier) {
      res.status(400).json({ ok: false, message: 'Missing target player id or name.' });
      return;
    }
    const profile = store.getAdminPlayerProfile(identifier);
    if (!profile) {
      res.status(404).json({ ok: false, message: `Player '${identifier}' not found.` });
      return;
    }
    res.json({ ok: true, profile });
  });

  app.get('/api/admin/users', (req, res) => {
    const token = extractBearerToken(req);
    const caller = store.getAccountByToken(token);
    if (caller && caller.role !== 'admin') {
      res.status(403).json({ ok: false, message: 'Forbidden: Administrator privileges required.' });
      return;
    }
    const users = store.listAdminUserProfiles();
    res.json({ ok: true, users });
  });

  app.get('/api/config', (_req, res) => {
    res.json({ gameConfig: store.getGameConfig() });
  });

  app.get('/api/exchange', (_req, res) => {
    res.json({ ok: true, exchange: store.getExchangeSnapshot() });
  });

  app.get('/api/announcements', (req, res) => {
    const token = extractBearerToken(req);
    const caller = token ? store.getAccountByToken(token) : null;
    res.json({
      ok: true,
      announcements: store.getAnnouncements(caller?.role),
      meta: store.getAnnouncementMeta(),
    });
  });

  app.get('/api/leaderboard/fishing', (req, res) => {
    const rawLimit = Number(req.query.limit ?? 100);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(200, Math.floor(rawLimit))) : 100;
    res.json({ ok: true, entries: store.getFishingLeaderboard(limit) });
  });

  app.post('/api/auth/register', (req, res) => {
    const { email, username, password } = req.body ?? {};
    const result = store.registerAccount({ email, username, password });
    if (!result.ok) {
      res.status(400).json({ ok: false, message: result.message });
      return;
    }
    res.json({
      ok: true,
      token: result.token,
      user: store.toAuthUserProfile(result.account),
      gameConfig: store.getGameConfig(),
      announcements: store.getAnnouncements(result.account.role),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { identifier, password } = req.body ?? {};
    const result = store.loginAccount({ identifier, password });
    if (!result.ok) {
      res.status(401).json({ ok: false, message: result.message });
      return;
    }
    res.json({
      ok: true,
      token: result.token,
      user: store.toAuthUserProfile(result.account),
      gameConfig: store.getGameConfig(),
      announcements: store.getAnnouncements(result.account.role),
    });
  });

  app.get('/api/auth/me', (req, res) => {
    const token = extractBearerToken(req);
    const account = store.getAccountByToken(token);
    if (!account) {
      res.status(200).json({ ok: false, authenticated: false, message: 'Session expired or invalid.' });
      return;
    }
    res.json({
      ok: true,
      authenticated: true,
      user: store.toAuthUserProfile(account),
      gameConfig: store.getGameConfig(),
      announcements: store.getAnnouncements(account.role),
    });
  });

  app.post('/api/auth/firebase', async (req, res) => {
    const idToken = extractBearerToken(req);
    if (!idToken) {
      res.status(401).json({ ok: false, message: 'Unauthorized: Missing Firebase ID token.' });
      return;
    }
    try {
      const decoded = await adminAuth.verifyIdToken(idToken);
      const result = store.loginOrCreateFirebaseAccount({
        uid: decoded.uid,
        email: decoded.email ?? '',
        displayName: typeof decoded.name === 'string' ? decoded.name : undefined,
        emailVerified: Boolean(decoded.email_verified),
      });
      if (!result.ok) {
        res.status(400).json({ ok: false, message: result.message });
        return;
      }
      if (isCloudSqlConfigured()) {
        await getOrCreateUser(decoded.uid, decoded.email ?? '', result.account.name).catch((err) => {
          console.error('Cloud SQL Firebase user sync error:', err);
        });
      }
      res.json({
        ok: true,
        token: result.token,
        user: store.toAuthUserProfile(result.account),
        gameConfig: store.getGameConfig(),
        announcements: store.getAnnouncements(result.account.role),
      });
    } catch (error) {
      console.error('Error verifying Firebase ID token:', error);
      res.status(401).json({ ok: false, message: 'Unauthorized: Invalid Firebase ID token.' });
    }
  });

  app.get('/api/users', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user?.uid) {
        res.status(401).json({ error: 'Unauthorized: Missing user identity' });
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
    const token = extractBearerToken(req);
    const account = store.getAccountByToken(token);
    if (account) {
      for (const s of Array.from(sessions)) {
        if (s.account?.id === account.id && s.worldName) {
          leaveCurrentWorld(s, true, {
            broadcastSystemChat: false,
            cleanupTemporary: true,
          });
        }
      }
    }
    if (token) {
      revokeWsSessionsForAuthToken(token);
    }
    store.logoutToken(token);

    if (account && store.isTestingAccount(account)) {
      const purgeRes = store.purgeTestingAccountAndWorlds(account.id);
      if (purgeRes.deletedWorlds.length > 0) {
        broadcastWorldsListPerSession();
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

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });
  const sessions = new Set<ClientSession>();

  function broadcastAnnouncementsToSessions(params: {
    allAnnouncements: ReturnType<typeof store.getAnnouncements>;
    publicAnnouncements: ReturnType<typeof store.getAnnouncements>;
    notice?: string;
    broadcastBanner?: import('./src/game/announcements.ts').AnnouncementBroadcastBanner;
  }) {
    const adminPayload = JSON.stringify({
      type: 'announcements_updated',
      announcements: params.allAnnouncements,
      notice: params.notice,
      broadcastBanner: params.broadcastBanner,
    } satisfies ServerMessage);
    const publicPayload = JSON.stringify({
      type: 'announcements_updated',
      announcements: params.publicAnnouncements,
      broadcastBanner: params.broadcastBanner,
    } satisfies ServerMessage);
    for (const s of sessions) {
      if (s.ws.readyState === WebSocket.OPEN) {
        s.ws.send(s.account?.role === 'admin' ? adminPayload : publicPayload);
      }
    }
  }

  app.post('/api/announcements/sync-backup', (req, res) => {
    const token = extractBearerToken(req);
    const caller = store.getAccountByToken(token);
    if (!caller || caller.role !== 'admin') {
      res.status(403).json({ ok: false, message: 'Forbidden: Only Admins can sync announcement backups.' });
      return;
    }
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const restored = store.restoreAnnouncementsFromBackupIfUninitialized(items);
    if (restored) {
      broadcastAnnouncementsToSessions({
        allAnnouncements: store.getAnnouncements('admin'),
        publicAnnouncements: store.getAnnouncements('player'),
      });
    }
    res.json({
      ok: true,
      restored,
      announcements: store.getAnnouncements(caller.role),
      meta: store.getAnnouncementMeta(),
    });
  });

  app.post('/api/announcements', (req, res) => {
    const token = extractBearerToken(req);
    const caller = store.getAccountByToken(token);
    if (!caller || caller.role !== 'admin') {
      res.status(403).json({
        ok: false,
        message: 'Forbidden: Only Admins can add, edit, or delete game announcements.',
      });
      return;
    }
    const { action, id, direction, status, broadcastToast, announcement } = req.body ?? {};
    const result = store.manageAnnouncement(caller, {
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
    broadcastAnnouncementsToSessions({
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
      meta: store.getAnnouncementMeta(),
    });
  });
  const WS_SESSION_SECRET =
    process.env.WS_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
  const WS_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
  const activeWsSessions = new Map<string, WsSessionRecord>();

  function timingSafeEqualStr(a: string, b: string): boolean {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  }

  function signWsSessionPayload(payloadB64: string): string {
    return crypto
      .createHmac('sha256', WS_SESSION_SECRET)
      .update(payloadB64)
      .digest('base64url');
  }

  function issueWsSessionToken(
    accountId: string,
    authToken: string
  ): { wsToken: string; record: WsSessionRecord } {
    const sessionId = crypto.randomBytes(18).toString('base64url');
    const issuedAt = Date.now();
    const expiresAt = issuedAt + WS_SESSION_TTL_MS;
    const payload = JSON.stringify({
      sid: sessionId,
      aid: accountId,
      iat: issuedAt,
      exp: expiresAt,
    });
    const payloadB64 = Buffer.from(payload, 'utf8').toString('base64url');
    const sig = signWsSessionPayload(payloadB64);
    const wsToken = `bgws.${payloadB64}.${sig}`;
    const record: WsSessionRecord = {
      sessionId,
      accountId,
      authToken,
      issuedAt,
      expiresAt,
    };
    activeWsSessions.set(sessionId, record);
    return { wsToken, record };
  }

  function validateWsSessionToken(
    wsToken: string | null | undefined
  ): { record: WsSessionRecord; account: PlayerAccount } | null {
    if (!wsToken || typeof wsToken !== 'string') return null;
    const parts = wsToken.split('.');
    if (parts.length !== 3 || parts[0] !== 'bgws') return null;
    const [, payloadB64, sig] = parts;
    if (!payloadB64 || !sig) return null;
    const expectedSig = signWsSessionPayload(payloadB64);
    if (!timingSafeEqualStr(sig, expectedSig)) return null;
    let parsed: { sid?: unknown; aid?: unknown; exp?: unknown };
    try {
      parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
        sid?: unknown;
        aid?: unknown;
        exp?: unknown;
      };
    } catch {
      return null;
    }
    if (
      typeof parsed.sid !== 'string' ||
      typeof parsed.aid !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    const now = Date.now();
    if (parsed.exp <= now) {
      activeWsSessions.delete(parsed.sid);
      return null;
    }
    const record = activeWsSessions.get(parsed.sid);
    if (!record || record.accountId !== parsed.aid || record.expiresAt <= now) {
      activeWsSessions.delete(parsed.sid);
      return null;
    }
    const account = store.getAccountByToken(record.authToken);
    if (!account || account.id !== record.accountId) {
      activeWsSessions.delete(parsed.sid);
      return null;
    }
    return { record, account };
  }

  function clearSessionAuth(session: ClientSession) {
    if (session.wsSessionId) {
      activeWsSessions.delete(session.wsSessionId);
    }
    session.account = null;
    session.wsToken = null;
    session.wsSessionId = null;
    session.authToken = null;
    session.sessionExpiresAt = null;
    session.backgroundSince = null;
    session.isAfk = false;
    session.afkWarned = false;
  }

  function disconnectSessionCleanly(
    session: ClientSession,
    opts?: {
      explicitExit?: boolean;
      kickPayload?: ServerMessage;
      closeCode?: number;
      closeReason?: string;
      customLeaveText?: string;
      broadcastSystemChat?: boolean;
      terminateSocket?: boolean;
    }
  ) {
    // 1. Guarantee all live player progression & dirty world edits are saved BEFORE clearing anything
    if (session.account) {
      store.persistPlayerAndWorldState(session.account.id, session.worldName);
    }
    // 2. Notify client if a reason/kick payload is provided
    if (opts?.kickPayload && session.ws.readyState === WebSocket.OPEN) {
      sendTo(session.ws, opts.kickPayload);
    }
    // 3. Remove player from world & broadcast player_left / chat BEFORE nulling session.account
    if (session.account && session.worldName) {
      leaveCurrentWorld(session, opts?.explicitExit ?? true, {
        broadcastSystemChat: opts?.broadcastSystemChat,
        customLeaveText: opts?.customLeaveText,
      });
    }
    // 4. Clear auth & remove from active session set
    clearSessionAuth(session);
    sessions.delete(session);
    // 5. Close or terminate underlying socket safely
    if (session.ws.readyState === WebSocket.OPEN || session.ws.readyState === WebSocket.CONNECTING) {
      try {
        if (opts?.terminateSocket) {
          session.ws.terminate();
        } else {
          session.ws.close(opts?.closeCode ?? 1000, opts?.closeReason ?? 'Disconnected');
        }
      } catch {
        // ignore
      }
    }
  }

  function revokeWsSessionsForAuthToken(authToken: string) {
    for (const [sid, rec] of activeWsSessions.entries()) {
      if (rec.authToken === authToken) {
        activeWsSessions.delete(sid);
      }
    }
    for (const s of Array.from(sessions)) {
      if (s.authToken === authToken) {
        disconnectSessionCleanly(s, {
          explicitExit: true,
          kickPayload: { type: 'auth_error', message: 'Signed out.' },
          closeCode: 4001,
          closeReason: 'Signed out',
        });
      }
    }
  }

  // Authenticated beacon endpoint for instant tab/app close & mobile background cutoff (<1s despawn + zero-loss save)
  app.post('/api/session/disconnect', (req, res) => {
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

    const validatedWs = wsSessionToken ? validateWsSessionToken(wsSessionToken) : null;
    const validatedAccount =
      validatedWs?.account ?? (authToken ? store.getAccountByToken(authToken) : null);

    if (!validatedAccount) {
      res.status(401).json({ ok: false, message: 'Unauthorized disconnect request.' });
      return;
    }

    let disconnectedCount = 0;
    for (const s of Array.from(sessions)) {
      const matchesWsToken =
        Boolean(validatedWs) &&
        s.wsSessionId === validatedWs!.record.sessionId &&
        s.account?.id === validatedAccount.id;
      const matchesAuthToken =
        !validatedWs &&
        Boolean(authToken) &&
        s.authToken === authToken &&
        s.account?.id === validatedAccount.id;

      if (matchesWsToken || matchesAuthToken) {
        disconnectSessionCleanly(s, {
          explicitExit: true,
          closeCode: 1000,
          closeReason: 'Client closed',
        });
        disconnectedCount += 1;
      }
    }

    // Even if the WS already closed milliseconds earlier, explicitly ensure the player's latest progress is saved
    store.persistPlayerAndWorldState(validatedAccount.id, null);
    store.flushDirtyWorlds();

    res.json({ ok: true, saved: true, disconnected: disconnectedCount });
  });

  function sendTo(ws: WebSocket, msg: ServerMessage) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  function broadcastAll(msg: ServerMessage) {
    const payload = JSON.stringify(msg);
    for (const s of sessions) {
      if (s.ws.readyState === WebSocket.OPEN) {
        s.ws.send(payload);
      }
    }
  }

  function broadcastWorldsListPerSession() {
    let publicPayload: string | null = null;
    for (const s of sessions) {
      if (s.ws.readyState !== WebSocket.OPEN) continue;
      if (!s.account) {
        if (!publicPayload) {
          publicPayload = JSON.stringify({
            type: 'worlds_list',
            worlds: store.listWorldsForCaller(null),
          } satisfies ServerMessage);
        }
        s.ws.send(publicPayload);
      } else {
        s.ws.send(
          JSON.stringify({
            type: 'worlds_list',
            worlds: store.listWorldsForCaller(s.account),
          } satisfies ServerMessage)
        );
      }
    }
  }

  function sendToPlayerId(playerId: string, msg: ServerMessage) {
    for (const session of sessions) {
      if (session.account?.id === playerId) sendTo(session.ws, msg);
    }
  }

  function sendProfileUpdate(ws: WebSocket, account: PlayerAccount, notice?: string) {
    sendTo(ws, {
      type: 'profile_updated',
      gems: account.gems,
      alterbits: account.alterbits ?? 0,
      pixobytes: account.pixobytes ?? 0,
      xp: account.xp,
      level: account.level,
      cropMasteryXp: account.cropMasteryXp ?? 0,
      cropMasteryLevel: account.cropMasteryLevel ?? 1,
      farmablockMasteryXp: account.farmablockMasteryXp ?? 0,
      farmablockMasteryLevel: account.farmablockMasteryLevel ?? 1,
      role: account.role,
      email: account.email,
      inventory: account.inventory,
      equipped: account.equipped,
      stats: account.stats,
      claimedAchievements: account.claimedAchievements,
      friends: store.getFriendEntries(account),
      incomingRequests: account.incomingRequests,
      favoriteWorlds: account.favoriteWorlds,
      recentWorlds: account.recentWorlds,
      activeBuffs: store.pruneAndGetBuffs(account),
      unclaimedWl: account.unclaimedWl ?? 0,
      hasClaimedStarterLootbox: Boolean(account.hasClaimedStarterLootbox),
      maxInventorySlots: store.getMaxBackpackSlots(account),
      ownedWorldName: account.ownedWorldName ?? store.getUserPersonalWorld(account.id) ?? null,
      riftCompletions: { ...(account.riftCompletions ?? {}) },
      riftPermits: { ...(account.riftPermits ?? {}) },
      fishingScore: account.fishingScore ?? 0,
      isTestingAccount: store.isTestingAccount(account),
      notice,
    });
    if (!store.isTestingAccount(account) && isCloudSqlConfigured()) {
      void syncPlayerSnapshotToSql({
        uid: account.id,
        email: account.email,
        username: account.name,
        role: account.role,
        gems: account.gems,
        xp: account.xp,
        level: account.level,
        profileData: account as unknown as Record<string, unknown>,
      });
    }
  }

  function sendProfileToPlayerId(playerId: string, notice?: string) {
    for (const s of sessions) {
      if (s.account && s.account.id === playerId) {
        sendProfileUpdate(s.ws, s.account, notice);
      }
    }
  }

  function broadcastWorld(worldName: string, msg: ServerMessage, excludeWs?: WebSocket) {
    const payload = JSON.stringify(msg);
    for (const s of sessions) {
      if (s.worldName === worldName && s.ws !== excludeWs && s.ws.readyState === WebSocket.OPEN) {
        s.ws.send(payload);
      }
    }
  }

  function broadcastTileSnapshot(live: LiveWorld, tx: number, ty: number) {
    const idx = tileIndexIn(live.state, tx, ty);
    const key = `${tx},${ty}`;
    broadcastWorld(live.state.name, {
      type: 'tile_updated',
      tx,
      ty,
      fg: live.state.fg[idx],
      bg: live.state.bg[idx],
      fluidType: live.state.fluidType?.[idx] ?? 0,
      fluidLevel: live.state.fluidLevel?.[idx] ?? 0,
      plant: live.state.plants[key] ?? null,
      worldLock: live.state.worldLock,
      areaLock: live.state.areaLocks?.[key] ?? null,
      shareLock: live.state.shareLocks?.[key] ?? null,
      vendingMachine: live.state.vendingMachines?.[key] ?? null,
      furnace: live.state.furnaces?.[key] ?? null,
      oreCrusher: live.state.oreCrushers?.[key] ?? null,
      bfgCollector: live.state.bfgCollectors?.[key] ?? null,
      seedPot: live.state.seedPots?.[key] ?? null,
      matteragenEngine: live.state.matteragenEngines?.[key] ?? null,
      atmMachine: live.state.atmMachines?.[key] ?? null,
      vaultbox: live.state.vaultboxes?.[key] ?? null,
      displayBlock: live.state.displayBlocks?.[key] ?? null,
      guestbook: live.state.guestbooks?.[key] ?? null,
      fishArchive: live.state.fishArchives?.[key] ?? null,
      mannequin: live.state.mannequinBlocks?.[key] ?? null,
      signText: live.state.signs?.[key] ?? null,
      doorLink: live.state.doorLinks?.[key] ?? null,
      revision: live.state.revision,
    });
    if (isCloudSqlConfigured() && !store.isTemporaryOrTestingWorld(live.state.name, live.state)) {
      void syncWorldSnapshotToSql(live.state);
    }
  }

  function leaveCurrentWorld(
    session: ClientSession,
    explicitExit = false,
    opts?: { broadcastSystemChat?: boolean; customLeaveText?: string; cleanupTemporary?: boolean }
  ) {
    if (!session.account || !session.worldName) return;
    const prevWorld = session.worldName;
    const account = session.account;
    const accountId = account.id;
    const cleanupTemporary = Boolean(opts?.cleanupTemporary);
    session.worldName = null;

    // Persist latest live player progress + non-temporary world state before removing player
    const existingPrev = store.getExistingWorld(prevWorld);
    const willBeCleanedUp =
      (explicitExit || cleanupTemporary) &&
      store.isTemporaryOrTestingWorld(prevWorld, existingPrev?.state, store.isTestingAccount(account));
    store.persistPlayerAndWorldState(accountId, willBeCleanedUp ? null : prevWorld);

    // Only remove player from world if no other active socket for the same account is in that world
    let hasOtherActiveSocketInWorld = false;
    for (const s of sessions) {
      if (
        s !== session &&
        s.account?.id === accountId &&
        s.worldName === prevWorld &&
        s.ws.readyState === WebSocket.OPEN
      ) {
        hasOtherActiveSocketInWorld = true;
        break;
      }
    }

    if (!hasOtherActiveSocketInWorld) {
      const leaveRes = store.leaveWorld(prevWorld, accountId, explicitExit, cleanupTemporary);
      if (leaveRes.hadActiveCast) {
        broadcastWorld(prevWorld, { type: 'fishing_ended', playerId: accountId });
      }
      if (leaveRes.removed || leaveRes.deletedWorld) {
        if (leaveRes.removed) {
          broadcastWorld(prevWorld, { type: 'player_left', playerId: accountId });
          if (opts?.broadcastSystemChat !== false && !leaveRes.deletedWorld) {
            const livePrev = store.getExistingWorld(prevWorld);
            if (livePrev) {
              const others = leaveRes.remainingCount;
              const leaveText =
                opts?.customLeaveText ??
                `${account.name} left, ${others} ${others === 1 ? 'other' : 'others'} here.`;
              const sysMsg = store.pushSystemChat(livePrev, leaveText);
              broadcastWorld(prevWorld, { type: 'chat_message', message: sysMsg });
            }
          }
        }
        broadcastWorldsListPerSession();
      }
    }
  }

  function enterWorldSession(
    session: ClientSession,
    ws: WebSocket,
    account: PlayerAccount,
    targetWorldName: string,
    resumePosition?: ResumePosition,
    explicitLeavePrev = false
  ): { ok: true } | { ok: false; message: string } {
    const normalizedTarget = targetWorldName.trim().toUpperCase();
    const alreadyInTargetWorld = session.worldName === normalizedTarget;
    if (session.worldName && !alreadyInTargetWorld) {
      leaveCurrentWorld(session, explicitLeavePrev);
    }
    const res = store.joinWorld(account, targetWorldName, resumePosition);
    if (!res.ok) {
      sendTo(ws, { type: 'world_error', message: res.message });
      return { ok: false, message: res.message };
    }
    session.worldName = res.world.state.name;
    session.lastActivityAt = Date.now();
    session.isAfk = false;
    session.afkWarned = false;
    sendTo(ws, {
      type: 'world_joined',
      world: res.world.state,
      players: Array.from(res.world.players.values()),
      drops: Array.from(res.world.drops.values()),
      chatHistory: res.world.chatHistory,
      resumed: res.resumed,
    });
    sendProfileUpdate(ws, account);
    broadcastWorld(
      res.world.state.name,
      { type: 'player_joined', player: res.remote },
      ws
    );
    if (!res.resumed && !alreadyInTargetWorld) {
      const others = Math.max(0, res.world.players.size - 1);
      const sysMsg = store.pushSystemChat(
        res.world,
        `${account.name} entered, ${others} ${others === 1 ? 'other' : 'others'} here.`
      );
      broadcastWorld(res.world.state.name, { type: 'chat_message', message: sysMsg });
    }
    broadcastWorldsListPerSession();
    return { ok: true };
  }

  function dispatchTileAction(
    session: ClientSession,
    ws: WebSocket,
    live: LiveWorld,
    account: PlayerAccount,
    kind: string,
    tx: number,
    ty: number,
    rawPayload: unknown
  ): { ok: boolean; errorMessage?: string } {
    const fail = (message: string) => {
      sendTo(ws, { type: 'world_error', message });
      return { ok: false, errorMessage: message };
    };

    if (!Number.isInteger(tx) || !Number.isInteger(ty)) {
      return fail('Invalid tile coordinates.');
    }
    if (kind !== 'unlock_worldcore_furnace' && !inBoundsWorld(live.state, tx, ty)) {
      return fail('Tile coordinates out of bounds.');
    }

    const p =
      rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
        ? (rawPayload as Record<string, unknown>)
        : {};
    const optNum = (v: unknown): number | undefined =>
      typeof v === 'number' && Number.isFinite(v) ? v : undefined;
    const optInt = (v: unknown): number | undefined =>
      typeof v === 'number' && Number.isInteger(v) ? v : undefined;
    const optStr = (v: unknown): string | undefined =>
      typeof v === 'string' ? v : undefined;

    switch (kind as TileActionKind) {
      case 'lock': {
        let permissions: Partial<ShareLockPermissions> | undefined;
        if (p.permissions && typeof p.permissions === 'object' && !Array.isArray(p.permissions)) {
          const rawPerm = p.permissions as Record<string, unknown>;
          const cleaned: Partial<ShareLockPermissions> = {};
          if (typeof rawPerm.build === 'boolean') cleaned.build = rawPerm.build;
          if (typeof rawPerm.break === 'boolean') cleaned.break = rawPerm.break;
          if (typeof rawPerm.interact === 'boolean') cleaned.interact = rawPerm.interact;
          if (Object.keys(cleaned).length > 0) permissions = cleaned;
        }
        const res = store.handleConfigureLock(live, account, tx, ty, {
          addEditorName: optStr(p.addEditorName),
          removeEditorId: optStr(p.removeEditorId),
          permissionTargetId: optStr(p.permissionTargetId),
          permissions,
        });
        if (!res.ok) return fail(res.message);
        broadcastTileSnapshot(live, tx, ty);
        sendProfileUpdate(ws, account, res.notice);
        return { ok: true };
      }

      case 'vending': {
        const action = p.action;
        if (action !== 'stock' && action !== 'withdraw') {
          return fail('Invalid vending machine action.');
        }
        const res = store.handleConfigureVending(live, account, tx, ty, {
          action,
          stockItemId: optInt(p.stockItemId),
          stockQty: optNum(p.stockQty),
          priceItemId: optInt(p.priceItemId),
          priceQty: optNum(p.priceQty),
        });
        if (!res.ok) return fail(res.message);
        broadcastTileSnapshot(live, tx, ty);
        sendProfileUpdate(ws, account, res.notice);
        return { ok: true };
      }

      case 'buy_vending': {
        const units = optNum(p.units);
        const txId = optStr(p.txId);
        if (units === undefined || !txId) {
          return fail('Invalid vending purchase request.');
        }
        const res = store.handleBuyVending(live, account, tx, ty, units, txId);
        if (!res.ok) return fail(res.message);
        broadcastTileSnapshot(live, tx, ty);
        sendProfileUpdate(ws, account, res.notice);
        return { ok: true };
      }

      case 'sign': {
        const text = optStr(p.text);
        if (text === undefined) {
          return fail('Invalid signboard text.');
        }
        const res = store.handleConfigureSign(live, account, tx, ty, text);
        if (!res.ok) return fail(res.message);
        broadcastTileSnapshot(live, tx, ty);
        sendProfileUpdate(ws, account, res.notice);
        return { ok: true };
      }

      case 'furnace': {
        const action = p.action;
        if (action !== 'craft' && action !== 'collect' && action !== 'repair') {
          return fail('Invalid furnace action.');
        }
        const res = store.handleConfigureFurnace(live, account, tx, ty, {
          action,
          recipeId: optStr(p.recipeId),
          toolItemId: optInt(p.toolItemId),
        });
        if (!res.ok) return fail(res.message);
        broadcastTileSnapshot(live, tx, ty);
        if (action === 'collect') {
          broadcastWorld(live.state.name, {
            type: 'world_xp_updated',
            worldName: live.state.name,
            worldXp: live.state.worldXp ?? 0,
            worldLevel: live.state.worldLevel ?? 1,
            coreTokens: live.state.coreTokens ?? 0,
          });
        }
        sendProfileUpdate(ws, account, res.notice);
        return { ok: true };
      }

      case 'ore_crusher': {
        const action = p.action;
        if (action !== 'crush' && action !== 'collect') {
          return fail('Invalid Ore Crusher action.');
        }
        const res = store.handleConfigureOreCrusher(live, account, tx, ty, {
          action,
          recipeId: optStr(p.recipeId),
          batchQty: optInt(p.batchQty),
        });
        if (!res.ok) return fail(res.message);
        broadcastTileSnapshot(live, tx, ty);
        if (action === 'collect') {
          broadcastWorld(live.state.name, {
            type: 'world_xp_updated',
            worldName: live.state.name,
            worldXp: live.state.worldXp ?? 0,
            worldLevel: live.state.worldLevel ?? 1,
            coreTokens: live.state.coreTokens ?? 0,
          });
        }
        sendProfileUpdate(ws, account, res.notice);
        return { ok: true };
      }

      case 'bfg': {
        const action = p.action;
        if (action !== 'toggle' && action !== 'withdraw') {
          return fail('Invalid BFG collector action.');
        }
        const res = store.handleConfigureBfg(live, account, tx, ty, { action });
        if (!res.ok) return fail(res.message);
        broadcastTileSnapshot(live, tx, ty);
        sendProfileUpdate(ws, account, res.notice);
        return { ok: true };
      }

      case 'toggle_generator': {
        const generatorKind = p.generatorKind;
        if (
          (generatorKind !== 'atm' && generatorKind !== 'matteragen') ||
          typeof p.active !== 'boolean'
        ) {
          return fail('Invalid generator toggle request.');
        }
        const res = store.handleToggleGeneratorActive(
          live,
          account,
          generatorKind,
          tx,
          ty,
          p.active
        );
        if (!res.ok) return fail(res.message);
        broadcastTileSnapshot(live, tx, ty);
        sendProfileUpdate(ws, account, res.notice);
        return { ok: true };
      }

      case 'upgrade_matteragen': {
        const res = store.upgradeMatteragenEngine(account, live.state.name, tx, ty);
        if (!res.ok) return fail(res.message);
        broadcastTileSnapshot(live, tx, ty);
        broadcastWorld(live.state.name, {
          type: 'world_xp_updated',
          worldName: live.state.name,
          worldXp: live.state.worldXp ?? 0,
          worldLevel: live.state.worldLevel ?? 1,
          coreTokens: res.coreTokens,
        });
        sendProfileUpdate(ws, account, res.notice);
        return { ok: true };
      }

      case 'claim_matteragen': {
        const res = store.claimMatteragenEngine(account, live.state.name, tx, ty);
        if (!res.ok) return fail(res.message);
        broadcastTileSnapshot(live, tx, ty);
        if (res.worldXpUpdate) {
          broadcastWorld(live.state.name, {
            type: 'world_xp_updated',
            worldName: live.state.name,
            worldXp: res.worldXpUpdate.worldXp,
            worldLevel: res.worldXpUpdate.worldLevel,
            coreTokens: res.worldXpUpdate.coreTokens,
          });
        }
        sendProfileUpdate(ws, account, res.notice);
        return { ok: true };
      }

      case 'unlock_worldcore_furnace': {
        const res = store.unlockWorldCoreFurnace(account, live.state.name);
        if (!res.ok) return fail(res.message);
        broadcastTileSnapshot(live, res.tx, res.ty);
        broadcastWorld(live.state.name, {
          type: 'world_xp_updated',
          worldName: live.state.name,
          worldXp: live.state.worldXp ?? 0,
          worldLevel: live.state.worldLevel ?? 1,
          coreTokens: res.coreTokens,
          hasFurnaceExpansion: true,
        });
        sendProfileUpdate(ws, account, res.notice);
        return { ok: true };
      }

      case 'unlock_worldcore_vaultbox': {
        const res = store.unlockWorldCoreVaultbox(account, live.state.name, tx, ty);
        if (!res.ok) return fail(res.message);
        broadcastTileSnapshot(live, res.tx, res.ty);
        broadcastWorld(live.state.name, {
          type: 'world_xp_updated',
          worldName: live.state.name,
          worldXp: live.state.worldXp ?? 0,
          worldLevel: live.state.worldLevel ?? 1,
          coreTokens: live.state.coreTokens ?? 0,
          hasVaultboxExpansion: true,
        });
        sendProfileUpdate(ws, account, res.notice);
        return { ok: true };
      }

      case 'place_worldcore_fish_archive': {
        const res = store.unlockWorldCoreFishArchive(account, live.state.name, tx, ty);
        if (!res.ok) return fail(res.message);
        broadcastTileSnapshot(live, res.tx, res.ty);
        broadcastWorld(live.state.name, {
          type: 'world_xp_updated',
          worldName: live.state.name,
          worldXp: live.state.worldXp ?? 0,
          worldLevel: live.state.worldLevel ?? 1,
          coreTokens: live.state.coreTokens ?? 0,
          hasFishArchiveExpansion: true,
        });
        sendProfileUpdate(ws, account, res.notice);
        return { ok: true };
      }

      case 'shifter_orb': {
        const orbItemId = optInt(p.orbItemId);
        if (orbItemId === undefined) {
          return fail('Invalid Shifter Orb item.');
        }
        const res = store.handleApplyShifterOrb(live, account, tx, ty, orbItemId);
        if (!res.ok) return fail(res.message);
        broadcastWorld(live.state.name, {
          type: 'world_scenery_updated',
          worldName: live.state.name,
          sceneryTheme: res.sceneryTheme,
          orbItemId: res.orbItemId,
          appliedByName: account.name,
        });
        sendProfileUpdate(ws, account, res.notice);
        return { ok: true };
      }

      case 'configure_door': {
        const targetX = optInt(p.targetX);
        const targetY = optInt(p.targetY);
        if (targetX === undefined || targetY === undefined) {
          return fail('Invalid door coordinates.');
        }
        const res = store.handleConfigureDoor(
          live,
          account,
          tx,
          ty,
          targetX,
          targetY,
          optStr(p.label)
        );
        if (!res.ok) return fail(res.message);
        broadcastTileSnapshot(live, tx, ty);
        sendProfileUpdate(ws, account, res.notice);
        return { ok: true };
      }

      case 'use_door': {
        const res = store.handleUseDoor(live, account, tx, ty);
        if (!res.ok) return fail(res.message);
        session.lastTeleportAt = Date.now();
        sendTo(ws, {
          type: 'player_teleported',
          tx: res.targetX,
          ty: res.targetY,
          notice: res.notice,
        });
        broadcastWorld(live.state.name, { type: 'player_moved', player: res.remote }, ws);
        return { ok: true };
      }

      case 'vaultbox': {
        const action = p.action;
        if (action !== 'deposit' && action !== 'withdraw') {
          return fail('Invalid Vaultbox action.');
        }
        const res = store.handleConfigureVaultbox(live, account, tx, ty, {
          action,
          itemId: optInt(p.itemId),
          qty: optNum(p.qty),
          slotIndex: optInt(p.slotIndex),
          invIndex: optInt(p.invIndex),
          rodInstanceId: optStr(p.rodInstanceId),
          fishInstanceId: optStr(p.fishInstanceId),
        });
        if (!res.ok) return fail(res.message);
        broadcastTileSnapshot(live, tx, ty);
        sendProfileUpdate(ws, account, res.notice);
        return { ok: true };
      }

      case 'display_block': {
        const action = p.action;
        if (action !== 'store' && action !== 'withdraw') {
          return fail('Invalid Display Block action.');
        }
        const res = store.handleConfigureDisplayBlock(live, account, tx, ty, {
          action,
          itemId: optInt(p.itemId),
          invIndex: optInt(p.invIndex),
          rodInstanceId: optStr(p.rodInstanceId),
          fishInstanceId: optStr(p.fishInstanceId),
        });
        if (!res.ok) return fail(res.message);
        broadcastTileSnapshot(live, tx, ty);
        sendProfileUpdate(ws, account, res.notice);
        return { ok: true };
      }

      case 'guestbook': {
        const action = p.action;
        if (
          action !== 'post' &&
          action !== 'edit_title' &&
          action !== 'delete_entry' &&
          action !== 'wipe'
        ) {
          return fail('Invalid Guestbook action.');
        }
        const res = store.handleConfigureGuestbook(live, account, tx, ty, {
          action,
          message: optStr(p.message) ?? optStr(p.text),
          title: optStr(p.title),
          entryId: optStr(p.entryId),
        });
        if (!res.ok) return fail(res.message);
        broadcastTileSnapshot(live, tx, ty);
        sendProfileUpdate(ws, account, res.notice);
        return { ok: true };
      }

      case 'fish_archive': {
        const action = p.action;
        if (action !== 'deposit' && action !== 'deposit_all' && action !== 'withdraw') {
          return fail('Invalid Fish Archive action.');
        }
        const res = store.handleConfigureFishArchive(live, account, tx, ty, {
          action,
          itemId: optInt(p.itemId),
          invIndex: optInt(p.invIndex),
          fishInstanceId: optStr(p.fishInstanceId),
        });
        if (!res.ok) return fail(res.message);
        broadcastTileSnapshot(live, tx, ty);
        sendProfileUpdate(ws, account, res.notice);
        return { ok: true };
      }

      case 'mannequin': {
        const action = p.action;
        if (action !== 'equip' && action !== 'unequip') {
          return fail('Invalid Mannequin action.');
        }
        const res = store.handleConfigureMannequin(live, account, tx, ty, {
          slotKey: p.slotKey as any,
          action,
          invIndex: optInt(p.invIndex),
        });
        if (!res.ok) return fail(res.message);
        broadcastTileSnapshot(live, tx, ty);
        sendProfileUpdate(ws, account, res.notice);
        return { ok: true };
      }

      case 'world_core_access': {
        const res = store.handleConfigureWorldCoreAccess(live, account, {
          publicAccess: typeof p.publicAccess === 'boolean' ? p.publicAccess : undefined,
          addGuestName: optStr(p.addGuestName),
          removeGuestId: optStr(p.removeGuestId),
        });
        if (!res.ok) return fail(res.message);
        broadcastTileSnapshot(live, tx, ty);
        sendProfileUpdate(ws, account, res.notice);
        broadcastWorldsListPerSession();
        return { ok: true };
      }

      default:
        return fail('Unsupported tile action.');
    }
  }

  function processAuthenticatedClientAction(
    session: ClientSession,
    ws: WebSocket,
    account: PlayerAccount,
    msg: ClientMessage
  ): { ok: boolean; errorMessage?: string; pose?: ResumePosition } {
    if (msg.type === 'create_world') {
      if (session.worldName !== 'NEXUS') {
        const message = 'Visit the Nexus Landlord to create a realm.';
        sendTo(ws, { type: 'world_error', message });
        return { ok: false, errorMessage: message };
      }
      const result = store.createOwnedWorld(account, msg.worldName, Boolean(msg.terraBlast));
      if (!result.ok) {
        sendTo(ws, { type: 'world_error', message: result.message });
        return { ok: false, errorMessage: result.message };
      }
      const entered = enterWorldSession(session, ws, account, result.worldName, undefined, true);
      sendProfileUpdate(ws, account, result.notice);
      broadcastWorldsListPerSession();
      return entered.ok ? { ok: true } : { ok: false, errorMessage: entered.message };
    }

    if (msg.type === 'presence_state') {
      const now = Date.now();
      if (msg.state === 'background') {
        session.backgroundSince = session.backgroundSince ?? now;
      } else if (msg.state === 'active') {
        session.backgroundSince = null;
        session.isAfk = false;
        session.afkWarned = false;
        session.lastActivityAt = now;
      } else if (msg.state === 'afk') {
        session.isAfk = true;
      }
      return { ok: true };
    }

    // Track active player input for AFK detection (non-movement actions always count as activity)
    if (msg.type !== 'move' && msg.type !== 'list_worlds') {
      session.lastActivityAt = Date.now();
      session.isAfk = false;
      session.afkWarned = false;
    }

    if (msg.type === 'list_worlds') {
      sendTo(ws, { type: 'worlds_list', worlds: store.listWorldsForCaller(account) });
      return { ok: true };
    }

    if (msg.type === 'leave_world') {
      leaveCurrentWorld(session, true, { cleanupTemporary: Boolean(msg.cleanupTemporary) });
      return { ok: true };
    }

    if (msg.type === 'join_world') {
      const entered = enterWorldSession(session, ws, account, msg.worldName, msg.resumePosition, false);
      return entered.ok ? { ok: true } : { ok: false, errorMessage: entered.message };
    }

    if (msg.type === 'upgrade_fishing_rod') {
      const res = store.handleUpgradeFishingRod(account, msg.rodInstanceId);
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      sendProfileUpdate(ws, account, res.notice);
      return { ok: true };
    }

    if (msg.type === 'use_consumable') {
      if (isShifterOrbItem(msg.itemId)) {
        const message = 'Equip this Shifter Orb in your toolbar and tap directly on a placed Scenic Modulator.';
        sendTo(ws, { type: 'world_error', message });
        return { ok: false, errorMessage: message };
      }
      const res = store.handleUseConsumable(account, msg.itemId);
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      if (res.kind === 'mine_scroll' && res.mineWorldName) {
        const entered = enterWorldSession(session, ws, account, res.mineWorldName, undefined, true);
        sendProfileUpdate(ws, account, res.notice);
        return entered.ok ? { ok: true } : { ok: false, errorMessage: entered.message };
      }
      sendProfileUpdate(ws, account, res.notice);
      return { ok: true };
    }

    if (msg.type === 'exit_mine_shaft') {
      const targetReturn = session.worldName?.startsWith('RIFT_') ? 'NEXUS' : 'START';
      if (session.worldName?.startsWith('RIFT_')) {
        store.clearSavedPose('NEXUS', account.id);
      }
      const entered = enterWorldSession(session, ws, account, targetReturn, undefined, true);
      return entered.ok ? { ok: true } : { ok: false, errorMessage: entered.message };
    }

    if (msg.type === 'rift_action') {
      const res = store.handleRiftAction(account, msg.action, msg.tier);
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      if (msg.action === 'enter_rift' && res.riftWorldName) {
        const entered = enterWorldSession(session, ws, account, res.riftWorldName, undefined, true);
        sendProfileUpdate(ws, account, res.notice);
        return entered.ok ? { ok: true } : { ok: false, errorMessage: entered.message };
      }
      sendProfileUpdate(ws, account, res.notice);
      return { ok: true };
    }

    if (msg.type === 'exchange_action') {
      if (msg.action === 'list') {
        sendTo(ws, { type: 'exchange_updated', exchange: store.getExchangeSnapshot() });
        return { ok: true };
      }
      const res = store.handleExchangeAction(account, msg);
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      sendProfileUpdate(ws, account, res.notice);
      broadcastAll({ type: 'exchange_updated', exchange: store.getExchangeSnapshot() });
      if (res.sellerIdToNotify) {
        sendProfileToPlayerId(res.sellerIdToNotify, 'Global Exchange sale! Claim WL in your Vault.');
      }
      return { ok: true };
    }

    if (msg.type === 'splice_seeds') {
      const res = store.handleSplice(account, msg.seedA, msg.seedB);
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      sendProfileUpdate(ws, account, `Spliced ${res.resultName}!`);
      return { ok: true };
    }

    if (msg.type === 'buy_gem_store') {
      const res = store.handleBuyGemStore(account, msg.listingId, msg.txId);
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      sendProfileUpdate(ws, account, res.notice);
      return { ok: true };
    }

    if (msg.type === 'vendor_action') {
      const res = store.handleVendorAction(account, {
        action: msg.action,
        itemId: msg.itemId,
        qty: msg.qty,
        currency: msg.currency,
        cart: msg.cart,
      });
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      sendProfileUpdate(ws, account, res.notice);
      return { ok: true };
    }

    if (msg.type === 'equip_wearable') {
      const res = store.handleEquipWearable(account, msg.itemId);
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      sendProfileUpdate(ws, account, res.notice);
      if (session.worldName) {
        const live = store.getOrCreateWorld(session.worldName);
        const remote = live.players.get(account.id);
        if (remote) {
          remote.equipped = account.equipped;
          broadcastWorld(live.state.name, { type: 'player_moved', player: remote });
        }
      }
      return { ok: true };
    }

    if (msg.type === 'friend_action') {
      const res = store.handleFriendAction(account, msg.action, msg.targetNameOrId);
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      sendProfileUpdate(ws, account, res.notice);
      if (res.targetAccount) {
        sendProfileToPlayerId(res.targetAccount.id, `Friend update from ${account.name}`);
      }
      return { ok: true };
    }

    if (msg.type === 'claim_achievement') {
      const res = store.handleClaimAchievement(account, msg.achievementId);
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      sendProfileUpdate(ws, account, res.notice);
      return { ok: true };
    }

    if (msg.type === 'toggle_favorite_world') {
      const notice = store.handleToggleFavoriteWorld(account, msg.worldName);
      sendProfileUpdate(ws, account, notice);
      return { ok: true };
    }

    if (msg.type === 'update_game_config') {
      const res = store.updateGameConfig(account, msg.config);
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      broadcastAll({
        type: 'config_updated',
        gameConfig: res.gameConfig,
        notice: `Game configuration updated by ${account.name}.`,
      });
      for (const pid of res.reconciledPlayerIds) {
        sendProfileToPlayerId(pid);
      }
      for (const wName of res.reconciledWorldNames) {
        const lw = store.getExistingWorld(wName);
        if (lw) {
          broadcastWorld(wName, {
            type: 'world_xp_updated',
            worldName: wName,
            worldXp: lw.state.worldXp ?? 0,
            worldLevel: lw.state.worldLevel ?? 1,
            coreTokens: lw.state.coreTokens ?? 0,
          });
        }
      }
      if (isCloudSqlConfigured()) {
        void syncAppStateToSql('game_config', res.gameConfig as unknown as Record<string, unknown>);
      }
      return { ok: true };
    }

    if (msg.type === 'manage_announcement') {
      const res = store.manageAnnouncement(account, {
        action: msg.action,
        id: msg.id,
        direction: msg.direction,
        status: msg.status,
        broadcastToast: msg.broadcastToast,
        announcement: msg.announcement,
      });
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      broadcastAnnouncementsToSessions({
        allAnnouncements: res.announcements,
        publicAnnouncements: res.publicAnnouncements,
        notice: res.notice,
        broadcastBanner: res.broadcastBanner,
      });
      return { ok: true };
    }

    if (msg.type === 'admin_action') {
      const liveForAction = session.worldName ? store.getOrCreateWorld(session.worldName) : null;
      const res = store.handleAdminAction(account, liveForAction, {
        action: msg.action,
        itemId: msg.itemId,
        qty: msg.qty,
        items: msg.items,
        equipAfterGrant: msg.equipAfterGrant,
        targetPlayerId: msg.targetPlayerId,
        targetRole: msg.targetRole,
        gems: msg.gems,
        valueMode: msg.valueMode,
        alterbits: msg.alterbits,
        pixobytes: msg.pixobytes,
        xp: msg.xp,
        level: msg.level,
        cropMasteryLevel: msg.cropMasteryLevel,
        cropMasteryXp: msg.cropMasteryXp,
        farmablockMasteryLevel: msg.farmablockMasteryLevel,
        farmablockMasteryXp: msg.farmablockMasteryXp,
        slotIndex: msg.slotIndex,
        rodInstanceId: msg.rodInstanceId,
        rodHandlingQuality: msg.rodHandlingQuality,
        fishInstanceId: msg.fishInstanceId,
        tx: msg.tx,
        ty: msg.ty,
        tx2: msg.tx2,
        ty2: msg.ty2,
        layer: msg.layer,
        inventoryLayer: msg.inventoryLayer,
      });
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      if (res.configReset) {
        broadcastAll({
          type: 'config_updated',
          gameConfig: store.getGameConfig(),
          notice: res.notice,
        });
      }
      if (res.grownTiles && liveForAction) {
        for (const t of res.grownTiles) {
          broadcastTileSnapshot(liveForAction, t.tx, t.ty);
        }
      }
      if (res.updatedTiles && liveForAction) {
        for (const t of res.updatedTiles) {
          broadcastTileSnapshot(liveForAction, t.tx, t.ty);
        }
      }
      if (res.fullWorldSync) {
        const targetLive =
          msg.action === 'rebuild_nexus'
            ? store.getOrCreateWorld('NEXUS')
            : liveForAction;
        if (targetLive) {
          broadcastWorld(targetLive.state.name, {
            type: 'world_joined',
            world: targetLive.state,
            players: Array.from(targetLive.players.values()),
            drops: Array.from(targetLive.drops.values()),
            chatHistory: targetLive.chatHistory,
            resumed: false,
          });
        }
      }
      if (res.syncRemotePlayer) {
        const targetId = res.modifiedAccountId ?? account.id;
        for (const s of sessions) {
          if (s.account && s.account.id === targetId && s.worldName) {
            const live = store.getOrCreateWorld(s.worldName);
            const remote = live.players.get(targetId);
            if (remote) {
              broadcastWorld(live.state.name, { type: 'player_moved', player: remote });
            }
          }
        }
      }
      if (res.modifiedAccountId && res.modifiedAccountId !== account.id) {
        sendProfileToPlayerId(res.modifiedAccountId, `Admin update: ${res.notice}`);
      }
      sendProfileUpdate(ws, account, res.notice);
      return { ok: true };
    }

    if (msg.type === 'inspect_player') {
      const profile = store.getPublicPlayerProfile(msg.targetPlayerId);
      if (!profile) {
        const message = 'Player profile not found.';
        sendTo(ws, { type: 'world_error', message });
        return { ok: false, errorMessage: message };
      }
      sendTo(ws, { type: 'player_profile', profile });
      return { ok: true };
    }

    if (msg.type === 'trash_inventory_item') {
      const res = store.trashInventoryItem(account, {
        itemId: msg.itemId,
        qty: msg.qty,
        rodInstanceId: msg.rodInstanceId,
        fishInstanceId: msg.fishInstanceId,
      });
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      sendProfileUpdate(ws, account, res.notice);
      return { ok: true };
    }

    if (msg.type === 'drop_inventory_item') {
      if (!session.worldName) {
        const message = 'Join a world to drop items.';
        sendTo(ws, { type: 'world_error', message });
        return { ok: false, errorMessage: message };
      }
      const liveForDrop = store.getOrCreateWorld(session.worldName);
      const res = store.handleDropInventoryItem(liveForDrop, account, {
        itemId: msg.itemId,
        qty: msg.qty,
        rodInstanceId: msg.rodInstanceId,
        fishInstanceId: msg.fishInstanceId,
      });
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      broadcastWorld(liveForDrop.state.name, {
        type: 'drop_spawned',
        drop: res.drop,
      });
      sendProfileUpdate(ws, account, res.notice);
      return { ok: true };
    }

    if (msg.type === 'upgrade_inventory_slots') {
      const res = store.handleUpgradeInventorySlots(account);
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      sendProfileUpdate(ws, account, res.notice);
      return { ok: true };
    }

    if (!session.worldName) {
      return { ok: false, errorMessage: 'Player is not inside an active world.' };
    }
    const live: LiveWorld = store.getOrCreateWorld(session.worldName);
    const remote = live.players.get(account.id);
    if (!remote) {
      return { ok: false, errorMessage: 'Player presence not initialized in world.' };
    }

    if (msg.type === 'admin_list_entities') {
      if (account.role !== 'admin') {
        const message = 'Administrator role required.';
        sendTo(ws, { type: 'world_error', message });
        return { ok: false, errorMessage: message };
      }
      const snapshot = store.listWorldEntities(live, account);
      sendTo(ws, {
        type: 'world_entities',
        ...snapshot,
      });
      return { ok: true };
    }

    if (msg.type === 'admin_teleport_entity') {
      const res = store.handleAdminTeleportEntity(account, live, {
        entityKind: msg.entityKind,
        entityId: msg.entityId,
        targetTx: msg.targetTx,
        targetTy: msg.targetTy,
        summon: msg.summon,
      });
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      if (res.kind === 'player') {
        let targetWs: WebSocket | undefined;
        for (const s of sessions) {
          if (s.account?.id === res.playerId && s.worldName === live.state.name) {
            s.lastTeleportAt = Date.now();
            targetWs = s.ws;
            sendTo(s.ws, {
              type: 'player_teleported',
              tx: res.tx,
              ty: res.ty,
              notice: res.notice,
            });
          }
        }
        broadcastWorld(live.state.name, { type: 'player_moved', player: res.remote }, targetWs);
      } else {
        if (res.oldTx !== res.tx || res.oldTy !== res.ty) {
          broadcastTileSnapshot(live, res.oldTx, res.oldTy);
          broadcastTileSnapshot(live, res.tx, res.ty);
        }
      }
      sendTo(ws, {
        type: 'world_entities',
        ...res.snapshot,
        notice: res.notice,
      });
      return { ok: true };
    }

    if (msg.type === 'move') {
      // Ignore stale in-flight move packets sent right before a door or NEXUS teleport
      if (
        session.lastTeleportAt &&
        Date.now() - session.lastTeleportAt < 500 &&
        Math.hypot(msg.x - remote.x, msg.y - remote.y) > 192
      ) {
        const postTeleportPose: ResumePosition = {
          x: remote.x,
          y: remote.y,
          vx: remote.vx,
          vy: remote.vy,
          facing: remote.facing,
          grounded: remote.grounded,
        };
        return { ok: true, pose: postTeleportPose };
      }
      const maxPxX = (worldWidth(live.state) - 1) * TILE_SIZE;
      const maxPxY = (worldHeight(live.state) - 1) * TILE_SIZE;
      let nextX = Math.max(0, Math.min(maxPxX, msg.x));
      let nextY = Math.max(0, Math.min(maxPxY, msg.y));
      let nextVx = msg.vx;
      let nextVy = msg.vy;
      if (
        live.state.name === 'NEXUS' &&
        nextY > (worldHeight(live.state) - 4) * TILE_SIZE
      ) {
        nextX = live.state.spawnX * TILE_SIZE + 9;
        nextY = (live.state.spawnY + 1) * TILE_SIZE - 42;
        nextVx = 0;
        nextVy = 0;
      }
      const movedEnough =
        Math.hypot(nextX - remote.x, nextY - remote.y) > 1.5 ||
        Math.abs(nextVx) > 2 ||
        Math.abs(nextVy) > 2 ||
        Boolean(msg.punching);
      if (movedEnough) {
        session.lastActivityAt = Date.now();
        session.isAfk = false;
        session.afkWarned = false;
      }
      const stateChanged =
        Math.abs(nextX - remote.x) > 0.05 ||
        Math.abs(nextY - remote.y) > 0.05 ||
        nextVx !== remote.vx ||
        nextVy !== remote.vy ||
        msg.facing !== remote.facing ||
        msg.grounded !== remote.grounded ||
        Boolean(msg.punching) !== Boolean(remote.punching) ||
        Boolean(msg.placing) !== Boolean(remote.placing);

      remote.x = nextX;
      remote.y = nextY;
      remote.vx = nextVx;
      remote.vy = nextVy;
      remote.facing = msg.facing;
      remote.grounded = msg.grounded;
      remote.punching = msg.punching;
      remote.placing = Boolean(msg.placing);
      remote.equipped = account.equipped;
      const authoritativePose: ResumePosition = {
        x: remote.x,
        y: remote.y,
        vx: remote.vx,
        vy: remote.vy,
        facing: remote.facing,
        grounded: remote.grounded,
      };
      store.recordPlayerPose(live.state.name, account.id, authoritativePose);
      if (stateChanged) {
        broadcastWorld(live.state.name, { type: 'player_moved', player: remote }, ws);
      }
      const autoCollected = store.collectTouchedDropsForPlayer(live, account);
      if (autoCollected.length > 0) {
        for (const item of autoCollected) {
          if (item.partialRemaining && item.partialRemaining > 0) {
            broadcastWorld(live.state.name, { type: 'drop_spawned', drop: item.drop });
          } else {
            broadcastWorld(live.state.name, { type: 'drop_removed', dropId: item.drop.id });
          }
        }
        sendProfileUpdate(ws, account);
      }
      return { ok: true, pose: authoritativePose };
    }

    if (msg.type === 'punch_tile') {
      const adminEdit = account.role === 'admin' && Boolean(msg.adminEdit);
      const res = store.handlePunchTile(live, account, msg.tx, msg.ty, msg.toolItemId, adminEdit);
      if (!res.ok) {
        if (res.reason) sendTo(ws, { type: 'world_error', message: res.reason });
        return { ok: false, errorMessage: res.reason ?? 'Cannot break tile.' };
      }
      if (!res.broken && res.drops.length === 0) {
        broadcastWorld(live.state.name, {
          type: 'tile_damaged',
          tx: msg.tx,
          ty: msg.ty,
          hits: res.hits,
          maxHits: res.maxHits,
          layer: res.layer as 'fg' | 'bg' | 'plant',
        });
      } else {
        broadcastTileSnapshot(live, msg.tx, msg.ty);
        for (const d of res.drops) {
          broadcastWorld(live.state.name, { type: 'drop_spawned', drop: d });
        }
        if (res.worldXpUpdate) {
          broadcastWorld(live.state.name, {
            type: 'world_xp_updated',
            worldName: live.state.name,
            worldXp: res.worldXpUpdate.worldXp,
            worldLevel: res.worldXpUpdate.worldLevel,
            coreTokens: res.worldXpUpdate.coreTokens,
          });
        }
        if (res.riftProgressUpdate) {
          broadcastWorld(live.state.name, {
            type: 'rift_progress_updated',
            worldName: live.state.name,
            ...res.riftProgressUpdate,
          });
        }
        sendProfileUpdate(ws, account, res.notice);
      }
      return { ok: true };
    }

    if (msg.type === 'plow_tile') {
      const adminEdit = account.role === 'admin' && Boolean(msg.adminEdit);
      const res = store.handlePlowTile(live, account, msg.tx, msg.ty, adminEdit);
      if (!res.ok) {
        if (res.reason) sendTo(ws, { type: 'world_error', message: res.reason });
        return { ok: false, errorMessage: res.reason ?? 'Cannot plow tile.' };
      }
      broadcastTileSnapshot(live, msg.tx, msg.ty);
      if (res.worldXpUpdate) {
        broadcastWorld(live.state.name, {
          type: 'world_xp_updated',
          worldName: live.state.name,
          worldXp: res.worldXpUpdate.worldXp,
          worldLevel: res.worldXpUpdate.worldLevel,
          coreTokens: res.worldXpUpdate.coreTokens,
        });
      }
      sendProfileUpdate(ws, account, res.notice);
      return { ok: true };
    }

    if (msg.type === 'place_tile') {
      const adminEdit = account.role === 'admin' && Boolean(msg.adminEdit);
      const res = store.handlePlaceTile(live, account, msg.itemId, msg.tx, msg.ty, adminEdit);
      if (!res.ok) {
        if (res.reason) sendTo(ws, { type: 'world_error', message: res.reason });
        return { ok: false, errorMessage: res.reason ?? 'Cannot place tile.' };
      }
      broadcastTileSnapshot(live, msg.tx, msg.ty);
      sendProfileUpdate(ws, account, res.notice);
      return { ok: true };
    }

    if (msg.type === 'tile_action') {
      return dispatchTileAction(session, ws, live, account, msg.kind, msg.tx, msg.ty, msg.payload);
    }

    if (msg.type === 'configure_lock') {
      return dispatchTileAction(session, ws, live, account, 'lock', msg.tx, msg.ty, msg);
    }

    if (msg.type === 'configure_vending') {
      return dispatchTileAction(session, ws, live, account, 'vending', msg.tx, msg.ty, msg);
    }

    if (msg.type === 'buy_vending') {
      return dispatchTileAction(session, ws, live, account, 'buy_vending', msg.tx, msg.ty, msg);
    }

    if (msg.type === 'configure_sign') {
      return dispatchTileAction(session, ws, live, account, 'sign', msg.tx, msg.ty, msg);
    }

    if (msg.type === 'pickup_drop') {
      const res = store.handlePickupDrop(live, account, msg.dropId, msg.x, msg.y);
      if (!res.ok) {
        if (res.reason) sendTo(ws, { type: 'world_error', message: res.reason });
        return { ok: false, errorMessage: res.reason ?? 'Pickup failed.' };
      }
      if (res.partialRemaining && res.partialRemaining > 0) {
        broadcastWorld(live.state.name, { type: 'drop_spawned', drop: res.drop });
      } else {
        broadcastWorld(live.state.name, { type: 'drop_removed', dropId: res.drop.id });
      }
      sendProfileUpdate(ws, account);
      return { ok: true };
    }

    if (msg.type === 'configure_furnace') {
      return dispatchTileAction(session, ws, live, account, 'furnace', msg.tx, msg.ty, msg);
    }

    if (msg.type === 'configure_ore_crusher') {
      return dispatchTileAction(session, ws, live, account, 'ore_crusher', msg.tx, msg.ty, msg);
    }

    if (msg.type === 'configure_bfg') {
      return dispatchTileAction(session, ws, live, account, 'bfg', msg.tx, msg.ty, msg);
    }

    if (msg.type === 'upgrade_matteragen') {
      return dispatchTileAction(session, ws, live, account, 'upgrade_matteragen', msg.tx, msg.ty, {});
    }

    if (msg.type === 'claim_matteragen') {
      return dispatchTileAction(session, ws, live, account, 'claim_matteragen', msg.tx, msg.ty, {});
    }

    if (msg.type === 'toggle_generator_active') {
      return dispatchTileAction(session, ws, live, account, 'toggle_generator', msg.tx, msg.ty, {
        generatorKind: msg.kind,
        active: msg.active,
      });
    }

    if (msg.type === 'unlock_worldcore_furnace') {
      return dispatchTileAction(session, ws, live, account, 'unlock_worldcore_furnace', 0, 0, {});
    }

    if (msg.type === 'unlock_worldcore_vaultbox') {
      return dispatchTileAction(
        session,
        ws,
        live,
        account,
        'unlock_worldcore_vaultbox',
        msg.tx,
        msg.ty,
        {}
      );
    }

    if (msg.type === 'apply_shifter_orb') {
      return dispatchTileAction(session, ws, live, account, 'shifter_orb', msg.tx, msg.ty, msg);
    }

    if (msg.type === 'configure_door') {
      return dispatchTileAction(session, ws, live, account, 'configure_door', msg.tx, msg.ty, msg);
    }

    if (msg.type === 'use_door') {
      return dispatchTileAction(session, ws, live, account, 'use_door', msg.tx, msg.ty, {});
    }

    if (msg.type === 'nexus_teleport') {
      const res = store.handleNexusTeleport(live, account, msg.targetX, msg.targetY, msg.label);
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      session.lastTeleportAt = Date.now();
      sendTo(ws, {
        type: 'player_teleported',
        tx: res.targetX,
        ty: res.targetY,
        notice: res.notice,
      });
      broadcastWorld(live.state.name, { type: 'player_moved', player: res.remote }, ws);
      return { ok: true };
    }

    if (msg.type === 'use_entrance_portal') {
      if (live.state.name === 'NEXUS') {
        return { ok: true };
      }
      store.clearSavedPose('NEXUS', account.id);
      const entered = enterWorldSession(session, ws, account, 'NEXUS', undefined, false);
      return entered.ok ? { ok: true } : { ok: false, errorMessage: entered.message };
    }

    if (msg.type === 'configure_vaultbox') {
      return dispatchTileAction(session, ws, live, account, 'vaultbox', msg.tx, msg.ty, msg);
    }

    if (msg.type === 'place_worldcore_fish_archive') {
      return dispatchTileAction(
        session,
        ws,
        live,
        account,
        'place_worldcore_fish_archive',
        msg.tx,
        msg.ty,
        {}
      );
    }

    if (msg.type === 'configure_display_block') {
      return dispatchTileAction(session, ws, live, account, 'display_block', msg.tx, msg.ty, msg);
    }

    if (msg.type === 'configure_guestbook') {
      return dispatchTileAction(session, ws, live, account, 'guestbook', msg.tx, msg.ty, msg);
    }

    if (msg.type === 'configure_fish_archive') {
      return dispatchTileAction(session, ws, live, account, 'fish_archive', msg.tx, msg.ty, msg);
    }

    if (msg.type === 'cast_fishing') {
      const res = store.handleCastFishing(live, account, msg.tx, msg.ty, msg.rodItemId, msg.baitItemId);
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      broadcastWorld(live.state.name, {
        type: 'fishing_started',
        cast: {
          playerId: res.cast.playerId,
          playerName: res.cast.playerName,
          bobberTx: res.cast.bobberTx,
          bobberTy: res.cast.bobberTy,
          fluidType: res.cast.fluidType,
          depthTier: res.cast.depthTier,
          depthLevel: res.cast.effectiveDepth,
          waterColumnDepth: res.cast.waterColumnDepth,
          rodItemId: res.cast.rodItemId,
          baitItemId: res.cast.baitItemId,
          biting: false,
          startedAt: res.cast.startedAt,
        },
        modifiers: res.cast.modifiers,
        waitDurationSec: res.cast.waitDurationSec,
        bitePayload: res.cast.bitePayload,
      });
      sendProfileUpdate(ws, account);
      return { ok: true };
    }

    if (msg.type === 'fishing_hook') {
      const res = store.handleFishingHook(live, account);
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      if (res.instantCatch) {
        broadcastWorld(live.state.name, {
          type: 'fishing_ended',
          playerId: account.id,
          caughtItemId: res.caughtItemId,
          caughtName: res.caughtName,
          caughtDepth: res.depth,
          gemValue: res.gemValue,
          isInstantCatch: true,
        });
        sendProfileUpdate(ws, account, res.notice);
      }
      return { ok: true };
    }

    if (msg.type === 'fishing_complete') {
      const res = store.handleFishingComplete(live, account, msg.outcome);
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      broadcastWorld(live.state.name, {
        type: 'fishing_ended',
        playerId: account.id,
        caughtItemId: res.caughtItemId,
        caughtName: res.caughtName,
        weightGrams: res.weightGrams,
        sizeTier: res.sizeTier,
        caughtDepth: res.caughtDepth,
        gemValue: res.gemValue,
        fishingScoreGain: res.fishingScoreGain,
        depthTier: res.depthTier,
        reason: msg.outcome,
      });
      sendProfileUpdate(ws, account, res.notice || undefined);
      return { ok: true };
    }

    if (msg.type === 'reel_fishing') {
      const res = store.handleReelFishing(live, account);
      if (!res.ok) {
        sendTo(ws, { type: 'world_error', message: res.message });
        return { ok: false, errorMessage: res.message };
      }
      if (!res.finished) {
        return { ok: true };
      }
      broadcastWorld(live.state.name, {
        type: 'fishing_ended',
        playerId: account.id,
        caughtItemId: res.caughtItemId,
        caughtName: res.caughtName,
        depthTier: res.depthTier,
      });
      sendProfileUpdate(ws, account, res.notice);
      return { ok: true };
    }

    if (msg.type === 'chat_typing') {
      broadcastWorld(live.state.name, {
        type: 'player_typing',
        playerId: account.id,
        isTyping: Boolean(msg.isTyping),
      });
      return { ok: true };
    }

    if (msg.type === 'chat') {
      const chatMsg = store.handleChat(live, account, msg.text);
      if (chatMsg) {
        broadcastWorld(live.state.name, {
          type: 'player_typing',
          playerId: account.id,
          isTyping: false,
        });
        broadcastWorld(live.state.name, { type: 'chat_message', message: chatMsg });
        return { ok: true };
      }
      return { ok: false, errorMessage: 'Invalid or empty chat message.' };
    }

    return { ok: false, errorMessage: 'Unsupported action.' };
  }

  wss.on('connection', (ws) => {
    const now = Date.now();
    const session: ClientSession = {
      ws,
      account: null,
      worldName: null,
      lastSeenAt: now,
      lastActivityAt: now,
      backgroundSince: null,
      isAfk: false,
      afkWarned: false,
      wsToken: null,
      wsSessionId: null,
      authToken: null,
      sessionExpiresAt: null,
    };
    sessions.add(session);

    ws.on('pong', () => {
      session.lastSeenAt = Date.now();
    });

    ws.on('message', (raw) => {
      session.lastSeenAt = Date.now();
      let msg: ClientMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientMessage;
      } catch {
        return;
      }

      if (msg.type === 'hello') {
        const rawToken = typeof msg.token === 'string' ? msg.token.trim() : '';
        if (!rawToken) {
          sendTo(ws, { type: 'auth_error', message: 'Authentication token required.' });
          try {
            ws.close(4001, 'Unauthorized');
          } catch {
            // ignore
          }
          return;
        }
        let account: PlayerAccount | null = null;
        let resolvedAuthToken: string | null = null;
        const existingWsSession = validateWsSessionToken(rawToken);
        if (existingWsSession) {
          account = existingWsSession.account;
          resolvedAuthToken = existingWsSession.record.authToken;
        } else {
          const storeAccount = store.getAccountByToken(rawToken);
          if (storeAccount) {
            account = storeAccount;
            resolvedAuthToken = rawToken;
          }
        }
        if (!account || !resolvedAuthToken) {
          sendTo(ws, { type: 'auth_error', message: 'Session expired. Please log in again.' });
          try {
            ws.close(4001, 'Unauthorized');
          } catch {
            // ignore
          }
          return;
        }
        // Single-session enforcement (Pixel Worlds / Growtopia style):
        // Save progress & cleanly kick any older open socket for the same account
        for (const other of Array.from(sessions)) {
          if (other !== session && other.account?.id === account.id) {
            disconnectSessionCleanly(other, {
              explicitExit: true,
              kickPayload: {
                type: 'session_kicked',
                reason: 'other_device',
                message: 'Signed in from another device or tab. Your progress was saved.',
              },
              closeCode: 4002,
              closeReason: 'Signed in from another device',
              broadcastSystemChat: true,
            });
          }
        }

        if (session.wsSessionId) {
          activeWsSessions.delete(session.wsSessionId);
        }
        const issued = issueWsSessionToken(account.id, resolvedAuthToken);
        session.account = account;
        session.wsToken = issued.wsToken;
        session.wsSessionId = issued.record.sessionId;
        session.authToken = resolvedAuthToken;
        session.sessionExpiresAt = issued.record.expiresAt;
        session.lastActivityAt = Date.now();
        session.backgroundSince = null;
        session.isAfk = false;
        session.afkWarned = false;

        sendTo(ws, {
          type: 'welcome',
          playerId: account.id,
          playerName: account.name,
          email: account.email,
          role: account.role,
          gems: account.gems,
          alterbits: account.alterbits ?? 0,
          pixobytes: account.pixobytes ?? 0,
          xp: account.xp,
          level: account.level,
          cropMasteryXp: account.cropMasteryXp ?? 0,
          cropMasteryLevel: account.cropMasteryLevel ?? 1,
          farmablockMasteryXp: account.farmablockMasteryXp ?? 0,
          farmablockMasteryLevel: account.farmablockMasteryLevel ?? 1,
          inventory: account.inventory,
          equipped: account.equipped,
          stats: account.stats,
          claimedAchievements: account.claimedAchievements,
          friends: store.getFriendEntries(account),
          incomingRequests: account.incomingRequests,
          favoriteWorlds: account.favoriteWorlds,
          recentWorlds: account.recentWorlds,
          activeBuffs: store.pruneAndGetBuffs(account),
          unclaimedWl: account.unclaimedWl ?? 0,
          hasClaimedStarterLootbox: Boolean(account.hasClaimedStarterLootbox),
          maxInventorySlots: store.getMaxBackpackSlots(account),
          ownedWorldName: account.ownedWorldName ?? store.getUserPersonalWorld(account.id) ?? null,
          riftCompletions: { ...(account.riftCompletions ?? {}) },
          riftPermits: { ...(account.riftPermits ?? {}) },
          fishingScore: account.fishingScore ?? 0,
          isTestingAccount: store.isTestingAccount(account),
          gameConfig: store.getGameConfig(),
          exchange: store.getExchangeSnapshot(),
          announcements: store.getAnnouncements(account.role),
          sessionToken: issued.wsToken,
        });
        return;
      }

      if (msg.type === 'ping') {
        const currentWorld = session.worldName ? store.getExistingWorld(session.worldName) : null;
        const validated = session.wsToken ? validateWsSessionToken(session.wsToken) : null;
        const tokenMatchesIfProvided =
          typeof msg.sessionToken !== 'string' ||
          (Boolean(session.wsToken) && timingSafeEqualStr(msg.sessionToken, session.wsToken!));
        const isAuthenticated = Boolean(validated && session.account && tokenMatchesIfProvided);
        if (!isAuthenticated && session.wsToken) {
          clearSessionAuth(session);
        }
        sendTo(ws, {
          type: 'pong',
          clientTime: msg.clientTime,
          serverTime: Date.now(),
          worldName: session.worldName,
          worldRevision: currentWorld?.state.revision ?? null,
          playerCount: currentWorld?.players.size ?? undefined,
          authenticated: isAuthenticated,
          sessionExpiresAt: isAuthenticated && validated ? validated.record.expiresAt : null,
        });
        return;
      }

      const validatedSession = session.wsToken ? validateWsSessionToken(session.wsToken) : null;
      const providedSessionToken = typeof msg.sessionToken === 'string' ? msg.sessionToken : '';
      if (
        !validatedSession ||
        !session.account ||
        validatedSession.account.id !== session.account.id ||
        !providedSessionToken ||
        !session.wsToken ||
        !timingSafeEqualStr(providedSessionToken, session.wsToken)
      ) {
        clearSessionAuth(session);
        sendTo(ws, {
          type: 'auth_error',
          message: 'Session token missing, invalid, or expired. Please reconnect.',
        });
        if (typeof msg.ackId === 'string' && msg.ackId.length > 0) {
          sendTo(ws, {
            type: 'action_ack',
            ackId: msg.ackId,
            actionType: msg.type,
            ok: false,
            serverTime: Date.now(),
            worldName: session.worldName,
            worldRevision: null,
            errorMessage: 'Session token missing, invalid, or expired.',
          });
        }
        try {
          ws.close(4001, 'Unauthorized');
        } catch {
          // ignore
        }
        return;
      }

      session.account = validatedSession.account;
      const outcome = processAuthenticatedClientAction(session, ws, validatedSession.account, msg);
      if (typeof msg.ackId === 'string' && msg.ackId.length > 0) {
        const currentWorld = session.worldName ? store.getExistingWorld(session.worldName) : null;
        sendTo(ws, {
          type: 'action_ack',
          ackId: msg.ackId,
          actionType: msg.type,
          ok: outcome.ok,
          serverTime: Date.now(),
          worldName: session.worldName,
          worldRevision: currentWorld?.state.revision ?? null,
          ...(outcome.pose ? { pose: outcome.pose } : {}),
          ...(outcome.errorMessage ? { errorMessage: outcome.errorMessage } : {}),
        });
      }
    });

    ws.on('close', () => {
      disconnectSessionCleanly(session, { explicitExit: false });
    });
  });

  // Authoritative 250ms simulation tick: fluid CA, fishing bites/timeouts, furnace completion & mine timers
  const simTickTimer = setInterval(() => {
    const now = Date.now();
    const tick = store.tickAllWorlds(now);
    for (const fu of tick.fluidUpdates) {
      broadcastWorld(fu.worldName, { type: 'fluid_delta', deltas: fu.deltas });
    }
    for (const fb of tick.fishingBites) {
      const message: ServerMessage = {
        type: 'fishing_bite',
        playerId: fb.cast.playerId,
        bobberTx: fb.cast.bobberTx,
        bobberTy: fb.cast.bobberTy,
        depthTier: fb.cast.depthTier,
        effectiveDepth: fb.cast.effectiveDepth,
        bitePayload: fb.cast.bitePayload,
        modifiers: fb.cast.modifiers,
      };
      broadcastWorld(fb.worldName, message);
    }
    for (const fs of tick.fishingStates) {
      const message: ServerMessage = {
        type: 'fishing_progress',
        playerId: fs.cast.playerId,
        progress: Math.round(fs.cast.pullProgress),
        lineTension: fs.cast.lineTension,
        bobberOffset: fs.cast.bobberOffset,
        fightPattern: fs.cast.fightPattern ?? 'darting',
      };
      broadcastWorld(fs.worldName, message);
    }
    for (const ft of tick.fishingTimeouts) {
      const message: ServerMessage = { type: 'fishing_ended', playerId: ft.playerId };
      broadcastWorld(ft.worldName, message);
    }
    for (const cf of tick.completedFurnaces) {
      const lw = store.getExistingWorld(cf.worldName);
      if (lw) broadcastTileSnapshot(lw, cf.tx, cf.ty);
    }
    for (const co of tick.completedOreCrushers) {
      const lw = store.getExistingWorld(co.worldName);
      if (lw) broadcastTileSnapshot(lw, co.tx, co.ty);
    }
    for (const ce of tick.completedEngines) {
      const lw = store.getExistingWorld(ce.worldName);
      if (lw) broadcastTileSnapshot(lw, ce.tx, ce.ty);
    }
    for (const em of tick.expiredMines) {
      const isRift = em.worldName.startsWith('RIFT_');
      const returnWorld = isRift ? 'NEXUS' : 'START';
      for (const s of sessions) {
        if (s.worldName === em.worldName && s.account) {
          s.worldName = null;
          if (isRift) {
            store.clearSavedPose('NEXUS', s.account.id);
          }
          sendTo(s.ws, {
            type: 'mine_shaft_expired',
            worldName: em.worldName,
            message: isRift
              ? `Rift ${em.worldName} collapsed and vanished! Returning to NEXUS.`
              : `Mining Shaft ${em.worldName} collapsed! Returning to START.`,
          });
          enterWorldSession(s, s.ws, s.account, returnWorld, undefined, true);
        }
      }
    }
  }, 250);
  simTickTimer.unref();

  // Authoritative 2500ms BFG Auto-Collector tick
  const bfgTickTimer = setInterval(() => {
    const updates = store.tickBfgCollectors(Date.now());
    for (const u of updates) {
      const lw = store.getExistingWorld(u.worldName);
      if (!lw) continue;
      for (const t of u.harvestedTiles) broadcastTileSnapshot(lw, t.tx, t.ty);
      for (const t of u.collectorTiles) broadcastTileSnapshot(lw, t.tx, t.ty);
      for (const dropId of u.removedDropIds) {
        broadcastWorld(u.worldName, { type: 'drop_removed', dropId });
      }
    }
  }, 2500);
  bfgTickTimer.unref();

  // Authoritative 3000ms Live Presence Sync, Dirty-World Disk Save, Idle World Eviction, Liveness & AFK Sweep
  let evictionTickCounter = 0;
  const presenceSyncTimer = setInterval(() => {
    store.flushDirtyWorlds();
    evictionTickCounter += 1;
    if (evictionTickCounter % 20 === 0) {
      store.evictIdleWorlds();
    }
    const now = Date.now();
    const activeWorlds = new Set<string>();

    for (const s of Array.from(sessions)) {
      if (s.ws.readyState !== WebSocket.OPEN) {
        disconnectSessionCleanly(s, { explicitExit: false });
        continue;
      }
      if (now - s.lastSeenAt > DEAD_SOCKET_TIMEOUT_MS) {
        disconnectSessionCleanly(s, {
          explicitExit: false,
          terminateSocket: true,
        });
        continue;
      }
      if (s.backgroundSince !== null && now - s.backgroundSince > BACKGROUND_GRACE_MS) {
        disconnectSessionCleanly(s, {
          explicitExit: true,
          kickPayload: {
            type: 'session_kicked',
            reason: 'background_timeout',
            message: 'Paused while in background. All progress was saved.',
          },
          closeCode: 4003,
          closeReason: 'Background timeout',
        });
        continue;
      }
      if (s.worldName && s.account) {
        const idleMs = now - s.lastActivityAt;
        if (idleMs > AFK_KICK_MS) {
          const accName = s.account.name;
          store.persistPlayerAndWorldState(s.account.id, s.worldName);
          leaveCurrentWorld(s, true, {
            customLeaveText: `${accName} was disconnected due to inactivity.`,
          });
          sendTo(s.ws, {
            type: 'world_kicked',
            reason: 'afk_timeout',
            message: 'You were returned to the Hub due to inactivity. All progress was saved.',
          });
          s.lastActivityAt = now;
          s.isAfk = false;
          s.afkWarned = false;
          continue;
        }
        if (idleMs > AFK_WARN_MS && !s.afkWarned) {
          s.isAfk = true;
          s.afkWarned = true;
          sendTo(s.ws, {
            type: 'world_error',
            message: 'You are AFK. Move or act within 5 minutes to remain in this realm.',
          });
        }
      }
      try {
        s.ws.ping();
      } catch {
        // ignore
      }
      if (s.worldName) {
        activeWorlds.add(s.worldName);
      }
    }

    for (const wName of activeWorlds) {
      const lw = store.getExistingWorld(wName);
      if (!lw || lw.players.size === 0) continue;
      broadcastWorld(wName, {
        type: 'presence_sync',
        worldName: wName,
        players: Array.from(lw.players.values()),
        drops: Array.from(lw.drops.values()),
        revision: lw.state.revision,
      });
    }
  }, 3000);
  presenceSyncTimer.unref();

  let viteServer: { close: () => Promise<void> } | null = null;
  let shuttingDown = false;
  const flushOnExit = (signal?: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    try {
      for (const s of Array.from(sessions)) {
        if (s.ws.readyState === WebSocket.OPEN) {
          sendTo(s.ws, {
            type: 'session_kicked',
            reason: 'server_shutdown',
            message: 'Server is restarting. All progress has been saved.',
          });
        }
      }
      store.persistAllState();
    } catch {
      // ignore
    }
    const forceExit = setTimeout(() => {
      process.exit(0);
    }, 1500);
    if (typeof forceExit.unref === 'function') forceExit.unref();

    Promise.resolve()
      .then(() => viteServer?.close().catch(() => {}))
      .then(
        () =>
          new Promise<void>((resolve) => {
            try {
              wss.close(() => resolve());
            } catch {
              resolve();
            }
          })
      )
      .then(
        () =>
          new Promise<void>((resolve) => {
            try {
              server.close(() => resolve());
            } catch {
              resolve();
            }
          })
      )
      .finally(() => {
        if (signal) {
          process.exit(0);
        }
      });
  };
  process.once('SIGINT', () => flushOnExit('SIGINT'));
  process.once('SIGTERM', () => flushOnExit('SIGTERM'));

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ ok: false, message: 'API route not found.' });
  });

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

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Blockgrove authoritative server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
