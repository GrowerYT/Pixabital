import { BEDROCK_ROWS, WORLD_HEIGHT, WORLD_TILE_COUNT, WORLD_WIDTH } from './constants.ts';
import { ITEM_IDS, type WorldSceneryTheme } from './catalog.ts';
import { getRiftTierConfig, pickWeightedRiftOreChunk, type RiftTier } from './rifts.ts';
import {
  HOMEWORLD_CORE_X,
  HOMEWORLD_CORE_Y,
  HOMEWORLD_LOOTBOX_X,
  HOMEWORLD_LOOTBOX_Y,
  HOMEWORLD_PORTAL_X,
  HOMEWORLD_PORTAL_Y,
  HOMEWORLD_SCHEMA_VERSION,
  HOMEWORLD_SURFACE_Y,
  HOMEWORLD_SYSTEM_STRIP_WIDTH,
  createDefaultReservoirState,
  getWorldSizeTierSpec,
  type HomeworldReservoirState,
  type ProviderStatus,
} from './homeworld.ts';

export interface PlantedTree {
  x: number;
  y: number;
  seedId: number;
  plantedAt: number;
  maturityAt: number;
  ownerId: string;
}

export interface WorldLockRecord {
  x: number;
  y: number;
  lockItemId: number;
  ownerId: string;
  ownerName: string;
  editors: string[]; // playerIds
  editorNames?: Record<string, string>;
  guests?: string[]; // entry-only playerIds when world stays private
  guestNames?: Record<string, string>;
  publicAccess: boolean;
}

export interface ShareLockRecord {
  x: number;
  y: number;
  itemId: number;
  width: number;
  height: number;
  ownerId: string;
  ownerName: string;
  access: Record<string, { playerName: string; permissions: import('./shareLocks.ts').ShareLockPermissions }>;
}

export interface AreaLockRecord {
  x: number;
  y: number;
  radius: number; // default 3 -> 7x7 area
  ownerId: string;
  ownerName: string;
  editors: string[];
  editorNames?: Record<string, string>;
}

export interface VendingMachineRecord {
  x: number;
  y: number;
  ownerId: string;
  ownerName: string;
  stockItemId: number;
  stockQty: number;
  priceItemId: number;
  priceQty: number;
  earningsQty: number;
}

export interface FurnaceRecord {
  x: number;
  y: number;
  ownerId: string;
  recipeId: string | null;
  startedAt: number | null;
  finishesAt: number | null;
  readyOutputItemId: number;
  readyOutputQty: number;
}

export interface OreCrusherRecord {
  x: number;
  y: number;
  ownerId: string;
  recipeId: string | null;
  batchQty: number;
  startedAt: number | null;
  finishesAt: number | null;
  readyOutputItemId: number;
  readyOutputQty: number;
}

export interface BfgCollectorRecord {
  x: number;
  y: number;
  ownerId: string;
  active: boolean;
  storedGems: number;
  storedItems: { itemId: number; qty: number }[];
}

export interface SeedPotRecord {
  x: number;
  y: number;
  hasPlant: boolean;
  placedAt?: number;
}

export interface MatteragenRecord {
  x: number;
  y: number;
  typeId: number; // 551..555
  instanceId?: string; // Unique per-placement instance identity
  level: number; // Legacy alias for cycleEfficiencyLevel (1..10)
  cycleEfficiencyLevel?: number; // Track 1: 1..10 (0%..-45% cycle duration)
  energeticEfficiencyLevel?: number; // Track 2: 1..6 (0%..-25% power draw)
  resourcefulYieldLevel?: number; // Track 3: 1..10 (yield range + bonus cell %)
  placedAtMs: number;
  lastHarvestMs: number;
  cycleStartedAtMs?: number;
  cycleDurationMs?: number;
  status?: ProviderStatus; // 'idle' | 'active' | 'ready'
  isReady: boolean;
  active?: boolean; // true only while status === 'active'
  reservedPowerMilliUnits?: number;
  storedDrops?: { itemId: number; count: number }[];
}

export interface AtmMachineRecord {
  x: number;
  y: number;
  ownerId: string;
  placedAtMs: number;
  lastHarvestMs: number;
  cycleStartedAtMs?: number;
  intervalMs: number; // 30m - 1.5h random interval per cycle
  status?: ProviderStatus; // 'idle' | 'active' | 'ready'
  isReady: boolean;
  active?: boolean; // true only while status === 'active'
  reservedPowerMilliUnits?: number; // 125 mU (1.25 Power Units) while active
  storedGems: number; // 5 - 125 Gems when ready
}

export const VAULTBOX_SLOT_COUNT = 6;

export interface VaultboxSlot {
  itemId: number;
  qty: number;
  durability?: number;
  maxDurability?: number;
  rodInstanceId?: string;
  rodUpgradeLevel?: 1 | 2 | 3;
  rodHandlingQuality?: 1 | 2 | 3 | 4 | 5;
  rodStats?: {
    reelStrength?: number;
    damagePower?: number;
    lineTensionCapacity?: number;
  };
  fishInstanceId?: string;
  fishWeightGrams?: number;
  fishSizeTier?: 'tiny' | 'small' | 'medium' | 'large' | 'huge';
  caughtDepth?: number;
  fishGemValue?: number;
}

export interface VaultboxRecord {
  x: number;
  y: number;
  ownerId: string;
  ownerName: string;
  slots: (VaultboxSlot | null)[]; // Fixed 6-tile compacted world-linked storage
}

export interface DisplayBlockRecord {
  x: number;
  y: number;
  ownerId: string;
  ownerName: string;
  item: VaultboxSlot | null; // Single showcased item unit (qty = 1)
}

export type MannequinSlotKey =
  | 'head'
  | 'face'
  | 'torso'
  | 'back'
  | 'hand'
  | 'legs'
  | 'feet'
  | 'aura';

export const MANNEQUIN_SLOT_KEYS: readonly MannequinSlotKey[] = [
  'head',
  'face',
  'torso',
  'back',
  'hand',
  'legs',
  'feet',
  'aura',
] as const;

const LEGACY_MANNEQUIN_SLOT_MAP: Readonly<Record<string, MannequinSlotKey>> = {
  head: 'head',
  helmet: 'head',
  face: 'face',
  torso: 'torso',
  chest: 'torso',
  back: 'back',
  backItem: 'back',
  cape: 'back',
  hand: 'hand',
  handItem: 'hand',
  rod: 'hand',
  legs: 'legs',
  feet: 'feet',
  boots: 'feet',
  aura: 'aura',
};

export function normalizeMannequinSlotKey(rawKey?: string | null): MannequinSlotKey | null {
  if (!rawKey) return null;
  return LEGACY_MANNEQUIN_SLOT_MAP[rawKey] ?? null;
}

export function normalizeMannequinSlots(
  rawSlots?: Record<string, VaultboxSlot | undefined> | null
): Partial<Record<MannequinSlotKey, VaultboxSlot>> {
  const normalized: Partial<Record<MannequinSlotKey, VaultboxSlot>> = {};
  if (!rawSlots || typeof rawSlots !== 'object') return normalized;
  for (const [k, val] of Object.entries(rawSlots)) {
    if (!val || typeof val.itemId !== 'number' || val.itemId <= 0 || (val.qty ?? 1) <= 0) continue;
    const mapped = normalizeMannequinSlotKey(k);
    if (!mapped) continue;
    if (!normalized[mapped]) {
      normalized[mapped] = { ...val, qty: 1 };
    }
  }
  return normalized;
}

export interface MannequinRecord {
  x: number;
  y: number;
  ownerId: string;
  ownerName: string;
  slots: Partial<Record<MannequinSlotKey, VaultboxSlot>>;
}

export interface GuestbookEntry {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: number;
}

export interface GuestbookRecord {
  x: number;
  y: number;
  ownerId: string;
  ownerName: string;
  title: string;
  entries: GuestbookEntry[];
}

export interface ArchivedFishEntry {
  fishInstanceId: string;
  itemId: number;
  fishWeightGrams: number;
  fishSizeTier: 'tiny' | 'small' | 'medium' | 'large' | 'huge';
  caughtDepth: number;
  fishGemValue: number;
  storedAt: number;
}

export interface FishArchiveRecord {
  x: number;
  y: number;
  ownerId: string;
  ownerName: string;
  fishes: ArchivedFishEntry[];
}

export interface WorldState {
  name: string;
  seed: number;
  width: number;
  height: number;
  worldKind?: 'standard' | 'mine_shaft' | 'rift';
  worldFamily?: WorldFamily;
  terraBlasted?: boolean;
  isPersonalRealm?: boolean;
  isTemporary?: boolean;
  expiresAt?: number;
  riftTier?: RiftTier;
  riftOwnerId?: string;
  riftOresMined?: number;
  riftOreQuota?: number;
  riftTotalOres?: number;
  riftCompleted?: boolean;
  spawnX: number;
  spawnY: number;
  fg: number[]; // length width * height
  bg: number[]; // length width * height
  fluidType?: number[]; // 0 = dry, 1 = water, 2 = acid
  fluidLevel?: number[]; // 0..4
  plants: Record<string, PlantedTree>; // key: `${x},${y}`
  seedPots?: Record<string, SeedPotRecord>; // key: `${x},${y}`
  matteragenEngines?: Record<string, MatteragenRecord>; // key: `${x},${y}`
  atmMachines?: Record<string, AtmMachineRecord>; // key: `${x},${y}`
  vaultboxes?: Record<string, VaultboxRecord>; // key: `${x},${y}`
  displayBlocks?: Record<string, DisplayBlockRecord>; // key: `${x},${y}`
  guestbooks?: Record<string, GuestbookRecord>; // key: `${x},${y}`
  fishArchives?: Record<string, FishArchiveRecord>; // key: `${x},${y}`
  mannequinBlocks?: Record<string, MannequinRecord>; // key: `${x},${y}`
  worldLock: WorldLockRecord | null;
  /** New rectangular area-sharing claims. */
  shareLocks?: Record<string, ShareLockRecord>; // key: `${x},${y}`
  /** Legacy data retained only for safe migration; no longer grants access. */
  areaLocks?: Record<string, AreaLockRecord>; // key: `${x},${y}`
  vendingMachines?: Record<string, VendingMachineRecord>; // key: `${x},${y}`
  furnaces?: Record<string, FurnaceRecord>; // key: `${x},${y}`
  oreCrushers?: Record<string, OreCrusherRecord>; // key: `${x},${y}`
  bfgCollectors?: Record<string, BfgCollectorRecord>; // key: `${x},${y}`
  signs?: Record<string, string>; // key: `${x},${y}`
  doorLinks?: Record<string, DoorLinkRecord>; // key: `${x},${y}`
  worldXp?: number;
  worldLevel?: number;
  coreTokens?: number;
  hasFurnaceExpansion?: boolean;
  hasVaultboxExpansion?: boolean;
  hasFishArchiveExpansion?: boolean;
  homeworldSchemaVersion?: number;
  sizeTier?: number; // 1..25
  buildWidth?: number; // 21..80 (purchased building area width, excluding 10-wide reserved strip)
  buildHeight?: number; // 20..60 (purchased building area height, excluding 6 bottom bedrock rows)
  fertilityLevel?: number; // 1..25
  powerCapacityLevel?: number; // 1..25
  reservoir?: HomeworldReservoirState;
  nexusLayoutVersion?: number;
  sceneryTheme?: WorldSceneryTheme;
  revision: number;
}

export interface DoorLinkRecord {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  label?: string;
}

export interface NexusDoorDestination {
  id: 'west_greens' | 'digichange' | 'center_plaza' | 'east_steward' | 'rift_gate';
  label: string;
  subtitle: string;
  tx: number;
  ty: number;
}

export const NEXUS_DOOR_DESTINATIONS: NexusDoorDestination[] = [
  {
    id: 'west_greens',
    label: '← Fresh Greens',
    subtitle: 'West Bay — Sell Harvested Crops for DigiBits & Buy Crop Seeds',
    tx: 38,
    ty: 29,
  },
  {
    id: 'digichange',
    label: '◈ Digichange',
    subtitle: 'Market Terminal — Live DigiBits ↔ Pixobyte Exchange',
    tx: 44,
    ty: 29,
  },
  {
    id: 'center_plaza',
    label: '⦿ Arrival Core',
    subtitle: 'Central Promenade — NEXUS Entry Portal & Gateway Airlock',
    tx: 50,
    ty: 29,
  },
  {
    id: 'east_steward',
    label: 'Realm Steward →',
    subtitle: 'East Bay — Claim Your Homeworld Sanctuary & Starter Supply Lootbox',
    tx: 58,
    ty: 29,
  },
  {
    id: 'rift_gate',
    label: '✦ Rift Gate',
    subtitle: 'Far-East Terminal — Dimensional Rift Keys & T-1..T-5 Expeditions',
    tx: 64,
    ty: 29,
  },
];

export const NEXUS_LAYOUT_VERSION = 10;

export function hashWorldSeed(name: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type WorldFamily = 'desert_blast' | 'arctic_tundra' | 'cave_blast' | 'temperate';

export function classifyWorldFamily(worldName: string): WorldFamily {
  const name = worldName.trim().toUpperCase();
  if (name.includes('DESERT') || name.includes('DUNES') || name.includes('ARID')) return 'desert_blast';
  if (name.includes('ARCTIC') || name.includes('TUNDRA') || name.includes('FROST') || name.includes('ICE')) return 'arctic_tundra';
  if (name.includes('CAVE') || name.includes('CAVERN') || name.includes('UNDERGROUND')) return 'cave_blast';
  return 'temperate';
}

export function generateWorld(
  worldName: string,
  terraBlast = false,
  options?: { isPersonalWorld?: boolean; includeStarterLootbox?: boolean }
): WorldState {
  const normalized = worldName.trim().toUpperCase() || 'START';
  const seed = hashWorldSeed(normalized);
  const rand = createRng(seed);

  // Personal Homeworld v2 Generation: West-Anchored Reserved System Strip (x=0..9) + Tier 1 21×20 Building Area (x=10..30)
  // Total actual dimensions at Tier 1: 31 × 26 (10 reserved + 21 buildable wide; 20 playable + 6 bedrock tall)
  if (options?.isPersonalWorld) {
    const tier1 = getWorldSizeTierSpec(1);
    const pWidth = tier1.actualWidth; // 31
    const pHeight = tier1.actualHeight; // 26
    const pPlayableRows = tier1.buildHeight; // 20 (bottom 6 rows y=20..25 are bedrock)
    const pTileCount = pWidth * pHeight;
    const pFg = new Array<number>(pTileCount).fill(ITEM_IDS.AIR);
    const pBg = new Array<number>(pTileCount).fill(ITEM_IDS.BG_SKY);
    const pFluidType = new Array<number>(pTileCount).fill(0);
    const pFluidLevel = new Array<number>(pTileCount).fill(0);

    for (let x = 0; x < pWidth; x++) {
      for (let y = 0; y < pHeight; y++) {
        const idx = y * pWidth + x;
        if (y >= pPlayableRows) {
          pFg[idx] = ITEM_IDS.BEDROCK;
          pBg[idx] = ITEM_IDS.GP_CAVE_BACKGROUND;
        } else if (y >= HOMEWORLD_SURFACE_Y) {
          if (x < HOMEWORLD_SYSTEM_STRIP_WIDTH) {
            // Indestructible west-side Sanctuary Plaza (0..6), Walkway (7), and Water Reservoir foundation (8..9)
            pFg[idx] = ITEM_IDS.GP_ROCK;
            pBg[idx] = ITEM_IDS.GP_ROCK_BACKGROUND;
          } else {
            // Purchased building-area soil (x = 10..30, y = 10..19)
            pFg[idx] = ITEM_IDS.GP_DIRT;
            pBg[idx] = ITEM_IDS.GP_CAVE_BACKGROUND;
          }
        } else {
          pFg[idx] = ITEM_IDS.AIR;
          pBg[idx] = ITEM_IDS.BG_SKY;
        }
      }
    }

    // Entrance Portal (1×2 anchored at (2, 9), occupying (2, 8) and (2, 9))
    pFg[HOMEWORLD_PORTAL_Y * pWidth + HOMEWORLD_PORTAL_X] = ITEM_IDS.ENTRANCE_PORTAL;

    // Homeworld Core Console directly beside Entrance Portal at (3, 9)
    pFg[HOMEWORLD_CORE_Y * pWidth + HOMEWORLD_CORE_X] = ITEM_IDS.WORLD_CORE;

    // One-Time Starter Supply Lootbox on Sanctuary Plaza at (5, 9) — unobstructed from Portal/Core/movement
    if (options.includeStarterLootbox !== false) {
      pFg[HOMEWORLD_LOOTBOX_Y * pWidth + HOMEWORLD_LOOTBOX_X] = ITEM_IDS.STARTER_LOOTBOX;
    }

    return {
      name: normalized,
      seed,
      width: pWidth,
      height: pHeight,
      worldKind: 'standard',
      worldFamily: 'temperate',
      terraBlasted: terraBlast,
      isPersonalRealm: true,
      homeworldSchemaVersion: HOMEWORLD_SCHEMA_VERSION,
      sizeTier: tier1.tier,
      buildWidth: tier1.buildWidth,
      buildHeight: tier1.buildHeight,
      fertilityLevel: 1,
      powerCapacityLevel: 1,
      reservoir: createDefaultReservoirState(Date.now()),
      spawnX: HOMEWORLD_PORTAL_X,
      spawnY: HOMEWORLD_PORTAL_Y,
      fg: pFg,
      bg: pBg,
      fluidType: pFluidType,
      fluidLevel: pFluidLevel,
      plants: {},
      seedPots: {},
      matteragenEngines: {},
      atmMachines: {},
      vaultboxes: {},
      displayBlocks: {},
      guestbooks: {},
      fishArchives: {},
      mannequinBlocks: {},
      worldLock: null,
      areaLocks: {},
      shareLocks: {},
      vendingMachines: {},
      furnaces: {},
      oreCrushers: {},
      bfgCollectors: {},
      signs: {},
      doorLinks: {},
      worldXp: 0,
      worldLevel: 1,
      coreTokens: 0,
      revision: 1,
    };
  }

  // Main System World: NEXUS — Minimalist Single-Deck Horizontal Promenade (v10)
  // Restrained 37-tile orbital deck (x = 32..68, y = 30) with clean open sky & linear station flow:
  // Fresh Greens (38) -> Pixobyte Digichange (44) -> Arrival Portal (50) & Gateway Door (52) -> Realm Steward (58) -> Rift Gate (64)
  if (normalized === 'NEXUS') {
    const nWidth = WORLD_WIDTH; // 100
    const nHeight = WORLD_HEIGHT; // 60
    const nTileCount = nWidth * nHeight;
    const nFg = new Array<number>(nTileCount).fill(ITEM_IDS.AIR);
    const nBg = new Array<number>(nTileCount).fill(ITEM_IDS.BG_SKY);
    const nFluidType = new Array<number>(nTileCount).fill(0);
    const nFluidLevel = new Array<number>(nTileCount).fill(0);

    // Bottom safety floor row (y = 59)
    for (let x = 0; x < nWidth; x++) {
      nFg[(nHeight - 1) * nWidth + x] = ITEM_IDS.BEDROCK;
    }

    const spawnX = 50;
    const mainDeckY = 30;
    const spawnY = mainDeckY - 1; // 29

    // 1. Minimalist Single-Deck Promenade (x = 32..68, y = 30; 3-material palette)
    const stationPadXs = new Set<number>([38, 44, 50, 52, 58, 64]);
    for (let x = 32; x <= 68; x++) {
      const isOuterCap = x === 32 || x === 68;
      nFg[mainDeckY * nWidth + x] = isOuterCap
        ? ITEM_IDS.SCIFI_AIRLOCK_FRAME
        : stationPadXs.has(x)
          ? ITEM_IDS.SCIFI_ION_CONDUIT
          : ITEM_IDS.SCIFI_ORBITAL_HULL;
      nBg[mainDeckY * nWidth + x] = ITEM_IDS.SCIFI_BULKHEAD_BG;
    }

    // 2. Clean 1-row Structural Spine directly beneath deck (x = 34..66, y = 31)
    for (let x = 34; x <= 66; x++) {
      const isBeamNode = x === 38 || x === 44 || x === 50 || x === 58 || x === 64;
      nFg[(mainDeckY + 1) * nWidth + x] = isBeamNode
        ? ITEM_IDS.SCIFI_ION_CONDUIT
        : ITEM_IDS.SCIFI_ORBITAL_HULL;
      nBg[(mainDeckY + 1) * nWidth + x] = ITEM_IDS.SCIFI_BULKHEAD_BG;
    }

    // 3. Minimalist Localized Station Backplates (walkways remain open cosmic warp)
    nBg[spawnY * nWidth + 38] = ITEM_IDS.SCIFI_STARFIELD_BG;
    nBg[(spawnY - 1) * nWidth + 50] = ITEM_IDS.SCIFI_STARFIELD_BG;
    nBg[spawnY * nWidth + 50] = ITEM_IDS.SCIFI_POWER_SPINE_BG;
    nBg[spawnY * nWidth + 52] = ITEM_IDS.SCIFI_TELEMETRY_BG;
    nBg[spawnY * nWidth + 58] = ITEM_IDS.SCIFI_STARFIELD_BG;
    nBg[spawnY * nWidth + 64] = ITEM_IDS.SCIFI_POWER_SPINE_BG;

    // 4. Left-to-Right Single-Deck Stations (unobstructed walkways, non-overlapping hitboxes)
    // West Market Bay: Fresh Greens Vendor NPC at (38, 29) [3x2 hitbox: x=37..39]
    nFg[spawnY * nWidth + 38] = ITEM_IDS.GREENS_VENDOR_NPC;

    // Exchange Bay: 1x2 Pixobyte Digichange Background Terminal at (44, 28..29)
    nBg[(spawnY - 1) * nWidth + 44] = ITEM_IDS.PIXOBYTE_DIGICHANGE;
    nBg[spawnY * nWidth + 44] = ITEM_IDS.PIXOBYTE_DIGICHANGE;

    // Center Arrival Sanctuary: Entrance Portal at (50, 29) & NEXUS Gateway Door at (52, 29)
    nFg[spawnY * nWidth + spawnX] = ITEM_IDS.ENTRANCE_PORTAL;
    nBg[spawnY * nWidth + 52] = ITEM_IDS.SCIFI_AIRLOCK_DOOR;

    // East Realm Bay: Realm Steward / Landlord NPC at (58, 29) [3x2 hitbox: x=57..59]
    nFg[spawnY * nWidth + 58] = ITEM_IDS.LANDLORD_NPC;

    // Far-East Rift Gate Terminal NPC at (64, 29) [3x3 hitbox: x=63..65]
    nFg[spawnY * nWidth + 64] = ITEM_IDS.RIFT_TERMINAL_NPC;

    return {
      name: normalized,
      seed,
      width: nWidth,
      height: nHeight,
      worldKind: 'standard',
      worldFamily: 'temperate',
      terraBlasted: false,
      nexusLayoutVersion: NEXUS_LAYOUT_VERSION,
      spawnX,
      spawnY,
      fg: nFg,
      bg: nBg,
      fluidType: nFluidType,
      fluidLevel: nFluidLevel,
      plants: {},
      seedPots: {},
      matteragenEngines: {},
      atmMachines: {},
      vaultboxes: {},
      displayBlocks: {},
      guestbooks: {},
      fishArchives: {},
      mannequinBlocks: {},
      worldLock: null,
      areaLocks: {},
      shareLocks: {},
      vendingMachines: {},
      furnaces: {},
      oreCrushers: {},
      bfgCollectors: {},
      signs: {},
      doorLinks: {},
      worldXp: 0,
      worldLevel: 1,
      coreTokens: 0,
      revision: 1,
    };
  }

  const fg = new Array<number>(WORLD_TILE_COUNT).fill(ITEM_IDS.AIR);
  const bg = new Array<number>(WORLD_TILE_COUNT).fill(ITEM_IDS.BG_SKY);
  const fluidType = new Array<number>(WORLD_TILE_COUNT).fill(0);
  const fluidLevel = new Array<number>(WORLD_TILE_COUNT).fill(0);

  const isFishingIsland = normalized === 'FISHING' || normalized.includes('FISH');
  const spawnX = Math.floor(WORLD_WIDTH / 2); // 50
  const baseSurfaceY = isFishingIsland ? 32 : 24;
  const blastFamilies: WorldFamily[] = ['desert_blast', 'arctic_tundra', 'cave_blast'];
  const worldFamily = terraBlast
    ? blastFamilies[hashWorldSeed(normalized + '_TERRA') % blastFamilies.length]
    : classifyWorldFamily(normalized);
  const playableRows = WORLD_HEIGHT - BEDROCK_ROWS;

  // Compute smooth rolling surface heights with a flat terrace around spawn
  const surfaceHeights = new Array<number>(WORLD_WIDTH);
  const phase1 = rand() * Math.PI * 2;
  const phase2 = rand() * Math.PI * 2;

  for (let x = 0; x < WORLD_WIDTH; x++) {
    if (isFishingIsland) {
      if (x >= 32 && x <= 68) {
        surfaceHeights[x] = 32;
      } else {
        surfaceHeights[x] = 42; // Deep ocean sides
      }
    } else {
      const distFromSpawn = Math.abs(x - spawnX);
      const flatRadius = normalized === 'NEXUS' ? 8 : 4;
      if (distFromSpawn <= flatRadius) {
        surfaceHeights[x] = baseSurfaceY;
      } else {
        const wave = Math.sin(x * 0.14 + phase1) * 2.1 + Math.cos(x * 0.06 + phase2) * 1.6;
        const blend = Math.min(1, (distFromSpawn - flatRadius) / 6);
        surfaceHeights[x] = Math.round(baseSurfaceY + wave * blend);
      }
    }
  }

  // Fill terrain using the selected world's natural block family
  for (let x = 0; x < WORLD_WIDTH; x++) {
    const sy = surfaceHeights[x];
    for (let y = 0; y < WORLD_HEIGHT; y++) {
      const idx = y * WORLD_WIDTH + x;

      if (isFishingIsland && (x < 32 || x > 68)) {
        if (y >= playableRows) {
          fg[idx] = ITEM_IDS.BEDROCK;
          bg[idx] = ITEM_IDS.GP_CAVE_BACKGROUND;
        } else if (y >= 42) {
          fg[idx] = ITEM_IDS.WATER_SOURCE;
          bg[idx] = ITEM_IDS.BG_SKY;
          fluidType[idx] = 1;
          fluidLevel[idx] = 4;
        } else {
          fg[idx] = ITEM_IDS.AIR;
          bg[idx] = ITEM_IDS.BG_SKY;
        }
        continue;
      }

      if (isFishingIsland && x >= 32 && x <= 68) {
        bg[idx] = ITEM_IDS.GP_CAVE_BACKGROUND;
        if (y >= playableRows) {
          fg[idx] = ITEM_IDS.BEDROCK;
        } else if (y === sy) {
          fg[idx] = ITEM_IDS.DESERT_SAND;
        } else if (y < sy + 8) {
          fg[idx] = ITEM_IDS.DESERT_SAND;
        } else {
          fg[idx] = ITEM_IDS.RED_SANDSTONE;
        }
        continue;
      }

      // Bottom 6 rows (y = 54..59) are unbreakable bedrock
      if (y >= playableRows) {
        fg[idx] = ITEM_IDS.BEDROCK;
        bg[idx] = ITEM_IDS.GP_CAVE_BACKGROUND;
        continue;
      }

      if (y < sy) {
        fg[idx] = ITEM_IDS.AIR;
        bg[idx] = ITEM_IDS.BG_SKY;
      } else if (worldFamily === 'desert_blast') {
        bg[idx] = ITEM_IDS.GP_CAVE_BACKGROUND;
        if (y === sy) fg[idx] = rand() < 0.18 ? ITEM_IDS.DESERT_GRAVEL : ITEM_IDS.DESERT_SAND;
        else if (y < sy + 7) fg[idx] = ITEM_IDS.DESERT_SAND;
        else if (y < 46) {
          const r = rand();
          fg[idx] = r < 0.14 ? ITEM_IDS.RED_SANDSTONE : r < 0.28 ? ITEM_IDS.DESERT_GRAVEL : r < 0.48 ? ITEM_IDS.DESERT_HARDPAN : ITEM_IDS.DESERT_SAND;
        } else {
          const r = rand();
          fg[idx] = r < 0.10 ? ITEM_IDS.SALT_CRUST : r < 0.38 ? ITEM_IDS.RED_SANDSTONE : ITEM_IDS.DESERT_HARDPAN;
        }
      } else if (worldFamily === 'arctic_tundra') {
        bg[idx] = ITEM_IDS.GP_CAVE_BACKGROUND;
        if (y === sy) fg[idx] = rand() < 0.16 ? ITEM_IDS.FROST_ROCK : ITEM_IDS.FROST_SNOW;
        else if (y < sy + 5) fg[idx] = rand() < 0.22 ? ITEM_IDS.FROZEN_DIRT : ITEM_IDS.PACKED_SNOW;
        else if (y < 46) {
          const r = rand();
          fg[idx] = r < 0.18 ? ITEM_IDS.GLACIER_ICE : r < 0.42 ? ITEM_IDS.FROST_ROCK : ITEM_IDS.PERMAFROST;
        } else {
          const r = rand();
          fg[idx] = r < 0.12 ? ITEM_IDS.BLUE_ICE : r < 0.45 ? ITEM_IDS.GLACIER_ICE : ITEM_IDS.PERMAFROST;
        }
      } else if (worldFamily === 'cave_blast') {
        bg[idx] = ITEM_IDS.CAVE_BACKGROUND_WALL;
        if (y === sy) fg[idx] = ITEM_IDS.CAVE_GRAVEL;
        else if (y < sy + 7) fg[idx] = rand() < 0.25 ? ITEM_IDS.UNDERGROUND_CLAY : ITEM_IDS.CAVE_LIMESTONE;
        else if (y < 46) {
          const r = rand();
          fg[idx] = r < 0.30 ? ITEM_IDS.GRANITE : r < 0.62 ? ITEM_IDS.CAVE_SHALE : ITEM_IDS.CAVE_LIMESTONE;
        } else {
          const r = rand();
          fg[idx] = r < 0.44 ? ITEM_IDS.GRANITE : r < 0.72 ? ITEM_IDS.CAVE_SHALE : ITEM_IDS.CAVE_LIMESTONE;
        }
      } else if (y === sy) {
        fg[idx] = ITEM_IDS.GP_GRASS;
        bg[idx] = ITEM_IDS.GP_CAVE_BACKGROUND;
      } else if (y < sy + 7) {
        fg[idx] = ITEM_IDS.GP_DIRT;
        bg[idx] = ITEM_IDS.GP_CAVE_BACKGROUND;
      } else if (y < 46) {
        const r = rand();
        if (r < 0.035) fg[idx] = ITEM_IDS.GP_ROCK;
        else if (r < 0.16 && y < sy + 14) fg[idx] = ITEM_IDS.GP_DIRT;
        else if (r < 0.05 && y > sy + 10) fg[idx] = ITEM_IDS.AIR;
        else fg[idx] = ITEM_IDS.GP_ROCK;
        bg[idx] = ITEM_IDS.GP_CAVE_BACKGROUND;
      } else {
        const r = rand();
        fg[idx] = r < 0.15 ? ITEM_IDS.GP_LAVA : ITEM_IDS.GP_ROCK;
        bg[idx] = ITEM_IDS.GP_CAVE_BACKGROUND;
      }
    }
  }

  // Add biome-appropriate surface vegetation and formations away from spawn terrace
  for (let x = 6; x < WORLD_WIDTH - 6; x++) {
    if (Math.abs(x - spawnX) <= (normalized === 'NEXUS' ? 8 : 6)) continue;
    const roll = rand();
    const sy = surfaceHeights[x];
    if (worldFamily === 'desert_blast') {
      if (roll < 0.10) {
        fg[(sy - 1) * WORLD_WIDTH + x] = ITEM_IDS.CACTUS;
        if (rand() < 0.45 && x + 1 < WORLD_WIDTH) fg[(sy - 1) * WORLD_WIDTH + x + 1] = ITEM_IDS.DRY_ROOT;
        x += 2;
      } else if (roll < 0.16) {
        fg[(sy - 1) * WORLD_WIDTH + x] = ITEM_IDS.DUNE_GRASS;
      }
    } else if (worldFamily === 'arctic_tundra') {
      if (roll < 0.09) {
        fg[(sy - 1) * WORLD_WIDTH + x] = ITEM_IDS.ICICLE;
      }
    } else if (worldFamily === 'cave_blast') {
      if (roll < 0.075) fg[(sy - 1) * WORLD_WIDTH + x] = ITEM_IDS.STALAGMITE;
      else if (roll < 0.15 && sy > 2) fg[(sy - 2) * WORLD_WIDTH + x] = ITEM_IDS.STALACTITE;
    } else if (roll < 0.095) {
      const trunkH = 3 + Math.floor(rand() * 2);
      for (let h = 1; h <= trunkH; h++) {
        const ty = sy - h;
        if (ty > 2) fg[ty * WORLD_WIDTH + x] = ITEM_IDS.GP_WOOD_BLOCK;
      }
      const topY = sy - trunkH;
      for (let lx = -1; lx <= 1; lx++) {
        for (let ly = -1; ly <= 0; ly++) {
          const tx = x + lx;
          const ty = topY + ly;
          if (tx >= 0 && tx < WORLD_WIDTH && ty >= 1 && fg[ty * WORLD_WIDTH + tx] === ITEM_IDS.AIR) {
            fg[ty * WORLD_WIDTH + tx] = ITEM_IDS.GP_BUSH;
          }
        }
      }
      x += 4;
    }
  }

  // Place Entrance Portal at spawnX, one tile above surface
  const spawnY = surfaceHeights[spawnX] - 1;
  fg[spawnY * WORLD_WIDTH + spawnX] = ITEM_IDS.ENTRANCE_PORTAL;

  // Nexus has two permanent 3x2 market stands on opposite sides of the spawn plaza:
  // Landlord Realm Steward on the right (spawnX + 5) and Fresh Greens Vendor on the left (spawnX - 6).
  if (normalized === 'NEXUS') {
    const landlordX = Math.min(WORLD_WIDTH - 4, spawnX + 5);
    const landlordY = surfaceHeights[landlordX] - 1;
    fg[landlordY * WORLD_WIDTH + landlordX] = ITEM_IDS.LANDLORD_NPC;

    const greensX = Math.max(3, spawnX - 6);
    const greensY = surfaceHeights[greensX] - 1;
    fg[greensY * WORLD_WIDTH + greensX] = ITEM_IDS.GREENS_VENDOR_NPC;
  }

  // Place a helpful welcome GrowPixel sign at spawnX - 2
  const signX = spawnX - 2;
  const signY = surfaceHeights[signX] - 1;
  fg[signY * WORLD_WIDTH + signX] = ITEM_IDS.GP_SIGN;

  return {
    name: normalized,
    seed,
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    worldKind: 'standard',
    worldFamily,
    terraBlasted: terraBlast,
    spawnX,
    spawnY,
    fg,
    bg,
    fluidType,
    fluidLevel,
    plants: {},
    seedPots: {},
    matteragenEngines: {},
    atmMachines: {},
    vaultboxes: {},
    displayBlocks: {},
    guestbooks: {},
    fishArchives: {},
    mannequinBlocks: {},
    worldLock: null,
    areaLocks: {},
    shareLocks: {},
    vendingMachines: {},
    furnaces: {},
    oreCrushers: {},
    bfgCollectors: {},
    signs: {
      [`${signX},${signY}`]: `Welcome to ${normalized}! Mine blocks for seeds & gems, fish pools, or smelt at a Stone Furnace.`,
    },
    worldXp: 0,
    worldLevel: 1,
    revision: 1,
  };
}

/**
 * Ephemeral 50×150 vertical Mining Shaft expedition world.
 * Stratified into Upper Limestone (8..40), Middle Shale (41..85), Crystal Granite (86..122), and Deep Obsidian (123..143).
 */
export function generateMineShaft(shaftName: string, ownerName: string, durationMs = 10 * 60_000): WorldState {
  const normalized = shaftName.trim().toUpperCase() || 'MINE-SHAFT';
  const seed = hashWorldSeed(`${normalized}_${Date.now()}`);
  const rand = createRng(seed);

  const width = 50;
  const height = 150;
  const total = width * height;
  const fg = new Array<number>(total).fill(ITEM_IDS.AIR);
  const bg = new Array<number>(total).fill(ITEM_IDS.CAVE_BACKGROUND_WALL);
  const fluidType = new Array<number>(total).fill(0);
  const fluidLevel = new Array<number>(total).fill(0);

  const spawnX = 25;
  const spawnY = 7;

  // Stratified stone layers
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (x === 0 || x === width - 1 || y >= height - BEDROCK_ROWS) {
        fg[idx] = ITEM_IDS.BEDROCK;
        bg[idx] = ITEM_IDS.GP_CAVE_BACKGROUND;
        continue;
      }
      if (y < 8) {
        fg[idx] = ITEM_IDS.AIR;
        bg[idx] = ITEM_IDS.CAVE_BACKGROUND_WALL;
        continue;
      }
      const r = rand();
      if (y < 42) {
        // Upper Limestone & Copper / Coal stratum
        if (r < 0.08) fg[idx] = ITEM_IDS.COAL_VEIN;
        else if (r < 0.16) fg[idx] = ITEM_IDS.COPPER_VEIN;
        else fg[idx] = r < 0.4 ? ITEM_IDS.CAVE_GRAVEL : ITEM_IDS.CAVE_LIMESTONE;
      } else if (y < 86) {
        // Middle Shale & Iron / Copper stratum
        if (r < 0.06) fg[idx] = ITEM_IDS.COAL_VEIN;
        else if (r < 0.13) fg[idx] = ITEM_IDS.COPPER_VEIN;
        else if (r < 0.23) fg[idx] = ITEM_IDS.IRON_VEIN;
        else fg[idx] = r < 0.55 ? ITEM_IDS.CAVE_SHALE : ITEM_IDS.CAVE_LIMESTONE;
      } else if (y < 122) {
        // Deep Granite stratum
        if (r < 0.05) fg[idx] = ITEM_IDS.ORE_CHUNK_COAL;
        else if (r < 0.13) fg[idx] = ITEM_IDS.ORE_CHUNK_IRON;
        else if (r < 0.24) fg[idx] = ITEM_IDS.ORE_CHUNK_DIAMOND;
        else fg[idx] = r < 0.65 ? ITEM_IDS.GRANITE : ITEM_IDS.CAVE_SHALE;
      } else {
        // Abyssal Core
        if (r < 0.10) fg[idx] = ITEM_IDS.ORE_CHUNK_PLATINUM;
        else if (r < 0.23) fg[idx] = ITEM_IDS.ORE_CHUNK_COSMONITE;
        else fg[idx] = ITEM_IDS.GP_LAVA_ROCK;
      }
    }
  }

  // Carve winding vertical shaft pockets & wooden ladder platforms
  let cx = spawnX;
  for (let y = spawnY + 1; y < height - BEDROCK_ROWS - 4; y += 5) {
    cx = Math.max(6, Math.min(width - 7, cx + Math.round((rand() - 0.5) * 10)));
    const pocketW = 3 + Math.floor(rand() * 3);
    const pocketH = 3 + Math.floor(rand() * 2);
    for (let dy = 0; dy < pocketH; dy++) {
      for (let dx = -pocketW; dx <= pocketW; dx++) {
        const px = cx + dx;
        const py = y + dy;
        if (px > 1 && px < width - 2 && py > 8 && py < height - BEDROCK_ROWS - 1) {
          fg[py * width + px] = ITEM_IDS.AIR;
        }
      }
    }
    // Wooden walkway platform
    for (let dx = -2; dx <= 2; dx++) {
      const px = cx + dx;
      if (px > 1 && px < width - 2) {
        fg[(y + pocketH - 1) * width + px] = ITEM_IDS.GP_WOODEN_PLATFORM;
      }
    }
    // Small water or deep acid pools inside caverns for risky mining / subterranean fishing
    if (rand() < 0.35 && y > 22) {
      const fKind = y > 105 ? 2 : 1;
      for (let dx = -1; dx <= 1; dx++) {
        const pIdx = (y + pocketH - 2) * width + (cx + dx);
        if (fg[pIdx] === ITEM_IDS.AIR) {
          fg[pIdx] = fKind === 2 ? ITEM_IDS.ACID_SOURCE : ITEM_IDS.WATER_SOURCE;
          fluidType[pIdx] = fKind;
          fluidLevel[pIdx] = 4;
        }
      }
    }
  }

  // Clear spawn chamber at y=4..8 around x=20..30
  for (let y = 4; y <= 7; y++) {
    for (let x = spawnX - 4; x <= spawnX + 4; x++) {
      fg[y * width + x] = ITEM_IDS.AIR;
    }
  }
  for (let x = spawnX - 4; x <= spawnX + 4; x++) {
    fg[8 * width + x] = x >= spawnX - 1 && x <= spawnX + 1 ? ITEM_IDS.GP_WOODEN_PLATFORM : ITEM_IDS.CAVE_LIMESTONE;
  }
  fg[spawnY * width + spawnX] = ITEM_IDS.ENTRANCE_PORTAL;

  return {
    name: normalized,
    seed,
    width,
    height,
    worldKind: 'mine_shaft',
    expiresAt: Date.now() + durationMs,
    spawnX,
    spawnY,
    fg,
    bg,
    fluidType,
    fluidLevel,
    plants: {},
    worldLock: null,
    areaLocks: {},
    vendingMachines: {},
    furnaces: {},
    oreCrushers: {},
    bfgCollectors: {},
    signs: {
      [`${spawnX - 2},${spawnY}`]: `Mine Shaft Expedition (${ownerName}) — Mine Ore Chunks!`,
    },
    revision: 1,
  };
}

/**
 * Generates an ephemeral 50×50 Temporary Rift Minigame World for Tiers 1..5.
 * - Spawns player in the exact center (25, 25) inside a small circular hollow chamber (big enough for player + little extra).
 * - Remainder of the 50×50 cavern is packed with breakable dropless RIFT_STONE filler blocks
 *   and randomly scattered tougher Ore Chunks from the tier's progressive ore pool.
 * - Wiped completely when the player exits or the timer expires.
 */
export function generateRiftWorld(
  riftWorldName: string,
  ownerName: string,
  ownerId: string,
  tier: RiftTier
): WorldState {
  const cfg = getRiftTierConfig(tier);
  const normalized = riftWorldName.trim().toUpperCase() || `RIFT-T${tier}`;
  const seed = hashWorldSeed(`${normalized}_${Date.now()}_${tier}`);
  const rand = createRng(seed);

  const width = 50;
  const height = 50;
  const total = width * height;
  const fg = new Array<number>(total).fill(ITEM_IDS.RIFT_STONE);
  const bg = new Array<number>(total).fill(ITEM_IDS.CAVE_BACKGROUND_WALL);
  const fluidType = new Array<number>(total).fill(0);
  const fluidLevel = new Array<number>(total).fill(0);

  const centerX = 25;
  const centerY = 25;
  const chamberRadiusSq = 7.2; // radius ~2.68 tiles -> small circular chamber around player (~5 tiles wide)
  const oreChance = 0.145 + (tier - 1) * 0.008;
  let totalOres = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      // Sealed bedrock outer containment perimeter
      if (x === 0 || x === width - 1 || y === 0 || y === height - 1) {
        fg[idx] = ITEM_IDS.BEDROCK;
        bg[idx] = ITEM_IDS.GP_CAVE_BACKGROUND;
        continue;
      }

      const dx = x - centerX;
      const dy = y - centerY;
      const distSq = dx * dx + dy * dy;

      // Small circular spawn chamber right at the center of the 50×50 world
      if (distSq <= chamberRadiusSq) {
        fg[idx] = ITEM_IDS.AIR;
        continue;
      }

      // Scatter tougher Ore Chunks randomly through the Rift Stone
      if (rand() < oreChance) {
        fg[idx] = pickWeightedRiftOreChunk(tier, rand);
        totalOres += 1;
      } else {
        fg[idx] = ITEM_IDS.RIFT_STONE;
      }
    }
  }

  // Place a small 3-tile landing platform directly under spawn (24..26, 26) so the player can drop down or jump up freely
  for (let px = centerX - 1; px <= centerX + 1; px++) {
    fg[(centerY + 1) * width + px] = ITEM_IDS.GP_WOODEN_PLATFORM;
  }

  // Place exit Entrance Portal right at center spawn (25, 25)
  fg[centerY * width + centerX] = ITEM_IDS.ENTRANCE_PORTAL;

  // Guarantee at least cfg.oreQuota + 15 ore chunks exist so quota is always achievable
  const minRequiredOres = Math.max(cfg.oreQuota + 15, 36);
  let safety = 0;
  while (totalOres < minRequiredOres && safety < 2000) {
    safety += 1;
    const rx = 2 + Math.floor(rand() * (width - 4));
    const ry = 2 + Math.floor(rand() * (height - 4));
    const dx = rx - centerX;
    const dy = ry - centerY;
    if (dx * dx + dy * dy <= chamberRadiusSq + 2) continue;
    const idx = ry * width + rx;
    if (fg[idx] === ITEM_IDS.RIFT_STONE) {
      fg[idx] = pickWeightedRiftOreChunk(tier, rand);
      totalOres += 1;
    }
  }

  return {
    name: normalized,
    seed,
    width,
    height,
    worldKind: 'rift',
    worldFamily: 'cave_blast',
    expiresAt: Date.now() + cfg.durationMs,
    riftTier: tier,
    riftOwnerId: ownerId,
    riftOresMined: 0,
    riftOreQuota: cfg.oreQuota,
    riftTotalOres: totalOres,
    riftCompleted: false,
    spawnX: centerX,
    spawnY: centerY,
    fg,
    bg,
    fluidType,
    fluidLevel,
    plants: {},
    seedPots: {},
    matteragenEngines: {},
    atmMachines: {},
    vaultboxes: {},
    displayBlocks: {},
    guestbooks: {},
    fishArchives: {},
    mannequinBlocks: {},
    worldLock: null,
    areaLocks: {},
    shareLocks: {},
    vendingMachines: {},
    furnaces: {},
    oreCrushers: {},
    bfgCollectors: {},
    signs: {},
    doorLinks: {},
    worldXp: 0,
    worldLevel: 1,
    revision: 1,
  };
}

