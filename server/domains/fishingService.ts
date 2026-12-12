import crypto from 'node:crypto';
import { getItemDef, ITEM_IDS } from '../../src/game/catalog.ts';
import { getFishingPullStrength, getRodUpgradeGemCost } from '../../src/game/expansion.ts';
import {
  addFishingScoreFp,
  appraiseFishGemValue,
  buildFishingModifiers,
  calculateFishingScoreFp,
  clampRodHandlingQuality,
  computeBaitDepthFalloff,
  FISHING_CAST_MAX_RANGE_TILES,
  formatFishWeight,
  getBaitProfile,
  getDepthConfig,
  getFishSpeciesProfile,
  getRodProfile,
  isBaitItem,
  isWithinFishingCastRange,
  measureWaterColumnDepth,
  rollBiteWaitSeconds,
  rollFishWeightAndTier,
  rollSpeciesForDepth,
  type FishSizeTier,
  type FishingBitePayload,
  type RodHandlingQualityLevel,
} from '../../src/game/fishing.ts';
import { floodFillLiquidDepth, type LiquidPoolInfo } from '../../src/game/fluids.ts';
import { addXp, inBoundsWorld } from '../../src/game/rules.ts';
import type { LiveWorld, PlayerAccount, ServerFishingCast } from '../worldStore.ts';
import type { WorldStoreServiceContext } from './storeContext.ts';

export function handleCastFishingService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  account: PlayerAccount,
  tx: number,
  ty: number,
  _rodItemId: number,
  baitItemId?: number
): { ok: true; cast: ServerFishingCast } | { ok: false; message: string } {
  const playerState = live.players.get(account.id);
  if (!playerState) return { ok: false, message: 'Not in world.' };

  const wornHandId = account.equipped.hand;
  if (!wornHandId || getItemDef(wornHandId)?.toolKind !== 'rod') {
    return { ok: false, message: 'Equip a fishing rod in your Hand slot before casting.' };
  }
  const effectiveRodId = wornHandId;

  const rodSlot = account.inventory
    .filter((s) => s.itemId === effectiveRodId && s.qty >= 1 && (s.durability ?? 1) > 0)
    .sort(
      (a, b) =>
        (b.rodHandlingQuality ?? 1) - (a.rodHandlingQuality ?? 1) ||
        (b.rodUpgradeLevel ?? 1) - (a.rodUpgradeLevel ?? 1)
    )[0];
  const rodDef = rodSlot ? getItemDef(rodSlot.itemId) : undefined;
  if (!rodSlot || rodDef?.toolKind !== 'rod') {
    return { ok: false, message: 'Equip a fishing rod in your Hand slot before casting.' };
  }
  if ((rodSlot.durability ?? 1) <= 0) {
    return { ok: false, message: `${rodDef.name} is at 0 durability! Repair it at a Stone Furnace.` };
  }

  // Mandatory Bait / Lure validation (cannot begin fishing without having Bait or Lure)
  const cleanBaitId =
    typeof baitItemId === 'number' && isBaitItem(baitItemId)
      ? baitItemId
      : typeof account.equipped.bait === 'number' && isBaitItem(account.equipped.bait)
        ? account.equipped.bait
        : 0;
  if (!isBaitItem(cleanBaitId)) {
    return { ok: false, message: 'Equip a Bait or Lure in your Wardrobe Bait slot before casting!' };
  }
  const baitSlot = account.inventory.find((s) => s.itemId === cleanBaitId && s.qty >= 1);
  if (!baitSlot) {
    if (account.equipped.bait === cleanBaitId) {
      delete account.equipped.bait;
      ctx.savePlayer(account);
    }
    return { ok: false, message: 'You are out of the equipped Bait/Lure! Equip another bait in Wardrobe to fish.' };
  }

  if (!inBoundsWorld(live.state, tx, ty)) {
    return { ok: false, message: 'Target out of bounds.' };
  }
  if (
    !isWithinFishingCastRange(
      { x: playerState.x, y: playerState.y },
      tx,
      ty,
      FISHING_CAST_MAX_RANGE_TILES
    )
  ) {
    return { ok: false, message: 'Move within 2 blocks of the water surface to cast.' };
  }

  const bobberTx = tx;
  const bobberTy = ty;
  const waterScan = measureWaterColumnDepth(live.state, bobberTx, bobberTy);
  if (!waterScan.isWaterSurface || waterScan.fluidType !== 1 || waterScan.waterColumnTiles <= 0) {
    return { ok: false, message: 'Tap a highlighted surface water tile within 2 blocks to cast!' };
  }
  const pool: LiquidPoolInfo = floodFillLiquidDepth(live.state, bobberTx, bobberTy);
  if (pool.fluidType === 0 || pool.depthTier === 'none') {
    return { ok: false, message: 'Cast your line into a surface Water tile!' };
  }

  // Water Type Tier (1 = Shallow Water, 2 = Ocean Water, 3 = Darkdepth Water)
  const waterTier = Math.max(1, Math.min(3, waterScan.poolDepth));

  const gameConfig = ctx.getGameConfig();
  const fishingSys = gameConfig.fishing.system;
  const rodCfg = getRodProfile(effectiveRodId, fishingSys);
  const baitCfg = getBaitProfile(cleanBaitId, fishingSys);
  if (!rodCfg || !baitCfg) {
    return { ok: false, message: 'Invalid fishing rod or bait configuration.' };
  }

  const depthCfg = getDepthConfig(waterTier, fishingSys);
  // Downward-only rod compatibility: higher-tier rods can fish in lower-tier waters,
  // but lower-tier rods cannot be used on higher-tier waters!
  if (rodCfg.maxDepth < waterTier) {
    return {
      ok: false,
      message: `${rodCfg.name} cannot fish in ${depthCfg.label}! Equip a higher-tier rod.`,
    };
  }

  const effectiveDepth = waterTier;

  // Consume 1 Bait/Lure on fishing action start (per spec)
  if (fishingSys.minigame.consume_lure_on_cast_start) {
    if (!ctx.consumeInventory(account, cleanBaitId, 1)) {
      return { ok: false, message: 'You need at least 1 Bait or Lure to start fishing.' };
    }
    if (!account.inventory.some((s) => s.itemId === cleanBaitId && s.qty > 0)) {
      if (account.equipped.bait === cleanBaitId) {
        delete account.equipped.bait;
      }
    }
    ctx.savePlayer(account);
  }

  const upgradeLevel = (rodSlot.rodUpgradeLevel ?? 1) as 1 | 2 | 3;
  const falloff = computeBaitDepthFalloff(
    effectiveDepth,
    baitCfg.intendedDepth,
    baitCfg.depthFalloffFactor
  );
  const effectiveExoticFilter = baitCfg.exoticFilter * falloff;
  const effectiveBigFishMagnet = baitCfg.bigFishMagnet * falloff;

  let bitePayload: FishingBitePayload;
  let rolledSpecies: ReturnType<typeof rollSpeciesForDepth> | null = null;
  let rolledSizeTier: FishSizeTier | undefined;

  if (Math.random() < (fishingSys.minigame.instant_catch_chance ?? 0.08)) {
    const instantPool = [
      { itemId: ITEM_IDS.GP_WOOD_BLOCK, name: 'Sunken Timber Block', gemBonus: 8 + effectiveDepth * 5 },
      { itemId: ITEM_IDS.RAW_COPPER_ORE, name: 'Driftwood Copper Ore', gemBonus: 6 + effectiveDepth * 4 },
    ];
    const pick = instantPool[Math.floor(Math.random() * instantPool.length)];
    bitePayload = {
      kind: 'instant_item',
      itemId: pick.itemId,
      name: pick.name,
      depth: effectiveDepth,
      qty: 1,
      gemValue: pick.gemBonus,
    };
  } else {
    const species = rollSpeciesForDepth(depthCfg, effectiveExoticFilter);
    const { weightGrams, sizeTier } = rollFishWeightAndTier(
      species,
      depthCfg.sizeChances,
      effectiveBigFishMagnet
    );
    const gemValue = appraiseFishGemValue(species, weightGrams);
    rolledSpecies = species;
    rolledSizeTier = sizeTier;
    bitePayload = {
      kind: 'fish',
      itemId: species.itemId,
      name: species.name,
      depth: effectiveDepth,
      rarity: species.rarity,
      weightGrams,
      sizeTier,
      difficulty: species.difficulty,
      fishRunBias: species.fishRunBias,
      gemValue,
    };
  }

  const handlingQuality: RodHandlingQualityLevel = clampRodHandlingQuality(rodSlot.rodHandlingQuality ?? 1);
  const modifiers = buildFishingModifiers({
    rod: rodCfg,
    rodUpgradeLevel: upgradeLevel,
    rodHandlingQuality: handlingQuality,
    rodStats: rodSlot.rodStats,
    bait: baitCfg,
    effectiveDepth,
    depthConfig: depthCfg,
    connectedArea: waterScan.connectedArea,
    species: rolledSpecies,
    sizeTier: rolledSizeTier,
    config: fishingSys.minigame,
    pullingMultiplierByUpgrade: gameConfig.fishing.pullingMultiplierByUpgrade,
  });
  const waitDurationSec = rollBiteWaitSeconds(fishingSys.minigame, modifiers, effectiveDepth);
  const delayMs = Math.round(waitDurationSec * 1000);

  const now = Date.now();
  const strikeWindowMs = Math.round(modifiers.strike_window_duration * 1000);

  const cast: ServerFishingCast = {
    playerId: account.id,
    playerName: account.name,
    worldName: live.state.name,
    bobberTx,
    bobberTy,
    fluidType: pool.fluidType,
    depthTier: pool.depthTier,
    depthLevel: effectiveDepth,
    waterColumnDepth: waterTier,
    effectiveDepth: effectiveDepth as 1 | 2 | 3 | 4 | 5 | 6,
    rodItemId: effectiveRodId,
    rodInstanceId: rodSlot.rodInstanceId ?? (rodSlot.rodInstanceId = crypto.randomUUID()),
    rodUpgradeLevel: upgradeLevel,
    baitItemId: cleanBaitId,
    modifiers,
    waitDurationSec,
    bitePayload,
    hooked: false,
    pullingStrength: getFishingPullStrength(rodDef.rodType ?? 1, upgradeLevel, gameConfig.fishing),
    fishItemId: bitePayload.itemId,
    pullProgress: 0,
    lineTension: 0,
    bobberOffset: 0,
    fightStartedAt: now,
    lastFightUpdateAt: now,
    biting: false,
    startedAt: now,
    biteAt: now + delayMs,
    expiresAt: now + delayMs + strikeWindowMs + 4000,
  };
  live.activeCasts.set(account.id, cast);
  return { ok: true, cast };
}

export function handleUpgradeFishingRodService(
  ctx: WorldStoreServiceContext,
  account: PlayerAccount,
  rodInstanceId: string
): { ok: true; notice: string } | { ok: false; message: string } {
  const slot = account.inventory.find((s) => s.rodInstanceId === rodInstanceId);
  const def = slot ? getItemDef(slot.itemId) : undefined;
  if (!slot || def?.toolKind !== 'rod' || !def.rodType) {
    return { ok: false, message: 'That fishing rod is no longer in your inventory.' };
  }
  const currentLevel = slot.rodUpgradeLevel ?? 1;
  if (currentLevel >= 3) return { ok: false, message: 'This fishing rod is already fully upgraded.' };
  const targetLevel = (currentLevel + 1) as 1 | 2 | 3;
  const cost = getRodUpgradeGemCost(def.rodType, targetLevel, ctx.getGameConfig().fishing);
  if (!Number.isFinite(cost) || cost <= 0) return { ok: false, message: 'Invalid fishing rod upgrade cost.' };
  if (account.gems < cost) return { ok: false, message: `You need ${cost} Gems to upgrade ${def.name}.` };
  account.gems -= cost;
  slot.rodUpgradeLevel = targetLevel;
  ctx.savePlayer(account);
  return { ok: true, notice: `${def.name} upgraded to Level ${targetLevel} for ${cost} Gems!` };
}

export function handleFishingHookService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  account: PlayerAccount
):
  | {
      ok: true;
      instantCatch: boolean;
      caughtItemId?: number;
      caughtName?: string;
      gemValue?: number;
      depth?: number;
      notice?: string;
    }
  | { ok: false; message: string } {
  const cast = live.activeCasts.get(account.id);
  if (!cast) return { ok: false, message: 'No active fishing cast.' };
  if (!cast.biting && Date.now() >= cast.biteAt - 450) {
    cast.biting = true;
  }
  if (!cast.biting) {
    live.activeCasts.delete(account.id);
    return { ok: false, message: 'Hooked too early — wait for the STRIKE alert.' };
  }

  // Non-fish instant catch bypasses reeling completely!
  if (cast.bitePayload.kind === 'instant_item') {
    live.activeCasts.delete(account.id);
    const itemId = cast.bitePayload.itemId;
    const itemName = cast.bitePayload.name;
    const bonusGems = Math.max(0, cast.bitePayload.gemValue ?? 0);
    ctx.addInventoryPartial(account, itemId, 1);
    if (bonusGems > 0) account.gems += bonusGems;
    const leveled = addXp(account.level, account.xp, 6 + cast.effectiveDepth * 3);
    account.level = leveled.level;
    account.xp = leveled.xp;
    const p = live.players.get(account.id);
    if (p) p.level = account.level;
    ctx.savePlayer(account);
    return {
      ok: true,
      instantCatch: true,
      caughtItemId: itemId,
      caughtName: itemName,
      gemValue: bonusGems,
      depth: cast.effectiveDepth,
      notice: `Instant Catch! Pulled up ${itemName}${bonusGems > 0 ? ` (+${bonusGems} Gems)` : ''}.`,
    };
  }

  // Live fish hooked: extend cast timeout generously for multi-cycle Active Tracking + Daze/Reeler encounters
  cast.hooked = true;
  cast.fightStartedAt = Date.now();
  cast.expiresAt = Date.now() + 120_000;
  return { ok: true, instantCatch: false };
}

export function handleFishingCompleteService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  account: PlayerAccount,
  outcome: 'landed' | 'escaped' | 'line_snap' | 'lure_stolen' | 'missed_strike' | 'cancelled'
):
  | {
      ok: true;
      landed: boolean;
      caughtItemId?: number;
      caughtName?: string;
      weightGrams?: number;
      sizeTier?: FishSizeTier;
      caughtDepth?: number;
      gemValue?: number;
      fishingScoreGain?: number;
      depthTier?: LiquidPoolInfo['depthTier'];
      notice: string;
    }
  | { ok: false; message: string } {
  const cast = live.activeCasts.get(account.id);
  if (!cast) {
    return { ok: true, landed: false, notice: '' };
  }
  live.activeCasts.delete(account.id);

  if (outcome !== 'landed') {
    const reasonCopy: Record<typeof outcome, string> = {
      escaped: 'The fish broke free and escaped!',
      line_snap: 'Your fishing line snapped!',
      lure_stolen: 'A sneaky fish stole your bait!',
      missed_strike: 'Missed the strike window — the fish swam away.',
      cancelled: 'Reeled line back in.',
    };
    return {
      ok: true,
      landed: false,
      depthTier: cast.depthTier,
      notice: reasonCopy[outcome],
    };
  }

  if (!cast.biting && Date.now() >= cast.biteAt - 450) {
    cast.biting = true;
  }
  if (!cast.biting) {
    return { ok: false, message: 'Cannot land a fish before a strike occurs.' };
  }

  const payload = cast.bitePayload;
  const weightGrams = payload.weightGrams ?? 500;
  const sizeTier: FishSizeTier = payload.sizeTier ?? 'medium';
  const gemValue = payload.gemValue ?? 10;

  const addRes = ctx.addFishInventorySlot(
    account,
    payload.itemId,
    weightGrams,
    sizeTier,
    cast.effectiveDepth,
    gemValue
  );
  if (!addRes.ok) {
    return { ok: false, message: addRes.message };
  }

  const rodSlot = account.inventory.find(
    (s) => s.rodInstanceId === cast.rodInstanceId && s.itemId === cast.rodItemId
  );
  if (rodSlot && typeof rodSlot.durability === 'number') {
    rodSlot.durability = Math.max(0, rodSlot.durability - 1);
  }

  const gameConfig = ctx.getGameConfig();
  account.stats.fishCaught = (account.stats.fishCaught ?? 0) + 1;
  const caughtSpecies = getFishSpeciesProfile(payload.itemId, gameConfig.fishing.system);
  const caughtRarity = caughtSpecies?.rarity ?? getItemDef(payload.itemId)?.rarity ?? 'common';
  const fishingScoreGain = calculateFishingScoreFp(caughtRarity, cast.effectiveDepth, sizeTier);
  account.fishingScore = addFishingScoreFp(account.fishingScore, fishingScoreGain);

  const xpGain = 10 + cast.effectiveDepth * 8 + (sizeTier === 'huge' ? 18 : sizeTier === 'large' ? 8 : 0);
  const leveled = addXp(account.level, account.xp, xpGain, gameConfig.datasets?.playerMainXp);
  account.level = leveled.level;
  account.xp = leveled.xp;
  const p = live.players.get(account.id);
  if (p) p.level = account.level;
  ctx.awardWorldXp(live, account, 4 + cast.effectiveDepth * 2);
  ctx.savePlayer(account);

  const wtStr = formatFishWeight(weightGrams);
  const tierLabel = sizeTier.charAt(0).toUpperCase() + sizeTier.slice(1);
  return {
    ok: true,
    landed: true,
    caughtItemId: payload.itemId,
    caughtName: payload.name,
    weightGrams,
    sizeTier,
    caughtDepth: cast.effectiveDepth,
    gemValue,
    fishingScoreGain,
    depthTier: cast.depthTier,
    notice: `Landed ${tierLabel} ${payload.name} (${wtStr}) at Depth ${cast.effectiveDepth}!`,
  };
}

export function handleReelFishingService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  account: PlayerAccount
):
  | {
      ok: true;
      caught: boolean;
      finished: boolean;
      progress: number;
      caughtItemId?: number;
      caughtName?: string;
      depthTier?: LiquidPoolInfo['depthTier'];
      notice: string;
    }
  | { ok: false; message: string } {
  const cast = live.activeCasts.get(account.id);
  if (!cast) return { ok: false, message: 'No active fishing cast.' };
  if (!cast.biting) {
    live.activeCasts.delete(account.id);
    return { ok: true, caught: false, finished: true, progress: 0, notice: 'Reeled line back in.' };
  }
  const hookRes = handleFishingHookService(ctx, live, account);
  if (!hookRes.ok) return hookRes;
  if (hookRes.instantCatch) {
    return {
      ok: true,
      caught: true,
      finished: true,
      progress: 100,
      caughtItemId: hookRes.caughtItemId,
      caughtName: hookRes.caughtName,
      depthTier: cast.depthTier,
      notice: hookRes.notice ?? 'Instant catch!',
    };
  }
  return { ok: true, caught: false, finished: false, progress: 0, notice: 'Fish hooked!' };
}
