/**
 * Alteria In-WebView Local Virtual Server (Offline Local Host).
 *
 * Runs Alteria's authoritative game rules, Homeworld v2 progression, Water Reservoir,
 * Production Power, Matteragen/ATM single-cycle generators, farming, mining, store,
 * and persistent profiles entirely on-device inside any browser or APK Mint WebView
 * with zero Node.js server or internet connection required.
 */

import {
  ATM_MIN_INTERVAL_MS,
  CATALOG,
  GEM_STORE_LISTINGS,
  ITEM_IDS,
  getItemDef,
  isCropBlock,
  isCropSeed,
  isShifterOrbItem,
  rollAtmGems,
  rollAtmIntervalMs,
} from '../catalog.ts';
import { ACHIEVEMENTS, getSceneryThemeForOrb, type PlayerStatKey } from '../catalogStore.ts';
import { DEFAULT_GAME_CONFIG, cloneGameConfig, sanitizeGameConfig, type GameConfig } from '../config.ts';
import { TILE_SIZE } from '../constants.ts';
import { registerLocalApiHandler } from '../../lib/connectionMode.ts';
import {
  ATM_POWER_MILLI_UNITS,
  FERTILITY_LEVELS,
  HOMEWORLD_CORE_X,
  HOMEWORLD_CORE_Y,
  HOMEWORLD_SCHEMA_VERSION,
  MAX_MATTERAGEN_CYCLE_LEVEL,
  MAX_MATTERAGEN_ENERGETIC_LEVEL,
  MAX_MATTERAGEN_YIELD_LEVEL,
  MAX_RESERVOIR_CAPACITY_LEVEL,
  MAX_RESERVOIR_REPLENISH_LEVEL,
  POWER_CAPACITY_LEVELS,
  WORLD_SIZE_TIERS,
  countActivePlowedPlots,
  createDefaultReservoirState,
  createMatteragenInstanceId,
  expandHomeworldGrid,
  getEffectiveMatteragenCycleMs,
  getEffectiveMatteragenPowerMilliUnits,
  getFertilityLevelSpec,
  getHomeworldPowerSummary,
  getMatteragenCycleLevel,
  getMatteragenEnergeticLevel,
  getMatteragenTrackUpgradeCost,
  getMatteragenYieldLevel,
  getPowerCapacitySpec,
  getProviderStatus,
  getReservoirCapacitySpec,
  getReservoirReplenishSpec,
  getWorldSizeTierSpec,
  isHomeworldSanctuaryHeadroom,
  isHomeworldV2,
  isInHomeworldBuildArea,
  isMatteragenItemId,
  isWaterReservoirAt,
  normalizeAtmRecord,
  normalizeMatteragenRecord,
  rollMatteragenYieldV2,
  syncReservoirState,
  type MatteragenUpgradeTrack,
} from '../homeworld.ts';
import type {
  AuthUserProfile,
  ChatMessage,
  ClientMessage,
  ExchangeSnapshot,
  InventorySlot,
  RemotePlayerState,
  ServerMessage,
  UserRole,
  WorldDrop,
  WorldSummary,
} from '../network.ts';
import type { EquippedWearables } from '../pixelArt.ts';
import {
  addXp,
  canPlaceTile,
  canPlaceWorldCoreFishArchive,
  canPlaceWorldCoreVaultbox,
  canPlowTile,
  getEntrancePortalAt,
  getMarketStandAt,
  getRiftTerminalAt,
  hasEditPermission,
  hasPlacementSupport,
  inBoundsWorld,
  isBedrockRowWorld,
  isDoorBlock,
  isIndestructiblePregenTile,
  tileIndexIn,
  worldXpForNextLevel,
} from '../rules.ts';
import { isSystemWorld } from '../expansion.ts';
import {
  APP_VERSION,
  createEmptyAdminPermissions,
  createFullAdminPermissions,
  type HostedServerMemberSummary,
  type HostedServerStatsSnapshot,
  type ServerIdentityInfo,
} from '../version.ts';
import {
  NEXUS_LAYOUT_VERSION,
  generateWorld,
  VAULTBOX_SLOT_COUNT,
  type WorldState,
} from '../worldGen.ts';
import { IndexedDbOfflineStore, type OfflineKvStore } from './indexedDbStore.ts';

function hydrateWorldDefaults(world: WorldState): WorldState {
  world.plants = world.plants ?? {};
  world.areaLocks = world.areaLocks ?? {};
  world.shareLocks = world.shareLocks ?? {};
  world.vendingMachines = world.vendingMachines ?? {};
  world.furnaces = world.furnaces ?? {};
  world.oreCrushers = world.oreCrushers ?? {};
  world.bfgCollectors = world.bfgCollectors ?? {};
  world.seedPots = world.seedPots ?? {};
  world.matteragenEngines = world.matteragenEngines ?? {};
  world.atmMachines = world.atmMachines ?? {};
  world.vaultboxes = world.vaultboxes ?? {};
  world.displayBlocks = world.displayBlocks ?? {};
  world.guestbooks = world.guestbooks ?? {};
  world.fishArchives = world.fishArchives ?? {};
  world.signs = world.signs ?? {};
  world.doorLinks = world.doorLinks ?? {};
  if (typeof world.revision !== 'number') world.revision = 1;
  if (typeof world.worldLevel !== 'number') world.worldLevel = 1;
  if (typeof world.worldXp !== 'number') world.worldXp = 0;
  if (typeof world.coreTokens !== 'number') world.coreTokens = 0;
  if (isHomeworldV2(world) && !world.reservoir) {
    world.reservoir = createDefaultReservoirState(Date.now());
  }
  return world;
}

interface OfflineAccountRecord {
  id: string;
  email: string;
  username: string;
  usernameLower: string;
  passwordHash: string;
  role: UserRole;
  gems: number;
  alterbits: number;
  pixobytes: number;
  xp: number;
  level: number;
  cropMasteryXp: number;
  cropMasteryLevel: number;
  farmablockMasteryXp: number;
  farmablockMasteryLevel: number;
  inventory: InventorySlot[];
  equipped: EquippedWearables;
  stats: Record<PlayerStatKey, number>;
  claimedAchievements: string[];
  favoriteWorlds: string[];
  recentWorlds: string[];
  unclaimedWl: number;
  hasClaimedStarterLootbox: boolean;
  maxInventorySlots: number;
  ownedWorldName: string | null;
  riftCompletions: Record<number, number>;
  riftPermits: Record<number, boolean>;
  fishingScore: number;
  createdAt: number;
}

interface OfflineSessionRecord {
  token: string;
  accountId: string;
  createdAt: number;
}

export interface AlteriaOfflineBackupV1 {
  format: 'alteria-offline-backup-v1';
  exportedAt: number;
  accounts: OfflineAccountRecord[];
  worlds: WorldState[];
  gameConfig: GameConfig;
}

const KEY_ACCOUNTS = 'accounts_v1';
const KEY_SESSIONS = 'sessions_v1';
const KEY_WORLD_INDEX = 'world_index_v1';
const KEY_WORLD_PREFIX = 'world_';
const KEY_CONFIG = 'game_config_v1';
const KEY_SERVER_META = 'local_server_meta_v1';

function createEmptyStats(): Record<PlayerStatKey, number> {
  return {
    blocksBroken: 0,
    blocksPlaced: 0,
    treesHarvested: 0,
    seedsSpliced: 0,
    storePurchases: 0,
    vendingTrades: 0,
    locksPlaced: 0,
    friendsAdded: 0,
    oresMined: 0,
    fishCaught: 0,
    itemsSmelted: 0,
    exchangeTrades: 0,
  };
}

function defaultInventory(): InventorySlot[] {
  return [
    { itemId: ITEM_IDS.FIST, qty: 1 },
    { itemId: ITEM_IDS.WRENCH, qty: 1 },
  ];
}

function simpleHashPassword(raw: string): string {
  // Deterministic salted FNV-1a + mixing for offline local profiles (works on file:// without crypto.subtle)
  const salted = `alteria-offline::${raw}::v1`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i << 1);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `off1_${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

function randomToken(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function buildDefaultExchange(): ExchangeSnapshot {
  return {
    listings: [],
    priceStats: {},
    totalWlBurned: 0,
    totalGemsCleared: 0,
  };
}

export class LocalVirtualServer {
  private kv: OfflineKvStore;
  private initialized = false;
  private initPromise: Promise<void> | null = null;

  private accounts = new Map<string, OfflineAccountRecord>();
  private sessions = new Map<string, OfflineSessionRecord>();
  private worlds = new Map<string, WorldState>();
  private worldDamage = new Map<string, Map<string, number>>();
  private worldDrops = new Map<string, Map<string, WorldDrop>>();
  private gameConfig: GameConfig = cloneGameConfig(DEFAULT_GAME_CONFIG);
  private nextDropSeq = 1;
  private localServerName = 'Offline Local Host';
  private startedAt = Date.now();

  // Active local socket connection
  private activeEmitter: ((msg: ServerMessage) => void) | null = null;
  private activeAccountId: string | null = null;
  private activeWorldName: string | null = null;
  private activePlayerPose: RemotePlayerState | null = null;
  private tickTimer: ReturnType<typeof setInterval> | null = null;

  constructor(store?: OfflineKvStore) {
    this.kv = store ?? new IndexedDbOfflineStore();
  }

  async ensureInitialized(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      const savedMeta = await this.kv.get<{ serverName?: string }>(KEY_SERVER_META);
      if (savedMeta?.serverName && typeof savedMeta.serverName === 'string') {
        const clean = savedMeta.serverName.trim().slice(0, 32);
        if (clean.length >= 2) this.localServerName = clean;
      }
      const savedAccounts = await this.kv.get<OfflineAccountRecord[]>(KEY_ACCOUNTS);
      if (Array.isArray(savedAccounts)) {
        for (const a of savedAccounts) {
          if (a && a.id) this.accounts.set(a.id, a);
        }
      }
      const savedSessions = await this.kv.get<OfflineSessionRecord[]>(KEY_SESSIONS);
      if (Array.isArray(savedSessions)) {
        for (const s of savedSessions) {
          if (s && s.token) this.sessions.set(s.token, s);
        }
      }
      const savedConfig = await this.kv.get<GameConfig>(KEY_CONFIG);
      if (savedConfig) {
        this.gameConfig = sanitizeGameConfig(savedConfig);
      }
      const worldNames = (await this.kv.get<string[]>(KEY_WORLD_INDEX)) ?? [];
      for (const wName of worldNames) {
        const w = await this.kv.get<WorldState>(KEY_WORLD_PREFIX + wName);
        if (w && w.name) {
          this.worlds.set(w.name.toUpperCase(), hydrateWorldDefaults(w));
        }
      }
      const existingNexus = this.worlds.get('NEXUS');
      if (!existingNexus || (existingNexus.nexusLayoutVersion ?? 0) !== NEXUS_LAYOUT_VERSION) {
        const nexus = hydrateWorldDefaults(generateWorld('NEXUS', false));
        this.worlds.set('NEXUS', nexus);
        await this.persistWorld(nexus);
      }
      this.initialized = true;
    })();
    return this.initPromise;
  }

  private async persistAccounts(): Promise<void> {
    await this.kv.set(KEY_ACCOUNTS, Array.from(this.accounts.values()));
  }

  private async persistSessions(): Promise<void> {
    await this.kv.set(KEY_SESSIONS, Array.from(this.sessions.values()));
  }

  private async persistWorld(world: WorldState): Promise<void> {
    const clean = world.name.toUpperCase();
    this.worlds.set(clean, world);
    await this.kv.set(KEY_WORLD_PREFIX + clean, world);
    await this.kv.set(KEY_WORLD_INDEX, Array.from(this.worlds.keys()));
  }

  private async deleteWorld(worldName: string): Promise<void> {
    const clean = worldName.toUpperCase();
    this.worlds.delete(clean);
    this.worldDamage.delete(clean);
    this.worldDrops.delete(clean);
    await this.kv.delete(KEY_WORLD_PREFIX + clean);
    await this.kv.set(KEY_WORLD_INDEX, Array.from(this.worlds.keys()));
  }

  private getLocalServerInfo(acc: OfflineAccountRecord | null): ServerIdentityInfo {
    const ownerAcc =
      Array.from(this.accounts.values()).find((a) => a.role === 'admin') ?? null;
    const isAdmin = Boolean(acc && acc.role === 'admin');
    return {
      serverId: 'offline_local',
      serverName: this.localServerName,
      serverType: 'offline_local',
      accessMode: 'public',
      ownerName: ownerAcc?.username ?? 'Local Device',
      isOwner: Boolean(isAdmin),
      isServerAdmin: Boolean(isAdmin),
      ...(isAdmin ? { adminPermissions: createFullAdminPermissions() } : {}),
      maxPlayers: 1,
      motd: 'On-device IndexedDB offline server host.',
    };
  }

  private buildLocalServerStats(caller: OfflineAccountRecord): HostedServerStatsSnapshot {
    const accountsList = Array.from(this.accounts.values());
    const ownerAcc = accountsList.find((a) => a.role === 'admin') ?? caller;
    const members: HostedServerMemberSummary[] = accountsList.map((a) => ({
      accountId: a.id,
      name: a.username,
      email: a.email,
      role: a.id === ownerAcc.id ? 'owner' : a.role === 'admin' ? 'admin' : 'player',
      isOnline: this.activeAccountId === a.id,
      isBanned: false,
      level: a.level,
      permissions: a.role === 'admin' ? createFullAdminPermissions() : createEmptyAdminPermissions(),
      lastSeenAt: a.createdAt,
    }));
    return {
      serverId: 'offline_local',
      serverName: this.localServerName,
      serverType: 'offline_local',
      version: APP_VERSION,
      accessMode: 'public',
      ownerName: ownerAcc.username,
      isOwner: caller.id === ownerAcc.id || caller.role === 'admin',
      onlinePlayers: this.activeAccountId ? 1 : 0,
      maxPlayers: 1,
      activeWorlds: this.activeWorldName ? 1 : 0,
      totalWorlds: this.worlds.size,
      registeredAccounts: this.accounts.size,
      uptimeMs: Date.now() - this.startedAt,
      motd: 'On-device IndexedDB offline server host.',
      storageMode: 'Offline IndexedDB (APK / WebView)',
      members,
      myPermissions: createFullAdminPermissions(),
    };
  }

  private toAuthUserProfile(acc: OfflineAccountRecord): AuthUserProfile {
    return {
      playerId: acc.id,
      playerName: acc.username,
      email: acc.email,
      role: acc.role,
      gems: acc.gems,
      alterbits: acc.alterbits,
      pixobytes: acc.pixobytes,
      xp: acc.xp,
      level: acc.level,
      cropMasteryXp: acc.cropMasteryXp,
      cropMasteryLevel: acc.cropMasteryLevel,
      farmablockMasteryXp: acc.farmablockMasteryXp,
      farmablockMasteryLevel: acc.farmablockMasteryLevel,
      inventory: acc.inventory.map((s) => ({ ...s })),
      equipped: { ...acc.equipped },
      stats: { ...acc.stats },
      claimedAchievements: [...acc.claimedAchievements],
      friends: [],
      incomingRequests: [],
      favoriteWorlds: [...acc.favoriteWorlds],
      recentWorlds: [...acc.recentWorlds],
      activeBuffs: [],
      unclaimedWl: acc.unclaimedWl,
      hasClaimedStarterLootbox: acc.hasClaimedStarterLootbox,
      maxInventorySlots: acc.maxInventorySlots,
      ownedWorldName: acc.ownedWorldName,
      riftCompletions: { ...acc.riftCompletions },
      riftPermits: { ...acc.riftPermits },
      fishingScore: acc.fishingScore,
      serverInfo: this.getLocalServerInfo(acc),
    };
  }

  private addInventory(acc: OfflineAccountRecord, itemId: number, qty: number): boolean {
    if (qty <= 0 || itemId === ITEM_IDS.AIR) return false;
    const existing = acc.inventory.find((s) => s.itemId === itemId);
    if (existing) {
      existing.qty += qty;
      return true;
    }
    if (acc.inventory.length >= acc.maxInventorySlots) return false;
    acc.inventory.push({ itemId, qty });
    return true;
  }

  private consumeInventory(acc: OfflineAccountRecord, itemId: number, qty: number): boolean {
    if (qty <= 0) return true;
    const idx = acc.inventory.findIndex((s) => s.itemId === itemId);
    if (idx < 0 || acc.inventory[idx].qty < qty) return false;
    acc.inventory[idx].qty -= qty;
    if (acc.inventory[idx].qty <= 0 && itemId !== ITEM_IDS.FIST && itemId !== ITEM_IDS.WRENCH) {
      acc.inventory.splice(idx, 1);
    }
    return true;
  }

  private extractToken(init?: RequestInit): string | null {
    const headers = init?.headers;
    let authHeader: string | null = null;
    if (headers instanceof Headers) {
      authHeader = headers.get('authorization') || headers.get('Authorization');
    } else if (Array.isArray(headers)) {
      const found = headers.find(([k]) => k.toLowerCase() === 'authorization');
      authHeader = found ? found[1] : null;
    } else if (headers && typeof headers === 'object') {
      const rec = headers as Record<string, string>;
      authHeader = rec.Authorization || rec.authorization || null;
    }
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7).trim();
    }
    return null;
  }

  private getAccountByToken(token: string | null): OfflineAccountRecord | null {
    if (!token) return null;
    const session = this.sessions.get(token);
    if (!session) return null;
    return this.accounts.get(session.accountId) ?? null;
  }

  private listWorldSummaries(caller: OfflineAccountRecord | null): WorldSummary[] {
    const out: WorldSummary[] = [];
    for (const w of this.worlds.values()) {
      const isOnlineHere = this.activeWorldName === w.name ? 1 : 0;
      const isOwned = Boolean(caller && w.worldLock?.ownerId === caller.id);
      const isSystem = isSystemWorld(w.name);
      if (!isSystem && !isOwned && !w.worldLock?.publicAccess && caller?.role !== 'admin') {
        continue;
      }
      out.push({
        name: w.name,
        playerCount: isOnlineHere,
        isPersonalRealm: Boolean(w.isPersonalRealm),
        accessKind: w.name === 'NEXUS' ? 'nexus' : isOwned ? 'home' : 'public',
        ownerName: w.worldLock?.ownerName ?? null,
        ownerId: w.worldLock?.ownerId ?? null,
        publicAccess: Boolean(w.worldLock?.publicAccess),
        width: w.width,
        height: w.height,
        worldLevel: w.worldLevel ?? 1,
        worldXp: w.worldXp ?? 0,
      });
    }
    out.sort((a, b) => {
      if (a.name === 'NEXUS') return -1;
      if (b.name === 'NEXUS') return 1;
      return a.name.localeCompare(b.name);
    });
    return out;
  }

  private jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // ---------------------------------------------------------------------------
  // REST API Handler (/api/*)
  // ---------------------------------------------------------------------------

  async handleApiRequest(rawPath: string, init?: RequestInit): Promise<Response> {
    await this.ensureInitialized();
    const url = new URL(rawPath.startsWith('http') ? rawPath : `http://local.host${rawPath.startsWith('/') ? rawPath : '/' + rawPath}`);
    const pathname = url.pathname;
    const method = (init?.method || 'GET').toUpperCase();
    const token = this.extractToken(init);
    const caller = this.getAccountByToken(token);

    let body: Record<string, unknown> = {};
    if (init?.body && typeof init.body === 'string') {
      try {
        body = JSON.parse(init.body) as Record<string, unknown>;
      } catch {
        body = {};
      }
    }

    if (pathname === '/api/health') {
      return this.jsonResponse({
        ok: true,
        mode: 'offline_local',
        version: APP_VERSION,
        worlds: this.worlds.size,
      });
    }

    if (pathname === '/api/server/info' && method === 'GET') {
      return this.jsonResponse({
        ok: true,
        version: APP_VERSION,
        serverInfo: this.getLocalServerInfo(caller),
      });
    }

    if (pathname === '/api/server/stats' && method === 'GET') {
      if (!caller || caller.role !== 'admin') {
        return this.jsonResponse(
          { ok: false, message: 'Forbidden: Local host administrator privileges required.' },
          403
        );
      }
      return this.jsonResponse({
        ok: true,
        stats: this.buildLocalServerStats(caller),
      });
    }

    if (pathname === '/api/servers/manage/settings' && method === 'POST') {
      if (!caller || caller.role !== 'admin') {
        return this.jsonResponse(
          { ok: false, message: 'Forbidden: Local host administrator privileges required.' },
          403
        );
      }
      const nextName = String(body.serverName ?? '').trim().slice(0, 32);
      if (nextName.length < 2) {
        return this.jsonResponse(
          { ok: false, message: 'Server name must be 2–32 characters.' },
          400
        );
      }
      this.localServerName = nextName;
      await this.kv.set(KEY_SERVER_META, { serverName: nextName });
      this.emitProfile(caller, `Renamed local server to ${nextName}.`);
      return this.jsonResponse({
        ok: true,
        notice: `Renamed local server to ${nextName}.`,
        serverInfo: this.getLocalServerInfo(caller),
        stats: this.buildLocalServerStats(caller),
      });
    }

    if (pathname === '/api/auth/register' && method === 'POST') {
      const username = String(body.username || '').trim().slice(0, 16);
      const rawEmail = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const email = rawEmail || (username ? `${username.toLowerCase()}@offline.pixabyte.local` : '');
      if (!username || password.length < 6) {
        return this.jsonResponse(
          { ok: false, message: 'Provide username and a password (min 6 chars).' },
          400
        );
      }
      const usernameLower = username.toLowerCase();
      for (const existing of this.accounts.values()) {
        if (existing.usernameLower === usernameLower || existing.email === email) {
          return this.jsonResponse(
            { ok: false, message: 'Username or email is already registered on this device.' },
            409
          );
        }
      }
      // First local device account is automatically granted 'admin' (local host owner)
      const isFirstLocalOwner = this.accounts.size === 0;
      const acc: OfflineAccountRecord = {
        id: randomToken('local_acc'),
        email,
        username,
        usernameLower,
        passwordHash: simpleHashPassword(password),
        role: isFirstLocalOwner ? 'admin' : 'player',
        gems: 0,
        alterbits: 0,
        pixobytes: 0,
        xp: 0,
        level: 1,
        cropMasteryXp: 0,
        cropMasteryLevel: 1,
        farmablockMasteryXp: 0,
        farmablockMasteryLevel: 1,
        inventory: defaultInventory(),
        equipped: {},
        stats: createEmptyStats(),
        claimedAchievements: [],
        favoriteWorlds: ['NEXUS'],
        recentWorlds: ['NEXUS'],
        unclaimedWl: 0,
        hasClaimedStarterLootbox: false,
        maxInventorySlots: 24,
        ownedWorldName: null,
        riftCompletions: {},
        riftPermits: {},
        fishingScore: 0,
        createdAt: Date.now(),
      };
      this.accounts.set(acc.id, acc);
      const sessToken = randomToken('local_sess');
      this.sessions.set(sessToken, { token: sessToken, accountId: acc.id, createdAt: Date.now() });
      await this.persistAccounts();
      await this.persistSessions();
      return this.jsonResponse({
        ok: true,
        token: sessToken,
        user: this.toAuthUserProfile(acc),
        gameConfig: cloneGameConfig(this.gameConfig),
      });
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      const identifier = String(body.identifier || body.email || body.username || '').trim().toLowerCase();
      const password = String(body.password || '');
      const hash = simpleHashPassword(password);
      let matched: OfflineAccountRecord | null = null;
      for (const acc of this.accounts.values()) {
        if ((acc.usernameLower === identifier || acc.email === identifier) && acc.passwordHash === hash) {
          matched = acc;
          break;
        }
      }
      if (!matched) {
        return this.jsonResponse(
          {
            ok: false,
            message: 'Invalid local profile credentials. Create a New Profile if this is your first offline launch.',
          },
          401
        );
      }
      const sessToken = randomToken('local_sess');
      this.sessions.set(sessToken, { token: sessToken, accountId: matched.id, createdAt: Date.now() });
      await this.persistSessions();
      return this.jsonResponse({
        ok: true,
        token: sessToken,
        user: this.toAuthUserProfile(matched),
        gameConfig: cloneGameConfig(this.gameConfig),
      });
    }

    if (pathname === '/api/auth/me' && method === 'GET') {
      if (!caller) return this.jsonResponse({ ok: false, message: 'Unauthorized' }, 401);
      return this.jsonResponse({
        ok: true,
        user: this.toAuthUserProfile(caller),
        gameConfig: cloneGameConfig(this.gameConfig),
      });
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      if (token) {
        this.sessions.delete(token);
        await this.persistSessions();
      }
      return this.jsonResponse({ ok: true });
    }

    if (pathname === '/api/worlds' && method === 'GET') {
      return this.jsonResponse({ ok: true, worlds: this.listWorldSummaries(caller) });
    }

    if (pathname === '/api/exchange' && method === 'GET') {
      return this.jsonResponse({ ok: true, exchange: buildDefaultExchange() });
    }

    if (pathname === '/api/announcements' && method === 'GET') {
      const now = Date.now();
      return this.jsonResponse({
        ok: true,
        announcements: [
          {
            id: 'offline_local_welcome',
            title: 'Offline Local Host Active',
            subtitle: 'On-Device Server · IndexedDB Save Storage',
            body: 'Alteria is running directly on your device using local IndexedDB storage. Head East in NEXUS to conjure your Homeworld v2 Sanctuary, or use Backup / Restore on the opening screen anytime!',
            category: 'update',
            accent: 'emerald',
            badge: 'LOCAL HOST',
            status: 'published',
            pinned: true,
            frontPageFeatured: true,
            createdAt: now,
            updatedAt: now,
            authorName: 'Local Host',
          },
        ],
      });
    }

    if (pathname === '/api/leaderboard/fishing' && method === 'GET') {
      const entries = Array.from(this.accounts.values())
        .filter((a) => a.fishingScore > 0)
        .sort((a, b) => b.fishingScore - a.fishingScore)
        .map((a) => ({
          playerId: a.id,
          playerName: a.username,
          score: a.fishingScore,
          updatedAt: Date.now(),
        }));
      return this.jsonResponse({ ok: true, entries });
    }

    if (pathname === '/api/session/disconnect' && method === 'POST') {
      return this.jsonResponse({ ok: true });
    }

    if (pathname === '/api/admin/users' && method === 'GET') {
      if (!caller || caller.role !== 'admin') return this.jsonResponse({ error: 'Forbidden' }, 403);
      return this.jsonResponse({
        ok: true,
        users: Array.from(this.accounts.values()).map((a) => ({
          id: a.id,
          name: a.username,
          email: a.email,
          role: a.role,
          level: a.level,
          gems: a.gems,
          alterbits: a.alterbits,
          ownedWorldName: a.ownedWorldName,
          isOnline: this.activeAccountId === a.id,
        })),
      });
    }

    return this.jsonResponse({ ok: false, error: `Unsupported offline endpoint: ${pathname}` }, 404);
  }

  // ---------------------------------------------------------------------------
  // In-Memory WebSocket Channel
  // ---------------------------------------------------------------------------

  connectSocket(emit: (msg: ServerMessage) => void): {
    send: (msg: ClientMessage) => void;
    close: () => void;
  } {
    this.activeEmitter = emit;
    this.startTickLoop();
    return {
      send: (msg: ClientMessage) => {
        void this.handleClientMessage(msg);
      },
      close: () => {
        if (this.activeEmitter === emit) {
          this.activeEmitter = null;
          this.activeAccountId = null;
          this.activeWorldName = null;
          this.activePlayerPose = null;
          this.stopTickLoop();
        }
      },
    };
  }

  private emit(msg: ServerMessage): void {
    if (this.activeEmitter) {
      this.activeEmitter(msg);
    }
  }

  private emitProfile(acc: OfflineAccountRecord, notice?: string): void {
    const p = this.toAuthUserProfile(acc);
    this.emit({
      type: 'profile_updated',
      gems: p.gems,
      alterbits: p.alterbits,
      pixobytes: p.pixobytes,
      xp: p.xp,
      level: p.level,
      cropMasteryXp: p.cropMasteryXp,
      cropMasteryLevel: p.cropMasteryLevel,
      farmablockMasteryXp: p.farmablockMasteryXp,
      farmablockMasteryLevel: p.farmablockMasteryLevel,
      role: p.role,
      email: p.email,
      inventory: p.inventory,
      equipped: p.equipped,
      stats: p.stats,
      claimedAchievements: p.claimedAchievements,
      friends: p.friends,
      incomingRequests: p.incomingRequests,
      favoriteWorlds: p.favoriteWorlds,
      recentWorlds: p.recentWorlds,
      activeBuffs: p.activeBuffs,
      unclaimedWl: p.unclaimedWl,
      hasClaimedStarterLootbox: p.hasClaimedStarterLootbox,
      maxInventorySlots: p.maxInventorySlots,
      ownedWorldName: p.ownedWorldName,
      riftCompletions: p.riftCompletions,
      riftPermits: p.riftPermits,
      fishingScore: p.fishingScore,
      serverInfo: p.serverInfo,
      ...(notice ? { notice } : {}),
    });
  }

  private emitHomeworldState(world: WorldState, notice?: string): void {
    this.emit({
      type: 'homeworld_state_updated',
      worldName: world.name,
      homeworldSchemaVersion: world.homeworldSchemaVersion ?? HOMEWORLD_SCHEMA_VERSION,
      sizeTier: world.sizeTier ?? 1,
      buildWidth: world.buildWidth ?? world.width,
      buildHeight: world.buildHeight ?? world.height,
      fertilityLevel: world.fertilityLevel ?? 1,
      powerCapacityLevel: world.powerCapacityLevel ?? 1,
      reservoir: world.reservoir ?? createDefaultReservoirState(Date.now()),
      coreTokens: world.coreTokens ?? 0,
      worldLevel: world.worldLevel ?? 1,
      worldXp: world.worldXp ?? 0,
      revision: world.revision,
      ...(notice ? { notice } : {}),
    });
  }

  private emitTileUpdate(world: WorldState, tx: number, ty: number): void {
    const idx = tileIndexIn(world, tx, ty);
    const key = `${tx},${ty}`;
    this.emit({
      type: 'tile_updated',
      tx,
      ty,
      fg: world.fg[idx],
      bg: world.bg[idx],
      plant: world.plants[key] ?? null,
      worldLock: world.worldLock && world.worldLock.x === tx && world.worldLock.y === ty ? world.worldLock : null,
      matteragenEngine: world.matteragenEngines?.[key] ?? null,
      atmMachine: world.atmMachines?.[key] ?? null,
      vaultbox: world.vaultboxes?.[key] ?? null,
      fishArchive: world.fishArchives?.[key] ?? null,
      signText: world.signs?.[key] ?? null,
      doorLink: world.doorLinks?.[key] ?? null,
      revision: world.revision,
    });
  }

  private startTickLoop(): void {
    this.stopTickLoop();
    if (typeof setInterval === 'undefined') return;
    this.tickTimer = setInterval(() => {
      void this.tickActiveWorld(Date.now());
    }, 1000);
    const maybeTimer = this.tickTimer as unknown as { unref?: () => void };
    if (typeof maybeTimer.unref === 'function') {
      maybeTimer.unref();
    }
  }

  private stopTickLoop(): void {
    if (this.tickTimer !== null) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  async tickActiveWorld(now = Date.now()): Promise<void> {
    if (!this.activeWorldName) return;
    const world = this.worlds.get(this.activeWorldName);
    if (!world) return;
    let changed = false;

    if (isHomeworldV2(world) && world.reservoir) {
      const cap = getReservoirCapacitySpec(world.reservoir.capacityLevel);
      if (world.reservoir.storedMl < cap.maxMl) {
        const synced = syncReservoirState(world.reservoir, now);
        if (synced.storedMl !== world.reservoir.storedMl) {
          world.reservoir = synced;
          changed = true;
        }
      }
    }

    if (world.matteragenEngines) {
      for (const eng of Object.values(world.matteragenEngines)) {
        if (getProviderStatus(eng) !== 'active') continue;
        const cycleLv = getMatteragenCycleLevel(eng);
        const yieldLv = getMatteragenYieldLevel(eng);
        const interval = getEffectiveMatteragenCycleMs(eng.typeId, cycleLv);
        const startedAt = eng.cycleStartedAtMs || eng.lastHarvestMs || eng.placedAtMs || now;
        if (now - startedAt >= interval) {
          eng.status = 'ready';
          eng.isReady = true;
          eng.active = false;
          eng.reservedPowerMilliUnits = 0;
          eng.storedDrops = rollMatteragenYieldV2(eng.typeId, yieldLv);
          changed = true;
        }
      }
    }

    if (world.atmMachines) {
      for (const atm of Object.values(world.atmMachines)) {
        if (getProviderStatus(atm) !== 'active') continue;
        const interval = atm.intervalMs || ATM_MIN_INTERVAL_MS;
        const startedAt = atm.cycleStartedAtMs || atm.lastHarvestMs || atm.placedAtMs || now;
        if (now - startedAt >= interval) {
          atm.status = 'ready';
          atm.isReady = true;
          atm.active = false;
          atm.reservedPowerMilliUnits = 0;
          atm.storedGems = rollAtmGems();
          changed = true;
        }
      }
    }

    if (changed) {
      world.revision += 1;
      await this.persistWorld(world);
      this.emitHomeworldState(world);
    }
  }

  private getOrCreateWorld(worldName: string): WorldState {
    const clean = worldName.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 20) || 'NEXUS';
    let w = this.worlds.get(clean);
    if (!w) {
      w = hydrateWorldDefaults(generateWorld(clean, false));
      this.worlds.set(clean, w);
    }
    return w;
  }

  private createOwnedHomeworld(acc: OfflineAccountRecord, rawName: string): { ok: true; world: WorldState; notice: string } | { ok: false; message: string } {
    const clean = rawName.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 20);
    if (clean.length < 2) {
      return { ok: false, message: 'Homeworld name must be 2–20 letters or numbers.' };
    }
    if (isSystemWorld(clean)) {
      return { ok: false, message: 'That name is reserved for a system world.' };
    }
    if (acc.ownedWorldName && this.worlds.has(acc.ownedWorldName)) {
      return { ok: false, message: `You already own Homeworld ${acc.ownedWorldName}.` };
    }
    if (this.worlds.has(clean)) {
      return { ok: false, message: `World ${clean} already exists on this device.` };
    }
    const world = hydrateWorldDefaults(
      generateWorld(clean, false, {
        isPersonalWorld: true,
        includeStarterLootbox: !acc.hasClaimedStarterLootbox,
      })
    );
    world.homeworldSchemaVersion = HOMEWORLD_SCHEMA_VERSION;
    world.isPersonalRealm = true;
    world.worldLock = {
      x: HOMEWORLD_CORE_X,
      y: HOMEWORLD_CORE_Y,
      lockItemId: ITEM_IDS.WORLD_CORE,
      ownerId: acc.id,
      ownerName: acc.username,
      editors: [],
      editorNames: {},
      guests: [],
      guestNames: {},
      publicAccess: false,
    };
    world.reservoir = createDefaultReservoirState(Date.now());
    this.worlds.set(clean, world);
    acc.ownedWorldName = clean;
    if (!acc.favoriteWorlds.includes(clean)) acc.favoriteWorlds.push(clean);
    if (!acc.recentWorlds.includes(clean)) acc.recentWorlds.unshift(clean);
    return {
      ok: true,
      world,
      notice: `Homeworld Sanctuary ${clean} created! Break the Starter Supply Lootbox on your Sanctuary Plaza.`,
    };
  }

  private awardXp(acc: OfflineAccountRecord, world: WorldState, amount: number): void {
    const res = addXp(acc.xp, acc.level, amount);
    acc.xp = res.xp;
    acc.level = res.level;
    if (world.worldLock && world.worldLock.ownerId === acc.id) {
      world.worldXp = (world.worldXp ?? 0) + amount;
      let nextReq = worldXpForNextLevel(world.worldLevel ?? 1, this.gameConfig.datasets?.worldCoreXp);
      while (world.worldXp >= nextReq) {
        world.worldXp -= nextReq;
        world.worldLevel = (world.worldLevel ?? 1) + 1;
        world.coreTokens = (world.coreTokens ?? 0) + 2;
        nextReq = worldXpForNextLevel(world.worldLevel, this.gameConfig.datasets?.worldCoreXp);
      }
    }
  }

  private sendAck(msg: ClientMessage, ok: boolean, errorMessage?: string): void {
    const meta = msg as ClientMessage & { ackId?: string };
    if (!meta.ackId) return;
    const world = this.activeWorldName ? this.worlds.get(this.activeWorldName) : null;
    this.emit({
      type: 'action_ack',
      ackId: meta.ackId,
      actionType: msg.type,
      ok,
      serverTime: Date.now(),
      worldName: world?.name ?? null,
      worldRevision: world?.revision ?? null,
      ...(errorMessage ? { errorMessage } : {}),
    });
  }

  async handleClientMessage(msg: ClientMessage): Promise<void> {
    await this.ensureInitialized();

    if (msg.type === 'hello') {
      const acc = this.getAccountByToken(msg.token);
      if (!acc) {
        this.emit({ type: 'auth_error', message: 'Offline local session expired. Please sign in again.' });
        return;
      }
      this.activeAccountId = acc.id;
      const profile = this.toAuthUserProfile(acc);
      this.emit({
        type: 'welcome',
        ...profile,
        gameConfig: cloneGameConfig(this.gameConfig),
        exchange: buildDefaultExchange(),
        sessionToken: randomToken('local_ws'),
      });
      this.emit({ type: 'worlds_list', worlds: this.listWorldSummaries(acc) });
      return;
    }

    if (msg.type === 'ping') {
      const world = this.activeWorldName ? this.worlds.get(this.activeWorldName) : null;
      this.emit({
        type: 'pong',
        clientTime: msg.clientTime,
        serverTime: Date.now(),
        worldName: world?.name ?? null,
        worldRevision: world?.revision ?? null,
        playerCount: this.activeAccountId ? 1 : 0,
        authenticated: Boolean(this.activeAccountId),
      });
      return;
    }

    const acc = this.activeAccountId ? this.accounts.get(this.activeAccountId) ?? null : null;
    if (!acc) {
      this.sendAck(msg, false, 'Not authenticated.');
      return;
    }

    if (msg.type === 'list_worlds') {
      this.emit({ type: 'worlds_list', worlds: this.listWorldSummaries(acc) });
      return;
    }

    if (msg.type === 'join_world') {
      const world = this.getOrCreateWorld(msg.worldName);
      if (isHomeworldV2(world) && world.reservoir) {
        world.reservoir = syncReservoirState(world.reservoir, Date.now());
      }
      this.activeWorldName = world.name;
      acc.recentWorlds = [world.name, ...acc.recentWorlds.filter((w) => w !== world.name)].slice(0, 12);
      await this.persistWorld(world);
      await this.persistAccounts();

      const spawnX = msg.resumePosition?.x ?? world.spawnX * TILE_SIZE;
      const spawnY = msg.resumePosition?.y ?? (world.spawnY - 1) * TILE_SIZE;
      const pose: RemotePlayerState = {
        id: acc.id,
        name: acc.username,
        role: acc.role,
        level: acc.level,
        x: spawnX,
        y: spawnY,
        vx: 0,
        vy: 0,
        facing: 1,
        grounded: true,
        punching: false,
        shirtColor: '#38bdf8',
        equipped: { ...acc.equipped },
      };
      this.activePlayerPose = pose;

      const drops = Array.from(this.worldDrops.get(world.name)?.values() ?? []);
      this.emit({
        type: 'world_joined',
        world: structuredClone(world),
        players: [pose],
        drops,
        chatHistory: [],
      });
      this.sendAck(msg, true);
      return;
    }

    if (msg.type === 'create_world') {
      const res = this.createOwnedHomeworld(acc, msg.worldName);
      if (!res.ok) {
        this.emit({ type: 'world_error', message: res.message });
        this.sendAck(msg, false, res.message);
        return;
      }
      await this.persistWorld(res.world);
      await this.persistAccounts();
      this.emitProfile(acc, res.notice);
      this.emit({ type: 'worlds_list', worlds: this.listWorldSummaries(acc) });
      // Auto-join the newly created Homeworld Sanctuary
      await this.handleClientMessage({ type: 'join_world', worldName: res.world.name });
      this.sendAck(msg, true);
      return;
    }

    if (msg.type === 'leave_world') {
      this.activeWorldName = null;
      this.activePlayerPose = null;
      this.sendAck(msg, true);
      return;
    }

    if (msg.type === 'move') {
      if (this.activePlayerPose) {
        this.activePlayerPose.x = msg.x;
        this.activePlayerPose.y = msg.y;
        this.activePlayerPose.vx = msg.vx;
        this.activePlayerPose.vy = msg.vy;
        this.activePlayerPose.facing = msg.facing;
        this.activePlayerPose.grounded = msg.grounded;
      }
      return;
    }

    if (msg.type === 'toggle_favorite_world') {
      const clean = msg.worldName.trim().toUpperCase();
      if (acc.favoriteWorlds.includes(clean)) {
        acc.favoriteWorlds = acc.favoriteWorlds.filter((w) => w !== clean);
      } else {
        acc.favoriteWorlds.push(clean);
      }
      await this.persistAccounts();
      this.emitProfile(acc);
      return;
    }

    if (msg.type === 'chat') {
      const text = msg.text.trim().slice(0, 200);
      if (!text) return;
      const chatMsg: ChatMessage = {
        id: randomToken('chat'),
        senderId: acc.id,
        senderName: acc.username,
        text,
        timestamp: Date.now(),
      };
      this.emit({ type: 'chat_message', message: chatMsg });
      return;
    }

    if (msg.type === 'equip_wearable') {
      const def = getItemDef(msg.itemId);
      if (!def || def.category !== 'wearable') return;
      const slot = def.wearableSlot;
      if (!slot) return;
      const cur = (acc.equipped as Record<string, number | undefined>)[slot];
      if (cur === msg.itemId) {
        delete (acc.equipped as Record<string, number | undefined>)[slot];
      } else {
        (acc.equipped as Record<string, number | undefined>)[slot] = msg.itemId;
      }
      await this.persistAccounts();
      this.emitProfile(acc);
      return;
    }

    if (msg.type === 'buy_gem_store') {
      const listing = GEM_STORE_LISTINGS.find((l) => l.id === msg.listingId);
      if (!listing) {
        this.emit({ type: 'world_error', message: 'Store listing not found.' });
        return;
      }
      if (acc.gems < listing.gemPrice) {
        this.emit({ type: 'world_error', message: `Need ${listing.gemPrice.toLocaleString()} Gems.` });
        return;
      }
      acc.gems -= listing.gemPrice;
      acc.stats.storePurchases += 1;
      for (const grant of listing.grants) {
        this.addInventory(acc, grant.itemId, grant.qty);
      }
      await this.persistAccounts();
      this.emitProfile(acc, `Purchased ${listing.name}!`);
      return;
    }

    if (msg.type === 'claim_achievement') {
      const ach = ACHIEVEMENTS.find((a) => a.id === msg.achievementId);
      if (!ach || acc.claimedAchievements.includes(ach.id)) return;
      acc.claimedAchievements.push(ach.id);
      acc.gems += ach.gemReward ?? 0;
      await this.persistAccounts();
      this.emitProfile(acc, `Claimed achievement: ${ach.name}!`);
      return;
    }

    if (msg.type === 'upgrade_inventory_slots') {
      const cost = 250;
      if (acc.gems < cost || acc.maxInventorySlots >= 60) {
        this.emit({ type: 'world_error', message: 'Insufficient Gems or Backpack already at max slots.' });
        return;
      }
      acc.gems -= cost;
      acc.maxInventorySlots += 4;
      await this.persistAccounts();
      this.emitProfile(acc, `Expanded Backpack to ${acc.maxInventorySlots} slots!`);
      return;
    }

    if (msg.type === 'update_game_config' && acc.role === 'admin') {
      this.gameConfig = sanitizeGameConfig(msg.config);
      await this.kv.set(KEY_CONFIG, this.gameConfig);
      this.emit({ type: 'config_updated', gameConfig: cloneGameConfig(this.gameConfig), notice: 'Local host config updated.' });
      return;
    }

    // World-scoped actions below
    const world = this.activeWorldName ? this.worlds.get(this.activeWorldName) ?? null : null;
    if (!world) {
      this.sendAck(msg, false, 'Not in a world.');
      return;
    }

    if (msg.type === 'use_entrance_portal') {
      await this.handleClientMessage({ type: 'join_world', worldName: 'NEXUS' });
      return;
    }

    if (msg.type === 'nexus_teleport') {
      this.emit({ type: 'player_teleported', tx: msg.targetX, ty: msg.targetY, notice: msg.label });
      return;
    }

    if (msg.type === 'pickup_drop') {
      const drops = this.worldDrops.get(world.name);
      const drop = drops?.get(msg.dropId);
      if (!drop) return;
      drops!.delete(msg.dropId);
      if (drop.isGem) {
        acc.gems += drop.qty;
      } else {
        this.addInventory(acc, drop.itemId, drop.qty);
      }
      await this.persistAccounts();
      this.emit({ type: 'drop_removed', dropId: drop.id });
      this.emitProfile(acc);
      return;
    }

    if (msg.type === 'plow_tile') {
      const adminEdit = acc.role === 'admin' && Boolean(msg.adminEdit);
      const ctx = {
        id: acc.id,
        x: this.activePlayerPose?.x ?? 0,
        y: this.activePlayerPose?.y ?? 0,
        adminWorldEdit: adminEdit,
      };
      const check = canPlowTile(world, ctx, msg.tx, msg.ty, 6);
      if (!check.ok) {
        this.emit({ type: 'world_error', message: check.reason || 'Cannot plow here.' });
        this.sendAck(msg, false, check.reason);
        return;
      }
      const idx = tileIndexIn(world, msg.tx, msg.ty);
      world.fg[idx] = ITEM_IDS.PLOWED_DIRT_SOIL;
      world.revision += 1;
      await this.persistWorld(world);
      this.emitTileUpdate(world, msg.tx, msg.ty);
      this.sendAck(msg, true);
      return;
    }

    if (msg.type === 'place_tile') {
      const adminEdit = acc.role === 'admin' && Boolean(msg.adminEdit);
      const ctx = {
        id: acc.id,
        x: this.activePlayerPose?.x ?? 0,
        y: this.activePlayerPose?.y ?? 0,
        adminWorldEdit: adminEdit,
      };
      const check = canPlaceTile(world, ctx, msg.itemId, msg.tx, msg.ty, 6);
      if (!check.ok) {
        this.emit({ type: 'world_error', message: check.reason || 'Cannot place tile here.' });
        this.sendAck(msg, false, check.reason);
        return;
      }
      if (!adminEdit && !this.consumeInventory(acc, msg.itemId, 1)) {
        this.emit({ type: 'world_error', message: 'Item not in inventory.' });
        this.sendAck(msg, false, 'Item not in inventory.');
        return;
      }
      const idx = tileIndexIn(world, msg.tx, msg.ty);
      const key = `${msg.tx},${msg.ty}`;
      const def = getItemDef(msg.itemId);
      const now = Date.now();

      if (def?.category === 'background') {
        world.bg[idx] = msg.itemId;
      } else if (def?.category === 'seed' || isCropSeed(msg.itemId)) {
        const growMs = def?.growthTimeMs ?? 30_000;
        world.plants[key] = {
          x: msg.tx,
          y: msg.ty,
          seedId: msg.itemId,
          plantedAt: now,
          maturityAt: now + growMs,
          ownerId: acc.id,
        };
      } else {
        world.fg[idx] = msg.itemId;
        if (isMatteragenItemId(msg.itemId)) {
          world.matteragenEngines = world.matteragenEngines ?? {};
          world.matteragenEngines[key] = {
            x: msg.tx,
            y: msg.ty,
            typeId: msg.itemId,
            instanceId: createMatteragenInstanceId(now),
            level: 1,
            cycleEfficiencyLevel: 1,
            energeticEfficiencyLevel: 1,
            resourcefulYieldLevel: 1,
            placedAtMs: now,
            lastHarvestMs: now,
            cycleDurationMs: getEffectiveMatteragenCycleMs(msg.itemId, 1),
            status: 'idle',
            isReady: false,
            active: false,
            reservedPowerMilliUnits: 0,
            storedDrops: [],
          };
        } else if (msg.itemId === ITEM_IDS.ATM_MACHINE) {
          world.atmMachines = world.atmMachines ?? {};
          world.atmMachines[key] = {
            x: msg.tx,
            y: msg.ty,
            ownerId: acc.id,
            placedAtMs: now,
            lastHarvestMs: now,
            intervalMs: rollAtmIntervalMs(),
            status: 'idle',
            isReady: false,
            active: false,
            reservedPowerMilliUnits: 0,
            storedGems: 0,
          };
        }
      }
      acc.stats.blocksPlaced += 1;
      world.revision += 1;
      await this.persistWorld(world);
      await this.persistAccounts();
      this.emitTileUpdate(world, msg.tx, msg.ty);
      if (isHomeworldV2(world)) this.emitHomeworldState(world);
      this.emitProfile(acc);
      this.sendAck(msg, true);
      return;
    }

    if (msg.type === 'punch_tile') {
      const tx = msg.tx;
      const ty = msg.ty;
      if (!inBoundsWorld(world, tx, ty) || isBedrockRowWorld(world, ty)) {
        this.sendAck(msg, false, 'Indestructible.');
        return;
      }
      const adminEdit = acc.role === 'admin' && Boolean(msg.adminEdit);
      if (!adminEdit && !hasEditPermission(world, acc.id, tx, ty, 'break')) {
        this.emit({ type: 'world_error', message: 'You do not have permission to break here.' });
        this.sendAck(msg, false, 'No permission.');
        return;
      }
      const idx = tileIndexIn(world, tx, ty);
      const key = `${tx},${ty}`;
      const fg = world.fg[idx];
      const bg = world.bg[idx];
      const plant = world.plants[key];

      // Starter Supply Lootbox instant open
      if (fg === ITEM_IDS.STARTER_LOOTBOX) {
        world.fg[idx] = ITEM_IDS.AIR;
        if (!acc.hasClaimedStarterLootbox) {
          acc.hasClaimedStarterLootbox = true;
          this.addInventory(acc, ITEM_IDS.FARMING_HOE, 1);
          this.addInventory(acc, ITEM_IDS.GP_DIRT, 25);
          this.addInventory(acc, ITEM_IDS.CROP_SEED_RADISH, 3);
          acc.alterbits += 150;
          acc.gems += 100;
        }
        world.revision += 1;
        await this.persistWorld(world);
        await this.persistAccounts();
        this.emitTileUpdate(world, tx, ty);
        this.emitProfile(acc, 'Opened Starter Supply Lootbox! Received Farming Hoe, Dirt, Radish Seeds, 150 Digibits & 100 Gems.');
        this.sendAck(msg, true);
        return;
      }

      // Ready ATM collect on punch
      const atm = world.atmMachines?.[key];
      if (fg === ITEM_IDS.ATM_MACHINE && atm && getProviderStatus(atm) === 'ready') {
        const gems = atm.storedGems || rollAtmGems();
        acc.gems += gems;
        atm.storedGems = 0;
        atm.status = 'idle';
        atm.isReady = false;
        atm.active = false;
        atm.reservedPowerMilliUnits = 0;
        atm.cycleStartedAtMs = undefined;
        atm.intervalMs = rollAtmIntervalMs();
        world.revision += 1;
        await this.persistWorld(world);
        await this.persistAccounts();
        this.emitTileUpdate(world, tx, ty);
        this.emitHomeworldState(world);
        this.emitProfile(acc, `Collected ${gems} Gems from ATM Machine! ATM returned to IDLE.`);
        this.sendAck(msg, true);
        return;
      }

      if (isIndestructiblePregenTile(world, tx, ty) || isWaterReservoirAt(world, tx, ty) || getEntrancePortalAt(world, tx, ty)) {
        this.emit({ type: 'world_error', message: 'Sanctuary & Reservoir infrastructure is indestructible.' });
        this.sendAck(msg, false, 'Indestructible.');
        return;
      }

      const layer: 'fg' | 'bg' | 'plant' = plant ? 'plant' : fg !== ITEM_IDS.AIR ? 'fg' : 'bg';
      if (layer === 'bg' && bg === ITEM_IDS.BG_SKY) {
        this.sendAck(msg, false);
        return;
      }

      const plantProductId = plant ? (getItemDef(plant.seedId)?.producesTileId ?? plant.seedId) : ITEM_IDS.AIR;
      const targetId = layer === 'plant' ? plantProductId : layer === 'fg' ? fg : bg;
      const def = getItemDef(targetId);
      const maxHits = adminEdit ? 1 : Math.max(1, def?.hardness ?? 3);

      let dmgMap = this.worldDamage.get(world.name);
      if (!dmgMap) {
        dmgMap = new Map();
        this.worldDamage.set(world.name, dmgMap);
      }
      const hits = (dmgMap.get(key) ?? 0) + 1;
      if (hits < maxHits) {
        dmgMap.set(key, hits);
        this.emit({ type: 'tile_damaged', tx, ty, hits, maxHits, layer });
        this.sendAck(msg, true);
        return;
      }

      dmgMap.delete(key);
      if (layer === 'plant') {
        delete world.plants[key];
        this.addInventory(acc, plantProductId, 1);
        acc.stats.treesHarvested += 1;
      } else if (layer === 'fg') {
        world.fg[idx] = ITEM_IDS.AIR;
        // Decision 3: Breaking a Matteragen discards instanceId & all 3 upgrade tracks, drops unupgraded stackable item
        if (world.matteragenEngines?.[key]) {
          delete world.matteragenEngines[key];
        }
        if (world.atmMachines?.[key]) {
          delete world.atmMachines[key];
        }
        if (world.signs?.[key]) {
          delete world.signs[key];
        }
        this.addInventory(acc, fg, 1);
        if (isCropBlock(fg)) {
          acc.alterbits += 12;
        } else {
          acc.gems += 2;
        }
        acc.stats.blocksBroken += 1;
      } else {
        world.bg[idx] = ITEM_IDS.BG_SKY;
        this.addInventory(acc, bg, 1);
        acc.stats.blocksBroken += 1;
      }

      this.awardXp(acc, world, 8);
      world.revision += 1;
      await this.persistWorld(world);
      await this.persistAccounts();
      this.emitTileUpdate(world, tx, ty);
      if (isHomeworldV2(world)) this.emitHomeworldState(world);
      this.emitProfile(acc);
      this.sendAck(msg, true);
      return;
    }

    // Dedicated Homeworld v2 & Provider actions (both direct WS messages and tile_action wrappers)
    if (msg.type === 'homeworld_upgrade') {
      await this.handleHomeworldUpgrade(acc, world, msg.track, msg);
      return;
    }
    if (msg.type === 'reservoir_upgrade') {
      await this.handleReservoirUpgrade(acc, world, msg.subtrack, msg);
      return;
    }
    if (msg.type === 'toggle_generator_active') {
      await this.handleToggleGeneratorActive(acc, world, msg.kind, msg.tx, msg.ty, msg.active, msg);
      return;
    }
    if (msg.type === 'upgrade_matteragen_track') {
      await this.handleUpgradeMatteragenTrack(acc, world, msg.tx, msg.ty, msg.track, msg);
      return;
    }
    if (msg.type === 'relocate_matteragen') {
      await this.handleRelocateMatteragen(acc, world, msg.tx, msg.ty, msg.targetTx, msg.targetTy, msg);
      return;
    }
    if (msg.type === 'claim_matteragen') {
      await this.handleClaimMatteragen(acc, world, msg.tx, msg.ty, msg);
      return;
    }

    if (msg.type === 'tile_action') {
      const { kind, tx, ty, payload } = msg;
      if (kind === 'homeworld_upgrade') {
        await this.handleHomeworldUpgrade(acc, world, (payload as { track: 'world_size' | 'fertility' | 'power_capacity' }).track, msg);
        return;
      }
      if (kind === 'reservoir_upgrade') {
        await this.handleReservoirUpgrade(acc, world, (payload as { subtrack: 'capacity' | 'replenish' }).subtrack, msg);
        return;
      }
      if (kind === 'toggle_generator') {
        const p = payload as { generatorKind: 'atm' | 'matteragen'; active: boolean };
        await this.handleToggleGeneratorActive(acc, world, p.generatorKind, tx, ty, p.active, msg);
        return;
      }
      if (kind === 'matteragen_upgrade_track') {
        await this.handleUpgradeMatteragenTrack(acc, world, tx, ty, (payload as { track: MatteragenUpgradeTrack }).track, msg);
        return;
      }
      if (kind === 'matteragen_relocate') {
        const p = payload as { targetTx: number; targetTy: number };
        await this.handleRelocateMatteragen(acc, world, tx, ty, p.targetTx, p.targetTy, msg);
        return;
      }
      if (kind === 'claim_matteragen') {
        await this.handleClaimMatteragen(acc, world, tx, ty, msg);
        return;
      }
      if (kind === 'world_core_access' && world.worldLock) {
        const p = payload as { publicAccess?: boolean };
        if (typeof p.publicAccess === 'boolean') {
          world.worldLock.publicAccess = p.publicAccess;
          world.revision += 1;
          await this.persistWorld(world);
          this.emitTileUpdate(world, world.worldLock.x, world.worldLock.y);
          this.emitHomeworldState(world, `Homeworld visibility set to ${p.publicAccess ? 'Open to Public' : 'Private'}.`);
        }
        this.sendAck(msg, true);
        return;
      }
      if (kind === 'sign') {
        world.signs = world.signs ?? {};
        world.signs[`${tx},${ty}`] = String((payload as { text?: string }).text ?? '').slice(0, 120);
        world.revision += 1;
        await this.persistWorld(world);
        this.emitTileUpdate(world, tx, ty);
        this.sendAck(msg, true);
        return;
      }
      if (kind === 'unlock_worldcore_vaultbox') {
        const check = canPlaceWorldCoreVaultbox(world, tx, ty);
        if (!check.ok) {
          this.emit({ type: 'world_error', message: check.reason || 'Invalid Vaultbox tile.' });
          return;
        }
        world.bg[tileIndexIn(world, tx, ty)] = ITEM_IDS.VAULTBOX;
        world.vaultboxes = world.vaultboxes ?? {};
        world.vaultboxes[`${tx},${ty}`] = {
          x: tx,
          y: ty,
          ownerId: acc.id,
          ownerName: acc.username,
          slots: Array.from({ length: VAULTBOX_SLOT_COUNT }, () => null),
        };
        world.hasVaultboxExpansion = true;
        world.revision += 1;
        await this.persistWorld(world);
        this.emitTileUpdate(world, tx, ty);
        this.sendAck(msg, true);
        return;
      }
      if (kind === 'place_worldcore_fish_archive') {
        const check = canPlaceWorldCoreFishArchive(world, tx, ty);
        if (!check.ok) {
          this.emit({ type: 'world_error', message: check.reason || 'Invalid Fish Archive tile.' });
          return;
        }
        world.bg[tileIndexIn(world, tx, ty)] = ITEM_IDS.FISH_ARCHIVE;
        world.fishArchives = world.fishArchives ?? {};
        world.fishArchives[`${tx},${ty}`] = {
          x: tx,
          y: ty,
          ownerId: acc.id,
          ownerName: acc.username,
          fishes: [],
        };
        world.hasFishArchiveExpansion = true;
        world.revision += 1;
        await this.persistWorld(world);
        this.emitTileUpdate(world, tx, ty);
        this.sendAck(msg, true);
        return;
      }
      this.sendAck(msg, true);
      return;
    }

    // Admin local host actions
    if (msg.type === 'admin_action' && acc.role === 'admin') {
      if (msg.action === 'grant_item' && typeof msg.itemId === 'number') {
        const qty = Math.max(1, Math.min(999, Math.floor(msg.qty || 1)));
        this.addInventory(acc, msg.itemId, qty);
        await this.persistAccounts();
        this.emitProfile(acc, `Granted ${qty}× ${getItemDef(msg.itemId)?.name ?? 'Item'}.`);
        return;
      }
      if (msg.action === 'grant_items_batch' && Array.isArray(msg.items)) {
        for (const entry of msg.items) {
          this.addInventory(acc, entry.itemId, Math.max(1, Math.min(999, Math.floor(entry.qty || 1))));
        }
        await this.persistAccounts();
        this.emitProfile(acc, `Granted ${msg.items.length} item bundle(s).`);
        return;
      }
      if (msg.action === 'grant_gems' && typeof msg.gems === 'number') {
        acc.gems = Math.max(0, acc.gems + Math.floor(msg.gems));
        await this.persistAccounts();
        this.emitProfile(acc, `Granted ${msg.gems.toLocaleString()} Gems.`);
        return;
      }
      if (msg.action === 'modify_player_values') {
        const isAdd = msg.valueMode === 'add';
        if (typeof msg.gems === 'number') acc.gems = Math.max(0, isAdd ? acc.gems + Math.floor(msg.gems) : Math.floor(msg.gems));
        if (typeof msg.alterbits === 'number') acc.alterbits = Math.max(0, isAdd ? acc.alterbits + Math.floor(msg.alterbits) : Math.floor(msg.alterbits));
        if (typeof msg.pixobytes === 'number') acc.pixobytes = Math.max(0, isAdd ? acc.pixobytes + Math.floor(msg.pixobytes) : Math.floor(msg.pixobytes));
        if (typeof msg.level === 'number') acc.level = Math.max(1, Math.floor(msg.level));
        if (typeof msg.xp === 'number') acc.xp = Math.max(0, Math.floor(msg.xp));
        await this.persistAccounts();
        this.emitProfile(acc, 'Updated local player values.');
        return;
      }
      if (msg.action === 'grow_all_trees') {
        const now = Date.now();
        for (const p of Object.values(world.plants)) {
          p.maturityAt = now - 1000;
        }
        world.revision += 1;
        await this.persistWorld(world);
        this.emit({ type: 'world_joined', world: structuredClone(world), players: this.activePlayerPose ? [this.activePlayerPose] : [], drops: [], chatHistory: [] });
        return;
      }
      return;
    }

    if (msg.type === 'apply_shifter_orb' && isShifterOrbItem(msg.orbItemId)) {
      const theme = getSceneryThemeForOrb(msg.orbItemId);
      if (theme) {
        world.sceneryTheme = theme;
        world.revision += 1;
        await this.persistWorld(world);
        this.emit({
          type: 'world_scenery_updated',
          worldName: world.name,
          sceneryTheme: theme,
          orbItemId: msg.orbItemId,
          appliedByName: acc.username,
        });
      }
      return;
    }

    if (msg.type === 'use_door') {
      const link = world.doorLinks?.[`${msg.tx},${msg.ty}`];
      if (link && isDoorBlock(world.bg[tileIndexIn(world, msg.tx, msg.ty)])) {
        this.emit({ type: 'player_teleported', tx: link.targetX, ty: link.targetY, notice: link.label });
      }
      return;
    }

    this.sendAck(msg, true);
  }

  // ---------------------------------------------------------------------------
  // Homeworld v2 Handlers (exact parity with server/domains/homeworldService.ts)
  // ---------------------------------------------------------------------------

  private async handleHomeworldUpgrade(
    acc: OfflineAccountRecord,
    world: WorldState,
    track: 'world_size' | 'fertility' | 'power_capacity',
    msg: ClientMessage
  ): Promise<void> {
    if (!isHomeworldV2(world)) {
      this.emit({ type: 'world_error', message: 'Homeworld upgrades require a Homeworld v2 Sanctuary.' });
      this.sendAck(msg, false);
      return;
    }
    const curTokens = world.coreTokens ?? 0;

    if (track === 'world_size') {
      const tier = world.sizeTier ?? 1;
      if (tier >= WORLD_SIZE_TIERS.length) {
        this.emit({ type: 'world_error', message: 'World Size is already at maximum Tier 25 (80×60).' });
        return;
      }
      const spec = getWorldSizeTierSpec(tier);
      const next = getWorldSizeTierSpec(tier + 1);
      if (acc.alterbits < spec.upgradeDigibits || curTokens < spec.upgradeCoreTokens) {
        this.emit({ type: 'world_error', message: `Need ${spec.upgradeDigibits.toLocaleString()} Digibits and ${spec.upgradeCoreTokens} Core Tokens.` });
        return;
      }
      acc.alterbits -= spec.upgradeDigibits;
      world.coreTokens = curTokens - spec.upgradeCoreTokens;
      const expanded = expandHomeworldGrid(world, next.tier);
      Object.assign(world, expanded);
      world.revision += 1;
      await this.persistWorld(world);
      await this.persistAccounts();
      this.emit({
        type: 'world_resized',
        world: structuredClone(world),
        notice: `Expanded Homeworld to Tier ${next.tier} (${next.buildWidth}×${next.buildHeight} building area)!`,
      });
      this.emitProfile(acc);
      this.sendAck(msg, true);
      return;
    }

    if (track === 'fertility') {
      const lv = world.fertilityLevel ?? 1;
      if (lv >= FERTILITY_LEVELS.length) {
        this.emit({ type: 'world_error', message: 'Ground Fertility is already at maximum Lv.25.' });
        return;
      }
      const spec = getFertilityLevelSpec(lv);
      const next = getFertilityLevelSpec(lv + 1);
      if (acc.alterbits < spec.upgradeDigibits || curTokens < spec.upgradeCoreTokens) {
        this.emit({ type: 'world_error', message: `Need ${spec.upgradeDigibits.toLocaleString()} Digibits and ${spec.upgradeCoreTokens} Core Tokens.` });
        return;
      }
      acc.alterbits -= spec.upgradeDigibits;
      world.coreTokens = curTokens - spec.upgradeCoreTokens;
      world.fertilityLevel = next.level;
      world.revision += 1;
      await this.persistWorld(world);
      await this.persistAccounts();
      this.emitHomeworldState(world, `Ground Fertility upgraded to Lv.${next.level} (${next.maxPlowedPlots} plots)!`);
      this.emitProfile(acc);
      this.sendAck(msg, true);
      return;
    }

    const lv = world.powerCapacityLevel ?? 1;
    if (lv >= POWER_CAPACITY_LEVELS.length) {
      this.emit({ type: 'world_error', message: 'Production Power Capacity is already at maximum Lv.25.' });
      return;
    }
    const spec = getPowerCapacitySpec(lv);
    const next = getPowerCapacitySpec(lv + 1);
    if (acc.alterbits < spec.upgradeDigibits || curTokens < spec.upgradeCoreTokens) {
      this.emit({ type: 'world_error', message: `Need ${spec.upgradeDigibits.toLocaleString()} Digibits and ${spec.upgradeCoreTokens} Core Tokens.` });
      return;
    }
    acc.alterbits -= spec.upgradeDigibits;
    world.coreTokens = curTokens - spec.upgradeCoreTokens;
    world.powerCapacityLevel = next.level;
    world.revision += 1;
    await this.persistWorld(world);
    await this.persistAccounts();
    this.emitHomeworldState(world, `Production Power Capacity upgraded to Lv.${next.level} (${next.maxPowerUnits} U)!`);
    this.emitProfile(acc);
    this.sendAck(msg, true);
  }

  private async handleReservoirUpgrade(
    acc: OfflineAccountRecord,
    world: WorldState,
    subtrack: 'capacity' | 'replenish',
    msg: ClientMessage
  ): Promise<void> {
    if (!isHomeworldV2(world)) {
      this.emit({ type: 'world_error', message: 'Water Reservoir upgrades require a Homeworld Sanctuary.' });
      return;
    }
    const now = Date.now();
    const synced = syncReservoirState(world.reservoir ?? createDefaultReservoirState(now), now);
    world.reservoir = synced;

    if (subtrack === 'capacity') {
      if (synced.capacityLevel >= MAX_RESERVOIR_CAPACITY_LEVEL) {
        this.emit({ type: 'world_error', message: 'Reservoir Storage is already at maximum Lv.50.' });
        return;
      }
      const spec = getReservoirCapacitySpec(synced.capacityLevel);
      const next = getReservoirCapacitySpec(synced.capacityLevel + 1);
      if (acc.alterbits < spec.upgradeDigibits || acc.pixobytes < spec.upgradePixobytes) {
        this.emit({ type: 'world_error', message: `Need ${spec.upgradeDigibits.toLocaleString()} Digibits and ${spec.upgradePixobytes} Pixobytes.` });
        return;
      }
      acc.alterbits -= spec.upgradeDigibits;
      acc.pixobytes -= spec.upgradePixobytes;
      world.reservoir = {
        ...synced,
        capacityLevel: next.level,
        lastUpdatedAtMs: now,
        partialElapsedMs: synced.storedMl >= spec.maxMl ? 0 : synced.partialElapsedMs,
      };
      world.revision += 1;
      await this.persistWorld(world);
      await this.persistAccounts();
      this.emitHomeworldState(world, `Reservoir Storage upgraded to Lv.${next.level} (${next.maxLiters.toLocaleString()} L)!`);
      this.emitProfile(acc);
      this.sendAck(msg, true);
      return;
    }

    if (synced.replenishLevel >= MAX_RESERVOIR_REPLENISH_LEVEL) {
      this.emit({ type: 'world_error', message: 'Reservoir Replenishment is already at maximum Lv.50.' });
      return;
    }
    const spec = getReservoirReplenishSpec(synced.replenishLevel);
    const next = getReservoirReplenishSpec(synced.replenishLevel + 1);
    if (acc.alterbits < spec.upgradeDigibits || acc.pixobytes < spec.upgradePixobytes) {
      this.emit({ type: 'world_error', message: `Need ${spec.upgradeDigibits.toLocaleString()} Digibits and ${spec.upgradePixobytes} Pixobytes.` });
      return;
    }
    acc.alterbits -= spec.upgradeDigibits;
    acc.pixobytes -= spec.upgradePixobytes;
    world.reservoir = {
      ...synced,
      replenishLevel: next.level,
      lastUpdatedAtMs: now,
    };
    world.revision += 1;
    await this.persistWorld(world);
    await this.persistAccounts();
    this.emitHomeworldState(world, `Reservoir Replenishment upgraded to Lv.${next.level}!`);
    this.emitProfile(acc);
    this.sendAck(msg, true);
  }

  private async handleToggleGeneratorActive(
    acc: OfflineAccountRecord,
    world: WorldState,
    kind: 'atm' | 'matteragen',
    tx: number,
    ty: number,
    active: boolean,
    msg: ClientMessage
  ): Promise<void> {
    const key = `${tx},${ty}`;
    const now = Date.now();
    const powerSummary = getHomeworldPowerSummary(world);

    if (kind === 'atm') {
      const raw = world.atmMachines?.[key];
      if (!raw) {
        this.emit({ type: 'world_error', message: 'ATM Machine not found.' });
        return;
      }
      const atm = normalizeAtmRecord(raw);
      const status = getProviderStatus(atm);
      if (active) {
        if (status === 'ready') {
          this.emit({ type: 'world_error', message: 'Collect ready Gems before starting a new ATM cycle.' });
          return;
        }
        if (status === 'active') return;
        if (isHomeworldV2(world) && powerSummary.availableMilliUnits < ATM_POWER_MILLI_UNITS) {
          this.emit({ type: 'world_error', message: 'Insufficient Homeworld Production Power (ATM requires 1.25 U).' });
          return;
        }
        world.atmMachines![key] = {
          ...atm,
          status: 'active',
          active: true,
          isReady: false,
          cycleStartedAtMs: now,
          lastHarvestMs: now,
          reservedPowerMilliUnits: ATM_POWER_MILLI_UNITS,
        };
      } else {
        world.atmMachines![key] = {
          ...atm,
          status: 'idle',
          active: false,
          isReady: false,
          cycleStartedAtMs: undefined,
          reservedPowerMilliUnits: 0,
        };
      }
      world.revision += 1;
      await this.persistWorld(world);
      this.emitTileUpdate(world, tx, ty);
      this.emitHomeworldState(world, active ? 'ATM Machine activated (1.25 U reserved).' : 'ATM Machine deactivated (1.25 U released).');
      this.sendAck(msg, true);
      return;
    }

    const raw = world.matteragenEngines?.[key];
    if (!raw) {
      this.emit({ type: 'world_error', message: 'Matteragen Engine not found.' });
      return;
    }
    const eng = normalizeMatteragenRecord(raw);
    const status = getProviderStatus(eng);
    const drawMu = getEffectiveMatteragenPowerMilliUnits(eng.typeId, getMatteragenEnergeticLevel(eng));

    if (active) {
      if (status === 'ready') {
        this.emit({ type: 'world_error', message: 'Claim ready drops before starting a new Matteragen cycle.' });
        return;
      }
      if (status === 'active') return;
      if (isHomeworldV2(world) && powerSummary.availableMilliUnits < drawMu) {
        this.emit({ type: 'world_error', message: 'Insufficient Homeworld Production Power for this Matteragen.' });
        return;
      }
      world.matteragenEngines![key] = {
        ...eng,
        status: 'active',
        active: true,
        isReady: false,
        cycleStartedAtMs: now,
        lastHarvestMs: now,
        reservedPowerMilliUnits: drawMu,
      };
    } else {
      world.matteragenEngines![key] = {
        ...eng,
        status: 'idle',
        active: false,
        isReady: false,
        cycleStartedAtMs: undefined,
        reservedPowerMilliUnits: 0,
      };
    }
    world.revision += 1;
    await this.persistWorld(world);
    this.emitTileUpdate(world, tx, ty);
    this.emitHomeworldState(world, active ? 'Matteragen activated.' : 'Matteragen deactivated and power released.');
    this.sendAck(msg, true);
  }

  private async handleUpgradeMatteragenTrack(
    acc: OfflineAccountRecord,
    world: WorldState,
    tx: number,
    ty: number,
    track: MatteragenUpgradeTrack,
    msg: ClientMessage
  ): Promise<void> {
    const key = `${tx},${ty}`;
    const raw = world.matteragenEngines?.[key];
    if (!raw) {
      this.emit({ type: 'world_error', message: 'Matteragen Engine not found.' });
      return;
    }
    const eng = normalizeMatteragenRecord(raw);
    const curLv =
      track === 'cycle'
        ? getMatteragenCycleLevel(eng)
        : track === 'energetic'
          ? getMatteragenEnergeticLevel(eng)
          : getMatteragenYieldLevel(eng);
    const maxLv =
      track === 'cycle'
        ? MAX_MATTERAGEN_CYCLE_LEVEL
        : track === 'energetic'
          ? MAX_MATTERAGEN_ENERGETIC_LEVEL
          : MAX_MATTERAGEN_YIELD_LEVEL;
    if (curLv >= maxLv) {
      this.emit({ type: 'world_error', message: 'Upgrade track is already at maximum level.' });
      return;
    }
    const cost = getMatteragenTrackUpgradeCost(track, curLv);
    if (!cost) {
      this.emit({ type: 'world_error', message: 'Upgrade track is already at maximum level.' });
      return;
    }
    const curTokens = world.coreTokens ?? 0;
    if (acc.alterbits < cost.digibits || curTokens < cost.coreTokens) {
      this.emit({ type: 'world_error', message: `Need ${cost.digibits.toLocaleString()} Digibits and ${cost.coreTokens} Core Tokens.` });
      return;
    }
    acc.alterbits -= cost.digibits;
    world.coreTokens = curTokens - cost.coreTokens;
    const nextLv = curLv + 1;
    if (track === 'cycle') {
      eng.cycleEfficiencyLevel = nextLv;
      eng.level = nextLv;
      eng.cycleDurationMs = getEffectiveMatteragenCycleMs(eng.typeId, nextLv);
    } else if (track === 'energetic') {
      eng.energeticEfficiencyLevel = nextLv;
    } else {
      eng.resourcefulYieldLevel = nextLv;
    }
    world.matteragenEngines![key] = eng;
    world.revision += 1;
    await this.persistWorld(world);
    await this.persistAccounts();
    this.emitTileUpdate(world, tx, ty);
    this.emitHomeworldState(world, `Upgraded Matteragen ${track} track to Lv.${nextLv}!`);
    this.emitProfile(acc);
    this.sendAck(msg, true);
  }

  private async handleRelocateMatteragen(
    _acc: OfflineAccountRecord,
    world: WorldState,
    tx: number,
    ty: number,
    targetTx: number,
    targetTy: number,
    msg: ClientMessage
  ): Promise<void> {
    const srcKey = `${tx},${ty}`;
    const dstKey = `${targetTx},${targetTy}`;
    const raw = world.matteragenEngines?.[srcKey];
    if (!raw) {
      this.emit({ type: 'world_error', message: 'Source Matteragen not found.' });
      return;
    }
    if (!inBoundsWorld(world, targetTx, targetTy) || isBedrockRowWorld(world, targetTy)) {
      this.emit({ type: 'world_error', message: 'Destination tile is out of bounds.' });
      return;
    }
    if (isHomeworldV2(world) && !isInHomeworldBuildArea(world, targetTx, targetTy)) {
      this.emit({ type: 'world_error', message: 'Destination must be inside the Homeworld building area (x ≥ 10).' });
      return;
    }
    if (isIndestructiblePregenTile(world, targetTx, targetTy) || isHomeworldSanctuaryHeadroom(world, targetTx, targetTy) || isWaterReservoirAt(world, targetTx, targetTy)) {
      this.emit({ type: 'world_error', message: 'Destination tile is reserved for a world structure.' });
      return;
    }
    const dstIdx = tileIndexIn(world, targetTx, targetTy);
    if (world.fg[dstIdx] !== ITEM_IDS.AIR || world.plants[dstKey] || !hasPlacementSupport(world, targetTx, targetTy)) {
      this.emit({ type: 'world_error', message: 'Destination tile must be empty with block/background support.' });
      return;
    }

    const eng = normalizeMatteragenRecord(raw);
    world.fg[tileIndexIn(world, tx, ty)] = ITEM_IDS.AIR;
    world.fg[dstIdx] = eng.typeId;
    delete world.matteragenEngines![srcKey];
    world.matteragenEngines![dstKey] = {
      ...eng,
      x: targetTx,
      y: targetTy,
    };
    world.revision += 1;
    await this.persistWorld(world);
    this.emitTileUpdate(world, tx, ty);
    this.emitTileUpdate(world, targetTx, targetTy);
    this.emitHomeworldState(world, `Relocated Matteragen (${eng.instanceId}) to (${targetTx}, ${targetTy}) with all upgrades preserved!`);
    this.sendAck(msg, true);
  }

  private async handleClaimMatteragen(
    acc: OfflineAccountRecord,
    world: WorldState,
    tx: number,
    ty: number,
    msg: ClientMessage
  ): Promise<void> {
    const key = `${tx},${ty}`;
    const raw = world.matteragenEngines?.[key];
    if (!raw || getProviderStatus(raw) !== 'ready') {
      this.emit({ type: 'world_error', message: 'Matteragen is not ready to claim.' });
      return;
    }
    const drops = raw.storedDrops ?? [];
    for (const d of drops) {
      this.addInventory(acc, d.itemId, d.count);
    }
    raw.storedDrops = [];
    raw.status = 'idle';
    raw.isReady = false;
    raw.active = false;
    raw.reservedPowerMilliUnits = 0;
    raw.cycleStartedAtMs = undefined;
    raw.lastHarvestMs = Date.now();
    world.revision += 1;
    await this.persistWorld(world);
    await this.persistAccounts();
    this.emitTileUpdate(world, tx, ty);
    this.emitHomeworldState(world, 'Claimed Matteragen drops! Engine returned to IDLE.');
    this.emitProfile(acc);
    this.sendAck(msg, true);
  }

  // ---------------------------------------------------------------------------
  // Portable JSON Backup Export / Import (for APK Mint device transfers)
  // ---------------------------------------------------------------------------

  async exportBackupJson(): Promise<string> {
    await this.ensureInitialized();
    const payload: AlteriaOfflineBackupV1 = {
      format: 'alteria-offline-backup-v1',
      exportedAt: Date.now(),
      accounts: Array.from(this.accounts.values()),
      worlds: Array.from(this.worlds.values()),
      gameConfig: cloneGameConfig(this.gameConfig),
    };
    return JSON.stringify(payload);
  }

  async importBackupJson(rawJson: string): Promise<{ ok: true; accountCount: number; worldCount: number } | { ok: false; error: string }> {
    try {
      const parsed = JSON.parse(rawJson) as Partial<AlteriaOfflineBackupV1>;
      if (parsed.format !== 'alteria-offline-backup-v1' || !Array.isArray(parsed.accounts) || !Array.isArray(parsed.worlds)) {
        return { ok: false, error: 'Invalid Alteria offline backup file.' };
      }
      await this.kv.clear();
      this.accounts.clear();
      this.sessions.clear();
      this.worlds.clear();
      this.worldDamage.clear();
      this.worldDrops.clear();

      for (const a of parsed.accounts) {
        if (a && a.id) this.accounts.set(a.id, a);
      }
      for (const w of parsed.worlds) {
        if (w && w.name) {
          const hydrated = hydrateWorldDefaults(w);
          this.worlds.set(hydrated.name.toUpperCase(), hydrated);
          await this.kv.set(KEY_WORLD_PREFIX + hydrated.name.toUpperCase(), hydrated);
        }
      }
      if (!this.worlds.has('NEXUS')) {
        const nexus = hydrateWorldDefaults(generateWorld('NEXUS', false));
        this.worlds.set('NEXUS', nexus);
        await this.kv.set(KEY_WORLD_PREFIX + 'NEXUS', nexus);
      }
      this.gameConfig = sanitizeGameConfig(parsed.gameConfig ?? DEFAULT_GAME_CONFIG);
      await this.kv.set(KEY_CONFIG, this.gameConfig);
      await this.kv.set(KEY_WORLD_INDEX, Array.from(this.worlds.keys()));
      await this.persistAccounts();
      await this.persistSessions();
      this.initialized = true;
      return { ok: true, accountCount: this.accounts.size, worldCount: this.worlds.size };
    } catch {
      return { ok: false, error: 'Could not parse backup JSON file.' };
    }
  }

  async getLocalSummary(): Promise<{ accountCount: number; worldCount: number; accountNames: string[] }> {
    await this.ensureInitialized();
    return {
      accountCount: this.accounts.size,
      worldCount: this.worlds.size,
      accountNames: Array.from(this.accounts.values()).map((a) => a.username),
    };
  }
}

export const localVirtualServer = new LocalVirtualServer();
registerLocalApiHandler((path, init) => localVirtualServer.handleApiRequest(path, init));
