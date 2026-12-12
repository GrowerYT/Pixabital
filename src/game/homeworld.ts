import { BEDROCK_ROWS } from './constants.ts';
import {
  ITEM_IDS,
  MATTERAGEN_TIER_FILTER_DEFAULTS,
  getFarmablesByTier,
  getMatteragenIntervalMs,
  getMatteragenTier,
  type MatteragenTierFilterConfig,
} from './catalog.ts';
import type { AtmMachineRecord, MatteragenRecord, WorldState } from './worldGen.ts';

// ---------------------------------------------------------------------------
// Homeworld v2 Spatial & Schema Constants
// ---------------------------------------------------------------------------

export const HOMEWORLD_SCHEMA_VERSION = 2;

/**
 * West-anchored reserved system footprint: x = 0..9 (10 tiles wide).
 * Never counted toward purchased building-area dimensions (x = 10 .. 10 + buildW - 1).
 */
export const HOMEWORLD_SYSTEM_STRIP_WIDTH = 10;
export const HOMEWORLD_SURFACE_Y = 10;

// Sanctuary Plaza (7-wide indestructible foundation: x = 0..6, y = 10)
export const HOMEWORLD_SANCTUARY_MIN_X = 0;
export const HOMEWORLD_SANCTUARY_MAX_X = 6;
export const HOMEWORLD_PORTAL_X = 2;
export const HOMEWORLD_PORTAL_Y = HOMEWORLD_SURFACE_Y - 1; // 9 (1×2 portal occupies y=8..9)
export const HOMEWORLD_CORE_X = 3;
export const HOMEWORLD_CORE_Y = HOMEWORLD_SURFACE_Y - 1; // 9
export const HOMEWORLD_LOOTBOX_X = 5;
export const HOMEWORLD_LOOTBOX_Y = HOMEWORLD_SURFACE_Y - 1; // 9
export const HOMEWORLD_WALKWAY_X = 7;

// Water Reservoir (2×3 passable structure: x = 8..9, y = 7..9, foundation at y = 10)
export const HOMEWORLD_RESERVOIR_MIN_X = 8;
export const HOMEWORLD_RESERVOIR_MAX_X = 9;
export const HOMEWORLD_RESERVOIR_MIN_Y = HOMEWORLD_SURFACE_Y - 3; // 7
export const HOMEWORLD_RESERVOIR_MAX_Y = HOMEWORLD_SURFACE_Y - 1; // 9

export const POWER_MILLI_UNIT_SCALE = 100; // 1.00 Power Unit = 100 mU; 1.25 U = 125 mU
export const RESERVOIR_ML_PER_LITER = 1000;

export const MAX_WORLD_SIZE_TIER = 25;
export const MAX_FERTILITY_LEVEL = 25;
export const MAX_RESERVOIR_CAPACITY_LEVEL = 50;
export const MAX_RESERVOIR_REPLENISH_LEVEL = 50;
export const MAX_POWER_CAPACITY_LEVEL = 25;

export const MAX_MATTERAGEN_CYCLE_LEVEL = 10;
export const MAX_MATTERAGEN_ENERGETIC_LEVEL = 6;
export const MAX_MATTERAGEN_YIELD_LEVEL = 10;

export type ProviderStatus = 'idle' | 'active' | 'ready';

export interface HomeworldReservoirState {
  storedMl: number;
  capacityLevel: number; // 1..50
  replenishLevel: number; // 1..50
  lastUpdatedAtMs: number;
  partialElapsedMs: number;
}

// ---------------------------------------------------------------------------
// Track 1 — World Size Progression (25 Tiers: T1 21×20 -> T25 80×60)
// ---------------------------------------------------------------------------

export interface WorldSizeTierSpec {
  tier: number;
  buildWidth: number;
  buildHeight: number;
  actualWidth: number;
  actualHeight: number;
  upgradeDigibits: number; // cost to advance FROM this tier to tier + 1 (0 at T25)
  upgradeCoreTokens: number;
}

const WORLD_SIZE_BUILD_DIMS: ReadonlyArray<readonly [number, number]> = [
  [21, 20], // T1
  [22, 22], // T2
  [23, 23], // T3
  [24, 24], // T4
  [25, 25], // T5
  [30, 26], // T6
  [31, 27], // T7
  [32, 28], // T8
  [33, 29], // T9
  [34, 30], // T10
  [40, 35], // T11
  [42, 36], // T12
  [44, 37], // T13
  [46, 38], // T14
  [48, 39], // T15
  [50, 40], // T16
  [53, 42], // T17
  [56, 44], // T18
  [59, 46], // T19
  [62, 48], // T20
  [65, 50], // T21
  [69, 52], // T22
  [73, 55], // T23
  [77, 57], // T24
  [80, 60], // T25
];

export const WORLD_SIZE_TIERS: readonly WorldSizeTierSpec[] = WORLD_SIZE_BUILD_DIMS.map(
  ([buildWidth, buildHeight], idx) => {
    const tier = idx + 1;
    const isMax = tier >= MAX_WORLD_SIZE_TIER;
    return {
      tier,
      buildWidth,
      buildHeight,
      actualWidth: HOMEWORLD_SYSTEM_STRIP_WIDTH + buildWidth,
      actualHeight: buildHeight + BEDROCK_ROWS,
      upgradeDigibits: isMax ? 0 : Math.round((450 * Math.pow(1.19, tier - 1)) / 25) * 25,
      upgradeCoreTokens: isMax ? 0 : tier < 5 ? 0 : Math.ceil((tier - 3) / 2),
    };
  }
);

export function getWorldSizeTierSpec(tier: number): WorldSizeTierSpec {
  const clamped = Math.max(1, Math.min(MAX_WORLD_SIZE_TIER, Math.floor(tier || 1)));
  return WORLD_SIZE_TIERS[clamped - 1];
}

// ---------------------------------------------------------------------------
// Track 2A — Ground Fertility (25 Levels)
// ---------------------------------------------------------------------------

export interface FertilityLevelSpec {
  level: number;
  maxPlowedPlots: number;
  bonusHarvestYieldPct: number;
  upgradeDigibits: number; // cost to advance FROM this level to level + 1 (0 at Lv.25)
  upgradeCoreTokens: number;
}

export const FERTILITY_LEVELS: readonly FertilityLevelSpec[] = Array.from(
  { length: MAX_FERTILITY_LEVEL },
  (_, idx) => {
    const level = idx + 1;
    const isMax = level >= MAX_FERTILITY_LEVEL;
    return {
      level,
      maxPlowedPlots: 10 + (level - 1) * 5,
      bonusHarvestYieldPct: (level - 1) * 2,
      upgradeDigibits: isMax ? 0 : Math.round((250 * Math.pow(1.18, level - 1)) / 25) * 25,
      upgradeCoreTokens: isMax ? 0 : level < 6 ? 0 : Math.ceil((level - 4) / 3),
    };
  }
);

export function getFertilityLevelSpec(level: number): FertilityLevelSpec {
  const clamped = Math.max(1, Math.min(MAX_FERTILITY_LEVEL, Math.floor(level || 1)));
  return FERTILITY_LEVELS[clamped - 1];
}

// ---------------------------------------------------------------------------
// Track 2B — Water Reservoir (50 Storage Levels + 50 Replenishment Levels)
// ---------------------------------------------------------------------------

export interface ReservoirCapacitySpec {
  level: number;
  maxLiters: number;
  maxMl: number;
  upgradeDigibits: number; // cost to advance FROM this level to level + 1 (0 at Lv.50)
  upgradePixobytes: number;
}

export const RESERVOIR_CAPACITY_LEVELS: readonly ReservoirCapacitySpec[] = Array.from(
  { length: MAX_RESERVOIR_CAPACITY_LEVEL },
  (_, idx) => {
    const level = idx + 1;
    const isMax = level >= MAX_RESERVOIR_CAPACITY_LEVEL;
    const maxLiters =
      level === 1
        ? 30
        : level === MAX_RESERVOIR_CAPACITY_LEVEL
          ? 3500
          : Math.round(30 + (3500 - 30) * Math.pow((level - 1) / 49, 1.55));
    return {
      level,
      maxLiters,
      maxMl: maxLiters * RESERVOIR_ML_PER_LITER,
      upgradeDigibits: isMax ? 0 : Math.round((120 * Math.pow(1.095, level - 1)) / 10) * 10,
      upgradePixobytes: isMax ? 0 : level < 25 ? 0 : Math.floor((level - 20) / 5),
    };
  }
);

export function getReservoirCapacitySpec(level: number): ReservoirCapacitySpec {
  const clamped = Math.max(1, Math.min(MAX_RESERVOIR_CAPACITY_LEVEL, Math.floor(level || 1)));
  return RESERVOIR_CAPACITY_LEVELS[clamped - 1];
}

export interface ReservoirReplenishSpec {
  level: number;
  litersPerTick: number;
  stepMl: number;
  intervalSec: number;
  intervalMs: number;
  upgradeDigibits: number; // cost to advance FROM this level to level + 1 (0 at Lv.50)
  upgradePixobytes: number;
}

export const RESERVOIR_REPLENISH_LEVELS: readonly ReservoirReplenishSpec[] = Array.from(
  { length: MAX_RESERVOIR_REPLENISH_LEVEL },
  (_, idx) => {
    const level = idx + 1;
    const isMax = level >= MAX_RESERVOIR_REPLENISH_LEVEL;
    const litersPerTick =
      level === 1
        ? 1.85
        : level === MAX_RESERVOIR_REPLENISH_LEVEL
          ? 3.85
          : Number((1.85 + 2.0 * ((level - 1) / 49)).toFixed(2));
    const intervalSec =
      level === 1
        ? 80.0
        : level === MAX_RESERVOIR_REPLENISH_LEVEL
          ? 1.75
          : Number((80 * Math.pow(1.75 / 80, (level - 1) / 49)).toFixed(2));
    return {
      level,
      litersPerTick,
      stepMl: Math.round(litersPerTick * RESERVOIR_ML_PER_LITER),
      intervalSec,
      intervalMs: Math.round(intervalSec * 1000),
      upgradeDigibits: isMax ? 0 : Math.round((150 * Math.pow(1.098, level - 1)) / 10) * 10,
      upgradePixobytes: isMax ? 0 : level < 25 ? 0 : Math.floor((level - 20) / 5),
    };
  }
);

export function getReservoirReplenishSpec(level: number): ReservoirReplenishSpec {
  const clamped = Math.max(1, Math.min(MAX_RESERVOIR_REPLENISH_LEVEL, Math.floor(level || 1)));
  return RESERVOIR_REPLENISH_LEVELS[clamped - 1];
}

export function createDefaultReservoirState(nowMs = Date.now()): HomeworldReservoirState {
  const cap = getReservoirCapacitySpec(1);
  return {
    storedMl: cap.maxMl,
    capacityLevel: 1,
    replenishLevel: 1,
    lastUpdatedAtMs: nowMs,
    partialElapsedMs: 0,
  };
}

/**
 * Authoritative, offline-safe Water Reservoir replenishment simulation.
 * Strictly clamps at maxMl and resets partialElapsedMs = 0 when full so no phantom ticks bank while full.
 */
export function syncReservoirState(
  reservoir: HomeworldReservoirState | undefined | null,
  nowMs = Date.now()
): HomeworldReservoirState {
  const base = reservoir ?? createDefaultReservoirState(nowMs);
  const capacityLevel = Math.max(1, Math.min(MAX_RESERVOIR_CAPACITY_LEVEL, Math.floor(base.capacityLevel || 1)));
  const replenishLevel = Math.max(1, Math.min(MAX_RESERVOIR_REPLENISH_LEVEL, Math.floor(base.replenishLevel || 1)));
  const cap = getReservoirCapacitySpec(capacityLevel);
  const rep = getReservoirReplenishSpec(replenishLevel);

  let storedMl = Math.max(0, Math.min(cap.maxMl, Math.floor(base.storedMl ?? 0)));
  let partialElapsedMs = Math.max(0, Math.floor(base.partialElapsedMs ?? 0));
  const lastUpdatedAtMs = Number.isFinite(base.lastUpdatedAtMs) ? Math.floor(base.lastUpdatedAtMs) : nowMs;

  if (storedMl >= cap.maxMl) {
    return {
      storedMl: cap.maxMl,
      capacityLevel,
      replenishLevel,
      lastUpdatedAtMs: nowMs,
      partialElapsedMs: 0,
    };
  }

  const deltaMs = Math.max(0, nowMs - lastUpdatedAtMs);
  const totalElapsedMs = partialElapsedMs + deltaMs;
  const ticks = Math.floor(totalElapsedMs / rep.intervalMs);

  if (ticks > 0) {
    storedMl = Math.min(cap.maxMl, storedMl + ticks * rep.stepMl);
  }

  if (storedMl >= cap.maxMl) {
    storedMl = cap.maxMl;
    partialElapsedMs = 0;
  } else {
    partialElapsedMs = totalElapsedMs % rep.intervalMs;
  }

  return {
    storedMl,
    capacityLevel,
    replenishLevel,
    lastUpdatedAtMs: nowMs,
    partialElapsedMs,
  };
}

export function drainReservoirMl(
  reservoir: HomeworldReservoirState,
  amountMl: number,
  nowMs = Date.now()
): { ok: boolean; reservoir: HomeworldReservoirState; reason?: string } {
  const synced = syncReservoirState(reservoir, nowMs);
  const need = Math.max(0, Math.floor(amountMl));
  if (synced.storedMl < need) {
    return {
      ok: false,
      reservoir: synced,
      reason: `Reservoir requires ${formatLitersFromMl(need)} L (${formatLitersFromMl(synced.storedMl)} L available).`,
    };
  }
  const wasFull = synced.storedMl >= getReservoirCapacitySpec(synced.capacityLevel).maxMl;
  return {
    ok: true,
    reservoir: {
      ...synced,
      storedMl: synced.storedMl - need,
      partialElapsedMs: wasFull ? 0 : synced.partialElapsedMs,
      lastUpdatedAtMs: nowMs,
    },
  };
}

export function formatLitersFromMl(ml: number): string {
  return (Math.max(0, ml) / RESERVOIR_ML_PER_LITER).toFixed(2);
}

// ---------------------------------------------------------------------------
// Track 3 — Production Power Capacity (25 Levels: 20 U -> 350 U)
// ---------------------------------------------------------------------------

export interface PowerCapacityLevelSpec {
  level: number;
  maxPowerUnits: number;
  maxPowerMilliUnits: number;
  upgradeDigibits: number; // cost to advance FROM this level to level + 1 (0 at Lv.25)
  upgradeCoreTokens: number;
}

export const POWER_CAPACITY_LEVELS: readonly PowerCapacityLevelSpec[] = Array.from(
  { length: MAX_POWER_CAPACITY_LEVEL },
  (_, idx) => {
    const level = idx + 1;
    const isMax = level >= MAX_POWER_CAPACITY_LEVEL;
    const maxPowerUnits =
      level === 1
        ? 20
        : level === MAX_POWER_CAPACITY_LEVEL
          ? 350
          : Math.round(20 + (350 - 20) * Math.pow((level - 1) / 24, 1.15));
    return {
      level,
      maxPowerUnits,
      maxPowerMilliUnits: maxPowerUnits * POWER_MILLI_UNIT_SCALE,
      upgradeDigibits: isMax ? 0 : Math.round((350 * Math.pow(1.185, level - 1)) / 25) * 25,
      upgradeCoreTokens: isMax ? 0 : level < 4 ? 0 : Math.ceil((level - 2) / 3),
    };
  }
);

export function getPowerCapacitySpec(level: number): PowerCapacityLevelSpec {
  const clamped = Math.max(1, Math.min(MAX_POWER_CAPACITY_LEVEL, Math.floor(level || 1)));
  return POWER_CAPACITY_LEVELS[clamped - 1];
}

export function formatPowerUnits(milliUnits: number): string {
  const units = Math.max(0, milliUnits) / POWER_MILLI_UNIT_SCALE;
  return Number.isInteger(units) ? units.toFixed(0) : units.toFixed(2).replace(/0$/, '');
}

export function formatPowerUnitsFixed(milliUnits: number): string {
  return (Math.max(0, milliUnits) / POWER_MILLI_UNIT_SCALE).toFixed(2);
}

// ---------------------------------------------------------------------------
// Provider Registry & Matteragen 3-Track Upgrade System
// ---------------------------------------------------------------------------

export type ProviderCategory = 'generalized' | 'improvable';

export interface ProviderRegistryEntry {
  itemId: number;
  kind: 'atm' | 'matteragen';
  category: ProviderCategory;
  name: string;
  basePowerMilliUnits: number;
}

export const ATM_POWER_MILLI_UNITS = 125; // Exact 1.25 Power Units (Decision 4 — Option B)

export const PROVIDER_REGISTRY: Readonly<Record<number, ProviderRegistryEntry>> = {
  [ITEM_IDS.ATM_MACHINE]: {
    itemId: ITEM_IDS.ATM_MACHINE,
    kind: 'atm',
    category: 'generalized',
    name: 'ATM Machine',
    basePowerMilliUnits: ATM_POWER_MILLI_UNITS,
  },
  [ITEM_IDS.MATTERAGEN_BOTANICAL]: {
    itemId: ITEM_IDS.MATTERAGEN_BOTANICAL,
    kind: 'matteragen',
    category: 'improvable',
    name: 'Botanical Matteragen',
    basePowerMilliUnits: 1000, // 10.00 U
  },
  [ITEM_IDS.MATTERAGEN_GEOMINERAL]: {
    itemId: ITEM_IDS.MATTERAGEN_GEOMINERAL,
    kind: 'matteragen',
    category: 'improvable',
    name: 'Geomineral Matteragen',
    basePowerMilliUnits: 1500, // 15.00 U
  },
  [ITEM_IDS.MATTERAGEN_LUMINESCENT]: {
    itemId: ITEM_IDS.MATTERAGEN_LUMINESCENT,
    kind: 'matteragen',
    category: 'improvable',
    name: 'Luminescent Matteragen',
    basePowerMilliUnits: 2000, // 20.00 U
  },
  [ITEM_IDS.MATTERAGEN_ARCANE]: {
    itemId: ITEM_IDS.MATTERAGEN_ARCANE,
    kind: 'matteragen',
    category: 'improvable',
    name: 'Arcane Matteragen',
    basePowerMilliUnits: 2500, // 25.00 U
  },
  [ITEM_IDS.MATTERAGEN_COSMIC]: {
    itemId: ITEM_IDS.MATTERAGEN_COSMIC,
    kind: 'matteragen',
    category: 'improvable',
    name: 'Cosmic Matteragen',
    basePowerMilliUnits: 3000, // 30.00 U
  },
};

export function getProviderRegistryEntry(itemId: number): ProviderRegistryEntry | null {
  return PROVIDER_REGISTRY[itemId] ?? null;
}

export function isMatteragenItemId(itemId: number): boolean {
  return itemId >= ITEM_IDS.MATTERAGEN_BOTANICAL && itemId <= ITEM_IDS.MATTERAGEN_COSMIC;
}

export type MatteragenUpgradeTrack = 'cycle' | 'energetic' | 'yield';

export interface MatteragenTrackUpgradeCost {
  coreTokens: number;
  digibits: number;
}

const MATTERAGEN_CYCLE_COSTS: Readonly<Record<number, readonly [number, number]>> = {
  1: [3, 300],
  2: [5, 550],
  3: [7, 900],
  4: [10, 1400],
  5: [13, 2100],
  6: [16, 3000],
  7: [20, 4200],
  8: [25, 5800],
  9: [30, 8000],
};

const MATTERAGEN_ENERGETIC_COSTS: Readonly<Record<number, readonly [number, number]>> = {
  1: [4, 500],
  2: [8, 1100],
  3: [12, 2200],
  4: [18, 4000],
  5: [25, 6800],
};

const MATTERAGEN_YIELD_COSTS: Readonly<Record<number, readonly [number, number]>> = {
  1: [3, 350],
  2: [5, 650],
  3: [8, 1050],
  4: [11, 1650],
  5: [14, 2500],
  6: [18, 3600],
  7: [22, 5000],
  8: [27, 6800],
  9: [34, 9200],
};

export interface MatteragenYieldSpec {
  level: number;
  minUnits: number;
  maxUnits: number;
  bonusCellChancePct: number;
}

const MATTERAGEN_YIELD_TABLE: ReadonlyArray<readonly [number, number, number]> = [
  [1, 4, 0],  // Lv.1
  [1, 4, 10], // Lv.2
  [2, 4, 15], // Lv.3
  [2, 5, 15], // Lv.4
  [2, 5, 25], // Lv.5
  [3, 5, 30], // Lv.6
  [3, 6, 35], // Lv.7
  [3, 6, 50], // Lv.8
  [4, 7, 60], // Lv.9
  [4, 8, 75], // Lv.10
];

export function getMatteragenCycleLevel(rec?: Partial<MatteragenRecord> | null): number {
  const raw = rec?.cycleEfficiencyLevel ?? rec?.level ?? 1;
  return Math.max(1, Math.min(MAX_MATTERAGEN_CYCLE_LEVEL, Math.floor(raw || 1)));
}

export function getMatteragenEnergeticLevel(rec?: Partial<MatteragenRecord> | null): number {
  const raw = rec?.energeticEfficiencyLevel ?? 1;
  return Math.max(1, Math.min(MAX_MATTERAGEN_ENERGETIC_LEVEL, Math.floor(raw || 1)));
}

export function getMatteragenYieldLevel(rec?: Partial<MatteragenRecord> | null): number {
  const raw = rec?.resourcefulYieldLevel ?? 1;
  return Math.max(1, Math.min(MAX_MATTERAGEN_YIELD_LEVEL, Math.floor(raw || 1)));
}

export function getMatteragenCycleReductionPct(cycleLevel: number): number {
  const clamped = Math.max(1, Math.min(MAX_MATTERAGEN_CYCLE_LEVEL, Math.floor(cycleLevel || 1)));
  return (clamped - 1) * 5; // 0% .. 45%
}

export function getEffectiveMatteragenCycleMs(typeId: number, cycleLevel = 1): number {
  const baseMs = getMatteragenIntervalMs(typeId);
  const reductionPct = getMatteragenCycleReductionPct(cycleLevel);
  return Math.max(60_000, Math.round((baseMs * (100 - reductionPct)) / 100));
}

export function getMatteragenPowerReductionPct(energeticLevel: number): number {
  const clamped = Math.max(1, Math.min(MAX_MATTERAGEN_ENERGETIC_LEVEL, Math.floor(energeticLevel || 1)));
  return (clamped - 1) * 5; // 0% .. 25%
}

export function getEffectiveMatteragenPowerMilliUnits(typeId: number, energeticLevel = 1): number {
  const entry = getProviderRegistryEntry(typeId);
  const baseMu = entry?.basePowerMilliUnits ?? 1000;
  const reductionPct = getMatteragenPowerReductionPct(energeticLevel);
  return Math.max(25, Math.round((baseMu * (100 - reductionPct)) / 100));
}

export function getMatteragenYieldSpec(yieldLevel = 1): MatteragenYieldSpec {
  const clamped = Math.max(1, Math.min(MAX_MATTERAGEN_YIELD_LEVEL, Math.floor(yieldLevel || 1)));
  const [minUnits, maxUnits, bonusCellChancePct] = MATTERAGEN_YIELD_TABLE[clamped - 1];
  return { level: clamped, minUnits, maxUnits, bonusCellChancePct };
}

export function getMatteragenTrackUpgradeCost(
  track: MatteragenUpgradeTrack,
  currentLevel: number
): MatteragenTrackUpgradeCost | null {
  const lv = Math.floor(currentLevel || 1);
  if (track === 'cycle') {
    const pair = MATTERAGEN_CYCLE_COSTS[lv];
    return pair ? { coreTokens: pair[0], digibits: pair[1] } : null;
  }
  if (track === 'energetic') {
    const pair = MATTERAGEN_ENERGETIC_COSTS[lv];
    return pair ? { coreTokens: pair[0], digibits: pair[1] } : null;
  }
  const pair = MATTERAGEN_YIELD_COSTS[lv];
  return pair ? { coreTokens: pair[0], digibits: pair[1] } : null;
}

export function getProviderStatus(rec?: { status?: ProviderStatus; isReady?: boolean; active?: boolean } | null): ProviderStatus {
  if (!rec) return 'idle';
  if (rec.status === 'ready' || rec.isReady) return 'ready';
  if (rec.status === 'active' || rec.active === true) return 'active';
  return 'idle';
}

export function rollMatteragenYieldV2(
  typeId: number,
  yieldLevel = 1,
  customFilter?: Partial<MatteragenTierFilterConfig>,
  rng: () => number = Math.random
): { itemId: number; count: number }[] {
  const tier = getMatteragenTier(typeId);
  const pool = getFarmablesByTier(tier);
  if (pool.length === 0) return [];

  const yieldSpec = getMatteragenYieldSpec(yieldLevel);
  const baseFilter = MATTERAGEN_TIER_FILTER_DEFAULTS[tier];
  const minUnits = yieldSpec.minUnits;
  const maxUnits = yieldSpec.maxUnits;
  const weights = customFilter?.volumeWeightsPct ?? baseFilter.volumeWeightsPct;
  const totalWeight = weights.reduce((sum, w) => sum + Math.max(0, Number(w) || 0), 0);

  const span = maxUnits - minUnits + 1;
  let totalUnits = minUnits + Math.min(span - 1, Math.floor(Math.max(0, Math.min(0.9999999, rng())) * span));
  if (yieldSpec.bonusCellChancePct > 0 && rng() * 100 < yieldSpec.bonusCellChancePct) {
    totalUnits += 1;
  }

  const countsByItemId = new Map<number, number>();
  for (let u = 0; u < totalUnits; u++) {
    let chosenIdx = 0;
    if (totalWeight > 0) {
      let cursor = Math.max(0, Math.min(0.9999999, rng())) * totalWeight;
      chosenIdx = pool.length - 1;
      for (let i = 0; i < pool.length; i++) {
        cursor -= Math.max(0, Number(weights[i]) || 0);
        if (cursor <= 0) {
          chosenIdx = i;
          break;
        }
      }
    } else {
      chosenIdx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
    }
    const picked = pool[chosenIdx];
    if (picked) {
      countsByItemId.set(picked.id, (countsByItemId.get(picked.id) ?? 0) + 1);
    }
  }

  return Array.from(countsByItemId.entries()).map(([itemId, count]) => ({ itemId, count }));
}

// ---------------------------------------------------------------------------
// Homeworld Spatial, Power, and Plowed-Plot Pure Queries
// ---------------------------------------------------------------------------

export function isHomeworldV2(world?: Pick<WorldState, 'isPersonalRealm' | 'homeworldSchemaVersion'> | null): boolean {
  return Boolean(world && world.isPersonalRealm && (world.homeworldSchemaVersion ?? 1) >= HOMEWORLD_SCHEMA_VERSION);
}

export function isInReservedSystemStrip(
  world?: Pick<WorldState, 'isPersonalRealm' | 'homeworldSchemaVersion'> | null,
  tx?: number
): boolean {
  if (!isHomeworldV2(world) || typeof tx !== 'number') return false;
  return tx >= 0 && tx < HOMEWORLD_SYSTEM_STRIP_WIDTH;
}

export function isWaterReservoirAt(
  world?: Pick<WorldState, 'isPersonalRealm' | 'homeworldSchemaVersion'> | null,
  tx?: number,
  ty?: number
): boolean {
  if (!isHomeworldV2(world) || typeof tx !== 'number' || typeof ty !== 'number') return false;
  return (
    tx >= HOMEWORLD_RESERVOIR_MIN_X &&
    tx <= HOMEWORLD_RESERVOIR_MAX_X &&
    ty >= HOMEWORLD_RESERVOIR_MIN_Y &&
    ty <= HOMEWORLD_RESERVOIR_MAX_Y
  );
}

export function isHomeworldSanctuaryTile(
  world?: Pick<WorldState, 'isPersonalRealm' | 'homeworldSchemaVersion'> | null,
  tx?: number,
  ty?: number
): boolean {
  if (!isHomeworldV2(world) || typeof tx !== 'number' || typeof ty !== 'number') return false;
  // Entire west system strip foundation at y >= SURFACE_Y is protected
  if (tx >= 0 && tx < HOMEWORLD_SYSTEM_STRIP_WIDTH && ty >= HOMEWORLD_SURFACE_Y) return true;
  // Portal 1×2 (2, 8..9) and Core Console (3, 9) + headroom (3, 8)
  if (tx === HOMEWORLD_PORTAL_X && (ty === HOMEWORLD_PORTAL_Y || ty === HOMEWORLD_PORTAL_Y - 1)) return true;
  if (tx === HOMEWORLD_CORE_X && (ty === HOMEWORLD_CORE_Y || ty === HOMEWORLD_CORE_Y - 1)) return true;
  // Water Reservoir 2×3 (8..9, 7..9)
  if (isWaterReservoirAt(world, tx, ty)) return true;
  return false;
}

export function isHomeworldSanctuaryHeadroom(
  world?: Pick<WorldState, 'isPersonalRealm' | 'homeworldSchemaVersion'> | null,
  tx?: number,
  ty?: number
): boolean {
  if (!isHomeworldV2(world) || typeof tx !== 'number' || typeof ty !== 'number') return false;
  // Keep Sanctuary Plaza + Walkway + Reservoir strip clear of player builds/placements above ground
  return tx >= 0 && tx < HOMEWORLD_SYSTEM_STRIP_WIDTH && ty >= 0 && ty < HOMEWORLD_SURFACE_Y;
}

export function isInHomeworldBuildArea(
  world?: Pick<WorldState, 'isPersonalRealm' | 'homeworldSchemaVersion' | 'width' | 'height'> | null,
  tx?: number,
  ty?: number
): boolean {
  if (!world || !isHomeworldV2(world) || typeof tx !== 'number' || typeof ty !== 'number') return false;
  const playableHeight = Math.max(0, world.height - BEDROCK_ROWS);
  return tx >= HOMEWORLD_SYSTEM_STRIP_WIDTH && tx < world.width && ty >= 0 && ty < playableHeight;
}

export function countActivePlowedPlots(world?: Pick<WorldState, 'fg'> | null): number {
  if (!world?.fg) return 0;
  let count = 0;
  for (let i = 0; i < world.fg.length; i++) {
    if (world.fg[i] === ITEM_IDS.PLOWED_DIRT_SOIL) count += 1;
  }
  return count;
}

export interface HomeworldPowerBreakdownItem {
  key: string;
  tx: number;
  ty: number;
  kind: 'atm' | 'matteragen';
  itemId: number;
  name: string;
  status: ProviderStatus;
  powerMilliUnits: number;
  reservedPowerMilliUnits: number;
  instanceId?: string;
}

export interface HomeworldPowerSummary {
  level: number;
  maxMilliUnits: number;
  allocatedMilliUnits: number;
  availableMilliUnits: number;
  activeCount: number;
  totalProviders: number;
  providers: HomeworldPowerBreakdownItem[];
}

export function getHomeworldPowerSummary(
  world?: Pick<WorldState, 'powerCapacityLevel' | 'matteragenEngines' | 'atmMachines'> | null
): HomeworldPowerSummary {
  const level = Math.max(1, Math.min(MAX_POWER_CAPACITY_LEVEL, Math.floor(world?.powerCapacityLevel ?? 1)));
  const maxMilliUnits = getPowerCapacitySpec(level).maxPowerMilliUnits;
  const providers: HomeworldPowerBreakdownItem[] = [];
  let allocatedMilliUnits = 0;
  let activeCount = 0;

  for (const [key, eng] of Object.entries(world?.matteragenEngines ?? {})) {
    const status = getProviderStatus(eng);
    const drawMu = getEffectiveMatteragenPowerMilliUnits(eng.typeId, getMatteragenEnergeticLevel(eng));
    const reserved = status === 'active' ? (eng.reservedPowerMilliUnits ?? drawMu) : 0;
    if (status === 'active') {
      allocatedMilliUnits += reserved;
      activeCount += 1;
    }
    const entry = getProviderRegistryEntry(eng.typeId);
    providers.push({
      key,
      tx: eng.x,
      ty: eng.y,
      kind: 'matteragen',
      itemId: eng.typeId,
      name: entry?.name ?? 'Matteragen',
      status,
      powerMilliUnits: drawMu,
      reservedPowerMilliUnits: reserved,
      instanceId: eng.instanceId,
    });
  }

  for (const [key, atm] of Object.entries(world?.atmMachines ?? {})) {
    const status = getProviderStatus(atm);
    const reserved = status === 'active' ? (atm.reservedPowerMilliUnits ?? ATM_POWER_MILLI_UNITS) : 0;
    if (status === 'active') {
      allocatedMilliUnits += reserved;
      activeCount += 1;
    }
    providers.push({
      key,
      tx: atm.x,
      ty: atm.y,
      kind: 'atm',
      itemId: ITEM_IDS.ATM_MACHINE,
      name: 'ATM Machine',
      status,
      powerMilliUnits: ATM_POWER_MILLI_UNITS,
      reservedPowerMilliUnits: reserved,
    });
  }

  return {
    level,
    maxMilliUnits,
    allocatedMilliUnits,
    availableMilliUnits: Math.max(0, maxMilliUnits - allocatedMilliUnits),
    activeCount,
    totalProviders: providers.length,
    providers,
  };
}

// ---------------------------------------------------------------------------
// West-Anchored World Size Expansion (Decision 2 — Option B: dx = 0, dy = 0)
// ---------------------------------------------------------------------------

export interface HomeworldResizeResult {
  width: number;
  height: number;
  buildWidth: number;
  buildHeight: number;
  sizeTier: number;
  fg: number[];
  bg: number[];
  fluidType: number[];
  fluidLevel: number[];
}

/**
 * Expands a Homeworld v2 grid strictly EASTWARD (+X) and DOWNWARD (+Y).
 * - Preserves ALL existing playable tiles, entities, plants, machines, locks, signs, drops, and spawn at exact (x, y) (dx = 0, dy = 0).
 * - Converts reclaimed old bottom BEDROCK rows into GP_DIRT/GP_CAVE_BACKGROUND in building area (x >= 10)
 *   and GP_ROCK/GP_ROCK_BACKGROUND in the reserved west system foundation pillar (x < 10).
 * - Reconstructs BEDROCK_ROWS (6) solid BEDROCK rows at y = newPlayableH .. newHeight - 1.
 */
export function expandHomeworldGrid(
  world: Pick<WorldState, 'width' | 'height' | 'fg' | 'bg' | 'fluidType' | 'fluidLevel' | 'sizeTier'>,
  nextTier: number
): HomeworldResizeResult {
  const spec = getWorldSizeTierSpec(nextTier);
  const oldW = world.width;
  const oldH = world.height;
  const oldPlayableH = Math.max(0, oldH - BEDROCK_ROWS);

  const newW = spec.actualWidth;
  const newH = spec.actualHeight;
  const newPlayableH = spec.buildHeight;

  if (newW < oldW || newH < oldH) {
    throw new Error(`Homeworld resize cannot shrink (${oldW}x${oldH} -> ${newW}x${newH}).`);
  }

  const total = newW * newH;
  const fg = new Array<number>(total).fill(ITEM_IDS.AIR);
  const bg = new Array<number>(total).fill(ITEM_IDS.BG_SKY);
  const fluidType = new Array<number>(total).fill(0);
  const fluidLevel = new Array<number>(total).fill(0);

  const oldFluidType = world.fluidType;
  const oldFluidLevel = world.fluidLevel;

  for (let y = 0; y < newH; y++) {
    for (let x = 0; x < newW; x++) {
      const dstIdx = y * newW + x;

      // 1. New bottom bedrock boundary (always exact BEDROCK_ROWS rows at bottom)
      if (y >= newPlayableH) {
        fg[dstIdx] = ITEM_IDS.BEDROCK;
        bg[dstIdx] = ITEM_IDS.GP_CAVE_BACKGROUND;
        continue;
      }

      // 2. Existing playable area: copy verbatim with dx = 0, dy = 0
      if (x < oldW && y < oldPlayableH) {
        const srcIdx = y * oldW + x;
        fg[dstIdx] = world.fg[srcIdx] ?? ITEM_IDS.AIR;
        bg[dstIdx] = world.bg[srcIdx] ?? ITEM_IDS.BG_SKY;
        if (oldFluidType) fluidType[dstIdx] = oldFluidType[srcIdx] ?? 0;
        if (oldFluidLevel) fluidLevel[dstIdx] = oldFluidLevel[srcIdx] ?? 0;
        continue;
      }

      // 3. Reclaimed downward rows or newly added eastward columns inside playable height
      if (y < HOMEWORLD_SURFACE_Y) {
        fg[dstIdx] = ITEM_IDS.AIR;
        bg[dstIdx] = ITEM_IDS.BG_SKY;
      } else if (x < HOMEWORLD_SYSTEM_STRIP_WIDTH) {
        // West system foundation pillar extends cleanly down to new bedrock
        fg[dstIdx] = ITEM_IDS.GP_ROCK;
        bg[dstIdx] = ITEM_IDS.GP_ROCK_BACKGROUND;
      } else {
        fg[dstIdx] = ITEM_IDS.GP_DIRT;
        bg[dstIdx] = ITEM_IDS.GP_CAVE_BACKGROUND;
      }
    }
  }

  return {
    width: newW,
    height: newH,
    buildWidth: spec.buildWidth,
    buildHeight: spec.buildHeight,
    sizeTier: spec.tier,
    fg,
    bg,
    fluidType,
    fluidLevel,
  };
}

export function createMatteragenInstanceId(nowMs = Date.now()): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `MG-${nowMs.toString(36).toUpperCase()}-${rand}`;
}

export function normalizeAtmRecord(rec: AtmMachineRecord): AtmMachineRecord {
  const status = getProviderStatus(rec);
  return {
    ...rec,
    status,
    isReady: status === 'ready',
    active: status === 'active',
    reservedPowerMilliUnits: status === 'active' ? (rec.reservedPowerMilliUnits ?? ATM_POWER_MILLI_UNITS) : 0,
  };
}

export function normalizeMatteragenRecord(rec: MatteragenRecord): MatteragenRecord {
  const cycleEfficiencyLevel = getMatteragenCycleLevel(rec);
  const energeticEfficiencyLevel = getMatteragenEnergeticLevel(rec);
  const resourcefulYieldLevel = getMatteragenYieldLevel(rec);
  const status = getProviderStatus(rec);
  const drawMu = getEffectiveMatteragenPowerMilliUnits(rec.typeId, energeticEfficiencyLevel);
  const cycleDurationMs = getEffectiveMatteragenCycleMs(rec.typeId, cycleEfficiencyLevel);
  return {
    ...rec,
    instanceId: rec.instanceId || createMatteragenInstanceId(rec.placedAtMs || Date.now()),
    level: cycleEfficiencyLevel,
    cycleEfficiencyLevel,
    energeticEfficiencyLevel,
    resourcefulYieldLevel,
    status,
    isReady: status === 'ready',
    active: status === 'active',
    cycleDurationMs,
    reservedPowerMilliUnits: status === 'active' ? (rec.reservedPowerMilliUnits ?? drawMu) : 0,
  };
}
