import { getItemDef, ITEM_IDS } from '../../src/game/catalog.ts';
import {
  ATM_POWER_MILLI_UNITS,
  MAX_FERTILITY_LEVEL,
  MAX_MATTERAGEN_CYCLE_LEVEL,
  MAX_MATTERAGEN_ENERGETIC_LEVEL,
  MAX_MATTERAGEN_YIELD_LEVEL,
  MAX_POWER_CAPACITY_LEVEL,
  MAX_RESERVOIR_CAPACITY_LEVEL,
  MAX_RESERVOIR_REPLENISH_LEVEL,
  MAX_WORLD_SIZE_TIER,
  expandHomeworldGrid,
  formatPowerUnitsFixed,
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
  isWaterReservoirAt,
  normalizeAtmRecord,
  normalizeMatteragenRecord,
  syncReservoirState,
  type MatteragenUpgradeTrack,
} from '../../src/game/homeworld.ts';
import {
  getEntrancePortalAt,
  getMarketStandAt,
  getRiftTerminalAt,
  hasPlacementSupport,
  inBoundsWorld,
  isBedrockRowWorld,
  isIndestructiblePregenTile,
  tileIndexIn,
} from '../../src/game/rules.ts';
import type { LiveWorld, PlayerAccount } from '../worldStore.ts';
import type { WorldStoreServiceContext } from './storeContext.ts';

// ---------------------------------------------------------------------------
// Per-World Serialized Async Mutex (prevents concurrent power/upgrade races)
// ---------------------------------------------------------------------------

const worldMutexChains = new Map<string, Promise<void>>();

export async function withWorldMutex<T>(worldName: string, fn: () => Promise<T> | T): Promise<T> {
  const key = worldName.trim().toUpperCase();
  const prev = worldMutexChains.get(key) ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const tail = prev.catch(() => {}).then(() => gate);
  worldMutexChains.set(key, tail);
  await prev.catch(() => {});
  try {
    return await fn();
  } finally {
    release();
    if (worldMutexChains.get(key) === tail) {
      worldMutexChains.delete(key);
    }
  }
}

function isWorldOwnerOrAdmin(live: LiveWorld, account: PlayerAccount): boolean {
  if (account.role === 'admin') return true;
  return Boolean(live.state.worldLock && live.state.worldLock.ownerId === account.id);
}

function isWorldOwnerOrEditorOrAdmin(live: LiveWorld, account: PlayerAccount): boolean {
  if (account.role === 'admin') return true;
  if (!live.state.worldLock) return true;
  return (
    live.state.worldLock.ownerId === account.id ||
    live.state.worldLock.editors.includes(account.id)
  );
}

// ---------------------------------------------------------------------------
// Homeworld 3 Primary Upgrade Tracks (World Size, Fertility, Power Capacity)
// ---------------------------------------------------------------------------

export function upgradeHomeworldTrackService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  account: PlayerAccount,
  track: 'world_size' | 'fertility' | 'power_capacity'
):
  | { ok: true; resized: boolean; notice: string }
  | { ok: false; message: string } {
  if (!isHomeworldV2(live.state)) {
    return { ok: false, message: 'Homeworld upgrades are only available inside a Homeworld Sanctuary.' };
  }
  if (!isWorldOwnerOrAdmin(live, account)) {
    return { ok: false, message: 'Only the Homeworld Owner can purchase Homeworld upgrades.' };
  }

  const curDigibits = Math.max(0, Math.floor(Number(account.alterbits ?? 0)));
  const curTokens = Math.max(0, Math.floor(Number(live.state.coreTokens ?? 0)));

  if (track === 'world_size') {
    const curTier = Math.max(1, Math.min(MAX_WORLD_SIZE_TIER, Math.floor(live.state.sizeTier ?? 1)));
    if (curTier >= MAX_WORLD_SIZE_TIER) {
      return { ok: false, message: `World Size is already at maximum Tier ${MAX_WORLD_SIZE_TIER} (80×60).` };
    }
    const spec = getWorldSizeTierSpec(curTier);
    const nextSpec = getWorldSizeTierSpec(curTier + 1);
    if (curDigibits < spec.upgradeDigibits) {
      return {
        ok: false,
        message: `Need ${spec.upgradeDigibits.toLocaleString()} Digibits to expand to T${nextSpec.tier} (you have ${curDigibits.toLocaleString()}).`,
      };
    }
    if (curTokens < spec.upgradeCoreTokens) {
      return {
        ok: false,
        message: `Need ${spec.upgradeCoreTokens} Core Tokens to expand to T${nextSpec.tier} (Homeworld has ${curTokens}).`,
      };
    }

    const expanded = expandHomeworldGrid(live.state, nextSpec.tier);
    account.alterbits = curDigibits - spec.upgradeDigibits;
    live.state.coreTokens = curTokens - spec.upgradeCoreTokens;
    live.state.width = expanded.width;
    live.state.height = expanded.height;
    live.state.buildWidth = expanded.buildWidth;
    live.state.buildHeight = expanded.buildHeight;
    live.state.sizeTier = expanded.sizeTier;
    live.state.fg = expanded.fg;
    live.state.bg = expanded.bg;
    live.state.fluidType = expanded.fluidType;
    live.state.fluidLevel = expanded.fluidLevel;
    live.fluidFrontier = ctx.seedInitialFluidFrontier(live.state);
    live.state.revision += 1;
    live.dirty = true;
    ctx.saveWorld(live);
    ctx.savePlayer(account);
    return {
      ok: true,
      resized: true,
      notice: `Homeworld expanded to Tier ${nextSpec.tier} (${nextSpec.buildWidth}×${nextSpec.buildHeight} buildable area)!`,
    };
  }

  if (track === 'fertility') {
    const curLv = Math.max(1, Math.min(MAX_FERTILITY_LEVEL, Math.floor(live.state.fertilityLevel ?? 1)));
    if (curLv >= MAX_FERTILITY_LEVEL) {
      return { ok: false, message: `Ground Fertility is already at maximum Lv.${MAX_FERTILITY_LEVEL}.` };
    }
    const spec = getFertilityLevelSpec(curLv);
    const nextSpec = getFertilityLevelSpec(curLv + 1);
    if (curDigibits < spec.upgradeDigibits) {
      return {
        ok: false,
        message: `Need ${spec.upgradeDigibits.toLocaleString()} Digibits for Fertility Lv.${nextSpec.level} (you have ${curDigibits.toLocaleString()}).`,
      };
    }
    if (curTokens < spec.upgradeCoreTokens) {
      return {
        ok: false,
        message: `Need ${spec.upgradeCoreTokens} Core Tokens for Fertility Lv.${nextSpec.level} (Homeworld has ${curTokens}).`,
      };
    }

    account.alterbits = curDigibits - spec.upgradeDigibits;
    live.state.coreTokens = curTokens - spec.upgradeCoreTokens;
    live.state.fertilityLevel = nextSpec.level;
    live.state.revision += 1;
    live.dirty = true;
    ctx.saveWorld(live);
    ctx.savePlayer(account);
    return {
      ok: true,
      resized: false,
      notice: `Ground Fertility upgraded to Lv.${nextSpec.level} (${nextSpec.maxPlowedPlots} max plowed plots, +${nextSpec.bonusHarvestYieldPct}% bonus harvest yield)!`,
    };
  }

  // track === 'power_capacity'
  const curLv = Math.max(1, Math.min(MAX_POWER_CAPACITY_LEVEL, Math.floor(live.state.powerCapacityLevel ?? 1)));
  if (curLv >= MAX_POWER_CAPACITY_LEVEL) {
    return { ok: false, message: `Production Power Capacity is already at maximum Lv.${MAX_POWER_CAPACITY_LEVEL} (350 U).` };
  }
  const spec = getPowerCapacitySpec(curLv);
  const nextSpec = getPowerCapacitySpec(curLv + 1);
  if (curDigibits < spec.upgradeDigibits) {
    return {
      ok: false,
      message: `Need ${spec.upgradeDigibits.toLocaleString()} Digibits for Power Capacity Lv.${nextSpec.level} (you have ${curDigibits.toLocaleString()}).`,
    };
  }
  if (curTokens < spec.upgradeCoreTokens) {
    return {
      ok: false,
      message: `Need ${spec.upgradeCoreTokens} Core Tokens for Power Capacity Lv.${nextSpec.level} (Homeworld has ${curTokens}).`,
    };
  }

  account.alterbits = curDigibits - spec.upgradeDigibits;
  live.state.coreTokens = curTokens - spec.upgradeCoreTokens;
  live.state.powerCapacityLevel = nextSpec.level;
  live.state.revision += 1;
  live.dirty = true;
  ctx.saveWorld(live);
  ctx.savePlayer(account);
  return {
    ok: true,
    resized: false,
    notice: `Production Power Capacity upgraded to Lv.${nextSpec.level} (${nextSpec.maxPowerUnits} Power Units)!`,
  };
}

// ---------------------------------------------------------------------------
// Water Reservoir Independent Upgrades (50 Capacity + 50 Replenishment)
// ---------------------------------------------------------------------------

export function upgradeReservoirService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  account: PlayerAccount,
  subtrack: 'capacity' | 'replenish',
  nowMs = Date.now()
): { ok: true; notice: string } | { ok: false; message: string } {
  if (!isHomeworldV2(live.state)) {
    return { ok: false, message: 'Water Reservoir upgrades are only available inside a Homeworld Sanctuary.' };
  }
  if (!isWorldOwnerOrAdmin(live, account)) {
    return { ok: false, message: 'Only the Homeworld Owner can upgrade the Water Reservoir.' };
  }

  // Always sync offline replenishment BEFORE modifying capacity or replenish rate
  const synced = syncReservoirState(live.state.reservoir, nowMs);
  live.state.reservoir = synced;

  const curDigibits = Math.max(0, Math.floor(Number(account.alterbits ?? 0)));
  const curPixobytes = Math.max(0, Math.floor(Number(account.pixobytes ?? 0)));

  if (subtrack === 'capacity') {
    if (synced.capacityLevel >= MAX_RESERVOIR_CAPACITY_LEVEL) {
      return { ok: false, message: `Reservoir Storage Capacity is already at maximum Lv.${MAX_RESERVOIR_CAPACITY_LEVEL} (3,500 L).` };
    }
    const spec = getReservoirCapacitySpec(synced.capacityLevel);
    const nextSpec = getReservoirCapacitySpec(synced.capacityLevel + 1);
    if (curDigibits < spec.upgradeDigibits) {
      return {
        ok: false,
        message: `Need ${spec.upgradeDigibits.toLocaleString()} Digibits for Storage Lv.${nextSpec.level} (you have ${curDigibits.toLocaleString()}).`,
      };
    }
    if (curPixobytes < spec.upgradePixobytes) {
      return {
        ok: false,
        message: `Need ${spec.upgradePixobytes} Pixobytes for Storage Lv.${nextSpec.level} (you have ${curPixobytes}).`,
      };
    }

    account.alterbits = curDigibits - spec.upgradeDigibits;
    account.pixobytes = curPixobytes - spec.upgradePixobytes;
    live.state.reservoir = {
      ...synced,
      capacityLevel: nextSpec.level,
      lastUpdatedAtMs: nowMs,
      // Because maxMl increased, if tank was previously full, fresh replenishment begins cleanly from now
      partialElapsedMs: synced.storedMl >= spec.maxMl ? 0 : synced.partialElapsedMs,
    };
    live.state.revision += 1;
    live.dirty = true;
    ctx.saveWorld(live);
    ctx.savePlayer(account);
    return {
      ok: true,
      notice: `Water Reservoir Storage upgraded to Lv.${nextSpec.level} (${nextSpec.maxLiters.toLocaleString()} L max)!`,
    };
  }

  // subtrack === 'replenish'
  if (synced.replenishLevel >= MAX_RESERVOIR_REPLENISH_LEVEL) {
    return { ok: false, message: `Reservoir Replenishment is already at maximum Lv.${MAX_RESERVOIR_REPLENISH_LEVEL}.` };
  }
  const spec = getReservoirReplenishSpec(synced.replenishLevel);
  const nextSpec = getReservoirReplenishSpec(synced.replenishLevel + 1);
  if (curDigibits < spec.upgradeDigibits) {
    return {
      ok: false,
      message: `Need ${spec.upgradeDigibits.toLocaleString()} Digibits for Replenishment Lv.${nextSpec.level} (you have ${curDigibits.toLocaleString()}).`,
    };
  }
  if (curPixobytes < spec.upgradePixobytes) {
    return {
      ok: false,
      message: `Need ${spec.upgradePixobytes} Pixobytes for Replenishment Lv.${nextSpec.level} (you have ${curPixobytes}).`,
    };
  }

  account.alterbits = curDigibits - spec.upgradeDigibits;
  account.pixobytes = curPixobytes - spec.upgradePixobytes;
  live.state.reservoir = {
    ...synced,
    replenishLevel: nextSpec.level,
    lastUpdatedAtMs: nowMs,
    partialElapsedMs: Math.min(synced.partialElapsedMs, nextSpec.intervalMs - 1),
  };
  live.state.revision += 1;
  live.dirty = true;
  ctx.saveWorld(live);
  ctx.savePlayer(account);
  return {
    ok: true,
    notice: `Water Reservoir Replenishment upgraded to Lv.${nextSpec.level} (${nextSpec.litersPerTick.toFixed(2)} L / ${nextSpec.intervalSec.toFixed(2)}s)!`,
  };
}

// ---------------------------------------------------------------------------
// Authoritative Provider Power Activation / Deactivation (ATM + Matteragen)
// ---------------------------------------------------------------------------

export function toggleProviderActiveService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  account: PlayerAccount,
  kind: 'atm' | 'matteragen',
  tx: number,
  ty: number,
  active: boolean,
  nowMs = Date.now()
): { ok: true; notice: string } | { ok: false; message: string } {
  if (!isWorldOwnerOrEditorOrAdmin(live, account)) {
    return { ok: false, message: 'Only the world owner or editors can manage provider power.' };
  }
  const key = `${tx},${ty}`;
  const enforcePower = isHomeworldV2(live.state) || Boolean(live.state.isPersonalRealm);

  if (kind === 'atm') {
    const rawAtm = live.state.atmMachines?.[key];
    if (!rawAtm) return { ok: false, message: 'ATM Machine not found.' };
    const atm = normalizeAtmRecord(rawAtm);
    live.state.atmMachines![key] = atm;
    const status = getProviderStatus(atm);

    if (active) {
      if (status === 'ready') {
        return { ok: false, message: 'ATM payout is ready! Collect Gems before starting a new cycle.' };
      }
      if (status === 'active') {
        return { ok: true, notice: 'ATM Machine is already active.' };
      }
      if (enforcePower) {
        const power = getHomeworldPowerSummary(live.state);
        if (ATM_POWER_MILLI_UNITS > power.availableMilliUnits) {
          return {
            ok: false,
            message: `Insufficient Production Power: ATM requires ${formatPowerUnitsFixed(ATM_POWER_MILLI_UNITS)} U (${formatPowerUnitsFixed(power.availableMilliUnits)} U available).`,
          };
        }
      }
      atm.status = 'active';
      atm.active = true;
      atm.isReady = false;
      atm.cycleStartedAtMs = nowMs;
      atm.lastHarvestMs = nowMs;
      atm.reservedPowerMilliUnits = ATM_POWER_MILLI_UNITS;
      live.state.revision += 1;
      live.dirty = true;
      ctx.saveWorld(live);
      return {
        ok: true,
        notice: `ATM Machine activated (${formatPowerUnitsFixed(ATM_POWER_MILLI_UNITS)} U reserved).`,
      };
    }

    // Deactivate -> release power & reset cycle cleanly to 'idle' (unless already 'ready')
    if (status === 'ready') {
      atm.active = false;
      atm.reservedPowerMilliUnits = 0;
      live.state.revision += 1;
      live.dirty = true;
      ctx.saveWorld(live);
      return { ok: true, notice: 'ATM payout is ready to collect (0.00 U used).' };
    }
    atm.status = 'idle';
    atm.active = false;
    atm.isReady = false;
    atm.cycleStartedAtMs = undefined;
    atm.reservedPowerMilliUnits = 0;
    live.state.revision += 1;
    live.dirty = true;
    ctx.saveWorld(live);
    return {
      ok: true,
      notice: `ATM Machine deactivated to IDLE (+${formatPowerUnitsFixed(ATM_POWER_MILLI_UNITS)} U released).`,
    };
  }

  // kind === 'matteragen'
  const rawEngine = live.state.matteragenEngines?.[key];
  if (!rawEngine) return { ok: false, message: 'Matteragen Engine not found.' };
  const engine = normalizeMatteragenRecord(rawEngine);
  live.state.matteragenEngines![key] = engine;
  const status = getProviderStatus(engine);
  const drawMu = getEffectiveMatteragenPowerMilliUnits(engine.typeId, getMatteragenEnergeticLevel(engine));
  const eDef = getItemDef(engine.typeId);

  if (active) {
    if (status === 'ready') {
      return { ok: false, message: 'Matteragen yield is ready! Claim drops before starting a new cycle.' };
    }
    if (status === 'active') {
      return { ok: true, notice: `${eDef?.name ?? 'Matteragen'} is already active.` };
    }
    if (enforcePower) {
      const power = getHomeworldPowerSummary(live.state);
      if (drawMu > power.availableMilliUnits) {
        return {
          ok: false,
          message: `Insufficient Production Power: ${eDef?.name ?? 'Matteragen'} requires ${formatPowerUnitsFixed(drawMu)} U (${formatPowerUnitsFixed(power.availableMilliUnits)} U available).`,
        };
      }
    }
    engine.status = 'active';
    engine.active = true;
    engine.isReady = false;
    engine.cycleStartedAtMs = nowMs;
    engine.lastHarvestMs = nowMs;
    engine.cycleDurationMs = getEffectiveMatteragenCycleMs(engine.typeId, getMatteragenCycleLevel(engine));
    engine.reservedPowerMilliUnits = drawMu;
    live.state.revision += 1;
    live.dirty = true;
    ctx.saveWorld(live);
    return {
      ok: true,
      notice: `${eDef?.name ?? 'Matteragen'} activated (${formatPowerUnitsFixed(drawMu)} U reserved).`,
    };
  }

  // Deactivate -> release power & reset mid-cycle cleanly to 'idle'
  if (status === 'ready') {
    engine.active = false;
    engine.reservedPowerMilliUnits = 0;
    live.state.revision += 1;
    live.dirty = true;
    ctx.saveWorld(live);
    return { ok: true, notice: `${eDef?.name ?? 'Matteragen'} yield is ready to claim (0.00 U used).` };
  }
  const releasedMu = engine.reservedPowerMilliUnits ?? drawMu;
  engine.status = 'idle';
  engine.active = false;
  engine.isReady = false;
  engine.cycleStartedAtMs = undefined;
  engine.reservedPowerMilliUnits = 0;
  live.state.revision += 1;
  live.dirty = true;
  ctx.saveWorld(live);
  return {
    ok: true,
    notice: `${eDef?.name ?? 'Matteragen'} deactivated to IDLE (+${formatPowerUnitsFixed(releasedMu)} U released).`,
  };
}

// ---------------------------------------------------------------------------
// Matteragen Individual 3-Track Upgrade Service
// ---------------------------------------------------------------------------

export function upgradeMatteragenTrackService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  account: PlayerAccount,
  tx: number,
  ty: number,
  track: MatteragenUpgradeTrack
):
  | { ok: true; coreTokens: number; level: number; track: MatteragenUpgradeTrack; notice: string }
  | { ok: false; message: string } {
  if (!isWorldOwnerOrEditorOrAdmin(live, account)) {
    return { ok: false, message: 'Only the world owner or editors can upgrade Matteragen tracks.' };
  }
  const key = `${tx},${ty}`;
  const rawEngine = live.state.matteragenEngines?.[key];
  if (!rawEngine) return { ok: false, message: 'Matteragen Engine not found.' };

  const engine = normalizeMatteragenRecord(rawEngine);
  live.state.matteragenEngines![key] = engine;

  const currentLevel =
    track === 'cycle'
      ? getMatteragenCycleLevel(engine)
      : track === 'energetic'
        ? getMatteragenEnergeticLevel(engine)
        : getMatteragenYieldLevel(engine);

  const maxLevel =
    track === 'cycle'
      ? MAX_MATTERAGEN_CYCLE_LEVEL
      : track === 'energetic'
        ? MAX_MATTERAGEN_ENERGETIC_LEVEL
        : MAX_MATTERAGEN_YIELD_LEVEL;

  if (currentLevel >= maxLevel) {
    return { ok: false, message: `That Matteragen track is already at maximum Lv.${maxLevel}.` };
  }

  const cost = getMatteragenTrackUpgradeCost(track, currentLevel);
  if (!cost) {
    return { ok: false, message: 'No further upgrade tier available for this track.' };
  }

  const curTokens = Math.max(0, Math.floor(Number(live.state.coreTokens ?? 0)));
  const curDigibits = Math.max(0, Math.floor(Number(account.alterbits ?? 0)));
  if (curTokens < cost.coreTokens) {
    return {
      ok: false,
      message: `Need ${cost.coreTokens} Core Tokens (Homeworld has ${curTokens}).`,
    };
  }
  if (curDigibits < cost.digibits) {
    return {
      ok: false,
      message: `Need ${cost.digibits.toLocaleString()} Digibits (you have ${curDigibits.toLocaleString()}).`,
    };
  }

  live.state.coreTokens = curTokens - cost.coreTokens;
  account.alterbits = curDigibits - cost.digibits;

  const nextLevel = currentLevel + 1;
  let trackLabel = '';
  if (track === 'cycle') {
    engine.cycleEfficiencyLevel = nextLevel;
    engine.level = nextLevel;
    engine.cycleDurationMs = getEffectiveMatteragenCycleMs(engine.typeId, nextLevel);
    trackLabel = `Cycle Efficiency Lv.${nextLevel} (-${(nextLevel - 1) * 5}% duration)`;
  } else if (track === 'energetic') {
    engine.energeticEfficiencyLevel = nextLevel;
    const newDrawMu = getEffectiveMatteragenPowerMilliUnits(engine.typeId, nextLevel);
    if (getProviderStatus(engine) === 'active') {
      engine.reservedPowerMilliUnits = newDrawMu;
    }
    trackLabel = `Energetic Efficiency Lv.${nextLevel} (${formatPowerUnitsFixed(newDrawMu)} U draw)`;
  } else {
    engine.resourcefulYieldLevel = nextLevel;
    trackLabel = `Resourceful Yielding Lv.${nextLevel}`;
  }

  live.state.revision += 1;
  live.dirty = true;
  ctx.saveWorld(live);
  ctx.savePlayer(account);
  return {
    ok: true,
    coreTokens: live.state.coreTokens,
    level: nextLevel,
    track,
    notice: `Upgraded Matteragen ${trackLabel}!`,
  };
}

// ---------------------------------------------------------------------------
// Matteragen Panel-Based Atomic Relocation (Preserves Instance & Upgrades)
// ---------------------------------------------------------------------------

export function relocateMatteragenService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  account: PlayerAccount,
  tx: number,
  ty: number,
  targetTx: number,
  targetTy: number
):
  | { ok: true; fromTx: number; fromTy: number; toTx: number; toTy: number; notice: string }
  | { ok: false; message: string } {
  if (!isWorldOwnerOrEditorOrAdmin(live, account)) {
    return { ok: false, message: 'Only the world owner or editors can relocate Matteragen units.' };
  }
  const srcTx = Math.floor(tx);
  const srcTy = Math.floor(ty);
  const dstTx = Math.floor(targetTx);
  const dstTy = Math.floor(targetTy);

  if (srcTx === dstTx && srcTy === dstTy) {
    return { ok: false, message: 'Choose a different destination tile to relocate this Matteragen.' };
  }

  const srcKey = `${srcTx},${srcTy}`;
  const dstKey = `${dstTx},${dstTy}`;
  const rawEngine = live.state.matteragenEngines?.[srcKey];
  if (!rawEngine) {
    return { ok: false, message: 'Source Matteragen Engine not found.' };
  }

  if (!inBoundsWorld(live.state, dstTx, dstTy)) {
    return { ok: false, message: 'Destination tile is out of world bounds.' };
  }
  if (isBedrockRowWorld(live.state, dstTy)) {
    return { ok: false, message: 'Cannot relocate onto bedrock.' };
  }
  if (isHomeworldV2(live.state) && !isInHomeworldBuildArea(live.state, dstTx, dstTy)) {
    return { ok: false, message: 'Matteragen must be relocated within the Homeworld building area (x ≥ 10).' };
  }
  if (
    isIndestructiblePregenTile(live.state, dstTx, dstTy) ||
    isHomeworldSanctuaryHeadroom(live.state, dstTx, dstTy) ||
    isWaterReservoirAt(live.state, dstTx, dstTy) ||
    getEntrancePortalAt(live.state, dstTx, dstTy) ||
    getMarketStandAt(live.state, dstTx, dstTy) ||
    getRiftTerminalAt(live.state, dstTx, dstTy)
  ) {
    return { ok: false, message: 'Destination tile is reserved for a world structure.' };
  }

  const srcIdx = tileIndexIn(live.state, srcTx, srcTy);
  const dstIdx = tileIndexIn(live.state, dstTx, dstTy);
  if (live.state.fg[dstIdx] !== ITEM_IDS.AIR || live.state.plants[dstKey]) {
    return { ok: false, message: 'Destination tile is already occupied.' };
  }
  const dstBg = live.state.bg[dstIdx];
  if (
    dstBg === ITEM_IDS.STONE_FURNACE ||
    dstBg === ITEM_IDS.VAULTBOX ||
    dstBg === ITEM_IDS.FISH_ARCHIVE
  ) {
    return { ok: false, message: 'Space in front of a WorldCore expansion must stay clear.' };
  }
  if (!hasPlacementSupport(live.state, dstTx, dstTy)) {
    return { ok: false, message: 'Destination tile needs adjacent block or background wall support.' };
  }

  const engine = normalizeMatteragenRecord(rawEngine);
  // Atomic coordinate transfer preserving instanceId, all 3 upgrade tracks, operational status, timers, and storedDrops
  live.state.fg[srcIdx] = ITEM_IDS.AIR;
  live.state.fg[dstIdx] = engine.typeId;
  delete live.state.matteragenEngines![srcKey];
  live.state.matteragenEngines![dstKey] = {
    ...engine,
    x: dstTx,
    y: dstTy,
  };
  live.damage.delete(srcKey);
  live.state.revision += 1;
  live.dirty = true;
  ctx.saveWorld(live);

  return {
    ok: true,
    fromTx: srcTx,
    fromTy: srcTy,
    toTx: dstTx,
    toTy: dstTy,
    notice: `Relocated ${getItemDef(engine.typeId)?.name ?? 'Matteragen'} (${engine.instanceId}) to (${dstTx}, ${dstTy}) with all upgrades preserved!`,
  };
}
