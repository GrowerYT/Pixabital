import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATALOG,
  FURNACE_RECIPES,
  ITEM_IDS,
  ORE_CRUSHER_RECIPES,
  RETIRED_ITEM_IDS,
} from './catalog.ts';
import {
  CANONICAL_ORE_ITEM_IDS,
  RIFT_ORE_CHUNK_IDS,
  RIFT_TIER_CONFIGS,
  canEnterRiftWithKey,
  canPurchaseRiftKey,
  canPurchaseRiftPermit,
  getRiftUnlockStatus,
  isRiftOreChunk,
} from './rifts.ts';
import { generateRiftWorld, generateWorld } from './worldGen.ts';
import { getRiftTerminalAt, tileIndexIn, xpForNextLevel, masteryXpForNextLevel, worldXpForNextLevel } from './rules.ts';
import { setActiveDatasetConfig, DEFAULT_GAME_CONFIG, cloneGameConfig, sanitizeGameConfig } from './config.ts';
import { AuthoritativeWorldStore } from '../../server/worldStore.ts';

test('Canonical 8 ores exist and all retired legacy ore IDs are purged from CATALOG', () => {
  const expectedNames = ['Coal Ore', 'Copper Ore', 'Iron Ore', 'Silver Ore', 'Diamond Ore', 'Platinum Ore', 'Cosmonite Ore', 'Divinium Ore'];
  assert.equal(CANONICAL_ORE_ITEM_IDS.length, 8);
  const actualNames = CANONICAL_ORE_ITEM_IDS.map((id) => CATALOG[id]?.name);
  assert.deepEqual(actualNames, expectedNames);

  const retiredLegacyOreIds = [746, 772, 793, 834, 836, 837, 838, 840, 841];
  for (const id of retiredLegacyOreIds) {
    assert.equal(CATALOG[id], undefined, `Legacy ore ID ${id} must not exist in CATALOG`);
    assert.equal(RETIRED_ITEM_IDS.has(id), true, `Legacy ore ID ${id} must be in RETIRED_ITEM_IDS`);
  }

  // All 8 Ore Chunks are tougher than Rift Stone
  const stoneHardness = CATALOG[ITEM_IDS.RIFT_STONE].hardness;
  assert.ok(stoneHardness >= 2);
  for (const chunkId of RIFT_ORE_CHUNK_IDS) {
    const chunkDef = CATALOG[chunkId];
    assert.ok(chunkDef, `Missing ore chunk #${chunkId}`);
    assert.ok(
      chunkDef.hardness > stoneHardness,
      `${chunkDef.name} hardness (${chunkDef.hardness}) must exceed Rift Stone (${stoneHardness})`
    );
  }
});

test('Rift Tier T-1..T-5 pricing, completion gates, and ghost permit costs match spec exactly', () => {
  const expected = [
    { tier: 1, keyCost: 25, prevTier: null, prevComp: 0, permitGems: 0 },
    { tier: 2, keyCost: 50, prevTier: 1, prevComp: 100, permitGems: 50_000 },
    { tier: 3, keyCost: 75, prevTier: 2, prevComp: 150, permitGems: 100_000 },
    { tier: 4, keyCost: 100, prevTier: 3, prevComp: 200, permitGems: 150_000 },
    { tier: 5, keyCost: 150, prevTier: 4, prevComp: 300, permitGems: 250_000 },
  ];

  assert.equal(RIFT_TIER_CONFIGS.length, 5);
  for (let i = 0; i < expected.length; i++) {
    const cfg = RIFT_TIER_CONFIGS[i];
    const exp = expected[i];
    assert.equal(cfg.tier, exp.tier);
    assert.equal(cfg.pixobyteCost, exp.keyCost);
    assert.equal(cfg.requiredPrevTier, exp.prevTier);
    assert.equal(cfg.requiredPrevCompletions, exp.prevComp);
    assert.equal(cfg.permitGemCost, exp.permitGems);
  }

  // T-1 unlocked by default
  assert.equal(getRiftUnlockStatus(1, {}, {}).unlocked, true);
  assert.equal(canPurchaseRiftKey(1, {}, {}, 25).ok, true);
  assert.equal(canPurchaseRiftKey(1, {}, {}, 24).ok, false);

  // T-2 requires 100 T-1 completions AND 50,000 Gem permit
  assert.equal(getRiftUnlockStatus(2, { 1: 99 }, {}).meetsCompletionReq, false);
  assert.equal(canPurchaseRiftPermit(2, { 1: 99 }, {}, 50_000).ok, false);
  assert.equal(canPurchaseRiftPermit(2, { 1: 100 }, {}, 49_999).ok, false);
  assert.equal(canPurchaseRiftPermit(2, { 1: 100 }, {}, 50_000).ok, true);
  assert.equal(canPurchaseRiftKey(2, { 1: 100 }, {}, 50).ok, false);
  assert.equal(canPurchaseRiftKey(2, { 1: 100 }, { 2: true }, 50).ok, true);
  assert.equal(canEnterRiftWithKey(2, { 1: 100 }, {}, 1).ok, false);
  assert.equal(canEnterRiftWithKey(2, { 1: 100 }, { 2: true }, 1).ok, true);
});

test('NEXUS spawns 3x3 Rift Gate Terminal NPC and generateRiftWorld builds 50x50 center-chamber world', () => {
  const nexus = generateWorld('NEXUS');
  const terminal = getRiftTerminalAt(nexus, 69, 28);
  assert.ok(terminal, '3x3 Rift Gate Terminal should exist in NEXUS at (69,29) anchor');
  assert.equal(terminal.anchorX, 69);
  assert.equal(terminal.anchorY, 29);

  const rift = generateRiftWorld('RIFT_T1_DEMO', 'Tester', 'p1', 1);
  assert.equal(rift.width, 50);
  assert.equal(rift.height, 50);
  assert.equal(rift.worldKind, 'rift');
  assert.equal(rift.spawnX, 25);
  assert.equal(rift.spawnY, 25);

  // Center spawn chamber is hollow air (with spawn portal at 25,25)
  const centerIdx = tileIndexIn(rift, 25, 25);
  assert.equal(rift.fg[centerIdx], ITEM_IDS.ENTRANCE_PORTAL);
  assert.equal(rift.fg[tileIndexIn(rift, 24, 25)], ITEM_IDS.AIR);
  assert.equal(rift.fg[tileIndexIn(rift, 26, 25)], ITEM_IDS.AIR);
  assert.equal(rift.fg[tileIndexIn(rift, 25, 24)], ITEM_IDS.AIR);

  let stoneCount = 0;
  let oreCount = 0;
  for (const tile of rift.fg) {
    if (tile === ITEM_IDS.RIFT_STONE) stoneCount += 1;
    if (isRiftOreChunk(tile)) oreCount += 1;
  }
  assert.ok(stoneCount > 1500, `Expected mostly Rift Stone filler, got ${stoneCount}`);
  assert.ok(oreCount >= (rift.riftOreQuota ?? 1), `Expected scattered ore chunks >= quota, got ${oreCount}`);
});

test('AuthoritativeWorldStore handles ghost Permit, T-1 Key purchase, Rift stone/ore mining, completion credit, and full wipe on exit', () => {
  const store = new AuthoritativeWorldStore();
  const suffix = Math.random().toString(36).slice(2, 7);
  const reg = store.registerAccount({ email: `rift_${suffix}@test.local`, username: `Rifter_${suffix}`, password: 'pass1234' });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;

  const acc = reg.account;
  acc.pixobytes = 100;
  acc.gems = 60_000;
  acc.riftCompletions = { 1: 100 };

  // 1. Purchase T-2 Ghost Permit (50,000 Gems) — never adds any item to inventory
  const invLenBefore = acc.inventory.length;
  const permitRes = store.handleRiftAction(acc, 'buy_permit', 2);
  assert.equal(permitRes.ok, true);
  assert.equal(acc.gems, 10_000);
  assert.equal(acc.riftPermits?.[2], true);
  assert.equal(acc.inventory.length, invLenBefore, 'Ghost permit must NOT appear in inventory');

  // 2. Purchase T-1 Key (25 Pixobytes) and enter temporary 50x50 Rift world
  const keyRes = store.handleRiftAction(acc, 'buy_key', 1);
  assert.equal(keyRes.ok, true);
  assert.equal(acc.pixobytes, 75);

  const enterRes = store.handleRiftAction(acc, 'enter_rift', 1);
  assert.equal(enterRes.ok, true);
  if (!enterRes.ok || !enterRes.riftWorldName) return;

  const riftName = enterRes.riftWorldName;
  const joinRes = store.joinWorld(acc, riftName);
  assert.equal(joinRes.ok, true);
  if (!joinRes.ok) return;

  const liveRift = joinRes.world;
  assert.equal(liveRift.state.worldKind, 'rift');
  assert.equal(liveRift.state.width, 50);
  assert.equal(liveRift.state.height, 50);

  // Place a Rift Stone right next to spawn and break it -> 0 drops, 0 gems, 0 XP
  const stoneTx = 26;
  const stoneTy = 25;
  liveRift.state.fg[tileIndexIn(liveRift.state, stoneTx, stoneTy)] = ITEM_IDS.RIFT_STONE;
  const stoneHardness = CATALOG[ITEM_IDS.RIFT_STONE].hardness;
  let stoneBreakRes: ReturnType<typeof store.handlePunchTile> | null = null;
  for (let i = 0; i < stoneHardness + 2; i++) {
    // Bypass punch cooldown in unit test by nudging internal map via timestamp-free spacing
    (store as unknown as { lastPunchAt: Map<string, number> }).lastPunchAt.delete(acc.id);
    stoneBreakRes = store.handlePunchTile(liveRift, acc, stoneTx, stoneTy);
    if (stoneBreakRes.ok && stoneBreakRes.broken) break;
  }
  assert.ok(stoneBreakRes && stoneBreakRes.ok && stoneBreakRes.broken);
  assert.equal(stoneBreakRes.drops.length, 0, 'Rift Stone must drop zero items');
  assert.equal(stoneBreakRes.xpGained, 0, 'Rift Stone must grant zero XP');

  // Set quota to 1 and break a Coal Ore Chunk right next to spawn -> yields Coal + increments T-1 completion
  liveRift.state.riftOreQuota = 1;
  liveRift.state.fg[tileIndexIn(liveRift.state, stoneTx, stoneTy)] = ITEM_IDS.ORE_CHUNK_COAL;
  const oreHardness = CATALOG[ITEM_IDS.ORE_CHUNK_COAL].hardness;
  let oreBreakRes: ReturnType<typeof store.handlePunchTile> | null = null;
  for (let i = 0; i < oreHardness + 2; i++) {
    (store as unknown as { lastPunchAt: Map<string, number> }).lastPunchAt.delete(acc.id);
    oreBreakRes = store.handlePunchTile(liveRift, acc, stoneTx, stoneTy);
    if (oreBreakRes.ok && oreBreakRes.broken) break;
  }
  assert.ok(oreBreakRes && oreBreakRes.ok && oreBreakRes.broken);
  assert.ok(
    oreBreakRes.drops.some((d) => d.itemId === ITEM_IDS.RAW_COAL_ORE),
    'Coal Ore Chunk must drop canonical Coal Ore'
  );
  assert.equal(liveRift.state.riftCompleted, true);
  assert.equal(acc.riftCompletions?.[1], 101);

  // Leave Rift -> wiped completely from memory
  store.leaveWorld(riftName, acc.id, true);
  assert.equal(store.getExistingWorld(riftName), null, 'Rift world must be wiped after exit');
});

test('Dataset XP changes dynamically update UI thresholds and reconcile overflow levels on server', () => {
  const store = new AuthoritativeWorldStore();
  const prevCfg = store.getGameConfig();
  const suffix = Math.random().toString(36).slice(2, 7);
  const adminLogin = store.loginAccount({ identifier: 'puncisters@gmail.com', password: '123456' });
  assert.equal(adminLogin.ok, true);
  if (!adminLogin.ok) return;

  const userReg = store.registerAccount({ email: `xp_${suffix}@test.local`, username: `XPUser_${suffix}`, password: 'pass1234' });
  assert.equal(userReg.ok, true);
  if (!userReg.ok) return;

  try {
    const userAcc = userReg.account;
    userAcc.level = 1;
    userAcc.xp = 45; // Below default 50

    const nextCfg = cloneGameConfig(prevCfg);
    nextCfg.datasets!.playerMainXp.baseAmount = 20;
    nextCfg.datasets!.playerMainXp.levelStepAmount = 10;
    nextCfg.datasets!.worldCoreXp.baseAmount = 25;
    nextCfg.datasets!.cropMastery.baseAmount = 15;
    nextCfg.datasets!.cropMastery.levelOverrides = {};

    const res = store.updateGameConfig(adminLogin.account, nextCfg);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(xpForNextLevel(1, res.gameConfig.datasets?.playerMainXp), 20);
    assert.equal(worldXpForNextLevel(1, res.gameConfig.datasets?.worldCoreXp), 25);
    assert.equal(masteryXpForNextLevel(1, res.gameConfig.datasets?.cropMastery), 15);

    // 45 XP on new curve (Lv1->2 requires 20, Lv2->3 requires 30): should reconcile to Lv.2 with 25/30 XP!
    assert.equal(userAcc.level, 2);
    assert.equal(userAcc.xp, 25);
    assert.ok(userAcc.xp < xpForNextLevel(userAcc.level, res.gameConfig.datasets?.playerMainXp));
  } finally {
    store.updateGameConfig(adminLogin.account, prevCfg);
    setActiveDatasetConfig(DEFAULT_GAME_CONFIG.datasets);
  }
});

test('All 8 Rift Ore Chunks guarantee 100% 1x matching Raw Ore drop and ignore stale drop overrides', () => {
  const expectedPairs: Array<[number, number]> = [
    [ITEM_IDS.ORE_CHUNK_COAL, ITEM_IDS.RAW_COAL_ORE],
    [ITEM_IDS.ORE_CHUNK_COPPER, ITEM_IDS.RAW_COPPER_ORE],
    [ITEM_IDS.ORE_CHUNK_IRON, ITEM_IDS.RAW_IRON_ORE],
    [ITEM_IDS.ORE_CHUNK_SILVER, ITEM_IDS.RAW_SILVER_ORE],
    [ITEM_IDS.ORE_CHUNK_DIAMOND, ITEM_IDS.RAW_DIAMOND_ORE],
    [ITEM_IDS.ORE_CHUNK_PLATINUM, ITEM_IDS.RAW_PLATINUM_ORE],
    [ITEM_IDS.ORE_CHUNK_COSMONITE, ITEM_IDS.RAW_COSMONITE_ORE],
    [ITEM_IDS.ORE_CHUNK_DIVINIUM, ITEM_IDS.RAW_DIVINIUM_ORE],
  ];

  for (const [chunkId, rawOreId] of expectedPairs) {
    const def = CATALOG[chunkId];
    assert.ok(def, `Missing chunk #${chunkId}`);
    assert.ok(def.drops, `Missing drops array on chunk #${chunkId}`);
    assert.equal(def.drops.length, 1, `${def.name} must have exactly 1 drop entry`);
    assert.deepEqual(def.drops[0], {
      itemId: rawOreId,
      chance: 1,
      minQty: 1,
      maxQty: 1,
    });
  }

  // Legacy overrides targeting 790..792 drops must be stripped by sanitizeGameConfig
  const polluted = sanitizeGameConfig({
    itemOverrides: {
      790: { drops: [{ itemId: ITEM_IDS.RAW_COAL_ORE, chance: 0.05, minQty: 1, maxQty: 1 }] },
      791: { drops: [{ itemId: ITEM_IDS.RAW_COPPER_ORE, chance: 0.85, minQty: 1, maxQty: 1 }] },
    },
  });
  assert.equal(polluted.itemOverrides[790]?.drops, undefined);
  assert.equal(polluted.itemOverrides[791]?.drops, undefined);
});

test('Admin Cave Key bypass unlocks entry when using an owned key while regular accounts stay locked', () => {
  const store = new AuthoritativeWorldStore();
  const suffix = Math.random().toString(36).slice(2, 7);

  // Regular player with owned T-5 Divinium Key but 0 unlocks cannot enter
  const playerReg = store.registerAccount({
    email: `norm_${suffix}@test.local`,
    username: `Norm_${suffix}`,
    password: 'password123',
  });
  assert.equal(playerReg.ok, true);
  if (!playerReg.ok) return;
  const playerAcc = playerReg.account;

  const adminReg = store.registerAccount({
    email: `adm_${suffix}@test.local`,
    username: `Adm_${suffix}`,
    password: 'password123',
  });
  assert.equal(adminReg.ok, true);
  if (!adminReg.ok) return;
  const adminAcc = adminReg.account;
  adminAcc.role = 'admin';

  try {
    store.addInventory(playerAcc, ITEM_IDS.GATE_KEY_V, 1);

    assert.equal(canEnterRiftWithKey(5, {}, {}, 1, false).ok, false);
    const blockedRes = store.handleRiftAction(playerAcc, 'enter_rift', 5);
    assert.equal(blockedRes.ok, false);

    // Admin account with 0 completions/permits CAN bypass when owning a T-5 key, consuming 1 key
    assert.equal(canEnterRiftWithKey(5, {}, {}, 0, true).ok, false, 'Admin still needs at least 1 owned key');
    const bypassCheck = canEnterRiftWithKey(5, {}, {}, 1, true);
    assert.equal(bypassCheck.ok, true);
    if (bypassCheck.ok) assert.equal(bypassCheck.bypassedLocks, true);

    assert.equal(store.addInventory(adminAcc, ITEM_IDS.GATE_KEY_V, 1), true);
    const beforeQty = adminAcc.inventory.find((s) => s.itemId === ITEM_IDS.GATE_KEY_V)?.qty ?? 0;
    assert.equal(beforeQty, 1);

    const adminEnter = store.handleRiftAction(adminAcc, 'enter_rift', 5);
    assert.equal(adminEnter.ok, true);
    if (!adminEnter.ok || !adminEnter.riftWorldName) return;

    const afterQty = adminAcc.inventory.find((s) => s.itemId === ITEM_IDS.GATE_KEY_V)?.qty ?? 0;
    assert.equal(afterQty, 0, 'Entering with admin bypass still consumes 1 owned key');
    store.leaveWorld(adminEnter.riftWorldName, adminAcc.id, true);
  } finally {
    store.purgeTestingAccountAndWorlds(playerAcc.id);
    store.purgeTestingAccountAndWorlds(adminAcc.id);
  }
});

test('Ore Crusher processes all 8 Raw Ores into Coal Fuel or correlating Ore Fragments and Furnace exposes 7 Extra Heavy recipes', () => {
  // Verify Extra Heavy Furnace recipes exclusively
  assert.equal(FURNACE_RECIPES.length, 7);
  assert.deepEqual(
    FURNACE_RECIPES.map((r) => ({
      id: r.id,
      out: r.outputItemId,
      fragQty: r.inputs[0]?.qty,
      coal: r.fuelQty,
      sec: Math.round(r.durationMs / 1000),
    })),
    [
      { id: 'smelt_copper', out: ITEM_IDS.COPPER_INGOT, fragQty: 8, coal: 4, sec: 30 },
      { id: 'smelt_iron', out: ITEM_IDS.IRON_INGOT, fragQty: 12, coal: 8, sec: 60 },
      { id: 'smelt_silver', out: ITEM_IDS.SILVER_INGOT, fragQty: 16, coal: 14, sec: 95 },
      { id: 'smelt_diamond', out: ITEM_IDS.DIAMOND_INGOT, fragQty: 20, coal: 22, sec: 140 },
      { id: 'smelt_platinum', out: ITEM_IDS.PLATINUM_INGOT, fragQty: 24, coal: 34, sec: 190 },
      { id: 'smelt_cosmonite', out: ITEM_IDS.COSMONITE_INGOT, fragQty: 28, coal: 48, sec: 245 },
      { id: 'smelt_divinium', out: ITEM_IDS.DIVINIUM_INGOT, fragQty: 32, coal: 64, sec: 300 },
    ]
  );

  // Verify Ore Crusher covers all 8 Raw Ores
  assert.equal(ORE_CRUSHER_RECIPES.length, 8);
  assert.equal(ORE_CRUSHER_RECIPES[0].outputItemId, ITEM_IDS.COAL_FUEL);
  assert.equal(ORE_CRUSHER_RECIPES[0].outputQty, 2);

  // End-to-end world placement -> crush 5x Divinium Ore -> collect 5x Divinium Fragments
  const store = new AuthoritativeWorldStore();
  const suffix = Math.random().toString(36).slice(2, 7);
  const reg = store.registerAccount({
    email: `crusher_${suffix}@test.local`,
    username: `Crusher_${suffix}`,
    password: 'password123',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;
  const acc = reg.account;

  const worldName = `CRUSH_${suffix.toUpperCase()}`;
  try {
    assert.equal(store.createOwnedWorld(acc, worldName).ok, true);
    const joined = store.joinWorld(acc, worldName);
    assert.equal(joined.ok, true);
    if (!joined.ok) return;

    const tx = joined.world.state.spawnX - 1;
    const ty = joined.world.state.spawnY;
    store.addInventory(acc, ITEM_IDS.ORE_CRUSHER, 1);
    const placeRes = store.handlePlaceTile(joined.world, acc, ITEM_IDS.ORE_CRUSHER, tx, ty);
    assert.equal(placeRes.ok, true);

    store.addInventory(acc, ITEM_IDS.RAW_DIVINIUM_ORE, 5);
    const crushRes = store.handleConfigureOreCrusher(joined.world, acc, tx, ty, {
      action: 'crush',
      recipeId: 'crush_divinium',
      batchQty: 5,
    });
    assert.equal(crushRes.ok, true);
    assert.equal(acc.inventory.find((s) => s.itemId === ITEM_IDS.RAW_DIVINIUM_ORE)?.qty ?? 0, 0);

    // Fast-forward timer & collect 5x Divinium Fragments
    joined.world.state.oreCrushers![`${tx},${ty}`].finishesAt = Date.now() - 100;
    const collectRes = store.handleConfigureOreCrusher(joined.world, acc, tx, ty, {
      action: 'collect',
    });
    assert.equal(collectRes.ok, true);
    assert.equal(acc.inventory.find((s) => s.itemId === ITEM_IDS.DIVINIUM_FRAGMENT)?.qty ?? 0, 5);

    // Also test Coal Ore -> 2x Coal Fuel extraction (1x batch)
    store.addInventory(acc, ITEM_IDS.RAW_COAL_ORE, 1);
    const coalCrushRes = store.handleConfigureOreCrusher(joined.world, acc, tx, ty, {
      action: 'crush',
      recipeId: 'crush_coal',
      batchQty: 1,
    });
    assert.equal(coalCrushRes.ok, true);
    joined.world.state.oreCrushers![`${tx},${ty}`].finishesAt = Date.now() - 100;
    const coalCollectRes = store.handleConfigureOreCrusher(joined.world, acc, tx, ty, {
      action: 'collect',
    });
    assert.equal(coalCollectRes.ok, true);
    assert.equal(acc.inventory.find((s) => s.itemId === ITEM_IDS.COAL_FUEL)?.qty ?? 0, 2);

    store.leaveWorld(worldName, acc.id);
  } finally {
    store.purgeTestingAccountAndWorlds(acc.id);
    store.deleteWorldCompletely(worldName);
  }
});

