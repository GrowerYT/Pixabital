import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATALOG,
  ITEM_IDS,
  MATTERAGEN_TIER_FILTER_DEFAULTS,
  RETIRED_ITEM_IDS,
  getFarmableSpec,
  getMatteragenTier,
  rollMatteragenYield,
} from './catalog.ts';
import {
  DEFAULT_DEPTH_WAIT_LIMITS_SEC,
  DEFAULT_FISHING_BAITS,
  DEFAULT_FISHING_DEPTHS,
  DEFAULT_FISHING_RODS,
  FISHING_MINIGAME_CONFIG,
  FISHING_SCORE_DEPTH_MULTIPLIERS,
  FISHING_SCORE_RARITY_BASE_FP,
  FISHING_SCORE_SIZE_MULTIPLIERS,
  FishingMinigameController,
  addFishingScoreFp,
  buildFishingModifiers,
  calculateFishingScoreFp,
  computeAdjustedSpeciesChances,
  computeAutoFloaterDepth,
  computeBaitDepthFalloff,
  computeFishLineTensionDepletionRate,
  computeFishMaxStamina,
  computeSpeciesSizeDifficultyMultiplier,
  formatFishCatchTitle,
  formatFishWeight,
  formatFishWeightPrecise,
  formatFishingScoreNumber,
  getDepthConfig,
  getDepthWaitLimits,
  getFishSizeBadgeSpec,
  getFishSizeCode,
  getFishSizeRank,
  getFishSizeTierForWeight,
  getFishSpeciesProfile,
  getFishVisualScale,
  getSpeciesWeightRanges,
  isWithinFishingCastRange,
  measureWaterColumnDepth,
  resolveEffectiveRodAttributes,
  rollBiteWaitSeconds,
  rollFishDazeDurationSec,
  rollFishWeightAndTier,
  sanitizeFishingSystemConfig,
  sortFishingLeaderboardEntries,
} from './fishing.ts';
import { getFisherPoint26BitGrid } from '../components/FisherPointIcon.tsx';
import { DROP_MAGNET_RADIUS, PLAYER_HEIGHT, PLAYER_WIDTH, TILE_SIZE } from './constants.ts';
import { ensureFluidArrays } from './fluids.ts';
import { generateWorld } from './worldGen.ts';
import { isPlayerTouchingDrop, isWearableHandTool, tileIndexIn } from './rules.ts';

test('3 tiered rods (Shallow, Ocean, Darkdepth), water type detection (110, 113, 114), and downward-only rod compatibility', () => {
  assert.equal(DEFAULT_FISHING_RODS.length, 3);
  const expectedRodIds = [
    ITEM_IDS.TOY_OF_A_ROD,
    ITEM_IDS.RUSTY_DUSTY_ROD,
    ITEM_IDS.HOBBYIST_FISHING_ROD,
  ];
  DEFAULT_FISHING_RODS.forEach((rod, idx) => {
    assert.equal(rod.itemId, expectedRodIds[idx]);
    assert.equal(rod.maxDepth, idx + 1);
    assert.ok(rod.reelerReflex > 0);
    assert.ok(rod.dragStrength > 0);
  });

  // Water tier maps solely from the water block type (1 = Shallow, 2 = Ocean, 3 = Darkdepth)
  assert.equal(computeAutoFloaterDepth(1, 1), 1);
  assert.equal(computeAutoFloaterDepth(2, 3), 2);
  assert.equal(computeAutoFloaterDepth(3, 3), 3);

  // Measure water tier by water block type (110 -> 1, 113 -> 2, 114 -> 3) regardless of vertical column height
  const world = generateWorld('WATERCHECK');
  ensureFluidArrays(world);
  const tx = 20;
  for (let y = 10; y < 20; y++) {
    const idx = tileIndexIn(world, tx, y);
    world.fg[idx] = ITEM_IDS.AIR;
    world.fluidType![idx] = 0;
    world.fluidLevel![idx] = 0;
  }
  // Single tile of Shallow Water (fluidType=1) -> waterColumnTiles = 1
  const idxShallow = tileIndexIn(world, tx, 12);
  world.fluidType![idxShallow] = 1;
  world.fluidLevel![idxShallow] = 8;
  assert.equal(measureWaterColumnDepth(world, tx, 12).waterColumnTiles, 1);
  assert.equal(measureWaterColumnDepth(world, tx, 12).isWaterSurface, true);

  // Single tile of Ocean Water (fluidType=3) -> waterColumnTiles = 2
  world.fluidType![idxShallow] = 3;
  assert.equal(measureWaterColumnDepth(world, tx, 12).waterColumnTiles, 2);

  // Single tile of Darkdepth Water (fluidType=4) -> waterColumnTiles = 3
  world.fluidType![idxShallow] = 4;
  assert.equal(measureWaterColumnDepth(world, tx, 12).waterColumnTiles, 3);
});

test('12 baits/lures (4 per water tier across Shallow, Ocean, Darkdepth) decay by 0.5 per water tier step', () => {
  assert.equal(DEFAULT_FISHING_BAITS.length, 12);
  for (let d = 1; d <= 3; d++) {
    const tierBaits = DEFAULT_FISHING_BAITS.filter((b) => b.intendedDepth === d);
    assert.equal(tierBaits.length, 4, `Water tier ${d} must have 4 baits`);
  }

  // Exact halving per water tier step from intendedDepth = 2
  assert.equal(computeBaitDepthFalloff(2, 2, 0.5), 1);
  assert.equal(computeBaitDepthFalloff(1, 2, 0.5), 0.5);
  assert.equal(computeBaitDepthFalloff(3, 2, 0.5), 0.5);
  assert.equal(computeBaitDepthFalloff(1, 3, 0.5), 0.25);
});

test('27 fish species across 3 Water Sets (11 Shallow, 9 Ocean, 7 Darkdepth) obey Common 50%, Uncommon 30%, Rare 15%, Epic 3.5%, Legendary 1.5% split equally per tier', () => {
  assert.equal(DEFAULT_FISHING_DEPTHS.length, 3);
  const expectedCounts: Record<number, number> = { 1: 11, 2: 9, 3: 7 };
  const expectedRarityCounts: Record<number, Record<string, number>> = {
    1: { common: 4, uncommon: 3, rare: 2, epic: 1, legendary: 1 },
    2: { common: 4, uncommon: 2, rare: 1, epic: 1, legendary: 1 },
    3: { common: 2, uncommon: 2, rare: 1, epic: 1, legendary: 1 },
  };
  const rarityTotalPct: Record<string, number> = {
    common: 50,
    uncommon: 30,
    rare: 15,
    epic: 3.5,
    legendary: 1.5,
  };
  let totalSpecies = 0;

  for (const depthCfg of DEFAULT_FISHING_DEPTHS) {
    assert.equal(
      depthCfg.species.length,
      expectedCounts[depthCfg.depth],
      `Water tier ${depthCfg.depth} species count mismatch`
    );
    totalSpecies += depthCfg.species.length;

    const sum = depthCfg.species.reduce((acc, s) => acc + s.biteChancePct, 0);
    assert.ok(Math.abs(sum - 100) < 0.01, `Water tier ${depthCfg.depth} bite percentages must sum to 100% (got ${sum})`);

    const expRarities = expectedRarityCounts[depthCfg.depth];
    for (const [rarity, count] of Object.entries(expRarities)) {
      const matching = depthCfg.species.filter((sp) => CATALOG[sp.itemId]?.rarity === rarity);
      assert.equal(
        matching.length,
        count,
        `Water tier ${depthCfg.depth} rarity ${rarity} count must be ${count}`
      );
      const expectedEach = rarityTotalPct[rarity] / count;
      for (const sp of matching) {
        assert.ok(
          Math.abs(sp.biteChancePct - expectedEach) < 0.01,
          `${sp.name} (${rarity}) biteChancePct must equal ${expectedEach}% (got ${sp.biteChancePct}%)`
        );
      }
    }

    // Every fish species must exist in CATALOG as unstackable (stackLimit === 1)
    for (const sp of depthCfg.species) {
      const def = CATALOG[sp.itemId];
      assert.ok(def, `Missing catalog item for ${sp.name}`);
      assert.equal(def.stackLimit, 1, `${sp.name} must be unstackable (stackLimit === 1)`);
      assert.ok(sp.minWeightGrams > 0 && sp.maxWeightGrams > sp.minWeightGrams);
    }
  }
  assert.equal(totalSpecies, 27, 'Total fish species across 3 water pools must equal 27');

  // Exotic Filter increases rare fish share while keeping total at 100%
  const d2 = DEFAULT_FISHING_DEPTHS.find((d) => d.depth === 2)!;
  const d2Bait = DEFAULT_FISHING_BAITS.find((b) => b.intendedDepth === 2 && b.pairRank === 2)!;
  const baseChances = computeAdjustedSpeciesChances(d2.species, 0);
  const filteredChances = computeAdjustedSpeciesChances(d2.species, d2Bait.exoticFilter);
  const filteredSum = filteredChances.reduce((acc, c) => acc + c.chancePct, 0);
  assert.ok(Math.abs(filteredSum - 100) < 0.05, `Filtered Ocean Water chances must sum to 100% (got ${filteredSum})`);
  const legendaryFishId = d2.species[d2.species.length - 1].itemId;
  const legBase = baseChances.find((c) => c.species.itemId === legendaryFishId)!.chancePct;
  const legFiltered = filteredChances.find((c) => c.species.itemId === legendaryFishId)!.chancePct;
  assert.ok(legFiltered > legBase, 'Exotic Filter must boost rarer fish bite share');

  // Weight formatting always in 0.00kg format (never grams directly)
  assert.equal(formatFishWeight(420), '0.42kg');
  assert.equal(formatFishWeight(14650), '14.65kg');

  // Big Fish Magnet shifts weight upward on average
  const sp = d2.species[0];
  const rollLow = rollFishWeightAndTier(sp, d2.sizeChances, 0, () => 0.85);
  const rollBoosted = rollFishWeightAndTier(sp, d2.sizeChances, d2Bait.bigFishMagnet, () => 0.85);
  assert.ok(rollBoosted.weightGrams >= rollLow.weightGrams, 'Big Fish Magnet must bias weight upward');
});

test('FishingMinigameController enforces two-state REELING <-> DAZE_REELER lifecycle, horizontal momentum reticle, instant-catch bypass, and immediate catch at 0 Fish Health', () => {
  const rngVal = 0.99; // Avoid random lure steal / instant runs when deterministic
  const ctrl = new FishingMinigameController({
    config: { ...FISHING_MINIGAME_CONFIG, base_lure_stolen_chance: 0, slow_motion_time_scale: 1 },
    rng: () => rngVal,
  });

  // 1. IDLE_READY -> WAITING
  assert.equal(ctrl.getPhase(), 'IDLE_READY');
  ctrl.startCast({ bobberTx: 10, bobberTy: 10, effectiveDepth: 2, facing: 1, waitDurationSec: 1.5 });
  assert.equal(ctrl.getPhase(), 'WAITING');

  // 2. Instant-catch non-fish bypasses REELING immediately on Hook tap
  ctrl.triggerBite({
    kind: 'instant_item',
    itemId: ITEM_IDS.GP_WOOD_BLOCK,
    name: 'Sunken Planks',
    depth: 2,
    qty: 2,
  });
  assert.equal(ctrl.getPhase(), 'STRIKE_WINDOW');
  const instantRes = ctrl.pressActionButton();
  assert.equal(instantRes.snapshot.phase, 'IDLE_READY');
  assert.equal(instantRes.snapshot.lastEvent, 'instant_catch');
  assert.equal(instantRes.awardPayload?.itemId, ITEM_IDS.GP_WOOD_BLOCK);

  // 3. Live fish hooked -> REELING with horizontal momentum reticle & Stamina/Health/Tension initialized at 100%
  ctrl.startCast({ bobberTx: 10, bobberTy: 10, effectiveDepth: 1, facing: 1, waitDurationSec: 1.0 });
  ctrl.triggerBite({
    kind: 'fish',
    itemId: ITEM_IDS.FISH_BLUEGILL,
    name: 'Bluegill Sunfish',
    depth: 1,
    weightGrams: 380,
    sizeTier: 'medium',
    rarity: 'common',
    difficulty: 0.6,
    fishRunBias: 0.5,
  });
  ctrl.pressActionButton();
  assert.equal(ctrl.getPhase(), 'REELING');
  assert.equal(ctrl.getSnapshot().fishStaminaRatio, 1);
  assert.equal(ctrl.getSnapshot().fishHealthRatio, 1);
  assert.equal(ctrl.getSnapshot().lineTensionRatio, 1);

  // Hold Right -> reticle accelerates smoothly, then releasing glides with drag (not instant 0 velocity)
  ctrl.setTrackInput(false, true);
  ctrl.step(0.1);
  const velWhileHolding = ctrl.getSnapshot().reticleVel;
  assert.ok(velWhileHolding > 0.2, 'Holding Right must accelerate reticle positively');

  ctrl.setTrackInput(false, false);
  ctrl.step(0.05);
  const velAfterRelease = ctrl.getSnapshot().reticleVel;
  assert.ok(
    velAfterRelease > 0 && velAfterRelease < velWhileHolding,
    'Releasing input must smoothly damp velocity with reticle_drag instead of stopping instantaneously'
  );

  // SAFETY GUARDRAIL: Premature action tap during Active Tracking is strictly ignored
  const afterPremature = ctrl.pressActionButton().snapshot;
  assert.equal(afterPremature.phase, 'REELING', 'Premature tap must NOT cancel or end Active Tracking');

  // Exhaust Fish Stamina inside Drag Box -> transitions immediately into DAZE_REELER
  ctrl.updateModifiers({
    target_zone_width: 0.9,
    reticle_speed_multiplier: 1.0,
    fish_resistance_damping: 1.5,
    progress_fill_rate: 1.0,
    fish_move_speed: 0.3,
    fish_run_probability: 0.0,
    strike_window_duration: 2.0,
    bite_wait_rate: 1.0,
    small_bite_sensitivity: 0.8,
    prevent_lure_stolen: true,
    rod_reel_strength: 60,
    rod_damage_power: 100,
    rod_line_tension_capacity: 100,
    fish_max_stamina: 60,
    fish_max_health: 100,
    fish_line_tension_depletion_rate: 15,
    fish_rarity: 'common',
    fish_daze_min_sec: 4.5,
    fish_daze_max_sec: 5.5,
  });
  for (let i = 0; i < 30 && ctrl.getPhase() === 'REELING'; i++) {
    ctrl.step(0.05);
  }
  assert.equal(ctrl.getPhase(), 'DAZE_REELER', 'Reaching 0 Fish Stamina must enter DAZE_REELER');
  const dazeSnap = ctrl.getSnapshot();
  assert.equal(dazeSnap.fishStamina, 0);
  assert.equal(dazeSnap.reelerPinAngleRad, 0, 'Reeler pin must start at 12 o-clock (0 rad)');
  const frozenFishPos = dazeSnap.fishPos;
  ctrl.step(0.1);
  assert.equal(ctrl.getSnapshot().fishPos, frozenFishPos, 'Fish must remain completely stationary during Daze');

  // Counterclockwise circular Reeler rotation damages Fish Health and catches immediately at 0 Health
  let angle = 0;
  let caughtRes = null;
  for (let i = 0; i < 20; i++) {
    angle = (angle + Math.PI / 6) % (Math.PI * 2);
    const res = ctrl.applyReelerAngle(angle, 0.12);
    if (res.snapshot.phase === 'IDLE_READY') {
      caughtRes = res;
      break;
    }
  }
  assert.ok(caughtRes, 'Reducing Fish Health to 0 via Reeler must immediately catch the fish');
  assert.equal(caughtRes.snapshot.lastEvent, 'catch_landed');
  assert.equal(caughtRes.awardPayload?.itemId, ITEM_IDS.FISH_BLUEGILL);
});

test('5-Tier Fuel Cell Farmablocks (25 blocks) replace all 40 legacy Farmablocks & Seeds and obey Matteragen per-unit 1-4 tier filters', () => {
  // All 40 legacy Farmablocks (900..939) & 40 legacy Seeds (950..989) are retired & absent from CATALOG
  for (let id = 900; id <= 939; id++) {
    assert.equal(CATALOG[id], undefined, `Legacy farmablock #${id} must be removed from CATALOG`);
    assert.ok(RETIRED_ITEM_IDS.has(id), `Legacy farmablock #${id} must be in RETIRED_ITEM_IDS`);
  }
  for (let id = 950; id <= 989; id++) {
    assert.equal(CATALOG[id], undefined, `Legacy farmablock seed #${id} must be removed from CATALOG`);
    assert.ok(RETIRED_ITEM_IDS.has(id), `Legacy farmablock seed #${id} must be in RETIRED_ITEM_IDS`);
  }

  // Exactly 25 Fuel Cell Farmablocks (5 Tiers x 5 Volumes: 1200..1224) with ascending tier hardness & gem bands
  const fuelCells = Object.values(CATALOG).filter((d) => d.id >= 1200 && d.id <= 1224);
  assert.equal(fuelCells.length, 25);

  for (let tier = 1; tier <= 5; tier++) {
    const tierCells = fuelCells.filter((c) => c.farmableTier === tier).sort((a, b) => a.id - b.id);
    assert.equal(tierCells.length, 5, `Tier ${tier} must have 5 volume states`);
    const v1Spec = getFarmableSpec(tierCells[0].id)!;
    const v5Spec = getFarmableSpec(tierCells[4].id)!;
    // Volume 5 must pay more gems than Volume 1 within the same tier
    assert.ok(
      v5Spec.maxGemDrop > v1Spec.maxGemDrop,
      `Tier ${tier} Vol 5 gem payout must exceed Vol 1`
    );
    if (tier > 1) {
      const prevTierFirst = fuelCells.find((c) => c.farmableTier === tier - 1)!;
      assert.ok(
        tierCells[0].hardness > prevTierFirst.hardness,
        `Tier ${tier} hardness must exceed Tier ${tier - 1}`
      );
    }
  }

  // Matteragen generators locked to their Tier roll 1-4 Total Units, each individually filtered within that Tier
  const genIds = [
    ITEM_IDS.MATTERAGEN_BOTANICAL,
    ITEM_IDS.MATTERAGEN_GEOMINERAL,
    ITEM_IDS.MATTERAGEN_LUMINESCENT,
    ITEM_IDS.MATTERAGEN_ARCANE,
    ITEM_IDS.MATTERAGEN_COSMIC,
  ];
  genIds.forEach((genId, idx) => {
    const expectedTier = (idx + 1) as 1 | 2 | 3 | 4 | 5;
    assert.equal(getMatteragenTier(genId), expectedTier);
    const filter = MATTERAGEN_TIER_FILTER_DEFAULTS[expectedTier];
    assert.equal(filter.minUnits, 1);
    assert.equal(filter.maxUnits, 4);

    for (let trial = 0; trial < 25; trial++) {
      const drops = rollMatteragenYield(genId, 1, filter);
      const totalUnits = drops.reduce((acc, d) => acc + d.count, 0);
      assert.ok(totalUnits >= 1 && totalUnits <= 4, `Gen Tier ${expectedTier} must yield 1-4 units (got ${totalUnits})`);
      for (const drop of drops) {
        const def = CATALOG[drop.itemId];
        assert.ok(def, `Drop #${drop.itemId} must exist`);
        assert.equal(
          def.farmableTier,
          expectedTier,
          `Gen Tier ${expectedTier} must only drop Tier ${expectedTier} Fuel Cells (got T${def.farmableTier})`
        );
      }
    }
  });
});

test('Inventory Drop Item spawns full-quantity floating WorldDrop with 3s self-pickup cooldown, Admin delete_inventory_slot deletes individual fish/stack slots, and FishingMinigameController subscribeFrame streams 60fps updates', async () => {
  const { AuthoritativeWorldStore } = await import('../../server/worldStore.ts');

  // SubscribeFrame and pre-populated bitePayload race safety
  const ctrl = new FishingMinigameController();
  let frameCallbacks = 0;
  const unsub = ctrl.subscribeFrame(() => {
    frameCallbacks++;
  });
  ctrl.startCast({
    bobberTx: 12,
    bobberTy: 10,
    effectiveDepth: 2,
    facing: 1,
    waitDurationSec: 0.2,
    bitePayload: {
      kind: 'fish',
      itemId: ITEM_IDS.FISH_RAINBOW_TROUT,
      name: 'Rainbow Trout',
      depth: 2,
      weightGrams: 1850,
      sizeTier: 'large',
      difficulty: 0.85,
      fishRunBias: 0.4,
    },
  });
  // Expire wait timer purely via step() before server triggerBite arrives (step clamps dt to 0.1s per frame)
  ctrl.step(0.1);
  ctrl.step(0.1);
  ctrl.step(0.1);
  assert.equal(ctrl.getPhase(), 'STRIKE_WINDOW');
  assert.equal(ctrl.getSnapshot().bitePayload?.itemId, ITEM_IDS.FISH_RAINBOW_TROUT);
  assert.ok(frameCallbacks >= 2, 'subscribeFrame must fire on startCast and step');
  unsub();

  // Join world via AuthoritativeWorldStore to test full-quantity dropInventoryItemToWorld, 3s pickup cooldown, and trashInventoryItem
  const store = new AuthoritativeWorldStore();
  const suffix = Date.now().toString(36).slice(-5).toUpperCase();
  const reg = store.registerAccount({
    email: `droptest_${suffix.toLowerCase()}@alteria.test`,
    username: `DR${suffix}`,
    password: 'StrongPass123!',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;
  const account = reg.account;

  const joined = store.joinWorld(account, `DROPTEST${suffix}`);
  assert.equal(joined.ok, true);
  if (!joined.ok) return;
  const live = joined.world;

  store.addInventoryPartial(account, ITEM_IDS.BAIT_D1_EARTHWORM, 42);
  assert.equal(account.inventory.find((s) => s.itemId === ITEM_IDS.BAIT_D1_EARTHWORM)?.qty, 42);

  const dropRes = store.handleDropInventoryItem(live, account, { itemId: ITEM_IDS.BAIT_D1_EARTHWORM });
  assert.equal(dropRes.ok, true);
  if (!dropRes.ok) return;
  assert.equal(
    account.inventory.find((s) => s.itemId === ITEM_IDS.BAIT_D1_EARTHWORM),
    undefined,
    'Drop Item must drop full quantity from inventory'
  );
  assert.equal(live.drops.has(dropRes.drop.id), true, 'Drop Item must spawn a floating WorldDrop in the world');
  assert.equal(dropRes.drop.itemId, ITEM_IDS.BAIT_D1_EARTHWORM);
  assert.equal(dropRes.drop.qty, 42);
  assert.equal(dropRes.drop.droppedByPlayerId, account.id);
  assert.ok((dropRes.drop.pickupUnlockAt ?? 0) > Date.now(), 'Spawned drop must have a 3s self-pickup cooldown');

  // Immediate self-pickup before cooldown expires must be ignored
  const immediatePickup = store.handlePickupDrop(live, account, dropRes.drop.id);
  assert.equal(immediatePickup.ok, false, 'Self-pickup must be blocked during 3s cooldown');
  assert.equal(live.drops.has(dropRes.drop.id), true);

  // Admin delete_inventory_slot (trashInventoryItem) for individual caught fish instance
  const f1 = store.addFishInventorySlot(account, ITEM_IDS.FISH_SWORDFISH, 124500, 'huge', 4);
  const f2 = store.addFishInventorySlot(account, ITEM_IDS.FISH_BLUEGILL, 310, 'medium', 1);
  assert.equal(f1.ok && f2.ok, true);
  if (!f1.ok || !f2.ok) return;

  const delRes = store.trashInventoryItem(account, {
    itemId: ITEM_IDS.FISH_SWORDFISH,
    fishInstanceId: f1.slot.fishInstanceId,
  });
  assert.equal(delRes.ok, true);
  assert.equal(
    account.inventory.some((s) => s.fishInstanceId === f1.slot.fishInstanceId),
    false,
    'Deleted fish slot must be removed'
  );
  assert.equal(
    account.inventory.some((s) => s.fishInstanceId === f2.slot.fishInstanceId),
    true,
    'Other fish slots must remain untouched'
  );

  // Multiple fishes of the EXACT same species must NEVER stack in Vaultbox or merge on withdrawal
  const bluegillTiny = store.addFishInventorySlot(account, ITEM_IDS.FISH_BLUEGILL, 150, 'tiny', 1);
  const bluegillHuge = store.addFishInventorySlot(account, ITEM_IDS.FISH_BLUEGILL, 880, 'huge', 1);
  assert.equal(bluegillTiny.ok && bluegillHuge.ok, true);
  if (!bluegillTiny.ok || !bluegillHuge.ok) return;

  assert.notEqual(bluegillTiny.slot.fishInstanceId, bluegillHuge.slot.fishInstanceId);
  assert.ok(
    (bluegillHuge.slot.fishGemValue ?? 0) > (bluegillTiny.slot.fishGemValue ?? 0),
    'Heavier fish of same species must have higher individual catch gem value'
  );

  // Create a Vaultbox in the world owned by account
  live.state.vaultboxes = live.state.vaultboxes ?? {};
  live.state.vaultboxes['10,10'] = {
    x: 10,
    y: 10,
    ownerId: account.id,
    ownerName: account.name,
    slots: [null, null, null, null, null, null],
  };

  // Deposit first Bluegill (150g) -> occupies Vaultbox tile 0, leaving the other Bluegills in Backpack
  const dep1 = store.handleConfigureVaultbox(live, account, 10, 10, {
    action: 'deposit',
    itemId: ITEM_IDS.FISH_BLUEGILL,
    fishInstanceId: bluegillTiny.slot.fishInstanceId,
  });
  assert.equal(dep1.ok, true);
  assert.equal(
    account.inventory.some((s) => s.fishInstanceId === bluegillTiny.slot.fishInstanceId),
    false,
    'Deposited tiny Bluegill must leave Backpack'
  );
  assert.equal(
    account.inventory.some((s) => s.fishInstanceId === bluegillHuge.slot.fishInstanceId),
    true,
    'Huge Bluegill of same species must NOT be consumed or merged when depositing tiny Bluegill'
  );

  // Deposit second Bluegill (880g) -> must occupy Vaultbox tile 1 (NEVER stacking onto tile 0!)
  const dep2 = store.handleConfigureVaultbox(live, account, 10, 10, {
    action: 'deposit',
    itemId: ITEM_IDS.FISH_BLUEGILL,
    fishInstanceId: bluegillHuge.slot.fishInstanceId,
  });
  assert.equal(dep2.ok, true);
  const vb = live.state.vaultboxes['10,10'];
  const occupied = vb.slots.filter((s) => s !== null);
  assert.equal(occupied.length, 2, 'Two fishes of the same species must occupy 2 separate Vaultbox tiles');
  assert.equal(occupied[0]?.qty, 1);
  assert.equal(occupied[1]?.qty, 1);
  assert.equal(occupied[0]?.fishWeightGrams, 150);
  assert.equal(occupied[1]?.fishWeightGrams, 880);
  assert.equal(occupied[0]?.fishGemValue, bluegillTiny.slot.fishGemValue);
  assert.equal(occupied[1]?.fishGemValue, bluegillHuge.slot.fishGemValue);

  // Withdraw both Bluegills -> both return as distinct unstackable Backpack slots with their original weights & values
  const w1 = store.handleConfigureVaultbox(live, account, 10, 10, {
    action: 'withdraw',
    slotIndex: 0,
  });
  const w2 = store.handleConfigureVaultbox(live, account, 10, 10, {
    action: 'withdraw',
    slotIndex: 0, // After compacting, the second fish shifts to index 0
  });
  assert.equal(w1.ok && w2.ok, true);

  const restoredTiny = account.inventory.find((s) => s.fishInstanceId === bluegillTiny.slot.fishInstanceId);
  const restoredHuge = account.inventory.find((s) => s.fishInstanceId === bluegillHuge.slot.fishInstanceId);
  assert.ok(restoredTiny, 'Tiny Bluegill must be restored as its own Backpack slot');
  assert.ok(restoredHuge, 'Huge Bluegill must be restored as its own Backpack slot');
  assert.equal(restoredTiny?.fishWeightGrams, 150);
  assert.equal(restoredHuge?.fishWeightGrams, 880);
  assert.equal(restoredTiny?.fishGemValue, bluegillTiny.slot.fishGemValue);
  assert.equal(restoredHuge?.fishGemValue, bluegillHuge.slot.fishGemValue);
});

test('Wardrobe Bait slot only allows equipping bait when a Fishing Rod is equipped, vanishes on rod unequip, and Backpack slots can be upgraded', async () => {
  const { AuthoritativeWorldStore } = await import('../../server/worldStore.ts');
  const store = new AuthoritativeWorldStore();
  const suffix = Date.now().toString(36).slice(-5).toUpperCase();
  const reg = store.registerAccount({
    email: `baittest_${suffix.toLowerCase()}@alteria.test`,
    username: `BT${suffix}`,
    password: 'StrongPass123!',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;
  const account = reg.account;

  const rodId = DEFAULT_FISHING_RODS[0].itemId;
  const baitId = ITEM_IDS.BAIT_D1_EARTHWORM;
  store.addInventoryPartial(account, rodId, 1);
  store.addInventoryPartial(account, baitId, 4);

  // 1. Cannot equip bait in Wardrobe when no Fishing Rod is equipped in hand
  const failNoRod = store.handleEquipWearable(account, baitId);
  assert.equal(failNoRod.ok, false);
  assert.equal(account.equipped.bait, undefined);

  // 2. Equip Fishing Rod in hand -> now Bait slot is available and Bait can be equipped
  const eqRod = store.handleEquipWearable(account, rodId);
  assert.equal(eqRod.ok, true);
  assert.equal(account.equipped.hand, rodId);

  const eqBait = store.handleEquipWearable(account, baitId);
  assert.equal(eqBait.ok, true);
  assert.equal(account.equipped.bait, baitId);

  // 3. Unequipping the Fishing Rod automatically clears the Wardrobe Bait slot while keeping the bait in inventory
  const uneqRod = store.handleEquipWearable(account, rodId);
  assert.equal(uneqRod.ok, true);
  assert.equal(account.equipped.hand, undefined);
  assert.equal(account.equipped.bait, undefined, 'Bait slot must vanish and clear when rod is unequipped');
  assert.equal(
    account.inventory.find((s) => s.itemId === baitId)?.qty,
    4,
    'Bait quantity must remain safely in inventory when rod is unequipped'
  );

  // 4. Personal Inventory capacity upgrade expands maxInventorySlots from 20 -> 25 -> 30
  account.gems = 1000;
  assert.equal(store.getMaxBackpackSlots(account), 20);
  const up1 = store.handleUpgradeInventorySlots(account);
  assert.equal(up1.ok, true);
  assert.equal(store.getMaxBackpackSlots(account), 25);
  assert.equal(account.gems, 850);

  const up2 = store.handleUpgradeInventorySlots(account);
  assert.equal(up2.ok, true);
  assert.equal(store.getMaxBackpackSlots(account), 30);
  assert.equal(account.gems, 550);
});

test('5-Level Rod Handling Quality (Lv 1..5) starts at Level 1 on all 6 fresh rods and scales sideways speed, reeling speed, and zone width', () => {
  // All 6 fresh rods default to Handling Quality Level 1 ('poor')
  for (const rod of DEFAULT_FISHING_RODS) {
    assert.equal(rod.handlingTier, 'poor', `${rod.name} fresh default must start at Level 1 ('poor')`);
  }

  const rod = DEFAULT_FISHING_RODS[2];
  const bait = DEFAULT_FISHING_BAITS[0];
  const species = getFishSpeciesProfile(ITEM_IDS.FISH_BLUEGILL)!;

  const modsByLevel = ([1, 2, 3, 4, 5] as const).map((level) =>
    buildFishingModifiers({
      rod,
      rodHandlingQuality: level,
      bait,
      effectiveDepth: 1,
      connectedArea: 12,
      species,
      sizeTier: 'medium',
    })
  );

  for (let i = 1; i < modsByLevel.length; i++) {
    assert.ok(
      modsByLevel[i].target_zone_width > modsByLevel[i - 1].target_zone_width,
      `Handling Lv ${i + 1} zone width must exceed Lv ${i}`
    );
    assert.ok(
      modsByLevel[i].reticle_speed_multiplier > modsByLevel[i - 1].reticle_speed_multiplier,
      `Handling Lv ${i + 1} sideways maneuvering speed must exceed Lv ${i}`
    );
    assert.ok(
      modsByLevel[i].progress_fill_rate > modsByLevel[i - 1].progress_fill_rate,
      `Handling Lv ${i + 1} reeling speed must exceed Lv ${i}`
    );
  }

  // Verify actual sideways reticle velocity in FishingMinigameController increases with Handling Quality Lv 1 -> Lv 5
  const measureReticleSpeed = (mods: (typeof modsByLevel)[number]) => {
    const ctrl = new FishingMinigameController({ modifiers: mods, rng: () => 0.99 });
    ctrl.startCast({ bobberTx: 10, bobberTy: 10, effectiveDepth: 1, facing: 1, waitDurationSec: 0.5 });
    ctrl.triggerBite({
      kind: 'fish',
      itemId: species.itemId,
      name: species.name,
      depth: 1,
      weightGrams: 350,
      sizeTier: 'medium',
      difficulty: species.difficulty,
      fishRunBias: species.fishRunBias,
    });
    ctrl.pressActionButton();
    ctrl.setTrackInput(false, true);
    ctrl.step(0.08);
    return ctrl.getSnapshot().reticleVel;
  };

  assert.ok(
    measureReticleSpeed(modsByLevel[4]) > measureReticleSpeed(modsByLevel[0]),
    'Handling Lv 5 must achieve higher sideways reticle maneuvering velocity than Lv 1'
  );
});

test('Species-specific 5-tier fish weight ranges, species-specific size difficulty, 5 visual size scales, and minimalist catch title', () => {
  for (const depthCfg of DEFAULT_FISHING_DEPTHS) {
    for (const sp of depthCfg.species) {
      const ranges = getSpeciesWeightRanges(sp);
      assert.equal(ranges.tiny.minGrams, sp.minWeightGrams);
      assert.equal(ranges.huge.maxGrams, sp.maxWeightGrams);
      assert.equal(ranges.small.minGrams, ranges.tiny.maxGrams + 1);
      assert.equal(ranges.medium.minGrams, ranges.small.maxGrams + 1);
      assert.equal(ranges.large.minGrams, ranges.medium.maxGrams + 1);
      assert.equal(ranges.huge.minGrams, ranges.large.maxGrams + 1);
      assert.equal(getFishSizeTierForWeight(sp, sp.minWeightGrams), 'tiny');
      assert.equal(getFishSizeTierForWeight(sp, sp.maxWeightGrams), 'huge');
    }
  }

  // Size difficulty scales monotonically Tiny -> Huge and escalates steeper for apex species than D1 panfish
  const bluegill = getFishSpeciesProfile(ITEM_IDS.FISH_BLUEGILL)!;
  const oarfish = getFishSpeciesProfile(ITEM_IDS.FISH_GIANT_OARFISH)!;
  const bgTiny = computeSpeciesSizeDifficultyMultiplier(bluegill, 'tiny');
  const bgHuge = computeSpeciesSizeDifficultyMultiplier(bluegill, 'huge');
  const oarTiny = computeSpeciesSizeDifficultyMultiplier(oarfish, 'tiny');
  const oarHuge = computeSpeciesSizeDifficultyMultiplier(oarfish, 'huge');
  assert.ok(bgHuge.moveSpeedMult > bgTiny.moveSpeedMult);
  assert.ok(bgHuge.runProbMult > bgTiny.runProbMult);
  assert.ok(
    oarHuge.moveSpeedMult - oarTiny.moveSpeedMult > bgHuge.moveSpeedMult - bgTiny.moveSpeedMult,
    'Giant Oarfish size difficulty span must escalate more steeply than Bluegill'
  );

  // 5 distinct visual scale states strictly increasing Tiny -> Huge and <= 1.0
  const scales = (['tiny', 'small', 'medium', 'large', 'huge'] as const).map((t) => getFishVisualScale(t));
  for (let i = 1; i < scales.length; i++) {
    assert.ok(scales[i] > scales[i - 1], `Visual scale ${i} must exceed ${i - 1}`);
  }
  assert.ok(scales[0] >= 0.5 && scales[4] <= 1.0);

  // Minimalist Successful Catch title format: Species (Size) 0.00kg
  assert.equal(formatFishCatchTitle('Bluegill', 'large', 850), 'Bluegill (Large) 0.85kg');
  assert.equal(formatFishCatchTitle('Giant Oarfish', 'huge', 184250), 'Giant Oarfish (Huge) 184.25kg');
});

test('2-block surface water fishing cast range, wearable hand tool check, and server worn-rod & range enforcement', async () => {
  // Player standing with feet inside tile (10, 10)
  const player = { x: 10 * TILE_SIZE, y: 11 * TILE_SIZE - PLAYER_HEIGHT };
  assert.equal(isWithinFishingCastRange(player, 12, 10), true, '2 blocks right must be within range');
  assert.equal(isWithinFishingCastRange(player, 8, 12), true, '2 blocks diagonally must be within range');
  assert.equal(isWithinFishingCastRange(player, 13, 10), false, '3 blocks right must be rejected');
  assert.equal(isWithinFishingCastRange(player, 10, 13), false, '3 blocks down must be rejected');

  // Wearable hand tools (rods, pickaxes, hoes) vs non-wearable tools/items
  assert.equal(isWearableHandTool(ITEM_IDS.TOY_OF_A_ROD), true);
  assert.equal(isWearableHandTool(ITEM_IDS.UNIVERSAL_MASTER_ROD), true);
  assert.equal(isWearableHandTool(ITEM_IDS.FIST), false);
  assert.equal(isWearableHandTool(ITEM_IDS.WRENCH), false);
  assert.equal(isWearableHandTool(ITEM_IDS.BAIT_D1_EARTHWORM), false);
  assert.equal(isWearableHandTool(ITEM_IDS.GP_DIRT), false);

  // Server enforces worn rod + 2-block range on cast
  const { AuthoritativeWorldStore } = await import('../../server/worldStore.ts');
  const store = new AuthoritativeWorldStore();
  const suffix = Date.now().toString(36).slice(-5).toUpperCase();
  const reg = store.registerAccount({
    email: `castcheck_${suffix.toLowerCase()}@alteria.test`,
    username: `CC${suffix}`,
    password: 'StrongPass123!',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;
  const account = reg.account;
  const joined = store.joinWorld(account, `CASTCHK${suffix}`);
  assert.equal(joined.ok, true);
  if (!joined.ok) return;
  const live = joined.world;

  ensureFluidArrays(live.state);
  const px = 20;
  const py = 20;
  const p = live.players.get(account.id)!;
  p.x = px * TILE_SIZE;
  p.y = (py + 1) * TILE_SIZE - PLAYER_HEIGHT;

  // Place clean surface water tiles at (22, 20) [within 2 blocks] and (23, 20) [3 blocks away]
  for (const wx of [22, 23]) {
    live.state.fg[tileIndexIn(live.state, wx, py - 1)] = ITEM_IDS.AIR;
    live.state.fluidType![tileIndexIn(live.state, wx, py - 1)] = 0;
    live.state.fluidLevel![tileIndexIn(live.state, wx, py - 1)] = 0;
    live.state.fg[tileIndexIn(live.state, wx, py)] = ITEM_IDS.AIR;
    live.state.fluidType![tileIndexIn(live.state, wx, py)] = 1;
    live.state.fluidLevel![tileIndexIn(live.state, wx, py)] = 8;
  }

  store.addInventoryPartial(account, ITEM_IDS.TOY_OF_A_ROD, 1);
  store.addInventoryPartial(account, ITEM_IDS.BAIT_D1_EARTHWORM, 5);

  // Fresh rod in backpack gets Handling Quality Level 1
  const freshRodSlot = account.inventory.find((s) => s.itemId === ITEM_IDS.TOY_OF_A_ROD);
  assert.equal(freshRodSlot?.rodHandlingQuality, 1);

  // Casting without wearing the rod in hand must fail
  const notWornRes = store.handleCastFishing(
    live,
    account,
    22,
    py,
    ITEM_IDS.TOY_OF_A_ROD,
    ITEM_IDS.BAIT_D1_EARTHWORM
  );
  assert.equal(notWornRes.ok, false, 'Casting without equipping the fishing rod in hand must be rejected');

  // Wear rod and bait
  assert.equal(store.handleEquipWearable(account, ITEM_IDS.TOY_OF_A_ROD).ok, true);
  assert.equal(store.handleEquipWearable(account, ITEM_IDS.BAIT_D1_EARTHWORM).ok, true);

  // Casting 3 blocks away must fail
  const tooFarRes = store.handleCastFishing(
    live,
    account,
    23,
    py,
    ITEM_IDS.TOY_OF_A_ROD,
    ITEM_IDS.BAIT_D1_EARTHWORM
  );
  assert.equal(tooFarRes.ok, false, 'Casting to surface water 3 blocks away must be rejected');

  // Casting 2 blocks away on Shallow Water with Shallow Water Rod must succeed
  const okCastRes = store.handleCastFishing(
    live,
    account,
    22,
    py,
    ITEM_IDS.TOY_OF_A_ROD,
    ITEM_IDS.BAIT_D1_EARTHWORM
  );
  assert.equal(okCastRes.ok, true, 'Casting to surface water within 2 blocks with worn rod must succeed');

  // Place Darkdepth Water (fluidType=4) at (22, py): lower-tier Shallow Water Rod must be rejected!
  live.state.fluidType![tileIndexIn(live.state, 22, py)] = 4;
  const lowRodOnDarkdepth = store.handleCastFishing(
    live,
    account,
    22,
    py,
    ITEM_IDS.TOY_OF_A_ROD,
    ITEM_IDS.BAIT_D1_EARTHWORM
  );
  assert.equal(
    lowRodOnDarkdepth.ok,
    false,
    'Lower-tier Shallow Water Rod must not be usable on higher-tier Darkdepth Water'
  );

  // Equip Darkdepth Water Rod (137): can fish Darkdepth Water AND lower-tier Shallow Water!
  store.addInventoryPartial(account, ITEM_IDS.HOBBYIST_FISHING_ROD, 1);
  assert.equal(store.handleEquipWearable(account, ITEM_IDS.HOBBYIST_FISHING_ROD).ok, true);
  assert.equal(store.handleEquipWearable(account, ITEM_IDS.BAIT_D1_EARTHWORM).ok, true);
  const highRodOnDarkdepth = store.handleCastFishing(
    live,
    account,
    22,
    py,
    ITEM_IDS.HOBBYIST_FISHING_ROD,
    ITEM_IDS.BAIT_D1_EARTHWORM
  );
  assert.equal(highRodOnDarkdepth.ok, true, 'Darkdepth Water Rod must be usable on Darkdepth Water');

  live.state.fluidType![tileIndexIn(live.state, 22, py)] = 1; // Back to Shallow Water
  const highRodOnShallow = store.handleCastFishing(
    live,
    account,
    22,
    py,
    ITEM_IDS.HOBBYIST_FISHING_ROD,
    ITEM_IDS.BAIT_D1_EARTHWORM
  );
  assert.equal(highRodOnShallow.ok, true, 'Better Darkdepth Water Rod must be usable on lower Shallow Water');
});

test('Water-tier scaled preset bite wait limits (T1..T3) and stronger fish resistance & bar movement per water tier', () => {
  const rod = DEFAULT_FISHING_RODS[2];
  const bait = DEFAULT_FISHING_BAITS[0];
  const species = getFishSpeciesProfile(ITEM_IDS.FISH_BLUEGILL)!;
  const baseMods = buildFishingModifiers({
    rod,
    rodHandlingQuality: 3,
    bait,
    effectiveDepth: 1,
    connectedArea: 10,
    species,
    sizeTier: 'medium',
  });

  // Preset limits increase strictly with each deeper water tier (1..3), and rolled waits stay strictly inside [minSec, maxSec]
  let prevMin = 0;
  let prevMax = 0;
  for (const depth of [1, 2, 3] as const) {
    const lim = getDepthWaitLimits(FISHING_MINIGAME_CONFIG, depth);
    assert.deepEqual(lim, DEFAULT_DEPTH_WAIT_LIMITS_SEC[depth]);
    assert.ok(lim.minSec > prevMin, `Water tier ${depth} min wait must exceed tier ${depth - 1}`);
    assert.ok(lim.maxSec > prevMax, `Water tier ${depth} max wait must exceed tier ${depth - 1}`);
    assert.ok(lim.minSec >= 6, 'Wait times must be substantially longer than old 1-2s waits');

    for (const r of [0.0, 0.25, 0.5, 0.85, 0.999]) {
      const rolled = rollBiteWaitSeconds(FISHING_MINIGAME_CONFIG, baseMods, depth, () => r);
      assert.ok(
        rolled >= lim.minSec && rolled <= lim.maxSec,
        `Water tier ${depth} rolled wait ${rolled}s must stay within [${lim.minSec}, ${lim.maxSec}]`
      );
    }
    prevMin = lim.minSec;
    prevMax = lim.maxSec;
  }

  // Fish movement speed & run probability scale strictly higher for each water tier (1..3)
  const modsByDepth = ([1, 2, 3] as const).map((d) =>
    buildFishingModifiers({
      rod,
      rodHandlingQuality: 3,
      bait,
      effectiveDepth: d,
      connectedArea: 10,
      species,
      sizeTier: 'medium',
    })
  );
  for (let i = 1; i < modsByDepth.length; i++) {
    assert.ok(
      modsByDepth[i].fish_move_speed > modsByDepth[i - 1].fish_move_speed,
      `Water tier ${i + 1} fish_move_speed must exceed tier ${i}`
    );
    assert.ok(
      modsByDepth[i].fish_run_probability > modsByDepth[i - 1].fish_run_probability,
      `Water tier ${i + 1} fish_run_probability must exceed tier ${i}`
    );
  }
});

test('Floating item collection disables magnetic pull and covers whole-tile bounding box overlap', async () => {
  assert.equal(DROP_MAGNET_RADIUS, 0, 'Magnetic pull radius must be disabled (0)');

  const player = { x: 10 * TILE_SIZE, y: 10 * TILE_SIZE };
  const centerX = player.x + PLAYER_WIDTH * 0.5;
  const centerY = player.y + PLAYER_HEIGHT * 0.5;

  // Drop in a non-overlapping adjacent tile (tile 11) must NOT touch
  assert.equal(
    isPlayerTouchingDrop(player, { x: centerX + 60, y: centerY }),
    false,
    'Floating drop on an adjacent non-overlapping tile must NOT trigger distant pickup'
  );
  // Drop anywhere inside an overlapped tile (even at the far edge of tile 10,10) MUST touch
  assert.equal(
    isPlayerTouchingDrop(player, { x: 10 * TILE_SIZE + TILE_SIZE - 2, y: 10 * TILE_SIZE + 2 }),
    true,
    'Touching any part of the floating drop tile must trigger whole-tile pickup'
  );
  // Drop directly overlapped by player walking over it MUST touch
  assert.equal(
    isPlayerTouchingDrop(player, { x: centerX + 10, y: centerY + 20 }),
    true,
    'Walking directly over floating drop must trigger pickup'
  );

  // Server handlePickupDrop enforces direct touch overlap (rejects distant drop, accepts walk-over drop)
  const { AuthoritativeWorldStore } = await import('../../server/worldStore.ts');
  const store = new AuthoritativeWorldStore();
  const suffix = Date.now().toString(36).slice(-5).toUpperCase();
  const reg = store.registerAccount({
    email: `touchdrop_${suffix.toLowerCase()}@alteria.test`,
    username: `TD${suffix}`,
    password: 'StrongPass123!',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;
  const account = reg.account;
  const joined = store.joinWorld(account, `TOUCH${suffix}`);
  assert.equal(joined.ok, true);
  if (!joined.ok) return;
  const live = joined.world;
  const ps = live.players.get(account.id)!;

  const dropId = 'test_direct_touch_drop';
  live.drops.set(dropId, {
    id: dropId,
    itemId: ITEM_IDS.GP_DIRT,
    qty: 5,
    x: ps.x + PLAYER_WIDTH * 0.5 + 85, // Well within old magnet+44 (113px), but NOT touching player body!
    y: ps.y + PLAYER_HEIGHT * 0.5,
  });

  const farAttempt = store.handlePickupDrop(live, account, dropId);
  assert.equal(farAttempt.ok, false, 'Server must reject pickup when player is not directly touching the drop');
  assert.equal(live.drops.has(dropId), true);

  // Move player directly on top of the drop -> pickup succeeds
  ps.x += 80;
  const touchAttempt = store.handlePickupDrop(live, account, dropId);
  assert.equal(touchAttempt.ok, true, 'Server must collect drop when player walks directly over it');
  assert.equal(live.drops.has(dropId), false);

  // Multiple floating drops on the same tile are collected instantaneously in one sweep via collectTouchedDropsForPlayer
  for (let i = 0; i < 4; i++) {
    const multiId = `multi_drop_${i}`;
    live.drops.set(multiId, {
      id: multiId,
      itemId: 0,
      qty: 3,
      isGem: true,
      x: ps.x + 6 + i * 4,
      y: ps.y + 12,
    });
  }
  const gemsBefore = account.gems;
  const swept = store.collectTouchedDropsForPlayer(live, account);
  assert.equal(swept.length, 4, 'All 4 overlapping drops must be collected instantaneously in a single touch sweep');
  assert.equal(account.gems, gemsBefore + 12);
});

test('Smooth inertia and momentum reeling physics avoid choppy velocity snaps on press, reversal, and higher water tiers', () => {
  const rod = DEFAULT_FISHING_RODS[2];
  const bait = DEFAULT_FISHING_BAITS[0];
  const species = getFishSpeciesProfile(ITEM_IDS.FISH_SWORDFISH) ?? getFishSpeciesProfile(ITEM_IDS.FISH_BLUEGILL)!;
  const modsD1 = buildFishingModifiers({
    rod,
    rodHandlingQuality: 3,
    bait,
    effectiveDepth: 1,
    connectedArea: 12,
    species,
    sizeTier: 'medium',
  });
  const modsD3 = buildFishingModifiers({
    rod,
    rodHandlingQuality: 3,
    bait,
    effectiveDepth: 3,
    connectedArea: 28,
    species,
    sizeTier: 'large',
  });

  // 1. Reticle builds momentum smoothly (accelerates gradually rather than snapping instantly) and reverses smoothly
  const ctrl = new FishingMinigameController({ modifiers: modsD1, rng: () => 0.45 });
  ctrl.startCast({ bobberTx: 10, bobberTy: 10, effectiveDepth: 1, facing: 1, waitDurationSec: 0.4 });
  ctrl.triggerBite({
    kind: 'fish',
    itemId: species.itemId,
    name: species.name,
    depth: 1,
    weightGrams: 500,
    sizeTier: 'medium',
    difficulty: species.difficulty,
    fishRunBias: species.fishRunBias,
  });
  ctrl.pressActionButton();

  ctrl.setTrackInput(false, true);
  const velSamples: number[] = [];
  for (let i = 0; i < 12; i++) {
    ctrl.step(1 / 60);
    velSamples.push(ctrl.getSnapshot().reticleVel);
  }
  // Smooth S-curve build-up: first frame velocity is positive yet much smaller than 12th frame velocity
  assert.ok(velSamples[0] > 0 && velSamples[0] < velSamples[11] * 0.3, 'Tracking zone should ramp smoothly with inertia');
  assert.ok(velSamples[11] > velSamples[5], 'Tracking zone velocity should accumulate momentum under sustained hold');

  // Releasing input allows glide carry-over via momentum instead of dead-stopping in 1 frame
  const peakVel = velSamples[11];
  ctrl.setTrackInput(false, false);
  ctrl.step(1 / 60);
  const glideVel1 = ctrl.getSnapshot().reticleVel;
  assert.ok(glideVel1 > peakVel * 0.55 && glideVel1 < peakVel, 'Releasing input must preserve smooth glide momentum');

  // Pressing opposite direction counter-steers smoothly through zero rather than teleporting sign
  ctrl.setTrackInput(true, false);
  ctrl.step(1 / 60);
  const counterVel = ctrl.getSnapshot().reticleVel;
  assert.ok(counterVel < glideVel1, 'Counter-steering must smoothly brake positive momentum');
  for (let i = 0; i < 16; i++) {
    ctrl.step(1 / 60);
  }
  assert.ok(ctrl.getSnapshot().reticleVel < 0, 'Sustained opposite input must smoothly invert tracking zone momentum');

  // 2. Fish velocity transitions are smooth (bounded step-to-step acceleration delta) while still agile at Darkdepth (tier 3)
  const measureMaxJerkAndSpeed = (mods: typeof modsD1, depth: 1 | 3) => {
    let seed = 1337;
    const detRng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const fCtrl = new FishingMinigameController({ modifiers: mods, rng: detRng });
    fCtrl.startCast({ bobberTx: 10, bobberTy: 10, effectiveDepth: depth, facing: 1, waitDurationSec: 0.4 });
    fCtrl.triggerBite({
      kind: 'fish',
      itemId: species.itemId,
      name: species.name,
      depth,
      weightGrams: 600,
      sizeTier: 'medium',
      difficulty: species.difficulty,
      fishRunBias: species.fishRunBias,
    });
    fCtrl.pressActionButton();

    let prevVel = fCtrl.getSnapshot().fishVel;
    let maxStepDelta = 0;
    let totalAbsVel = 0;
    const frames = 180;
    for (let i = 0; i < frames; i++) {
      fCtrl.step(1 / 60);
      if (fCtrl.getPhase() !== 'REELING') break;
      const snap = fCtrl.getSnapshot();
      assert.ok(snap.fishPos >= 0.03 && snap.fishPos <= 0.97, 'Fish position must remain cleanly inside bar bounds');
      const dv = Math.abs(snap.fishVel - prevVel);
      if (dv > maxStepDelta) maxStepDelta = dv;
      prevVel = snap.fishVel;
      totalAbsVel += Math.abs(snap.fishVel);
    }
    return { maxStepDelta, avgSpeed: totalAbsVel / frames };
  };

  const d1Metrics = measureMaxJerkAndSpeed(modsD1, 1);
  const d3Metrics = measureMaxJerkAndSpeed(modsD3, 3);
  assert.ok(d1Metrics.maxStepDelta < 0.14, `T1 fish velocity must change smoothly per frame (got ${d1Metrics.maxStepDelta})`);
  assert.ok(d3Metrics.maxStepDelta < 0.35, `T3 fish velocity must remain smooth per frame without harsh snaps (got ${d3Metrics.maxStepDelta})`);
  assert.ok(d3Metrics.avgSpeed > d1Metrics.avgSpeed * 1.15, 'T3 fish must challenge players with noticeably faster agile swimming than T1');
});

test('Fish size category codes (XS..XL), color-coded badge specs, and Raw Gem Energy Fuel Cell farmablocks', () => {
  const tiers = ['tiny', 'small', 'medium', 'large', 'huge'] as const;
  const expectedCodes = ['XS', 'S', 'M', 'L', 'XL'] as const;
  tiers.forEach((tier, idx) => {
    assert.equal(getFishSizeCode(tier), expectedCodes[idx]);
    assert.equal(getFishSizeRank(tier), idx + 1);
    const badge = getFishSizeBadgeSpec(tier);
    assert.equal(badge.code, expectedCodes[idx]);
    assert.ok(badge.badgeClass.length > 0 && badge.textColor.length > 0 && badge.borderColor.length > 0 && badge.bgColor.length > 0);
  });
  assert.equal(getFishSizeCode(undefined), 'M');

  // All 25 farmablocks (1200..1224) represent Raw Gem Energy cylindrical fuel cell capsules
  const fuelCells = Object.values(CATALOG).filter((d) => d.id >= 1200 && d.id <= 1224);
  assert.equal(fuelCells.length, 25);
  for (const cell of fuelCells) {
    assert.ok(
      cell.name.includes('Gem Cell'),
      `Farmablock #${cell.id} (${cell.name}) should use Raw Gem Energy Gem Cell naming`
    );
  }
});

test('Precise 3-decimal kilogram Catch Card weight formatting and proportional analog sideways joystick steering', () => {
  assert.equal(formatFishWeightPrecise(420), '0.420kg');
  assert.equal(formatFishWeightPrecise(857), '0.857kg');
  assert.equal(formatFishWeightPrecise(14650), '14.650kg');

  const species = DEFAULT_FISHING_DEPTHS[0].species[0];
  const mods = buildFishingModifiers({
    rod: DEFAULT_FISHING_RODS[2],
    rodHandlingQuality: 3,
    bait: DEFAULT_FISHING_BAITS[0],
    effectiveDepth: 1,
    connectedArea: 8,
    species,
    sizeTier: 'medium',
  });

  const makeCtrl = () => {
    const c = new FishingMinigameController({ modifiers: mods, rng: () => 0.5 });
    c.startCast({ bobberTx: 10, bobberTy: 10, effectiveDepth: 1, facing: 1, waitDurationSec: 0.4 });
    c.triggerBite({
      kind: 'fish',
      itemId: species.itemId,
      name: species.name,
      depth: 1,
      weightGrams: 500,
      sizeTier: 'medium',
      difficulty: species.difficulty,
      fishRunBias: species.fishRunBias,
    });
    c.pressActionButton();
    return c;
  };

  const gentle = makeCtrl();
  const full = makeCtrl();
  gentle.setAnalogInput(0.35);
  full.setAnalogInput(1.0);
  for (let i = 0; i < 10; i++) {
    gentle.step(1 / 60);
    full.step(1 / 60);
  }
  const vGentle = gentle.getSnapshot().reticleVel;
  const vFull = full.getSnapshot().reticleVel;
  assert.ok(vGentle > 0 && vFull > vGentle * 1.8, 'Proportional joystick deflection should scale steering speed smoothly');

  gentle.setAnalogInput(-0.8);
  for (let i = 0; i < 20; i++) {
    gentle.step(1 / 60);
  }
  assert.ok(gentle.getSnapshot().reticleVel < 0, 'Negative analog deflection must steer reticle left');

  gentle.setAnalogInput(null);
  gentle.setTrackInput(false, false);
  for (let i = 0; i < 40; i++) {
    gentle.step(1 / 60);
  }
  assert.ok(Math.abs(gentle.getSnapshot().reticleVel) < 0.05, 'Releasing analog joystick must allow reticle to settle cleanly');
});

test('High-difficulty Darkdepth Water (Tier 3) fish movement stays bounded and reactable without sharp turn snaps', () => {
  const rod = DEFAULT_FISHING_RODS[2];
  const bait = DEFAULT_FISHING_BAITS[11];
  const hardestSpecies =
    DEFAULT_FISHING_DEPTHS[2].species.reduce((best, s) =>
      s.difficulty > best.difficulty ? s : best
    ) ?? DEFAULT_FISHING_DEPTHS[2].species[0];

  const modsD3 = buildFishingModifiers({
    rod,
    rodHandlingQuality: 1,
    bait,
    effectiveDepth: 3,
    connectedArea: 40,
    species: hardestSpecies,
    sizeTier: 'huge',
  });

  assert.ok(
    modsD3.fish_move_speed <= 2.35,
    `High-difficulty fish_move_speed should stay capped for reactability (got ${modsD3.fish_move_speed})`
  );

  let seed = 9001;
  const detRng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const ctrl = new FishingMinigameController({ modifiers: modsD3, rng: detRng });
  ctrl.startCast({ bobberTx: 10, bobberTy: 10, effectiveDepth: 3, facing: 1, waitDurationSec: 0.4 });
  ctrl.triggerBite({
    kind: 'fish',
    itemId: hardestSpecies.itemId,
    name: hardestSpecies.name,
    depth: 3,
    weightGrams: hardestSpecies.maxWeightGrams,
    sizeTier: 'huge',
    difficulty: hardestSpecies.difficulty,
    fishRunBias: hardestSpecies.fishRunBias,
  });
  ctrl.pressActionButton();

  let peakAbsVel = 0;
  let maxSingleFrameTurnDelta = 0;
  let prevVel = ctrl.getSnapshot().fishVel;
  for (let i = 0; i < 360; i++) {
    ctrl.step(1 / 60);
    if (ctrl.getPhase() !== 'REELING') break;
    const snap = ctrl.getSnapshot();
    const absV = Math.abs(snap.fishVel);
    if (absV > peakAbsVel) peakAbsVel = absV;
    const dv = Math.abs(snap.fishVel - prevVel);
    if (dv > maxSingleFrameTurnDelta) maxSingleFrameTurnDelta = dv;
    prevVel = snap.fishVel;
  }

  assert.ok(
    peakAbsVel <= 0.98,
    `Even max-difficulty Darkdepth huge fish peak velocity must remain reactable <= 0.98 bar/s (got ${peakAbsVel.toFixed(3)})`
  );
  assert.ok(
    maxSingleFrameTurnDelta < 0.25,
    `Darkdepth fish direction turns must sweep smoothly without harsh single-frame snaps (got ${maxSingleFrameTurnDelta.toFixed(4)})`
  );
});

test('Admin Fishcore grant_item acquires exact rodHandlingQuality (1..5), honors config default, and set_rod_quality modifies owned rods', async () => {
  const { AuthoritativeWorldStore } = await import('../../server/worldStore.ts');
  const store = new AuthoritativeWorldStore();
  const suffix = Date.now().toString(36).slice(-5).toUpperCase();
  const reg = store.registerAccount({
    email: `rodadmin_${suffix.toLowerCase()}@alteria.test`,
    username: `RA${suffix}`,
    password: 'StrongPass123!',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;
  const account = reg.account;
  account.role = 'admin';

  // 1. Grant rod with explicit Lv 5 (Master) exact quality
  const rodItemId = DEFAULT_FISHING_RODS[2].itemId;
  const grantLv5 = store.handleAdminAction(account, null, {
    action: 'grant_item',
    itemId: rodItemId,
    qty: 1,
    rodHandlingQuality: 5,
  });
  assert.equal(grantLv5.ok, true);
  const ownedMaster = account.inventory.find(
    (s) => s.itemId === rodItemId && s.rodHandlingQuality === 5
  );
  assert.ok(ownedMaster, 'Admin grant_item must create rod slot with exact Lv 5 rodHandlingQuality');
  assert.ok(ownedMaster.rodInstanceId, 'Granted rod must receive unique rodInstanceId');

  // 2. Grant same rod with explicit Lv 2 (Average) exact quality -> creates separate rod instance at Lv 2
  const grantLv2 = store.handleAdminAction(account, null, {
    action: 'grant_item',
    itemId: rodItemId,
    qty: 1,
    rodHandlingQuality: 2,
  });
  assert.equal(grantLv2.ok, true);
  const ownedAverage = account.inventory.find(
    (s) => s.itemId === rodItemId && s.rodHandlingQuality === 2
  );
  assert.ok(ownedAverage, 'Admin grant_item must create separate rod slot with exact Lv 2 rodHandlingQuality');

  // 3. Modify existing rod instance exact quality via set_rod_quality
  const modifyRes = store.handleAdminAction(account, null, {
    action: 'set_rod_quality',
    itemId: rodItemId,
    rodInstanceId: ownedAverage.rodInstanceId,
    rodHandlingQuality: 4,
  });
  assert.equal(modifyRes.ok, true);
  assert.equal(
    ownedAverage.rodHandlingQuality,
    4,
    'set_rod_quality must update target owned rod instance to exact Lv 4'
  );
  assert.equal(
    ownedMaster.rodHandlingQuality,
    5,
    'set_rod_quality targeting specific rodInstanceId must not overwrite other rod instances'
  );

  // 4. Default spawn quality honors gameConfig.fishing.system rod handlingTier when omitted
  const prevCfg = JSON.parse(JSON.stringify(store.getGameConfig()));
  const cfg = JSON.parse(JSON.stringify(prevCfg));
  const cfgRod = cfg.fishing.system.rods.find((r: { itemId: number }) => r.itemId === DEFAULT_FISHING_RODS[0].itemId);
  assert.ok(cfgRod);
  cfgRod.handlingTier = 'good'; // Lv 3
  store.updateGameConfig(account, cfg);

  try {
    const grantDefault = store.handleAdminAction(account, null, {
      action: 'grant_item',
      itemId: DEFAULT_FISHING_RODS[0].itemId,
      qty: 1,
    });
    assert.equal(grantDefault.ok, true);
    const spawnedDefault = account.inventory.find((s) => s.itemId === DEFAULT_FISHING_RODS[0].itemId);
    assert.equal(
      spawnedDefault?.rodHandlingQuality,
      3,
      'Granting rod without explicit override must honor configured default Spawn Handling Quality (Lv 3 good)'
    );
  } finally {
    store.updateGameConfig(account, prevCfg);
  }
});

test('Fisher Score (Fp) formula applies exact rarity baselines, water depth modifiers (+0%/+10%/+25%), and size modifiers (+0%/+10%/+25%)', () => {
  // Verify constant tables match specification
  assert.deepEqual(FISHING_SCORE_RARITY_BASE_FP, {
    common: 0.2,
    uncommon: 0.35,
    rare: 0.6,
    epic: 0.85,
    legendary: 1.25,
  });
  assert.deepEqual(FISHING_SCORE_DEPTH_MULTIPLIERS, { 1: 1.0, 2: 1.1, 3: 1.25 });
  assert.deepEqual(FISHING_SCORE_SIZE_MULTIPLIERS, {
    tiny: 1.0,
    small: 1.0,
    medium: 1.0,
    large: 1.1,
    huge: 1.25,
  });

  // Depth 1 (Shallow): Tiny/Small/Medium = exact baseline; Large = +10%; Huge = +25%
  for (const rarity of ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const) {
    const base: number = FISHING_SCORE_RARITY_BASE_FP[rarity];
    assert.equal(calculateFishingScoreFp(rarity, 1, 'tiny'), base);
    assert.equal(calculateFishingScoreFp(rarity, 1, 'small'), base);
    assert.equal(calculateFishingScoreFp(rarity, 1, 'medium'), base);
    assert.equal(calculateFishingScoreFp(rarity, 1, 'large'), Math.round(base * 1.1 * 1000) / 1000);
    assert.equal(calculateFishingScoreFp(rarity, 1, 'huge'), Math.round(base * 1.25 * 1000) / 1000);
  }

  // Exact spot checks across Depth 1, Depth 2 (+10% base), and Depth 3 (+25% base) stacked with Size modifiers
  assert.equal(calculateFishingScoreFp('common', 1, 'medium'), 0.2);
  assert.equal(calculateFishingScoreFp('common', 2, 'medium'), 0.22);
  assert.equal(calculateFishingScoreFp('common', 2, 'large'), 0.242);
  assert.equal(calculateFishingScoreFp('common', 2, 'huge'), 0.275);
  assert.equal(calculateFishingScoreFp('common', 3, 'medium'), 0.25);
  assert.equal(calculateFishingScoreFp('common', 3, 'large'), 0.275);
  assert.equal(calculateFishingScoreFp('common', 3, 'huge'), 0.313);

  assert.equal(calculateFishingScoreFp('uncommon', 2, 'large'), 0.424);
  assert.equal(calculateFishingScoreFp('rare', 3, 'large'), 0.825);
  assert.equal(calculateFishingScoreFp('epic', 3, 'huge'), 1.328);
  assert.equal(calculateFishingScoreFp('legendary', 1, 'medium'), 1.25);
  assert.equal(calculateFishingScoreFp('legendary', 2, 'large'), 1.513);
  assert.equal(calculateFishingScoreFp('legendary', 3, 'medium'), 1.563);
  assert.equal(calculateFishingScoreFp('legendary', 3, 'huge'), 1.953);

  // Floating-point safe accumulation & formatting
  let total = 0;
  for (let i = 0; i < 10; i++) {
    total = addFishingScoreFp(total, 0.2);
  }
  assert.equal(total, 2);
  assert.equal(formatFishingScoreNumber(2), '2.00');
  assert.equal(formatFishingScoreNumber(1.953), '1.953');
  assert.equal(formatFishingScoreNumber(0.35), '0.35');
  assert.equal(formatFishingScoreNumber(1234.5), '1,234.50');

  // Leaderboard ordering: fishingScore DESC, fishCaught DESC tiebreaker, playerName ASC
  const ranked = sortFishingLeaderboardEntries([
    { uid: 'u1', playerName: 'Beta', fishingScore: 1.25, fishCaught: 2 },
    { uid: 'u2', playerName: 'Alpha', fishingScore: 1.25, fishCaught: 5 },
    { uid: 'u3', playerName: 'Apex', fishingScore: 3.45, fishCaught: 4 },
    { uid: 'u4', playerName: 'Zero', fishingScore: 0, fishCaught: 0 },
  ]);
  assert.deepEqual(
    ranked.map((r) => r.uid),
    ['u3', 'u2', 'u1', 'u4']
  );

  // Bespoke 26x26 FisherPointIcon texture matrix integrity
  const grid = getFisherPoint26BitGrid();
  assert.equal(grid.width, 26);
  assert.equal(grid.height, 26);
  assert.equal(grid.rows.length, 26, 'FisherPointIcon must have exactly 26 pixel rows');
  for (let r = 0; r < grid.rows.length; r++) {
    assert.equal(grid.rows[r].length, 26, `FisherPointIcon row ${r} must be exactly 26 pixels wide`);
  }
});

test('AuthoritativeWorldStore.handleFishingComplete awards exact Fisher Score (Fp) and ranks players in getFishingLeaderboard', async () => {
  const { AuthoritativeWorldStore } = await import('../../server/worldStore.ts');
  const store = new AuthoritativeWorldStore();
  const suffix = Date.now().toString(36).slice(-5).toUpperCase();

  const regA = store.registerAccount({
    email: `fpa_${suffix.toLowerCase()}@alteria.test`,
    username: `FA${suffix}`,
    password: 'StrongPass123!',
  });
  const regB = store.registerAccount({
    email: `fpb_${suffix.toLowerCase()}@alteria.test`,
    username: `FB${suffix}`,
    password: 'StrongPass123!',
  });
  assert.equal(regA.ok && regB.ok, true);
  if (!regA.ok || !regB.ok) return;

  const accA = regA.account;
  const accB = regB.account;
  const joinA = store.joinWorld(accA, `FPLB${suffix}`);
  assert.equal(joinA.ok, true);
  if (!joinA.ok) return;
  const live = joinA.world;
  store.joinWorld(accB, `FPLB${suffix}`);

  // Seed deterministic active casts directly to verify exact Fisher Score award on completion:
  // Player A catches a Common fish (Bluegill) at Depth 1, Medium -> +0.2 Fp
  const commonFishId = ITEM_IDS.FISH_BLUEGILL;
  assert.equal(CATALOG[commonFishId]?.rarity, 'common');
  live.activeCasts.set(accA.id, {
    worldName: live.state.name,
    playerId: accA.id,
    playerName: accA.name,
    bobberTx: 20,
    bobberTy: 20,
    rodItemId: ITEM_IDS.TOY_OF_A_ROD,
    rodInstanceId: 'rod_test_a',
    rodUpgradeLevel: 1,
    baitItemId: ITEM_IDS.BAIT_D1_EARTHWORM,
    depthLevel: 1,
    depthTier: 'shallow',
    waterColumnDepth: 1,
    effectiveDepth: 1,
    waitDurationSec: 2,
    startedAt: Date.now() - 2000,
    biteAt: Date.now() - 500,
    biting: true,
    hooked: true,
    pullingStrength: 1,
    pullProgress: 1,
    lineTension: 0.2,
    bobberOffset: 0,
    fightStartedAt: Date.now() - 400,
    lastFightUpdateAt: Date.now(),
    expiresAt: Date.now() + 30000,
    fluidType: 1,
    bitePayload: {
      kind: 'fish',
      itemId: commonFishId,
      name: CATALOG[commonFishId].name,
      depth: 1,
      weightGrams: 320,
      sizeTier: 'medium',
      gemValue: 5,
      difficulty: 0.4,
      fishRunBias: 0.3,
    },
    modifiers: {
      target_zone_width: 0.25,
      reticle_speed_multiplier: 1,
      fish_resistance_damping: 1,
      progress_fill_rate: 1,
      fish_move_speed: 0.5,
      fish_run_probability: 0.1,
      strike_window_duration: 1.5,
      bite_wait_rate: 1,
      small_bite_sensitivity: 0.5,
      prevent_lure_stolen: false,
    },
  });

  const catchA = store.handleFishingComplete(live, accA, 'landed');
  assert.equal(catchA.ok, true);
  if (!catchA.ok) return;
  assert.equal(catchA.fishingScoreGain, 0.2);
  assert.equal(accA.fishingScore, 0.2);
  assert.equal(accA.stats.fishCaught, 1);

  // Player B catches a Legendary fish (Giant Oarfish) at Depth 3, Huge -> 1.25 * 1.25 * 1.25 = +1.953 Fp
  const legFishId = ITEM_IDS.FISH_GIANT_OARFISH;
  assert.equal(CATALOG[legFishId]?.rarity, 'legendary');
  live.activeCasts.set(accB.id, {
    worldName: live.state.name,
    playerId: accB.id,
    playerName: accB.name,
    bobberTx: 22,
    bobberTy: 20,
    rodItemId: ITEM_IDS.HOBBYIST_FISHING_ROD,
    rodInstanceId: 'rod_test_b',
    rodUpgradeLevel: 3,
    baitItemId: ITEM_IDS.BAIT_D3_EMERALD_SPOON,
    depthLevel: 3,
    depthTier: 'deep',
    waterColumnDepth: 3,
    effectiveDepth: 3,
    waitDurationSec: 2,
    startedAt: Date.now() - 2000,
    biteAt: Date.now() - 500,
    biting: true,
    hooked: true,
    pullingStrength: 1,
    pullProgress: 1,
    lineTension: 0.2,
    bobberOffset: 0,
    fightStartedAt: Date.now() - 400,
    lastFightUpdateAt: Date.now(),
    expiresAt: Date.now() + 30000,
    fluidType: 1,
    bitePayload: {
      kind: 'fish',
      itemId: legFishId,
      name: CATALOG[legFishId].name,
      depth: 3,
      weightGrams: 180000,
      sizeTier: 'huge',
      gemValue: 180,
      difficulty: 1.5,
      fishRunBias: 0.8,
    },
    modifiers: {
      target_zone_width: 0.25,
      reticle_speed_multiplier: 1,
      fish_resistance_damping: 1,
      progress_fill_rate: 1,
      fish_move_speed: 0.5,
      fish_run_probability: 0.1,
      strike_window_duration: 1.5,
      bite_wait_rate: 1,
      small_bite_sensitivity: 0.5,
      prevent_lure_stolen: false,
    },
  });

  const catchB = store.handleFishingComplete(live, accB, 'landed');
  assert.equal(catchB.ok, true);
  if (!catchB.ok) return;
  assert.equal(catchB.fishingScoreGain, 1.953);
  assert.equal(accB.fishingScore, 1.953);
  assert.equal(accB.stats.fishCaught, 1);

  // Global leaderboard excludes testing-mode accounts by default, while includeTestingAccounts ranks Player B ahead of Player A
  const publicLb = store.getFishingLeaderboard(50);
  assert.equal(
    publicLb.some((entry) => entry.uid === accA.id || entry.uid === accB.id),
    false,
    'Testing-mode accounts must never pollute the public fishing leaderboard'
  );
  const lb = store.getFishingLeaderboard(50, { includeTestingAccounts: true });
  const idxA = lb.findIndex((entry) => entry.uid === accA.id);
  const idxB = lb.findIndex((entry) => entry.uid === accB.id);
  assert.ok(idxB !== -1 && idxA !== -1, 'Both anglers must appear when includeTestingAccounts is enabled');
  assert.ok(idxB < idxA, 'Higher Fisher Score angler must rank above lower Fisher Score angler');
  assert.equal(lb[idxB].fishingScore, 1.953);
  assert.equal(lb[idxA].fishingScore, 0.2);

  // Automatic cleanup trigger on Return to Hub (leaveWorld with cleanupTemporary) and Sign Out (purgeTestingAccountAndWorlds)
  const ownedRes = store.createOwnedWorld(accA, `TMPWORLD${suffix}`);
  assert.equal(ownedRes.ok, true);
  if (!ownedRes.ok) return;
  assert.equal(store.getExistingWorld(ownedRes.worldName)?.state.isTemporary, true);

  store.joinWorld(accA, ownedRes.worldName);
  const leaveCleanup = store.leaveWorld(ownedRes.worldName, accA.id, true, true);
  assert.equal(leaveCleanup.deletedWorld, true, 'Temporary testing world must be immediately deleted upon Return to Hub');
  assert.equal(store.getExistingWorld(ownedRes.worldName), null);

  // Create another world for Player B and verify sign-out purge deletes both account and its created world
  const ownedB = store.createOwnedWorld(accB, `QAREALM${suffix}`);
  assert.equal(ownedB.ok, true);
  if (!ownedB.ok) return;
  const purgeA = store.purgeTestingAccountAndWorlds(accA.id);
  const purgeB = store.purgeTestingAccountAndWorlds(accB.id);
  assert.equal(purgeA.ok && purgeA.deletedAccount, true);
  assert.equal(purgeB.ok && purgeB.deletedAccount, true);
  assert.ok(purgeB.deletedWorlds.includes(ownedB.worldName), 'Sign-out purge must delete worlds created by testing account');
  assert.equal(store.getExistingWorld(ownedB.worldName), null);

  // Security guard: real privileged admin account must NEVER be deletable by purgeTestingAccountAndWorlds
  const refuseAdmin = store.purgeTestingAccountAndWorlds('admin_gamedev');
  assert.equal(refuseAdmin.ok, false);
  assert.equal(refuseAdmin.deletedAccount, false);
});

test('Independent Fish Stamina, Line Tension, multi-cycle Daze persistence, and immediate escape at 0 Line Tension', () => {
  const ctrl = new FishingMinigameController({
    config: {
      ...FISHING_MINIGAME_CONFIG,
      base_lure_stolen_chance: 0,
      stamina_recovery_delay_sec: 0.8,
      stamina_recovery_rate_per_sec: 20,
      line_tension_grace_sec: 0.25,
      slow_motion_time_scale: 1,
    },
    rng: () => 0.5,
  });

  // Start encounter with fish inside Drag Box initially
  ctrl.startCast({ bobberTx: 10, bobberTy: 10, effectiveDepth: 1, facing: 1, waitDurationSec: 0.1 });
  ctrl.triggerBite({
    kind: 'fish',
    itemId: ITEM_IDS.FISH_BLUEGILL,
    name: 'Bluegill Sunfish',
    depth: 1,
    weightGrams: 400,
    sizeTier: 'medium',
    rarity: 'common',
    difficulty: 0.5,
    fishRunBias: 0,
  });
  const baseMods = {
    target_zone_width: 0.9,
    reticle_speed_multiplier: 1.0,
    fish_resistance_damping: 1.0,
    progress_fill_rate: 1.0,
    fish_move_speed: 0.01,
    fish_run_probability: 0,
    strike_window_duration: 2.0,
    bite_wait_rate: 1.0,
    small_bite_sensitivity: 0.5,
    prevent_lure_stolen: true,
    rod_reel_strength: 50,
    rod_damage_power: 40,
    rod_line_tension_capacity: 100,
    fish_max_stamina: 100,
    fish_max_health: 100,
    fish_line_tension_depletion_rate: 40,
    fish_rarity: 'common' as const,
    fish_daze_min_sec: 1.0,
    fish_daze_max_sec: 1.0,
  };
  ctrl.updateModifiers(baseMods);
  ctrl.pressActionButton();
  assert.equal(ctrl.getPhase(), 'REELING');

  // 1. Inside Drag Box: drain stamina to ~50% while Line Tension remains at 100%
  for (let i = 0; i < 10; i++) ctrl.step(0.1);
  const midSnap = ctrl.getSnapshot();
  assert.ok(midSnap.fishStamina < 60 && midSnap.fishStamina > 40, 'Stamina must drain steadily inside Drag Box');
  assert.equal(midSnap.lineTension, 100, 'Line Tension must not deplete while fish is inside Drag Box');

  // 2. Move Drag Box far away from fish (shrink zone + steer to far edge) -> test independent grace periods!
  ctrl.updateModifiers({
    ...baseMods,
    target_zone_width: 0.06,
  });
  ctrl.setTrackInput(true, false);
  for (let i = 0; i < 4; i++) ctrl.step(0.05); // push reticle to left wall while fish sits near center
  const outsideStartSnap = ctrl.getSnapshot();
  assert.equal(outsideStartSnap.overlapping, false);
  const staminaAtLeave = outsideStartSnap.fishStamina;

  // After 0.4s outside: exceeds line_tension_grace_sec (0.25s) so Line Tension drains,
  // but still below stamina_recovery_delay_sec (0.8s) so Stamina has NOT recovered yet!
  for (let i = 0; i < 4; i++) ctrl.step(0.1);
  const betweenGraces = ctrl.getSnapshot();
  assert.ok(
    betweenGraces.lineTension < 100,
    'Line Tension must deplete once its shorter grace period expires'
  );
  assert.equal(
    betweenGraces.fishStamina,
    staminaAtLeave,
    'Fish Stamina must wait for its separate recovery delay before recovering'
  );

  // Wait another 0.6s outside -> Stamina recovers at fixed universal rate while Line Tension continues draining
  for (let i = 0; i < 6; i++) ctrl.step(0.1);
  const afterRecovery = ctrl.getSnapshot();
  assert.ok(
    afterRecovery.fishStamina > staminaAtLeave,
    'Fish Stamina must recover once outside beyond recovery delay'
  );
  const tensionAfterOutside = afterRecovery.lineTension;

  // 3. Re-enter Drag Box -> Line Tension pauses (NEVER regenerates!), Stamina exhausts to 0 -> enters Daze #1
  ctrl.setTrackInput(false, false);
  ctrl.updateModifiers({
    ...baseMods,
    target_zone_width: 0.9,
  });
  for (let i = 0; i < 30 && ctrl.getPhase() === 'REELING'; i++) {
    ctrl.step(0.1);
  }
  assert.equal(ctrl.getPhase(), 'DAZE_REELER');
  assert.equal(ctrl.getSnapshot().dazeCycleCount, 1);
  assert.ok(
    Math.abs(ctrl.getSnapshot().lineTension - tensionAfterOutside) < 0.01,
    'Line Tension must NEVER regenerate after re-entering Drag Box'
  );

  // Deal partial Reeler damage during Daze #1 (Fish Health drops from 100 to ~60)
  let angle = 0;
  for (let i = 0; i < 8; i++) {
    angle = (angle + Math.PI / 4) % (Math.PI * 2);
    ctrl.applyReelerAngle(angle, 0.2);
  }
  const healthAfterCycle1 = ctrl.getSnapshot().fishHealth;
  assert.ok(healthAfterCycle1 > 20 && healthAfterCycle1 < 80, 'Partial Reeler damage must reduce Fish Health');

  // Let hidden Daze duration expire -> returns to REELING with restored Stamina, persisted Health & Tension!
  for (let i = 0; i < 15 && ctrl.getPhase() === 'DAZE_REELER'; i++) {
    ctrl.step(0.1);
  }
  assert.equal(ctrl.getPhase(), 'REELING', 'Daze expiration with Health > 0 must return to Active Tracking');
  const postDazeSnap = ctrl.getSnapshot();
  assert.equal(postDazeSnap.fishStamina, postDazeSnap.fishMaxStamina, 'Fish Stamina must restore to full after Daze');
  assert.equal(postDazeSnap.fishHealth, healthAfterCycle1, 'Reduced Fish Health must persist across Daze cycles');
  assert.ok(
    Math.abs(postDazeSnap.lineTension - tensionAfterOutside) < 0.01,
    'Line Tension must remain paused during Daze and persist unchanged afterward'
  );

  // 4. Drain Line Tension all the way to 0 outside Drag Box -> immediate fish escape regardless of Stamina/Health
  ctrl.updateModifiers({
    ...baseMods,
    target_zone_width: 0.05,
  });
  ctrl.setTrackInput(true, false);
  let escaped = false;
  for (let i = 0; i < 60; i++) {
    const res = ctrl.step(0.1);
    if (res.snapshot.phase === 'IDLE_READY') {
      assert.equal(res.snapshot.lastEvent, 'fish_lost');
      assert.equal(res.snapshot.lineTension, 0);
      escaped = true;
      break;
    }
  }
  assert.equal(escaped, true, 'Reaching 0 Line Tension must immediately end encounter as fish escape');
});

test('Scaling separation: Size scales Stamina & Tension only (not movement/Daze), Rarity & Depth scale movement/Daze, Rod stats override per instance', () => {
  const rod = DEFAULT_FISHING_RODS[2];
  const bait = DEFAULT_FISHING_BAITS[0];
  const species = getFishSpeciesProfile(ITEM_IDS.FISH_BLUEGILL)!;
  const depth1 = getDepthConfig(1)!;
  const depth3 = getDepthConfig(3)!;

  // 1. Fish Size scales Max Stamina & Line Tension depletion, NOT movement speed/burst/unpredictability and NOT Daze duration
  const modTiny = buildFishingModifiers({
    rod,
    rodHandlingQuality: 3,
    bait,
    effectiveDepth: 1,
    connectedArea: 12,
    species,
    sizeTier: 'tiny',
    depthConfig: depth1,
  });
  const modHuge = buildFishingModifiers({
    rod,
    rodHandlingQuality: 3,
    bait,
    effectiveDepth: 1,
    connectedArea: 12,
    species,
    sizeTier: 'huge',
    depthConfig: depth1,
  });
  assert.ok(
    (modHuge.fish_max_stamina ?? 0) > (modTiny.fish_max_stamina ?? 0),
    'Huge specimen must have higher Max Stamina than Tiny specimen'
  );
  assert.ok(
    (modHuge.fish_line_tension_depletion_rate ?? 0) > (modTiny.fish_line_tension_depletion_rate ?? 0),
    'Huge specimen must deplete Line Tension faster than Tiny specimen'
  );
  assert.equal(
    modHuge.fish_move_speed,
    modTiny.fish_move_speed,
    'Fish Size must NOT change Active Tracking movement speed'
  );
  assert.equal(
    modHuge.fish_run_probability,
    modTiny.fish_run_probability,
    'Fish Size must NOT change Active Tracking burst intensity'
  );
  assert.equal(
    modHuge.fish_movement_unpredictability,
    modTiny.fish_movement_unpredictability,
    'Fish Size must NOT change Active Tracking unpredictability'
  );
  assert.equal(
    modHuge.fish_max_health,
    modTiny.fish_max_health,
    'Fish Health must stay uniform across sizes (no hidden fish health resistance)'
  );

  // 2. Depth scales Max Stamina & Active Tracking movement, but does NOT apply a universal multiplier to Line Tension depletion
  const modD3 = buildFishingModifiers({
    rod,
    rodHandlingQuality: 3,
    bait,
    effectiveDepth: 3,
    connectedArea: 12,
    species,
    sizeTier: 'medium',
    depthConfig: depth3,
  });
  const modD1 = buildFishingModifiers({
    rod,
    rodHandlingQuality: 3,
    bait,
    effectiveDepth: 1,
    connectedArea: 12,
    species,
    sizeTier: 'medium',
    depthConfig: depth1,
  });
  assert.ok((modD3.fish_max_stamina ?? 0) > (modD1.fish_max_stamina ?? 0), 'Deeper Depth must increase Max Stamina');
  assert.ok(modD3.fish_move_speed > modD1.fish_move_speed, 'Deeper Depth must increase Active Tracking speed');
  assert.equal(
    modD3.fish_line_tension_depletion_rate,
    modD1.fish_line_tension_depletion_rate,
    'Depth must NOT apply a universal multiplier to Line Tension depletion rate'
  );

  // 3. Rarity scales Max Stamina, Line Tension depletion, movement difficulty, and shortens Daze duration within Depth bounds
  const commonStam = computeFishMaxStamina({
    species: { ...species, rarity: 'common' },
    sizeTier: 'medium',
    depthConfig: depth1,
  });
  const legStam = computeFishMaxStamina({
    species: { ...species, rarity: 'legendary' },
    sizeTier: 'medium',
    depthConfig: depth1,
  });
  assert.ok(legStam > commonStam, 'Legendary rarity must increase Max Stamina over Common');

  const commonTensionRate = computeFishLineTensionDepletionRate({
    species: { ...species, rarity: 'common' },
    sizeTier: 'medium',
  });
  const legTensionRate = computeFishLineTensionDepletionRate({
    species: { ...species, rarity: 'legendary' },
    sizeTier: 'medium',
  });
  assert.ok(legTensionRate > commonTensionRate, 'Legendary rarity must increase Line Tension depletion rate');

  const dazeCommon = rollFishDazeDurationSec({
    rarity: 'common',
    dazeMinSec: depth1.dazeMinSec,
    dazeMaxSec: depth1.dazeMaxSec,
    rng: () => 0.5,
  });
  const dazeLegendary = rollFishDazeDurationSec({
    rarity: 'legendary',
    dazeMinSec: depth1.dazeMinSec,
    dazeMaxSec: depth1.dazeMaxSec,
    rng: () => 0.5,
  });
  assert.ok(
    dazeCommon >= depth1.dazeMinSec && dazeCommon <= depth1.dazeMaxSec &&
      dazeLegendary >= depth1.dazeMinSec && dazeLegendary <= depth1.dazeMaxSec,
    'Rolled Daze duration must stay inside Depth [dazeMinSec, dazeMaxSec]'
  );
  assert.ok(dazeLegendary < dazeCommon, 'Higher rarity must shorten Daze duration');

  // 4. Individual Rod instance overrides (rodStats) cleanly override base rod stats for future upgrades
  const defaultStats = resolveEffectiveRodAttributes(rod);
  const upgradedStats = resolveEffectiveRodAttributes(rod, {
    reelStrength: defaultStats.reelStrength + 25,
    damagePower: defaultStats.damagePower + 18,
    lineTensionCapacity: defaultStats.lineTensionCapacity + 60,
  });
  assert.equal(upgradedStats.reelStrength, defaultStats.reelStrength + 25);
  assert.equal(upgradedStats.damagePower, defaultStats.damagePower + 18);
  assert.equal(upgradedStats.lineTensionCapacity, defaultStats.lineTensionCapacity + 60);

  const modUpgraded = buildFishingModifiers({
    rod,
    rodStats: upgradedStats,
    rodHandlingQuality: 3,
    bait,
    effectiveDepth: 1,
    connectedArea: 12,
    species,
    sizeTier: 'medium',
    depthConfig: depth1,
  });
  assert.equal(modUpgraded.rod_reel_strength, upgradedStats.reelStrength);
  assert.equal(modUpgraded.rod_damage_power, upgradedStats.damagePower);
  assert.equal(modUpgraded.rod_line_tension_capacity, upgradedStats.lineTensionCapacity);
  assert.equal(
    modUpgraded.fish_line_tension_depletion_rate,
    modD1.fish_line_tension_depletion_rate,
    'Higher Rod Line Tension Capacity must NOT alter fish Line Tension depletion rate'
  );
});

test('4-decimal config sanitization and smooth accumulating Daze damage tracking across Daze cycles', () => {
  const baseSys = sanitizeFishingSystemConfig(undefined);
  const customSys = sanitizeFishingSystemConfig({
    ...baseSys,
    rods: baseSys.rods.map((r, idx) =>
      idx === 0
        ? {
            ...r,
            reelStrength: 24.1234,
            damagePower: 31.5678,
            lineTensionCapacity: 105.4321,
          }
        : r
    ),
    depths: baseSys.depths.map((d, idx) =>
      idx === 0
        ? {
            ...d,
            staminaMultiplier: 1.1234,
            dazeMinSec: 3.1255,
            dazeMaxSec: 4.8765,
            species: d.species.map((sp, sIdx) =>
              sIdx === 0
                ? {
                    ...sp,
                    baseStamina: 92.3456,
                    baseLineTensionDepletion: 14.7891,
                  }
                : sp
            ),
          }
        : d
    ),
    minigame: {
      ...baseSys.minigame,
      base_fish_health: 108.4567,
      stamina_recovery_delay_sec: 0.8765,
    },
  });

  assert.equal(customSys.rods[0].reelStrength, 24.1234);
  assert.equal(customSys.rods[0].damagePower, 31.5678);
  assert.equal(customSys.rods[0].lineTensionCapacity, 105.4321);
  assert.equal(customSys.depths[0].staminaMultiplier, 1.1234);
  assert.equal(customSys.depths[0].dazeMinSec, 3.1255);
  assert.equal(customSys.depths[0].dazeMaxSec, 4.8765);
  assert.equal(customSys.depths[0].species[0].baseStamina, 92.3456);
  assert.equal(customSys.depths[0].species[0].baseLineTensionDepletion, 14.7891);
  assert.equal(customSys.minigame.base_fish_health, 108.4567);
  assert.equal(customSys.minigame.stamina_recovery_delay_sec, 0.8765);

  // Verify dazeCycleAccumulatedDamage and dazeCycleStartHealth during Daze / Reeler
  const species = customSys.depths[0].species[0];
  const mods = buildFishingModifiers({
    rod: customSys.rods[0],
    rodHandlingQuality: 3,
    bait: customSys.baits[0],
    effectiveDepth: 1,
    connectedArea: 12,
    species,
    sizeTier: 'medium',
    depthConfig: customSys.depths[0],
    config: customSys.minigame,
  });

  const ctrl = new FishingMinigameController({
    modifiers: {
      ...mods,
      target_zone_width: 0.95,
      rod_reel_strength: 500, // Quick exhaust into Daze
      rod_damage_power: 31.5678,
      fish_max_health: 100,
    },
    rng: () => 0.5,
  });

  ctrl.startCast({ bobberTx: 10, bobberTy: 10, effectiveDepth: 1, facing: 1, waitDurationSec: 0.2 });
  ctrl.triggerBite({
    kind: 'fish',
    itemId: species.itemId,
    name: species.name,
    depth: 1,
    weightGrams: 300,
    sizeTier: 'medium',
    difficulty: species.difficulty,
    fishRunBias: species.fishRunBias,
  });
  ctrl.pressActionButton();

  // Exhaust stamina to enter Daze #1
  for (let i = 0; i < 30 && ctrl.getPhase() === 'REELING'; i++) {
    ctrl.step(0.05);
  }
  assert.equal(ctrl.getPhase(), 'DAZE_REELER');
  assert.equal(ctrl.getSnapshot().dazeCycleStartHealth, 100);
  assert.equal(ctrl.getSnapshot().dazeCycleAccumulatedDamage, 0);

  // Apply 8 eighth-turn (π/4) slow counterclockwise steps at dt=0.2s (= 1 full revolution at 1.0x speed = 31.5678 damage)
  let angle = 0;
  for (let i = 0; i < 8; i++) {
    angle += Math.PI * 0.25;
    ctrl.applyReelerAngle(angle, 0.2);
  }
  const snapAfterTurn = ctrl.getSnapshot();
  assert.ok(Math.abs(snapAfterTurn.dazeCycleAccumulatedDamage - 31.5678) < 0.001);
  assert.ok(Math.abs(snapAfterTurn.fishHealth - (100 - 31.5678)) < 0.001);
  assert.ok(snapAfterTurn.lastReelerStepDamage > 0);
});

test('Direct-drag ice-sliding Capture Box coasts on release, opposes momentum on reversal, and clamps cleanly at walls', () => {
  const ctrl = new FishingMinigameController({
    config: {
      ...FISHING_MINIGAME_CONFIG,
      base_lure_stolen_chance: 0,
      slow_motion_time_scale: 0.62,
    },
    rng: () => 0.5,
  });

  ctrl.startCast({ bobberTx: 10, bobberTy: 10, effectiveDepth: 1, facing: 1, waitDurationSec: 0.1 });
  ctrl.triggerBite({
    kind: 'fish',
    itemId: ITEM_IDS.FISH_BLUEGILL,
    name: 'Bluegill Sunfish',
    depth: 1,
    weightGrams: 380,
    sizeTier: 'medium',
    rarity: 'common',
    difficulty: 0.5,
    fishRunBias: 0,
  });
  ctrl.updateModifiers({
    target_zone_width: 0.24,
    reticle_speed_multiplier: 1.0,
    fish_resistance_damping: 1.0,
    progress_fill_rate: 1.0,
    fish_move_speed: 0.01,
    fish_run_probability: 0,
    strike_window_duration: 2.0,
    bite_wait_rate: 1.0,
    small_bite_sensitivity: 0.8,
    prevent_lure_stolen: true,
    rod_reel_strength: 1,
    rod_damage_power: 40,
    rod_line_tension_capacity: 500,
    fish_max_stamina: 500,
    fish_max_health: 500,
    fish_line_tension_depletion_rate: 1,
    fish_rarity: 'common',
    fish_daze_min_sec: 4.0,
    fish_daze_max_sec: 4.0,
  });
  ctrl.pressActionButton();
  assert.equal(ctrl.getPhase(), 'REELING');

  // Pull right using direct pointer target -> builds rightward velocity & snapshot reflects pull target
  ctrl.setReticlePullTarget(0.88);
  assert.equal(ctrl.getSnapshot().reticlePullNormX, 0.88);
  for (let i = 0; i < 4; i++) ctrl.step(0.05);
  const rightSnap = ctrl.getSnapshot();
  assert.ok(rightSnap.reticleVel > 0.15, 'Pulling right must build positive ice velocity');
  assert.ok(rightSnap.reticlePos > 0.5, 'Capture Box must move toward right pull target');

  // Sudden reversal to left -> does NOT snap immediately negative in 1 frame; ice momentum persists then decelerates
  ctrl.setReticlePullTarget(0.12);
  ctrl.step(0.016);
  const reverseTickSnap = ctrl.getSnapshot();
  assert.ok(reverseTickSnap.reticleVel > 0, 'Sudden pull reversal must not snap immediately negative');
  ctrl.step(0.05);
  const reverseDecaySnap = ctrl.getSnapshot();
  assert.ok(
    reverseDecaySnap.reticleVel < rightSnap.reticleVel,
    'Opposite pull must counteract existing velocity smoothly like ice'
  );

  // Build speed back right, then release (null) -> continues coasting forward cleanly
  ctrl.setReticlePullTarget(0.92);
  for (let i = 0; i < 4; i++) ctrl.step(0.05);
  const speedBeforeRelease = ctrl.getSnapshot().reticleVel;
  const posBeforeRelease = ctrl.getSnapshot().reticlePos;
  ctrl.setReticlePullTarget(null);
  assert.equal(ctrl.getSnapshot().reticlePullNormX, null);
  ctrl.step(0.05);
  const afterCoast = ctrl.getSnapshot();
  assert.ok(afterCoast.reticlePos > posBeforeRelease, 'Releasing drag must preserve coasting momentum');
  assert.ok(afterCoast.reticleVel > 0 && afterCoast.reticleVel < speedBeforeRelease, 'Friction must decay coast velocity');

  // Slam into right boundary -> stops cleanly without bouncing backward
  ctrl.setReticlePullTarget(1.0);
  for (let i = 0; i < 40; i++) ctrl.step(0.05);
  const atWall = ctrl.getSnapshot();
  const halfZone = 0.24 * 0.5;
  assert.ok(Math.abs(atWall.reticlePos - (1 - halfZone)) < 1e-4, 'Capture Box must clamp at wall');
  assert.equal(atWall.reticleVel, 0, 'Wall clamp must zero outward velocity without bouncing');
});

test('Slow-motion time scale slows REELING simulation while leaving WAITING, STRIKE_WINDOW, and DAZE_REELER on real time', () => {
  const mods = {
    target_zone_width: 0.95,
    reticle_speed_multiplier: 1.0,
    fish_resistance_damping: 1.0,
    progress_fill_rate: 1.0,
    fish_move_speed: 0.01,
    fish_run_probability: 0,
    strike_window_duration: 1.5,
    bite_wait_rate: 1.0,
    small_bite_sensitivity: 0.8,
    prevent_lure_stolen: true,
    rod_reel_strength: 50,
    rod_damage_power: 40,
    rod_line_tension_capacity: 100,
    fish_max_stamina: 100,
    fish_max_health: 100,
    fish_line_tension_depletion_rate: 15,
    fish_rarity: 'common' as const,
    fish_daze_min_sec: 2.0,
    fish_daze_max_sec: 2.0,
  };

  const ctrl = new FishingMinigameController({
    config: {
      ...FISHING_MINIGAME_CONFIG,
      base_lure_stolen_chance: 0,
      slow_motion_time_scale: 0.62,
      reeler_max_angular_speed_rad: 9.4248,
    },
    modifiers: mods,
    rng: () => 0.5,
  });

  // 1. WAITING uses realDt (waitDurationSec: 1.0 expires at 1.0s, not 1.61s)
  let autoBiteCalled = false;
  const biteResolve = () => {
    autoBiteCalled = true;
    return {
      kind: 'fish' as const,
      itemId: ITEM_IDS.FISH_BLUEGILL,
      name: 'Bluegill Sunfish',
      depth: 1,
      weightGrams: 350,
      sizeTier: 'medium' as const,
      difficulty: 0.5,
      fishRunBias: 0,
    };
  };
  ctrl.startCast({ bobberTx: 10, bobberTy: 10, effectiveDepth: 1, facing: 1, waitDurationSec: 1.0 });
  for (let i = 0; i < 9; i++) ctrl.step(0.1, biteResolve);
  assert.equal(ctrl.getPhase(), 'WAITING');
  ctrl.step(0.1, biteResolve);
  ctrl.step(0.01, biteResolve);
  assert.equal(autoBiteCalled, true, 'WAITING must run at unscaled 1.0x real time');
  assert.equal(ctrl.getPhase(), 'STRIKE_WINDOW');

  // 2. STRIKE_WINDOW uses realDt (1.5s -> 0.5s after 1.0s real dt)
  for (let i = 0; i < 10; i++) ctrl.step(0.1);
  assert.ok(Math.abs(ctrl.getSnapshot().strikeRemainingSec - 0.5) < 1e-4, 'STRIKE_WINDOW must tick at unscaled real time');

  // 3. REELING applies slow_motion_time_scale (0.62): 1.0s real dt drains 50 * 0.62 = 31 stamina
  ctrl.pressActionButton();
  assert.equal(ctrl.getPhase(), 'REELING');
  for (let i = 0; i < 10; i++) ctrl.step(0.1);
  const afterSlowSec = ctrl.getSnapshot();
  assert.ok(
    Math.abs(afterSlowSec.fishStamina - (100 - 50 * 0.62)) < 0.05,
    `REELING stamina drain must scale by slow_motion_time_scale (expected ~69, got ${afterSlowSec.fishStamina})`
  );

  // Exhaust remaining stamina to enter DAZE_REELER
  for (let i = 0; i < 30 && ctrl.getPhase() === 'REELING'; i++) ctrl.step(0.1);
  assert.equal(ctrl.getPhase(), 'DAZE_REELER');

  // 4. Overspeed lag-behind Reeler drag inside controller + real-time DAZE_REELER exit
  let overspeedEvents = 0;
  ctrl.setHooks({
    onReelerOverspeed: () => {
      overspeedEvents += 1;
    },
  });
  ctrl.beginReelerDrag({ dx: 0, dy: -80, radius: 100 });
  // Request CCW jump within maxStepRad (~2.04) but faster than cap: 1.6 rad in 0.1s = 16 rad/s > 9.4248 rad/s
  const overspeedAngle = 1.6;
  const fastMove = ctrl.moveReelerDrag({
    dx: -Math.sin(overspeedAngle) * 80,
    dy: -Math.cos(overspeedAngle) * 80,
    radius: 100,
    dtSec: 0.1,
  });
  assert.ok(fastMove.snapshot.reelerLagDeltaRad > 0.5, 'Overspeed Reeler drag must create visible pin lag');
  assert.ok(fastMove.snapshot.reelerOverSpeedRatio > 0, 'Overspeed Reeler drag must report overSpeedRatio');
  assert.ok(fastMove.snapshot.reelerSpeedLimitPulseSeq >= 1 && overspeedEvents >= 1, 'Overspeed must emit overspeed pulse');
  assert.ok(
    Math.abs(fastMove.reelerStep.deltaCcwRad - 9.4248 * 0.1) < 0.005,
    'Pin travel must stay strictly capped at reeler_max_angular_speed_rad * dtSec'
  );
  ctrl.endReelerDrag();

  // DAZE_REELER expires on real time (2.0s), NOT 2.0 / 0.62 = 3.23s
  for (let i = 0; i < 19; i++) ctrl.step(0.1);
  assert.equal(ctrl.getPhase(), 'DAZE_REELER', 'Daze timer must remain unscaled (not slowed by slow_motion_time_scale)');
  ctrl.step(0.1);
  ctrl.step(0.05);
  assert.equal(ctrl.getPhase(), 'REELING', 'Daze must exit after exact real-time 2.0s');
});





