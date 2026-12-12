import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AuthoritativeWorldStore } from '../server/worldStore.ts';
import { ITEM_IDS } from '../src/game/catalog.ts';
import { BEDROCK_ROWS, TILE_SIZE } from '../src/game/constants.ts';
import {
  ATM_POWER_MILLI_UNITS,
  HOMEWORLD_CORE_X,
  HOMEWORLD_CORE_Y,
  HOMEWORLD_LOOTBOX_X,
  HOMEWORLD_LOOTBOX_Y,
  HOMEWORLD_PORTAL_X,
  HOMEWORLD_PORTAL_Y,
  HOMEWORLD_SCHEMA_VERSION,
  HOMEWORLD_SURFACE_Y,
  HOMEWORLD_SYSTEM_STRIP_WIDTH,
  getEffectiveMatteragenPowerMilliUnits,
  getHomeworldPowerSummary,
  getProviderStatus,
} from '../src/game/homeworld.ts';
import { tileIndexIn } from '../src/game/rules.ts';
import { generateWorld } from '../src/game/worldGen.ts';

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

test('Homeworld v2 migration wipes legacy v1 personal worlds, preserves NEXUS & starter lootbox flag, and is idempotent', async () => {
  // Remove any leftover marker in the isolated temp test DATA_DIR so migration runs cleanly
  const markerPath = path.join(os.tmpdir(), 'blockgrove-vitest-data', 'homeworld-v2-migration.json');
  if (fs.existsSync(markerPath)) fs.unlinkSync(markerPath);

  const store = new AuthoritativeWorldStore();
  const suffix = Math.random().toString(36).slice(2, 7);
  const reg = store.registerAccount({
    username: `hwleg_${suffix}`,
    email: `hwleg_${suffix}@test.local`,
    password: 'LegacyPass123!',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) throw new Error('register failed');
  const acct = reg.account;

  const legacyName = `LEGACYV1_${suffix.toUpperCase()}`;
  const legacyState = generateWorld(legacyName, { isPersonalWorld: false });
  legacyState.isPersonalRealm = true;
  legacyState.homeworldSchemaVersion = 1;
  legacyState.worldLock = {
    x: 25,
    y: 20,
    ownerId: acct.id,
    ownerName: acct.username,
    lockItemId: ITEM_IDS.WORLD_CORE,
    publicAccess: false,
    guests: [],
    guestNames: {},
  };
  const liveLegacy = {
    state: legacyState,
    players: new Map(),
    tileDamage: new Map(),
    tileDamageLastHit: new Map(),
    drops: new Map(),
    droppedItems: new Map(),
    playerTrades: new Map(),
    fishingCasts: new Map(),
    nextDropId: 1,
    dirty: true,
    lastActiveAt: Date.now(),
  };
  store.worlds.set(legacyName, liveLegacy as never);
  store.saveWorld(liveLegacy as never);

  acct.ownedWorldName = legacyName;
  acct.hasClaimedStarterLootbox = true;
  store.savePlayer(acct);

  const first = await store.runHomeworldV2Migration({ forceInTest: true });
  assert.equal(first.skipped, false);
  assert.equal(first.wipedWorlds.includes(legacyName), true);
  assert.equal(store.worlds.has(legacyName), false);
  assert.equal(store.worlds.has('NEXUS') || Boolean(store.getOrCreateWorld('NEXUS')), true);

  const refreshed = store.listAllPlayerAccounts(true).find((a) => a.id === acct.id)!;
  assert.equal(refreshed.ownedWorldName, undefined);
  assert.equal(refreshed.hasClaimedStarterLootbox, true);

  // Second run must be a strict idempotent no-op
  const second = await store.runHomeworldV2Migration({ forceInTest: true });
  assert.equal(second.skipped, true);
  assert.equal(second.wipedWorlds.length, 0);
});

test('Homeworld v2 full server-authoritative lifecycle: creation, West-Anchored expansion, Fertility cap, Reservoir independence, ATM 1.25 U power, Matteragen 3-tracks, relocation & break reset', async () => {
  const store = new AuthoritativeWorldStore();
  const suffix = Math.random().toString(36).slice(2, 7);
  const reg = store.registerAccount({
    username: `hwv2_${suffix}`,
    email: `hwv2_${suffix}@test.local`,
    password: 'OwnerPass123!',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) throw new Error('register failed');
  const acct = reg.account;

  acct.alterbits = 250_000;
  acct.pixobytes = 500;
  acct.gems = 10_000;
  store.addInventory(acct, ITEM_IDS.FARMING_HOE, 1);
  store.addInventory(acct, ITEM_IDS.CROP_SEED_RADISH, 5);
  store.addInventory(acct, ITEM_IDS.ATM_MACHINE, 2);
  store.addInventory(acct, ITEM_IDS.MATTERAGEN_BOTANICAL, 2);
  store.addInventory(acct, ITEM_IDS.GP_GRASS, 10);
  store.savePlayer(acct);

  const worldName = uid('HWV2').toUpperCase();
  const created = store.createOwnedWorld(acct, worldName);
  assert.equal(created.ok, true);
  const joined = store.joinWorld(acct, worldName);
  assert.equal(joined.ok, true);
  if (!joined.ok) throw new Error('join failed');
  const live = joined.world;
  const world = live.state;
  const playerState = live.players.get(acct.id)!;

  const moveNear = (tx: number, ty: number) => {
    playerState.x = Math.max(1, tx - 2) * TILE_SIZE;
    playerState.y = (HOMEWORLD_SURFACE_Y - 2) * TILE_SIZE;
  };

  // 1. Validate Homeworld v2 geometry & default sanctuary placement
  assert.equal(world.homeworldSchemaVersion, HOMEWORLD_SCHEMA_VERSION);
  assert.equal(world.width, 31);
  assert.equal(world.height, 26);
  assert.equal(world.buildWidth, 21);
  assert.equal(world.buildHeight, 20);
  assert.equal(world.spawnX, HOMEWORLD_PORTAL_X);
  assert.equal(world.spawnY, HOMEWORLD_PORTAL_Y);
  assert.equal(world.fg[tileIndexIn(world, HOMEWORLD_CORE_X, HOMEWORLD_CORE_Y)], ITEM_IDS.WORLD_CORE);
  assert.equal(world.fg[tileIndexIn(world, HOMEWORLD_LOOTBOX_X, HOMEWORLD_LOOTBOX_Y)], ITEM_IDS.STARTER_LOOTBOX);
  world.coreTokens = 250;

  // 2. Place sentinel block, ATM, and Matteragen inside purchased building area
  const sentinelTx = 12;
  const sentinelTy = HOMEWORLD_SURFACE_Y - 1; // 9
  const atmTx = 14;
  const atmTy = HOMEWORLD_SURFACE_Y - 1;
  const mgTx = 16;
  const mgTy = HOMEWORLD_SURFACE_Y - 1;

  moveNear(sentinelTx, sentinelTy);
  assert.equal(store.handlePlaceTile(live, acct, ITEM_IDS.GP_GRASS, sentinelTx, sentinelTy).ok, true);
  moveNear(atmTx, atmTy);
  assert.equal(store.handlePlaceTile(live, acct, ITEM_IDS.ATM_MACHINE, atmTx, atmTy).ok, true);
  moveNear(mgTx, mgTy);
  assert.equal(store.handlePlaceTile(live, acct, ITEM_IDS.MATTERAGEN_BOTANICAL, mgTx, mgTy).ok, true);

  // Verify both spawn strictly IDLE with 0 reserved power
  const atmRec = world.atmMachines?.[`${atmTx},${atmTy}`]!;
  const mgRec = world.matteragenEngines?.[`${mgTx},${mgTy}`]!;
  assert.equal(getProviderStatus(atmRec), 'idle');
  assert.equal(getProviderStatus(mgRec), 'idle');
  assert.equal(getHomeworldPowerSummary(world).allocatedMilliUnits, 0);
  const originalInstanceId = mgRec.instanceId!;
  assert.ok(originalInstanceId && originalInstanceId.length > 0);

  // 3. West-Anchored World Size Expansion (T1 21×20 -> T2 22×22, actual 31×26 -> 32×28)
  const sizeUp = store.upgradeHomeworldTrack(acct, worldName, 'world_size');
  assert.equal(sizeUp.ok, true);
  assert.equal(world.sizeTier, 2);
  assert.equal(world.width, 32);
  assert.equal(world.height, 28);
  assert.equal(world.buildWidth, 22);
  assert.equal(world.buildHeight, 22);
  // Exact coordinate preservation (dx=0, dy=0)
  assert.equal(world.fg[tileIndexIn(world, sentinelTx, sentinelTy)], ITEM_IDS.GP_GRASS);
  assert.equal(world.fg[tileIndexIn(world, atmTx, atmTy)], ITEM_IDS.ATM_MACHINE);
  assert.equal(world.fg[tileIndexIn(world, mgTx, mgTy)], ITEM_IDS.MATTERAGEN_BOTANICAL);
  assert.equal(world.fg[tileIndexIn(world, HOMEWORLD_CORE_X, HOMEWORLD_CORE_Y)], ITEM_IDS.WORLD_CORE);
  // Reclaimed old bedrock rows (y=20..21) become GP_DIRT in build area and GP_ROCK in west strip
  assert.equal(world.fg[tileIndexIn(world, HOMEWORLD_SYSTEM_STRIP_WIDTH, 20)], ITEM_IDS.GP_DIRT);
  assert.equal(world.fg[tileIndexIn(world, 3, 20)], ITEM_IDS.GP_ROCK);
  // New bottom bedrock boundary (y=22..27)
  for (let y = 22; y < 22 + BEDROCK_ROWS; y++) {
    assert.equal(world.fg[tileIndexIn(world, 15, y)], ITEM_IDS.BEDROCK);
  }

  // 4. Ground Fertility cap (10 plots at Lv.1) & Water Reservoir independence from sowing (Decision 1 — Option C)
  world.reservoir!.storedMl = 0;
  world.reservoir!.lastUpdatedAtMs = Date.now();
  for (let i = 0; i < 10; i++) {
    const tx = 18 + i;
    moveNear(tx, HOMEWORLD_SURFACE_Y);
    const plow = store.handlePlowTile(live, acct, tx, HOMEWORLD_SURFACE_Y);
    assert.equal(plow.ok, true, `Expected plow #${i + 1} at (${tx},${HOMEWORLD_SURFACE_Y}) to succeed`);
  }
  // 11th plow blocked by Fertility Lv.1 cap (10)
  moveNear(28, HOMEWORLD_SURFACE_Y);
  const blockedPlow = store.handlePlowTile(live, acct, 28, HOMEWORLD_SURFACE_Y);
  assert.equal(blockedPlow.ok, false);

  // Sow Radish Seed on plowed plot while Reservoir is at 0 mL -> must succeed & keep reservoir at 0 mL!
  moveNear(18, HOMEWORLD_SURFACE_Y - 1);
  const sow = store.handlePlaceTile(live, acct, ITEM_IDS.CROP_SEED_RADISH, 18, HOMEWORLD_SURFACE_Y - 1);
  assert.equal(sow.ok, true);
  assert.equal(world.reservoir!.storedMl, 0);

  // Upgrade Fertility Lv.1 -> Lv.2 (15 plots) -> 11th plow now succeeds!
  const fertUp = store.upgradeHomeworldTrack(acct, worldName, 'fertility');
  assert.equal(fertUp.ok, true);
  assert.equal(world.fertilityLevel, 2);
  moveNear(28, HOMEWORLD_SURFACE_Y);
  const eleventhPlow = store.handlePlowTile(live, acct, 28, HOMEWORLD_SURFACE_Y);
  assert.equal(eleventhPlow.ok, true);

  // 5. Water Reservoir independent upgrades (Storage Capacity & Automatic Replenishment)
  const capUp = store.upgradeReservoir(acct, worldName, 'capacity');
  assert.equal(capUp.ok, true);
  assert.equal(world.reservoir!.capacityLevel, 2);
  const repUp = store.upgradeReservoir(acct, worldName, 'replenish');
  assert.equal(repUp.ok, true);
  assert.equal(world.reservoir!.replenishLevel, 2);

  // 6. Production Power Capacity + ATM 1.25 U + Matteragen 3-track upgrades + single-cycle release + relocation + break reset
  const actAtm = store.handleToggleGeneratorActive(live, acct, 'atm', atmTx, atmTy, true);
  assert.equal(actAtm.ok, true);
  assert.equal(getProviderStatus(world.atmMachines![`${atmTx},${atmTy}`]), 'active');
  assert.equal(getHomeworldPowerSummary(world).allocatedMilliUnits, ATM_POWER_MILLI_UNITS);

  // Upgrade Matteragen all 3 tracks independently
  assert.equal(store.upgradeMatteragenTrack(acct, worldName, mgTx, mgTy, 'cycle').ok, true);
  assert.equal(store.upgradeMatteragenTrack(acct, worldName, mgTx, mgTy, 'energetic').ok, true);
  assert.equal(store.upgradeMatteragenTrack(acct, worldName, mgTx, mgTy, 'yield').ok, true);

  const upgradedMg = world.matteragenEngines![`${mgTx},${mgTy}`]!;
  assert.equal(upgradedMg.cycleEfficiencyLevel, 2);
  assert.equal(upgradedMg.energeticEfficiencyLevel, 2);
  assert.equal(upgradedMg.resourcefulYieldLevel, 2);

  // Activate upgraded Matteragen -> reserves reduced energetic draw (10.00 U * 95% = 9.50 U = 950 mU)
  const expectedMgDraw = getEffectiveMatteragenPowerMilliUnits(ITEM_IDS.MATTERAGEN_BOTANICAL, 2);
  assert.equal(expectedMgDraw, 950);
  const actMg = store.handleToggleGeneratorActive(live, acct, 'matteragen', mgTx, mgTy, true);
  assert.equal(actMg.ok, true);
  assert.equal(getHomeworldPowerSummary(world).allocatedMilliUnits, ATM_POWER_MILLI_UNITS + expectedMgDraw);

  // Simulate cycle completion -> Power MUST release immediately upon reaching 'ready'!
  const activeMg = world.matteragenEngines![`${mgTx},${mgTy}`]!;
  const activeAtm = world.atmMachines![`${atmTx},${atmTy}`]!;
  const past = Date.now() - 24 * 60 * 60 * 1000;
  activeMg.cycleStartedAtMs = past;
  activeMg.lastHarvestMs = past;
  activeAtm.cycleStartedAtMs = past;
  activeAtm.lastHarvestMs = past;

  store.tickAllWorlds(Date.now());
  assert.equal(getProviderStatus(activeMg), 'ready');
  assert.equal(getProviderStatus(activeAtm), 'ready');
  assert.equal(getHomeworldPowerSummary(world).allocatedMilliUnits, 0);
  assert.ok((activeMg.storedDrops ?? []).length > 0);

  // Relocate READY Matteragen atomically -> preserves exact instanceId, all 3 tracks, status='ready', and storedDrops!
  const relocTx = 17;
  const relocTy = HOMEWORLD_SURFACE_Y - 1;
  const savedDrops = JSON.stringify(activeMg.storedDrops);
  const reloc = store.relocateMatteragen(acct, worldName, mgTx, mgTy, relocTx, relocTy);
  assert.equal(reloc.ok, true);
  assert.equal(world.matteragenEngines![`${mgTx},${mgTy}`], undefined);
  const movedMg = world.matteragenEngines![`${relocTx},${relocTy}`]!;
  assert.ok(movedMg);
  assert.equal(movedMg.instanceId, originalInstanceId);
  assert.equal(movedMg.cycleEfficiencyLevel, 2);
  assert.equal(movedMg.energeticEfficiencyLevel, 2);
  assert.equal(movedMg.resourcefulYieldLevel, 2);
  assert.equal(getProviderStatus(movedMg), 'ready');
  assert.equal(JSON.stringify(movedMg.storedDrops), savedDrops);

  // Claim Matteragen -> returns cleanly to 'idle' with ZERO auto-restart!
  const claimed = store.claimMatteragenEngine(acct, worldName, relocTx, relocTy);
  assert.equal(claimed.ok, true);
  assert.equal(getProviderStatus(world.matteragenEngines![`${relocTx},${relocTy}`]), 'idle');
  assert.equal(getHomeworldPowerSummary(world).allocatedMilliUnits, 0);

  // Ordinary breaking resets Matteragen to Level 1 with new instanceId upon re-placement (Decision 3 — Option C)
  moveNear(relocTx, relocTy);
  for (let hit = 0; hit < 16; hit++) {
    (store as unknown as { lastPunchAt: Map<string, number> }).lastPunchAt.delete(acct.id);
    const punch = store.handlePunchTile(live, acct, relocTx, relocTy);
    if (punch.ok && punch.broken) break;
  }
  assert.equal(world.matteragenEngines![`${relocTx},${relocTy}`], undefined);
  const rePlace = store.handlePlaceTile(live, acct, ITEM_IDS.MATTERAGEN_BOTANICAL, relocTx, relocTy);
  assert.equal(rePlace.ok, true);
  const freshMg = world.matteragenEngines![`${relocTx},${relocTy}`]!;
  assert.notEqual(freshMg.instanceId, originalInstanceId);
  assert.equal(freshMg.cycleEfficiencyLevel, 1);
  assert.equal(freshMg.energeticEfficiencyLevel, 1);
  assert.equal(freshMg.resourcefulYieldLevel, 1);
  assert.equal(getProviderStatus(freshMg), 'idle');
});
