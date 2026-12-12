import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATALOG,
  FARMABLE_SPECS,
  FURNACE_RECIPES,
  GEM_STORE_LISTINGS,
  getEffectiveMatteragenIntervalMs,
  getMatteragenBranch,
  getMatteragenGenerationPool,
  getMatteragenIntervalMs,
  isFarmableMiscItem,
  isFarmableSeed,
  ITEM_IDS,
  MATTERAGEN_UPGRADE_COSTS,
  RETIRED_ITEM_IDS,
} from '../src/game/catalog.ts';
import { BEDROCK_ROWS, TILE_SIZE } from '../src/game/constants.ts';
import { canPlaceTile, tileIndexIn } from '../src/game/rules.ts';
import { generateWorld } from '../src/game/worldGen.ts';
import { AuthoritativeWorldStore } from '../server/worldStore.ts';

test('25 Fuel Cell Farmablocks (1200..1224) span 5 Matteragen tiers x 5 volumes and retire all legacy 900..989 IDs', () => {
  assert.equal(FARMABLE_SPECS.length, 25);

  const ids = new Set<number>();
  const branches = new Set<string>();
  const tiers = new Set<number>();

  for (const spec of FARMABLE_SPECS) {
    assert.ok(spec.id >= 1200 && spec.id <= 1224, `Unexpected Fuel Cell block ID ${spec.id}`);
    assert.equal(ids.has(spec.id), false);
    ids.add(spec.id);
    branches.add(spec.branch);
    tiers.add(spec.tier);

    const blockDef = CATALOG[spec.id];
    assert.ok(blockDef, `Missing catalog block for ${spec.name}`);
    assert.equal(blockDef.category, 'farmable');
    assert.equal(blockDef.seedId, undefined);
    assert.equal(blockDef.treeHarvestYield, undefined);
    assert.equal(blockDef.hardness, spec.hardness);
    assert.equal(blockDef.gemValue, spec.gemValue);
    assert.equal(blockDef.xpValue, spec.xpValue);
    assert.equal(blockDef.farmableTier, spec.tier);
    assert.equal(blockDef.fuelCellVolume, spec.volume);
  }

  assert.deepEqual(
    Array.from(branches).sort(),
    ['arcane', 'botanical', 'cosmic', 'geomineral', 'luminescent']
  );
  assert.deepEqual(Array.from(tiers).sort((a, b) => a - b), [1, 2, 3, 4, 5]);

  // Legacy 900..939 & 950..989 retired
  assert.equal(CATALOG[900], undefined);
  assert.equal(CATALOG[950], undefined);
  assert.equal(RETIRED_ITEM_IDS.has(900), true);
  assert.equal(RETIRED_ITEM_IDS.has(950), true);
  assert.equal(isFarmableSeed(950), false);
  assert.equal(isFarmableMiscItem(950), false);

  // All non-farmable seeds are pruned & purged from general block drops
  assert.equal(CATALOG[ITEM_IDS.GP_SEED_DIRT], undefined);
  assert.equal(CATALOG[ITEM_IDS.SEED_DESERT_SAND], undefined);
  assert.equal(isFarmableSeed(ITEM_IDS.GP_SEED_DIRT), false);

  const dirtDrops = CATALOG[ITEM_IDS.GP_DIRT].drops ?? [];
  assert.equal(
    dirtDrops.some((d) => CATALOG[d.itemId]?.category === 'seed'),
    false,
    'General dirt block must not drop non-farmable seeds'
  );
});

test('personal world generation is 50x40 plain dirt preset, WorldCore lock, and 1 per user limit', () => {
  const personal = generateWorld('MY_SANCTUARY', false, { isPersonalWorld: true });
  assert.equal(personal.width, 50);
  assert.equal(personal.height, 40);
  assert.equal(personal.fg.length, 2000);
  assert.equal(personal.bg.length, 2000);

  // Measure underground dirt fill ratio below surface y=20 up to bedrock
  const undergroundStartY = 20;
  const undergroundEndY = personal.height - BEDROCK_ROWS;
  let totalUnderground = 0;
  let solidUnderground = 0;
  for (let y = undergroundStartY; y < undergroundEndY; y++) {
    for (let x = 0; x < personal.width; x++) {
      totalUnderground++;
      if (personal.fg[tileIndexIn(personal, x, y)] !== ITEM_IDS.AIR) {
        solidUnderground++;
      }
    }
  }
  assert.equal(solidUnderground, totalUnderground, 'Personal world underground is solid plain dirt');

  // Store enforces 1 personal sanctuary per user and locks via WorldCore
  const store = new AuthoritativeWorldStore();
  const suffix = Math.random().toString(36).slice(2, 8);
  const reg = store.registerAccount({
    email: `owner_${suffix}@example.com`,
    username: `Owner_${suffix}`,
    password: 'password123',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;

  const firstRealmName = `REALM1_${suffix.toUpperCase()}`;
  const secondRealmName = `REALM2_${suffix.toUpperCase()}`;
  const c1 = store.createOwnedWorld(reg.account, firstRealmName);
  assert.equal(c1.ok, true);
  assert.equal(store.getUserPersonalWorld(reg.account.id), firstRealmName);

  const c2 = store.createOwnedWorld(reg.account, secondRealmName);
  assert.equal(c2.ok, false, 'User must not be allowed to create a second personal sanctuary');
  assert.match(c2.message, /limited to 1 per user/i);

  const joined = store.joinWorld(reg.account, firstRealmName);
  assert.equal(joined.ok, true);
  if (!joined.ok) return;
  assert.equal(joined.world.state.width, 50);
  assert.equal(joined.world.state.height, 40);
  assert.equal(joined.world.state.worldLock?.lockItemId, ITEM_IDS.WORLD_CORE);
  assert.equal(joined.world.state.worldLock?.ownerId, reg.account.id);

  // Acquirable legacy locks (101, 102, 150..152) are retired and not sold or placeable
  assert.equal(
    GEM_STORE_LISTINGS.some((l) =>
      l.grants.some((g) => RETIRED_ITEM_IDS.has(g.itemId))
    ),
    false
  );
  store.leaveWorld(firstRealmName, reg.account.id, true);
});

test('Seed Pots cost 500 Gems with no crafting recipe and 950..989 Miscellaneous items cannot be planted or placed', () => {
  const seedPotListing = GEM_STORE_LISTINGS.find((l) => l.id === 'store_seed_pot');
  assert.ok(seedPotListing, 'Seed Pot must exist in GEM_STORE_LISTINGS');
  assert.equal(seedPotListing?.gemPrice, 500);
  assert.equal(seedPotListing?.grants[0]?.itemId, ITEM_IDS.SEED_POT);
  assert.equal(
    FURNACE_RECIPES.some((r) => r.outputItemId === ITEM_IDS.SEED_POT),
    false,
    'Seed Pot must have NO crafting recipe'
  );

  const store = new AuthoritativeWorldStore();
  const suffix = Math.random().toString(36).slice(2, 8);
  const reg = store.registerAccount({
    email: `farmer_${suffix}@example.com`,
    username: `Farmer_${suffix}`,
    password: 'password123',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;

  const acct = reg.account;
  acct.gems = 600;
  // Seed legacy inventory with a retired general seed & verify hydration purges it
  acct.inventory.push({ itemId: ITEM_IDS.GP_SEED_DIRT, qty: 12 });
  // Re-login hydrates defaults and strips non-crop legacy seeds while keeping misc specimens
  const relogin = store.loginAccount({ identifier: acct.email, password: 'password123' });
  assert.equal(relogin.ok, true);
  if (!relogin.ok) return;
  assert.equal(
    relogin.account.inventory.some((s) => s.itemId === ITEM_IDS.GP_SEED_DIRT),
    false,
    'Non-crop seeds must be cleared from player inventory'
  );

  const buyPot = store.handleBuyGemStore(relogin.account, 'store_seed_pot', `pot_${suffix}`);
  assert.equal(buyPot.ok, true);
  assert.equal(relogin.account.gems, 100);
  assert.equal(relogin.account.inventory.find((s) => s.itemId === ITEM_IDS.SEED_POT)?.qty, 1);

  const realmName = `FARM_${suffix.toUpperCase()}`;
  const created = store.createOwnedWorld(relogin.account, realmName);
  assert.equal(created.ok, true);
  const joined = store.joinWorld(relogin.account, realmName);
  assert.equal(joined.ok, true);
  if (!joined.ok) return;

  const tx = joined.world.state.spawnX + 2;
  const ty = joined.world.state.spawnY;
  // Ensure clear tile above solid turf
  joined.world.state.fg[tileIndexIn(joined.world.state, tx, ty)] = ITEM_IDS.AIR;
  joined.world.state.fg[tileIndexIn(joined.world.state, tx, ty + 1)] = ITEM_IDS.GP_DIRT;

  store.addInventory(relogin.account, 950, 3);
  store.addInventory(relogin.account, ITEM_IDS.FUELCELL_T1_V1, 2);

  // Place Seed Pot cleanly
  const placePot = store.handlePlaceTile(joined.world, relogin.account, ITEM_IDS.SEED_POT, tx, ty);
  assert.equal(placePot.ok, true);
  assert.equal(joined.world.state.fg[tileIndexIn(joined.world.state, tx, ty)], ITEM_IDS.SEED_POT);

  // Retired Farmablock Misc specimen ID (#950) cannot be placed even on a Seed Pot
  const tryMiscPlace = store.handlePlaceTile(
    joined.world,
    relogin.account,
    950,
    tx,
    ty
  );
  assert.equal(tryMiscPlace.ok, false);
  assert.match(tryMiscPlace.reason ?? '', /cannot be placed|unknown item|out of stock/i);

  // Fuel Cell Farmablock (#1200) is placeable beside the pot
  const placeBlock = store.handlePlaceTile(
    joined.world,
    relogin.account,
    ITEM_IDS.FUELCELL_T1_V1,
    tx + 1,
    ty
  );
  assert.equal(placeBlock.ok, true);

  store.leaveWorld(realmName, relogin.account.id, true);
});

test('Matteragen Engines: 5 tiers/intervals (-5%/lvl), LV1-5 Core Token upgrades, 20 world cap, single-yield latch & Claim UI collect', () => {
  assert.equal(getMatteragenIntervalMs(ITEM_IDS.MATTERAGEN_BOTANICAL), 10 * 60 * 1000);
  assert.equal(getMatteragenIntervalMs(ITEM_IDS.MATTERAGEN_GEOMINERAL), 30 * 60 * 1000);
  assert.equal(getMatteragenIntervalMs(ITEM_IDS.MATTERAGEN_LUMINESCENT), 60 * 60 * 1000);
  assert.equal(getMatteragenIntervalMs(ITEM_IDS.MATTERAGEN_ARCANE), 120 * 60 * 1000);
  assert.equal(getMatteragenIntervalMs(ITEM_IDS.MATTERAGEN_COSMIC), 300 * 60 * 1000);

  // Each upgrade reduces production time by 5% (Lv.5 = -20%)
  assert.equal(getEffectiveMatteragenIntervalMs(ITEM_IDS.MATTERAGEN_BOTANICAL, 1), 600_000);
  assert.equal(getEffectiveMatteragenIntervalMs(ITEM_IDS.MATTERAGEN_BOTANICAL, 2), 570_000);
  assert.equal(getEffectiveMatteragenIntervalMs(ITEM_IDS.MATTERAGEN_BOTANICAL, 5), 480_000);

  assert.equal(getMatteragenBranch(ITEM_IDS.MATTERAGEN_BOTANICAL), 'botanical');
  assert.equal(getMatteragenBranch(ITEM_IDS.MATTERAGEN_GEOMINERAL), 'geomineral');
  assert.equal(getMatteragenBranch(ITEM_IDS.MATTERAGEN_LUMINESCENT), 'luminescent');
  assert.equal(getMatteragenBranch(ITEM_IDS.MATTERAGEN_ARCANE), 'arcane');
  assert.equal(getMatteragenBranch(ITEM_IDS.MATTERAGEN_COSMIC), 'cosmic');
  assert.deepEqual(MATTERAGEN_UPGRADE_COSTS, { 1: 3, 2: 6, 3: 10, 4: 15 });

  const store = new AuthoritativeWorldStore();
  const suffix = Math.random().toString(36).slice(2, 8);
  const reg = store.registerAccount({
    email: `eng_${suffix}@example.com`,
    username: `Eng_${suffix}`,
    password: 'password123',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;

  const acct = reg.account;
  acct.gems = 10000;
  const realmName = `MGEN_${suffix.toUpperCase()}`;
  assert.equal(store.createOwnedWorld(acct, realmName).ok, true);
  const joined = store.joinWorld(acct, realmName);
  assert.equal(joined.ok, true);
  if (!joined.ok) return;

  const world = joined.world;
  const pState = world.players.get(acct.id)!;
  const baseTx = Math.max(4, world.state.spawnX - 10);
  const ty = world.state.spawnY;

  // Give mixed Matteragen Engines and place 20 across the floor
  store.addInventory(acct, ITEM_IDS.MATTERAGEN_BOTANICAL, 10);
  store.addInventory(acct, ITEM_IDS.MATTERAGEN_GEOMINERAL, 10);
  store.addInventory(acct, ITEM_IDS.MATTERAGEN_COSMIC, 2);

  for (let i = 0; i < 20; i++) {
    const rawTx = baseTx + i;
    const tx = rawTx >= world.state.spawnX ? rawTx + 1 : rawTx;
    world.state.fg[tileIndexIn(world.state, tx, ty)] = ITEM_IDS.AIR;
    world.state.fg[tileIndexIn(world.state, tx, ty + 1)] = ITEM_IDS.GP_DIRT;
    pState.x = (tx - 1) * TILE_SIZE;
    pState.y = (ty - 2) * TILE_SIZE;
    const typeId = i < 10 ? ITEM_IDS.MATTERAGEN_BOTANICAL : ITEM_IDS.MATTERAGEN_GEOMINERAL;
    const placed = store.handlePlaceTile(world, acct, typeId, tx, ty);
    assert.equal(placed.ok, true, `Failed placing engine #${i + 1}: ${placed.ok ? '' : placed.reason}`);
  }

  assert.equal(Object.keys(world.state.matteragenEngines ?? {}).length, 20);

  // 21st engine (even of a different tier) must be rejected by the 20-engine total cap
  const extraTx = baseTx + 22;
  world.state.fg[tileIndexIn(world.state, extraTx, ty)] = ITEM_IDS.AIR;
  world.state.fg[tileIndexIn(world.state, extraTx, ty + 1)] = ITEM_IDS.GP_DIRT;
  const blocked21 = canPlaceTile(
    world.state,
    { id: acct.id, x: (extraTx - 1) * TILE_SIZE, y: (ty - 2) * TILE_SIZE },
    ITEM_IDS.MATTERAGEN_COSMIC,
    extraTx,
    ty
  );
  assert.equal(blocked21.ok, false);
  assert.match(blocked21.reason ?? '', /20 Matteragen Engines/i);

  // Test upgrading one Botanical engine from LV 1 -> LV 5 using WorldCore Core Tokens
  world.state.coreTokens = 50;
  const firstKey = Object.keys(world.state.matteragenEngines!)[0];
  const targetEng = world.state.matteragenEngines![firstKey];
  for (let expectedLvl = 2; expectedLvl <= 5; expectedLvl++) {
    const up = store.upgradeMatteragenEngine(acct, realmName, targetEng.x, targetEng.y);
    assert.equal(up.ok, true);
    if (up.ok) assert.equal(up.level, expectedLvl);
  }
  const overUpgrade = store.upgradeMatteragenEngine(acct, realmName, targetEng.x, targetEng.y);
  assert.equal(overUpgrade.ok, false);

  // Single-yield synthesis latch (-20% time at Lv.5) + UI Claim collection
  const interval = getEffectiveMatteragenIntervalMs(targetEng.typeId, targetEng.level);
  const baseTime = Date.now();
  targetEng.lastHarvestMs = baseTime - interval - 1000;
  const tick1 = store.tickAllWorlds(baseTime);
  assert.ok(
    tick1.completedEngines.some((e) => e.tx === targetEng.x && e.ty === targetEng.y),
    'Engine must complete cycle once effective interval elapses'
  );
  assert.equal(targetEng.isReady, true);
  const firstDropsSnapshot = JSON.stringify(targetEng.storedDrops);
  assert.ok((targetEng.storedDrops?.length ?? 0) >= 1 && (targetEng.storedDrops?.length ?? 0) <= 4);

  // Verify tier-locked pool bounds & 1-4 total Fuel Cell units rolled individually through the Tier filter
  const pool = getMatteragenGenerationPool(targetEng.typeId);
  assert.equal(pool.length, 5, 'Each Matteragen tier must yield strictly from its 5 volume Fuel Cells');
  const totalYieldBlocks = (targetEng.storedDrops ?? []).reduce((sum, d) => sum + d.count, 0);
  assert.ok(totalYieldBlocks >= 1 && totalYieldBlocks <= 4, `Total yield ${totalYieldBlocks} must be 1..4`);
  for (const d of targetEng.storedDrops ?? []) {
    assert.ok(pool.some((spec) => spec.id === d.itemId), `Yielded item ${d.itemId} must be in Gen tier pool`);
  }

  // Subsequent ticks do NOT generate past the single yield until claimed
  const tick2 = store.tickAllWorlds(baseTime + interval * 3);
  assert.equal(
    tick2.completedEngines.some((e) => e.tx === targetEng.x && e.ty === targetEng.y),
    false
  );
  assert.equal(JSON.stringify(targetEng.storedDrops), firstDropsSnapshot);

  // Claim yield directly via Claim UI handler -> transfers items to Backpack & clears isReady
  const claimRes = store.claimMatteragenEngine(acct, realmName, targetEng.x, targetEng.y);
  assert.equal(claimRes.ok, true);
  assert.equal(targetEng.isReady, false);
  assert.deepEqual(targetEng.storedDrops, []);
  assert.equal(
    world.state.fg[tileIndexIn(world.state, targetEng.x, targetEng.y)],
    targetEng.typeId
  );

  // Ready engine can also be harvested directly by punching without breaking the engine block
  targetEng.lastHarvestMs = baseTime - interval * 2;
  store.tickAllWorlds(baseTime);
  assert.equal(targetEng.isReady, true);
  pState.x = targetEng.x * TILE_SIZE;
  pState.y = (targetEng.y - 1) * TILE_SIZE;
  store['lastPunchAt'].delete(acct.id);
  const readyPunch = store.handlePunchTile(world, acct, targetEng.x, targetEng.y);
  assert.equal(readyPunch.ok, true);
  assert.equal(targetEng.isReady, false);
  assert.equal(
    world.state.fg[tileIndexIn(world.state, targetEng.x, targetEng.y)],
    targetEng.typeId
  );

  store.leaveWorld(realmName, acct.id, true);
});
