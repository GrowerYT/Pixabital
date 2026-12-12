import test from 'node:test';
import assert from 'node:assert/strict';
import { BEDROCK_ROWS } from './constants.ts';
import { ITEM_IDS } from './catalog.ts';
import {
  ATM_POWER_MILLI_UNITS,
  FERTILITY_LEVELS,
  HOMEWORLD_CORE_X,
  HOMEWORLD_CORE_Y,
  HOMEWORLD_LOOTBOX_X,
  HOMEWORLD_LOOTBOX_Y,
  HOMEWORLD_PORTAL_X,
  HOMEWORLD_PORTAL_Y,
  HOMEWORLD_RESERVOIR_MAX_X,
  HOMEWORLD_RESERVOIR_MAX_Y,
  HOMEWORLD_RESERVOIR_MIN_X,
  HOMEWORLD_RESERVOIR_MIN_Y,
  HOMEWORLD_SCHEMA_VERSION,
  HOMEWORLD_SURFACE_Y,
  HOMEWORLD_SYSTEM_STRIP_WIDTH,
  POWER_CAPACITY_LEVELS,
  RESERVOIR_CAPACITY_LEVELS,
  RESERVOIR_REPLENISH_LEVELS,
  WORLD_SIZE_TIERS,
  countActivePlowedPlots,
  createDefaultReservoirState,
  drainReservoirMl,
  expandHomeworldGrid,
  getEffectiveMatteragenCycleMs,
  getEffectiveMatteragenPowerMilliUnits,
  getFertilityLevelSpec,
  getHomeworldPowerSummary,
  getMatteragenTrackUpgradeCost,
  getMatteragenYieldSpec,
  getPowerCapacitySpec,
  getReservoirCapacitySpec,
  getReservoirReplenishSpec,
  getWorldSizeTierSpec,
  isHomeworldV2,
  isInHomeworldBuildArea,
  isWaterReservoirAt,
  rollMatteragenYieldV2,
  syncReservoirState,
} from './homeworld.ts';
import { generateWorld } from './worldGen.ts';
import {
  canBreakTile,
  canPlaceTile,
  canPlaceWorldCoreFishArchive,
  canPlaceWorldCoreVaultbox,
  canPlowTile,
  tileIndexIn,
} from './rules.ts';

test('Homeworld v2 generation produces West-Anchored 31×26 Sanctuary + Reservoir + 21×20 build area', () => {
  const world = generateWorld('TESTHOME', false, { isPersonalWorld: true, includeStarterLootbox: true });
  assert.equal(isHomeworldV2(world), true);
  assert.equal(world.homeworldSchemaVersion, HOMEWORLD_SCHEMA_VERSION);
  assert.equal(world.sizeTier, 1);
  assert.equal(world.buildWidth, 21);
  assert.equal(world.buildHeight, 20);
  assert.equal(world.width, 31); // 10 reserved + 21 buildable
  assert.equal(world.height, 26); // 20 playable + 6 bedrock
  assert.equal(world.spawnX, HOMEWORLD_PORTAL_X);
  assert.equal(world.spawnY, HOMEWORLD_PORTAL_Y);

  assert.equal(world.fg[tileIndexIn(world, HOMEWORLD_PORTAL_X, HOMEWORLD_PORTAL_Y)], ITEM_IDS.ENTRANCE_PORTAL);
  assert.equal(world.fg[tileIndexIn(world, HOMEWORLD_CORE_X, HOMEWORLD_CORE_Y)], ITEM_IDS.WORLD_CORE);
  assert.equal(world.fg[tileIndexIn(world, HOMEWORLD_LOOTBOX_X, HOMEWORLD_LOOTBOX_Y)], ITEM_IDS.STARTER_LOOTBOX);

  // Sanctuary Plaza + Walkway + Reservoir foundation at y = 10
  for (let x = 0; x < HOMEWORLD_SYSTEM_STRIP_WIDTH; x++) {
    assert.equal(world.fg[tileIndexIn(world, x, HOMEWORLD_SURFACE_Y)], ITEM_IDS.GP_ROCK);
  }
  // Purchased building area starts at x = 10
  for (let x = HOMEWORLD_SYSTEM_STRIP_WIDTH; x < world.width; x++) {
    assert.equal(world.fg[tileIndexIn(world, x, HOMEWORLD_SURFACE_Y)], ITEM_IDS.GP_DIRT);
    assert.equal(world.fg[tileIndexIn(world, x, HOMEWORLD_SURFACE_Y - 1)], ITEM_IDS.AIR);
  }
  // Bottom 6 rows are bedrock
  for (let y = 20; y < 26; y++) {
    assert.equal(world.fg[tileIndexIn(world, 15, y)], ITEM_IDS.BEDROCK);
  }
  // Reservoir 2x3 coordinates
  for (let x = HOMEWORLD_RESERVOIR_MIN_X; x <= HOMEWORLD_RESERVOIR_MAX_X; x++) {
    for (let y = HOMEWORLD_RESERVOIR_MIN_Y; y <= HOMEWORLD_RESERVOIR_MAX_Y; y++) {
      assert.equal(isWaterReservoirAt(world, x, y), true);
      assert.equal(world.fg[tileIndexIn(world, x, y)], ITEM_IDS.AIR);
    }
  }
});

test('West-Anchored World Size Expansion grows T1 -> T25 with dx=0, dy=0 and exact bedrock reclamation', () => {
  assert.equal(WORLD_SIZE_TIERS.length, 25);
  assert.deepEqual(
    [getWorldSizeTierSpec(1).buildWidth, getWorldSizeTierSpec(1).buildHeight],
    [21, 20]
  );
  assert.deepEqual(
    [getWorldSizeTierSpec(25).buildWidth, getWorldSizeTierSpec(25).buildHeight],
    [80, 60]
  );

  const world = generateWorld('GROW_TEST', false, { isPersonalWorld: true });
  // Place sentinel blocks in existing playable area
  world.fg[tileIndexIn(world, 12, 9)] = ITEM_IDS.GP_WOOD_BLOCK;
  world.fg[tileIndexIn(world, 30, 19)] = ITEM_IDS.GP_GRASS;

  let current = world;
  for (let tier = 2; tier <= 25; tier++) {
    const prevPlayableH = current.height - BEDROCK_ROWS;
    const resized = expandHomeworldGrid(current, tier);
    const spec = getWorldSizeTierSpec(tier);

    assert.equal(resized.width, HOMEWORLD_SYSTEM_STRIP_WIDTH + spec.buildWidth);
    assert.equal(resized.height, spec.buildHeight + BEDROCK_ROWS);
    assert.equal(resized.buildWidth, spec.buildWidth);
    assert.equal(resized.buildHeight, spec.buildHeight);

    // Existing playable sentinels stay at exact (x, y) with dx=0, dy=0
    assert.equal(resized.fg[9 * resized.width + 12], ITEM_IDS.GP_WOOD_BLOCK);
    assert.equal(resized.fg[19 * resized.width + 30], ITEM_IDS.GP_GRASS);
    // Portal & Core remain fixed at west Sanctuary
    assert.equal(resized.fg[HOMEWORLD_PORTAL_Y * resized.width + HOMEWORLD_PORTAL_X], ITEM_IDS.ENTRANCE_PORTAL);
    assert.equal(resized.fg[HOMEWORLD_CORE_Y * resized.width + HOMEWORLD_CORE_X], ITEM_IDS.WORLD_CORE);

    // Reclaimed old bedrock row in building area becomes GP_DIRT
    if (spec.buildHeight > prevPlayableH) {
      assert.equal(resized.fg[prevPlayableH * resized.width + 15], ITEM_IDS.GP_DIRT);
      assert.equal(resized.fg[prevPlayableH * resized.width + 3], ITEM_IDS.GP_ROCK);
    }
    // New bottom BEDROCK_ROWS are solid BEDROCK
    for (let y = spec.buildHeight; y < resized.height; y++) {
      assert.equal(resized.fg[y * resized.width + (resized.width - 1)], ITEM_IDS.BEDROCK);
    }

    current = {
      ...current,
      ...resized,
    };
  }
  assert.equal(current.width, 90);
  assert.equal(current.height, 66);
});

test('Water Reservoir 50-level progression and offline-safe full-clamp timing', () => {
  assert.equal(RESERVOIR_CAPACITY_LEVELS.length, 50);
  assert.equal(RESERVOIR_REPLENISH_LEVELS.length, 50);
  assert.equal(getReservoirCapacitySpec(1).maxLiters, 30);
  assert.equal(getReservoirCapacitySpec(50).maxLiters, 3500);
  assert.equal(getReservoirReplenishSpec(1).litersPerTick, 1.85);
  assert.equal(getReservoirReplenishSpec(1).intervalSec, 80);
  assert.equal(getReservoirReplenishSpec(50).litersPerTick, 3.85);
  assert.equal(getReservoirReplenishSpec(50).intervalSec, 1.75);

  const t0 = 1_000_000;
  const r0 = createDefaultReservoirState(t0);
  assert.equal(r0.storedMl, 30_000);

  // Sitting full for 10 hours does not bank partialElapsedMs
  const rFullWait = syncReservoirState(r0, t0 + 10 * 3600_000);
  assert.equal(rFullWait.storedMl, 30_000);
  assert.equal(rFullWait.partialElapsedMs, 0);

  // Drain 10,000 mL -> 20,000 mL remaining, fresh replenishment timer starts
  const drained = drainReservoirMl(rFullWait, 10_000, t0 + 10 * 3600_000);
  assert.equal(drained.ok, true);
  assert.equal(drained.reservoir.storedMl, 20_000);
  assert.equal(drained.reservoir.partialElapsedMs, 0);

  // Advance 170s at Lv.1 (interval 80s, step 1,850 mL) -> 2 ticks (+3,700 mL), remainder 10s
  const tAfter = t0 + 10 * 3600_000 + 170_000;
  const rMid = syncReservoirState(drained.reservoir, tAfter);
  assert.equal(rMid.storedMl, 23_700);
  assert.equal(rMid.partialElapsedMs, 10_000);

  // Advance another 10 minutes -> clamps strictly to 30,000 mL and resets partialElapsedMs to 0
  const rClamped = syncReservoirState(rMid, tAfter + 600_000);
  assert.equal(rClamped.storedMl, 30_000);
  assert.equal(rClamped.partialElapsedMs, 0);
});

test('Power Capacity (20 U -> 350 U), ATM 1.25 U allocation, and Matteragen 3-track formulas', () => {
  assert.equal(POWER_CAPACITY_LEVELS.length, 25);
  assert.equal(getPowerCapacitySpec(1).maxPowerUnits, 20);
  assert.equal(getPowerCapacitySpec(25).maxPowerUnits, 350);
  assert.equal(ATM_POWER_MILLI_UNITS, 125);

  // Matteragen tracks
  assert.equal(getEffectiveMatteragenCycleMs(ITEM_IDS.MATTERAGEN_BOTANICAL, 1), 10 * 60_000);
  assert.equal(getEffectiveMatteragenCycleMs(ITEM_IDS.MATTERAGEN_BOTANICAL, 10), Math.round(10 * 60_000 * 0.55));
  assert.equal(getEffectiveMatteragenPowerMilliUnits(ITEM_IDS.MATTERAGEN_BOTANICAL, 1), 1000);
  assert.equal(getEffectiveMatteragenPowerMilliUnits(ITEM_IDS.MATTERAGEN_BOTANICAL, 6), 750);
  assert.equal(getEffectiveMatteragenPowerMilliUnits(ITEM_IDS.MATTERAGEN_COSMIC, 6), 2250);

  const yield10 = getMatteragenYieldSpec(10);
  assert.deepEqual(yield10, { level: 10, minUnits: 4, maxUnits: 8, bonusCellChancePct: 75 });
  assert.equal(getMatteragenTrackUpgradeCost('cycle', 10), null);
  assert.equal(getMatteragenTrackUpgradeCost('energetic', 6), null);
  assert.equal(getMatteragenTrackUpgradeCost('yield', 10), null);
  assert.deepEqual(getMatteragenTrackUpgradeCost('energetic', 1), { coreTokens: 4, digibits: 500 });

  // Deterministic yield roll at Lv.10 with bonus triggered
  const drops = rollMatteragenYieldV2(ITEM_IDS.MATTERAGEN_BOTANICAL, 10, undefined, () => 0.0);
  const totalCount = drops.reduce((s, d) => s + d.count, 0);
  assert.equal(totalCount, 5); // min 4 + 1 bonus since 0*100 < 75

  // Power summary with 1 active Botanical Matteragen (Lv.6 Energetic = 7.50 U) + 1 active ATM (1.25 U) + 1 ready ATM (0 U)
  const world = generateWorld('PWR_TEST', false, { isPersonalWorld: true });
  world.matteragenEngines = {
    '12,9': {
      x: 12,
      y: 9,
      typeId: ITEM_IDS.MATTERAGEN_BOTANICAL,
      instanceId: 'MG-1',
      level: 1,
      cycleEfficiencyLevel: 1,
      energeticEfficiencyLevel: 6,
      resourcefulYieldLevel: 1,
      placedAtMs: 1,
      lastHarvestMs: 1,
      status: 'active',
      isReady: false,
      active: true,
      reservedPowerMilliUnits: 750,
    },
  };
  world.atmMachines = {
    '14,9': {
      x: 14,
      y: 9,
      ownerId: 'p1',
      placedAtMs: 1,
      lastHarvestMs: 1,
      intervalMs: 1800_000,
      status: 'active',
      isReady: false,
      active: true,
      reservedPowerMilliUnits: 125,
      storedGems: 0,
    },
    '15,9': {
      x: 15,
      y: 9,
      ownerId: 'p1',
      placedAtMs: 1,
      lastHarvestMs: 1,
      intervalMs: 1800_000,
      status: 'ready',
      isReady: true,
      active: false,
      reservedPowerMilliUnits: 0,
      storedGems: 40,
    },
  };
  const summary = getHomeworldPowerSummary(world);
  assert.equal(summary.maxMilliUnits, 2000);
  assert.equal(summary.allocatedMilliUnits, 875); // 7.50 + 1.25 = 8.75 U
  assert.equal(summary.availableMilliUnits, 1125); // 11.25 U remaining
  assert.equal(summary.activeCount, 2);
});

test('Ground Fertility cap enforcement & Sanctuary/Reservoir spatial protection rules', () => {
  assert.equal(FERTILITY_LEVELS.length, 25);
  assert.equal(getFertilityLevelSpec(1).maxPlowedPlots, 10);
  assert.equal(getFertilityLevelSpec(25).maxPlowedPlots, 130);
  assert.equal(getFertilityLevelSpec(25).bonusHarvestYieldPct, 48);

  const world = generateWorld('FARM_TEST', false, { isPersonalWorld: true });
  world.worldLock = {
    x: HOMEWORLD_CORE_X,
    y: HOMEWORLD_CORE_Y,
    lockItemId: ITEM_IDS.WORLD_CORE,
    ownerId: 'owner1',
    ownerName: 'Owner',
    editors: [],
    guests: [],
    publicAccess: false,
  };
  const owner = { id: 'owner1', x: 10 * 60, y: 9 * 60 };

  // Cannot break or place inside Sanctuary/Reservoir
  assert.equal(canBreakTile(world, { id: 'owner1', x: 2 * 60, y: 9 * 60 }, HOMEWORLD_CORE_X, HOMEWORLD_CORE_Y).ok, false);
  assert.equal(canBreakTile(world, { id: 'owner1', x: 8 * 60, y: 9 * 60 }, 8, 10).ok, false);
  assert.equal(canPlaceTile(world, { id: 'owner1', x: 8 * 60, y: 9 * 60 }, ITEM_IDS.GP_DIRT, 8, 9).ok, false);

  // Vaultbox & Fish Archive allowed in building area (x >= 10), blocked in reserved strip (x < 10)
  assert.equal(isInHomeworldBuildArea(world, 14, 9), true);
  assert.equal(canPlaceWorldCoreVaultbox(world, 14, 9).ok, true);
  assert.equal(canPlaceWorldCoreFishArchive(world, 14, 9).ok, true);
  assert.equal(canPlaceWorldCoreVaultbox(world, 6, 9).ok, false);

  // Plow 10 tiles at Fertility Lv.1 succeeds, 11th is blocked
  for (let i = 0; i < 10; i++) {
    const tx = 10 + i;
    const p = { id: 'owner1', x: tx * 60, y: 9 * 60 };
    assert.equal(canPlowTile(world, p, tx, 10).ok, true);
    world.fg[tileIndexIn(world, tx, 10)] = ITEM_IDS.PLOWED_DIRT_SOIL;
  }
  assert.equal(countActivePlowedPlots(world), 10);
  const blocked = canPlowTile(world, { id: 'owner1', x: 20 * 60, y: 9 * 60 }, 20, 10);
  assert.equal(blocked.ok, false);
  assert.match(blocked.reason ?? '', /Ground Fertility Lv\.1 limit reached/);

  // Upgrading Fertility to Lv.2 unlocks 15 plots
  world.fertilityLevel = 2;
  assert.equal(canPlowTile(world, { id: 'owner1', x: 20 * 60, y: 9 * 60 }, 20, 10).ok, true);
  void owner;
});
