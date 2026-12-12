import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { CoalescedSaveScheduler } from './persistence.ts';
import {
  evictIdleWorldsFromMemory,
  readWorldSummaryFromDisk,
  WorldsSummaryCache,
} from './cache.ts';
import {
  ACHIEVEMENTS,
  getItemDef,
  getFarmableSpec,
  getFarmablesByBranch,
  isFarmableSeed,
  getMatteragenBranch,
  getMatteragenTier,
  getEffectiveMatteragenIntervalMs,
  rollMatteragenYield,
  MATTERAGEN_UPGRADE_COSTS,
  getCoreTokenSpawnChance,
  type CoreTokenSource,
  FARMABLE_SPECS,
  CROP_SPECS,
  isCropBlock,
  isCropSeed,
  ITEM_IDS,
  RETIRED_ITEM_IDS,
  ATM_MIN_INTERVAL_MS,
  rollAtmIntervalMs,
  rollAtmGems,
  validateCatalogReferences,
  getSceneryThemeForOrb,
  getSceneryThemeSpec,
  isShifterOrbItem,
  type ItemDefinition,
  type BuffType,
  type PlayerStatKey,
  type WorldSceneryTheme,
} from '../src/game/catalog.ts';
import {
  clampMaxInventorySlots,
  DEFAULT_VIEW_SCALE,
  FISH_ARCHIVE_UPGRADE_MIN_LEVEL,
  FISH_ARCHIVE_UPGRADE_PIXOBYTES_COST,
  getNextInventoryUpgradeCost,
  INVENTORY_UPGRADE_STEP,
  MAX_INVENTORY_SLOTS,
  MAX_INVENTORY_STACK,
  MAX_UPGRADED_INVENTORY_SLOTS,
  MAX_WARDROBE_SLOTS,
  MAX_WORLD_PLAYERS,
  PLANT_DEFAULT_GROWTH_MS,
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  TILE_SIZE,
} from '../src/game/constants.ts';
import {
  cloneGameConfig,
  DEFAULT_GAME_CONFIG,
  getEffectiveItemDef,
  sanitizeGameConfig,
  setActiveDatasetConfig,
  type GameConfig,
} from '../src/game/config.ts';
import {
  ensureFluidArrays,
  stepFluidFrontier,
  type FluidDelta,
  type LiquidPoolInfo,
} from '../src/game/fluids.ts';
import {
  ATM_POWER_MILLI_UNITS,
  HOMEWORLD_CORE_X,
  HOMEWORLD_CORE_Y,
  HOMEWORLD_SCHEMA_VERSION,
  createDefaultReservoirState,
  createMatteragenInstanceId,
  getEffectiveMatteragenCycleMs,
  getFertilityLevelSpec,
  getMatteragenCycleLevel,
  getMatteragenYieldLevel,
  getProviderStatus,
  getReservoirCapacitySpec,
  getWorldSizeTierSpec,
  isHomeworldV2,
  normalizeAtmRecord,
  normalizeMatteragenRecord,
  rollMatteragenYieldV2,
  syncReservoirState,
  type MatteragenUpgradeTrack,
} from '../src/game/homeworld.ts';
import {
  relocateMatteragenService,
  toggleProviderActiveService,
  upgradeHomeworldTrackService,
  upgradeMatteragenTrackService,
  upgradeReservoirService,
} from './domains/homeworldService.ts';
import {
  addMasteryXp,
  addWorldXp,
  addXp,
  canBreakTile,
  canEnterWorld,
  canPlaceTile,
  canPlaceWorldCoreFishArchive,
  canPlaceWorldCoreVaultbox,
  canPlowTile,
  countStandardBackpackSlots,
  countWardrobeSlots,
  getCropMasteryRequiredLevel,
  getFarmableMasteryRequiredLevel,
  getPlantGrowthState,
  getWardrobeSlotForItem,
  hasEditPermission,
  inBoundsWorld,
  isBaitOrLureItem,
  isDoorBlock,
  isFishingRodItem,
  isPlayerTouchingDrop,
  isWardrobeItem,
  isWithinReach,
  resolveSplice,
  sortInventorySlots,
  tileIndexIn,
  VAULTBOX_UPGRADE_DIGIBITS_COST,
  VAULTBOX_UPGRADE_MIN_LEVEL,
  validateWorldName,
  worldHeight,
  worldWidth,
} from '../src/game/rules.ts';
import {
  generateMineShaft,
  generateWorld,
  NEXUS_LAYOUT_VERSION,
  normalizeMannequinSlots,
  VAULTBOX_SLOT_COUNT,
  type BfgCollectorRecord,
  type DisplayBlockRecord,
  type FishArchiveRecord,
  type FurnaceRecord,
  type OreCrusherRecord,
  type GuestbookRecord,
  type MannequinRecord,
  type MannequinSlotKey,
  type ShareLockRecord,
  type VaultboxRecord,
  type VaultboxSlot,
  type VendingMachineRecord,
  type WorldState,
} from '../src/game/worldGen.ts';
import { isRiftOreChunk } from '../src/game/rifts.ts';
import type { WorldStoreServiceContext } from './domains/storeContext.ts';
import {
  getAdminPlayerProfileService,
  handleAdminActionService,
  handleAdminTeleportEntityService,
  listAdminUserProfilesService,
} from './domains/adminService.ts';
import {
  handleBuyGemStoreService,
  handleBuyVendingService,
  handleConfigureVendingService,
  handleExchangeActionService,
  handleVendorActionService,
} from './domains/economyService.ts';
import {
  handleCastFishingService,
  handleFishingCompleteService,
  handleFishingHookService,
  handleReelFishingService,
  handleUpgradeFishingRodService,
} from './domains/fishingService.ts';
import {
  handleConfigureBfgService,
  handleConfigureFurnaceService,
  handleConfigureOreCrusherService,
  tickMetallurgyMachines,
} from './domains/metallurgyService.ts';
import { handleRiftActionService } from './domains/riftService.ts';
import {
  handleChatService,
  handleClaimAchievementService,
  handleFriendActionService,
  handleToggleFavoriteWorldService,
} from './domains/socialService.ts';
import {
  handleConfigureDisplayBlockService,
  handleConfigureFishArchiveService,
  handleConfigureGuestbookService,
  handleConfigureLockService,
  handleConfigureMannequinService,
  handleConfigureSignService,
  handleConfigureVaultboxService,
} from './domains/storageService.ts';
import type {
  ActiveBuff,
  AuthUserProfile,
  ChatMessage,
  ExchangeListing,
  ExchangePriceStat,
  ExchangeSnapshot,
  FishingCastState,
  FriendEntry,
  FriendRequestEntry,
  InventorySlot,
  PublicPlayerProfile,
  AdminPlayerProfile,
  RemotePlayerState,
  ResumePosition,
  UserRole,
  WorldDrop,
  WorldEntityDescriptor,
  WorldSummary,
} from '../src/game/network.ts';
import { isSupabasePostgresConfigured } from '../src/db/index.ts';
import {
  DEFAULT_SESSION_TTL_MS,
  deletePlayerSnapshotFromSql,
  deleteTestingSnapshotsFromSql,
  deleteWorldSnapshotFromSql,
  loadAllSnapshotsFromSql,
  revokeAccountSessionsInSql,
  revokeSessionInSql,
  syncAccountToSql,
  syncAnnouncementsToSql,
  syncAppStateToSql,
  syncPlayerSnapshotToSql,
  syncSessionToSql,
  syncWorldSnapshotToSql,
} from '../src/db/users.ts';
import type { EquippedWearables } from '../src/game/pixelArt.ts';
import { getShareLockSpec } from '../src/game/shareLocks.ts';
import type { ShareLockPermissions } from '../src/game/shareLocks.ts';
import { isSystemWorld } from '../src/game/expansion.ts';
import { decomposeGemValue, rollGemDropPositionInTile } from '../src/game/gems.ts';
import {
  clampRodHandlingQuality,
  handlingTierToQualityLevel,
  roundFishingScoreFp,
  sortFishingLeaderboardEntries,
  type FishingLeaderboardRecord,
  type RodHandlingQualityLevel,
  computeAutoFloaterDepth,
  formatFishWeight,
  getIndividualFishGemValue,
  getRodProfile,
  isBaitItem,
  isFishItem,
  type FishSizeTier,
  type FishingBitePayload,
  type FishingModifiers,
} from '../src/game/fishing.ts';
import type {
  AnnouncementManageOptions,
  GameAnnouncement,
} from '../src/game/announcements.ts';
import {
  AnnouncementStoreService,
  type AnnouncementManageResult,
} from './domains/announcementService.ts';


/** Shared server-side tree reward roll used by player harvesting and BFG collectors. */
function rollTreeHarvestRewards(seedId: number, seedDef: ItemDefinition | undefined, luckPct = 0) {
  if (!seedDef?.producesTileId) return [] as Array<{ itemId: number; qty: number }>;
  const yieldCfg = seedDef.treeHarvestYield ?? { minBlocks: 2, maxBlocks: 3, seedChance: 0.65 };
  const minBlocks = Math.max(1, Math.round(yieldCfg.minBlocks));
  const maxBlocks = Math.max(minBlocks, Math.round(yieldCfg.maxBlocks));
  const rewards = [{ itemId: seedDef.producesTileId, qty: minBlocks + Math.floor(Math.random() * (maxBlocks - minBlocks + 1)) }];
  const luckMultiplier = 1 + Math.max(0, luckPct) / 100;
  if (isFarmableSeed(seedId) && Math.random() < Math.min(1, yieldCfg.seedChance * luckMultiplier)) {
    rewards.push({ itemId: seedId, qty: 1 });
  }
  for (const bonus of seedDef.bonusHarvestDrops ?? []) {
    const bonusDef = getItemDef(bonus.itemId);
    if (bonusDef?.category === 'seed' && !isFarmableSeed(bonus.itemId)) continue;
    if (Math.random() <= Math.min(1, bonus.chance * luckMultiplier)) {
      const minQty = Math.max(1, Math.round(bonus.minQty));
      const maxQty = Math.max(minQty, Math.round(bonus.maxQty));
      rewards.push({ itemId: bonus.itemId, qty: minQty + Math.floor(Math.random() * (maxQty - minQty + 1)) });
    }
  }
  return rewards;
}

export interface PlayerAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  gems: number;
  alterbits: number;
  pixobytes?: number;
  xp: number;
  level: number;
  cropMasteryXp: number;
  cropMasteryLevel: number;
  farmablockMasteryXp: number;
  farmablockMasteryLevel: number;
  shirtColor: string;
  inventory: InventorySlot[];
  equipped: EquippedWearables;
  stats: Record<PlayerStatKey, number>;
  claimedAchievements: string[];
  friends: string[];
  incomingRequests: FriendRequestEntry[];
  favoriteWorlds: string[];
  recentWorlds: string[];
  processedTxIds: string[];
  activeBuffs: ActiveBuff[];
  unclaimedWl: number;
  ownedWorldName?: string;
  hasClaimedStarterLootbox?: boolean;
  maxInventorySlots?: number;
  /** Completed Rift runs per tier (1..5), used to unlock higher Rift key tiers. */
  riftCompletions?: Record<number, number>;
  /** Silent ghost permits per tier (2..5) stored strictly on player profile (never shown in inventory). */
  riftPermits?: Record<number, boolean>;
  /** Lifetime Fisher Score (Fp) strictly for global fishing leaderboard prestige. */
  fishingScore?: number;
  /** Account registration timestamp (epoch ms) for Newest -> Oldest directory ordering. */
  createdAt?: number;
  /** Last active timestamp (epoch ms). */
  lastSeenAt?: number;
  /** Marks automated/ephemeral testing accounts so they are automatically deleted after use. */
  isTestingAccount?: boolean;
}

export interface CredentialRecord {
  accountId: string;
  email: string; // normalized lowercase
  username: string; // display username
  usernameLower: string;
  passwordHash: string; // salt:hash
  role: UserRole;
  supabaseAuthUid?: string;
  createdAt: number;
}

export interface SessionRecord {
  token: string;
  accountId: string;
  createdAt: number;
  expiresAt?: number;
}

interface TileDamageState {
  hits: number;
  lastHitAt: number;
  layer: 'fg' | 'bg' | 'plant' | 'fluid';
}

export interface ServerFishingCast extends FishingCastState {
  worldName: string;
  rodItemId: number;
  rodInstanceId: string;
  rodUpgradeLevel: 1 | 2 | 3;
  baitItemId: number;
  waterColumnDepth: number;
  effectiveDepth: 1 | 2 | 3 | 4 | 5 | 6;
  modifiers: FishingModifiers;
  waitDurationSec: number;
  bitePayload: FishingBitePayload;
  hooked: boolean;
  pullingStrength: number;
  fishItemId?: number;
  fishResistance?: number;
  pullProgress: number;
  lineTension: number;
  bobberOffset: number;
  fightPattern?: 'darting' | 'surging' | 'deep_run' | 'erratic';
  fightStartedAt: number;
  lastFightUpdateAt: number;
  biteAt: number;
  expiresAt: number;
  lastReelAt?: number;
  zoneId?: string;
}

export interface LiveWorld {
  state: WorldState;
  players: Map<string, RemotePlayerState>;
  drops: Map<string, WorldDrop>;
  damage: Map<string, TileDamageState>;
  fluidFrontier: Set<string>;
  activeCasts: Map<string, ServerFishingCast>;
  chatHistory: ChatMessage[];
  dirty: boolean;
  lastActiveAt?: number;
}

export interface WorldStoreOptions {
  serverId?: string;
  dataDir?: string;
  enableDatabaseSync?: boolean;
  seedDefaultAccounts?: boolean;
}

const IS_TEST_RUNTIME = Boolean(
  process.env.VITEST || process.env.NODE_TEST_CONTEXT || process.env.NODE_ENV === 'test'
);

const DEFAULT_DATA_DIR = IS_TEST_RUNTIME
  ? path.join(os.tmpdir(), 'blockgrove-vitest-data')
  : path.resolve(process.cwd(), 'data');

export function getDefaultDataRootDir(): string {
  return DEFAULT_DATA_DIR;
}

const PROTECTED_CORE_WORLDS = new Set<string>([
  'NEXUS',
  'START',
  'TRADE',
  'FARM',
  'FISHING',
  'STATION',
  'DWELLER',
]);

/** Matches ephemeral unit-test / temporary QA world names so test files never leave a lasting trace */
const EPHEMERAL_TEST_WORLD_RE =
  /^(FARM|LOCK|VOWNER|ATMUSER|XPW|CT|MGEN|CAP|REALM1|DRS|DRP|CRAFT|BFGTEST|WLD|TEST|GEMTEST|ATMWORLD|VAULT|PLAT|CROP|WS|TMP|TEMP|QA|VERIFY|DEBUG|PLAYTEST)_[A-Z0-9]{3,16}$|^(DROPTEST|CASTCHK|TOUCH|FPLB|RIFT|MINE)[A-Z0-9_]{3,16}$/;

const TESTING_EMAIL_DOMAIN_RE =
  /@(alteria\.test|test\.local|test\.com|example\.com|blockgrove\.test|alteria\.io)$/i;

const TESTING_ACCOUNT_ID_PREFIX_RE =
  /^(farmer_crop_|lock_owner_|world_xp_owner_|world_xp_visitor_|ct_admin_|ct_owner_|ct_visitor_|admin_mw|visitor_mw|test_|qa_)/i;

const TESTING_ACCOUNT_NAME_RE =
  /^(Farmer_|Pilot_|QA\d+|Verif$|CropFarmer$|LockOwner$|RealmOwner$|Visitor$|TokenAdmin$|TokenOwner$|TokenVisitor$|PrivateOwner$|WorldMaster$|TestUser|TestPlayer)/;

export function isEphemeralTestWorldName(name: string): boolean {
  const clean = String(name ?? '').trim().toUpperCase();
  if (!clean || PROTECTED_CORE_WORLDS.has(clean)) return false;
  return EPHEMERAL_TEST_WORLD_RE.test(clean);
}

export function isTestingAccountIdentity(identity: {
  id?: string;
  email?: string;
  name?: string;
  role?: UserRole;
  isTestingAccount?: boolean;
}): boolean {
  const email = String(identity.email ?? '').trim().toLowerCase();
  const id = String(identity.id ?? '').trim();
  const name = String(identity.name ?? '').trim();
  if (id === 'admin_gamedev' || (email && PRIVILEGED_ADMIN_EMAILS.has(email))) {
    return false;
  }
  if (identity.isTestingAccount === true) return true;
  if (email && TESTING_EMAIL_DOMAIN_RE.test(email)) return true;
  if (id && TESTING_ACCOUNT_ID_PREFIX_RE.test(id)) return true;
  if (name && TESTING_ACCOUNT_NAME_RE.test(name)) return true;
  if (!email && id && id !== 'admin_gamedev') return true;
  return false;
}

const SHIRT_PALETTE = ['#3f8fd9', '#d95b43', '#49a863', '#c99334', '#8e63c9', '#38a3a5'];
const MAX_OWNED_WORLD_PLAYERS = 10;

const PRIVILEGED_ADMIN_EMAILS = new Set<string>(['puncisters@gmail.com']);
const PRIVILEGED_ADMIN_USERNAMES = new Set<string>(['gamedev', 'god']);

export function resolvePrivilegedRole(
  currentRole: UserRole | undefined,
  identity: { email?: string; username?: string }
): UserRole {
  if (currentRole === 'admin') return 'admin';
  const normalizedEmail = (identity.email ?? '').trim().toLowerCase();
  const normalizedUsername = (identity.username ?? '').trim().toLowerCase();
  if (normalizedEmail && PRIVILEGED_ADMIN_EMAILS.has(normalizedEmail)) return 'admin';
  if (normalizedUsername && PRIVILEGED_ADMIN_USERNAMES.has(normalizedUsername)) return 'admin';
  return 'player';
}

const DEFAULT_STATS: Record<PlayerStatKey, number> = {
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

export class AuthoritativeWorldStore {
  readonly serverId: string;
  readonly createdAt: number = Date.now();
  readonly dataDir: string;
  readonly worldsDir: string;
  readonly playersDir: string;
  readonly accountsFile: string;
  readonly sessionsFile: string;
  readonly configFile: string;
  readonly exchangeFile: string;
  readonly announcementsFile: string;
  readonly homeworldV2MigrationFile: string;
  readonly enableDatabaseSync: boolean;
  readonly shouldSeedDefaultAccounts: boolean;

  private worlds = new Map<string, LiveWorld>();
  private players = new Map<string, PlayerAccount>();
  private credentials: CredentialRecord[] = [];
  private sessions = new Map<string, SessionRecord>();
  private gameConfig: GameConfig = cloneGameConfig(DEFAULT_GAME_CONFIG);
  private exchangeState: ExchangeSnapshot = {
    listings: [],
    priceStats: {},
    totalWlBurned: 0,
    totalGemsCleared: 0,
  };
  private readonly announcementService: AnnouncementStoreService;
  private lastPunchAt = new Map<string, number>();
  private lastChatAt = new Map<string, number>();
  private lastKnownPositions = new Map<string, { pose: ResumePosition; savedAt: number }>();
  private worldSaveScheduler = new CoalescedSaveScheduler(1500);
  private worldsSummaryCache = new WorldsSummaryCache(30_000);
  private readonly serviceCtx: WorldStoreServiceContext = {
    worlds: this.worlds,
    lastChatAt: this.lastChatAt,
    lastKnownPositions: this.lastKnownPositions,
    getGameConfig: () => this.gameConfig,
    resetGameConfig: () => {
      this.gameConfig = cloneGameConfig(DEFAULT_GAME_CONFIG);
      this.saveGameConfig();
    },
    getExchangeState: () => this.exchangeState,
    saveExchange: () => this.saveExchange(),
    addInventory: (account, itemId, qty, opts) => this.addInventory(account, itemId, qty, opts),
    addInventoryPartial: (account, itemId, qty, opts) =>
      this.addInventoryPartial(account, itemId, qty, opts),
    addFishInventorySlot: (
      account,
      fishItemId,
      weightGrams,
      sizeTier,
      caughtDepth,
      explicitGemValue,
      existingInstanceId
    ) =>
      this.addFishInventorySlot(
        account,
        fishItemId,
        weightGrams,
        sizeTier,
        caughtDepth,
        explicitGemValue,
        existingInstanceId
      ),
    consumeInventory: (account, itemId, qty) => this.consumeInventory(account, itemId, qty),
    canFitInventory: (account, items) => this.canFitInventory(account, items),
    getMaxBackpackSlots: (account) => this.getMaxBackpackSlots(account),
    getBackpackSlotCount: (account) => this.getBackpackSlotCount(account),
    getWardrobeSlotCount: (account) => this.getWardrobeSlotCount(account),
    compactVaultboxSlots: (slots) => this.compactVaultboxSlots(slots),
    playerHasFarmingHoeAnywhere: (account) => this.playerHasFarmingHoeAnywhere(account),
    saveWorld: (live) => this.saveWorld(live),
    savePlayer: (account) => this.savePlayer(account),
    tryAwardCoreToken: (live, account, source) => this.tryAwardCoreToken(live, account, source),
    awardWorldXp: (live, account, gained) => this.awardWorldXp(live, account, gained),
    findPlayerByNameOrId: (query) => this.findPlayerByNameOrId(query),
    loadPlayerById: (id) => this.loadPlayerById(id),
    getUserPersonalWorld: (userId) => this.getUserPersonalWorld(userId),
    getCredentialForPlayer: (account) =>
      this.credentials.find(
        (c) => c.accountId === account.id || c.usernameLower === account.name.toLowerCase()
      ),
    listAllPlayerAccounts: () => this.listAllPlayerAccounts(),
    setCredentialRoleForPlayer: (account, role) => this.setCredentialRoleForPlayer(account, role),
    getOrCreateWorld: (rawName) => this.getOrCreateWorld(rawName),
    hydrateWorldDefaults: (state) => this.hydrateWorldDefaults(state),
    seedInitialFluidFrontier: (state) => this.seedInitialFluidFrontier(state),
    clearTileMetadata: (live, tx, ty) => this.clearTileMetadata(live, tx, ty),
    applyAdminTileSet: (live, tx, ty, itemId, layer, actorId, actorName) =>
      this.applyAdminTileSet(live, tx, ty, itemId, layer, actorId, actorName),
    listWorldEntities: (live, callerAccount) => this.listWorldEntities(live, callerAccount),
    recordPlayerPose: (worldName, playerId, pose) =>
      this.recordPlayerPose(worldName, playerId, pose),
  };

  private homeworldV2MigrationReady: boolean;

  isSqlSyncEnabled(): boolean {
    return this.enableDatabaseSync && isSupabasePostgresConfigured();
  }

  private resolveRoleForStore(
    currentRole: UserRole | undefined,
    identity: { email?: string; username?: string }
  ): UserRole {
    if (!this.shouldSeedDefaultAccounts) {
      return currentRole === 'admin' ? 'admin' : 'player';
    }
    return resolvePrivilegedRole(currentRole, identity);
  }

  constructor(options: WorldStoreOptions = {}) {
    this.serverId = (options.serverId || 'official').trim() || 'official';
    this.dataDir = path.resolve(options.dataDir ?? DEFAULT_DATA_DIR);
    this.worldsDir = path.join(this.dataDir, 'worlds');
    this.playersDir = path.join(this.dataDir, 'players');
    this.accountsFile = path.join(this.dataDir, 'accounts.json');
    this.sessionsFile = path.join(this.dataDir, 'sessions.json');
    this.configFile = path.join(this.dataDir, 'game-config.json');
    this.exchangeFile = path.join(this.dataDir, 'exchange.json');
    this.announcementsFile = path.join(this.dataDir, 'announcements.json');
    this.homeworldV2MigrationFile = path.join(this.dataDir, 'homeworld-v2-migration.json');
    this.enableDatabaseSync = options.enableDatabaseSync ?? this.serverId === 'official';
    this.shouldSeedDefaultAccounts = options.seedDefaultAccounts ?? this.serverId === 'official';
    this.homeworldV2MigrationReady = IS_TEST_RUNTIME || !this.enableDatabaseSync;

    this.announcementService = new AnnouncementStoreService({
      filePath: this.announcementsFile,
      isSqlConfigured: () => this.isSqlSyncEnabled(),
      syncSql: (key, value) => syncAppStateToSql(key, value),
    });

    fs.mkdirSync(this.worldsDir, { recursive: true });
    fs.mkdirSync(this.playersDir, { recursive: true });

    const catalogCheck = validateCatalogReferences();
    if (!catalogCheck.valid) {
      console.warn('[CatalogValidator] Reference issues found:', catalogCheck.warnings);
    }

    // Never wipe persisted user data or worlds on startup; hydrate from local disk + DB instead.
    this.loadCredentials();
    this.loadSessions();
    this.loadGameConfig();
    this.loadExchange();
    this.announcementService.loadFromDiskOnly();
    if (this.shouldSeedDefaultAccounts) {
      this.seedDefaultAccounts();
    }
    if (!IS_TEST_RUNTIME && this.shouldSeedDefaultAccounts) {
      const purged = this.purgeAllTestingAccountsAndWorlds();
      if (purged.deletedAccounts > 0 || purged.deletedWorlds > 0) {
        console.log(
          `[Cleanup] Purged ${purged.deletedAccounts} testing accounts and ${purged.deletedWorlds} temporary/test worlds.`
        );
      }
    }
    this.getOrCreateWorld('START');
    this.getOrCreateWorld('NEXUS');
    this.getOrCreateWorld('DWELLER');
    this.getOrCreateWorld('FISHING');
    this.getOrCreateWorld('STATION');
    this.getOrCreateWorld('TRADE');
    this.getOrCreateWorld('FARM');
  }

  /**
   * Hydrates accounts, sessions, config, exchange, players, announcements, and worlds from
   * Supabase Postgres so ephemeral container restarts never lose saved user progress or personal worlds.
   * On an empty/fresh Supabase database, seeds and persists default Official Server records.
   */
  async hydrateFromDatabase(): Promise<{ usersHydrated: number; worldsHydrated: number }> {
    if (!this.isSqlSyncEnabled()) {
      return { usersHydrated: 0, worldsHydrated: 0 };
    }
    const {
      accounts: sqlAccounts,
      sessions: sqlSessions,
      userProfiles,
      worldStates,
      announcementRows,
      appStates,
    } = await loadAllSnapshotsFromSql();

    const sqlPurgeUserIds = new Set<string>();
    const sqlPurgeWorldNames = new Set<string>();
    const keptAccountIds = new Set<string>();

    // Seed keptAccountIds with any existing non-testing local credentials/players
    for (const c of this.credentials) {
      if (!isTestingAccountIdentity({ id: c.accountId, email: c.email, name: c.username, role: c.role })) {
        keptAccountIds.add(c.accountId);
      }
    }
    for (const acc of this.players.values()) {
      if (!isTestingAccountIdentity(acc)) {
        keptAccountIds.add(acc.id);
      }
    }
    keptAccountIds.add('admin_gamedev');

    // 1. Credentials from normalized accounts table (+ legacy app_state fallback if present)
    const combinedSqlCreds: CredentialRecord[] = [...sqlAccounts];
    if (Array.isArray(appStates.credentials?.items)) {
      for (const rawCred of appStates.credentials.items as CredentialRecord[]) {
        if (!rawCred?.accountId || !rawCred?.usernameLower) continue;
        if (!combinedSqlCreds.some((c) => c.accountId === rawCred.accountId)) {
          combinedSqlCreds.push(rawCred);
        }
      }
    }

    let nonTestingSqlCredCount = 0;
    if (combinedSqlCreds.length > 0) {
      let credChanged = false;
      for (const rawCred of combinedSqlCreds) {
        if (!rawCred?.accountId || !rawCred?.usernameLower) continue;
        if (
          isTestingAccountIdentity({
            id: rawCred.accountId,
            email: rawCred.email,
            name: rawCred.username,
            role: rawCred.role,
          })
        ) {
          sqlPurgeUserIds.add(rawCred.accountId);
          continue;
        }
        nonTestingSqlCredCount += 1;
        keptAccountIds.add(rawCred.accountId);
        const existingIdx = this.credentials.findIndex(
          (c) => c.accountId === rawCred.accountId || c.usernameLower === rawCred.usernameLower
        );
        if (existingIdx === -1) {
          this.credentials.push(rawCred);
          credChanged = true;
        } else if (rawCred.supabaseAuthUid && !this.credentials[existingIdx].supabaseAuthUid) {
          this.credentials[existingIdx].supabaseAuthUid = rawCred.supabaseAuthUid;
          credChanged = true;
        }
      }
      if (credChanged) {
        fs.writeFileSync(this.accountsFile, JSON.stringify(this.credentials, null, 2), 'utf8');
      }
    }

    // 2. User Profiles (evaluate before sessions & worlds so real vs testing owners are known)
    let usersHydrated = 0;
    for (const row of userProfiles) {
      const rawProfile = row.profileData as unknown as PlayerAccount;
      const parsed = this.hydrateAccountDefaults({
        ...rawProfile,
        id: rawProfile?.id || row.uid,
      });
      if (isTestingAccountIdentity(parsed)) {
        sqlPurgeUserIds.add(row.uid);
        sqlPurgeUserIds.add(parsed.id);
        continue;
      }
      keptAccountIds.add(parsed.id);
      keptAccountIds.add(row.uid);
      const diskPath = path.join(this.playersDir, `${this.safeFileId(parsed.id)}.json`);
      const existingDisk = fs.existsSync(diskPath) ? this.loadPlayerById(parsed.id) : null;
      const score = (a: PlayerAccount | null) =>
        a ? a.level * 100000 + a.xp + a.gems + a.inventory.length * 100 + (a.hasClaimedStarterLootbox ? 500 : 0) : -1;
      if (!existingDisk || score(parsed) > score(existingDisk)) {
        this.players.set(parsed.id, parsed);
        fs.writeFileSync(diskPath, JSON.stringify(parsed), 'utf8');
        usersHydrated += 1;
      }
    }

    // 3. Sessions from normalized sessions table (+ legacy app_state fallback if present)
    const nowMs = Date.now();
    const combinedSqlSessions: SessionRecord[] = [...sqlSessions];
    if (Array.isArray(appStates.sessions?.items)) {
      for (const s of appStates.sessions.items as SessionRecord[]) {
        if (!s?.token || !s?.accountId) continue;
        if (!combinedSqlSessions.some((existing) => existing.token === s.token)) {
          combinedSqlSessions.push(s);
        }
      }
    }

    if (combinedSqlSessions.length > 0) {
      let sessChanged = false;
      for (const s of combinedSqlSessions) {
        if (!s?.token || !s?.accountId) continue;
        if (s.expiresAt && s.expiresAt <= nowMs) continue;
        if (sqlPurgeUserIds.has(s.accountId) || !keptAccountIds.has(s.accountId)) {
          continue;
        }
        if (!this.sessions.has(s.token)) {
          this.sessions.set(s.token, {
            token: s.token,
            accountId: s.accountId,
            createdAt: s.createdAt || nowMs,
            expiresAt: s.expiresAt ?? (s.createdAt || nowMs) + DEFAULT_SESSION_TTL_MS,
          });
          sessChanged = true;
        }
      }
      if (sessChanged) {
        const arr = Array.from(this.sessions.values()).slice(-500);
        fs.writeFileSync(this.sessionsFile, JSON.stringify(arr), 'utf8');
      }
    }

    // 4. Game Config, Exchange & Announcements
    if (appStates.game_config && !fs.existsSync(this.configFile)) {
      this.gameConfig = sanitizeGameConfig(appStates.game_config as Partial<GameConfig>);
      fs.writeFileSync(this.configFile, JSON.stringify(this.gameConfig, null, 2), 'utf8');
    }
    if (appStates.exchange && !fs.existsSync(this.exchangeFile)) {
      const rawEx = appStates.exchange as Partial<ExchangeSnapshot>;
      this.exchangeState = {
        listings: Array.isArray(rawEx.listings) ? rawEx.listings : [],
        priceStats: rawEx.priceStats && typeof rawEx.priceStats === 'object' ? rawEx.priceStats : {},
        totalWlBurned: Number(rawEx.totalWlBurned ?? 0),
        totalGemsCleared: Number(rawEx.totalGemsCleared ?? 0),
      };
      fs.writeFileSync(this.exchangeFile, JSON.stringify(this.exchangeState, null, 2), 'utf8');
    }
    if (appStates.announcements) {
      this.announcementService.hydrateFromRemote(appStates.announcements);
    } else if (announcementRows.length > 0) {
      this.announcementService.hydrateFromRemote(announcementRows);
    }

    // 5. Worlds (skip & flag temporary/testing worlds while protecting core + real player worlds)
    let worldsHydrated = 0;
    for (const rawWorld of worldStates) {
      const cleanName = String(rawWorld?.name ?? '').trim().toUpperCase();
      if (!cleanName) continue;
      if (rawWorld.worldKind === 'mine_shaft' || rawWorld.worldKind === 'rift') {
        if (!PROTECTED_CORE_WORLDS.has(cleanName)) {
          sqlPurgeWorldNames.add(cleanName);
        }
        continue;
      }

      const ownerId = rawWorld.worldLock?.ownerId ?? '';
      const ownerName = rawWorld.worldLock?.ownerName ?? '';
      const isProtected =
        PROTECTED_CORE_WORLDS.has(cleanName) || Boolean(ownerId && keptAccountIds.has(ownerId));
      if (!isProtected) {
        const isTestWorld =
          rawWorld.isTemporary === true ||
          isEphemeralTestWorldName(cleanName) ||
          (ownerId && sqlPurgeUserIds.has(ownerId)) ||
          (ownerId && TESTING_ACCOUNT_ID_PREFIX_RE.test(ownerId)) ||
          (ownerName && TESTING_ACCOUNT_NAME_RE.test(ownerName));
        if (isTestWorld) {
          sqlPurgeWorldNames.add(cleanName);
          continue;
        }
      }

      if (cleanName === 'NEXUS' && (rawWorld.nexusLayoutVersion ?? 0) !== NEXUS_LAYOUT_VERSION) {
        continue;
      }
      const hydrated = this.hydrateWorldDefaults(rawWorld);
      const diskPath = path.join(this.worldsDir, `${hydrated.name}.json`);
      let existingRev = -1;
      if (fs.existsSync(diskPath)) {
        try {
          const diskParsed = JSON.parse(fs.readFileSync(diskPath, 'utf8')) as WorldState;
          existingRev = diskParsed.revision ?? 0;
        } catch {
          existingRev = -1;
        }
      }
      if (!fs.existsSync(diskPath) || (hydrated.revision ?? 0) > existingRev) {
        fs.writeFileSync(diskPath, JSON.stringify(hydrated), 'utf8');
        const liveExisting = this.worlds.get(hydrated.name);
        if (liveExisting) {
          liveExisting.state = hydrated;
          liveExisting.fluidFrontier = this.seedInitialFluidFrontier(hydrated);
        }
        worldsHydrated += 1;
      }
    }

    // 6. Permanently purge any detected testing records from Supabase Postgres
    if (!IS_TEST_RUNTIME && (sqlPurgeUserIds.size > 0 || sqlPurgeWorldNames.size > 0)) {
      const uidsToPurge = Array.from(sqlPurgeUserIds);
      const worldsToPurge = Array.from(sqlPurgeWorldNames);
      const sqlPurged = await deleteTestingSnapshotsFromSql(uidsToPurge, worldsToPurge);
      if (sqlPurged.deletedUsers > 0 || sqlPurged.deletedWorlds > 0) {
        console.log(
          `[Cleanup] Purged ${sqlPurged.deletedUsers} testing users and ${sqlPurged.deletedWorlds} temporary/test worlds from Supabase Postgres.`
        );
      }
    }

    if (this.shouldSeedDefaultAccounts) {
      this.seedDefaultAccounts();
    }
    if (!IS_TEST_RUNTIME && this.shouldSeedDefaultAccounts) {
      if (
        appStates?.homeworld_v2_migration &&
        Number((appStates.homeworld_v2_migration as { schemaVersion?: number }).schemaVersion) >=
          HOMEWORLD_SCHEMA_VERSION &&
        !fs.existsSync(this.homeworldV2MigrationFile)
      ) {
        try {
          fs.writeFileSync(
            this.homeworldV2MigrationFile,
            JSON.stringify(appStates.homeworld_v2_migration, null, 2),
            'utf8'
          );
        } catch {
          // ignore
        }
      }
      this.purgeAllTestingAccountsAndWorlds();
    }

    // 7. Fresh rebuild seeding into Supabase Postgres when database starts empty
    if (!IS_TEST_RUNTIME && nonTestingSqlCredCount === 0) {
      for (const cred of this.credentials) {
        if (!isTestingAccountIdentity({ id: cred.accountId, email: cred.email, name: cred.username, role: cred.role })) {
          await syncAccountToSql(cred);
        }
      }
      for (const acc of this.listAllPlayerAccounts(false)) {
        await syncPlayerSnapshotToSql({
          uid: acc.id,
          email: acc.email,
          username: acc.name,
          role: acc.role,
          gems: acc.gems,
          xp: acc.xp,
          level: acc.level,
          fishingScore: roundFishingScoreFp(acc.fishingScore ?? 0),
          fishCaught: Math.max(0, Math.floor(Number(acc.stats?.fishCaught ?? 0))),
          isTestingAccount: false,
          profileData: acc as unknown as Record<string, unknown>,
        });
      }
      for (const sess of this.sessions.values()) {
        const acc = this.loadPlayerById(sess.accountId);
        if (acc && !this.isTestingAccount(acc)) {
          await syncSessionToSql(sess);
        }
      }
    }

    if (!IS_TEST_RUNTIME && worldStates.length === 0) {
      for (const coreName of PROTECTED_CORE_WORLDS) {
        const lw = this.getOrCreateWorld(coreName);
        await syncWorldSnapshotToSql(lw.state);
      }
      await syncAppStateToSql('game_config', this.gameConfig as unknown as Record<string, unknown>);
      await syncAppStateToSql('exchange', this.exchangeState as unknown as Record<string, unknown>);
      if (announcementRows.length === 0) {
        await syncAnnouncementsToSql(this.announcementService.getAllAnnouncements());
      }
    }

    return { usersHydrated, worldsHydrated };
  }

  /**
   * Idempotent one-time Homeworld v2 Migration:
   * Wipes ONLY legacy personal realms (isPersonalRealm === true && homeworldSchemaVersion < 2),
   * never touching PROTECTED_CORE_WORLDS, standard non-personal worlds, mine shafts, or rifts.
   * Clears affected owners' ownedWorldName while preserving inventory, currencies, mastery,
   * achievements, friends, and hasClaimedStarterLootbox.
   */
  async runHomeworldV2Migration(options?: { forceInTest?: boolean }): Promise<{
    skipped: boolean;
    wipedWorlds: string[];
    clearedOwners: number;
  }> {
    if ((IS_TEST_RUNTIME || !this.enableDatabaseSync) && !options?.forceInTest) {
      this.homeworldV2MigrationReady = true;
      return { skipped: true, wipedWorlds: [], clearedOwners: 0 };
    }
    if (fs.existsSync(this.homeworldV2MigrationFile)) {
      try {
        const marker = JSON.parse(fs.readFileSync(this.homeworldV2MigrationFile, 'utf8')) as {
          schemaVersion?: number;
        };
        if ((marker.schemaVersion ?? 0) >= HOMEWORLD_SCHEMA_VERSION) {
          this.homeworldV2MigrationReady = true;
          return { skipped: true, wipedWorlds: [], clearedOwners: 0 };
        }
      } catch {
        // proceed if marker corrupted
      }
    }

    const legacyPersonalWorlds = new Set<string>();

    // 1. Scan loaded in-memory worlds
    for (const [wName, lw] of this.worlds.entries()) {
      const clean = wName.trim().toUpperCase();
      if (PROTECTED_CORE_WORLDS.has(clean)) continue;
      if (lw.state.worldKind === 'mine_shaft' || lw.state.worldKind === 'rift') continue;
      if (lw.state.isPersonalRealm === true && (lw.state.homeworldSchemaVersion ?? 1) < HOMEWORLD_SCHEMA_VERSION) {
        legacyPersonalWorlds.add(clean);
      }
    }

    // 2. Scan disk worlds directory
    if (fs.existsSync(this.worldsDir)) {
      for (const file of fs.readdirSync(this.worldsDir)) {
        if (!file.endsWith('.json')) continue;
        const clean = file.replace(/\.json$/, '').trim().toUpperCase();
        if (PROTECTED_CORE_WORLDS.has(clean) || legacyPersonalWorlds.has(clean)) continue;
        try {
          const parsed = JSON.parse(fs.readFileSync(path.join(this.worldsDir, file), 'utf8')) as WorldState;
          if (parsed.worldKind === 'mine_shaft' || parsed.worldKind === 'rift') continue;
          if (parsed.isPersonalRealm === true && (parsed.homeworldSchemaVersion ?? 1) < HOMEWORLD_SCHEMA_VERSION) {
            legacyPersonalWorlds.add(clean);
          }
        } catch {
          // ignore corrupted file
        }
      }
    }

    // 3. Delete all targeted legacy personal realms across Memory, Disk, Cloud SQL, and Firestore
    const wipedWorlds: string[] = [];
    for (const wName of legacyPersonalWorlds) {
      if (this.deleteWorldCompletely(wName)) {
        wipedWorlds.push(wName);
      }
    }

    // 4. Clear ownedWorldName for accounts pointing to wiped or missing legacy personal realms
    //    while preserving hasClaimedStarterLootbox and all other account progress.
    let clearedOwners = 0;
    for (const acc of this.listAllPlayerAccounts()) {
      if (!acc.ownedWorldName) continue;
      const ownedClean = acc.ownedWorldName.trim().toUpperCase();
      const stillExists =
        this.worlds.has(ownedClean) || fs.existsSync(path.join(this.worldsDir, `${ownedClean}.json`));
      if (legacyPersonalWorlds.has(ownedClean) || !stillExists) {
        acc.ownedWorldName = undefined;
        this.savePlayer(acc);
        clearedOwners += 1;
      }
    }

    const markerPayload = {
      schemaVersion: HOMEWORLD_SCHEMA_VERSION,
      completedAt: Date.now(),
      wipedWorlds,
      clearedOwners,
    };
    try {
      fs.writeFileSync(this.homeworldV2MigrationFile, JSON.stringify(markerPayload, null, 2), 'utf8');
    } catch {
      // ignore
    }
    if (this.isSqlSyncEnabled()) {
      await syncAppStateToSql('homeworld_v2_migration', markerPayload);
    }

    this.homeworldV2MigrationReady = true;
    if (wipedWorlds.length > 0 || clearedOwners > 0) {
      console.log(
        `[Homeworld v2 Migration] Wiped ${wipedWorlds.length} legacy personal worlds and reset ${clearedOwners} owner bindings.`
      );
    }
    return { skipped: false, wipedWorlds, clearedOwners };
  }

  private hashPassword(password: string, salt?: string): string {
    const s = salt ?? crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, s, 64).toString('hex');
    return `${s}:${derived}`;
  }

  private verifyPassword(password: string, stored: string): boolean {
    const [salt, hashHex] = stored.split(':');
    if (!salt || !hashHex) return false;
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }

  private loadCredentials() {
    if (!fs.existsSync(this.accountsFile)) {
      this.credentials = [];
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.accountsFile, 'utf8'));
      this.credentials = Array.isArray(parsed) ? (parsed as CredentialRecord[]) : [];
    } catch {
      this.credentials = [];
    }
  }

  private saveCredentials(targetCred?: CredentialRecord) {
    fs.writeFileSync(this.accountsFile, JSON.stringify(this.credentials, null, 2), 'utf8');
    if (this.isSqlSyncEnabled()) {
      const list = targetCred
        ? [targetCred]
        : this.credentials.filter(
            (c) =>
              !isTestingAccountIdentity({
                id: c.accountId,
                email: c.email,
                name: c.username,
                role: c.role,
              })
          );
      for (const cred of list) {
        if (
          !isTestingAccountIdentity({
            id: cred.accountId,
            email: cred.email,
            name: cred.username,
            role: cred.role,
          })
        ) {
          void syncAccountToSql(cred);
        }
      }
    }
  }

  private isSessionPersistent(accountId: string): boolean {
    const acc = this.players.get(accountId) ?? this.loadPlayerById(accountId);
    if (acc) return !this.isTestingAccount(acc);
    const cred = this.credentials.find((c) => c.accountId === accountId);
    if (cred) {
      return !isTestingAccountIdentity({
        id: cred.accountId,
        email: cred.email,
        name: cred.username,
        role: cred.role,
      });
    }
    return !TESTING_ACCOUNT_ID_PREFIX_RE.test(accountId);
  }

  private loadSessions() {
    if (!fs.existsSync(this.sessionsFile)) return;
    const nowMs = Date.now();
    try {
      const parsed = JSON.parse(fs.readFileSync(this.sessionsFile, 'utf8'));
      if (Array.isArray(parsed)) {
        for (const s of parsed as SessionRecord[]) {
          if (!s?.token || !s?.accountId) continue;
          if (s.expiresAt && s.expiresAt <= nowMs) continue;
          this.sessions.set(s.token, {
            token: s.token,
            accountId: s.accountId,
            createdAt: s.createdAt || nowMs,
            expiresAt: s.expiresAt ?? (s.createdAt || nowMs) + DEFAULT_SESSION_TTL_MS,
          });
        }
      }
    } catch {
      // ignore corrupted sessions
    }
  }

  private saveSessions(createdSession?: SessionRecord) {
    const arr = Array.from(this.sessions.values()).slice(-500);
    fs.writeFileSync(this.sessionsFile, JSON.stringify(arr), 'utf8');
    if (createdSession && this.isSqlSyncEnabled() && this.isSessionPersistent(createdSession.accountId)) {
      void syncSessionToSql(createdSession);
    }
  }

  private loadGameConfig() {
    if (!fs.existsSync(this.configFile)) {
      this.gameConfig = cloneGameConfig(DEFAULT_GAME_CONFIG);
      this.gameConfig.mechanics.viewScale = DEFAULT_VIEW_SCALE;
      return;
    }
    try {
      const raw = JSON.parse(fs.readFileSync(this.configFile, 'utf8')) as Partial<GameConfig>;
      this.gameConfig = sanitizeGameConfig(raw);
    } catch {
      this.gameConfig = cloneGameConfig(DEFAULT_GAME_CONFIG);
    }
  }

  private saveGameConfig() {
    fs.writeFileSync(this.configFile, JSON.stringify(this.gameConfig, null, 2), 'utf8');
    if (this.isSqlSyncEnabled()) {
      void syncAppStateToSql('game_config', this.gameConfig as unknown as Record<string, unknown>);
    }
  }

  private seedDefaultAccounts() {
    const adminEmail = 'puncisters@gmail.com';
    const adminUser = 'GameDev';
    const existing = this.credentials.find(
      (c) => c.email === adminEmail || c.usernameLower === adminUser.toLowerCase()
    );
    if (!existing) {
      const accountId = 'admin_gamedev';
      const cred: CredentialRecord = {
        accountId,
        email: adminEmail,
        username: adminUser,
        usernameLower: adminUser.toLowerCase(),
        passwordHash: this.hashPassword('123456'),
        role: 'admin',
        createdAt: Date.now(),
      };
      this.credentials.push(cred);
      this.saveCredentials();
      const acc = this.createEmptyPlayerAccount(accountId, adminUser, adminEmail, 'admin');
      this.players.set(accountId, acc);
      this.savePlayer(acc);
    } else {
      let changed = false;
      if (existing.role !== 'admin') {
        existing.role = 'admin';
        changed = true;
      }
      if (existing.email !== adminEmail) {
        existing.email = adminEmail;
        changed = true;
      }
      if (changed) this.saveCredentials();
      const acc = this.loadPlayerById(existing.accountId);
      if (acc) {
        acc.role = 'admin';
        acc.email = adminEmail;
        this.savePlayer(acc);
      } else {
        const created = this.createEmptyPlayerAccount(
          existing.accountId,
          existing.username,
          adminEmail,
          'admin'
        );
        this.players.set(existing.accountId, created);
        this.savePlayer(created);
      }
    }

    this.enforcePrivilegedAdminRoles();
  }

  /**
   * Ensures every existing credential and persisted player profile whose username or email
   * is in the privileged Administrator list (e.g. GameDev, GOD) has role = 'admin' synced
   * across local disk and Supabase Postgres without altering passwords or player data.
   */
  private enforcePrivilegedAdminRoles() {
    let credsChanged = false;
    for (const cred of this.credentials) {
      const targetRole = this.resolveRoleForStore(cred.role, {
        email: cred.email,
        username: cred.username,
      });
      if (targetRole === 'admin') {
        if (cred.role !== 'admin') {
          cred.role = 'admin';
          credsChanged = true;
        }
        const acc = this.loadPlayerById(cred.accountId);
        if (acc && acc.role !== 'admin') {
          acc.role = 'admin';
          this.savePlayer(acc);
        }
      }
    }
    if (credsChanged) {
      this.saveCredentials();
    }

    // Also upgrade any persisted player JSON whose username is in the privileged admin set
    // (covers accounts hydrated before credentials or created via legacy/OAuth paths).
    try {
      const files = fs.readdirSync(this.playersDir);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        const filePath = path.join(this.playersDir, file);
        try {
          const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as PlayerAccount;
          if (!raw?.id) continue;
          const targetRole = this.resolveRoleForStore(raw.role, {
            email: raw.email,
            username: raw.name,
          });
          if (targetRole === 'admin' && raw.role !== 'admin') {
            raw.role = 'admin';
            const hydrated = this.hydrateAccountDefaults(raw);
            this.players.set(hydrated.id, hydrated);
            this.savePlayer(hydrated);
          }
        } catch {
          // ignore unreadable player files
        }
      }
    } catch {
      // ignore if directory cannot be enumerated
    }
  }

  private safeFileId(id: string): string {
    return id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
  }

  private pickShirtColor(id: string): string {
    let sum = 0;
    for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
    return SHIRT_PALETTE[sum % SHIRT_PALETTE.length];
  }

  private loadExchange() {
    if (!fs.existsSync(this.exchangeFile)) return;
    try {
      const raw = JSON.parse(fs.readFileSync(this.exchangeFile, 'utf8')) as Partial<ExchangeSnapshot>;
      this.exchangeState = {
        listings: Array.isArray(raw.listings) ? raw.listings : [],
        priceStats: raw.priceStats && typeof raw.priceStats === 'object' ? raw.priceStats : {},
        totalWlBurned: Number(raw.totalWlBurned ?? 0),
        totalGemsCleared: Number(raw.totalGemsCleared ?? 0),
      };
    } catch {
      // ignore corrupted exchange state
    }
  }

  private saveExchange() {
    fs.writeFileSync(this.exchangeFile, JSON.stringify(this.exchangeState, null, 2), 'utf8');
    if (this.isSqlSyncEnabled()) {
      void syncAppStateToSql('exchange', this.exchangeState as unknown as Record<string, unknown>);
    }
  }

  getExchangeSnapshot(): ExchangeSnapshot {
    return {
      listings: this.exchangeState.listings.map((l) => ({ ...l })),
      priceStats: { ...this.exchangeState.priceStats },
      totalWlBurned: this.exchangeState.totalWlBurned,
      totalGemsCleared: this.exchangeState.totalGemsCleared,
    };
  }

  getAnnouncements(role?: UserRole): GameAnnouncement[] {
    return this.announcementService.getAnnouncementsForRole(role);
  }

  getAnnouncementMeta() {
    return this.announcementService.getMeta();
  }

  restoreAnnouncementsFromBackupIfUninitialized(items: GameAnnouncement[]): boolean {
    return this.announcementService.restoreFromDurableBackupIfUninitialized(items);
  }

  manageAnnouncement(
    actor: Pick<PlayerAccount, 'id' | 'name' | 'role'> | null | undefined,
    opts: AnnouncementManageOptions
  ): AnnouncementManageResult {
    return this.announcementService.manage(actor, opts);
  }

  private hydrateAccountDefaults(acc: PlayerAccount): PlayerAccount {
    acc.email = acc.email ?? '';
    acc.role = this.resolveRoleForStore(acc.role, { email: acc.email, username: acc.name });
    acc.equipped = acc.equipped ?? {};
    acc.stats = { ...DEFAULT_STATS, ...(acc.stats ?? {}) };
    acc.claimedAchievements = acc.claimedAchievements ?? [];
    acc.friends = acc.friends ?? [];
    acc.incomingRequests = acc.incomingRequests ?? [];
    acc.favoriteWorlds = acc.favoriteWorlds ?? ['NEXUS'];
    acc.recentWorlds = acc.recentWorlds ?? ['NEXUS'];
    acc.processedTxIds = acc.processedTxIds ?? [];
    acc.activeBuffs = (acc.activeBuffs ?? []).filter((b) => b.expiresAt > Date.now());
    acc.unclaimedWl = Math.max(0, Math.floor(Number(acc.unclaimedWl ?? 0)));
    acc.alterbits = Math.max(0, Math.floor(Number(acc.alterbits ?? 0)));
    acc.pixobytes = Math.max(0, Math.floor(Number(acc.pixobytes ?? 0)));
    acc.cropMasteryXp = Math.max(0, Math.floor(Number(acc.cropMasteryXp ?? 0)));
    acc.cropMasteryLevel = Math.max(1, Math.floor(Number(acc.cropMasteryLevel ?? 1)));
    acc.farmablockMasteryXp = Math.max(0, Math.floor(Number(acc.farmablockMasteryXp ?? 0)));
    acc.farmablockMasteryLevel = Math.max(1, Math.floor(Number(acc.farmablockMasteryLevel ?? 1)));
    acc.hasClaimedStarterLootbox = Boolean(acc.hasClaimedStarterLootbox);
    const cleanRiftCompletions: Record<number, number> = {};
    if (acc.riftCompletions && typeof acc.riftCompletions === 'object') {
      for (const t of [1, 2, 3, 4, 5]) {
        const val = Math.max(0, Math.floor(Number(acc.riftCompletions[t] ?? 0)));
        if (val > 0) cleanRiftCompletions[t] = val;
      }
    }
    acc.riftCompletions = cleanRiftCompletions;
    const cleanRiftPermits: Record<number, boolean> = {};
    if (acc.riftPermits && typeof acc.riftPermits === 'object') {
      for (const t of [2, 3, 4, 5]) {
        if (Boolean(acc.riftPermits[t])) cleanRiftPermits[t] = true;
      }
    }
    acc.riftPermits = cleanRiftPermits;
    acc.fishingScore = roundFishingScoreFp(acc.fishingScore ?? 0);
    // Reconcile account & mastery XP against current active dataset curves so modified datasets never leave overflow XP
    const reconciledMain = addXp(acc.level, acc.xp, 0, this.gameConfig.datasets?.playerMainXp);
    acc.level = reconciledMain.level;
    acc.xp = reconciledMain.xp;
    const reconciledCrop = addMasteryXp(
      acc.cropMasteryLevel,
      acc.cropMasteryXp,
      0,
      this.gameConfig.datasets?.cropMastery ?? 'crop'
    );
    acc.cropMasteryLevel = reconciledCrop.level;
    acc.cropMasteryXp = reconciledCrop.xp;
    const reconciledFarma = addMasteryXp(
      acc.farmablockMasteryLevel,
      acc.farmablockMasteryXp,
      0,
      this.gameConfig.datasets?.farmablockMastery ?? 'farmablock'
    );
    acc.farmablockMasteryLevel = reconciledFarma.level;
    acc.farmablockMasteryXp = reconciledFarma.xp;
    if (!acc.inventory.some((s) => s.itemId === ITEM_IDS.FIST)) {
      acc.inventory.unshift({ itemId: ITEM_IDS.FIST, qty: 1 });
    }
    if (!acc.inventory.some((s) => s.itemId === ITEM_IDS.WRENCH)) {
      acc.inventory.splice(1, 0, { itemId: ITEM_IDS.WRENCH, qty: 1 });
    }
    // Purge deleted items and non-farmable legacy seeds while enforcing 500 stack cap
    acc.inventory = acc.inventory.filter((slot) => {
      const def = getItemDef(slot.itemId);
      if (!def) return false;
      if (def.category === 'seed') {
        return isFarmableSeed(slot.itemId) || isCropSeed(slot.itemId);
      }
      return true;
    });
    const normalizedInventory: InventorySlot[] = [];
    for (const slot of acc.inventory) {
      const def = getItemDef(slot.itemId);
      if (isFishItem(slot.itemId)) {
        const count = Math.max(1, Math.min(MAX_INVENTORY_SLOTS, Math.floor(slot.qty || 1)));
        const speciesDef = this.gameConfig.fishing.system.depths
          .flatMap((d) => d.species)
          .find((s) => s.itemId === slot.itemId);
        const defaultWeight = speciesDef
          ? Math.round((speciesDef.minWeightGrams + speciesDef.maxWeightGrams) / 2)
          : 500;
        for (let i = 0; i < count; i++) {
          const wt = Math.max(1, Math.round(slot.fishWeightGrams ?? defaultWeight));
          normalizedInventory.push({
            itemId: slot.itemId,
            qty: 1,
            fishInstanceId: i === 0 && slot.fishInstanceId ? slot.fishInstanceId : crypto.randomUUID(),
            fishWeightGrams: wt,
            fishSizeTier: slot.fishSizeTier ?? 'medium',
            caughtDepth: slot.caughtDepth ?? speciesDef?.depth ?? def?.fishDepth ?? 1,
            fishGemValue: getIndividualFishGemValue(
              slot.itemId,
              wt,
              slot.fishGemValue,
              this.gameConfig.fishing.system
            ),
          });
        }
        continue;
      }
      if (def?.toolKind === 'rod') {
        slot.rodInstanceId = slot.rodInstanceId || crypto.randomUUID();
        const level = Number(slot.rodUpgradeLevel ?? 1);
        slot.rodUpgradeLevel = (Number.isInteger(level) && level >= 1 && level <= 3 ? level : 1) as 1 | 2 | 3;
        slot.rodHandlingQuality = clampRodHandlingQuality(slot.rodHandlingQuality ?? 1);
      }
      if (def?.maxDurability && (slot.maxDurability === undefined || slot.maxDurability !== def.maxDurability)) {
        slot.maxDurability = def.maxDurability;
        slot.durability = Math.min(slot.durability ?? def.maxDurability, def.maxDurability);
      }
      if (!def?.maxDurability && def?.toolKind !== 'rod' && slot.itemId !== ITEM_IDS.FIST && slot.itemId !== ITEM_IDS.WRENCH) {
        slot.qty = Math.min(MAX_INVENTORY_STACK, Math.max(1, slot.qty));
      }
      normalizedInventory.push(slot);
    }
    acc.inventory = sortInventorySlots(normalizedInventory);
    acc.isTestingAccount = isTestingAccountIdentity(acc);
    return acc;
  }

  private createEmptyPlayerAccount(
    id: string,
    name: string,
    email = '',
    role: UserRole = 'player'
  ): PlayerAccount {
    return this.hydrateAccountDefaults({
      id,
      name,
      email,
      role,
      gems: 0,
      alterbits: 0,
      pixobytes: 0,
      xp: 0,
      level: 1,
      cropMasteryXp: 0,
      cropMasteryLevel: 1,
      farmablockMasteryXp: 0,
      farmablockMasteryLevel: 1,
      shirtColor: this.pickShirtColor(id),
      inventory: [
        { itemId: ITEM_IDS.FIST, qty: 1 },
        { itemId: ITEM_IDS.WRENCH, qty: 1 },
      ],
      equipped: {},
      stats: { ...DEFAULT_STATS },
      claimedAchievements: [],
      friends: [],
      incomingRequests: [],
      favoriteWorlds: ['NEXUS'],
      recentWorlds: ['NEXUS'],
      processedTxIds: [],
      activeBuffs: [],
      unclaimedWl: 0,
      fishingScore: 0,
    });
  }

  private loadPlayerById(id: string): PlayerAccount | null {
    const cached = this.players.get(id);
    if (cached) return this.hydrateAccountDefaults(cached);
    const filePath = path.join(this.playersDir, `${this.safeFileId(id)}.json`);
    if (!fs.existsSync(filePath)) return null;
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as PlayerAccount;
      this.hydrateAccountDefaults(parsed);
      this.players.set(id, parsed);
      return parsed;
    } catch {
      return null;
    }
  }

  registerAccount(input: {
    email?: string;
    username: string;
    password: string;
    isTestingAccount?: boolean;
    allowOptionalEmail?: boolean;
    role?: UserRole;
  }): { ok: true; token: string; account: PlayerAccount } | { ok: false; message: string } {
    const rawEmail = (input.email ?? '').trim().toLowerCase();
    const username = (input.username ?? '').trim();
    const password = input.password ?? '';

    if (!/^[a-zA-Z0-9_-]{2,16}$/.test(username)) {
      return { ok: false, message: 'Username must be 2–16 letters, numbers, _ or -.' };
    }
    if (password.length < 6 || password.length > 64) {
      return { ok: false, message: 'Password must be at least 6 characters.' };
    }

    const usernameLower = username.toLowerCase();
    const allowOptionalEmail = Boolean(input.allowOptionalEmail) || this.serverId !== 'official';
    const email =
      !rawEmail && allowOptionalEmail
        ? `${usernameLower}@${this.safeFileId(this.serverId).toLowerCase()}.pixabyte.local`
        : rawEmail;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { ok: false, message: 'Enter a valid email address.' };
    }

    if (this.credentials.some((c) => c.email === email)) {
      return { ok: false, message: 'An account with this email already exists.' };
    }
    if (this.credentials.some((c) => c.usernameLower === usernameLower)) {
      return { ok: false, message: 'That username is already taken.' };
    }

    const accountId = `acc_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const requestedRole: UserRole = input.role === 'admin' ? 'admin' : 'player';
    const role: UserRole = this.resolveRoleForStore(requestedRole, { email, username });
    const cred: CredentialRecord = {
      accountId,
      email,
      username,
      usernameLower,
      passwordHash: this.hashPassword(password),
      role,
      createdAt: Date.now(),
    };
    this.credentials.push(cred);
    this.saveCredentials(cred);

    const account = this.createEmptyPlayerAccount(accountId, username, email, role);
    account.isTestingAccount =
      Boolean(input.isTestingAccount) ||
      isTestingAccountIdentity({ id: accountId, email, name: username, role });
    this.players.set(accountId, account);
    this.savePlayer(account);

    const nowMs = Date.now();
    const token = crypto.randomBytes(24).toString('hex');
    const session: SessionRecord = {
      token,
      accountId,
      createdAt: nowMs,
      expiresAt: nowMs + DEFAULT_SESSION_TTL_MS,
    };
    this.sessions.set(token, session);
    this.saveSessions(session);

    return { ok: true, token, account };
  }

  loginAccount(input: {
    identifier: string;
    password: string;
  }): { ok: true; token: string; account: PlayerAccount } | { ok: false; message: string } {
    const idLower = (input.identifier ?? '').trim().toLowerCase();
    const password = input.password ?? '';
    if (!idLower || !password) {
      return { ok: false, message: 'Enter your email or username and password.' };
    }

    const cred = this.credentials.find(
      (c) => c.email === idLower || c.usernameLower === idLower
    );
    if (!cred || !this.verifyPassword(password, cred.passwordHash)) {
      return { ok: false, message: 'Invalid email/username or password.' };
    }

    const effectiveRole = this.resolveRoleForStore(cred.role, {
      email: cred.email,
      username: cred.username,
    });
    if (cred.role !== effectiveRole) {
      cred.role = effectiveRole;
      this.saveCredentials();
    }

    let account = this.loadPlayerById(cred.accountId);
    if (!account) {
      account = this.createEmptyPlayerAccount(cred.accountId, cred.username, cred.email, effectiveRole);
      this.players.set(cred.accountId, account);
      this.savePlayer(account);
    } else {
      const roleChanged = account.role !== effectiveRole;
      account.role = effectiveRole;
      account.email = cred.email;
      account.name = cred.username;
      if (roleChanged) {
        this.savePlayer(account);
      }
    }

    const nowMs = Date.now();
    const token = crypto.randomBytes(24).toString('hex');
    const session: SessionRecord = {
      token,
      accountId: account.id,
      createdAt: nowMs,
      expiresAt: nowMs + DEFAULT_SESSION_TTL_MS,
    };
    this.sessions.set(token, session);
    this.saveSessions(session);

    return { ok: true, token, account };
  }

  loginOrCreateSupabaseAccount(input: {
    uid: string;
    email: string;
    displayName?: string;
    emailVerified?: boolean;
  }): { ok: true; token: string; account: PlayerAccount } | { ok: false; message: string } {
    const uid = (input.uid ?? '').trim();
    if (!uid) {
      return { ok: false, message: 'Missing Supabase user ID.' };
    }

    const email = (input.email ?? '').trim().toLowerCase();
    const sbAccountId = `sb_${this.safeFileId(uid)}`;

    let cred = this.credentials.find(
      (c) =>
        c.supabaseAuthUid === uid ||
        c.accountId === sbAccountId ||
        (email && input.emailVerified !== false && c.email === email)
    );

    if (!cred) {
      const rawBase = (input.displayName || email.split('@')[0] || 'Player')
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 12);
      const baseName = rawBase.length >= 2 ? rawBase : `Player_${uid.slice(0, 4)}`;
      let candidate = baseName;
      let suffix = 1;
      while (this.credentials.some((c) => c.usernameLower === candidate.toLowerCase())) {
        const suffixStr = String(suffix++);
        candidate = `${baseName.slice(0, Math.max(2, 16 - suffixStr.length))}${suffixStr}`;
      }

      const effectiveEmail = email || `${sbAccountId}@supabase.pixabyte.local`;
      const role: UserRole = this.resolveRoleForStore('player', {
        email: effectiveEmail,
        username: candidate,
      });
      cred = {
        accountId: sbAccountId,
        email: effectiveEmail,
        username: candidate,
        usernameLower: candidate.toLowerCase(),
        passwordHash: this.hashPassword(crypto.randomBytes(24).toString('hex')),
        role,
        supabaseAuthUid: uid,
        createdAt: Date.now(),
      };
      this.credentials.push(cred);
      this.saveCredentials(cred);
    } else {
      let credChanged = false;
      if (cred.supabaseAuthUid !== uid) {
        cred.supabaseAuthUid = uid;
        credChanged = true;
      }
      if (email && !cred.email) {
        cred.email = email;
        credChanged = true;
      }
      const nextRole = this.resolveRoleForStore(cred.role, {
        email: cred.email,
        username: cred.username,
      });
      if (cred.role !== nextRole) {
        cred.role = nextRole;
        credChanged = true;
      }
      if (credChanged) {
        this.saveCredentials(cred);
      }
    }

    let account = this.loadPlayerById(cred.accountId);
    if (!account) {
      account = this.createEmptyPlayerAccount(cred.accountId, cred.username, cred.email, cred.role);
      this.players.set(cred.accountId, account);
      this.savePlayer(account);
    } else {
      account.role = cred.role;
      account.email = cred.email;
      account.name = cred.username;
      this.savePlayer(account);
    }

    const nowMs = Date.now();
    const token = crypto.randomBytes(24).toString('hex');
    const session: SessionRecord = {
      token,
      accountId: account.id,
      createdAt: nowMs,
      expiresAt: nowMs + DEFAULT_SESSION_TTL_MS,
    };
    this.sessions.set(token, session);
    this.saveSessions(session);

    return { ok: true, token, account };
  }

  getAccountByToken(token: string | undefined): PlayerAccount | null {
    if (!token) return null;
    const sess = this.sessions.get(token);
    if (!sess) return null;
    if (sess.expiresAt && sess.expiresAt <= Date.now()) {
      this.logoutToken(token);
      return null;
    }
    const cred = this.credentials.find((c) => c.accountId === sess.accountId);
    const acc = this.loadPlayerById(sess.accountId);
    if (!acc) return null;
    const resolvedRole = this.resolveRoleForStore(cred?.role ?? acc.role, {
      email: cred?.email ?? acc.email,
      username: cred?.username ?? acc.name,
    });
    if (cred) {
      if (cred.role !== resolvedRole) {
        cred.role = resolvedRole;
        this.saveCredentials(cred);
      }
      acc.email = cred.email;
    }
    if (acc.role !== resolvedRole) {
      acc.role = resolvedRole;
      this.savePlayer(acc);
    }
    return acc;
  }

  logoutToken(token: string | undefined) {
    if (!token) return;
    const existed = this.sessions.delete(token);
    if (existed) {
      this.saveSessions();
    }
    if (this.isSqlSyncEnabled()) {
      void revokeSessionInSql(token);
    }
  }

  invalidateSessionsForAccount(accountId: string): number {
    let removed = 0;
    for (const [tok, sess] of Array.from(this.sessions.entries())) {
      if (sess.accountId === accountId) {
        this.sessions.delete(tok);
        removed += 1;
      }
    }
    if (removed > 0) {
      this.saveSessions();
    }
    if (this.isSqlSyncEnabled()) {
      void revokeAccountSessionsInSql(accountId);
    }
    return removed;
  }

  setAccountRoleDirect(accountId: string, role: UserRole): PlayerAccount | null {
    const cleanRole: UserRole = role === 'admin' ? 'admin' : 'player';
    const account = this.loadPlayerById(accountId);
    const cred = this.credentials.find((c) => c.accountId === accountId);
    if (cred && cred.role !== cleanRole) {
      cred.role = cleanRole;
      this.saveCredentials();
    }
    if (!account) return null;
    if (account.role !== cleanRole) {
      account.role = cleanRole;
      this.savePlayer(account);
    }
    for (const lw of this.worlds.values()) {
      const rp = lw.players.get(account.id);
      if (rp) {
        rp.role = cleanRole;
      }
    }
    return account;
  }

  getCredentialRecords(): ReadonlyArray<CredentialRecord> {
    return this.credentials;
  }

  getStoreStatsSummary(): {
    totalRegisteredAccounts: number;
    totalSavedWorlds: number;
    loadedWorlds: number;
  } {
    let totalSavedWorlds = this.worlds.size;
    try {
      if (fs.existsSync(this.worldsDir)) {
        const diskWorldNames = new Set(
          fs
            .readdirSync(this.worldsDir)
            .filter((f) => f.endsWith('.json'))
            .map((f) => f.replace(/\.json$/, '').toUpperCase())
            .filter((n) => !isEphemeralTestWorldName(n))
        );
        for (const k of this.worlds.keys()) {
          if (!isEphemeralTestWorldName(k)) diskWorldNames.add(k.toUpperCase());
        }
        totalSavedWorlds = diskWorldNames.size;
      }
    } catch {
      // ignore disk failure
    }
    return {
      totalRegisteredAccounts: this.listAllPlayerAccounts(true).length,
      totalSavedWorlds,
      loadedWorlds: this.worlds.size,
    };
  }

  pruneAndGetBuffs(account: PlayerAccount): ActiveBuff[] {
    const now = Date.now();
    account.activeBuffs = (account.activeBuffs ?? []).filter((b) => b.expiresAt > now);
    return account.activeBuffs;
  }

  getBuffBonusPct(account: PlayerAccount, buffType: BuffType): number {
    const active = this.pruneAndGetBuffs(account);
    let total = 0;
    for (const b of active) {
      if (b.buffType === buffType) total += b.bonusPct;
    }
    return total;
  }

  toAuthUserProfile(account: PlayerAccount): AuthUserProfile {
    return {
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
      friends: this.getFriendEntries(account),
      incomingRequests: account.incomingRequests,
      favoriteWorlds: account.favoriteWorlds,
      recentWorlds: account.recentWorlds,
      activeBuffs: this.pruneAndGetBuffs(account),
      unclaimedWl: account.unclaimedWl ?? 0,
      hasClaimedStarterLootbox: Boolean(account.hasClaimedStarterLootbox),
      maxInventorySlots: this.getMaxBackpackSlots(account),
      riftCompletions: { ...(account.riftCompletions ?? {}) },
      riftPermits: { ...(account.riftPermits ?? {}) },
      fishingScore: roundFishingScoreFp(account.fishingScore ?? 0),
      isTestingAccount: this.isTestingAccount(account),
    };
  }

  private safeUnlinkInside(baseDir: string, fileName: string): boolean {
    if (!fileName || fileName.includes('/') || fileName.includes('\\') || fileName.includes('..')) {
      return false;
    }
    const resolvedBase = path.resolve(baseDir);
    const resolvedTarget = path.resolve(resolvedBase, fileName);
    if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
      return false;
    }
    try {
      if (fs.existsSync(resolvedTarget)) {
        fs.unlinkSync(resolvedTarget);
        return true;
      }
    } catch {
      // Ignore unlink failure
    }
    return false;
  }

  isTestingAccount(
    account: Pick<PlayerAccount, 'id' | 'email' | 'name' | 'role' | 'isTestingAccount'> | null | undefined
  ): boolean {
    if (!account) return false;
    return isTestingAccountIdentity(account);
  }

  isTemporaryOrTestingWorld(
    worldName: string,
    state?: Pick<WorldState, 'worldKind' | 'worldLock' | 'isTemporary'> | null,
    ownerIsTesting = false
  ): boolean {
    const clean = String(worldName ?? '').trim().toUpperCase();
    if (!clean || PROTECTED_CORE_WORLDS.has(clean)) return false;

    const ownerId = state?.worldLock?.ownerId;
    if (ownerId) {
      const ownerAcc = this.loadPlayerById(ownerId);
      if (ownerAcc && !this.isTestingAccount(ownerAcc)) {
        // Never treat a real player's owned world as a temporary testing world unless it's a Rift/Mine Shaft
        return state?.worldKind === 'rift' || state?.worldKind === 'mine_shaft';
      }
      if (ownerAcc && this.isTestingAccount(ownerAcc)) {
        return true;
      }
      if (
        !ownerAcc &&
        state?.worldLock?.ownerName &&
        TESTING_ACCOUNT_NAME_RE.test(state.worldLock.ownerName)
      ) {
        return true;
      }
    }

    if (state?.isTemporary === true) return true;
    if (state?.worldKind === 'rift' || state?.worldKind === 'mine_shaft') return true;
    if (isEphemeralTestWorldName(clean)) return true;
    if (ownerIsTesting) return true;
    return false;
  }

  deleteWorldCompletely(rawWorldName: string): boolean {
    const clean = String(rawWorldName ?? '').trim().toUpperCase();
    if (!clean || PROTECTED_CORE_WORLDS.has(clean)) return false;

    this.worldSaveScheduler.cancel(clean);
    const live = this.worlds.get(clean);
    const ownerId = live?.state.worldLock?.ownerId;
    if (live) {
      for (const pid of Array.from(live.players.keys())) {
        this.lastKnownPositions.delete(`${clean}:${pid}`);
      }
      this.worlds.delete(clean);
    }
    for (const key of Array.from(this.lastKnownPositions.keys())) {
      if (key.startsWith(`${clean}:`)) {
        this.lastKnownPositions.delete(key);
      }
    }

    const removedFile = this.safeUnlinkInside(this.worldsDir, `${clean}.json`);

    if (ownerId) {
      const owner = this.players.get(ownerId);
      if (owner && owner.ownedWorldName === clean) {
        owner.ownedWorldName = undefined;
      }
    }

    if (!IS_TEST_RUNTIME && this.isSqlSyncEnabled()) {
      void deleteWorldSnapshotFromSql(clean);
    }

    if (live || removedFile) {
      this.worldsSummaryCache.invalidate();
      return true;
    }
    return false;
  }

  purgeTestingAccountAndWorlds(accountId: string): {
    ok: boolean;
    deletedAccount: boolean;
    deletedWorlds: string[];
  } {
    const cleanId = String(accountId ?? '').trim();
    if (!cleanId) return { ok: false, deletedAccount: false, deletedWorlds: [] };

    const account = this.loadPlayerById(cleanId);
    const cred = this.credentials.find((c) => c.accountId === cleanId);
    const identity = account ?? (cred ? { id: cred.accountId, email: cred.email, name: cred.username, role: cred.role } : { id: cleanId });
    if (!isTestingAccountIdentity(identity)) {
      return { ok: false, deletedAccount: false, deletedWorlds: [] };
    }

    const worldsToDelete = new Set<string>();
    if (account?.ownedWorldName) {
      worldsToDelete.add(account.ownedWorldName.trim().toUpperCase());
    }

    // Remove from any active worlds and find any in-memory worlds owned by or vacated by this testing account
    for (const [wName, lw] of Array.from(this.worlds.entries())) {
      const wasInWorld = lw.players.has(cleanId);
      if (wasInWorld) {
        lw.players.delete(cleanId);
        lw.activeCasts.delete(cleanId);
        this.lastKnownPositions.delete(`${wName}:${cleanId}`);
      }
      if (lw.state.worldLock?.ownerId === cleanId || lw.state.riftOwnerId === cleanId) {
        worldsToDelete.add(wName.trim().toUpperCase());
      } else if (wasInWorld && lw.players.size === 0 && this.isTemporaryOrTestingWorld(wName, lw.state, true)) {
        worldsToDelete.add(wName.trim().toUpperCase());
      }
    }

    // Scan disk worlds for any world locked/owned by this testing account
    try {
      if (fs.existsSync(this.worldsDir)) {
        for (const f of fs.readdirSync(this.worldsDir)) {
          if (!f.endsWith('.json')) continue;
          const wName = f.replace(/\.json$/, '').toUpperCase();
          if (PROTECTED_CORE_WORLDS.has(wName) || worldsToDelete.has(wName)) continue;
          try {
            const raw = JSON.parse(fs.readFileSync(path.join(this.worldsDir, f), 'utf8')) as WorldState;
            if (raw?.worldLock?.ownerId === cleanId || raw?.riftOwnerId === cleanId) {
              worldsToDelete.add(wName);
            }
          } catch {
            // Skip unreadable world file
          }
        }
      }
    } catch {
      // Ignore disk scan failure
    }

    const deletedWorlds: string[] = [];
    for (const wName of worldsToDelete) {
      if (this.deleteWorldCompletely(wName)) {
        deletedWorlds.push(wName);
      }
    }

    // Remove sessions
    let sessionsModified = false;
    for (const [tok, sess] of Array.from(this.sessions.entries())) {
      if (sess.accountId === cleanId) {
        this.sessions.delete(tok);
        sessionsModified = true;
      }
    }
    if (sessionsModified) {
      this.saveSessions();
    }

    // Remove credentials
    const prevCredLen = this.credentials.length;
    this.credentials = this.credentials.filter((c) => c.accountId !== cleanId);
    if (this.credentials.length !== prevCredLen) {
      this.saveCredentials();
    }

    // Remove player memory & file
    const existedInMem = this.players.delete(cleanId);
    const removedPlayerFile = this.safeUnlinkInside(this.playersDir, `${this.safeFileId(cleanId)}.json`);

    // Best-effort Supabase Postgres cleanup
    if (!IS_TEST_RUNTIME && this.isSqlSyncEnabled()) {
      void deletePlayerSnapshotFromSql(cleanId);
    }

    this.worldsSummaryCache.invalidate();
    return {
      ok: true,
      deletedAccount: existedInMem || removedPlayerFile || this.credentials.length !== prevCredLen,
      deletedWorlds,
    };
  }

  purgeAllTestingAccountsAndWorlds(): {
    deletedAccounts: number;
    deletedWorlds: number;
    deletedSessions: number;
  } {
    const purgedAccountIds = new Set<string>();
    const keptAccountIds = new Set<string>();

    // 1. Inspect credentials
    for (const c of this.credentials) {
      if (isTestingAccountIdentity({ id: c.accountId, email: c.email, name: c.username, role: c.role })) {
        purgedAccountIds.add(c.accountId);
      } else {
        keptAccountIds.add(c.accountId);
      }
    }

    // 2. Inspect in-memory players and disk player files
    const playerFileMap = new Map<string, string>();
    try {
      if (fs.existsSync(this.playersDir)) {
        for (const f of fs.readdirSync(this.playersDir)) {
          if (!f.endsWith('.json')) continue;
          try {
            const raw = JSON.parse(fs.readFileSync(path.join(this.playersDir, f), 'utf8')) as PlayerAccount;
            const id = String(raw?.id ?? f.replace(/\.json$/, ''));
            playerFileMap.set(id, f);
            if (isTestingAccountIdentity(raw ?? { id })) {
              purgedAccountIds.add(id);
            } else {
              keptAccountIds.add(id);
            }
          } catch {
            // Skip malformed file
          }
        }
      }
    } catch {
      // Ignore scan errors
    }
    for (const acc of this.players.values()) {
      if (isTestingAccountIdentity(acc)) {
        purgedAccountIds.add(acc.id);
      } else {
        keptAccountIds.add(acc.id);
      }
    }

    // 3. Delete testing accounts from credentials, memory, disk, sessions, and Firestore
    let deletedAccounts = 0;
    let deletedSessions = 0;
    const prevCredLen = this.credentials.length;
    this.credentials = this.credentials.filter((c) => !purgedAccountIds.has(c.accountId));
    if (this.credentials.length !== prevCredLen) {
      this.saveCredentials();
    }

    for (const [tok, sess] of Array.from(this.sessions.entries())) {
      if (purgedAccountIds.has(sess.accountId) || !keptAccountIds.has(sess.accountId)) {
        this.sessions.delete(tok);
        deletedSessions += 1;
      }
    }
    if (deletedSessions > 0) {
      this.saveSessions();
    }

    for (const id of purgedAccountIds) {
      const removedMem = this.players.delete(id);
      const fileName = playerFileMap.get(id) ?? `${this.safeFileId(id)}.json`;
      const removedDisk = this.safeUnlinkInside(this.playersDir, fileName);
      if (removedMem || removedDisk) {
        deletedAccounts += 1;
      }
    }

    // 4. Delete temporary/ephemeral worlds and any world owned by a purged or synthetic testing account
    const worldsToDelete = new Set<string>();
    for (const [wName, lw] of this.worlds.entries()) {
      const clean = wName.toUpperCase();
      if (PROTECTED_CORE_WORLDS.has(clean)) continue;
      const ownerId = lw.state.worldLock?.ownerId ?? '';
      const ownerName = lw.state.worldLock?.ownerName ?? '';
      if (ownerId && keptAccountIds.has(ownerId)) continue;
      if (
        lw.state.isTemporary ||
        isEphemeralTestWorldName(clean) ||
        (ownerId && purgedAccountIds.has(ownerId)) ||
        (ownerName && TESTING_ACCOUNT_NAME_RE.test(ownerName))
      ) {
        worldsToDelete.add(clean);
      }
    }

    try {
      if (fs.existsSync(this.worldsDir)) {
        for (const f of fs.readdirSync(this.worldsDir)) {
          if (!f.endsWith('.json')) continue;
          const clean = f.replace(/\.json$/, '').toUpperCase();
          if (PROTECTED_CORE_WORLDS.has(clean) || worldsToDelete.has(clean)) continue;
          if (isEphemeralTestWorldName(clean)) {
            worldsToDelete.add(clean);
            continue;
          }
          try {
            const raw = JSON.parse(fs.readFileSync(path.join(this.worldsDir, f), 'utf8')) as WorldState;
            const ownerId = raw?.worldLock?.ownerId ?? '';
            const ownerName = raw?.worldLock?.ownerName ?? '';
            if (ownerId && keptAccountIds.has(ownerId)) continue;
            if (
              raw?.isTemporary ||
              (ownerId && purgedAccountIds.has(ownerId)) ||
              (ownerName && TESTING_ACCOUNT_NAME_RE.test(ownerName))
            ) {
              worldsToDelete.add(clean);
            }
          } catch {
            // Skip malformed world file
          }
        }
      }
    } catch {
      // Ignore disk scan failure
    }

    let deletedWorlds = 0;
    for (const wName of worldsToDelete) {
      if (this.deleteWorldCompletely(wName)) {
        deletedWorlds += 1;
      }
    }

    if (!IS_TEST_RUNTIME && this.isSqlSyncEnabled() && (purgedAccountIds.size > 0 || worldsToDelete.size > 0)) {
      void deleteTestingSnapshotsFromSql(Array.from(purgedAccountIds), Array.from(worldsToDelete));
    }

    if (deletedAccounts > 0 || deletedWorlds > 0) {
      this.worldsSummaryCache.invalidate();
    }
    return { deletedAccounts, deletedWorlds, deletedSessions };
  }

  getFishingLeaderboard(
    maxEntries = 100,
    options?: { includeTestingAccounts?: boolean }
  ): FishingLeaderboardRecord[] {
    const clampedLimit = Math.max(1, Math.min(200, Math.floor(Number(maxEntries) || 100)));
    const includeTesting = Boolean(options?.includeTestingAccounts);
    const byId = new Map<string, PlayerAccount>();
    for (const acc of this.players.values()) {
      byId.set(acc.id, acc);
    }
    try {
      if (fs.existsSync(this.playersDir)) {
        const files = fs.readdirSync(this.playersDir);
        for (const f of files) {
          if (!f.endsWith('.json')) continue;
          try {
            const raw = JSON.parse(fs.readFileSync(path.join(this.playersDir, f), 'utf8')) as PlayerAccount;
            if (raw && raw.id && !byId.has(raw.id)) {
              byId.set(raw.id, this.hydrateAccountDefaults(raw));
            }
          } catch {
            // Skip malformed player file
          }
        }
      }
    } catch {
      // Ignore disk enumeration failure
    }

    const entries: FishingLeaderboardRecord[] = [];
    for (const acc of byId.values()) {
      if (!includeTesting && this.isTestingAccount(acc)) continue;
      const fishCaught = Math.max(0, Math.floor(Number(acc.stats?.fishCaught ?? 0)));
      const fishingScore = roundFishingScoreFp(acc.fishingScore ?? 0);
      if (fishCaught <= 0 && fishingScore <= 0) continue;
      entries.push({
        uid: acc.id,
        playerName: (acc.name || 'Explorer').slice(0, 32),
        fishingScore,
        fishCaught,
      });
    }
    return sortFishingLeaderboardEntries(entries).slice(0, clampedLimit);
  }

  getPublicPlayerProfile(targetPlayerId: string): PublicPlayerProfile | null {
    const target = this.loadPlayerById(targetPlayerId) ?? this.findPlayerByNameOrId(targetPlayerId);
    if (!target) return null;
    const ownedWorldName = target.ownedWorldName ?? this.getUserPersonalWorld(target.id);
    return {
      playerId: target.id,
      playerName: target.name,
      role: target.role,
      level: target.level,
      cropMasteryLevel: target.cropMasteryLevel ?? 1,
      cropMasteryXp: target.cropMasteryXp ?? 0,
      farmablockMasteryLevel: target.farmablockMasteryLevel ?? 1,
      farmablockMasteryXp: target.farmablockMasteryXp ?? 0,
      ownedWorldName: ownedWorldName ?? null,
      claimedAchievementsCount: target.claimedAchievements.length,
      totalAchievementsCount: ACHIEVEMENTS.length,
      equipped: target.equipped,
    };
  }

  getAdminPlayerProfile(targetNameOrId: string): AdminPlayerProfile | null {
    return getAdminPlayerProfileService(this.serviceCtx, targetNameOrId);
  }

  listAllPlayerAccounts(includeTesting = IS_TEST_RUNTIME): PlayerAccount[] {
    const byId = new Map<string, PlayerAccount>();
    for (const acc of this.players.values()) {
      byId.set(acc.id, acc);
    }
    for (const cred of this.credentials) {
      if (cred.accountId && !byId.has(cred.accountId)) {
        const loaded = this.loadPlayerById(cred.accountId);
        if (loaded) {
          byId.set(loaded.id, loaded);
        }
      }
    }
    try {
      if (fs.existsSync(this.playersDir)) {
        const files = fs.readdirSync(this.playersDir);
        for (const f of files) {
          if (!f.endsWith('.json')) continue;
          try {
            const raw = JSON.parse(fs.readFileSync(path.join(this.playersDir, f), 'utf8')) as PlayerAccount;
            if (raw && raw.id && !byId.has(raw.id)) {
              const hydrated = this.hydrateAccountDefaults(raw);
              this.players.set(hydrated.id, hydrated);
              byId.set(hydrated.id, hydrated);
            }
          } catch {
            // Skip malformed player file
          }
        }
      }
    } catch {
      // Ignore disk enumeration failure
    }

    const accounts: PlayerAccount[] = [];
    for (const acc of byId.values()) {
      if (!includeTesting && this.isTestingAccount(acc)) continue;
      accounts.push(acc);
    }
    return accounts;
  }

  setCredentialRoleForPlayer(account: PlayerAccount, role: 'player' | 'admin'): void {
    let changed = false;
    for (const cred of this.credentials) {
      if (cred.accountId === account.id || cred.usernameLower === account.name.toLowerCase()) {
        if (cred.role !== role) {
          cred.role = role;
          changed = true;
        }
      }
    }
    if (changed) {
      this.saveCredentials();
    }
  }

  listAdminUserProfiles(): AdminPlayerProfile[] {
    return listAdminUserProfilesService(this.serviceCtx);
  }

  getGameConfig(): GameConfig {
    return cloneGameConfig(this.gameConfig);
  }

  updateGameConfig(
    account: PlayerAccount,
    rawConfig: Partial<GameConfig>
  ):
    | {
        ok: true;
        gameConfig: GameConfig;
        reconciledPlayerIds: string[];
        reconciledWorldNames: string[];
      }
    | { ok: false; message: string } {
    if (account.role !== 'admin') {
      return { ok: false, message: 'Administrator role required to update game configuration.' };
    }
    this.gameConfig = sanitizeGameConfig(rawConfig);
    setActiveDatasetConfig(this.gameConfig.datasets);
    this.saveGameConfig();

    const reconciledPlayerIds: string[] = [];
    const ds = this.gameConfig.datasets;
    for (const acc of this.players.values()) {
      const prevLevel = acc.level;
      const prevXp = acc.xp;
      const prevCropLvl = acc.cropMasteryLevel;
      const prevCropXp = acc.cropMasteryXp;
      const prevFarmaLvl = acc.farmablockMasteryLevel;
      const prevFarmaXp = acc.farmablockMasteryXp;

      const mainRes = addXp(acc.level, acc.xp, 0, ds?.playerMainXp);
      acc.level = mainRes.level;
      acc.xp = mainRes.xp;

      const cropRes = addMasteryXp(acc.cropMasteryLevel, acc.cropMasteryXp, 0, ds?.cropMastery ?? 'crop');
      acc.cropMasteryLevel = cropRes.level;
      acc.cropMasteryXp = cropRes.xp;

      const farmaRes = addMasteryXp(
        acc.farmablockMasteryLevel,
        acc.farmablockMasteryXp,
        0,
        ds?.farmablockMastery ?? 'farmablock'
      );
      acc.farmablockMasteryLevel = farmaRes.level;
      acc.farmablockMasteryXp = farmaRes.xp;

      if (
        acc.level !== prevLevel ||
        acc.xp !== prevXp ||
        acc.cropMasteryLevel !== prevCropLvl ||
        acc.cropMasteryXp !== prevCropXp ||
        acc.farmablockMasteryLevel !== prevFarmaLvl ||
        acc.farmablockMasteryXp !== prevFarmaXp
      ) {
        this.savePlayer(acc);
        reconciledPlayerIds.push(acc.id);
        for (const lw of this.worlds.values()) {
          const rp = lw.players.get(acc.id);
          if (rp) rp.level = acc.level;
        }
      }
    }

    const reconciledWorldNames: string[] = [];
    for (const [wName, lw] of this.worlds.entries()) {
      const prevWLvl = lw.state.worldLevel ?? 1;
      const prevWXp = lw.state.worldXp ?? 0;
      const wRes = addWorldXp(prevWLvl, prevWXp, 0, ds?.worldCoreXp);
      if (wRes.level !== prevWLvl || wRes.xp !== prevWXp) {
        lw.state.worldLevel = wRes.level;
        lw.state.worldXp = wRes.xp;
        this.scheduleWorldSave(lw);
        reconciledWorldNames.push(wName);
      }
    }

    return {
      ok: true,
      gameConfig: cloneGameConfig(this.gameConfig),
      reconciledPlayerIds,
      reconciledWorldNames,
    };
  }

  private clearTileMetadata(live: LiveWorld, tx: number, ty: number) {
    const key = `${tx},${ty}`;
    if (live.state.plants?.[key]) delete live.state.plants[key];
    if (live.state.shareLocks?.[key]) delete live.state.shareLocks[key];
    if (live.state.areaLocks?.[key]) delete live.state.areaLocks[key];
    if (live.state.vendingMachines?.[key]) delete live.state.vendingMachines[key];
    if (live.state.furnaces?.[key]) delete live.state.furnaces[key];
    if (live.state.oreCrushers?.[key]) delete live.state.oreCrushers[key];
    if (live.state.bfgCollectors?.[key]) delete live.state.bfgCollectors[key];
    if (live.state.matteragenEngines?.[key]) delete live.state.matteragenEngines[key];
    if (live.state.atmMachines?.[key]) delete live.state.atmMachines[key];
    if (live.state.vaultboxes?.[key]) delete live.state.vaultboxes[key];
    if (live.state.displayBlocks?.[key]) delete live.state.displayBlocks[key];
    if (live.state.guestbooks?.[key]) delete live.state.guestbooks[key];
    if (live.state.fishArchives?.[key]) delete live.state.fishArchives[key];
    if (live.state.mannequinBlocks?.[key]) delete live.state.mannequinBlocks[key];
    if (live.state.seedPots?.[key]) delete live.state.seedPots[key];
    if (live.state.signs?.[key]) delete live.state.signs[key];
    if (live.state.doorLinks?.[key]) delete live.state.doorLinks[key];
  }

  private applyAdminTileSet(
    live: LiveWorld,
    tx: number,
    ty: number,
    itemId: number,
    layer: 'fg' | 'bg' | 'both' = 'fg',
    actorId = 'system',
    actorName = 'System'
  ): boolean {
    if (!inBoundsWorld(live.state, tx, ty)) return false;
    const h = live.state.height || 60;
    if (ty >= h - 1) return false; // preserve absolute bottom bedrock edge
    const idx = tileIndexIn(live.state, tx, ty);
    const key = `${tx},${ty}`;
    ensureFluidArrays(live.state);
    live.damage.delete(key);

    if (itemId === ITEM_IDS.AIR || itemId === ITEM_IDS.BG_SKY) {
      if (layer === 'fg' || layer === 'both') {
        live.state.fg[idx] = ITEM_IDS.AIR;
        live.state.fluidType![idx] = 0;
        live.state.fluidLevel![idx] = 0;
        this.clearTileMetadata(live, tx, ty);
      }
      if (layer === 'bg' || layer === 'both' || itemId === ITEM_IDS.BG_SKY) {
        live.state.bg[idx] = ITEM_IDS.BG_SKY;
        if (live.state.doorLinks?.[key]) delete live.state.doorLinks[key];
      }
      this.enqueueFluidNeighbors(live, tx, ty);
      return true;
    }

    const def = getItemDef(itemId);
    if (!def) return false;

    if (def.category === 'background' || layer === 'bg') {
      if (def.category === 'background') {
        live.state.bg[idx] = itemId;
        return true;
      }
      if (layer === 'bg') return false;
    }

    if (def.category === 'seed') {
      live.state.fg[idx] = ITEM_IDS.AIR;
      live.state.fluidType![idx] = 0;
      live.state.fluidLevel![idx] = 0;
      this.clearTileMetadata(live, tx, ty);
      const now = Date.now();
      const mult = Math.max(0.1, this.gameConfig.mechanics.growthMultiplier || 1);
      const growDuration = Math.round((def.growthTimeMs ?? PLANT_DEFAULT_GROWTH_MS) / mult);
      live.state.plants[key] = {
        x: tx,
        y: ty,
        seedId: itemId,
        plantedAt: now,
        maturityAt: now + growDuration,
        ownerId: actorId,
      };
      return true;
    }

    if (def.category === 'fluid') {
      this.clearTileMetadata(live, tx, ty);
      live.state.fg[idx] = itemId;
      live.state.fluidType![idx] = itemId === ITEM_IDS.ACID_SOURCE ? 2 : 1;
      live.state.fluidLevel![idx] = 4;
      this.enqueueFluidNeighbors(live, tx, ty);
      return true;
    }

    // Foreground / interactive / special prop
    this.clearTileMetadata(live, tx, ty);
    live.state.fluidType![idx] = 0;
    live.state.fluidLevel![idx] = 0;
    live.state.fg[idx] = itemId;
    if (getItemDef(itemId)?.key.includes('sign')) {
      live.state.signs = live.state.signs ?? {};
      live.state.signs[key] = `Sign by ${actorName}`;
    }
    this.enqueueFluidNeighbors(live, tx, ty);
    return true;
  }

  handleAdminAction(
    account: PlayerAccount,
    live: LiveWorld | null,
    opts: Parameters<typeof handleAdminActionService>[3]
  ): ReturnType<typeof handleAdminActionService> {
    return handleAdminActionService(this.serviceCtx, account, live, opts);
  }

  getOrCreatePlayer(rawId: string, rawName: string): PlayerAccount {
    const id = this.safeFileId(rawId || crypto.randomUUID());
    const cleanName = (rawName || 'Explorer').trim().replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 16) || 'Explorer';

    const existing = this.players.get(id);
    if (existing) {
      existing.name = cleanName;
      return this.hydrateAccountDefaults(existing);
    }

    const loaded = this.loadPlayerById(id);
    if (loaded) {
      loaded.name = cleanName;
      return loaded;
    }

    const created = this.createEmptyPlayerAccount(id, cleanName, '', 'player');
    this.players.set(id, created);
    this.savePlayer(created);
    return created;
  }

  findPlayerByNameOrId(query: string): PlayerAccount | null {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    for (const acc of this.players.values()) {
      if (acc.id.toLowerCase() === q || acc.name.toLowerCase() === q) {
        return acc;
      }
    }
    const files = fs.readdirSync(this.playersDir).filter((f) => f.endsWith('.json'));
    for (const f of files) {
      try {
        const parsed = JSON.parse(fs.readFileSync(path.join(this.playersDir, f), 'utf8')) as PlayerAccount;
        if (parsed.id.toLowerCase() === q || parsed.name.toLowerCase() === q) {
          this.hydrateAccountDefaults(parsed);
          this.players.set(parsed.id, parsed);
          return parsed;
        }
      } catch {
        // ignore
      }
    }
    return null;
  }

  getFriendEntries(account: PlayerAccount): FriendEntry[] {
    return account.friends.map((fid) => {
      const friendAcc = this.findPlayerByNameOrId(fid);
      let online = false;
      let worldName: string | null = null;
      for (const live of this.worlds.values()) {
        if (live.players.has(fid)) {
          online = true;
          worldName = live.state.name;
          break;
        }
      }
      return {
        id: fid,
        name: friendAcc?.name ?? fid,
        online,
        worldName,
      };
    });
  }

  savePlayer(account: PlayerAccount) {
    if (account.processedTxIds.length > 200) {
      account.processedTxIds = account.processedTxIds.slice(-200);
    }
    const filePath = path.join(this.playersDir, `${this.safeFileId(account.id)}.json`);
    fs.writeFileSync(filePath, JSON.stringify(account), 'utf8');
    const isTesting = this.isTestingAccount(account);
    if (!isTesting && this.isSqlSyncEnabled()) {
      const fishCaught = Math.max(0, Math.floor(Number(account.stats?.fishCaught ?? 0)));
      const fishingScore = roundFishingScoreFp(account.fishingScore ?? 0);
      void syncPlayerSnapshotToSql({
        uid: account.id,
        email: account.email,
        username: account.name,
        role: account.role,
        gems: account.gems,
        xp: account.xp,
        level: account.level,
        fishingScore,
        fishCaught,
        isTestingAccount: false,
        profileData: account as unknown as Record<string, unknown>,
      });
    }
  }

  private hydrateWorldDefaults(state: WorldState): WorldState {
    state.width = state.width || 100;
    state.height = state.height || 60;
    state.worldKind = state.worldKind ?? 'standard';
    state.areaLocks = state.areaLocks ?? {};
    state.shareLocks = state.shareLocks ?? {};
    state.vendingMachines = state.vendingMachines ?? {};
    state.furnaces = state.furnaces ?? {};
    state.oreCrushers = state.oreCrushers ?? {};
    state.bfgCollectors = state.bfgCollectors ?? {};
    state.seedPots = state.seedPots ?? {};
    state.matteragenEngines = state.matteragenEngines ?? {};
    state.atmMachines = state.atmMachines ?? {};
    state.vaultboxes = state.vaultboxes ?? {};
    state.displayBlocks = state.displayBlocks ?? {};
    state.guestbooks = state.guestbooks ?? {};
    state.fishArchives = state.fishArchives ?? {};
    state.mannequinBlocks = state.mannequinBlocks ?? {};
    state.signs = state.signs ?? {};
    state.doorLinks = state.name === 'NEXUS' ? {} : (state.doorLinks ?? {});
    state.worldXp = Math.max(0, Math.floor(Number(state.worldXp ?? 0)));
    state.worldLevel = Math.max(1, Math.floor(Number(state.worldLevel ?? 1)));
    state.coreTokens = Math.max(0, Math.floor(Number(state.coreTokens ?? 0)));
    state.hasFurnaceExpansion = Boolean(state.hasFurnaceExpansion);
    state.hasVaultboxExpansion = Boolean(state.hasVaultboxExpansion);
    state.hasFishArchiveExpansion = Boolean(state.hasFishArchiveExpansion);
    // Migrate any legacy background-layer Mannequin tiles to passable foreground layer and normalize slots
    for (let i = 0; i < state.bg.length; i++) {
      if (state.bg[i] === ITEM_IDS.MANNEQUIN) {
        if (state.fg[i] === ITEM_IDS.AIR) {
          state.fg[i] = ITEM_IDS.MANNEQUIN;
          state.bg[i] = ITEM_IDS.BG_SKY;
        }
      }
      if (state.fg[i] === ITEM_IDS.MANNEQUIN || state.bg[i] === ITEM_IDS.MANNEQUIN) {
        const mx = i % state.width;
        const my = Math.floor(i / state.width);
        const mKey = `${mx},${my}`;
        const existingMq = state.mannequinBlocks[mKey];
        state.mannequinBlocks[mKey] = {
          x: mx,
          y: my,
          ownerId: existingMq?.ownerId ?? state.worldLock?.ownerId ?? '',
          ownerName: existingMq?.ownerName ?? state.worldLock?.ownerName ?? 'Owner',
          slots: normalizeMannequinSlots(existingMq?.slots),
        };
      }
    }
    for (const [mKey, mq] of Object.entries(state.mannequinBlocks)) {
      const mIdx = tileIndexIn(state, mq.x, mq.y);
      if (
        mIdx < 0 ||
        mIdx >= state.fg.length ||
        (state.fg[mIdx] !== ITEM_IDS.MANNEQUIN && state.bg[mIdx] !== ITEM_IDS.MANNEQUIN)
      ) {
        delete state.mannequinBlocks[mKey];
      } else {
        mq.slots = normalizeMannequinSlots(mq.slots);
      }
    }
    for (const vb of Object.values(state.vaultboxes)) {
      vb.slots = this.compactVaultboxSlots(vb.slots);
      const vbIdx = tileIndexIn(state, vb.x, vb.y);
      if (vbIdx >= 0 && vbIdx < state.fg.length) {
        if (state.fg[vbIdx] === ITEM_IDS.VAULTBOX) {
          state.fg[vbIdx] = ITEM_IDS.AIR;
          state.bg[vbIdx] = ITEM_IDS.VAULTBOX;
        }
      }
      if (vb.slots.some(Boolean)) {
        state.hasVaultboxExpansion = true;
      }
    }
    for (const fa of Object.values(state.fishArchives)) {
      if (!Array.isArray(fa.fishes)) fa.fishes = [];
      const faIdx = tileIndexIn(state, fa.x, fa.y);
      if (faIdx >= 0 && faIdx < state.bg.length) {
        state.bg[faIdx] = ITEM_IDS.FISH_ARCHIVE;
        state.hasFishArchiveExpansion = true;
      }
    }
    ensureFluidArrays(state);
    for (let i = 0; i < state.fg.length; i++) {
      const fgId = state.fg[i];
      if (fgId === ITEM_IDS.WATER_SOURCE) {
        state.fluidType![i] = 1;
        state.fluidLevel![i] = 4;
      } else if (fgId === ITEM_IDS.OCEAN_WATER) {
        state.fluidType![i] = 3;
        state.fluidLevel![i] = 4;
      } else if (fgId === ITEM_IDS.DARKDEPTH_WATER) {
        state.fluidType![i] = 4;
        state.fluidLevel![i] = 4;
      } else if (fgId === ITEM_IDS.ACID_SOURCE) {
        state.fluidType![i] = 2;
        state.fluidLevel![i] = 4;
      } else if (fgId === ITEM_IDS.AIR && (state.fluidLevel![i] ?? 0) > 0) {
        if ((state.fluidLevel![i] ?? 0) >= 4 && (state.fluidType![i] ?? 0) > 0) {
          const ft = state.fluidType![i];
          state.fg[i] =
            ft === 2
              ? ITEM_IDS.ACID_SOURCE
              : ft === 3
                ? ITEM_IDS.OCEAN_WATER
                : ft === 4
                  ? ITEM_IDS.DARKDEPTH_WATER
                  : ITEM_IDS.WATER_SOURCE;
          state.fluidLevel![i] = 4;
        } else {
          state.fluidType![i] = 0;
          state.fluidLevel![i] = 0;
        }
      } else if (fgId !== ITEM_IDS.AIR) {
        state.fluidType![i] = 0;
        state.fluidLevel![i] = 0;
      }
    }

    // Retire legacy lock blocks, Share Locks, BFG Auto-Collector, and Exchange Terminal tiles
    for (let i = 0; i < state.fg.length; i++) {
      const fgId = state.fg[i];
      if (fgId !== ITEM_IDS.AIR && (RETIRED_ITEM_IDS.has(fgId) || !getItemDef(fgId))) {
        state.fg[i] = ITEM_IDS.AIR;
      }
    }
    state.areaLocks = {};
    state.shareLocks = {};
    state.bfgCollectors = {};
    for (const machine of Object.values(state.vendingMachines)) {
      if (RETIRED_ITEM_IDS.has(machine.priceItemId) || !getItemDef(machine.priceItemId)) {
        machine.priceItemId = ITEM_IDS.GP_RED_BRICKS;
      }
    }

    // Normalize Homeworld v2 progression metadata & Water Reservoir offline catch-up
    if (isHomeworldV2(state)) {
      const sizeTier = Math.max(1, Math.min(25, Math.floor(Number(state.sizeTier ?? 1))));
      const tierSpec = getWorldSizeTierSpec(sizeTier);
      state.homeworldSchemaVersion = HOMEWORLD_SCHEMA_VERSION;
      state.sizeTier = tierSpec.tier;
      state.buildWidth = state.buildWidth ?? tierSpec.buildWidth;
      state.buildHeight = state.buildHeight ?? tierSpec.buildHeight;
      state.fertilityLevel = Math.max(1, Math.min(25, Math.floor(Number(state.fertilityLevel ?? 1))));
      state.powerCapacityLevel = Math.max(1, Math.min(25, Math.floor(Number(state.powerCapacityLevel ?? 1))));
      state.reservoir = syncReservoirState(state.reservoir ?? createDefaultReservoirState(Date.now()), Date.now());
    }

    // Normalize Matteragen Engines & ATM Machines to strict single-cycle v2 schema
    for (const [mKey, eng] of Object.entries(state.matteragenEngines)) {
      state.matteragenEngines[mKey] = normalizeMatteragenRecord(eng);
    }
    for (const [aKey, atm] of Object.entries(state.atmMachines)) {
      state.atmMachines[aKey] = normalizeAtmRecord(atm);
    }

    if (state.worldLock) {
      const oldIndex = tileIndexIn(state, state.worldLock.x, state.worldLock.y);
      if (state.fg[oldIndex] !== ITEM_IDS.WORLD_CORE) state.fg[oldIndex] = ITEM_IDS.AIR;
      const coreX = isHomeworldV2(state) ? HOMEWORLD_CORE_X : state.spawnX;
      const coreY = isHomeworldV2(state)
        ? HOMEWORLD_CORE_Y
        : state.isPersonalRealm
          ? Math.max(1, state.spawnY - 3)
          : Math.min(state.height - 7, state.spawnY + 1);
      const coreIndex = tileIndexIn(state, coreX, coreY);
      state.fg[coreIndex] = ITEM_IDS.WORLD_CORE;
      state.worldLock.x = coreX;
      state.worldLock.y = coreY;
      state.worldLock.lockItemId = ITEM_IDS.WORLD_CORE;
      state.worldLock.publicAccess = Boolean(state.worldLock.publicAccess);
      state.worldLock.editors = Array.isArray(state.worldLock.editors) ? state.worldLock.editors : [];
      state.worldLock.editorNames = state.worldLock.editorNames ?? {};
      state.worldLock.guests = Array.isArray(state.worldLock.guests)
        ? state.worldLock.guests.filter((id): id is string => typeof id === 'string' && id.length > 0)
        : [];
      state.worldLock.guestNames = state.worldLock.guestNames ?? {};
    }
    return state;
  }

  private seedInitialFluidFrontier(state: WorldState): Set<string> {
    const frontier = new Set<string>();
    const w = state.width || 100;
    const h = state.height || 60;
    const { fluidLevel } = ensureFluidArrays(state);
    for (let ty = 0; ty < h; ty++) {
      for (let tx = 0; tx < w; tx++) {
        const idx = ty * w + tx;
        const fg = state.fg[idx];
        if (
          fg === ITEM_IDS.WATER_SOURCE ||
          fg === ITEM_IDS.OCEAN_WATER ||
          fg === ITEM_IDS.DARKDEPTH_WATER ||
          fg === ITEM_IDS.ACID_SOURCE ||
          fluidLevel[idx] > 0
        ) {
          frontier.add(`${tx},${ty}`);
        }
      }
    }
    return frontier;
  }

  enqueueFluidNeighbors(live: LiveWorld, tx: number, ty: number) {
    for (const [nx, ny] of [
      [tx, ty],
      [tx - 1, ty],
      [tx + 1, ty],
      [tx, ty - 1],
      [tx, ty + 1],
    ]) {
      if (inBoundsWorld(live.state, nx, ny)) {
        live.fluidFrontier.add(`${nx},${ny}`);
      }
    }
  }

  getExistingWorld(worldName: string): LiveWorld | null {
    return this.worlds.get(worldName.trim().toUpperCase()) ?? null;
  }

  getOrCreateWorld(rawName: string): LiveWorld {
    const check = validateWorldName(rawName);
    const name = check.ok ? check.normalized : 'START';

    const cached = this.worlds.get(name);
    if (cached) return cached;

    const filePath = path.join(this.worldsDir, `${name}.json`);
    let state: WorldState;
    if (fs.existsSync(filePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as WorldState;
        if (name === 'NEXUS' && (parsed.nexusLayoutVersion ?? 0) !== NEXUS_LAYOUT_VERSION) {
          state = this.hydrateWorldDefaults(generateWorld('NEXUS'));
          for (const k of Array.from(this.lastKnownPositions.keys())) {
            if (k.startsWith('NEXUS:')) this.lastKnownPositions.delete(k);
          }
        } else {
          state = this.hydrateWorldDefaults(parsed);
        }
      } catch {
        state = generateWorld(name);
      }
    } else {
      state = generateWorld(name);
    }
    fs.writeFileSync(filePath, JSON.stringify(state), 'utf8');

    const live: LiveWorld = {
      state,
      players: new Map(),
      drops: new Map(),
      damage: new Map(),
      fluidFrontier: this.seedInitialFluidFrontier(state),
      activeCasts: new Map(),
      chatHistory: [
        {
          id: `sys_${Date.now()}`,
          senderId: 'system',
          senderName: 'PixaByte Realms',
          text: `Welcome to ${state.name}. ${state.worldLock ? `Locked by ${state.worldLock.ownerName}.` : 'This world is unlocked.'}`,
          timestamp: Date.now(),
          system: true,
        },
      ],
      dirty: false,
    };
    this.worlds.set(name, live);
    return live;
  }


  getUserPersonalWorld(userId: string): string | null {
    for (const live of this.worlds.values()) {
      if (live.state.worldLock?.ownerId === userId && live.state.isPersonalRealm) {
        return live.state.name;
      }
    }
    if (fs.existsSync(this.worldsDir)) {
      const files = fs.readdirSync(this.worldsDir).filter((f) => f.endsWith('.json'));
      for (const file of files) {
        try {
          const raw = fs.readFileSync(path.join(this.worldsDir, file), 'utf8');
          const data = JSON.parse(raw);
          if (data?.worldLock?.ownerId === userId && data?.isPersonalRealm) {
            return data.name || file.replace(/\.json$/, '');
          }
        } catch {
          // ignore corrupted files
        }
      }
    }
    return null;
  }

  createOwnedWorld(
    account: PlayerAccount,
    rawName: string,
    terraBlast = false
  ): { ok: true; worldName: string; notice: string } | { ok: false; message: string } {
    if (!IS_TEST_RUNTIME && !this.homeworldV2MigrationReady) {
      return {
        ok: false,
        message: 'Homeworld Sanctuary migration is finalizing — please retry in a moment.',
      };
    }
    const existingRealm = this.getUserPersonalWorld(account.id);
    if (existingRealm) {
      return {
        ok: false,
        message: `You already own the Homeworld Sanctuary "${existingRealm}". Personal world generation is limited to 1 per user.`,
      };
    }

    const validation = validateWorldName(rawName);
    if (!validation.ok) return { ok: false, message: validation.reason ?? 'Invalid world name.' };
    const name = validation.normalized;
    const reserved = new Set(['START', 'TRADE', 'FARM']);
    if (isSystemWorld(name) || reserved.has(name)) {
      return { ok: false, message: 'That name is reserved for a system world.' };
    }
    const filePath = path.join(this.worldsDir, `${name}.json`);
    if (this.worlds.has(name) || fs.existsSync(filePath)) {
      return { ok: false, message: 'That realm name is already taken. Choose another name.' };
    }
    if (terraBlast && !this.consumeInventory(account, ITEM_IDS.WORLD_BLAST, 1)) {
      return { ok: false, message: 'You need a World Blast to Terra Blast this realm.' };
    }

    const includeStarterLootbox = !account.hasClaimedStarterLootbox;
    const state = generateWorld(name, terraBlast, {
      isPersonalWorld: true,
      includeStarterLootbox,
    });
    state.isPersonalRealm = true;
    state.homeworldSchemaVersion = HOMEWORLD_SCHEMA_VERSION;
    if (this.isTestingAccount(account) || isEphemeralTestWorldName(name)) {
      state.isTemporary = true;
    }
    const coreX = HOMEWORLD_CORE_X; // 3 (beside Entrance Portal at 2, 9)
    const coreY = HOMEWORLD_CORE_Y; // 9 (ground-level Sanctuary Plaza)
    const coreIndex = tileIndexIn(state, coreX, coreY);
    state.fg[coreIndex] = ITEM_IDS.WORLD_CORE;
    state.worldLock = {
      x: coreX,
      y: coreY,
      lockItemId: ITEM_IDS.WORLD_CORE,
      ownerId: account.id,
      ownerName: account.name,
      editors: [],
      editorNames: {},
      guests: [],
      guestNames: {},
      publicAccess: false,
    };
    state.revision += 1;

    const live: LiveWorld = {
      state,
      players: new Map(),
      drops: new Map(),
      damage: new Map(),
      fluidFrontier: this.seedInitialFluidFrontier(state),
      activeCasts: new Map(),
      chatHistory: [{
        id: `sys_${Date.now()}`,
        senderId: 'system',
        senderName: 'Alterbit Realms',
        text: `Welcome to ${name}, ${account.name}'s Homeworld Sanctuary! Tap the Homeworld Core Console beside the portal to expand your 21×20 building area, Ground Fertility, Water Reservoir & Production Power.${includeStarterLootbox ? ' Break the Starter Supply Lootbox on your plaza for starting supplies!' : ''}`,
        timestamp: Date.now(),
        system: true,
      }],
      dirty: false,
    };
    this.worlds.set(name, live);
    live.lastActiveAt = Date.now();
    this.saveWorld(live);
    account.ownedWorldName = name;
    this.savePlayer(account);
    return {
      ok: true,
      worldName: name,
      notice: terraBlast
        ? `Terra Blasted Homeworld Sanctuary ${name} created. World Blast consumed.`
        : `Homeworld Sanctuary ${name} created! Break the Starter Supply Lootbox on your Sanctuary Plaza.`,
    };
  }

  /**
   * Marks a world dirty and schedules a coalesced disk/DB checkpoint (1.5s debounce)
   * so rapid tile break/place/plow bursts coalesce into a single write instead of
   * blocking the event loop on every single tile mutation.
   */
  scheduleWorldSave(live: LiveWorld) {
    if (live.state.worldKind === 'mine_shaft' || live.state.worldKind === 'rift') {
      live.dirty = false;
      return;
    }
    live.dirty = true;
    live.lastActiveAt = Date.now();
    const worldName = live.state.name;
    this.worldSaveScheduler.schedule(worldName, () => {
      const current = this.worlds.get(worldName);
      if (current && current.dirty) {
        this.saveWorld(current);
      }
    });
  }

  saveWorld(live: LiveWorld) {
    if (live.state.worldKind === 'mine_shaft' || live.state.worldKind === 'rift') {
      live.dirty = false;
      return;
    }
    this.worldSaveScheduler.cancel(live.state.name);
    const filePath = path.join(this.worldsDir, `${live.state.name}.json`);
    fs.writeFileSync(filePath, JSON.stringify(live.state), 'utf8');
    live.dirty = false;
    live.lastActiveAt = Date.now();
    this.worldsSummaryCache.invalidate();
    const isTemporaryWorld = Boolean(
      live.state.isTemporary || isEphemeralTestWorldName(live.state.name)
    );
    if (!isTemporaryWorld && this.isSqlSyncEnabled()) {
      void syncWorldSnapshotToSql(live.state);
    }
  }

  invalidateWorldsCache() {
    this.worldsSummaryCache.invalidate();
  }

  evictIdleWorlds(idleMs = 10 * 60 * 1000): number {
    const evicted = evictIdleWorldsFromMemory(this.worlds, (lw) => this.saveWorld(lw), {
      idleMs,
    });
    if (evicted > 0) {
      this.worldsSummaryCache.invalidate();
    }
    return evicted;
  }

  listWorlds(): WorldSummary[] {
    const cached = this.worldsSummaryCache.get();
    if (cached) return cached;

    const files = fs.readdirSync(this.worldsDir).filter((f) => f.endsWith('.json'));
    const names = new Set<string>(['START', 'NEXUS', 'DWELLER', 'FISHING', 'STATION', 'TRADE', 'FARM']);
    for (const f of files) {
      const candidate = f.replace(/\.json$/, '');
      if (!isEphemeralTestWorldName(candidate)) {
        names.add(candidate);
      }
    }
    for (const [k, lw] of this.worlds.entries()) {
      if (lw.state.worldKind !== 'mine_shaft' && lw.state.worldKind !== 'rift' && !isEphemeralTestWorldName(k)) {
        names.add(k);
      }
    }

    const summaries: WorldSummary[] = [];
    for (const name of names) {
      const resident = this.worlds.get(name);
      if (resident) {
        if (resident.state.worldKind === 'mine_shaft' || resident.state.worldKind === 'rift') continue;
        let lastSeen = resident.lastActiveAt ?? Date.now();
        if (resident.players.size > 0) {
          lastSeen = Date.now();
        }
        summaries.push({
          name: resident.state.name,
          playerCount: resident.players.size,
          ownerName: resident.state.worldLock?.ownerName ?? null,
          ownerId: resident.state.worldLock?.ownerId ?? null,
          guestIds: resident.state.worldLock?.guests ?? [],
          publicAccess: resident.state.worldLock ? resident.state.worldLock.publicAccess : true,
          worldKind: resident.state.worldKind ?? 'standard',
          lastSeen,
          width: resident.state.width,
          height: resident.state.height,
          isPersonalRealm: Boolean(resident.state.isPersonalRealm),
          worldLevel: resident.state.worldLevel ?? 1,
          worldXp: resident.state.worldXp ?? 0,
        });
        continue;
      }

      // Unloaded world on disk: read lightweight summary without hydrating full LiveWorld into RAM
      const filePath = path.join(this.worldsDir, `${name}.json`);
      if (fs.existsSync(filePath)) {
        const diskSummary = readWorldSummaryFromDisk(filePath, name);
        if (diskSummary) {
          summaries.push(diskSummary);
          continue;
        }
      }

      // Core default world not yet on disk: generate and summarize
      const live = this.getOrCreateWorld(name);
      if (live.state.worldKind === 'mine_shaft' || live.state.worldKind === 'rift') continue;
      summaries.push({
        name: live.state.name,
        playerCount: live.players.size,
        ownerName: live.state.worldLock?.ownerName ?? null,
        ownerId: live.state.worldLock?.ownerId ?? null,
        guestIds: live.state.worldLock?.guests ?? [],
        publicAccess: live.state.worldLock ? live.state.worldLock.publicAccess : true,
        worldKind: live.state.worldKind ?? 'standard',
        lastSeen: live.lastActiveAt ?? Date.now(),
        width: live.state.width,
        height: live.state.height,
        isPersonalRealm: Boolean(live.state.isPersonalRealm),
        worldLevel: live.state.worldLevel ?? 1,
        worldXp: live.state.worldXp ?? 0,
      });
    }
    const sorted = summaries.sort((a, b) => b.playerCount - a.playerCount || a.name.localeCompare(b.name));
    return this.worldsSummaryCache.set(sorted);
  }

  /**
   * Returns Worlds Directory entries permitted for the caller:
   * - Admins receive all non-ephemeral server worlds (for AdminWorldsBrowser).
   * - Players receive ONLY:
   *   1. System NEXUS world (`NEXUS`)
   *   2. Their own Private Homeworld
   *   3. Worlds uniquely set by their owner as Open to Public (`publicAccess === true`)
   *   4. Private worlds where the owner granted the caller Guest Entry permission
   */
  listWorldsForCaller(caller?: PlayerAccount | null): WorldSummary[] {
    const all = this.listWorlds();
    if (caller?.role === 'admin') {
      return all;
    }

    const HIDDEN_SYSTEM_WORLDS = new Set([
      'START',
      'DWELLER',
      'FISHING',
      'STATION',
      'TRADE',
      'FARM',
    ]);
    const callerId = caller?.id ?? null;
    const callerHome = caller?.ownedWorldName ? caller.ownedWorldName.trim().toUpperCase() : null;

    const filtered: WorldSummary[] = [];
    for (const w of all) {
      const upper = String(w.name ?? '').trim().toUpperCase();
      if (!upper) continue;

      let accessKind: WorldSummary['accessKind'] | null = null;
      if (upper === 'NEXUS') {
        accessKind = 'nexus';
      } else if (
        HIDDEN_SYSTEM_WORLDS.has(upper) ||
        w.worldKind === 'mine_shaft' ||
        w.worldKind === 'rift'
      ) {
        continue;
      } else if (
        callerId &&
        ((w.ownerId && w.ownerId === callerId) || (callerHome && upper === callerHome))
      ) {
        accessKind = 'home';
      } else if (Boolean(w.ownerId) && w.publicAccess === true) {
        accessKind = 'public';
      } else if (callerId && Array.isArray(w.guestIds) && w.guestIds.includes(callerId)) {
        accessKind = 'guest';
      }

      if (!accessKind) continue;

      const { guestIds: _omitGuests, ...safeSummary } = w;
      filtered.push({
        ...safeSummary,
        accessKind,
      });
    }

    return filtered;
  }

  flushDirtyWorlds(): number {
    this.worldSaveScheduler.flushAll();
    let flushed = 0;
    for (const live of this.worlds.values()) {
      if (live.dirty && live.state.worldKind !== 'mine_shaft' && live.state.worldKind !== 'rift') {
        this.saveWorld(live);
        flushed += 1;
      }
    }
    return flushed;
  }

  /**
   * Explicitly persists a player's latest live progression and any dirty world edits
   * to disk/SQL/Firestore. Never resets or wipes progress.
   */
  persistPlayerAndWorldState(accountId?: string | null, worldName?: string | null): {
    savedPlayer: boolean;
    savedWorld: boolean;
  } {
    let savedPlayer = false;
    let savedWorld = false;
    if (accountId) {
      const account = this.players.get(accountId);
      if (account) {
        this.savePlayer(account);
        savedPlayer = true;
      }
    }
    if (worldName) {
      const live = this.worlds.get(worldName);
      if (live && live.dirty && live.state.worldKind !== 'mine_shaft' && live.state.worldKind !== 'rift') {
        this.saveWorld(live);
        savedWorld = true;
      }
    }
    return { savedPlayer, savedWorld };
  }

  /**
   * Persists all in-memory players and dirty worlds (e.g., on graceful shutdown).
   * Never wipes progress.
   */
  persistAllState(): { savedPlayers: number; savedWorlds: number } {
    const savedWorlds = this.flushDirtyWorlds();
    let savedPlayers = 0;
    for (const account of this.players.values()) {
      this.savePlayer(account);
      savedPlayers += 1;
    }
    return { savedPlayers, savedWorlds };
  }

  pushSystemChat(live: LiveWorld, text: string): ChatMessage {
    const now = Date.now();
    const msg: ChatMessage = {
      id: `sys_${now}_${Math.random().toString(36).slice(2, 6)}`,
      senderId: 'system',
      senderName: 'System',
      text,
      timestamp: now,
      system: true,
    };
    live.chatHistory.push(msg);
    if (live.chatHistory.length > 60) {
      live.chatHistory.splice(0, live.chatHistory.length - 60);
    }
    return msg;
  }

  recordPlayerPose(worldName: string, playerId: string, pose: ResumePosition) {
    this.lastKnownPositions.set(`${worldName}:${playerId}`, {
      pose,
      savedAt: Date.now(),
    });
  }

  clearSavedPose(worldName: string, playerId: string) {
    this.lastKnownPositions.delete(`${worldName}:${playerId}`);
  }

  joinWorld(
    account: PlayerAccount,
    rawWorldName: string,
    resumePosition?: ResumePosition
  ):
    | { ok: true; world: LiveWorld; remote: RemotePlayerState; resumed: boolean }
    | { ok: false; message: string } {
    const v = validateWorldName(rawWorldName);
    if (!v.ok) return { ok: false, message: v.reason ?? 'Invalid world name.' };

    if (v.normalized.startsWith('MINE_') && !this.worlds.has(v.normalized)) {
      return { ok: false, message: 'This Mining Shaft has collapsed or expired.' };
    }
    if (v.normalized.startsWith('RIFT_') && !this.worlds.has(v.normalized)) {
      return { ok: false, message: 'This Rift world has collapsed and vanished.' };
    }

    const live = this.getOrCreateWorld(v.normalized);
    const isAdmin = account.role === 'admin';
    const enterCheck = canEnterWorld(live.state, account.id);
    if (!enterCheck.ok && !isAdmin) {
      return { ok: false, message: enterCheck.reason ?? 'World access is restricted.' };
    }

    const ownerId = live.state.worldLock?.ownerId;
    const playerLimit = ownerId ? MAX_OWNED_WORLD_PLAYERS : MAX_WORLD_PLAYERS;
    const ownerAlreadyPresent = ownerId ? live.players.has(ownerId) : true;
    const visitorLimit = ownerId && !ownerAlreadyPresent && account.id !== ownerId
      ? playerLimit - 1
      : playerLimit;
    if (!isAdmin && live.players.size >= visitorLimit && !live.players.has(account.id)) {
      return {
        ok: false,
        message: `World ${v.normalized} is full (${playerLimit}/${playerLimit}).`,
      };
    }

    if (live.state.worldKind !== 'mine_shaft' && live.state.worldKind !== 'rift') {
      account.recentWorlds = [
        live.state.name,
        ...account.recentWorlds.filter((w) => w !== live.state.name),
      ].slice(0, 8);
      this.savePlayer(account);
    }

    const posKey = `${live.state.name}:${account.id}`;
    const savedPoseEntry = this.lastKnownPositions.get(posKey);
    const candidatePose =
      resumePosition ??
      (savedPoseEntry && Date.now() - savedPoseEntry.savedAt < 30 * 1000
        ? savedPoseEntry.pose
        : undefined);

    const maxPxX = ((live.state.width || 100) - 1) * TILE_SIZE;
    const maxPxY = ((live.state.height || 60) - 1) * TILE_SIZE;
    const defaultX = live.state.spawnX * TILE_SIZE + (TILE_SIZE - PLAYER_WIDTH) * 0.5;
    const defaultY = (live.state.spawnY + 1) * TILE_SIZE - PLAYER_HEIGHT;

    let spawnX = defaultX;
    let spawnY = defaultY;
    let facing: 1 | -1 = 1;
    let grounded = true;
    let resumed = false;

    if (
      candidatePose &&
      Number.isFinite(candidatePose.x) &&
      Number.isFinite(candidatePose.y) &&
      candidatePose.x >= 0 &&
      candidatePose.x <= maxPxX &&
      candidatePose.y >= 0 &&
      candidatePose.y <= maxPxY
    ) {
      spawnX = candidatePose.x;
      spawnY = candidatePose.y;
      facing = candidatePose.facing === -1 ? -1 : 1;
      grounded = Boolean(candidatePose.grounded);
      resumed = true;
    }

    const remote: RemotePlayerState = {
      id: account.id,
      name: account.name,
      x: spawnX,
      y: spawnY,
      vx: 0,
      vy: 0,
      facing,
      grounded,
      punching: false,
      shirtColor: account.shirtColor,
      level: account.level,
      equipped: account.equipped,
      role: account.role,
    };
    live.players.set(account.id, remote);
    live.lastActiveAt = Date.now();
    this.worldsSummaryCache.invalidate();
    this.recordPlayerPose(live.state.name, account.id, {
      x: remote.x,
      y: remote.y,
      vx: 0,
      vy: 0,
      facing: remote.facing,
      grounded: remote.grounded,
    });
    return { ok: true, world: live, remote, resumed };
  }

  leaveWorld(
    worldName: string,
    playerId: string,
    explicitExit = false,
    cleanupTemporary = false
  ): { removed: boolean; hadActiveCast: boolean; remainingCount: number; deletedWorld?: boolean } {
    // Always persist the player's latest live progression before leaving/disconnecting
    const account = this.players.get(playerId);
    if (account) {
      this.savePlayer(account);
    }
    const live = this.worlds.get(worldName);
    if (!live) {
      return { removed: false, hadActiveCast: false, remainingCount: 0 };
    }
    const existing = live.players.get(playerId);
    const removed = Boolean(existing);
    if (existing && !explicitExit) {
      this.recordPlayerPose(worldName, playerId, {
        x: existing.x,
        y: existing.y,
        vx: existing.vx,
        vy: existing.vy,
        facing: existing.facing,
        grounded: existing.grounded,
      });
    } else if (explicitExit) {
      this.lastKnownPositions.delete(`${worldName}:${playerId}`);
    }
    live.players.delete(playerId);
    live.lastActiveAt = Date.now();
    this.worldsSummaryCache.invalidate();
    const hadActiveCast = live.activeCasts.delete(playerId);
    const remainingCount = live.players.size;
    if (live.state.worldKind === 'rift' && remainingCount === 0) {
      // Ephemeral Rift world: wipe all traces completely from memory immediately after use
      this.lastKnownPositions.delete(`${worldName}:${playerId}`);
      this.worlds.delete(worldName);
      return { removed, hadActiveCast, remainingCount: 0, deletedWorld: true };
    }
    if ((explicitExit || cleanupTemporary) && live.state.worldKind === 'mine_shaft' && remainingCount === 0) {
      this.worlds.delete(worldName);
      return { removed, hadActiveCast, remainingCount: 0, deletedWorld: true };
    }
    if (
      remainingCount === 0 &&
      (explicitExit || cleanupTemporary) &&
      this.isTemporaryOrTestingWorld(worldName, live.state, account ? this.isTestingAccount(account) : false)
    ) {
      this.deleteWorldCompletely(worldName);
      return { removed, hadActiveCast, remainingCount: 0, deletedWorld: true };
    }
    if (live.dirty) {
      this.saveWorld(live);
    }
    return { removed, hadActiveCast, remainingCount };
  }

  getMaxBackpackSlots(account: PlayerAccount): number {
    return clampMaxInventorySlots(account.maxInventorySlots);
  }

  getBackpackSlotCount(account: PlayerAccount): number {
    return countStandardBackpackSlots(account.inventory);
  }

  getWardrobeSlotCount(account: PlayerAccount): number {
    return countWardrobeSlots(account.inventory);
  }

  canFitInventory(
    account: PlayerAccount,
    items: Array<{ itemId: number; qty: number }>
  ): { ok: true } | { ok: false; reason: string } {
    const maxBackpackSlots = this.getMaxBackpackSlots(account);
    let usedBackpackSlots = this.getBackpackSlotCount(account);
    let usedWardrobeSlots = this.getWardrobeSlotCount(account);
    const virtualQtys = new Map<number, number>();
    for (const s of account.inventory) {
      if (s.itemId === ITEM_IDS.FIST || s.itemId === ITEM_IDS.WRENCH) continue;
      virtualQtys.set(s.itemId, (virtualQtys.get(s.itemId) ?? 0) + s.qty);
    }
    for (const it of items) {
      if (it.qty <= 0) continue;
      const def = getItemDef(it.itemId);
      if (!def) return { ok: false, reason: 'Invalid item.' };
      const inWardrobe = isWardrobeItem(it.itemId);
      const maxSlotsForLayer = inWardrobe ? MAX_WARDROBE_SLOTS : maxBackpackSlots;
      const layerLabel = inWardrobe ? 'Wardrobe' : 'Backpack';
      if (def.maxDurability || def.toolKind === 'rod' || isFishItem(it.itemId)) {
        const curUsed = inWardrobe ? usedWardrobeSlots : usedBackpackSlots;
        if (curUsed + it.qty > maxSlotsForLayer) {
          return { ok: false, reason: `${layerLabel} full (${maxSlotsForLayer}/${maxSlotsForLayer} slots).` };
        }
        if (inWardrobe) usedWardrobeSlots += it.qty;
        else usedBackpackSlots += it.qty;
      } else {
        const maxStack = Math.min(MAX_INVENTORY_STACK, Math.max(1, def.stackLimit ?? MAX_INVENTORY_STACK));
        const curQty = virtualQtys.get(it.itemId);
        if (curQty === undefined) {
          const curUsed = inWardrobe ? usedWardrobeSlots : usedBackpackSlots;
          if (curUsed >= maxSlotsForLayer) {
            return { ok: false, reason: `${layerLabel} full (${maxSlotsForLayer}/${maxSlotsForLayer} slots).` };
          }
          if (it.qty > maxStack) {
            return { ok: false, reason: `${def.name} cannot exceed ${maxStack} units in a single slot.` };
          }
          if (inWardrobe) usedWardrobeSlots += 1;
          else usedBackpackSlots += 1;
          virtualQtys.set(it.itemId, it.qty);
        } else {
          if (curQty + it.qty > maxStack) {
            return {
              ok: false,
              reason: `${def.name} stack limit (${maxStack}/${maxStack}) reached. Clear slot space first.`,
            };
          }
          virtualQtys.set(it.itemId, curQty + it.qty);
        }
      }
    }
    return { ok: true };
  }

  addInventoryPartial(
    account: PlayerAccount,
    itemId: number,
    qty: number,
    opts?: { rodHandlingQuality?: RodHandlingQualityLevel }
  ): { added: number; remaining: number } {
    const cleanQty = Math.max(0, Math.floor(qty));
    if (cleanQty <= 0) return { added: 0, remaining: 0 };
    const def = getItemDef(itemId);
    if (!def) return { added: 0, remaining: cleanQty };

    const inWardrobe = isWardrobeItem(itemId);
    const layerLimit = inWardrobe ? MAX_WARDROBE_SLOTS : this.getMaxBackpackSlots(account);
    const usedSlots = inWardrobe ? this.getWardrobeSlotCount(account) : this.getBackpackSlotCount(account);

    if (def.maxDurability || def.toolKind === 'rod' || isFishItem(itemId)) {
      const avail = Math.max(0, layerLimit - usedSlots);
      const added = Math.min(cleanQty, avail);
      const speciesDef = isFishItem(itemId)
        ? this.gameConfig.fishing.system.depths
            .flatMap((d) => d.species)
            .find((s) => s.itemId === itemId)
        : undefined;
      for (let i = 0; i < added; i++) {
        if (isFishItem(itemId)) {
          const medianGrams = speciesDef
            ? Math.round((speciesDef.minWeightGrams + speciesDef.maxWeightGrams) / 2)
            : 500;
          account.inventory.push({
            itemId,
            qty: 1,
            fishInstanceId: crypto.randomUUID(),
            fishWeightGrams: medianGrams,
            fishSizeTier: 'medium',
            caughtDepth: speciesDef?.depth ?? def.fishDepth ?? 1,
            fishGemValue: getIndividualFishGemValue(
              itemId,
              medianGrams,
              undefined,
              this.gameConfig.fishing.system
            ),
          });
        } else {
          account.inventory.push({
            itemId,
            qty: 1,
            durability: def.maxDurability,
            maxDurability: def.maxDurability,
            ...(def.toolKind === 'rod'
              ? {
                  rodInstanceId: crypto.randomUUID(),
                  rodUpgradeLevel: 1 as const,
                  rodHandlingQuality: clampRodHandlingQuality(
                    opts?.rodHandlingQuality ??
                      (() => {
                        const rodCfg = getRodProfile(itemId, this.gameConfig.fishing.system);
                        return rodCfg ? handlingTierToQualityLevel(rodCfg.handlingTier) : 1;
                      })()
                  ),
                }
              : {}),
          });
        }
      }
      if (added > 0) account.inventory = sortInventorySlots(account.inventory);
      return { added, remaining: cleanQty - added };
    }

    const maxStack = Math.min(MAX_INVENTORY_STACK, Math.max(1, def.stackLimit ?? MAX_INVENTORY_STACK));
    const slot = account.inventory.find((s) => s.itemId === itemId);
    if (slot) {
      const room = Math.max(0, maxStack - slot.qty);
      const added = Math.min(room, cleanQty);
      slot.qty += added;
      return { added, remaining: cleanQty - added };
    }

    if (usedSlots >= layerLimit) {
      return { added: 0, remaining: cleanQty };
    }
    const added = Math.min(maxStack, cleanQty);
    account.inventory.push({ itemId, qty: added });
    account.inventory = sortInventorySlots(account.inventory);
    return { added, remaining: cleanQty - added };
  }

  /**
   * Mints a unique unstackable fish entry occupying 1 Backpack slot with its rolled
   * individual weight in grams, size tier, and capture depth.
   */
  addFishInventorySlot(
    account: PlayerAccount,
    fishItemId: number,
    weightGrams: number,
    sizeTier: FishSizeTier,
    caughtDepth: number,
    explicitGemValue?: number,
    existingInstanceId?: string
  ): { ok: true; slot: InventorySlot } | { ok: false; message: string } {
    const usedSlots = this.getBackpackSlotCount(account);
    const maxSlots = this.getMaxBackpackSlots(account);
    if (usedSlots >= maxSlots) {
      return {
        ok: false,
        message: `Backpack is full (${maxSlots}/${maxSlots} slots)! Free or upgrade your Backpack to store newly caught fish.`,
      };
    }
    const cleanWeight = Math.max(1, Math.round(weightGrams));
    const slot: InventorySlot = {
      itemId: fishItemId,
      qty: 1,
      fishInstanceId: existingInstanceId || crypto.randomUUID(),
      fishWeightGrams: cleanWeight,
      fishSizeTier: sizeTier,
      caughtDepth: Math.max(1, Math.min(6, Math.round(caughtDepth))),
      fishGemValue: getIndividualFishGemValue(
        fishItemId,
        cleanWeight,
        explicitGemValue,
        this.gameConfig.fishing.system
      ),
    };
    account.inventory.push(slot);
    account.inventory = sortInventorySlots(account.inventory);
    return { ok: true, slot };
  }

  addInventory(
    account: PlayerAccount,
    itemId: number,
    qty: number,
    opts?: { rodHandlingQuality?: RodHandlingQualityLevel }
  ): boolean {
    return this.addInventoryPartial(account, itemId, qty, opts).added > 0;
  }

  trashInventoryItem(
    account: PlayerAccount,
    opts: { itemId: number; qty?: number; rodInstanceId?: string; fishInstanceId?: string }
  ): { ok: true; notice: string } | { ok: false; message: string } {
    if (
      opts.itemId === ITEM_IDS.FIST ||
      opts.itemId === ITEM_IDS.WRENCH ||
      opts.itemId === ITEM_IDS.FARMING_HOE
    ) {
      return { ok: false, message: 'Core tools cannot be discarded.' };
    }
    const def = getItemDef(opts.itemId);
    if (!def) return { ok: false, message: 'Unknown item.' };
    if (opts.fishInstanceId) {
      const idx = account.inventory.findIndex((s) => s.fishInstanceId === opts.fishInstanceId);
      if (idx < 0) return { ok: false, message: 'Fish not found in Backpack.' };
      const removed = account.inventory[idx];
      account.inventory.splice(idx, 1);
      account.inventory = sortInventorySlots(account.inventory);
      this.savePlayer(account);
      const wtLabel = removed.fishWeightGrams ? ` (${formatFishWeight(removed.fishWeightGrams)})` : '';
      return { ok: true, notice: `Released ${def.name}${wtLabel} from Backpack.` };
    }
    if (opts.rodInstanceId) {
      const idx = account.inventory.findIndex((s) => s.rodInstanceId === opts.rodInstanceId);
      if (idx < 0) return { ok: false, message: 'Item not found in Backpack.' };
      account.inventory.splice(idx, 1);
      if (
        def.wearableSlot &&
        account.equipped[def.wearableSlot] === opts.itemId &&
        !account.inventory.some((s) => s.itemId === opts.itemId && s.qty > 0)
      ) {
        delete account.equipped[def.wearableSlot];
      }
      account.inventory = sortInventorySlots(account.inventory);
      this.savePlayer(account);
      return { ok: true, notice: `Discarded ${def.name}.` };
    }
    const slotIdx = account.inventory.findIndex((s) => s.itemId === opts.itemId);
    if (slotIdx < 0) return { ok: false, message: 'Item not found in Backpack.' };
    const slot = account.inventory[slotIdx];
    const dropQty = opts.qty !== undefined ? Math.min(slot.qty, Math.max(1, Math.floor(opts.qty))) : slot.qty;
    slot.qty -= dropQty;
    if (slot.qty <= 0) {
      account.inventory.splice(slotIdx, 1);
      if (def.wearableSlot && account.equipped[def.wearableSlot] === opts.itemId) {
        delete account.equipped[def.wearableSlot];
      }
    }
    account.inventory = sortInventorySlots(account.inventory);
    this.savePlayer(account);
    return { ok: true, notice: `Cleared ${dropQty}× ${def.name} from Backpack.` };
  }

  handleDropInventoryItem(
    live: LiveWorld,
    account: PlayerAccount,
    opts: { itemId: number; qty?: number; rodInstanceId?: string; fishInstanceId?: string }
  ): { ok: true; drop: WorldDrop; notice: string } | { ok: false; message: string } {
    const playerState = live.players.get(account.id);
    if (!playerState) {
      return { ok: false, message: 'Join a world to drop items.' };
    }
    if (opts.itemId === ITEM_IDS.FIST || opts.itemId === ITEM_IDS.WRENCH) {
      return { ok: false, message: 'Core Fist and Tinker Wrench tools cannot be dropped.' };
    }
    const def = getItemDef(opts.itemId);
    if (!def || opts.itemId === ITEM_IDS.AIR) {
      return { ok: false, message: 'Cannot drop that item.' };
    }

    let slotIdx = -1;
    if (opts.fishInstanceId) {
      slotIdx = account.inventory.findIndex((s) => s.fishInstanceId === opts.fishInstanceId);
    } else if (opts.rodInstanceId) {
      slotIdx = account.inventory.findIndex((s) => s.rodInstanceId === opts.rodInstanceId);
    } else {
      slotIdx = account.inventory.findIndex((s) => s.itemId === opts.itemId && s.qty > 0);
    }
    if (slotIdx < 0) {
      return { ok: false, message: 'Selected item not found in inventory.' };
    }

    const slot = account.inventory[slotIdx];
    const dropQty =
      opts.qty !== undefined
        ? Math.min(slot.qty, Math.max(1, Math.floor(opts.qty)))
        : slot.qty;
    if (dropQty <= 0) {
      return { ok: false, message: 'Nothing to drop.' };
    }

    const removedCopy: InventorySlot = { ...slot, qty: dropQty };
    slot.qty -= dropQty;
    if (slot.qty <= 0) {
      account.inventory.splice(slotIdx, 1);
      if (
        def.wearableSlot &&
        account.equipped[def.wearableSlot] === opts.itemId &&
        !account.inventory.some((s) => s.itemId === opts.itemId && s.qty > 0)
      ) {
        delete account.equipped[def.wearableSlot];
        playerState.equipped = account.equipped;
      }
    }
    account.inventory = sortInventorySlots(account.inventory);

    // Spawn floating WorldDrop in front of the player (1 tile ahead if non-solid, otherwise at player center)
    const centerTx = Math.floor((playerState.x + PLAYER_WIDTH * 0.5) / TILE_SIZE);
    const centerTy = Math.floor((playerState.y + PLAYER_HEIGHT * 0.5) / TILE_SIZE);
    const facingDir = playerState.facing === -1 ? -1 : 1;
    const candidateTx = centerTx + facingDir;
    let dropX = playerState.x + PLAYER_WIDTH * 0.5 + facingDir * 28;
    const dropY = playerState.y + PLAYER_HEIGHT * 0.5 - 4;

    if (inBoundsWorld(live.state, candidateTx, centerTy)) {
      const fgAtCandidate = live.state.fg[tileIndexIn(live.state, candidateTx, centerTy)];
      const fgDef = getItemDef(fgAtCandidate);
      if (fgDef?.collision !== 'solid') {
        dropX = (candidateTx + 0.5) * TILE_SIZE;
      } else {
        dropX = (centerTx + 0.5) * TILE_SIZE;
      }
    } else {
      dropX = (centerTx + 0.5) * TILE_SIZE;
    }

    const now = Date.now();
    const drop: WorldDrop = {
      id: `drop_${now}_${Math.random().toString(36).slice(2, 8)}`,
      itemId: removedCopy.itemId,
      qty: dropQty,
      x: dropX,
      y: dropY,
      droppedByPlayerId: account.id,
      pickupUnlockAt: now + 3000,
      ...(removedCopy.durability !== undefined ? { durability: removedCopy.durability } : {}),
      ...(removedCopy.maxDurability !== undefined ? { maxDurability: removedCopy.maxDurability } : {}),
      ...(removedCopy.rodInstanceId ? { rodInstanceId: removedCopy.rodInstanceId } : {}),
      ...(removedCopy.rodUpgradeLevel ? { rodUpgradeLevel: removedCopy.rodUpgradeLevel } : {}),
      ...(removedCopy.rodHandlingQuality ? { rodHandlingQuality: removedCopy.rodHandlingQuality } : {}),
      ...(removedCopy.rodStats ? { rodStats: { ...removedCopy.rodStats } } : {}),
      ...(removedCopy.fishInstanceId ? { fishInstanceId: removedCopy.fishInstanceId } : {}),
      ...(removedCopy.fishWeightGrams !== undefined ? { fishWeightGrams: removedCopy.fishWeightGrams } : {}),
      ...(removedCopy.fishSizeTier ? { fishSizeTier: removedCopy.fishSizeTier } : {}),
      ...(removedCopy.caughtDepth !== undefined ? { caughtDepth: removedCopy.caughtDepth } : {}),
      ...(removedCopy.fishGemValue !== undefined ? { fishGemValue: removedCopy.fishGemValue } : {}),
    };

    live.drops.set(drop.id, drop);
    live.dirty = true;
    this.scheduleWorldSave(live);
    this.savePlayer(account);

    const wtSuffix = removedCopy.fishWeightGrams
      ? ` (${formatFishWeight(removedCopy.fishWeightGrams)})`
      : '';
    return {
      ok: true,
      drop,
      notice: `Dropped ${dropQty}× ${def.name}${wtSuffix} into the world.`,
    };
  }

  consumeInventory(account: PlayerAccount, itemId: number, qty: number): boolean {
    const def = getItemDef(itemId);
    if ((def?.maxDurability || def?.toolKind === 'rod' || isFishItem(itemId)) && qty >= 1) {
      let removed = 0;
      const kept: InventorySlot[] = [];
      for (const s of account.inventory) {
        if (s.itemId === itemId && removed < qty) {
          removed += 1;
        } else {
          kept.push(s);
        }
      }
      if (removed < qty) return false;
      account.inventory = sortInventorySlots(kept);
      return true;
    }
    const slot = account.inventory.find((s) => s.itemId === itemId);
    if (!slot || slot.qty < qty) return false;
    slot.qty -= qty;
    if (slot.qty <= 0 && itemId !== ITEM_IDS.FIST && itemId !== ITEM_IDS.WRENCH) {
      account.inventory = sortInventorySlots(account.inventory.filter((s) => s !== slot));
    }
    return true;
  }

  public tryAwardCoreToken(
    live: LiveWorld,
    account: PlayerAccount,
    source: CoreTokenSource,
    rng: () => number = Math.random
  ): boolean {
    // Core Tokens are strictly relative to the World and only earned by the World Owner inside their owned world
    if (!live.state.worldLock || live.state.worldLock.ownerId !== account.id) return false;
    if (!live.players.has(account.id)) return false;
    const chance = getCoreTokenSpawnChance(source);
    if (rng() < chance) {
      // Strictly +1 Core Token per proc, transferred directly to WorldCore storage (no capacity limit)
      live.state.coreTokens = Math.max(0, Math.floor(Number(live.state.coreTokens ?? 0))) + 1;
      return true;
    }
    return false;
  }

  private awardWorldXp(
    live: LiveWorld,
    account: PlayerAccount,
    gained: number
  ): { worldXp: number; worldLevel: number; coreTokens: number; leveledUp: boolean } | null {
    if (gained <= 0) return null;
    // World only gains XP from its owner's actions while the owner is actively inside the world
    if (!live.state.worldLock || live.state.worldLock.ownerId !== account.id) return null;
    if (!live.players.has(account.id)) return null;
    const next = addWorldXp(live.state.worldLevel ?? 1, live.state.worldXp ?? 0, gained);
    live.state.worldLevel = next.level;
    live.state.worldXp = next.xp;
    const coreTokens = Math.max(0, Math.floor(Number(live.state.coreTokens ?? 0)));
    return { worldXp: next.xp, worldLevel: next.level, coreTokens, leveledUp: next.leveledUp };
  }

  handlePunchTile(
    live: LiveWorld,
    account: PlayerAccount,
    tx: number,
    ty: number,
    toolItemId?: number,
    adminEdit = false
  ):
    | { ok: false; reason?: string }
    | {
        ok: true;
        broken: boolean;
        layer: 'fg' | 'bg' | 'plant' | 'fluid';
        hits: number;
        maxHits: number;
        drops: WorldDrop[];
        xpGained: number;
        gemsGained: number;
        worldXpUpdate?: { worldXp: number; worldLevel: number; coreTokens: number; leveledUp: boolean } | null;
        riftProgressUpdate?: {
          riftTier: number;
          riftOresMined: number;
          riftOreQuota: number;
          riftTotalOres: number;
          riftCompleted: boolean;
        } | null;
        notice?: string;
      } {
    const effectiveAdminEdit = account.role === 'admin' && Boolean(adminEdit);
    const now = Date.now();
    const prevPunch = this.lastPunchAt.get(account.id) ?? 0;
    const breakSpeedBuff = this.getBuffBonusPct(account, 'break_speed');
    const baseCooldown = effectiveAdminEdit
      ? 65
      : Math.max(50, this.gameConfig.mechanics.punchCooldownMs - 35);
    const punchCooldown = breakSpeedBuff > 0 ? Math.max(45, Math.round(baseCooldown * 0.72)) : baseCooldown;
    if (now - prevPunch < punchCooldown) {
      return { ok: false };
    }
    this.lastPunchAt.set(account.id, now);

    const playerState = live.players.get(account.id);
    if (!playerState) return { ok: false };

    const reach = effectiveAdminEdit
      ? Math.max(12, this.gameConfig.mechanics.reachTiles)
      : this.gameConfig.mechanics.reachTiles;
    const check = canBreakTile(
      live.state,
      { id: account.id, x: playerState.x, y: playerState.y, adminWorldEdit: effectiveAdminEdit },
      tx,
      ty,
      reach
    );
    if (!check.ok || !check.layer) {
      return { ok: false, reason: check.reason };
    }

    const key = `${tx},${ty}`;
    const idx = tileIndexIn(live.state, tx, ty);

    // Fluid scooping / draining with Fist
    if (check.layer === 'fluid') {
      ensureFluidArrays(live.state);
      live.state.fluidType![idx] = 0;
      live.state.fluidLevel![idx] = 0;
      live.state.revision += 1;
      this.enqueueFluidNeighbors(live, tx, ty);
      this.scheduleWorldSave(live);
      return {
        ok: true,
        broken: true,
        layer: 'fluid',
        hits: 1,
        maxHits: 1,
        drops: [],
        xpGained: 0,
        gemsGained: 0,
      };
    }

    // Active Pickaxe tool power & luck
    let toolPower = 1;
    let pickaxeBonusChance = 0;
    let usedPickaxeSlot: InventorySlot | undefined;
    if (toolItemId && !effectiveAdminEdit) {
      const candidate = account.inventory.find(
        (s) => s.itemId === toolItemId && s.qty >= 1 && (s.durability ?? 1) > 0
      );
      const tDef = candidate ? getItemDef(candidate.itemId) : undefined;
      if (candidate && tDef?.toolKind === 'pickaxe') {
        usedPickaxeSlot = candidate;
        toolPower = tDef.toolPower ?? 2;
        if (tDef.id === ITEM_IDS.COOPER_PICKAXE) pickaxeBonusChance = 0.08;
        if (tDef.id === ITEM_IDS.IRON_PICKAXE) pickaxeBonusChance = 0.15;
        if (tDef.id === ITEM_IDS.TITANIUM_PICKAXE) pickaxeBonusChance = 0.22;
        if (tDef.id === ITEM_IDS.CRSTALIC_PICKAXE) pickaxeBonusChance = 0.30;
        if (tDef.id === ITEM_IDS.UNIVERSIUM_PICKAXE) pickaxeBonusChance = 0.45;
      }
    }
    const luckPct = this.getBuffBonusPct(account, 'luck');
    const bonusMultiplier = 1 + luckPct / 100 + pickaxeBonusChance;

    let maxHits = 3;
    let targetDef = getEffectiveItemDef(ITEM_IDS.GP_DIRT, this.gameConfig);
    if (check.layer === 'plant') {
      const plant = live.state.plants[key];
      const growth = getPlantGrowthState(plant, now);
      maxHits = effectiveAdminEdit ? 1 : growth.stage === 'mature' ? 1 : 2;
      targetDef = getEffectiveItemDef(plant.seedId, this.gameConfig);
    } else if (check.layer === 'fg') {
      const engine = live.state.matteragenEngines?.[key];
      if (engine && engine.isReady && !effectiveAdminEdit) {
        const storedDrops = Array.isArray(engine.storedDrops) ? engine.storedDrops : [];
        const spawnedEngineDrops: WorldDrop[] = [];
        let totalBlocksDropped = 0;
        const centerX = tx * TILE_SIZE + TILE_SIZE * 0.5;
        const centerY = ty * TILE_SIZE + TILE_SIZE * 0.5;
        const validDrops = storedDrops.filter((d) => d && d.itemId > 0 && d.count > 0);
        for (let i = 0; i < validDrops.length; i++) {
          const drop = validDrops[i];
          totalBlocksDropped += drop.count;
          const createdDrop = this.createDrop(live, drop.itemId, drop.count, tx, ty, i);
          if (validDrops.length === 1) {
            createdDrop.x = centerX;
            createdDrop.y = centerY;
          } else {
            const spreadOffset = (i - (validDrops.length - 1) * 0.5) * 8;
            createdDrop.x = Math.max(
              tx * TILE_SIZE + 10,
              Math.min((tx + 1) * TILE_SIZE - 10, Math.round(centerX + spreadOffset))
            );
            createdDrop.y = centerY;
          }
          spawnedEngineDrops.push(createdDrop);
        }
        const engLevel = Math.max(1, engine.level || 1);
        const branchTier: 1 | 2 | 3 | 4 | 5 =
          engine.typeId === ITEM_IDS.MATTERAGEN_COSMIC
            ? 5
            : engine.typeId === ITEM_IDS.MATTERAGEN_ARCANE
              ? 4
              : engine.typeId === ITEM_IDS.MATTERAGEN_LUMINESCENT
                ? 3
                : engine.typeId === ITEM_IDS.MATTERAGEN_GEOMINERAL
                  ? 2
                  : 1;
        const xpGain = 15 * engLevel;

        const leveled = addXp(account.level, account.xp, xpGain);
        account.level = leveled.level;
        account.xp = leveled.xp;
        playerState.level = account.level;

        const farmMasteryGain = Math.max(6, branchTier * 8);
        const mRes = addMasteryXp(
          account.farmablockMasteryLevel,
          account.farmablockMasteryXp,
          farmMasteryGain,
          'farmablock'
        );
        account.farmablockMasteryLevel = mRes.level;
        account.farmablockMasteryXp = mRes.xp;

        const tokenEarned = this.tryAwardCoreToken(live, account, {
          kind: 'matteragen_harvest',
          branchTier,
          level: engLevel,
        });
        const worldXpUpdate = this.awardWorldXp(live, account, 10 * engLevel);

        engine.isReady = false;
        engine.status = 'idle';
        engine.active = false;
        engine.reservedPowerMilliUnits = 0;
        engine.cycleStartedAtMs = undefined;
        engine.storedDrops = [];
        engine.lastHarvestMs = now;
        live.damage.delete(key);
        live.state.revision += 1;
        live.dirty = true;
        this.saveWorld(live);
        this.savePlayer(account);
        const eDef = getItemDef(engine.typeId);
        return {
          ok: true,
          broken: false,
          layer: 'fg',
          hits: 0,
          maxHits: 1,
          drops: spawnedEngineDrops,
          xpGained: xpGain,
          gemsGained: 0,
          worldXpUpdate,
          notice: `Harvested ${totalBlocksDropped} blocks from ${eDef?.name ?? 'Generator'}${tokenEarned ? ' (+1 Core Token!)' : ''}! Unit returned to IDLE.`,
        };
      }
      const atm = live.state.atmMachines?.[key];
      if (atm && atm.isReady && !effectiveAdminEdit) {
        const stored = Math.max(5, Math.min(125, Math.round(atm.storedGems || 0)));
        const atmGemDrops = this.spawnSortedGemDrops(live, stored, tx, ty, 'atm');

        const leveled = addXp(account.level, account.xp, 12);
        account.level = leveled.level;
        account.xp = leveled.xp;
        playerState.level = account.level;
        const tokenEarned = this.tryAwardCoreToken(live, account, { kind: 'atm_harvest' });
        const worldXpUpdate = this.awardWorldXp(live, account, 8);

        atm.isReady = false;
        atm.status = 'idle';
        atm.active = false;
        atm.reservedPowerMilliUnits = 0;
        atm.cycleStartedAtMs = undefined;
        atm.storedGems = 0;
        atm.lastHarvestMs = now;
        atm.intervalMs = rollAtmIntervalMs();
        live.damage.delete(key);
        live.state.revision += 1;
        live.dirty = true;
        this.saveWorld(live);
        this.savePlayer(account);
        return {
          ok: true,
          broken: false,
          layer: 'fg',
          hits: 0,
          maxHits: 1,
          drops: atmGemDrops,
          xpGained: 12,
          gemsGained: stored,
          worldXpUpdate,
          notice: `Collected ${stored} Gems from ATM Machine${tokenEarned ? ' (+1 Core Token transferred to Homeworld Core!)' : ''}! ATM returned to IDLE.`,
        };
      }
      targetDef = getEffectiveItemDef(live.state.fg[idx], this.gameConfig);
      maxHits = effectiveAdminEdit ? 1 : Math.max(1, targetDef?.hardness ?? 3);
    } else {
      targetDef = getEffectiveItemDef(live.state.bg[idx], this.gameConfig);
      maxHits = effectiveAdminEdit ? 1 : Math.max(1, targetDef?.hardness ?? 2);
    }

    const hitDamage = effectiveAdminEdit
      ? 1
      : check.layer === 'plant'
        ? 1
        : toolPower + (breakSpeedBuff > 0 && Math.random() < 0.3 ? 1 : 0);

    const existing = live.damage.get(key);
    const hits =
      existing && existing.layer === check.layer && now - existing.lastHitAt < 4000
        ? existing.hits + hitDamage
        : hitDamage;

    if (hits < maxHits) {
      live.damage.set(key, { hits, lastHitAt: now, layer: check.layer });
      return {
        ok: true,
        broken: false,
        layer: check.layer,
        hits: Math.min(maxHits, hits),
        maxHits,
        drops: [],
        xpGained: 0,
        gemsGained: 0,
      };
    }

    // Tile broken!
    live.damage.delete(key);
    live.state.revision += 1;
    const spawnedDrops: WorldDrop[] = [];
    let xpGained = targetDef?.xpValue ?? 1;
    let gemsGained = 0;
    let notice: string | undefined;
    const isMineShaft = live.state.worldKind === 'mine_shaft' || live.state.worldKind === 'rift';
    const suppressDrops = false;
    let riftProgressUpdate: {
      riftTier: number;
      riftOresMined: number;
      riftOreQuota: number;
      riftTotalOres: number;
      riftCompleted: boolean;
    } | null = null;

    let tokenSource: CoreTokenSource = { kind: 'block_break' };
    if (check.layer === 'plant') {
      const plant = live.state.plants[key];
      const growth = getPlantGrowthState(plant, now);
      delete live.state.plants[key];
      if (live.state.seedPots?.[key]) {
        live.state.seedPots[key].hasPlant = false;
      }
      if (!suppressDrops) {
        if (growth.stage === 'mature' && targetDef?.producesTileId) {
          account.stats.treesHarvested = (account.stats.treesHarvested ?? 0) + 1;
          if (isCropSeed(plant.seedId)) {
            const cropIdx = CROP_SPECS.findIndex((c) => c.seedId === plant.seedId);
            const cropTier = Math.max(1, Math.min(20, cropIdx >= 0 ? cropIdx + 1 : 1));
            tokenSource = { kind: 'soil_crop', tier: cropTier };
            // Harvesting a mature Crop plant does NOT drop items directly — instead it spawns the relative Crop Block in place!
            live.state.fg[idx] = targetDef.producesTileId;
            xpGained = targetDef.xpValue ?? 4;
            gemsGained = 0;
            const blockDef = getItemDef(targetDef.producesTileId);
            notice = `${blockDef?.name ?? 'Crop Block'} ripened! Mine it to harvest fresh crops.`;
          } else {
            const producedDef = getEffectiveItemDef(targetDef.producesTileId, this.gameConfig);
            const farmTier = (targetDef.farmableTier ?? producedDef?.farmableTier ?? 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
            tokenSource = { kind: 'farmable_harvest', tier: farmTier };
            for (const reward of rollTreeHarvestRewards(plant.seedId, targetDef, luckPct)) {
              spawnedDrops.push(this.createDrop(live, reward.itemId, reward.qty, tx, ty, spawnedDrops.length));
            }
            if (!isMineShaft) {
              gemsGained =
                farmTier > 0
                  ? farmTier * 3 + Math.floor(Math.random() * (farmTier * 2 + 3))
                  : 2 + Math.floor(Math.random() * 4);
            }
            xpGained += 4;
          }
        } else {
          spawnedDrops.push(this.createDrop(live, plant.seedId, 1, tx, ty, spawnedDrops.length));
        }
      }
    } else if (check.layer === 'fg') {
      const prevFg = live.state.fg[idx];
      if (isCropBlock(prevFg)) {
        const cropIdx = CROP_SPECS.findIndex((c) => c.blockId === prevFg);
        const cropTier = Math.max(1, Math.min(20, cropIdx >= 0 ? cropIdx + 1 : 1));
        tokenSource = { kind: 'soil_crop', tier: cropTier };
      } else if (targetDef?.farmableTier) {
        tokenSource = { kind: 'farmable_harvest', tier: targetDef.farmableTier };
      }
      live.state.fg[idx] = ITEM_IDS.AIR;
      if (live.state.fluidType && live.state.fluidLevel) {
        live.state.fluidType[idx] = 0;
        live.state.fluidLevel[idx] = 0;
      }
      if (!suppressDrops) {
        account.stats.blocksBroken = (account.stats.blocksBroken ?? 0) + 1;
      }

      if (isRiftOreChunk(prevFg)) {
        if (!suppressDrops) {
          account.stats.oresMined = (account.stats.oresMined ?? 0) + 1;
        }
        if (live.state.worldKind === 'rift') {
          live.state.riftOresMined = (live.state.riftOresMined ?? 0) + 1;
          let remainingOreChunks = 0;
          for (let i = 0; i < live.state.fg.length; i++) {
            if (isRiftOreChunk(live.state.fg[i])) {
              remainingOreChunks += 1;
              if (remainingOreChunks > 0) break;
            }
          }
          const quota = Math.max(1, live.state.riftOreQuota ?? 1);
          const totalOres = Math.max(quota, live.state.riftTotalOres ?? quota);
          const rTier = live.state.riftTier ?? 1;
          if (!live.state.riftCompleted && (live.state.riftOresMined >= quota || remainingOreChunks === 0)) {
            live.state.riftCompleted = true;
            account.riftCompletions = account.riftCompletions ?? {};
            account.riftCompletions[rTier] = (account.riftCompletions[rTier] ?? 0) + 1;
            notice = `T-${rTier} Rift Completed! (${account.riftCompletions[rTier]} total T-${rTier} completions)`;
          }
          riftProgressUpdate = {
            riftTier: rTier,
            riftOresMined: live.state.riftOresMined,
            riftOreQuota: quota,
            riftTotalOres: totalOres,
            riftCompleted: Boolean(live.state.riftCompleted),
          };
        }
      }

      if (getShareLockSpec(prevFg) && live.state.shareLocks) {
        delete live.state.shareLocks[key];
      }
      if (prevFg === ITEM_IDS.VENDING_MACHINE && live.state.vendingMachines) {
        delete live.state.vendingMachines[key];
      }
      if (prevFg === ITEM_IDS.STONE_FURNACE && live.state.furnaces) {
        delete live.state.furnaces[key];
      }
      if (prevFg === ITEM_IDS.ORE_CRUSHER && live.state.oreCrushers) {
        delete live.state.oreCrushers[key];
      }
      if (getItemDef(prevFg)?.key.includes('sign') && live.state.signs) {
        delete live.state.signs[key];
      }
      if (isDoorBlock(prevFg) && live.state.doorLinks) {
        delete live.state.doorLinks[key];
      }
      if (live.state.matteragenEngines?.[key]) {
        const brokenEng = live.state.matteragenEngines[key];
        const hadUpgrades =
          (brokenEng.cycleEfficiencyLevel ?? brokenEng.level ?? 1) > 1 ||
          (brokenEng.energeticEfficiencyLevel ?? 1) > 1 ||
          (brokenEng.resourcefulYieldLevel ?? 1) > 1;
        delete live.state.matteragenEngines[key];
        if (hadUpgrades) {
          notice = 'Matteragen broken — instance upgrades were reset and returned as a base Lv.1 unit.';
        }
      }
      if (live.state.atmMachines?.[key]) {
        delete live.state.atmMachines[key];
      }
      if (prevFg === ITEM_IDS.SEED_POT && live.state.seedPots) {
        delete live.state.seedPots[key];
      }
      if (prevFg === ITEM_IDS.DISPLAY_BLOCK && live.state.displayBlocks) {
        delete live.state.displayBlocks[key];
      }
      if (prevFg === ITEM_IDS.MANNEQUIN && live.state.mannequinBlocks) {
        delete live.state.mannequinBlocks[key];
      }

      this.enqueueFluidNeighbors(live, tx, ty);

      if (prevFg === ITEM_IDS.STARTER_LOOTBOX) {
        if (!account.hasClaimedStarterLootbox) {
          account.hasClaimedStarterLootbox = true;
          if (!account.inventory.some((s) => s.itemId === ITEM_IDS.FARMING_HOE && s.qty >= 1)) {
            this.addInventory(account, ITEM_IDS.FARMING_HOE, 1);
          }
          this.addInventory(account, ITEM_IDS.GP_DIRT, 25);
          this.addInventory(account, ITEM_IDS.CROP_SEED_RADISH, 3);
          notice =
            'Starter Supply Lootbox opened! Claimed 1× Farming Hoe, 25× Dirt Block & 3× Radish Seed.';
        } else {
          notice = 'Starter Supply Lootbox was already claimed on your account.';
        }
      } else if (prevFg === ITEM_IDS.RIFT_STONE) {
        // Rift Stone is a dropless breakable filler block (no drops, no gems, no XP)
        xpGained = 0;
        gemsGained = 0;
      } else if (!suppressDrops && targetDef?.drops) {
        const homeworldFertilityBonusPct =
          isCropBlock(prevFg) && isHomeworldV2(live.state)
            ? getFertilityLevelSpec(live.state.fertilityLevel ?? 1).bonusHarvestYieldPct
            : 0;
        for (const d of targetDef.drops) {
          const dropDef = getItemDef(d.itemId);
          if (dropDef?.category === 'seed' && !isFarmableSeed(d.itemId) && !isCropSeed(d.itemId)) continue;
          const effChance = isCropBlock(prevFg) ? d.chance : Math.min(1, d.chance * bonusMultiplier);
          if (Math.random() <= effChance) {
            let qty = d.minQty + Math.floor(Math.random() * (d.maxQty - d.minQty + 1));
            if (
              homeworldFertilityBonusPct > 0 &&
              dropDef?.category !== 'seed' &&
              Math.random() * 100 < homeworldFertilityBonusPct
            ) {
              qty += 1;
            }
            if (!isCropBlock(prevFg) && isMineShaft && pickaxeBonusChance > 0 && Math.random() < pickaxeBonusChance) {
              qty += 1;
            }
            if (qty > 0) {
              spawnedDrops.push(this.createDrop(live, d.itemId, qty, tx, ty, spawnedDrops.length));
            }
          }
        }
      }
      const isFarmableBlock = targetDef?.category === 'farmable' || Boolean(targetDef?.farmableTier);
      const farmSpec = getFarmableSpec(prevFg);
      const effectiveGemChance = isFarmableBlock
        ? Math.max(0.92, this.gameConfig.mechanics.globalGemDropChance)
        : this.gameConfig.mechanics.globalGemDropChance;
      if (!suppressDrops && !isMineShaft && targetDef && targetDef.gemValue > 0 && Math.random() <= effectiveGemChance) {
        if (farmSpec) {
          const minGems = Math.max(1, farmSpec.minGemDrop);
          const maxGems = Math.max(minGems, farmSpec.maxGemDrop);
          gemsGained = minGems + Math.floor(Math.random() * (maxGems - minGems + 1));
        } else if (isFarmableBlock) {
          const minGems = Math.max(2, Math.ceil(targetDef.gemValue * 0.45));
          const span = Math.max(1, targetDef.gemValue - minGems + 1);
          gemsGained = minGems + Math.floor(Math.random() * span);
        } else {
          gemsGained = 1 + Math.floor(Math.random() * targetDef.gemValue);
        }
      }

      // Decrement Pickaxe durability on foreground break
      if (usedPickaxeSlot && typeof usedPickaxeSlot.durability === 'number') {
        usedPickaxeSlot.durability = Math.max(0, usedPickaxeSlot.durability - 1);
        if (usedPickaxeSlot.durability === 0) {
          const pName = getItemDef(usedPickaxeSlot.itemId)?.name ?? 'Pickaxe';
          notice = `${pName} reached 0 durability! Repair it at any Stone Furnace.`;
        }
      }
    } else {
      const prevBg = live.state.bg[idx];
      if (isDoorBlock(prevBg) && live.state.doorLinks) {
        delete live.state.doorLinks[key];
      }
      if (prevBg === ITEM_IDS.VAULTBOX && live.state.vaultboxes?.[key]) {
        delete live.state.vaultboxes[key];
      }
      if (prevBg === ITEM_IDS.GUESTBOOK && live.state.guestbooks?.[key]) {
        delete live.state.guestbooks[key];
      }
      if (prevBg === ITEM_IDS.FISH_ARCHIVE && live.state.fishArchives?.[key]) {
        delete live.state.fishArchives[key];
      }
      if (prevBg === ITEM_IDS.MANNEQUIN && live.state.mannequinBlocks?.[key]) {
        delete live.state.mannequinBlocks[key];
      }
      live.state.bg[idx] = ITEM_IDS.BG_SKY;
      if (!suppressDrops) {
        account.stats.blocksBroken = (account.stats.blocksBroken ?? 0) + 1;
        if (targetDef?.drops) {
          for (const d of targetDef.drops) {
            if (Math.random() <= Math.min(1, d.chance * (1 + luckPct / 100))) {
              const qty = d.minQty + Math.floor(Math.random() * (d.maxQty - d.minQty + 1));
              if (qty > 0) {
                spawnedDrops.push(this.createDrop(live, d.itemId, qty, tx, ty, spawnedDrops.length));
              }
            }
          }
        }
        if (
          !isMineShaft &&
          targetDef &&
          targetDef.gemValue > 0 &&
          Math.random() <= this.gameConfig.mechanics.globalGemDropChance * 0.5
        ) {
          gemsGained = 1 + Math.floor(Math.random() * targetDef.gemValue);
        }
      }
    }

    if (gemsGained > 0) {
      const gemDrops = this.spawnSortedGemDrops(live, gemsGained, tx, ty, 'blk');
      spawnedDrops.push(...gemDrops);
    }

    const leveled = addXp(account.level, account.xp, xpGained);
    account.level = leveled.level;
    account.xp = leveled.xp;
    playerState.level = account.level;

    // Grant Crop Mastery or Farmablock Mastery XP
    if (!suppressDrops) {
      if (tokenSource.kind === 'soil_crop') {
        const cropMasteryGain = Math.max(4, tokenSource.tier * 6);
        const mRes = addMasteryXp(account.cropMasteryLevel, account.cropMasteryXp, cropMasteryGain, 'crop');
        account.cropMasteryLevel = mRes.level;
        account.cropMasteryXp = mRes.xp;
        if (mRes.leveledUp) {
          notice = notice
            ? `${notice} Crop Mastery Lv.${mRes.level}!`
            : `Crop Mastery reached Lv.${mRes.level}!`;
        }
      } else if (tokenSource.kind === 'farmable_harvest') {
        const farmMasteryGain = Math.max(4, tokenSource.tier * 5);
        const mRes = addMasteryXp(
          account.farmablockMasteryLevel,
          account.farmablockMasteryXp,
          farmMasteryGain,
          'farmablock'
        );
        account.farmablockMasteryLevel = mRes.level;
        account.farmablockMasteryXp = mRes.xp;
        if (mRes.leveledUp) {
          notice = notice
            ? `${notice} Farmablock Mastery Lv.${mRes.level}!`
            : `Farmablock Mastery reached Lv.${mRes.level}!`;
        }
      }
      const tokenEarned = this.tryAwardCoreToken(live, account, tokenSource);
      if (tokenEarned) {
        notice = notice
          ? `${notice} (+1 Core Token transferred to WorldCore!)`
          : '+1 Core Token earned and stored in WorldCore!';
      }
    }
    const worldXpGain = suppressDrops ? 0 : (targetDef?.worldXpValue ?? Math.max(1, xpGained));
    const worldXpUpdate = this.awardWorldXp(live, account, worldXpGain);

    this.scheduleWorldSave(live);
    this.savePlayer(account);

    return {
      ok: true,
      broken: true,
      layer: check.layer,
      hits: maxHits,
      maxHits,
      drops: spawnedDrops,
      xpGained,
      gemsGained: 0,
      worldXpUpdate,
      riftProgressUpdate,
      notice,
    };
  }

  handlePlowTile(
    live: LiveWorld,
    account: PlayerAccount,
    tx: number,
    ty: number,
    adminEdit = false
  ):
    | {
        ok: true;
        worldXpUpdate?: { worldXp: number; worldLevel: number; coreTokens: number; leveledUp: boolean } | null;
        notice?: string;
      }
    | { ok: false; reason?: string } {
    const effectiveAdminEdit = account.role === 'admin' && Boolean(adminEdit);
    const playerState = live.players.get(account.id);
    if (!playerState) return { ok: false };

    if (!effectiveAdminEdit) {
      const hasHoe = account.inventory.some((s) => s.itemId === ITEM_IDS.FARMING_HOE && s.qty >= 1);
      if (!hasHoe) {
        return { ok: false, reason: 'You need a Farming Hoe to plow Dirt Soil.' };
      }
    }

    const reach = effectiveAdminEdit
      ? Math.max(12, this.gameConfig.mechanics.reachTiles)
      : this.gameConfig.mechanics.reachTiles;
    const check = canPlowTile(
      live.state,
      { id: account.id, x: playerState.x, y: playerState.y, adminWorldEdit: effectiveAdminEdit },
      tx,
      ty,
      reach
    );
    if (!check.ok) {
      return { ok: false, reason: check.reason };
    }

    const idx = tileIndexIn(live.state, tx, ty);
    live.state.fg[idx] = ITEM_IDS.PLOWED_DIRT_SOIL;
    live.state.revision += 1;

    const leveled = addXp(account.level, account.xp, 1);
    account.level = leveled.level;
    account.xp = leveled.xp;
    playerState.level = account.level;
    const tokenEarned = this.tryAwardCoreToken(live, account, { kind: 'plow_soil' });
    const worldXpUpdate = this.awardWorldXp(live, account, 1);

    this.scheduleWorldSave(live);
    this.savePlayer(account);
    return {
      ok: true,
      worldXpUpdate,
      notice: tokenEarned ? '+1 Core Token earned and stored in WorldCore!' : undefined,
    };
  }

  private compactVaultboxSlots(slots?: (VaultboxSlot | null)[]): (VaultboxSlot | null)[] {
    const expanded: VaultboxSlot[] = [];
    for (const s of slots ?? []) {
      if (!s || s.qty <= 0) continue;
      if (isFishItem(s.itemId) || s.fishInstanceId) {
        const count = Math.max(1, Math.min(VAULTBOX_SLOT_COUNT, Math.floor(s.qty || 1)));
        const speciesDef = this.gameConfig.fishing.system.depths
          .flatMap((d) => d.species)
          .find((sp) => sp.itemId === s.itemId);
        const defaultWeight = speciesDef
          ? Math.round((speciesDef.minWeightGrams + speciesDef.maxWeightGrams) / 2)
          : 500;
        const wt = Math.max(1, Math.round(s.fishWeightGrams ?? defaultWeight));
        for (let i = 0; i < count; i++) {
          if (expanded.length >= VAULTBOX_SLOT_COUNT) break;
          expanded.push({
            itemId: s.itemId,
            qty: 1,
            fishInstanceId: i === 0 && s.fishInstanceId ? s.fishInstanceId : crypto.randomUUID(),
            fishWeightGrams: wt,
            fishSizeTier: s.fishSizeTier ?? 'medium',
            caughtDepth: s.caughtDepth ?? speciesDef?.depth ?? 1,
            fishGemValue: getIndividualFishGemValue(
              s.itemId,
              wt,
              s.fishGemValue,
              this.gameConfig.fishing.system
            ),
          });
        }
      } else {
        expanded.push(s);
      }
    }
    const compacted: (VaultboxSlot | null)[] = expanded.slice(0, VAULTBOX_SLOT_COUNT);
    while (compacted.length < VAULTBOX_SLOT_COUNT) {
      compacted.push(null);
    }
    return compacted;
  }

  private playerHasFarmingHoeAnywhere(account: PlayerAccount): boolean {
    if (account.inventory.some((s) => s.itemId === ITEM_IDS.FARMING_HOE && s.qty >= 1)) {
      return true;
    }
    for (const live of this.worlds.values()) {
      for (const vb of Object.values(live.state.vaultboxes ?? {})) {
        const effectiveOwnerId = live.state.worldLock?.ownerId ?? vb.ownerId;
        if (effectiveOwnerId === account.id && vb.slots.some((s) => s?.itemId === ITEM_IDS.FARMING_HOE && s.qty >= 1)) {
          return true;
        }
      }
    }
    return false;
  }

  handleVendorAction(
    account: PlayerAccount,
    opts: Parameters<typeof handleVendorActionService>[2]
  ): ReturnType<typeof handleVendorActionService> {
    return handleVendorActionService(this.serviceCtx, account, opts);
  }

  private createDrop(
    live: LiveWorld,
    itemId: number,
    qty: number,
    tx: number,
    ty: number,
    slotIndex = 0
  ): WorldDrop {
    const maxStack = Math.max(1, getItemDef(itemId)?.stackLimit ?? 99);
    const originX = tx * TILE_SIZE + TILE_SIZE * 0.5;
    const originY = ty * TILE_SIZE + TILE_SIZE * 0.5;
    let remaining = Math.max(1, Math.floor(qty));
    let firstDrop: WorldDrop | undefined;
    let existingInTileCount = 0;
    // Merge identical item drops strictly within their exact tile of origin (tx, ty).
    for (const existing of live.drops.values()) {
      const existingTx = Math.floor(existing.x / TILE_SIZE);
      const existingTy = Math.floor(existing.y / TILE_SIZE);
      if (existingTx !== tx || existingTy !== ty) continue;
      existingInTileCount += 1;
      if (existing.isGem || existing.itemId !== itemId) continue;
      const room = Math.max(0, maxStack - existing.qty);
      if (room <= 0) continue;
      const added = Math.min(room, remaining);
      existing.qty += added;
      remaining -= added;
      firstDrop ??= existing;
      if (remaining <= 0) return firstDrop;
    }
    // Keep any overflow-split drop offsets clamped cleanly inside the origin tile [tx*TILE_SIZE, (tx+1)*TILE_SIZE)
    const offsets: ReadonlyArray<readonly [number, number]> = [
      [0, 0],
      [-9, -5],
      [9, -5],
      [-8, 8],
      [8, 8],
      [0, -9],
      [-10, 2],
      [10, 2],
      [-5, 10],
      [5, -9],
    ];
    let created = 0;
    const baseSlot = Math.max(slotIndex, existingInTileCount);
    const minTileX = tx * TILE_SIZE + 8;
    const maxTileX = (tx + 1) * TILE_SIZE - 8;
    const minTileY = ty * TILE_SIZE + 8;
    const maxTileY = (ty + 1) * TILE_SIZE - 8;
    while (remaining > 0) {
      const [ox, oy] = offsets[(baseSlot + created) % offsets.length];
      const stackQty = Math.min(maxStack, remaining);
      const clampedX = Math.max(minTileX, Math.min(maxTileX, originX + ox + (created > 0 ? created * 2 : 0)));
      const clampedY = Math.max(minTileY, Math.min(maxTileY, originY + oy));
      const drop: WorldDrop = {
        id: `drp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        itemId,
        qty: stackQty,
        x: clampedX,
        y: clampedY,
      };
      live.drops.set(drop.id, drop);
      firstDrop ??= drop;
      remaining -= stackQty;
      created += 1;
    }
    return firstDrop!;
  }

  /**
   * Automatically decomposes totalGems into exact denomination drops (100, 50, 10, 5, 1)
   * and spawns each gem at a randomized coordinate within its exact origin tile (tx, ty).
   */
  public spawnSortedGemDrops(
    live: LiveWorld,
    totalGems: number,
    tx: number,
    ty: number,
    tag = 'gem'
  ): WorldDrop[] {
    const denoms = decomposeGemValue(totalGems);
    if (denoms.length === 0) return [];

    const spawned: WorldDrop[] = [];
    const batchPositions: Array<{ x: number; y: number }> = [];

    for (let i = 0; i < denoms.length; i++) {
      const denom = denoms[i];
      const pos = rollGemDropPositionInTile(tx, ty, batchPositions);
      batchPositions.push(pos);
      const gemDrop: WorldDrop = {
        id: `gem_${Date.now()}_${tag}_${i}_${Math.random().toString(36).slice(2, 7)}`,
        itemId: 0,
        qty: denom,
        x: pos.x,
        y: pos.y,
        isGem: true,
      };
      live.drops.set(gemDrop.id, gemDrop);
      spawned.push(gemDrop);
    }
    return spawned;
  }

  handlePlaceTile(
    live: LiveWorld,
    account: PlayerAccount,
    itemId: number,
    tx: number,
    ty: number,
    adminEdit = false
  ): { ok: true; layer: 'fg' | 'bg' | 'seed' | 'fluid'; notice?: string } | { ok: false; reason?: string } {
    const effectiveAdminEdit = account.role === 'admin' && Boolean(adminEdit);
    const playerState = live.players.get(account.id);
    if (!playerState) return { ok: false };

    const hasItemInInventory = account.inventory.some((s) => s.itemId === itemId && s.qty >= 1);
    if (!effectiveAdminEdit && !hasItemInInventory) {
      return { ok: false, reason: 'Out of stock in inventory.' };
    }

    const reach = effectiveAdminEdit
      ? Math.max(12, this.gameConfig.mechanics.reachTiles)
      : this.gameConfig.mechanics.reachTiles;
    const check = canPlaceTile(
      live.state,
      { id: account.id, x: playerState.x, y: playerState.y, adminWorldEdit: effectiveAdminEdit },
      itemId,
      tx,
      ty,
      reach
    );
    if (!check.ok || !check.layer) {
      return { ok: false, reason: check.reason };
    }

    // Enforce Mastery Level unlocks for planting Crop Seeds & Farmable Seeds
    if (!effectiveAdminEdit && check.layer === 'seed') {
      if (isCropSeed(itemId)) {
        const reqLv = getCropMasteryRequiredLevel(itemId);
        if ((account.cropMasteryLevel ?? 1) < reqLv) {
          return {
            ok: false,
            reason: `Requires Crop Mastery Lv.${reqLv} to sow ${getItemDef(itemId)?.name ?? 'this crop seed'}.`,
          };
        }
      } else if (isFarmableSeed(itemId)) {
        const reqLv = getFarmableMasteryRequiredLevel(itemId);
        if ((account.farmablockMasteryLevel ?? 1) < reqLv) {
          return {
            ok: false,
            reason: `Requires Farmablock Mastery Lv.${reqLv} to plant ${getItemDef(itemId)?.name ?? 'this seed'}.`,
          };
        }
      }
    }

    if (hasItemInInventory && !isSystemWorld(live.state.name)) {
      if (!this.consumeInventory(account, itemId, 1) && !effectiveAdminEdit) {
        return { ok: false, reason: 'Failed to deduct item.' };
      }
    } else if (!effectiveAdminEdit) {
      if (!this.consumeInventory(account, itemId, 1)) {
        return { ok: false, reason: 'Failed to deduct item.' };
      }
    }

    const idx = tileIndexIn(live.state, tx, ty);
    const key = `${tx},${ty}`;
    const now = Date.now();
    let notice: string | undefined;

    if (check.layer === 'bg') {
      live.state.bg[idx] = itemId;
      if (itemId === ITEM_IDS.VAULTBOX) {
        live.state.vaultboxes = live.state.vaultboxes ?? {};
        live.state.vaultboxes[key] = {
          x: tx,
          y: ty,
          ownerId: live.state.worldLock?.ownerId ?? account.id,
          ownerName: live.state.worldLock?.ownerName ?? account.name,
          slots: Array.from({ length: VAULTBOX_SLOT_COUNT }, () => null),
        };
      } else if (itemId === ITEM_IDS.GUESTBOOK) {
        live.state.guestbooks = live.state.guestbooks ?? {};
        live.state.guestbooks[key] = {
          x: tx,
          y: ty,
          ownerId: account.id,
          ownerName: account.name,
          title: `${account.name}'s Guestbook`,
          entries: [],
        };
        notice = 'Guestbook placed! Anyone can leave a message; only you can edit or wipe it.';
      }
      if (!effectiveAdminEdit) account.stats.blocksPlaced = (account.stats.blocksPlaced ?? 0) + 1;
    } else if (check.layer === 'seed') {
      if (!isCropSeed(itemId)) {
        live.state.seedPots = live.state.seedPots ?? {};
        live.state.seedPots[key] = live.state.seedPots[key] ?? { x: tx, y: ty, hasPlant: true, placedAt: now };
        live.state.seedPots[key].hasPlant = true;
      }
      const mult = Math.max(0.1, this.gameConfig.mechanics.growthMultiplier || 1);
      const def = getEffectiveItemDef(itemId, this.gameConfig);
      const growDuration = Math.round((def?.growthTimeMs ?? PLANT_DEFAULT_GROWTH_MS) / mult);
      live.state.plants[key] = {
        x: tx,
        y: ty,
        seedId: itemId,
        plantedAt: now,
        maturityAt: now + growDuration,
        ownerId: account.id,
      };
    } else if (check.layer === 'fluid') {
      ensureFluidArrays(live.state);
      const fType =
        itemId === ITEM_IDS.ACID_SOURCE
          ? 2
          : itemId === ITEM_IDS.OCEAN_WATER
            ? 3
            : itemId === ITEM_IDS.DARKDEPTH_WATER
              ? 4
              : 1;
      live.state.fg[idx] = itemId;
      live.state.fluidType![idx] = fType;
      live.state.fluidLevel![idx] = 4;
      if (!effectiveAdminEdit) account.stats.blocksPlaced = (account.stats.blocksPlaced ?? 0) + 1;
      this.enqueueFluidNeighbors(live, tx, ty);
      const def = getItemDef(itemId);
      notice = itemId === ITEM_IDS.ACID_SOURCE ? 'Acid Vat poured!' : `${def?.name ?? 'Water Block'} placed!`;
    } else {
      if (effectiveAdminEdit) this.clearTileMetadata(live, tx, ty);
      live.state.fg[idx] = itemId;
      if (!effectiveAdminEdit) account.stats.blocksPlaced = (account.stats.blocksPlaced ?? 0) + 1;
      this.enqueueFluidNeighbors(live, tx, ty);

      const shareSpec = getShareLockSpec(itemId);
      if (shareSpec) {
        live.state.shareLocks = live.state.shareLocks ?? {};
        live.state.shareLocks[key] = {
          x: tx,
          y: ty,
          itemId,
          width: shareSpec.width,
          height: shareSpec.height,
          ownerId: account.id,
          ownerName: account.name,
          access: {},
        };
        account.stats.locksPlaced = (account.stats.locksPlaced ?? 0) + 1;
        notice = `${shareSpec.name} placed · ${shareSpec.width}×${shareSpec.height} area claimed.`;
      } else if (itemId === ITEM_IDS.VENDING_MACHINE) {
        live.state.vendingMachines = live.state.vendingMachines ?? {};
        live.state.vendingMachines[key] = {
          x: tx,
          y: ty,
          ownerId: account.id,
          ownerName: account.name,
          stockItemId: 0,
          stockQty: 0,
          priceItemId: ITEM_IDS.GP_RED_BRICKS,
          priceQty: 1,
          earningsQty: 0,
        };
        notice = 'Vending Machine placed! Use Tinker Wrench to stock items.';
      } else if (itemId === ITEM_IDS.STONE_FURNACE) {
        live.state.furnaces = live.state.furnaces ?? {};
        live.state.furnaces[key] = {
          x: tx,
          y: ty,
          ownerId: account.id,
          recipeId: null,
          startedAt: null,
          finishesAt: null,
          readyOutputItemId: 0,
          readyOutputQty: 0,
        };
        notice = 'Stone Furnace placed! Wrench it to smelt ores, craft gear, or repair tools.';
      } else if (itemId === ITEM_IDS.ORE_CRUSHER) {
        live.state.oreCrushers = live.state.oreCrushers ?? {};
        live.state.oreCrushers[key] = {
          x: tx,
          y: ty,
          ownerId: account.id,
          recipeId: null,
          batchQty: 1,
          startedAt: null,
          finishesAt: null,
          readyOutputItemId: 0,
          readyOutputQty: 0,
        };
        notice = 'Ore Crusher placed! Tap or Wrench it to extract Coal Fuel and Ore Fragments.';
      } else if (itemId === ITEM_IDS.SEED_POT) {
        live.state.seedPots = live.state.seedPots ?? {};
        live.state.seedPots[key] = { x: tx, y: ty, hasPlant: false, placedAt: now };
        notice = 'Seed Pot placed! Plant any farmable seed inside it.';
      } else if (itemId >= ITEM_IDS.MATTERAGEN_BOTANICAL && itemId <= ITEM_IDS.MATTERAGEN_COSMIC) {
        live.state.matteragenEngines = live.state.matteragenEngines ?? {};
        const instanceId = createMatteragenInstanceId(now);
        live.state.matteragenEngines[key] = {
          x: tx,
          y: ty,
          typeId: itemId,
          instanceId,
          level: 1,
          cycleEfficiencyLevel: 1,
          energeticEfficiencyLevel: 1,
          resourcefulYieldLevel: 1,
          placedAtMs: now,
          lastHarvestMs: now,
          cycleDurationMs: getEffectiveMatteragenCycleMs(itemId, 1),
          status: 'idle',
          isReady: false,
          active: false,
          reservedPowerMilliUnits: 0,
          storedDrops: [],
        };
        const engDef = getItemDef(itemId);
        notice = `${engDef?.name ?? 'Matteragen Engine'} placed in IDLE standby! Open its management panel to activate and reserve power.`;
      } else if (itemId === ITEM_IDS.ATM_MACHINE) {
        live.state.atmMachines = live.state.atmMachines ?? {};
        live.state.atmMachines[key] = {
          x: tx,
          y: ty,
          ownerId: account.id,
          placedAtMs: now,
          lastHarvestMs: now,
          intervalMs: rollAtmIntervalMs(),
          status: 'idle',
          isReady: false,
          active: false,
          reservedPowerMilliUnits: 0,
          storedGems: 0,
        };
        notice = 'ATM Machine placed in IDLE standby! Open it to activate (1.25 Power Units).';
      } else if (itemId === ITEM_IDS.SCENIC_MODULATOR) {
        notice = 'Scenic Modulator placed! Tap or Wrench it with a Shifter Orb to transform this world\'s scenery.';
      } else if (itemId === ITEM_IDS.DISPLAY_BLOCK) {
        live.state.displayBlocks = live.state.displayBlocks ?? {};
        live.state.displayBlocks[key] = {
          x: tx,
          y: ty,
          ownerId: account.id,
          ownerName: account.name,
          item: null,
        };
        notice = 'Display Block placed! Tap or Wrench it to showcase a single item inside.';
      } else if (itemId === ITEM_IDS.MANNEQUIN) {
        live.state.mannequinBlocks = live.state.mannequinBlocks ?? {};
        live.state.mannequinBlocks[key] = {
          x: tx,
          y: ty,
          ownerId: account.id,
          ownerName: account.name,
          slots: {},
        };
        notice = 'Wearable Mannequin placed! Tap or Wrench it to assign cosmetics to its 8 wearable slots.';
      } else if (getItemDef(itemId)?.key.includes('sign')) {
        live.state.signs = live.state.signs ?? {};
        live.state.signs[key] = `Sign by ${account.name}`;
        notice = 'Signboard placed! Use Tinker Wrench to edit inscription.';
      }
    }

    live.state.revision += 1;
    this.scheduleWorldSave(live);
    this.savePlayer(account);
    return { ok: true, layer: check.layer, notice };
  }

  handlePickupDrop(
    live: LiveWorld,
    account: PlayerAccount,
    dropId: string,
    clientX?: number,
    clientY?: number
  ):
    | { ok: true; drop: WorldDrop; partialRemaining?: number }
    | { ok: false; reason?: string } {
    const drop = live.drops.get(dropId);
    const playerState = live.players.get(account.id);
    if (!drop || !playerState) return { ok: false };

    if (
      typeof clientX === 'number' &&
      Number.isFinite(clientX) &&
      typeof clientY === 'number' &&
      Number.isFinite(clientY) &&
      Math.hypot(clientX - playerState.x, clientY - playerState.y) <= TILE_SIZE * 5
    ) {
      playerState.x = clientX;
      playerState.y = clientY;
    }

    if (
      drop.droppedByPlayerId === account.id &&
      drop.pickupUnlockAt &&
      Date.now() < drop.pickupUnlockAt
    ) {
      return { ok: false };
    }

    if (!isPlayerTouchingDrop(playerState, drop)) {
      return { ok: false };
    }

    if (drop.isGem) {
      live.drops.delete(dropId);
      account.gems += drop.qty;
      this.savePlayer(account);
      return { ok: true, drop };
    }

    if (drop.fishInstanceId || isFishItem(drop.itemId)) {
      const fishRes = this.addFishInventorySlot(
        account,
        drop.itemId,
        drop.fishWeightGrams ?? 500,
        drop.fishSizeTier ?? 'medium',
        drop.caughtDepth ?? 1,
        drop.fishGemValue,
        drop.fishInstanceId
      );
      if (!fishRes.ok) {
        return { ok: false, reason: fishRes.message };
      }
      live.drops.delete(dropId);
      this.savePlayer(account);
      return { ok: true, drop };
    }

    const res = this.addInventoryPartial(account, drop.itemId, drop.qty);
    if (res.added <= 0) {
      const inWardrobe = isWardrobeItem(drop.itemId);
      const curCount = inWardrobe ? this.getWardrobeSlotCount(account) : this.getBackpackSlotCount(account);
      const maxSlots = inWardrobe ? MAX_WARDROBE_SLOTS : this.getMaxBackpackSlots(account);
      return {
        ok: false,
        reason: `${inWardrobe ? 'Wardrobe' : 'Backpack'} full (${curCount}/${maxSlots}) or stack maxed at ${MAX_INVENTORY_STACK}/500.`,
      };
    }

    if (drop.rodInstanceId || drop.durability !== undefined) {
      const targetSlot = account.inventory.find(
        (s) => s.itemId === drop.itemId && (!s.rodInstanceId || s.rodInstanceId === drop.rodInstanceId)
      );
      if (targetSlot) {
        if (drop.rodInstanceId) targetSlot.rodInstanceId = drop.rodInstanceId;
        if (drop.rodUpgradeLevel) targetSlot.rodUpgradeLevel = drop.rodUpgradeLevel;
        if (drop.rodHandlingQuality) targetSlot.rodHandlingQuality = clampRodHandlingQuality(drop.rodHandlingQuality);
        if (drop.rodStats) targetSlot.rodStats = { ...drop.rodStats };
        if (drop.durability !== undefined) targetSlot.durability = drop.durability;
        if (drop.maxDurability !== undefined) targetSlot.maxDurability = drop.maxDurability;
      }
    }

    if (res.remaining > 0) {
      drop.qty = res.remaining;
      this.savePlayer(account);
      return { ok: true, drop, partialRemaining: res.remaining };
    }

    live.drops.delete(dropId);
    this.savePlayer(account);
    return { ok: true, drop };
  }

  collectTouchedDropsForPlayer(
    live: LiveWorld,
    account: PlayerAccount
  ): Array<{ drop: WorldDrop; partialRemaining?: number }> {
    const playerState = live.players.get(account.id);
    if (!playerState || live.drops.size === 0) return [];
    const collected: Array<{ drop: WorldDrop; partialRemaining?: number }> = [];
    for (const dropId of Array.from(live.drops.keys())) {
      const drop = live.drops.get(dropId);
      if (!drop) continue;
      if (!isPlayerTouchingDrop(playerState, drop)) continue;
      const res = this.handlePickupDrop(live, account, dropId);
      if (res.ok) {
        collected.push({ drop: res.drop, partialRemaining: res.partialRemaining });
      }
    }
    return collected;
  }

  handleSplice(
    account: PlayerAccount,
    seedA: number,
    seedB: number
  ): { ok: true; resultSeedId: number; resultName: string } | { ok: false; message: string } {
    const result = resolveSplice(seedA, seedB);
    if (!result) return { ok: false, message: 'No known seed combination for those two seeds.' };

    const slotA = account.inventory.find((s) => s.itemId === seedA);
    const slotB = account.inventory.find((s) => s.itemId === seedB);
    if (seedA === seedB) {
      if (!slotA || slotA.qty < 2) return { ok: false, message: 'Need 2 of that seed.' };
    } else if (!slotA || slotA.qty < 1 || !slotB || slotB.qty < 1) {
      return { ok: false, message: 'Missing required seeds.' };
    }

    this.consumeInventory(account, seedA, 1);
    this.consumeInventory(account, seedB, 1);
    this.addInventory(account, result, 1);
    account.stats.seedsSpliced = (account.stats.seedsSpliced ?? 0) + 1;
    const leveled = addXp(account.level, account.xp, 8);
    account.level = leveled.level;
    account.xp = leveled.xp;
    this.savePlayer(account);
    const resultName = getItemDef(result)?.name ?? 'Hybrid Seed';
    return { ok: true, resultSeedId: result, resultName };
  }

  handleBuyGemStore(
    account: PlayerAccount,
    listingId: string,
    txId: string
  ): ReturnType<typeof handleBuyGemStoreService> {
    return handleBuyGemStoreService(this.serviceCtx, account, listingId, txId);
  }

  handleConfigureLock(
    live: LiveWorld,
    account: PlayerAccount,
    tx: number,
    ty: number,
    opts: {
      addEditorName?: string;
      removeEditorId?: string;
      permissionTargetId?: string;
      permissions?: Partial<ShareLockPermissions>;
    }
  ): { ok: true; shareLock: ShareLockRecord; notice: string } | { ok: false; message: string } {
    return handleConfigureLockService(this.serviceCtx, live, account, tx, ty, opts);
  }

  handleConfigureWorldCoreAccess(
    live: LiveWorld,
    account: PlayerAccount,
    opts: {
      publicAccess?: boolean;
      addGuestName?: string;
      removeGuestId?: string;
    }
  ): { ok: true; worldLock: NonNullable<WorldState['worldLock']>; notice: string } | { ok: false; message: string } {
    const lock = live.state.worldLock;
    if (!lock || isSystemWorld(live.state.name)) {
      return { ok: false, message: 'WorldCore access controls require a player-owned world.' };
    }
    if (lock.ownerId !== account.id && account.role !== 'admin') {
      return { ok: false, message: 'Only the World Owner can update WorldCore entry settings.' };
    }

    lock.guests = Array.isArray(lock.guests) ? [...lock.guests] : [];
    lock.guestNames = { ...(lock.guestNames ?? {}) };

    let notice = 'WorldCore entry permissions updated.';

    if (typeof opts.publicAccess === 'boolean') {
      lock.publicAccess = opts.publicAccess;
      notice = opts.publicAccess
        ? `${live.state.name} is now Open to Public.`
        : `${live.state.name} is now Private (Owner & Guests only).`;
    }

    if (typeof opts.addGuestName === 'string' && opts.addGuestName.trim()) {
      const target = this.findPlayerByNameOrId(opts.addGuestName.trim());
      if (!target) {
        return { ok: false, message: `Player "${opts.addGuestName.trim()}" not found.` };
      }
      if (target.id === lock.ownerId) {
        return { ok: false, message: 'The World Owner already has full entry access.' };
      }
      if (!lock.guests.includes(target.id)) {
        lock.guests.push(target.id);
      }
      lock.guestNames[target.id] = target.name;
      notice = `Granted Guest Entry to ${target.name}.`;
    }

    if (typeof opts.removeGuestId === 'string' && opts.removeGuestId.trim()) {
      const removeId = opts.removeGuestId.trim();
      const removedName = lock.guestNames[removeId] ?? 'Guest';
      lock.guests = lock.guests.filter((id) => id !== removeId);
      delete lock.guestNames[removeId];
      notice = `Revoked Guest Entry for ${removedName}.`;
    }

    live.state.revision += 1;
    live.dirty = true;
    this.worldsSummaryCache.invalidate();
    this.saveWorld(live);
    return { ok: true, worldLock: lock, notice };
  }

  handleConfigureVending(
    live: LiveWorld,
    account: PlayerAccount,
    tx: number,
    ty: number,
    opts: {
      action: 'stock' | 'withdraw';
      stockItemId?: number;
      stockQty?: number;
      priceItemId?: number;
      priceQty?: number;
    }
  ): { ok: true; machine: VendingMachineRecord; notice: string } | { ok: false; message: string } {
    return handleConfigureVendingService(this.serviceCtx, live, account, tx, ty, opts);
  }

  handleBuyVending(
    live: LiveWorld,
    buyer: PlayerAccount,
    tx: number,
    ty: number,
    rawUnits: number,
    txId: string
  ): { ok: true; machine: VendingMachineRecord; notice: string } | { ok: false; message: string } {
    return handleBuyVendingService(this.serviceCtx, live, buyer, tx, ty, rawUnits, txId);
  }

  handleConfigureSign(
    live: LiveWorld,
    account: PlayerAccount,
    tx: number,
    ty: number,
    rawText: string
  ): ReturnType<typeof handleConfigureSignService> {
    return handleConfigureSignService(this.serviceCtx, live, account, tx, ty, rawText);
  }

  handleConfigureFurnace(
    live: LiveWorld,
    account: PlayerAccount,
    tx: number,
    ty: number,
    opts: { action: 'craft' | 'collect' | 'repair'; recipeId?: string; toolItemId?: number }
  ): { ok: true; furnace: FurnaceRecord; notice: string } | { ok: false; message: string } {
    return handleConfigureFurnaceService(this.serviceCtx, live, account, tx, ty, opts);
  }

  handleConfigureOreCrusher(
    live: LiveWorld,
    account: PlayerAccount,
    tx: number,
    ty: number,
    opts: { action: 'crush' | 'collect'; recipeId?: string; batchQty?: number }
  ): { ok: true; oreCrusher: OreCrusherRecord; notice: string } | { ok: false; message: string } {
    return handleConfigureOreCrusherService(this.serviceCtx, live, account, tx, ty, opts);
  }

  handleConfigureBfg(
    live: LiveWorld,
    account: PlayerAccount,
    tx: number,
    ty: number,
    opts: { action: 'toggle' | 'withdraw' }
  ): { ok: true; bfg: BfgCollectorRecord; notice: string } | { ok: false; message: string } {
    return handleConfigureBfgService(this.serviceCtx, live, account, tx, ty, opts);
  }

  handleConfigureVaultbox(
    live: LiveWorld,
    account: PlayerAccount,
    tx: number,
    ty: number,
    opts: {
      action: 'deposit' | 'withdraw';
      itemId?: number;
      qty?: number;
      slotIndex?: number;
      invIndex?: number;
      rodInstanceId?: string;
      fishInstanceId?: string;
    }
  ): { ok: true; vaultbox: VaultboxRecord; notice: string } | { ok: false; message: string } {
    return handleConfigureVaultboxService(this.serviceCtx, live, account, tx, ty, opts);
  }

  handleConfigureDisplayBlock(
    live: LiveWorld,
    account: PlayerAccount,
    tx: number,
    ty: number,
    opts: {
      action: 'store' | 'withdraw';
      itemId?: number;
      invIndex?: number;
      rodInstanceId?: string;
      fishInstanceId?: string;
    }
  ): { ok: true; displayBlock: DisplayBlockRecord; notice: string } | { ok: false; message: string } {
    return handleConfigureDisplayBlockService(this.serviceCtx, live, account, tx, ty, opts);
  }

  handleConfigureGuestbook(
    live: LiveWorld,
    account: PlayerAccount,
    tx: number,
    ty: number,
    opts: {
      action: 'post' | 'edit_title' | 'delete_entry' | 'wipe';
      message?: string;
      title?: string;
      entryId?: string;
    }
  ): { ok: true; guestbook: GuestbookRecord; notice: string } | { ok: false; message: string } {
    return handleConfigureGuestbookService(this.serviceCtx, live, account, tx, ty, opts);
  }

  handleConfigureMannequin(
    live: LiveWorld,
    account: PlayerAccount,
    tx: number,
    ty: number,
    opts: {
      slotKey: MannequinSlotKey;
      action: 'equip' | 'unequip';
      invIndex?: number;
    }
  ): { ok: true; mannequin: MannequinRecord; notice: string } | { ok: false; message: string } {
    return handleConfigureMannequinService(this.serviceCtx, live, account, tx, ty, opts);
  }

  handleConfigureFishArchive(
    live: LiveWorld,
    account: PlayerAccount,
    tx: number,
    ty: number,
    opts: {
      action: 'deposit' | 'deposit_all' | 'withdraw';
      itemId?: number;
      invIndex?: number;
      fishInstanceId?: string;
    }
  ): { ok: true; fishArchive: FishArchiveRecord; notice: string } | { ok: false; message: string } {
    return handleConfigureFishArchiveService(this.serviceCtx, live, account, tx, ty, opts);
  }

  handleUseConsumable(
    account: PlayerAccount,
    itemId: number
  ):
    | { ok: true; kind: 'buff' | 'mine_scroll'; notice: string; mineWorldName?: string }
    | { ok: false; message: string } {
    const def = getItemDef(itemId);
    if (!def || def.category !== 'consumable') {
      return { ok: false, message: 'Item cannot be activated.' };
    }
    const slot = account.inventory.find((s) => s.itemId === itemId);
    if (!slot || slot.qty < 1) {
      return { ok: false, message: `You do not have any ${def.name}.` };
    }

    if (def.buffEffect) {
      this.consumeInventory(account, itemId, 1);
      const now = Date.now();
      this.pruneAndGetBuffs(account);
      account.activeBuffs = account.activeBuffs.filter((b) => b.buffType !== def.buffEffect!.buffType);
      account.activeBuffs.push({
        buffType: def.buffEffect.buffType,
        label: def.buffEffect.label,
        bonusPct: def.buffEffect.bonusPct,
        expiresAt: now + def.buffEffect.durationMs,
      });
      this.savePlayer(account);
      return {
        ok: true,
        kind: 'buff',
        notice: `Activated ${def.name} (${def.buffEffect.label})!`,
      };
    }

    if (isShifterOrbItem(itemId)) {
      return {
        ok: false,
        message: 'Equip this Shifter Orb in your toolbar and tap directly on a placed Scenic Modulator.',
      };
    }

    return { ok: false, message: 'No effect defined for this consumable.' };
  }

  handleApplyShifterOrb(
    live: LiveWorld,
    account: PlayerAccount,
    tx: number,
    ty: number,
    orbItemId: number
  ):
    | { ok: true; sceneryTheme: WorldSceneryTheme; orbItemId: number; notice: string }
    | { ok: false; message: string } {
    const playerState = live.players.get(account.id);
    if (!playerState) return { ok: false, message: 'Not in world.' };

    if (!Number.isInteger(tx) || !Number.isInteger(ty) || !inBoundsWorld(live.state, tx, ty)) {
      return { ok: false, message: 'Invalid Scenic Modulator coordinates.' };
    }
    if (!Number.isInteger(orbItemId) || !isShifterOrbItem(orbItemId)) {
      return { ok: false, message: 'Only Shifter Orbs can be loaded into a Scenic Modulator.' };
    }
    if (isSystemWorld(live.state.name) || live.state.worldKind === 'mine_shaft' || live.state.worldKind === 'rift') {
      return { ok: false, message: 'Scenic Modulator cannot alter system, mine, or rift worlds.' };
    }

    const idx = tileIndexIn(live.state, tx, ty);
    if (live.state.fg[idx] !== ITEM_IDS.SCENIC_MODULATOR) {
      return { ok: false, message: 'No Scenic Modulator found at that tile.' };
    }

    const isOwner = Boolean(live.state.worldLock && live.state.worldLock.ownerId === account.id);
    const hasInteract = isOwner || hasEditPermission(live.state, account.id, tx, ty, 'interact');
    if (!hasInteract) {
      return { ok: false, message: 'Only the world owner or authorized editors can operate this Scenic Modulator.' };
    }

    const targetTheme = getSceneryThemeForOrb(orbItemId);
    if (!targetTheme) {
      return { ok: false, message: 'Unsupported Shifter Orb theme.' };
    }

    const currentTheme: WorldSceneryTheme = live.state.sceneryTheme ?? 'baseline';
    if (currentTheme === targetTheme) {
      const spec = getSceneryThemeSpec(targetTheme);
      return {
        ok: false,
        message: `World scenery is already set to ${spec.name}. No Shifter Orb consumed.`,
      };
    }

    if (!this.consumeInventory(account, orbItemId, 1)) {
      const orbDef = getItemDef(orbItemId);
      return {
        ok: false,
        message: `You need at least 1× ${orbDef?.name ?? 'Shifter Orb'} in your inventory.`,
      };
    }

    live.state.sceneryTheme = targetTheme;
    live.state.revision += 1;
    this.scheduleWorldSave(live);
    this.savePlayer(account);

    const spec = getSceneryThemeSpec(targetTheme);
    return {
      ok: true,
      sceneryTheme: targetTheme,
      orbItemId,
      notice: `World scenery shifted to ${spec.name}! 1× ${getItemDef(orbItemId)?.name ?? 'Shifter Orb'} consumed.`,
    };
  }

  

  handleCastFishing(
    live: LiveWorld,
    account: PlayerAccount,
    tx: number,
    ty: number,
    rodItemId: number,
    baitItemId?: number
  ): ReturnType<typeof handleCastFishingService> {
    return handleCastFishingService(this.serviceCtx, live, account, tx, ty, rodItemId, baitItemId);
  }

  handleUpgradeFishingRod(
    account: PlayerAccount,
    rodInstanceId: string
  ): ReturnType<typeof handleUpgradeFishingRodService> {
    return handleUpgradeFishingRodService(this.serviceCtx, account, rodInstanceId);
  }

  handleFishingHook(
    live: LiveWorld,
    account: PlayerAccount
  ): ReturnType<typeof handleFishingHookService> {
    return handleFishingHookService(this.serviceCtx, live, account);
  }

  handleFishingComplete(
    live: LiveWorld,
    account: PlayerAccount,
    outcome: 'landed' | 'escaped' | 'line_snap' | 'lure_stolen' | 'missed_strike' | 'cancelled'
  ): ReturnType<typeof handleFishingCompleteService> {
    return handleFishingCompleteService(this.serviceCtx, live, account, outcome);
  }

  handleReelFishing(
    live: LiveWorld,
    account: PlayerAccount
  ): ReturnType<typeof handleReelFishingService> {
    return handleReelFishingService(this.serviceCtx, live, account);
  }

  handleExchangeAction(
    account: PlayerAccount,
    opts: Parameters<typeof handleExchangeActionService>[2]
  ): ReturnType<typeof handleExchangeActionService> {
    return handleExchangeActionService(this.serviceCtx, account, opts);
  }

  /** Periodic 250ms tick helpers called by server.ts */
  tickAllWorlds(now: number): {
    fluidUpdates: Array<{ worldName: string; deltas: FluidDelta[] }>;
    fishingBites: Array<{ worldName: string; cast: ServerFishingCast }>;
    fishingTimeouts: Array<{ worldName: string; playerId: string }>;
    fishingStates: Array<{ worldName: string; cast: ServerFishingCast }>;
    completedFurnaces: Array<{ worldName: string; tx: number; ty: number }>;
    completedOreCrushers: Array<{ worldName: string; tx: number; ty: number }>;
    completedEngines: Array<{ worldName: string; tx: number; ty: number }>;
    expiredMines: Array<{ worldName: string; playerIds: string[] }>;
  } {
    const fluidUpdates: Array<{ worldName: string; deltas: FluidDelta[] }> = [];
    const fishingBites: Array<{ worldName: string; cast: ServerFishingCast }> = [];
    const fishingTimeouts: Array<{ worldName: string; playerId: string }> = [];
    const fishingStates: Array<{ worldName: string; cast: ServerFishingCast }> = [];
    const completedFurnaces: Array<{ worldName: string; tx: number; ty: number }> = [];
    const completedOreCrushers: Array<{ worldName: string; tx: number; ty: number }> = [];
    const completedEngines: Array<{ worldName: string; tx: number; ty: number }> = [];
    const expiredMines: Array<{ worldName: string; playerIds: string[] }> = [];

    for (const [wName, live] of this.worlds.entries()) {
      if (
        (live.state.worldKind === 'mine_shaft' || live.state.worldKind === 'rift') &&
        live.state.expiresAt &&
        now >= live.state.expiresAt
      ) {
        expiredMines.push({ worldName: wName, playerIds: Array.from(live.players.keys()) });
        this.worlds.delete(wName);
        continue;
      }

      if (live.players.size === 0 && live.activeCasts.size === 0) continue;

      if (live.fluidFrontier.size > 0) {
        const deltas = stepFluidFrontier(live.state, live.fluidFrontier, 220);
        if (deltas.length > 0) {
          live.dirty = true;
          fluidUpdates.push({ worldName: wName, deltas });
        }
      }

      for (const [pid, cast] of live.activeCasts.entries()) {
        if (!cast.biting && now >= cast.biteAt) {
          cast.biting = true;
          fishingBites.push({ worldName: wName, cast });
        } else if (cast.biting && now >= cast.expiresAt) {
          live.activeCasts.delete(pid);
          fishingTimeouts.push({ worldName: wName, playerId: pid });
        }
      }

      // Offline-safe live Water Reservoir replenishment tick for loaded Homeworlds
      if (isHomeworldV2(live.state) && live.state.reservoir) {
        const cap = getReservoirCapacitySpec(live.state.reservoir.capacityLevel);
        if (live.state.reservoir.storedMl < cap.maxMl) {
          const prevStored = live.state.reservoir.storedMl;
          const syncedRes = syncReservoirState(live.state.reservoir, now);
          if (syncedRes.storedMl !== prevStored) {
            live.state.reservoir = syncedRes;
            live.state.revision += 1;
            live.dirty = true;
          }
        }
      }

      tickMetallurgyMachines(live, wName, now, completedFurnaces, completedOreCrushers);
      if (live.state.matteragenEngines) {
        let enginesChanged = false;
        for (const engine of Object.values(live.state.matteragenEngines)) {
          if (getProviderStatus(engine) !== 'active') continue;
          const cycleLv = getMatteragenCycleLevel(engine);
          const yieldLv = getMatteragenYieldLevel(engine);
          const interval = getEffectiveMatteragenCycleMs(engine.typeId, cycleLv);
          const startedAt = engine.cycleStartedAtMs || engine.lastHarvestMs || engine.placedAtMs || now;
          if (now - startedAt >= interval) {
            engine.isReady = true;
            engine.status = 'ready';
            engine.active = false;
            engine.reservedPowerMilliUnits = 0; // Immediate Power release on completion
            const engineTier = getMatteragenTier(engine.typeId);
            const filterOverride = this.gameConfig.matteragenFilters?.[engineTier];
            engine.storedDrops = rollMatteragenYieldV2(engine.typeId, yieldLv, filterOverride);
            live.dirty = true;
            enginesChanged = true;
            completedEngines.push({ worldName: wName, tx: engine.x, ty: engine.y });
          }
        }
        if (enginesChanged) {
          live.state.revision += 1;
        }
      }
      if (live.state.atmMachines) {
        let atmsChanged = false;
        for (const atm of Object.values(live.state.atmMachines)) {
          if (getProviderStatus(atm) !== 'active') continue;
          const interval = atm.intervalMs || ATM_MIN_INTERVAL_MS;
          const startedAt = atm.cycleStartedAtMs || atm.lastHarvestMs || atm.placedAtMs || now;
          if (now - startedAt >= interval) {
            atm.isReady = true;
            atm.status = 'ready';
            atm.active = false;
            atm.reservedPowerMilliUnits = 0; // Immediate 1.25 U Power release on completion
            atm.storedGems = rollAtmGems();
            live.dirty = true;
            atmsChanged = true;
            completedEngines.push({ worldName: wName, tx: atm.x, ty: atm.y });
          }
        }
        if (atmsChanged) {
          live.state.revision += 1;
        }
      }
    }

    return {
      fluidUpdates,
      fishingBites,
      fishingTimeouts,
      fishingStates,
      completedFurnaces,
      completedOreCrushers,
      completedEngines,
      expiredMines,
    };
  }

  claimMatteragenEngine(
    account: PlayerAccount,
    worldName: string,
    tx: number,
    ty: number
  ):
    | {
        ok: true;
        notice: string;
        worldXpUpdate?: { worldXp: number; worldLevel: number; coreTokens: number; leveledUp: boolean } | null;
      }
    | { ok: false; message: string } {
    const live = this.worlds.get(worldName);
    if (!live) return { ok: false, message: 'World not found.' };
    const key = `${tx},${ty}`;
    const engine = live.state.matteragenEngines?.[key];
    if (!engine) return { ok: false, message: 'Matteragen Engine not found.' };
    if (
      live.state.worldLock &&
      live.state.worldLock.ownerId !== account.id &&
      !live.state.worldLock.editors.includes(account.id) &&
      account.role !== 'admin'
    ) {
      return { ok: false, message: 'Only the world owner or editors can claim engine yields.' };
    }
    if (!engine.isReady || !engine.storedDrops || engine.storedDrops.length === 0) {
      return { ok: false, message: 'Yield is not ready yet.' };
    }

    const unclaimed: { itemId: number; count: number }[] = [];
    let totalClaimed = 0;
    for (const drop of engine.storedDrops) {
      const res = this.addInventoryPartial(account, drop.itemId, drop.count);
      totalClaimed += res.added;
      if (res.remaining > 0) {
        unclaimed.push({ itemId: drop.itemId, count: res.remaining });
      }
    }

    if (totalClaimed === 0) {
      return {
        ok: false,
        message: 'Backpack full (20/20 slots) or item stacks maxed at 500/500. Clear space to claim yield.',
      };
    }

    const engLevel = Math.max(1, engine.level || 1);
    const branchTier: 1 | 2 | 3 | 4 | 5 =
      engine.typeId === ITEM_IDS.MATTERAGEN_COSMIC
        ? 5
        : engine.typeId === ITEM_IDS.MATTERAGEN_ARCANE
          ? 4
          : engine.typeId === ITEM_IDS.MATTERAGEN_LUMINESCENT
            ? 3
            : engine.typeId === ITEM_IDS.MATTERAGEN_GEOMINERAL
              ? 2
              : 1;

    if (unclaimed.length > 0) {
      engine.storedDrops = unclaimed;
      live.state.revision += 1;
      live.dirty = true;
      this.saveWorld(live);
      this.savePlayer(account);
      return {
        ok: true,
        notice: `Claimed ${totalClaimed} blocks (${unclaimed.reduce((s, d) => s + d.count, 0)} remaining — free Backpack space).`,
      };
    }

    const now = Date.now();
    const xpGain = 15 * engLevel;
    const gemBonus = 10 * engLevel;
    account.gems += gemBonus;
    const leveled = addXp(account.level, account.xp, xpGain);
    account.level = leveled.level;
    account.xp = leveled.xp;
    const remote = live.players.get(account.id);
    if (remote) remote.level = account.level;

    const farmMasteryGain = Math.max(6, branchTier * 8);
    const mRes = addMasteryXp(
      account.farmablockMasteryLevel,
      account.farmablockMasteryXp,
      farmMasteryGain,
      'farmablock'
    );
    account.farmablockMasteryLevel = mRes.level;
    account.farmablockMasteryXp = mRes.xp;

    const tokenEarned = this.tryAwardCoreToken(live, account, {
      kind: 'matteragen_harvest',
      branchTier,
      level: engLevel,
    });
    const worldXpUpdate = this.awardWorldXp(live, account, 10 * engLevel);

    engine.isReady = false;
    engine.status = 'idle';
    engine.active = false;
    engine.reservedPowerMilliUnits = 0;
    engine.cycleStartedAtMs = undefined;
    engine.storedDrops = [];
    engine.lastHarvestMs = now;
    live.state.revision += 1;
    live.dirty = true;
    this.saveWorld(live);
    this.savePlayer(account);
    const eDef = getItemDef(engine.typeId);
    const notice = `Claimed ${totalClaimed} blocks & +${gemBonus} Gems from ${eDef?.name ?? 'Engine'}${tokenEarned ? ' (+1 Core Token!)' : ''}! Unit returned to IDLE.`;
    return { ok: true, notice, worldXpUpdate };
  }

  unlockWorldCoreFurnace(
    account: PlayerAccount,
    worldName: string
  ):
    | {
        ok: true;
        tx: number;
        ty: number;
        coreTokens: number;
        notice: string;
      }
    | { ok: false; message: string } {
    const live = this.worlds.get(worldName);
    if (!live) return { ok: false, message: 'World not found.' };
    if (!live.state.worldLock) {
      return { ok: false, message: 'WorldCore Expansion requires an owned realm.' };
    }
    if (live.state.worldLock.ownerId !== account.id && account.role !== 'admin') {
      return { ok: false, message: 'Only the World Owner can unlock WorldCore Expansions.' };
    }
    const worldLevel = Math.max(1, Math.floor(Number(live.state.worldLevel ?? 1)));
    if (worldLevel < 5) {
      return { ok: false, message: 'WorldCore Expansion unlocks at World Level 5.' };
    }
    if (live.state.hasFurnaceExpansion) {
      return { ok: false, message: 'Furnace Expansion is already unlocked in this world.' };
    }

    const dbCost = 2500;
    const tokenCost = 3;
    const curDb = Math.max(0, Math.floor(Number(account.alterbits ?? 0)));
    const curTokens = Math.max(0, Math.floor(Number(live.state.coreTokens ?? 0)));
    if (curDb < dbCost) {
      return { ok: false, message: `Need ${dbCost.toLocaleString()} Digibits (you have ${curDb.toLocaleString()}).` };
    }
    if (curTokens < tokenCost) {
      return { ok: false, message: `Need ${tokenCost} Core Tokens (WorldCore has ${curTokens}).` };
    }

    const coreX = live.state.worldLock.x;
    const coreY = live.state.worldLock.y;
    const fTx = coreX;
    const fTy = Math.max(1, coreY - 1);
    const fIdx = tileIndexIn(live.state, fTx, fTy);
    const fKey = `${fTx},${fTy}`;

    account.alterbits = curDb - dbCost;
    live.state.coreTokens = curTokens - tokenCost;
    live.state.hasFurnaceExpansion = true;
    live.state.fg[fIdx] = ITEM_IDS.AIR;
    if (live.state.plants[fKey]) delete live.state.plants[fKey];
    live.state.bg[fIdx] = ITEM_IDS.STONE_FURNACE;
    live.state.furnaces = live.state.furnaces ?? {};
    live.state.furnaces[fKey] = {
      x: fTx,
      y: fTy,
      ownerId: live.state.worldLock.ownerId,
      recipeId: null,
      startedAt: null,
      finishesAt: null,
      readyOutputItemId: 0,
      readyOutputQty: 0,
    };
    live.state.revision += 1;
    live.dirty = true;
    this.saveWorld(live);
    this.savePlayer(account);
    return {
      ok: true,
      tx: fTx,
      ty: fTy,
      coreTokens: live.state.coreTokens,
      notice: `WorldCore Expansion unlocked! Interactive Furnace spawned above WorldCore at (${fTx}, ${fTy}).`,
    };
  }

  unlockWorldCoreVaultbox(
    account: PlayerAccount,
    worldName: string,
    tx: number,
    ty: number
  ):
    | {
        ok: true;
        tx: number;
        ty: number;
        notice: string;
      }
    | { ok: false; message: string } {
    const live = this.worlds.get(worldName);
    if (!live) return { ok: false, message: 'World not found.' };
    if (!live.state.worldLock || isSystemWorld(live.state.name) || live.state.worldKind === 'mine_shaft' || live.state.worldKind === 'rift') {
      return { ok: false, message: 'WorldCore Vaultbox upgrade requires an owned standard world.' };
    }
    if (live.state.worldLock.ownerId !== account.id && account.role !== 'admin') {
      return { ok: false, message: 'Only the World Owner can unlock WorldCore upgrades.' };
    }
    const worldLevel = Math.max(1, Math.floor(Number(live.state.worldLevel ?? 1)));
    if (worldLevel < VAULTBOX_UPGRADE_MIN_LEVEL) {
      return { ok: false, message: `WorldCore Vaultbox unlocks at World Level ${VAULTBOX_UPGRADE_MIN_LEVEL}.` };
    }
    if (live.state.hasVaultboxExpansion) {
      return { ok: false, message: 'Vaultbox Expansion is already placed in this world.' };
    }

    const curDb = Math.max(0, Math.floor(Number(account.alterbits ?? 0)));
    if (curDb < VAULTBOX_UPGRADE_DIGIBITS_COST) {
      return {
        ok: false,
        message: `Need ${VAULTBOX_UPGRADE_DIGIBITS_COST.toLocaleString()} Digibits (you have ${curDb.toLocaleString()}).`,
      };
    }

    const ptx = Math.floor(Number(tx));
    const pty = Math.floor(Number(ty));
    const placementCheck = canPlaceWorldCoreVaultbox(live.state, ptx, pty);
    if (!placementCheck.ok) {
      return { ok: false, message: placementCheck.reason ?? 'Invalid Vaultbox placement tile.' };
    }

    const vIdx = tileIndexIn(live.state, ptx, pty);
    const vKey = `${ptx},${pty}`;

    account.alterbits = curDb - VAULTBOX_UPGRADE_DIGIBITS_COST;
    live.state.hasVaultboxExpansion = true;
    live.state.fg[vIdx] = ITEM_IDS.AIR;
    if (live.state.plants[vKey]) delete live.state.plants[vKey];
    live.state.bg[vIdx] = ITEM_IDS.VAULTBOX;
    live.state.vaultboxes = live.state.vaultboxes ?? {};
    live.state.vaultboxes[vKey] = {
      x: ptx,
      y: pty,
      ownerId: live.state.worldLock.ownerId,
      ownerName: live.state.worldLock.ownerName,
      slots: Array.from({ length: VAULTBOX_SLOT_COUNT }, () => null),
    };
    live.state.revision += 1;
    live.dirty = true;
    this.saveWorld(live);
    this.savePlayer(account);
    return {
      ok: true,
      tx: ptx,
      ty: pty,
      notice: `WorldCore Vaultbox placed at (${ptx}, ${pty})! Use Tinker Wrench to manage storage.`,
    };
  }

  unlockWorldCoreFishArchive(
    account: PlayerAccount,
    worldName: string,
    tx: number,
    ty: number
  ):
    | {
        ok: true;
        tx: number;
        ty: number;
        notice: string;
      }
    | { ok: false; message: string } {
    const live = this.worlds.get(worldName);
    if (!live) return { ok: false, message: 'World not found.' };
    if (!live.state.worldLock || isSystemWorld(live.state.name) || live.state.worldKind === 'mine_shaft' || live.state.worldKind === 'rift') {
      return { ok: false, message: 'WorldCore Fish Archive expansion requires an owned standard world.' };
    }
    if (live.state.worldLock.ownerId !== account.id && account.role !== 'admin') {
      return { ok: false, message: 'Only the World Owner can unlock WorldCore expansions.' };
    }
    const worldLevel = Math.max(1, Math.floor(Number(live.state.worldLevel ?? 1)));
    if (worldLevel < FISH_ARCHIVE_UPGRADE_MIN_LEVEL) {
      return { ok: false, message: `WorldCore Fish Archive unlocks at World Level ${FISH_ARCHIVE_UPGRADE_MIN_LEVEL}.` };
    }
    if (live.state.hasFishArchiveExpansion) {
      return { ok: false, message: 'Fish Archive Expansion is already placed in this world.' };
    }

    const curPx = Math.max(0, Math.floor(Number(account.pixobytes ?? 0)));
    if (curPx < FISH_ARCHIVE_UPGRADE_PIXOBYTES_COST) {
      return {
        ok: false,
        message: `Need ${FISH_ARCHIVE_UPGRADE_PIXOBYTES_COST} Pixobytes (you have ${curPx}).`,
      };
    }

    const ptx = Math.floor(Number(tx));
    const pty = Math.floor(Number(ty));
    const placementCheck = canPlaceWorldCoreFishArchive(live.state, ptx, pty);
    if (!placementCheck.ok) {
      return { ok: false, message: placementCheck.reason ?? 'Invalid Fish Archive placement tile.' };
    }

    const aIdx = tileIndexIn(live.state, ptx, pty);
    const aKey = `${ptx},${pty}`;

    account.pixobytes = curPx - FISH_ARCHIVE_UPGRADE_PIXOBYTES_COST;
    live.state.hasFishArchiveExpansion = true;
    live.state.fg[aIdx] = ITEM_IDS.AIR;
    if (live.state.plants[aKey]) delete live.state.plants[aKey];
    live.state.bg[aIdx] = ITEM_IDS.FISH_ARCHIVE;
    live.state.fishArchives = live.state.fishArchives ?? {};
    live.state.fishArchives[aKey] = {
      x: ptx,
      y: pty,
      ownerId: live.state.worldLock.ownerId,
      ownerName: live.state.worldLock.ownerName,
      fishes: [],
    };
    live.state.revision += 1;
    live.dirty = true;
    this.saveWorld(live);
    this.savePlayer(account);
    return {
      ok: true,
      tx: ptx,
      ty: pty,
      notice: `WorldCore Fish Archive placed at (${ptx}, ${pty})! Tap or Wrench it to sort & store caught fish.`,
    };
  }

  upgradeMatteragenEngine(
    account: PlayerAccount,
    worldName: string,
    tx: number,
    ty: number
  ): { ok: true; level: number; coreTokens: number; notice: string } | { ok: false; message: string } {
    const live = this.worlds.get(worldName);
    if (!live) return { ok: false, message: 'World not found.' };
    const res = upgradeMatteragenTrackService(this.serviceCtx, live, account, tx, ty, 'cycle');
    if (!res.ok) return res;
    return { ok: true, level: res.level, coreTokens: res.coreTokens, notice: res.notice };
  }

  upgradeMatteragenTrack(
    account: PlayerAccount,
    worldName: string,
    tx: number,
    ty: number,
    track: MatteragenUpgradeTrack
  ):
    | { ok: true; coreTokens: number; level: number; track: MatteragenUpgradeTrack; notice: string }
    | { ok: false; message: string } {
    const live = this.worlds.get(worldName);
    if (!live) return { ok: false, message: 'World not found.' };
    return upgradeMatteragenTrackService(this.serviceCtx, live, account, tx, ty, track);
  }

  relocateMatteragen(
    account: PlayerAccount,
    worldName: string,
    tx: number,
    ty: number,
    targetTx: number,
    targetTy: number
  ):
    | { ok: true; fromTx: number; fromTy: number; toTx: number; toTy: number; notice: string }
    | { ok: false; message: string } {
    const live = this.worlds.get(worldName);
    if (!live) return { ok: false, message: 'World not found.' };
    return relocateMatteragenService(this.serviceCtx, live, account, tx, ty, targetTx, targetTy);
  }

  upgradeHomeworldTrack(
    account: PlayerAccount,
    worldName: string,
    track: 'world_size' | 'fertility' | 'power_capacity'
  ): { ok: true; resized: boolean; notice: string } | { ok: false; message: string } {
    const live = this.worlds.get(worldName);
    if (!live) return { ok: false, message: 'World not found.' };
    return upgradeHomeworldTrackService(this.serviceCtx, live, account, track);
  }

  upgradeReservoir(
    account: PlayerAccount,
    worldName: string,
    subtrack: 'capacity' | 'replenish'
  ): { ok: true; notice: string } | { ok: false; message: string } {
    const live = this.worlds.get(worldName);
    if (!live) return { ok: false, message: 'World not found.' };
    return upgradeReservoirService(this.serviceCtx, live, account, subtrack, Date.now());
  }

  handleConfigureDoor(
    live: LiveWorld,
    account: PlayerAccount,
    tx: number,
    ty: number,
    targetX: number,
    targetY: number,
    rawLabel?: string
  ):
    | { ok: true; doorLink: import('../src/game/worldGen.ts').DoorLinkRecord; notice: string }
    | { ok: false; message: string } {
    if (isSystemWorld(live.state.name) && account.role !== 'admin') {
      return { ok: false, message: 'System world doorways cannot be reconfigured.' };
    }
    if (account.role !== 'admin' && !hasEditPermission(live.state, account.id, tx, ty, 'build')) {
      return { ok: false, message: 'Only the world owner or authorized editors can link this Door.' };
    }
    if (!inBoundsWorld(live.state, tx, ty) || !inBoundsWorld(live.state, targetX, targetY)) {
      return { ok: false, message: 'Target doorway coordinates are out of world bounds.' };
    }
    const idx = tileIndexIn(live.state, tx, ty);
    if (!isDoorBlock(live.state.bg[idx]) && !isDoorBlock(live.state.fg[idx])) {
      return { ok: false, message: 'No Doorway found at that tile.' };
    }
    const cleanLabel = (rawLabel ?? '').trim().slice(0, 32) || `Gateway (${targetX}, ${targetY})`;
    live.state.doorLinks = live.state.doorLinks ?? {};
    const record = {
      x: tx,
      y: ty,
      targetX: Math.floor(targetX),
      targetY: Math.floor(targetY),
      label: cleanLabel,
    };
    live.state.doorLinks[`${tx},${ty}`] = record;
    live.state.revision += 1;
    this.saveWorld(live);
    return {
      ok: true,
      doorLink: record,
      notice: `Linked Door at (${tx}, ${ty}) → (${record.targetX}, ${record.targetY}) [${cleanLabel}].`,
    };
  }

  handleUseDoor(
    live: LiveWorld,
    account: PlayerAccount,
    tx: number,
    ty: number
  ):
    | { ok: true; targetX: number; targetY: number; remote: RemotePlayerState; notice: string }
    | { ok: false; message: string } {
    if (live.state.name === 'NEXUS') {
      return { ok: false, message: 'Use the NEXUS Gateway menu to choose a destination.' };
    }
    const playerState = live.players.get(account.id);
    if (!playerState) return { ok: false, message: 'Player not in world.' };
    const link = live.state.doorLinks?.[`${tx},${ty}`];
    if (!link) {
      return { ok: false, message: 'This Doorway is not linked yet. Use a Tinker Wrench to configure target coordinates.' };
    }
    if (!inBoundsWorld(live.state, link.targetX, link.targetY)) {
      return { ok: false, message: 'Linked destination is out of bounds.' };
    }
    playerState.x = link.targetX * TILE_SIZE + (TILE_SIZE - PLAYER_WIDTH) * 0.5;
    playerState.y = (link.targetY + 1) * TILE_SIZE - PLAYER_HEIGHT;
    playerState.vx = 0;
    playerState.vy = 0;
    this.recordPlayerPose(live.state.name, account.id, {
      x: playerState.x,
      y: playerState.y,
      vx: 0,
      vy: 0,
      facing: playerState.facing,
      grounded: true,
    });
    return {
      ok: true,
      targetX: link.targetX,
      targetY: link.targetY,
      remote: playerState,
      notice: `Entered ${link.label || `Doorway → (${link.targetX}, ${link.targetY})`}!`,
    };
  }

  handleNexusTeleport(
    live: LiveWorld,
    account: PlayerAccount,
    targetX: number,
    targetY: number,
    rawLabel?: string
  ):
    | { ok: true; targetX: number; targetY: number; remote: RemotePlayerState; notice: string }
    | { ok: false; message: string } {
    if (live.state.name !== 'NEXUS') {
      return { ok: false, message: 'NEXUS Transit Door is only available inside NEXUS.' };
    }
    const playerState = live.players.get(account.id);
    if (!playerState) return { ok: false, message: 'Player not in NEXUS.' };
    const tx = Math.max(2, Math.min((live.state.width || 100) - 3, Math.floor(Number(targetX))));
    const ty = Math.max(2, Math.min((live.state.height || 60) - 3, Math.floor(Number(targetY))));
    playerState.x = tx * TILE_SIZE + (TILE_SIZE - PLAYER_WIDTH) * 0.5;
    playerState.y = (ty + 1) * TILE_SIZE - PLAYER_HEIGHT;
    playerState.vx = 0;
    playerState.vy = 0;
    this.recordPlayerPose(live.state.name, account.id, {
      x: playerState.x,
      y: playerState.y,
      vx: 0,
      vy: 0,
      facing: playerState.facing,
      grounded: true,
    });
    return {
      ok: true,
      targetX: tx,
      targetY: ty,
      remote: playerState,
      notice: `Traveled via NEXUS Multi-Way Door to ${rawLabel || `(${tx}, ${ty})`}!`,
    };
  }

  listWorldEntities(
    live: LiveWorld,
    callerAccount?: PlayerAccount | null
  ): {
    worldName: string;
    worldWidth: number;
    worldHeight: number;
    adminTx: number;
    adminTy: number;
    entities: WorldEntityDescriptor[];
  } {
    const w = worldWidth(live.state);
    const h = worldHeight(live.state);
    const entities: WorldEntityDescriptor[] = [];

    for (const p of live.players.values()) {
      const tx = Math.max(0, Math.min(w - 1, Math.floor((p.x + PLAYER_WIDTH * 0.5) / TILE_SIZE)));
      const ty = Math.max(0, Math.min(h - 1, Math.floor((p.y + PLAYER_HEIGHT - 4) / TILE_SIZE)));
      entities.push({
        entityId: p.id,
        kind: 'player',
        name: p.name,
        tx,
        ty,
        role: p.role,
        level: p.level,
      });
    }

    for (let ty = 0; ty < h; ty++) {
      for (let tx = 0; tx < w; tx++) {
        const fgId = live.state.fg[ty * w + tx];
        if (fgId === ITEM_IDS.LANDLORD_NPC || fgId === ITEM_IDS.GREENS_VENDOR_NPC) {
          entities.push({
            entityId: `npc:${fgId}:${tx},${ty}`,
            kind: 'npc',
            name:
              fgId === ITEM_IDS.LANDLORD_NPC
                ? 'Landlord · Realm Steward'
                : 'Fresh Greens Vendor',
            tx,
            ty,
            itemId: fgId,
          });
        }
      }
    }

    let adminTx = live.state.spawnX;
    let adminTy = live.state.spawnY;
    if (callerAccount) {
      const adminRemote = live.players.get(callerAccount.id);
      if (adminRemote) {
        adminTx = Math.max(
          0,
          Math.min(w - 1, Math.floor((adminRemote.x + PLAYER_WIDTH * 0.5) / TILE_SIZE))
        );
        adminTy = Math.max(
          0,
          Math.min(h - 1, Math.floor((adminRemote.y + PLAYER_HEIGHT - 4) / TILE_SIZE))
        );
      }
    }

    return {
      worldName: live.state.name,
      worldWidth: w,
      worldHeight: h,
      adminTx,
      adminTy,
      entities,
    };
  }

  handleAdminTeleportEntity(
    account: PlayerAccount,
    live: LiveWorld | null,
    opts: Parameters<typeof handleAdminTeleportEntityService>[3]
  ): ReturnType<typeof handleAdminTeleportEntityService> {
    return handleAdminTeleportEntityService(this.serviceCtx, account, live, opts);
  }

  tickBfgCollectors(now: number): Array<{
    worldName: string;
    collectorTiles: Array<{ tx: number; ty: number }>;
    harvestedTiles: Array<{ tx: number; ty: number }>;
    removedDropIds: string[];
  }> {
    const updates: Array<{
      worldName: string;
      collectorTiles: Array<{ tx: number; ty: number }>;
      harvestedTiles: Array<{ tx: number; ty: number }>;
      removedDropIds: string[];
    }> = [];

    for (const [wName, live] of this.worlds.entries()) {
      if (live.players.size === 0 || !live.state.bfgCollectors) continue;
      const collectors = Object.values(live.state.bfgCollectors);
      if (collectors.length === 0) continue;

      const collectorTiles: Array<{ tx: number; ty: number }> = [];
      const harvestedTiles: Array<{ tx: number; ty: number }> = [];
      const removedDropIds: string[] = [];

      const storeInBfg = (bfg: BfgCollectorRecord, itemId: number, qty: number) => {
        const existing = bfg.storedItems.find((s) => s.itemId === itemId);
        if (existing) existing.qty += qty;
        else bfg.storedItems.push({ itemId, qty });
      };

      for (const bfg of collectors) {
        if (!bfg.active) continue;
        let touched = false;

        // 1. Harvest mature trees within 3-tile radius (excluding soil crops which ripen into Crop Blocks)
        for (const [key, plant] of Object.entries(live.state.plants)) {
          if (isCropSeed(plant.seedId)) continue;
          if (Math.max(Math.abs(plant.x - bfg.x), Math.abs(plant.y - bfg.y)) > 3) continue;
          const growth = getPlantGrowthState(plant, now);
          if (growth.stage !== 'mature') continue;
          const seedDef = getEffectiveItemDef(plant.seedId, this.gameConfig);
          delete live.state.plants[key];
          harvestedTiles.push({ tx: plant.x, ty: plant.y });
          for (const reward of rollTreeHarvestRewards(plant.seedId, seedDef)) {
            storeInBfg(bfg, reward.itemId, reward.qty);
          }
          bfg.storedGems += 2 + Math.floor(Math.random() * 3);
          touched = true;
        }

        // 2. Magnet nearby drops within 5 tiles into buffer (skip unstackable fish drops so they retain unique weight/value)
        for (const [dropId, drop] of live.drops.entries()) {
          if (drop.fishInstanceId || isFishItem(drop.itemId)) continue;
          const dTiles = Math.hypot(
            drop.x / TILE_SIZE - (bfg.x + 0.5),
            drop.y / TILE_SIZE - (bfg.y + 0.5)
          );
          if (dTiles <= 5.2) {
            live.drops.delete(dropId);
            removedDropIds.push(dropId);
            if (drop.isGem) bfg.storedGems += drop.qty;
            else storeInBfg(bfg, drop.itemId, drop.qty);
            touched = true;
          }
        }

        if (touched) {
          collectorTiles.push({ tx: bfg.x, ty: bfg.y });
        }
      }

      if (collectorTiles.length > 0 || harvestedTiles.length > 0 || removedDropIds.length > 0) {
        live.state.revision += 1;
        this.saveWorld(live);
        updates.push({ worldName: wName, collectorTiles, harvestedTiles, removedDropIds });
      }
    }
    return updates;
  }

  handleEquipWearable(
    account: PlayerAccount,
    itemId: number
  ): { ok: true; notice: string } | { ok: false; message: string } {
    const def = getItemDef(itemId);
    const slot = getWardrobeSlotForItem(itemId);
    if (!def || !slot) {
      return { ok: false, message: 'Item is not a wearable cosmetic, handheld tool, or fishing bait.' };
    }
    const owned = account.inventory.find((s) => s.itemId === itemId);
    if (!owned || owned.qty < 1) {
      return { ok: false, message: 'You do not own that item.' };
    }

    if (slot === 'bait') {
      if (!isFishingRodItem(account.equipped.hand)) {
        return { ok: false, message: 'Equip a Fishing Rod in your Hand slot first to unlock the Bait slot.' };
      }
      if (account.equipped.bait === itemId) {
        delete account.equipped.bait;
        this.savePlayer(account);
        return { ok: true, notice: `Returned ${def.name} to Backpack.` };
      }
      account.equipped.bait = itemId;
      this.savePlayer(account);
      return { ok: true, notice: `Equipped ${def.name} in Bait slot!` };
    }

    if (account.equipped[slot] === itemId) {
      delete account.equipped[slot];
      // If unequipping a Fishing Rod from Hand slot, vanish the Bait slot and return equipped bait to inventory
      if (slot === 'hand' && isFishingRodItem(itemId) && account.equipped.bait) {
        delete account.equipped.bait;
      }
      this.savePlayer(account);
      return { ok: true, notice: `Unequipped ${def.name}.` };
    }

    account.equipped[slot] = itemId;
    // If replacing a Fishing Rod in Hand slot with a non-rod tool, vanish the Bait slot
    if (slot === 'hand' && !isFishingRodItem(itemId) && account.equipped.bait) {
      delete account.equipped.bait;
    }
    this.savePlayer(account);
    return { ok: true, notice: `Equipped ${def.name}!` };
  }

  handleUpgradeInventorySlots(
    account: PlayerAccount
  ): { ok: true; newMaxSlots: number; costGems: number; notice: string } | { ok: false; message: string } {
    const curMax = this.getMaxBackpackSlots(account);
    if (curMax >= MAX_UPGRADED_INVENTORY_SLOTS) {
      return {
        ok: false,
        message: `Backpack is already at maximum capacity (${MAX_UPGRADED_INVENTORY_SLOTS} slots).`,
      };
    }
    const costGems = getNextInventoryUpgradeCost(curMax);
    if (costGems === null) {
      return { ok: false, message: 'Maximum Backpack capacity reached.' };
    }
    if (account.gems < costGems) {
      return {
        ok: false,
        message: `Need ${costGems} Gems to expand Backpack to ${curMax + INVENTORY_UPGRADE_STEP} slots (have ${account.gems} Gems).`,
      };
    }
    account.gems -= costGems;
    const newMaxSlots = Math.min(MAX_UPGRADED_INVENTORY_SLOTS, curMax + INVENTORY_UPGRADE_STEP);
    account.maxInventorySlots = newMaxSlots;
    this.savePlayer(account);
    return {
      ok: true,
      newMaxSlots,
      costGems,
      notice: `Backpack upgraded to ${newMaxSlots} slots (+${INVENTORY_UPGRADE_STEP} slots)!`,
    };
  }

  handleFriendAction(
    account: PlayerAccount,
    action: 'send_request' | 'accept' | 'decline' | 'remove',
    targetNameOrId: string
  ): { ok: true; targetAccount?: PlayerAccount; notice: string } | { ok: false; message: string } {
    return handleFriendActionService(this.serviceCtx, account, action, targetNameOrId);
  }

  handleClaimAchievement(
    account: PlayerAccount,
    achievementId: string
  ): { ok: true; notice: string } | { ok: false; message: string } {
    return handleClaimAchievementService(this.serviceCtx, account, achievementId);
  }

  handleToggleFavoriteWorld(account: PlayerAccount, rawWorldName: string): string {
    return handleToggleFavoriteWorldService(this.serviceCtx, account, rawWorldName);
  }

  handleToggleGeneratorActive(
    live: LiveWorld,
    account: PlayerAccount,
    kind: 'atm' | 'matteragen',
    tx: number,
    ty: number,
    active: boolean
  ): { ok: true; notice: string } | { ok: false; message: string } {
    return toggleProviderActiveService(this.serviceCtx, live, account, kind, tx, ty, active, Date.now());
  }

  handleRiftAction(
    account: PlayerAccount,
    action: 'buy_permit' | 'buy_key' | 'enter_rift',
    rawTier: number
  ):
    | { ok: true; notice: string; riftWorldName?: string }
    | { ok: false; message: string } {
    return handleRiftActionService(this.serviceCtx, account, action, rawTier);
  }

  handleChat(live: LiveWorld, account: PlayerAccount, rawText: string): ChatMessage | null {
    return handleChatService(this.serviceCtx, live, account, rawText);
  }
}
