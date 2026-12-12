import { ITEM_IDS } from './catalog.ts';

export type RiftTier = 1 | 2 | 3 | 4 | 5;

export interface RiftOrePoolEntry {
  chunkItemId: number;
  oreItemId: number;
  weight: number;
}

export interface RiftTierConfig {
  tier: RiftTier;
  keyItemId: number;
  keyName: string;
  label: string;
  pixobyteCost: number;
  requiredPrevTier: RiftTier | null;
  requiredPrevCompletions: number;
  permitGemCost: number;
  oreQuota: number;
  durationMs: number;
  accentHex: string;
  orePool: readonly RiftOrePoolEntry[];
}

export const CANONICAL_ORE_ITEM_IDS: readonly number[] = [
  ITEM_IDS.RAW_COAL_ORE,
  ITEM_IDS.RAW_COPPER_ORE,
  ITEM_IDS.RAW_IRON_ORE,
  ITEM_IDS.RAW_SILVER_ORE,
  ITEM_IDS.RAW_DIAMOND_ORE,
  ITEM_IDS.RAW_PLATINUM_ORE,
  ITEM_IDS.RAW_COSMONITE_ORE,
  ITEM_IDS.RAW_DIVINIUM_ORE,
];

export const RIFT_ORE_CHUNK_IDS: readonly number[] = [
  ITEM_IDS.ORE_CHUNK_COAL,
  ITEM_IDS.ORE_CHUNK_COPPER,
  ITEM_IDS.ORE_CHUNK_IRON,
  ITEM_IDS.ORE_CHUNK_SILVER,
  ITEM_IDS.ORE_CHUNK_DIAMOND,
  ITEM_IDS.ORE_CHUNK_PLATINUM,
  ITEM_IDS.ORE_CHUNK_COSMONITE,
  ITEM_IDS.ORE_CHUNK_DIVINIUM,
];

const RIFT_ORE_CHUNK_SET = new Set<number>(RIFT_ORE_CHUNK_IDS);

export function isRiftOreChunk(itemId: number): boolean {
  return RIFT_ORE_CHUNK_SET.has(itemId);
}

export const RIFT_TIER_CONFIGS: readonly RiftTierConfig[] = [
  {
    tier: 1,
    keyItemId: ITEM_IDS.GATE_KEY_I,
    keyName: 'T-1 Key',
    label: 'Tier 1 Rift',
    pixobyteCost: 25,
    requiredPrevTier: null,
    requiredPrevCompletions: 0,
    permitGemCost: 0,
    oreQuota: 12,
    durationMs: 8 * 60_000,
    accentHex: '#94a3b8',
    orePool: [
      { chunkItemId: ITEM_IDS.ORE_CHUNK_COAL, oreItemId: ITEM_IDS.RAW_COAL_ORE, weight: 50 },
      { chunkItemId: ITEM_IDS.ORE_CHUNK_COPPER, oreItemId: ITEM_IDS.RAW_COPPER_ORE, weight: 35 },
      { chunkItemId: ITEM_IDS.ORE_CHUNK_IRON, oreItemId: ITEM_IDS.RAW_IRON_ORE, weight: 15 },
    ],
  },
  {
    tier: 2,
    keyItemId: ITEM_IDS.GATE_KEY_II,
    keyName: 'T-2 Key',
    label: 'Tier 2 Rift',
    pixobyteCost: 50,
    requiredPrevTier: 1,
    requiredPrevCompletions: 100,
    permitGemCost: 50_000,
    oreQuota: 16,
    durationMs: 9 * 60_000,
    accentHex: '#34d399',
    orePool: [
      { chunkItemId: ITEM_IDS.ORE_CHUNK_COPPER, oreItemId: ITEM_IDS.RAW_COPPER_ORE, weight: 40 },
      { chunkItemId: ITEM_IDS.ORE_CHUNK_IRON, oreItemId: ITEM_IDS.RAW_IRON_ORE, weight: 40 },
      { chunkItemId: ITEM_IDS.ORE_CHUNK_SILVER, oreItemId: ITEM_IDS.RAW_SILVER_ORE, weight: 20 },
    ],
  },
  {
    tier: 3,
    keyItemId: ITEM_IDS.GATE_KEY_III,
    keyName: 'T-3 Key',
    label: 'Tier 3 Rift',
    pixobyteCost: 75,
    requiredPrevTier: 2,
    requiredPrevCompletions: 150,
    permitGemCost: 100_000,
    oreQuota: 20,
    durationMs: 10 * 60_000,
    accentHex: '#38bdf8',
    orePool: [
      { chunkItemId: ITEM_IDS.ORE_CHUNK_IRON, oreItemId: ITEM_IDS.RAW_IRON_ORE, weight: 35 },
      { chunkItemId: ITEM_IDS.ORE_CHUNK_SILVER, oreItemId: ITEM_IDS.RAW_SILVER_ORE, weight: 40 },
      { chunkItemId: ITEM_IDS.ORE_CHUNK_DIAMOND, oreItemId: ITEM_IDS.RAW_DIAMOND_ORE, weight: 25 },
    ],
  },
  {
    tier: 4,
    keyItemId: ITEM_IDS.GATE_KEY_IV,
    keyName: 'T-4 Key',
    label: 'Tier 4 Rift',
    pixobyteCost: 100,
    requiredPrevTier: 3,
    requiredPrevCompletions: 200,
    permitGemCost: 150_000,
    oreQuota: 24,
    durationMs: 11 * 60_000,
    accentHex: '#c084fc',
    orePool: [
      { chunkItemId: ITEM_IDS.ORE_CHUNK_SILVER, oreItemId: ITEM_IDS.RAW_SILVER_ORE, weight: 25 },
      { chunkItemId: ITEM_IDS.ORE_CHUNK_DIAMOND, oreItemId: ITEM_IDS.RAW_DIAMOND_ORE, weight: 35 },
      { chunkItemId: ITEM_IDS.ORE_CHUNK_PLATINUM, oreItemId: ITEM_IDS.RAW_PLATINUM_ORE, weight: 25 },
      { chunkItemId: ITEM_IDS.ORE_CHUNK_COSMONITE, oreItemId: ITEM_IDS.RAW_COSMONITE_ORE, weight: 15 },
    ],
  },
  {
    tier: 5,
    keyItemId: ITEM_IDS.GATE_KEY_V,
    keyName: 'T-5 Key',
    label: 'Tier 5 Rift',
    pixobyteCost: 150,
    requiredPrevTier: 4,
    requiredPrevCompletions: 300,
    permitGemCost: 250_000,
    oreQuota: 28,
    durationMs: 12 * 60_000,
    accentHex: '#fbbf24',
    orePool: [
      { chunkItemId: ITEM_IDS.ORE_CHUNK_DIAMOND, oreItemId: ITEM_IDS.RAW_DIAMOND_ORE, weight: 25 },
      { chunkItemId: ITEM_IDS.ORE_CHUNK_PLATINUM, oreItemId: ITEM_IDS.RAW_PLATINUM_ORE, weight: 30 },
      { chunkItemId: ITEM_IDS.ORE_CHUNK_COSMONITE, oreItemId: ITEM_IDS.RAW_COSMONITE_ORE, weight: 28 },
      { chunkItemId: ITEM_IDS.ORE_CHUNK_DIVINIUM, oreItemId: ITEM_IDS.RAW_DIVINIUM_ORE, weight: 17 },
    ],
  },
];

export function isValidRiftTier(value: unknown): value is RiftTier {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}

export function getRiftTierConfig(tier: number): RiftTierConfig {
  const clamped = Math.max(1, Math.min(5, Math.round(Number(tier) || 1))) as RiftTier;
  return RIFT_TIER_CONFIGS[clamped - 1];
}

export function getRiftTierForKeyItemId(itemId: number): RiftTier | null {
  const found = RIFT_TIER_CONFIGS.find((c) => c.keyItemId === itemId);
  return found ? found.tier : null;
}

export interface RiftUnlockStatus {
  tier: RiftTier;
  unlocked: boolean;
  prevTier: RiftTier | null;
  prevCompletions: number;
  requiredPrevCompletions: number;
  meetsCompletionReq: boolean;
  requiresPermit: boolean;
  hasPermit: boolean;
  permitGemCost: number;
  pixobyteCost: number;
  canBuyPermitNow: boolean;
}

export function getRiftUnlockStatus(
  tier: RiftTier,
  completions?: Record<number, number> | null,
  permits?: Record<number, boolean> | null
): RiftUnlockStatus {
  const cfg = getRiftTierConfig(tier);
  if (cfg.tier === 1) {
    return {
      tier: 1,
      unlocked: true,
      prevTier: null,
      prevCompletions: 0,
      requiredPrevCompletions: 0,
      meetsCompletionReq: true,
      requiresPermit: false,
      hasPermit: true,
      permitGemCost: 0,
      pixobyteCost: cfg.pixobyteCost,
      canBuyPermitNow: false,
    };
  }
  const prevTier = cfg.requiredPrevTier!;
  const prevCompletions = Math.max(0, Math.floor(Number(completions?.[prevTier] ?? 0)));
  const meetsCompletionReq = prevCompletions >= cfg.requiredPrevCompletions;
  const hasPermit = Boolean(permits?.[cfg.tier]);
  const unlocked = meetsCompletionReq && hasPermit;
  return {
    tier: cfg.tier,
    unlocked,
    prevTier,
    prevCompletions,
    requiredPrevCompletions: cfg.requiredPrevCompletions,
    meetsCompletionReq,
    requiresPermit: true,
    hasPermit,
    permitGemCost: cfg.permitGemCost,
    pixobyteCost: cfg.pixobyteCost,
    canBuyPermitNow: meetsCompletionReq && !hasPermit,
  };
}

export function canPurchaseRiftPermit(
  tier: RiftTier,
  completions: Record<number, number> | undefined | null,
  permits: Record<number, boolean> | undefined | null,
  gems: number
): { ok: true; cost: number } | { ok: false; reason: string } {
  const cfg = getRiftTierConfig(tier);
  if (cfg.tier === 1 || cfg.permitGemCost <= 0) {
    return { ok: false, reason: 'T-1 Key does not require a permit.' };
  }
  const status = getRiftUnlockStatus(cfg.tier, completions, permits);
  if (status.hasPermit) {
    return { ok: false, reason: `Tier ${cfg.tier} Permit is already owned.` };
  }
  if (!status.meetsCompletionReq) {
    return {
      ok: false,
      reason: `Complete ${cfg.requiredPrevCompletions} T-${status.prevTier} Rifts first (${status.prevCompletions}/${cfg.requiredPrevCompletions}).`,
    };
  }
  if (gems < cfg.permitGemCost) {
    return {
      ok: false,
      reason: `Need ${cfg.permitGemCost.toLocaleString()} Gems for the Tier ${cfg.tier} Permit.`,
    };
  }
  return { ok: true, cost: cfg.permitGemCost };
}

export function canPurchaseRiftKey(
  tier: RiftTier,
  completions: Record<number, number> | undefined | null,
  permits: Record<number, boolean> | undefined | null,
  pixobytes: number
): { ok: true; cost: number; keyItemId: number } | { ok: false; reason: string } {
  const cfg = getRiftTierConfig(tier);
  const status = getRiftUnlockStatus(cfg.tier, completions, permits);
  if (!status.meetsCompletionReq) {
    return {
      ok: false,
      reason: `Locked: Complete ${cfg.requiredPrevCompletions} T-${status.prevTier} Rifts first (${status.prevCompletions}/${cfg.requiredPrevCompletions}).`,
    };
  }
  if (!status.hasPermit) {
    return {
      ok: false,
      reason: `Locked: Purchase the one-time Tier ${cfg.tier} Permit (${cfg.permitGemCost.toLocaleString()} Gems) first.`,
    };
  }
  if (pixobytes < cfg.pixobyteCost) {
    return {
      ok: false,
      reason: `Need ${cfg.pixobyteCost} Pixobytes to buy a ${cfg.keyName}.`,
    };
  }
  return { ok: true, cost: cfg.pixobyteCost, keyItemId: cfg.keyItemId };
}

export function canEnterRiftWithKey(
  tier: RiftTier,
  completions: Record<number, number> | undefined | null,
  permits: Record<number, boolean> | undefined | null,
  ownedKeyQty: number,
  isAdminBypass = false
): { ok: true; keyItemId: number; bypassedLocks?: boolean } | { ok: false; reason: string } {
  const cfg = getRiftTierConfig(tier);
  const status = getRiftUnlockStatus(cfg.tier, completions, permits);
  const bypassedLocks = Boolean(isAdminBypass && !status.unlocked);
  if (!status.unlocked && !isAdminBypass) {
    if (!status.meetsCompletionReq) {
      return {
        ok: false,
        reason: `Locked: Complete ${cfg.requiredPrevCompletions} T-${status.prevTier} Rifts before using ${cfg.keyName}.`,
      };
    }
    return {
      ok: false,
      reason: `Locked: Acquire the Tier ${cfg.tier} Permit (${cfg.permitGemCost.toLocaleString()} Gems) before using ${cfg.keyName}.`,
    };
  }
  if (ownedKeyQty < 1) {
    return {
      ok: false,
      reason: `You need at least 1× ${cfg.keyName} in your inventory to open this Rift.`,
    };
  }
  return { ok: true, keyItemId: cfg.keyItemId, bypassedLocks };
}

export function pickWeightedRiftOreChunk(tier: RiftTier, rand: () => number): number {
  const cfg = getRiftTierConfig(tier);
  let totalWeight = 0;
  for (const entry of cfg.orePool) totalWeight += entry.weight;
  let cursor = rand() * totalWeight;
  for (const entry of cfg.orePool) {
    cursor -= entry.weight;
    if (cursor <= 0) return entry.chunkItemId;
  }
  return cfg.orePool[cfg.orePool.length - 1].chunkItemId;
}
