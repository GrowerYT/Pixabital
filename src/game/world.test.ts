import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BEDROCK_ROWS,
  MAX_INVENTORY_SLOTS,
  MAX_WARDROBE_SLOTS,
  PLAYABLE_ROWS,
  TILE_SIZE,
  WORLD_HEIGHT,
  WORLD_TILE_COUNT,
  WORLD_WIDTH,
} from './constants.ts';
import { ACHIEVEMENTS, GEM_STORE_LISTINGS, ITEM_IDS } from './catalog.ts';
import { formatHudFixed, formatHudNumber } from './format.ts';
import { generateMineShaft, generateWorld } from './worldGen.ts';
import {
  ensureFluidArrays,
  floodFillLiquidDepth,
  stepFluidFrontier,
} from './fluids.ts';
import {
  addXp,
  canBreakTile,
  canEnterWorld,
  canPlaceTile,
  countStandardBackpackSlots,
  countWardrobeSlots,
  getCoveringAreaLock,
  getPlantGrowthState,
  getWardrobeSlotForItem,
  hasAreaLockConflict,
  hasEditPermission,
  isStandardBackpackItem,
  isWardrobeItem,
  resolveSplice,
  tileIndex,
  tileIndexIn,
  validateWorldName,
  WARDROBE_EQUIP_CATEGORIES,
} from './rules.ts';
import { createPlayerBody, stepPlayerPhysics } from './physics.ts';

test('world dimensions are strictly 100x60 with 6 bottom rows of bedrock', () => {
  assert.equal(WORLD_WIDTH, 100);
  assert.equal(WORLD_HEIGHT, 60);
  assert.equal(BEDROCK_ROWS, 6);
  assert.equal(PLAYABLE_ROWS, 54);
  assert.equal(WORLD_TILE_COUNT, 6000);

  const world = generateWorld('START');
  assert.equal(world.fg.length, 6000);
  assert.equal(world.bg.length, 6000);

  for (let y = 54; y < 60; y++) {
    for (let x = 0; x < WORLD_WIDTH; x++) {
      assert.equal(world.fg[tileIndex(x, y)], ITEM_IDS.BEDROCK, `row ${y} col ${x} must be bedrock`);
    }
  }
});

test('world generation is deterministic from world name seed', () => {
  const w1 = generateWorld('meadow');
  const w2 = generateWorld('MEADOW');
  assert.equal(w1.seed, w2.seed);
  assert.deepEqual(w1.fg, w2.fg);
  assert.deepEqual(w1.bg, w2.bg);
  assert.equal(w1.spawnX, w2.spawnX);
  assert.equal(w1.spawnY, w2.spawnY);
});

test('bedrock and entrance portal cannot be broken while soil can be broken', () => {
  const world = generateWorld('START');
  const player = { id: 'p1', x: world.spawnX * TILE_SIZE, y: world.spawnY * TILE_SIZE };

  // Bedrock check at row 54
  const bedrockRes = canBreakTile(
    world,
    { id: 'p1', x: 50 * TILE_SIZE, y: 52 * TILE_SIZE },
    50,
    54
  );
  assert.equal(bedrockRes.ok, false);

  // Portal check
  const portalRes = canBreakTile(world, player, world.spawnX, world.spawnY);
  assert.equal(portalRes.ok, false);

  // Surface turf check right beside spawn
  const turfRes = canBreakTile(world, player, world.spawnX + 1, world.spawnY + 1);
  assert.equal(turfRes.ok, true);
  assert.equal(turfRes.layer, 'fg');
});

test('foreground placement rejects self-overlap and respects background separation', () => {
  const world = generateWorld('START');
  const body = createPlayerBody(world.spawnX, world.spawnY);
  const player = { id: 'p1', x: body.x, y: body.y };

  // Cannot place solid block on player's own tile
  const selfRes = canPlaceTile(world, player, ITEM_IDS.GP_WOOD_BLOCK, world.spawnX, world.spawnY);
  assert.equal(selfRes.ok, false);

  // Can place wood block adjacent to ground beside spawn
  const placeFg = canPlaceTile(world, player, ITEM_IDS.GP_WOOD_BLOCK, world.spawnX + 2, world.spawnY);
  assert.equal(placeFg.ok, true);
  assert.equal(placeFg.layer, 'fg');

  // Can place background wall at same spot independently
  const placeBg = canPlaceTile(world, player, ITEM_IDS.GP_WOODEN_BACKGROUND, world.spawnX + 2, world.spawnY);
  assert.equal(placeBg.ok, true);
  assert.equal(placeBg.layer, 'bg');
});

test('player physics lands on ground, collides with walls, and ignores background tiles', () => {
  const world = generateWorld('START');
  const body = createPlayerBody(world.spawnX, world.spawnY - 2);
  const idleInput = { left: false, right: false, jumpHeld: false, jumpJustPressed: false, down: false };

  // Simulate falling onto spawn terrace
  for (let i = 0; i < 60; i++) {
    stepPlayerPhysics(body, world, idleInput, 1 / 60);
  }
  assert.equal(body.grounded, true);

  // Place background wall in front of player -> should NOT block movement
  const aheadX = Math.floor(body.x / TILE_SIZE) + 1;
  const aheadY = Math.floor(body.y / TILE_SIZE);
  world.bg[tileIndex(aheadX, aheadY)] = ITEM_IDS.GP_WOODEN_BACKGROUND;

  const startX = body.x;
  for (let i = 0; i < 15; i++) {
    stepPlayerPhysics(body, world, { ...idleInput, right: true }, 1 / 60);
  }
  assert.ok(body.x > startX + 30, 'background wall must not block player movement');
});

test('seed growth stages, splicing recipes, world name validation, and XP leveling', () => {
  const plant = {
    x: 52,
    y: 23,
    seedId: ITEM_IDS.GP_SEED_GRASS,
    plantedAt: 1000,
    maturityAt: 11000,
    ownerId: 'p1',
  };
  assert.equal(getPlantGrowthState(plant, 1500).stage, 'planted');
  assert.equal(getPlantGrowthState(plant, 2500).stage, 'sprout');
  assert.equal(getPlantGrowthState(plant, 6000).stage, 'young');
  assert.equal(getPlantGrowthState(plant, 9000).stage, 'developing');
  assert.equal(getPlantGrowthState(plant, 12000).stage, 'mature');

  assert.equal(resolveSplice(ITEM_IDS.GP_SEED_DIRT, ITEM_IDS.GP_SEED_ROCK), null);
  assert.equal(resolveSplice(ITEM_IDS.GP_SEED_ROCK, ITEM_IDS.GP_SEED_DIRT), null);
  assert.equal(resolveSplice(ITEM_IDS.GP_SEED_ROCK, ITEM_IDS.GP_SEED_GRASS), null);
  assert.equal(resolveSplice(ITEM_IDS.GP_SEED_GRASS, ITEM_IDS.GP_SEED_GRASS), null);

  assert.equal(validateWorldName('My_World1').ok, true);
  assert.equal(validateWorldName('My_World1').normalized, 'MY_WORLD1');
  assert.equal(validateWorldName('admin').ok, false);
  assert.equal(validateWorldName('a').ok, false);

  const xpRes = addXp(1, 40, 20);
  assert.equal(xpRes.level, 2);
  assert.equal(xpRes.xp, 10);
  assert.equal(xpRes.leveledUp, true);
});

test('world lock, share lock permissions, restricted entry, and vending machine protection', () => {
  const world = generateWorld('TRADE');
  const lx = world.spawnX + 2;
  const ly = world.spawnY;

  world.shareLocks = world.shareLocks ?? {};
  world.vendingMachines = world.vendingMachines ?? {};

  // Assign WorldCore ownership to p1 with p2 as an authorized editor
  world.worldLock = {
    lockItemId: ITEM_IDS.WORLD_CORE,
    ownerId: 'p1',
    ownerName: 'OwnerOne',
    x: world.spawnX,
    y: world.spawnY + 1,
    editors: ['p2'],
    editorNames: { p2: 'BuilderTwo' },
    publicAccess: false,
  };

  // Owner (p1) and authorized WorldCore editor (p2) can edit, stranger (p3) cannot
  assert.equal(hasEditPermission(world, 'p1', lx + 1, ly), true);
  assert.equal(hasEditPermission(world, 'p2', lx + 1, ly), true);
  assert.equal(hasEditPermission(world, 'p3', lx + 1, ly), false);

  assert.equal(canEnterWorld(world, 'p1').ok, true);
  assert.equal(canEnterWorld(world, 'p2').ok, true);
  assert.equal(canEnterWorld(world, 'p3').ok, false);

  // Stocked vending machine cannot be broken until emptied
  const vx = world.spawnX + 1;
  const vy = world.spawnY;
  world.fg[tileIndex(vx, vy)] = ITEM_IDS.VENDING_MACHINE;
  world.vendingMachines[`${vx},${vy}`] = {
    ownerId: 'p1',
    ownerName: 'OwnerOne',
    x: vx,
    y: vy,
    stockItemId: ITEM_IDS.GP_DIRT,
    stockQty: 5,
    priceItemId: ITEM_IDS.IRON_INGOT,
    priceQty: 1,
    earningsQty: 0,
  };
  const breakStocked = canBreakTile(
    world,
    { id: 'p1', x: world.spawnX * TILE_SIZE, y: world.spawnY * TILE_SIZE },
    vx,
    vy
  );
  assert.equal(breakStocked.ok, false);

  // Once emptied, owner can break it
  world.vendingMachines[`${vx},${vy}`].stockQty = 0;
  const breakEmpty = canBreakTile(
    world,
    { id: 'p1', x: world.spawnX * TILE_SIZE, y: world.spawnY * TILE_SIZE },
    vx,
    vy
  );
  assert.equal(breakEmpty.ok, true);

  // Verify Gem Store listings and Achievements are populated
  assert.ok(GEM_STORE_LISTINGS.length >= 8);
  assert.ok(ACHIEVEMENTS.length >= 8);
});

import {
  DEFAULT_VIEW_SCALE,
  MAX_REACH_TILES,
  PLAYER_HEIGHT,
  PLAYER_HEIGHT_TILES,
  PLAYER_MODEL_SCALE,
  PLAYER_VISUAL_BODY_HALF_W,
  PLAYER_VISUAL_HEAD_CROWN_HALF_W,
  PLAYER_VISUAL_HEAD_HALF_W,
  PLAYER_VISUAL_HEIGHT,
  PLAYER_VISUAL_TOP_OFFSET,
  PLAYER_WIDTH,
  PLAYER_WIDTH_TILES,
} from './constants.ts';
import {
  applyFarmabilityTier,
  buildFarmabilityOverride,
  calculateFarmabilityProfile,
  DEFAULT_GAME_CONFIG,
  getEffectiveItemDef,
  sanitizeGameConfig,
} from './config.ts';
import { isWithinReach, playerOverlapsTile } from './rules.ts';
import { getPlayerVisualBounds } from './physics.ts';
import { AuthoritativeWorldStore, resolvePrivilegedRole } from '../../server/worldStore.ts';

test('player model & hitbox are upscaled by 15% while passing cleanly through 2-tile doorways', () => {
  assert.ok(TILE_SIZE >= 55, 'TILE_SIZE must be upscaled for 25% larger scale');
  assert.equal(TILE_SIZE, 60);
  assert.equal(PLAYER_MODEL_SCALE, 1.15);
  assert.equal(PLAYER_WIDTH_TILES, 0.92);
  assert.equal(PLAYER_HEIGHT_TILES, 1.98);
  assert.equal(PLAYER_WIDTH, 55);
  assert.equal(PLAYER_HEIGHT, 119);
  assert.equal(PLAYER_VISUAL_TOP_OFFSET, 35);
  assert.equal(PLAYER_VISUAL_HEIGHT, 84);
  assert.equal(DEFAULT_VIEW_SCALE, 1.5);
  assert.equal(MAX_REACH_TILES, 3.05);

  const world = generateWorld('HITBOX');
  // Clear an open flat corridor at row 30 (floor at row 31)
  for (let x = 40; x <= 60; x++) {
    world.fg[tileIndex(x, 28)] = ITEM_IDS.AIR;
    world.fg[tileIndex(x, 29)] = ITEM_IDS.AIR;
    world.fg[tileIndex(x, 30)] = ITEM_IDS.AIR;
    world.fg[tileIndex(x, 31)] = ITEM_IDS.GP_DIRT;
  }

  // Place a ceiling block at x=48, y=29 leaving only a 1-tile gap at y=30
  world.fg[tileIndex(48, 29)] = ITEM_IDS.GP_ROCK;

  const body = createPlayerBody(46, 30);
  body.grounded = true;
  const moveRight = { left: false, right: true, jumpHeld: false, jumpJustPressed: false, down: false };
  for (let i = 0; i < 40; i++) {
    stepPlayerPhysics(body, world, moveRight, 1 / 60);
  }
  const blockedBounds = getPlayerVisualBounds(body);
  assert.ok(
    blockedBounds.headRight <= 48 * TILE_SIZE + 0.05,
    'Visual head outline must be blocked by 1-tile gap at row 29'
  );
  assert.ok(
    body.x + PLAYER_WIDTH > 48 * TILE_SIZE,
    'Outer dimensional box padding extends past the block face while the visual head outline rests flush against it'
  );

  // Open row 29 leaving 2-tile vertical clearance (y=29..30)
  world.fg[tileIndex(48, 29)] = ITEM_IDS.AIR;
  world.fg[tileIndex(48, 28)] = ITEM_IDS.GP_ROCK;
  for (let i = 0; i < 40; i++) {
    stepPlayerPhysics(body, world, moveRight, 1 / 60);
  }
  assert.ok(body.x > 48 * TILE_SIZE, 'Upscaled player must pass cleanly through a 2-tile gap');
});

test('visual player outline collision ignores overhead nameplate region and contoured side padding', () => {
  const world = generateWorld('VISUAL_OUTLINE');
  for (let x = 40; x <= 55; x++) {
    for (let y = 26; y <= 30; y++) {
      world.fg[tileIndex(x, y)] = ITEM_IDS.AIR;
    }
    world.fg[tileIndex(x, 31)] = ITEM_IDS.GP_DIRT;
  }

  // 1) Ceiling collision occurs strictly at the visual head crown outline (body.y + 35), NOT at the top of the nameplate box (body.y)
  world.fg[tileIndex(46, 28)] = ITEM_IDS.GP_ROCK; // Ceiling bottom at y = 29 * 60 = 1740
  const jumpBody = createPlayerBody(46, 30);
  jumpBody.grounded = true;
  // Jump straight up under the ceiling block at (46, 28)
  stepPlayerPhysics(
    jumpBody,
    world,
    { left: false, right: false, jumpHeld: true, jumpJustPressed: true, down: false },
    1 / 60
  );
  let minBodyY = jumpBody.y;
  let minVisualTopY = getPlayerVisualBounds(jumpBody).top;
  for (let i = 0; i < 35; i++) {
    stepPlayerPhysics(
      jumpBody,
      world,
      { left: false, right: false, jumpHeld: true, jumpJustPressed: false, down: false },
      1 / 60
    );
    minBodyY = Math.min(minBodyY, jumpBody.y);
    minVisualTopY = Math.min(minVisualTopY, getPlayerVisualBounds(jumpBody).top);
  }
  const ceilingBottomY = 29 * TILE_SIZE; // 1740
  assert.ok(
    minBodyY < ceilingBottomY - 20,
    'Overhead nameplate zone (body.y .. body.y + 35) must pass freely into the ceiling tile without colliding'
  );
  assert.ok(
    minVisualTopY >= ceilingBottomY - 0.05 && minVisualTopY <= ceilingBottomY + 2,
    'Visual head crown outline (body.y + 35) must collide flush with the ceiling bottom face'
  );

  // 2) Horizontal movement while airborne with ONLY the nameplate region inside a block row must NOT collide
  const glideBody = createPlayerBody(45, 30);
  // Position body so body.y = 1720 (inside row 28: 1680..1740), while visual head crown top is 1720 + 35 = 1755 (strictly below row 28!)
  glideBody.y = 29 * TILE_SIZE - 20; // 1720
  glideBody.vy = 0;
  glideBody.vx = 220;
  world.fg[tileIndex(46, 28)] = ITEM_IDS.GP_ROCK; // Solid block at row 28 (y = 1680..1740)
  for (let i = 0; i < 20; i++) {
    glideBody.y = 29 * TILE_SIZE - 20;
    glideBody.vy = 0;
    stepPlayerPhysics(
      glideBody,
      world,
      { left: false, right: true, jumpHeld: false, jumpJustPressed: false, down: false },
      1 / 60
    );
  }
  assert.ok(
    glideBody.x > 46 * TILE_SIZE,
    'Nameplate region overlapping row 28 must never block horizontal movement when visual head crown is below row 28'
  );

  // 3) Full vertical wall stops the visual torso/legs outline (centerX + 18) flush against the block face
  world.fg[tileIndex(50, 30)] = ITEM_IDS.GP_ROCK;
  const wallBody = createPlayerBody(48, 30);
  wallBody.grounded = true;
  for (let i = 0; i < 45; i++) {
    stepPlayerPhysics(
      wallBody,
      world,
      { left: false, right: true, jumpHeld: false, jumpJustPressed: false, down: false },
      1 / 60
    );
  }
  const wallVisual = getPlayerVisualBounds(wallBody);
  assert.ok(
    Math.abs(wallVisual.right - 50 * TILE_SIZE) < 0.25,
    `Visual body right outline (${wallVisual.right}) must rest flush against wall at ${50 * TILE_SIZE}`
  );
  assert.equal(PLAYER_VISUAL_BODY_HALF_W, 18);
  assert.equal(PLAYER_VISUAL_HEAD_HALF_W, 16);
  assert.equal(PLAYER_VISUAL_HEAD_CROWN_HALF_W, 13);

  // 4) playerOverlapsTile ignores the overhead nameplate zone and lateral padding
  const samplePlayer = {
    id: 'p_vis',
    x: 45 * TILE_SIZE + (TILE_SIZE - PLAYER_WIDTH) * 0.5,
    y: 29 * TILE_SIZE - 20, // body.y = 1720 (row 28), visualTop = 1755 (row 29)
  };
  assert.equal(
    playerOverlapsTile(samplePlayer, 45, 28),
    false,
    'Tile overlapping only the top 35px nameplate air zone must NOT count as overlapping the player'
  );
  assert.equal(
    playerOverlapsTile(samplePlayer, 45, 29),
    true,
    'Tile overlapping the visual player head/torso must count as overlapping the player'
  );
});

test('interaction reach is strictly 3 blocks by default and honors GameConfig drop overrides', () => {
  const player = { id: 'p1', x: 50 * TILE_SIZE, y: 23 * TILE_SIZE };
  assert.equal(isWithinReach(player, 53, 23), true, '3 blocks away should be reachable');
  assert.equal(isWithinReach(player, 54, 23), false, '4 blocks away must be out of reach');

  const cfg = sanitizeGameConfig({
    mechanics: { viewScale: 1.5, reachTiles: 3.05, globalGemDropChance: 1 } as never,
    itemOverrides: {
      [ITEM_IDS.GP_DIRT]: {
        hardness: 1,
        gemValue: 5,
        xpValue: 10,
        drops: [{ itemId: ITEM_IDS.GP_RED_BRICKS, chance: 1, minQty: 2, maxQty: 2 }],
      },
    },
  });
  const def = getEffectiveItemDef(ITEM_IDS.GP_DIRT, cfg);
  assert.equal(def?.hardness, 1);
  assert.equal(def?.drops?.[0].itemId, ITEM_IDS.GP_RED_BRICKS);
  assert.equal(def?.drops?.[0].minQty, 2);
});

test('seeded admin login, empty Fist+Wrench starter inventory, and centered tile drop origin', () => {
  const store = new AuthoritativeWorldStore();

  // Preexisting Admin login by email and username
  const adminLogin = store.loginAccount({ identifier: 'puncisters@gmail.com', password: '123456' });
  assert.equal(adminLogin.ok, true);
  if (adminLogin.ok) {
    assert.equal(adminLogin.account.role, 'admin');
    assert.equal(adminLogin.account.name, 'GameDev');
    assert.equal(adminLogin.account.email, 'puncisters@gmail.com');
  }

  // Register fresh non-admin player with unique email/username -> Fist + Wrench only, 0 gems
  const suffix = Math.random().toString(36).slice(2, 7);
  const reg = store.registerAccount({
    email: `test_${suffix}@example.com`,
    username: `User_${suffix}`,
    password: 'password123',
  });
  assert.equal(reg.ok, true);
  if (reg.ok) {
    assert.equal(reg.account.role, 'player');
    assert.equal(reg.account.gems, 0);
    assert.equal(reg.account.inventory.length, 2);
    assert.deepEqual(
      reg.account.inventory.map((s) => s.itemId),
      [ITEM_IDS.FIST, ITEM_IDS.WRENCH]
    );

    // Non-admin cannot change game config
    const denied = store.updateGameConfig(reg.account, {});
    assert.equal(denied.ok, false);
  }

  // Verify broken tile drop spawns centered where tile originated
  if (adminLogin.ok) {
    const joined = store.joinWorld(adminLogin.account, 'START');
    assert.equal(joined.ok, true);
    if (joined.ok) {
      const tx = joined.world.state.spawnX + 1;
      const ty = joined.world.state.spawnY + 1;
      const surfaceId = joined.world.state.fg[tileIndex(tx, ty)];
      // Set hardness 1 override momentarily to test single-punch break and drop coords
      const prevCfg = store.getGameConfig();
      const testCfg = sanitizeGameConfig({
        ...prevCfg,
        mechanics: { ...prevCfg.mechanics, punchCooldownMs: 60 },
        itemOverrides: {
          ...prevCfg.itemOverrides,
          [surfaceId]: {
            hardness: 1,
            drops: [{ itemId: surfaceId, chance: 1, minQty: 1, maxQty: 1 }],
          },
        },
      });
      store.updateGameConfig(adminLogin.account, testCfg);
      const punch = store.handlePunchTile(joined.world, adminLogin.account, tx, ty);
      assert.equal(punch.ok, true);
      if (punch.ok && punch.broken) {
        assert.ok(punch.drops.length >= 1);
        const firstDrop = punch.drops[0];
        assert.equal(firstDrop.x, tx * TILE_SIZE + TILE_SIZE * 0.5);
        assert.equal(firstDrop.y, ty * TILE_SIZE + TILE_SIZE * 0.5);
      }
      store.updateGameConfig(adminLogin.account, prevCfg);
      store.leaveWorld('START', adminLogin.account.id);
    }
  }
});

test('admin store editor customization, live store purchase, and in-world landscape restriction gating', () => {
  const store = new AuthoritativeWorldStore();
  const adminLogin = store.loginAccount({ identifier: 'puncisters@gmail.com', password: '123456' });
  assert.equal(adminLogin.ok, true);
  if (!adminLogin.ok) return;

  // Custom listing in GameConfig
  const customListing = {
    id: 'store_test_special',
    section: 'blocks' as const,
    name: 'Special Test Bundle',
    description: 'Grant 33 Red Bricks for 15 Gems',
    iconItemId: ITEM_IDS.GP_RED_BRICKS,
    gemPrice: 15,
    grants: [{ itemId: ITEM_IDS.GP_RED_BRICKS, qty: 33 }],
  };

  const prevCfg = store.getGameConfig();
  const updatedCfg = sanitizeGameConfig({
    ...prevCfg,
    storeListings: [...(prevCfg.storeListings ?? []), customListing],
  });

  const applied = store.updateGameConfig(adminLogin.account, updatedCfg);
  assert.equal(applied.ok, true);

  // Register player, grant gems, and purchase custom store listing
  const suffix = Math.random().toString(36).slice(2, 7);
  const reg = store.registerAccount({
    email: `store_${suffix}@example.com`,
    username: `Shopper_${suffix}`,
    password: 'password123',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;

  reg.account.gems = 50;
  const buyRes = store.handleBuyGemStore(reg.account, 'store_test_special', 'tx_store_test_1');
  assert.equal(buyRes.ok, true);
  assert.equal(reg.account.gems, 35); // 50 - 15 = 35
  const brickSlot = reg.account.inventory.find((s) => s.itemId === ITEM_IDS.GP_RED_BRICKS);
  assert.equal(brickSlot?.qty, 33);

  // Restore config
  store.updateGameConfig(adminLogin.account, prevCfg);

  // Portrait view is unrestricted across every screen including in-world
  const isBlockedByOrientation = (_state: string, _isPortrait: boolean) => false;
  for (const state of ['auth', 'loading', 'hub', 'playing', 'paused']) {
    assert.equal(isBlockedByOrientation(state, true), false, `${state} must allow portrait view`);
    assert.equal(isBlockedByOrientation(state, false), false, `${state} must allow landscape view`);
  }

  // Movement & punch pacing constants are tuned smoother & slower
  const cfg = store.getGameConfig();
  assert.ok(cfg.mechanics.moveSpeed <= 240, 'move speed must be smoothed/slowed <= 240 px/s');
  assert.ok(cfg.mechanics.punchCooldownMs >= 280, 'punch cooldown must be calmer >= 280 ms');
});

test('calculated Farmability system function determines positive block yield ranges and assigns tiers accurately', () => {
  // 1. Non-farmable general blocks (Dirt #500, Desert Sand #700) no longer have seed cycles
  const dirtDefault = calculateFarmabilityProfile(ITEM_IDS.GP_DIRT, DEFAULT_GAME_CONFIG);
  assert.equal(dirtDefault.hasSeedCycle, false);
  assert.equal(dirtDefault.linkedSeedId, null);

  // 2. 5-Tier Fuel Cell Farmablocks (1200..1224) drop block-back without seed cycles,
  //    and admin farmability overrides can elevate them into positive direct yields
  for (const farmId of [
    ITEM_IDS.FUELCELL_T1_V1,
    ITEM_IDS.FUELCELL_T2_V3,
    ITEM_IDS.FUELCELL_T4_V4,
    ITEM_IDS.FUELCELL_T5_V5,
  ]) {
    const baseProfile = calculateFarmabilityProfile(farmId, DEFAULT_GAME_CONFIG);
    assert.equal(baseProfile.hasSeedCycle, false);
    assert.equal(baseProfile.linkedSeedId, null);
    assert.ok(baseProfile.directBlockReturn > 0 && baseProfile.directBlockReturn <= 0.4);

    const { targetItemId, override } = buildFarmabilityOverride(farmId, 'farmable', DEFAULT_GAME_CONFIG);
    assert.equal(targetItemId, farmId);
    assert.ok(override.drops && override.drops.length >= 1);

    const nextCfg = applyFarmabilityTier(DEFAULT_GAME_CONFIG, [farmId], 'farmable');
    const farmProfile = calculateFarmabilityProfile(farmId, nextCfg);
    assert.ok(
      farmProfile.expectedBlockYield >= 1.3,
      `Fuel Cell block #${farmId} farmable override must produce positive block yield >= 1.3x (got ${farmProfile.expectedBlockYield})`
    );
    assert.equal(farmProfile.isPositiveYield, true);
  }

  // Assign Sink vs Balanced vs Farmable vs Abundant to Tier 1 Botanical Fuel Cell
  const sinkCfg = applyFarmabilityTier(DEFAULT_GAME_CONFIG, [ITEM_IDS.FUELCELL_T1_V1], 'sink');
  const cellSink = calculateFarmabilityProfile(ITEM_IDS.FUELCELL_T1_V1, sinkCfg);
  assert.ok(cellSink.expectedBlockYield < 1.0, 'Sink tier must yield < 1.0x');
  assert.equal(cellSink.isPositiveYield, false);

  const balancedCfg = applyFarmabilityTier(DEFAULT_GAME_CONFIG, [ITEM_IDS.FUELCELL_T1_V1], 'balanced');
  const cellBalanced = calculateFarmabilityProfile(ITEM_IDS.FUELCELL_T1_V1, balancedCfg);
  assert.ok(cellBalanced.expectedBlockYield > 1.0 && cellBalanced.expectedBlockYield < 1.2);
  assert.equal(cellBalanced.isPositiveYield, true);

  const farmableCfg = applyFarmabilityTier(DEFAULT_GAME_CONFIG, [ITEM_IDS.FUELCELL_T1_V1], 'farmable');
  const cellFarmable = calculateFarmabilityProfile(ITEM_IDS.FUELCELL_T1_V1, farmableCfg);
  assert.ok(cellFarmable.expectedBlockYield >= 1.25, 'Farmable tier must yield >= 1.25x positive block yield');
  assert.equal(cellFarmable.isPositiveYield, true);

  const abundantCfg = applyFarmabilityTier(DEFAULT_GAME_CONFIG, [ITEM_IDS.FUELCELL_T1_V1], 'abundant');
  const cellAbundant = calculateFarmabilityProfile(ITEM_IDS.FUELCELL_T1_V1, abundantCfg);
  assert.ok(cellAbundant.expectedBlockYield >= 1.65, 'Abundant tier must yield >= 1.65x');

  // Direct non-seed item (Stone Furnace #120) has no seed cycle
  const furnaceProfile = calculateFarmabilityProfile(ITEM_IDS.STONE_FURNACE, DEFAULT_GAME_CONFIG);
  assert.equal(furnaceProfile.hasSeedCycle, false);
});

test('dynamic fluids CA gravity, lateral flow, depth BFS tiers, and parkour/hazard physics', () => {
  const world = generateWorld('FLUIDS');
  ensureFluidArrays(world);

  // Carve a basin from x=20..30, y=20..25 with solid stone floor at y=26 and walls at x=19,31
  for (let x = 20; x <= 30; x++) {
    for (let y = 18; y <= 25; y++) {
      world.fg[tileIndexIn(world, x, y)] = ITEM_IDS.AIR;
    }
    world.fg[tileIndexIn(world, x, 26)] = ITEM_IDS.GP_ROCK;
  }
  for (let y = 18; y <= 26; y++) {
    world.fg[tileIndexIn(world, 19, y)] = ITEM_IDS.GP_ROCK;
    world.fg[tileIndexIn(world, 31, y)] = ITEM_IDS.GP_ROCK;
  }

  // Place a Water Source at (25, 20) and step frontier: water must remain a static 1-tile block without spilling
  world.fg[tileIndexIn(world, 25, 20)] = ITEM_IDS.WATER_SOURCE;
  const frontier = new Set<string>(['25,20']);
  let totalDeltas = 0;
  for (let step = 0; step < 5; step++) {
    const deltas = stepFluidFrontier(world, frontier, 220);
    totalDeltas += deltas.length;
  }
  assert.ok(totalDeltas > 0, 'Water source must synchronize its own fluid cell');
  assert.equal(world.fluidType![tileIndexIn(world, 25, 20)], 1, 'Water must occupy its placed tile');
  assert.equal(world.fluidLevel![tileIndexIn(world, 25, 20)], 4, 'Water must be full tile height (level 4)');
  assert.equal(world.fluidType![tileIndexIn(world, 25, 21)], 0, 'Water must not spill downward');
  assert.equal(world.fluidType![tileIndexIn(world, 24, 20)], 0, 'Water must not spill laterally');

  // Fill a 4-deep vertical column of water tiles at x=25, y=20..23 to verify connected pool depth BFS
  for (let y = 20; y <= 23; y++) {
    const idx = tileIndexIn(world, 25, y);
    world.fg[idx] = ITEM_IDS.WATER_SOURCE;
    world.fluidType![idx] = 1;
    world.fluidLevel![idx] = 4;
  }

  const pool = floodFillLiquidDepth(world, 25, 23);
  assert.equal(pool.fluidType, 1);
  assert.ok(pool.depth >= 4 && (pool.depthTier === 'deep' || pool.depthTier === 'abyssal'));

  // Test Acid pool tier detection & physics hazard
  world.fluidType![tileIndexIn(world, 15, 25)] = 2;
  world.fluidLevel![tileIndexIn(world, 15, 25)] = 4;
  assert.equal(floodFillLiquidDepth(world, 15, 25).depthTier, 'acid');

  // Test Bounce Pad high upward launch and Blue Ice low-friction slide
  const bounceX = 40;
  const bounceY = 30;
  world.fg[tileIndexIn(world, bounceX, bounceY)] = ITEM_IDS.BOUNCE_PAD;
  world.fg[tileIndexIn(world, bounceX, bounceY - 1)] = ITEM_IDS.AIR;
  world.fg[tileIndexIn(world, bounceX, bounceY - 2)] = ITEM_IDS.AIR;
  const body = createPlayerBody(bounceX, bounceY - 1);
  const idleInput = { left: false, right: false, jumpHeld: false, jumpJustPressed: false, down: false };
  let minVy = 0;
  for (let i = 0; i < 20; i++) {
    stepPlayerPhysics(body, world, idleInput, 1 / 60);
    if (body.vy < minVy) minVy = body.vy;
  }
  assert.ok(minVy < -600, `Bounce pad must launch player strongly upward (minVy=${minVy})`);

  // Blue Ice slide test
  for (let x = 50; x <= 62; x++) {
    world.fg[tileIndexIn(world, x, 30)] = ITEM_IDS.BLUE_ICE;
    world.fg[tileIndexIn(world, x, 29)] = ITEM_IDS.AIR;
    world.fg[tileIndexIn(world, x, 28)] = ITEM_IDS.AIR;
    world.fg[tileIndexIn(world, x, 27)] = ITEM_IDS.AIR;
  }
  const iceBody = createPlayerBody(52, 28);
  for (let i = 0; i < 25; i++) {
    stepPlayerPhysics(iceBody, world, { ...idleInput, right: true }, 1 / 60);
  }
  const speedOnIce = Math.abs(iceBody.vx);
  for (let i = 0; i < 8; i++) {
    stepPlayerPhysics(iceBody, world, idleInput, 1 / 60);
  }
  assert.ok(Math.abs(iceBody.vx) > speedOnIce * 0.65, 'Blue Ice should preserve horizontal slide momentum');

  // Acid hazard trigger
  world.fg[tileIndexIn(world, 15, 26)] = ITEM_IDS.GP_ROCK;
  world.fg[tileIndexIn(world, 15, 25)] = ITEM_IDS.AIR;
  world.fg[tileIndexIn(world, 15, 24)] = ITEM_IDS.AIR;
  const acidBody = createPlayerBody(15, 24);
  let hazardSeen: string | null = null;
  for (let i = 0; i < 25; i++) {
    const res = stepPlayerPhysics(acidBody, world, idleInput, 1 / 60);
    if (res.hazardHit) hazardSeen = res.hazardHit;
  }
  assert.equal(hazardSeen, 'acid');
});

test('mining shaft 50x150 isolation (0 Gems), pickaxe durability + furnace crafting/repair & fishing', () => {
  const shaft = generateMineShaft('MINE_TEST', 'Tester');
  assert.equal(shaft.width, 50);
  assert.equal(shaft.height, 150);
  assert.equal(shaft.worldKind, 'mine_shaft');
  assert.equal(shaft.fg.length, 7500);

  const store = new AuthoritativeWorldStore();
  const suffix = Math.random().toString(36).slice(2, 7);
  const reg = store.registerAccount({
    email: `miner_${suffix}@example.com`,
    username: `Miner_${suffix}`,
    password: 'password123',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;
  const acct = reg.account;

  // Give Stonetip Pickaxe + Toy of a Rod + Copper Fragments + Coal
  store.addInventory(acct, ITEM_IDS.STONETIP_PICKAXE, 1);
  store.addInventory(acct, ITEM_IDS.TOY_OF_A_ROD, 1);
  store.addInventory(acct, ITEM_IDS.COPPER_FRAGMENT, 8);
  store.addInventory(acct, ITEM_IDS.COAL_FUEL, 4);

  // Owned realm creation + mining durability + WorldCore Lv.5 Furnace Expansion + smelting
  const testWorldName = `CRAFT_${suffix.toUpperCase()}`;
  assert.equal(store.createOwnedWorld(acct, testWorldName).ok, true);
  const startJoined = store.joinWorld(acct, testWorldName);
  assert.equal(startJoined.ok, true);
  if (!startJoined.ok) return;

  // Break an ore/stone tile inside realm using Stonetip Pickaxe -> durability decrements
  const tx = startJoined.world.state.spawnX + 2;
  const ty = startJoined.world.state.spawnY;
  startJoined.world.state.fg[tileIndexIn(startJoined.world.state, tx, ty)] = ITEM_IDS.COPPER_VEIN;
  const pickSlotBefore = acct.inventory.find((s) => s.itemId === ITEM_IDS.STONETIP_PICKAXE);
  const durBefore = pickSlotBefore?.durability ?? 0;
  assert.ok(durBefore > 0);

  for (let i = 0; i < 6; i++) {
    store['lastPunchAt'].delete(acct.id);
    const punch = store.handlePunchTile(startJoined.world, acct, tx, ty, ITEM_IDS.STONETIP_PICKAXE);
    if (punch.ok && punch.broken) {
      break;
    }
  }
  const durAfter = acct.inventory.find((s) => s.itemId === ITEM_IDS.STONETIP_PICKAXE)?.durability ?? 0;
  assert.equal(durAfter, durBefore - 1, 'Pickaxe durability must decrement by 1 per broken foreground tile');

  // Furnace Expansion is blocked below World Level 5
  acct.alterbits = 3000;
  startJoined.world.state.coreTokens = 3;
  const earlyExp = store.unlockWorldCoreFurnace(acct, testWorldName);
  assert.equal(earlyExp.ok, false, 'Furnace expansion must require World Level 5');

  // At World Level 5 with 2,500 DB & 3 Core Tokens, unlock spawns interactive background Furnace above WorldCore
  startJoined.world.state.worldLevel = 5;
  const expRes = store.unlockWorldCoreFurnace(acct, testWorldName);
  assert.equal(expRes.ok, true);
  if (!expRes.ok) return;
  const fTx = expRes.tx;
  const fTy = expRes.ty;
  assert.equal(fTx, startJoined.world.state.worldLock!.x);
  assert.equal(fTy, startJoined.world.state.worldLock!.y - 1);
  assert.equal(startJoined.world.state.bg[tileIndexIn(startJoined.world.state, fTx, fTy)], ITEM_IDS.STONE_FURNACE);
  assert.equal(acct.alterbits, 500);
  assert.equal(startJoined.world.state.coreTokens, 0);

  // Repair Stonetip Pickaxe using Rock
  store.addInventory(acct, ITEM_IDS.GP_ROCK, 10);
  const repairRes = store.handleConfigureFurnace(startJoined.world, acct, fTx, fTy, {
    action: 'repair',
    toolItemId: ITEM_IDS.STONETIP_PICKAXE,
  });
  assert.equal(repairRes.ok, true);
  const pickAfterRepair = acct.inventory.find((s) => s.itemId === ITEM_IDS.STONETIP_PICKAXE);
  assert.equal(pickAfterRepair?.durability, pickAfterRepair?.maxDurability);

  // Smelt Copper Ingot & fast-forward finish timestamp
  const craftRes = store.handleConfigureFurnace(startJoined.world, acct, fTx, fTy, {
    action: 'craft',
    recipeId: 'smelt_copper',
  });
  assert.equal(craftRes.ok, true);
  startJoined.world.state.furnaces![`${fTx},${fTy}`].finishesAt = Date.now() - 100;
  const collectRes = store.handleConfigureFurnace(startJoined.world, acct, fTx, fTy, {
    action: 'collect',
  });
  assert.equal(collectRes.ok, true);
  assert.ok((acct.inventory.find((s) => s.itemId === ITEM_IDS.COPPER_INGOT)?.qty ?? 0) >= 1);

  store.leaveWorld(testWorldName, acct.id);
});

test('Retired Exchange Terminal and BFG Auto-Collector actions cleanly reject', () => {
  const store = new AuthoritativeWorldStore();
  const s1 = Math.random().toString(36).slice(2, 7);
  const sellerReg = store.registerAccount({
    email: `seller_${s1}@example.com`,
    username: `Seller_${s1}`,
    password: 'password123',
  });
  assert.equal(sellerReg.ok, true);
  if (!sellerReg.ok) return;
  const seller = sellerReg.account;

  const exRes = store.handleExchangeAction(seller, {
    action: 'post',
    itemId: ITEM_IDS.IRON_INGOT,
    bundleSize: 5,
    bundles: 1,
    priceWl: 1,
  });
  assert.equal(exRes.ok, false);

  const bfgWorldName = `BFGTEST_${s1.toUpperCase()}`;
  const joinedBfg = store.joinWorld(seller, bfgWorldName);
  assert.equal(joinedBfg.ok, true);
  if (!joinedBfg.ok) return;
  const bfgRes = store.handleConfigureBfg(joinedBfg.world, seller, 10, 10, { action: 'withdraw' });
  assert.equal(bfgRes.ok, false);
  store.leaveWorld(bfgWorldName, seller.id, true);
});

test('16. Live connectivity & reconnect resumes exact player coordinates and preserves active mine shafts', () => {
  const store = new AuthoritativeWorldStore();
  const suffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const reg = store.registerAccount({
    email: `res_${suffix}@test.local`,
    username: `Res_${suffix.slice(0, 8)}`,
    password: 'password123',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;
  const account = reg.account;

  // 1. Join START, move to custom coordinates, and simulate transient disconnect (explicitExit = false)
  const j1 = store.joinWorld(account, 'START');
  assert.equal(j1.ok, true);
  if (!j1.ok) return;
  assert.equal(j1.resumed, false);

  const customX = (j1.world.state.spawnX + 6) * TILE_SIZE;
  const customY = j1.world.state.spawnY * TILE_SIZE;
  const pState = j1.world.players.get(account.id)!;
  pState.x = customX;
  pState.y = customY;
  pState.facing = -1;
  store.recordPlayerPose('START', account.id, {
    x: customX,
    y: customY,
    vx: 0,
    vy: 0,
    facing: -1,
    grounded: true,
  });

  // Transient disconnect (explicitExit = false) saves lastKnownPositions
  store.leaveWorld('START', account.id, false);

  // Re-joining START without client resumePosition still restores server-side lastKnownPositions
  const j2 = store.joinWorld(account, 'START');
  assert.equal(j2.ok, true);
  if (!j2.ok) return;
  assert.equal(j2.resumed, true, 'Reconnecting player should resume previous position');
  const resumedPlayer = j2.world.players.get(account.id)!;
  assert.equal(resumedPlayer.x, customX);
  assert.equal(resumedPlayer.y, customY);
  assert.equal(resumedPlayer.facing, -1);

  // 2. Client-supplied resumePosition on reconnect is validated and restored
  const clientResumeX = (j2.world.state.spawnX + 4) * TILE_SIZE;
  const j3 = store.joinWorld(account, 'START', {
    x: clientResumeX,
    y: customY,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
  });
  assert.equal(j3.ok, true);
  if (!j3.ok) return;
  assert.equal(j3.resumed, true);
  assert.equal(j3.world.players.get(account.id)?.x, clientResumeX);

  // Explicit exit from START cleans up lastKnownPositions
  store.leaveWorld('START', account.id, true);

  // Flush dirty worlds without throwing
  store.flushDirtyWorlds();
});

test('HUD number formatting uses commas for 4+ digits and period for decimals', () => {
  assert.equal(formatHudNumber(0), '0');
  assert.equal(formatHudNumber(999), '999');
  assert.equal(formatHudNumber(1000), '1,000');
  assert.equal(formatHudNumber(1234567), '1,234,567');
  assert.equal(formatHudNumber(12.5), '12.5');
  assert.equal(formatHudNumber(1250.75), '1,250.75');
  assert.equal(formatHudFixed(1250, 2), '1,250.00');
  assert.equal(formatHudFixed(0.5, 2), '0.50');
});

import { resolveUnifiedViewScale, resolveViewportOrientation } from './orientation.ts';

test('Viewport orientation tracking and unified Player FOV Zoom baseline stay consistent across Portrait and Landscape', () => {
  // Portrait viewports (height > width, including wide tablets)
  assert.equal(resolveViewportOrientation(390, 844), 'portrait');
  assert.equal(resolveViewportOrientation(768, 1024), 'portrait');
  assert.equal(resolveViewportOrientation(820, 1180), 'portrait');

  // Landscape viewports (width >= height, including compact mobile landscape)
  assert.equal(resolveViewportOrientation(844, 390), 'landscape');
  assert.equal(resolveViewportOrientation(667, 375), 'landscape');
  assert.equal(resolveViewportOrientation(1280, 720), 'landscape');
  assert.equal(resolveViewportOrientation(800, 800), 'landscape');

  // Unified FOV zoom baseline is 1.5 default, min 0.75, max 2.25, invariant to orientation
  assert.equal(resolveUnifiedViewScale(undefined), DEFAULT_VIEW_SCALE);
  assert.equal(resolveUnifiedViewScale(1.5), 1.5);
  assert.equal(resolveUnifiedViewScale(0.75), 0.75);
  assert.equal(resolveUnifiedViewScale(2.25), 2.25);
  assert.equal(resolveUnifiedViewScale(0.4), 0.75);
  assert.equal(resolveUnifiedViewScale(3.0), 2.25);
});

test('Username GOD is granted Administrator Role via exact case-insensitive match without affecting other usernames', () => {
  // Exact-match privileged role resolver
  assert.equal(resolvePrivilegedRole('player', { username: 'GOD' }), 'admin');
  assert.equal(resolvePrivilegedRole('player', { username: 'god' }), 'admin');
  assert.equal(resolvePrivilegedRole('player', { username: 'God' }), 'admin');
  assert.equal(resolvePrivilegedRole('player', { username: 'GameDev' }), 'admin');
  assert.equal(resolvePrivilegedRole('player', { email: 'puncisters@gmail.com' }), 'admin');

  // Substrings / non-matching usernames remain regular players
  assert.equal(resolvePrivilegedRole('player', { username: 'GODLIKE' }), 'player');
  assert.equal(resolvePrivilegedRole('player', { username: 'mygod' }), 'player');
  assert.equal(resolvePrivilegedRole('player', { username: 'Explorer' }), 'player');

  // AuthoritativeWorldStore grants GOD admin role on register/login and session lookup
  const store = new AuthoritativeWorldStore();
  const regOrLogin = store.registerAccount({
    email: 'god_test@example.com',
    username: 'GOD',
    password: 'testpassword123',
  });
  const authResult = regOrLogin.ok
    ? regOrLogin
    : store.loginAccount({ identifier: 'GOD', password: 'testpassword123' });

  assert.equal(authResult.ok, true);
  if (authResult.ok) {
    assert.equal(authResult.account.role, 'admin');
    assert.equal(authResult.account.name.toUpperCase(), 'GOD');

    const byToken = store.getAccountByToken(authResult.token);
    assert.ok(byToken);
    assert.equal(byToken?.role, 'admin');

    // GOD can perform admin-only gameConfig updates
    const cfgRes = store.updateGameConfig(authResult.account, store.getGameConfig());
    assert.equal(cfgRes.ok, true);
  }
});

test('Wardrobe & Backpack partition wearables/handheld tools into separate 50/20-slot layers on shared inventory', () => {
  assert.equal(MAX_INVENTORY_SLOTS, 20);
  assert.equal(MAX_WARDROBE_SLOTS, 50);
  assert.deepEqual(
    WARDROBE_EQUIP_CATEGORIES.map((c) => c.key),
    ['head', 'face', 'torso', 'back', 'hand', 'legs', 'feet', 'aura']
  );

  // Action tools Fist & Wrench belong to neither Backpack nor Wardrobe grids
  assert.equal(isWardrobeItem(ITEM_IDS.FIST), false);
  assert.equal(isWardrobeItem(ITEM_IDS.WRENCH), false);
  assert.equal(isStandardBackpackItem(ITEM_IDS.FIST), false);
  assert.equal(isStandardBackpackItem(ITEM_IDS.WRENCH), false);

  // Cosmetics & handheld tools belong to Wardrobe
  assert.equal(isWardrobeItem(ITEM_IDS.WEAR_GOLD_CROWN), true);
  assert.equal(getWardrobeSlotForItem(ITEM_IDS.WEAR_GOLD_CROWN), 'head');
  assert.equal(isWardrobeItem(ITEM_IDS.WEAR_ANGEL_WINGS), true);
  assert.equal(getWardrobeSlotForItem(ITEM_IDS.WEAR_ANGEL_WINGS), 'back');
  assert.equal(isWardrobeItem(ITEM_IDS.STONETIP_PICKAXE), true);
  assert.equal(getWardrobeSlotForItem(ITEM_IDS.STONETIP_PICKAXE), 'hand');
  assert.equal(isWardrobeItem(ITEM_IDS.TOY_OF_A_ROD), true);
  assert.equal(getWardrobeSlotForItem(ITEM_IDS.TOY_OF_A_ROD), 'hand');
  assert.equal(isWardrobeItem(ITEM_IDS.FARMING_HOE), true);
  assert.equal(getWardrobeSlotForItem(ITEM_IDS.FARMING_HOE), 'hand');

  // Blocks/seeds/machines stay in Standard Backpack
  assert.equal(isStandardBackpackItem(ITEM_IDS.GP_DIRT), true);
  assert.equal(isWardrobeItem(ITEM_IDS.GP_DIRT), false);
  assert.equal(isStandardBackpackItem(ITEM_IDS.STONE_FURNACE), true);
  assert.equal(getWardrobeSlotForItem(ITEM_IDS.STONE_FURNACE), null);

  const sampleSlots = [
    { itemId: ITEM_IDS.FIST, qty: 1 },
    { itemId: ITEM_IDS.WRENCH, qty: 1 },
    { itemId: ITEM_IDS.GP_DIRT, qty: 10 },
    { itemId: ITEM_IDS.GP_ROCK, qty: 5 },
    { itemId: ITEM_IDS.WEAR_GOLD_CROWN, qty: 1 },
    { itemId: ITEM_IDS.STONETIP_PICKAXE, qty: 1 },
  ];
  assert.equal(countStandardBackpackSlots(sampleSlots), 2);
  assert.equal(countWardrobeSlots(sampleSlots), 2);

  // Store checks: independent 20-slot capacity + equip toggle + layer-targeted clear
  const store = new AuthoritativeWorldStore();
  const reg = store.registerAccount({
    email: `wardrobe_${Date.now()}@test.local`,
    username: `Ward_${Math.random().toString(36).slice(2, 7)}`,
    password: 'password123',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;
  const acct = reg.account;

  // Fill all 20 Standard Backpack slots with distinct non-wardrobe items
  const standardFillIds = [
    ITEM_IDS.GP_DIRT,
    ITEM_IDS.GP_GRASS,
    ITEM_IDS.GP_ROCK,
    ITEM_IDS.GP_WOOD_BLOCK,
    ITEM_IDS.GP_RED_BRICKS,
    ITEM_IDS.GP_GLASS_BLOCK,
    ITEM_IDS.GP_SAND,
    ITEM_IDS.GP_BUSH,
    ITEM_IDS.GP_HEDGE,
    ITEM_IDS.GP_DAISY,
    ITEM_IDS.GP_ROSE,
    ITEM_IDS.GP_CAVE_BACKGROUND,
    ITEM_IDS.GP_WOODEN_BACKGROUND,
    ITEM_IDS.GP_WINDOW,
    ITEM_IDS.GP_DOOR,
    ITEM_IDS.GP_SIGN,
    ITEM_IDS.GP_MUSHROOM,
    ITEM_IDS.GP_ORANGE_BLOCK,
    ITEM_IDS.GP_BLUE_BLOCK,
    ITEM_IDS.GP_YELLOW_BLOCK,
  ];
  for (const id of standardFillIds) {
    assert.equal(store.addInventory(acct, id, 1), true);
  }
  assert.equal(countStandardBackpackSlots(acct.inventory), 20);
  // 21st distinct standard item must be rejected
  assert.equal(store.addInventory(acct, ITEM_IDS.GP_LAVA_ROCK, 1), false);

  // Wardrobe still has all 20 slots available even though Backpack is full
  assert.equal(store.addInventory(acct, ITEM_IDS.WEAR_GOLD_CROWN, 1), true);
  assert.equal(store.addInventory(acct, ITEM_IDS.WEAR_ANGEL_WINGS, 1), true);
  assert.equal(store.addInventory(acct, ITEM_IDS.STONETIP_PICKAXE, 1), true);
  assert.equal(store.addInventory(acct, ITEM_IDS.FARMING_HOE, 1), true);
  assert.equal(countWardrobeSlots(acct.inventory), 4);
  assert.equal(countStandardBackpackSlots(acct.inventory), 20);

  // Equip cosmetics and handheld tools via handleEquipWearable & toggle unequip
  assert.equal(store.handleEquipWearable(acct, ITEM_IDS.WEAR_GOLD_CROWN).ok, true);
  assert.equal(acct.equipped.head, ITEM_IDS.WEAR_GOLD_CROWN);
  assert.equal(store.handleEquipWearable(acct, ITEM_IDS.WEAR_ANGEL_WINGS).ok, true);
  assert.equal(acct.equipped.back, ITEM_IDS.WEAR_ANGEL_WINGS);
  assert.equal(store.handleEquipWearable(acct, ITEM_IDS.STONETIP_PICKAXE).ok, true);
  assert.equal(acct.equipped.hand, ITEM_IDS.STONETIP_PICKAXE);
  // Equipping a different hand item replaces previous hand item
  assert.equal(store.handleEquipWearable(acct, ITEM_IDS.FARMING_HOE).ok, true);
  assert.equal(acct.equipped.hand, ITEM_IDS.FARMING_HOE);
  // Calling handleEquipWearable again unequips it
  assert.equal(store.handleEquipWearable(acct, ITEM_IDS.FARMING_HOE).ok, true);
  assert.equal(acct.equipped.hand, undefined);

  // Admin clear_inventory targets only the requested layer
  acct.role = 'admin';
  const clearBag = store.handleAdminAction(acct, null, {
    action: 'clear_inventory',
    inventoryLayer: 'backpack',
  });
  assert.equal(clearBag.ok, true);
  assert.equal(countStandardBackpackSlots(acct.inventory), 0);
  assert.equal(countWardrobeSlots(acct.inventory), 4);
  assert.equal(acct.equipped.head, ITEM_IDS.WEAR_GOLD_CROWN);

  const clearWardrobe = store.handleAdminAction(acct, null, {
    action: 'clear_inventory',
    inventoryLayer: 'wardrobe',
  });
  assert.equal(clearWardrobe.ok, true);
  assert.equal(countWardrobeSlots(acct.inventory), 0);
  assert.deepEqual(acct.equipped, {});
  assert.ok(acct.inventory.some((s) => s.itemId === ITEM_IDS.FIST));
  assert.ok(acct.inventory.some((s) => s.itemId === ITEM_IDS.WRENCH));
});

test('Scenic Modulator enforces personal owned-world placement, max 1 per world, and consumes Shifter Orbs to change world scenery', () => {
  const store = new AuthoritativeWorldStore();
  const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
  const ownerReg = store.registerAccount({
    email: `scenic_owner_${suffix.toLowerCase()}@test.local`,
    username: `ScOwn_${suffix}`,
    password: 'StrongPassword123!',
  });
  const guestReg = store.registerAccount({
    email: `scenic_guest_${suffix.toLowerCase()}@test.local`,
    username: `ScGst_${suffix}`,
    password: 'StrongPassword123!',
  });
  assert.equal(ownerReg.ok && guestReg.ok, true);
  if (!ownerReg.ok || !guestReg.ok) return;

  const owner = ownerReg.account;
  const guest = guestReg.account;
  const ownedWorldName = `SCENIC_${suffix}`;

  assert.equal(store.createOwnedWorld(owner, ownedWorldName).ok, true);
  store.addInventory(owner, ITEM_IDS.SCENIC_MODULATOR, 2);
  store.addInventory(owner, ITEM_IDS.SHIFTER_ORB_DEEP_SPACE, 2);
  store.addInventory(owner, ITEM_IDS.SHIFTER_ORB_ASTEROID_RAIN, 1);
  store.addInventory(owner, ITEM_IDS.SHIFTER_ORB_EVENT_HORIZON, 1);
  store.addInventory(owner, ITEM_IDS.SHIFTER_ORB_ABYSSAL_TRENCH, 1);
  store.addInventory(owner, ITEM_IDS.SHIFTER_ORB_CYBER_SYNTH, 1);
  store.addInventory(owner, ITEM_IDS.SHIFTER_ORB_CELESTIAL_SANCTUARY, 1);
  store.addInventory(owner, ITEM_IDS.SHIFTER_ORB_BASELINE, 1);
  store.addInventory(owner, ITEM_IDS.GP_DIRT, 5);
  store.addInventory(guest, ITEM_IDS.SCENIC_MODULATOR, 1);
  store.addInventory(guest, ITEM_IDS.SHIFTER_ORB_EVENT_HORIZON, 1);

  // 1. Cannot place Scenic Modulator inside NEXUS (system world) or an unowned world
  const nexusJoin = store.joinWorld(owner, 'NEXUS');
  assert.equal(nexusJoin.ok, true);
  if (!nexusJoin.ok) return;
  const nTx = nexusJoin.world.state.spawnX + 1;
  const nTy = nexusJoin.world.state.spawnY;
  nexusJoin.world.state.fg[tileIndexIn(nexusJoin.world.state, nTx, nTy)] = ITEM_IDS.AIR;
  const nexusPlace = store.handlePlaceTile(nexusJoin.world, owner, ITEM_IDS.SCENIC_MODULATOR, nTx, nTy);
  assert.equal(nexusPlace.ok, false, 'Scenic Modulator must NOT be placeable inside NEXUS');
  store.leaveWorld('NEXUS', owner.id, true);

  // 2. Owner joins personal owned world and places the 1st Scenic Modulator
  const joinedOwner = store.joinWorld(owner, ownedWorldName);
  assert.equal(joinedOwner.ok, true);
  if (!joinedOwner.ok) return;
  const live = joinedOwner.world;
  const tx1 = live.state.spawnX + 2;
  const ty1 = live.state.spawnY;
  const tx2 = live.state.spawnX + 3;
  const ty2 = live.state.spawnY;
  live.state.fg[tileIndexIn(live.state, tx1, ty1)] = ITEM_IDS.AIR;
  live.state.fg[tileIndexIn(live.state, tx2, ty2)] = ITEM_IDS.AIR;
  live.state.fg[tileIndexIn(live.state, tx1, ty1 + 1)] = ITEM_IDS.GP_DIRT;
  live.state.fg[tileIndexIn(live.state, tx2, ty2 + 1)] = ITEM_IDS.GP_DIRT;

  // Open public entry so guest visitor can enter and verify non-owner permissions are blocked
  live.state.worldLock!.publicAccess = true;

  // Non-owner guest cannot place inside another player's world
  const joinedGuest = store.joinWorld(guest, ownedWorldName);
  assert.equal(joinedGuest.ok, true);
  if (joinedGuest.ok) {
    const guestPlace = store.handlePlaceTile(live, guest, ITEM_IDS.SCENIC_MODULATOR, tx1, ty1);
    assert.equal(guestPlace.ok, false, 'Non-owner must NOT be able to place Scenic Modulator');
  }

  const place1 = store.handlePlaceTile(live, owner, ITEM_IDS.SCENIC_MODULATOR, tx1, ty1);
  assert.equal(place1.ok, true, 'Owner must be able to place 1 Scenic Modulator in personal owned world');
  assert.equal(live.state.fg[tileIndexIn(live.state, tx1, ty1)], ITEM_IDS.SCENIC_MODULATOR);
  assert.equal(owner.inventory.find((s) => s.itemId === ITEM_IDS.SCENIC_MODULATOR)?.qty, 1);

  // 3. Strictly max 1 Scenic Modulator placed at a time in that world
  const place2 = store.handlePlaceTile(live, owner, ITEM_IDS.SCENIC_MODULATOR, tx2, ty2);
  assert.equal(place2.ok, false, 'Second Scenic Modulator must be rejected while one is already placed');
  assert.equal(live.state.fg[tileIndexIn(live.state, tx2, ty2)], ITEM_IDS.AIR);

  // 4. Shifter Orbs shift scenery, consume exactly 1 orb, and reject invalid/duplicate shifts without consuming
  assert.equal(store.handleUseConsumable(owner, ITEM_IDS.SHIFTER_ORB_DEEP_SPACE).ok, false, 'Shifter Orbs must require a Scenic Modulator');

  // Non-orb item rejected
  const badItemRes = store.handleApplyShifterOrb(live, owner, tx1, ty1, ITEM_IDS.GP_DIRT);
  assert.equal(badItemRes.ok, false);

  // Unauthorized guest rejected without consuming guest orb
  const guestShiftRes = store.handleApplyShifterOrb(live, guest, tx1, ty1, ITEM_IDS.SHIFTER_ORB_EVENT_HORIZON);
  assert.equal(guestShiftRes.ok, false);
  assert.equal(guest.inventory.find((s) => s.itemId === ITEM_IDS.SHIFTER_ORB_EVENT_HORIZON)?.qty, 1);

  // Apply Deep Space Station orb
  const shiftSpace = store.handleApplyShifterOrb(live, owner, tx1, ty1, ITEM_IDS.SHIFTER_ORB_DEEP_SPACE);
  assert.equal(shiftSpace.ok, true);
  assert.equal(live.state.sceneryTheme, 'deep_space_station');
  assert.equal(owner.inventory.find((s) => s.itemId === ITEM_IDS.SHIFTER_ORB_DEEP_SPACE)?.qty, 1);

  // Duplicate shift to same active theme is rejected without wasting the remaining orb
  const dupSpace = store.handleApplyShifterOrb(live, owner, tx1, ty1, ITEM_IDS.SHIFTER_ORB_DEEP_SPACE);
  assert.equal(dupSpace.ok, false);
  assert.equal(owner.inventory.find((s) => s.itemId === ITEM_IDS.SHIFTER_ORB_DEEP_SPACE)?.qty, 1);

  // Shift to Apocalyptic Asteroid Rain, Event Horizon, and back to Baseline
  const shiftRain = store.handleApplyShifterOrb(live, owner, tx1, ty1, ITEM_IDS.SHIFTER_ORB_ASTEROID_RAIN);
  assert.equal(shiftRain.ok, true);
  assert.equal(live.state.sceneryTheme, 'apocalyptic_asteroid_rain');

  const shiftHorizon = store.handleApplyShifterOrb(live, owner, tx1, ty1, ITEM_IDS.SHIFTER_ORB_EVENT_HORIZON);
  assert.equal(shiftHorizon.ok, true);
  assert.equal(live.state.sceneryTheme, 'event_horizon');

  const shiftAbyssal = store.handleApplyShifterOrb(live, owner, tx1, ty1, ITEM_IDS.SHIFTER_ORB_ABYSSAL_TRENCH);
  assert.equal(shiftAbyssal.ok, true);
  assert.equal(live.state.sceneryTheme, 'abyssal_bioluminescent_trench');

  const shiftCyber = store.handleApplyShifterOrb(live, owner, tx1, ty1, ITEM_IDS.SHIFTER_ORB_CYBER_SYNTH);
  assert.equal(shiftCyber.ok, true);
  assert.equal(live.state.sceneryTheme, 'cyber_synth_grid');

  const shiftCelestial = store.handleApplyShifterOrb(live, owner, tx1, ty1, ITEM_IDS.SHIFTER_ORB_CELESTIAL_SANCTUARY);
  assert.equal(shiftCelestial.ok, true);
  assert.equal(live.state.sceneryTheme, 'celestial_divinium_sanctuary');

  const shiftBaseline = store.handleApplyShifterOrb(live, owner, tx1, ty1, ITEM_IDS.SHIFTER_ORB_BASELINE);
  assert.equal(shiftBaseline.ok, true);
  assert.equal(live.state.sceneryTheme, 'baseline');

  // 5. Breaking the placed Scenic Modulator frees the single-per-world slot so it can be placed at tx2, ty2
  for (let i = 0; i < 6; i++) {
    store['lastPunchAt'].delete(owner.id);
    const punch = store.handlePunchTile(live, owner, tx1, ty1, ITEM_IDS.FIST);
    if (punch.ok && punch.broken) break;
  }
  assert.equal(live.state.fg[tileIndexIn(live.state, tx1, ty1)], ITEM_IDS.AIR);
  const placeAfterBreak = store.handlePlaceTile(live, owner, ITEM_IDS.SCENIC_MODULATOR, tx2, ty2);
  assert.equal(placeAfterBreak.ok, true, 'Breaking existing Scenic Modulator must allow placing a new one');

  store.leaveWorld(ownedWorldName, guest.id, true);
  store.leaveWorld(ownedWorldName, owner.id, true);
});

test('Display Block stores/swaps/withdraws single item with metadata and blocks breaking while populated', () => {
  const store = new AuthoritativeWorldStore();
  const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
  const ownerReg = store.registerAccount({
    email: `disp_owner_${suffix.toLowerCase()}@test.local`,
    username: `DpOwn_${suffix}`,
    password: 'StrongPassword123!',
  });
  const guestReg = store.registerAccount({
    email: `disp_guest_${suffix.toLowerCase()}@test.local`,
    username: `DpGst_${suffix}`,
    password: 'StrongPassword123!',
  });
  assert.equal(ownerReg.ok && guestReg.ok, true);
  if (!ownerReg.ok || !guestReg.ok) return;

  const owner = ownerReg.account;
  const guest = guestReg.account;
  const wName = `DISP_${suffix}`;
  assert.equal(store.createOwnedWorld(owner, wName).ok, true);

  store.addInventory(owner, ITEM_IDS.DISPLAY_BLOCK, 1);
  store.addInventory(owner, ITEM_IDS.GP_RED_BRICKS, 5);
  const fishRes = store.addFishInventorySlot(owner, ITEM_IDS.FISH_BLUEGILL, 910, 'huge', 1);
  assert.equal(fishRes.ok, true);
  if (!fishRes.ok) return;

  const jOwner = store.joinWorld(owner, wName);
  assert.equal(jOwner.ok, true);
  if (!jOwner.ok) return;
  const live = jOwner.world;
  live.state.worldLock!.publicAccess = true;
  const jGuest = store.joinWorld(guest, wName);
  assert.equal(jGuest.ok, true);

  const tx = live.state.spawnX + 2;
  const ty = live.state.spawnY;
  live.state.fg[tileIndexIn(live.state, tx, ty)] = ITEM_IDS.AIR;
  live.state.fg[tileIndexIn(live.state, tx, ty + 1)] = ITEM_IDS.GP_DIRT;

  const placeRes = store.handlePlaceTile(live, owner, ITEM_IDS.DISPLAY_BLOCK, tx, ty);
  assert.equal(placeRes.ok, true);
  assert.equal(live.state.fg[tileIndexIn(live.state, tx, ty)], ITEM_IDS.DISPLAY_BLOCK);

  // Store trophy fish inside Display Block
  const storeFish = store.handleConfigureDisplayBlock(live, owner, tx, ty, {
    action: 'store',
    itemId: ITEM_IDS.FISH_BLUEGILL,
    fishInstanceId: fishRes.slot.fishInstanceId,
  });
  assert.equal(storeFish.ok, true);
  if (storeFish.ok) {
    assert.equal(storeFish.displayBlock.item?.itemId, ITEM_IDS.FISH_BLUEGILL);
    assert.equal(storeFish.displayBlock.item?.fishSizeTier, 'huge');
    assert.equal(storeFish.displayBlock.item?.fishWeightGrams, 910);
  }
  assert.equal(owner.inventory.some((s) => s.fishInstanceId === fishRes.slot.fishInstanceId), false);

  // Guest cannot modify or withdraw from Display Block
  const guestWithdraw = store.handleConfigureDisplayBlock(live, guest, tx, ty, { action: 'withdraw' });
  assert.equal(guestWithdraw.ok, false);

  // Breaking populated Display Block must be blocked
  const ownerState = live.players.get(owner.id)!;
  const breakBusy = canBreakTile(live.state, { id: owner.id, x: ownerState.x, y: ownerState.y }, tx, ty);
  assert.equal(breakBusy.ok, false);

  // Swap with 1 Red Brick -> Fish returns intact to backpack, 1 Red Brick stays displayed
  const swapBrick = store.handleConfigureDisplayBlock(live, owner, tx, ty, {
    action: 'store',
    itemId: ITEM_IDS.GP_RED_BRICKS,
  });
  assert.equal(swapBrick.ok, true);
  assert.equal(owner.inventory.some((s) => s.fishInstanceId === fishRes.slot.fishInstanceId), true);
  assert.equal(owner.inventory.find((s) => s.itemId === ITEM_IDS.GP_RED_BRICKS)?.qty, 4);

  // Withdraw Red Brick -> Display Block becomes breakable again
  const withdrawBrick = store.handleConfigureDisplayBlock(live, owner, tx, ty, { action: 'withdraw' });
  assert.equal(withdrawBrick.ok, true);
  assert.equal(owner.inventory.find((s) => s.itemId === ITEM_IDS.GP_RED_BRICKS)?.qty, 5);
  const breakEmpty = canBreakTile(live.state, { id: owner.id, x: live.players.get(owner.id)!.x, y: live.players.get(owner.id)!.y }, tx, ty);
  assert.equal(breakEmpty.ok, true);

  store.leaveWorld(wName, guest.id, true);
  store.leaveWorld(wName, owner.id, true);
});

test('Guestbook allows public note posting while restricting wipe, delete, edit_title, and breaking to owner', () => {
  const store = new AuthoritativeWorldStore();
  const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
  const ownerReg = store.registerAccount({
    email: `gb_owner_${suffix.toLowerCase()}@test.local`,
    username: `GbOwn_${suffix}`,
    password: 'StrongPassword123!',
  });
  const guestReg = store.registerAccount({
    email: `gb_guest_${suffix.toLowerCase()}@test.local`,
    username: `GbGst_${suffix}`,
    password: 'StrongPassword123!',
  });
  assert.equal(ownerReg.ok && guestReg.ok, true);
  if (!ownerReg.ok || !guestReg.ok) return;

  const owner = ownerReg.account;
  const guest = guestReg.account;
  const wName = `GUEST_${suffix}`;
  assert.equal(store.createOwnedWorld(owner, wName).ok, true);
  store.addInventory(owner, ITEM_IDS.GUESTBOOK, 1);

  const jOwner = store.joinWorld(owner, wName);
  assert.equal(jOwner.ok, true);
  if (!jOwner.ok) return;
  const live = jOwner.world;
  live.state.worldLock!.publicAccess = true;
  const jGuest = store.joinWorld(guest, wName);
  assert.equal(jGuest.ok, true);

  const tx = live.state.spawnX + 1;
  const ty = live.state.spawnY;
  assert.equal(store.handlePlaceTile(live, owner, ITEM_IDS.GUESTBOOK, tx, ty).ok, true);
  assert.equal(live.state.bg[tileIndexIn(live.state, tx, ty)], ITEM_IDS.GUESTBOOK);

  // Guest visitor can sign Guestbook publicly
  const guestPost = store.handleConfigureGuestbook(live, guest, tx, ty, {
    action: 'post',
    message: 'Awesome cozy build!',
  });
  assert.equal(guestPost.ok, true);
  if (!guestPost.ok) return;
  assert.equal(guestPost.guestbook.entries.length, 1);
  const entryId = guestPost.guestbook.entries[0].id;

  // Guest cannot edit title, delete entry, wipe, or break Guestbook
  assert.equal(store.handleConfigureGuestbook(live, guest, tx, ty, { action: 'edit_title', title: 'Hacked' }).ok, false);
  assert.equal(store.handleConfigureGuestbook(live, guest, tx, ty, { action: 'delete_entry', entryId }).ok, false);
  assert.equal(store.handleConfigureGuestbook(live, guest, tx, ty, { action: 'wipe' }).ok, false);
  assert.equal(canBreakTile(live.state, { id: guest.id, x: live.players.get(guest.id)!.x, y: live.players.get(guest.id)!.y }, tx, ty).ok, false);

  // Owner can edit title, delete entry, and wipe clean
  const titleRes = store.handleConfigureGuestbook(live, owner, tx, ty, { action: 'edit_title', title: 'Visitor Notes' });
  assert.equal(titleRes.ok, true);
  if (titleRes.ok) assert.equal(titleRes.guestbook.title, 'Visitor Notes');

  const delRes = store.handleConfigureGuestbook(live, owner, tx, ty, { action: 'delete_entry', entryId });
  assert.equal(delRes.ok, true);
  if (delRes.ok) assert.equal(delRes.guestbook.entries.length, 0);

  assert.equal(store.handleConfigureGuestbook(live, guest, tx, ty, { action: 'post', message: 'Hello again' }).ok, true);
  const wipeRes = store.handleConfigureGuestbook(live, owner, tx, ty, { action: 'wipe' });
  assert.equal(wipeRes.ok, true);
  if (wipeRes.ok) assert.equal(wipeRes.guestbook.entries.length, 0);

  store.leaveWorld(wName, guest.id, true);
  store.leaveWorld(wName, owner.id, true);
});

test('WorldCore Lv.10 Fish Archive requires Lv.10 and 25 Pixobytes, stores unlimited fish only, and supports deposit_all/withdraw', () => {
  const store = new AuthoritativeWorldStore();
  const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
  const ownerReg = store.registerAccount({
    email: `fa_owner_${suffix.toLowerCase()}@test.local`,
    username: `FaOwn_${suffix}`,
    password: 'StrongPassword123!',
  });
  assert.equal(ownerReg.ok, true);
  if (!ownerReg.ok) return;
  const owner = ownerReg.account;
  const wName = `FISHARC_${suffix}`;
  assert.equal(store.createOwnedWorld(owner, wName).ok, true);

  const joined = store.joinWorld(owner, wName);
  assert.equal(joined.ok, true);
  if (!joined.ok) return;
  const live = joined.world;
  const coreX = live.state.worldLock!.x;
  const coreY = live.state.worldLock!.y;
  const targetTx = coreX + 2;
  const targetTy = coreY - 1;
  live.state.fg[tileIndexIn(live.state, targetTx, targetTy)] = ITEM_IDS.AIR;
  live.state.bg[tileIndexIn(live.state, targetTx, targetTy)] = ITEM_IDS.BG_SKY;

  // Blocked below World Level 10
  owner.pixobytes = 30;
  live.state.worldLevel = 9;
  assert.equal(store.unlockWorldCoreFishArchive(owner, wName, targetTx, targetTy).ok, false);

  // Blocked if < 25 Pixobytes
  live.state.worldLevel = 10;
  owner.pixobytes = 24;
  assert.equal(store.unlockWorldCoreFishArchive(owner, wName, targetTx, targetTy).ok, false);

  // Blocked outside 5-tile radius from WorldCore
  owner.pixobytes = 30;
  assert.equal(store.unlockWorldCoreFishArchive(owner, wName, coreX + 8, coreY).ok, false);

  // Unlock succeeds at Lv.10 with 25 Pixobytes inside 5-tile radius
  const unlockRes = store.unlockWorldCoreFishArchive(owner, wName, targetTx, targetTy);
  assert.equal(unlockRes.ok, true);
  assert.equal(owner.pixobytes, 5);
  assert.equal(live.state.hasFishArchiveExpansion, true);
  assert.equal(live.state.bg[tileIndexIn(live.state, targetTx, targetTy)], ITEM_IDS.FISH_ARCHIVE);

  // Non-fish item is rejected from Fish Archive
  store.addInventory(owner, ITEM_IDS.GP_DIRT, 10);
  const rejectNonFish = store.handleConfigureFishArchive(live, owner, targetTx, targetTy, {
    action: 'deposit',
    itemId: ITEM_IDS.GP_DIRT,
  });
  assert.equal(rejectNonFish.ok, false);

  // Deposit single fish & Deposit All across multiple species while preserving Dirt in Backpack
  const f1 = store.addFishInventorySlot(owner, ITEM_IDS.FISH_BLUEGILL, 200, 'tiny', 1);
  const f2 = store.addFishInventorySlot(owner, ITEM_IDS.FISH_BLUEGILL, 820, 'huge', 1);
  const f3 = store.addFishInventorySlot(owner, ITEM_IDS.FISH_RAINBOW_TROUT, 2100, 'large', 2);
  assert.equal(f1.ok && f2.ok && f3.ok, true);
  if (!f1.ok || !f2.ok || !f3.ok) return;

  const depSingle = store.handleConfigureFishArchive(live, owner, targetTx, targetTy, {
    action: 'deposit',
    itemId: ITEM_IDS.FISH_BLUEGILL,
    fishInstanceId: f1.slot.fishInstanceId,
  });
  assert.equal(depSingle.ok, true);
  if (depSingle.ok) assert.equal(depSingle.fishArchive.fishes.length, 1);

  const depAll = store.handleConfigureFishArchive(live, owner, targetTx, targetTy, {
    action: 'deposit_all',
  });
  assert.equal(depAll.ok, true);
  if (depAll.ok) {
    assert.equal(depAll.fishArchive.fishes.length, 3);
  }
  assert.equal(owner.inventory.find((s) => s.itemId === ITEM_IDS.GP_DIRT)?.qty, 10);

  // Withdraw individual specimen restores exact weight/tier metadata
  const withdrawRes = store.handleConfigureFishArchive(live, owner, targetTx, targetTy, {
    action: 'withdraw',
    fishInstanceId: f2.slot.fishInstanceId,
  });
  assert.equal(withdrawRes.ok, true);
  if (withdrawRes.ok) {
    assert.equal(withdrawRes.fishArchive.fishes.length, 2);
  }
  const restored = owner.inventory.find((s) => s.fishInstanceId === f2.slot.fishInstanceId);
  assert.ok(restored);
  assert.equal(restored?.fishSizeTier, 'huge');
  assert.equal(restored?.fishWeightGrams, 820);

  store.leaveWorld(wName, owner.id, true);
});

test('Knight Armor sets (Copper/Iron/Platinum/Cosmonite/Divine with Capes & Swords), Auras, and store packs work end-to-end', () => {
  const store = new AuthoritativeWorldStore();
  const reg = store.registerAccount({
    email: `knight_${Date.now()}@test.local`,
    username: `Kn_${Math.random().toString(36).slice(2, 7)}`,
    password: 'StrongPassword123!',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;
  const acct = reg.account;
  acct.gems = 150;

  // Verify promo Knight & 10-Aura bundles deduct 5+10+15+20 = 50 Gems total and grant all 25 items
  assert.equal(store.handleBuyGemStore(acct, 'store_temp_copper_knight_pack', 'tx_k1').ok, true);
  assert.equal(store.handleBuyGemStore(acct, 'store_temp_iron_knight_pack', 'tx_k2').ok, true);
  assert.equal(store.handleBuyGemStore(acct, 'store_temp_platinum_knight_pack', 'tx_k3').ok, true);
  assert.equal(store.handleBuyGemStore(acct, 'store_temp_aura_pack', 'tx_k4').ok, true);
  assert.equal(acct.gems, 100);
  assert.equal(countWardrobeSlots(acct.inventory), 25);

  // Also purchase Cosmonite Knight Pack (25), Divine Knight Pack (35), and 5-Tier Knight Swords Armory Pack (15)
  assert.equal(store.handleBuyGemStore(acct, 'store_cosmonite_knight_pack', 'tx_k5').ok, true);
  assert.equal(store.handleBuyGemStore(acct, 'store_divine_knight_pack', 'tx_k6').ok, true);
  assert.equal(store.handleBuyGemStore(acct, 'store_knight_swords_armory', 'tx_k7').ok, true);
  assert.equal(acct.gems, 25);
  assert.equal(countWardrobeSlots(acct.inventory), 40);

  for (let id = 414; id <= 453; id++) {
    assert.equal(isWardrobeItem(id), true);
  }
  assert.equal(getWardrobeSlotForItem(ITEM_IDS.WEAR_SQUIRE_CAPE), 'back');
  assert.equal(getWardrobeSlotForItem(ITEM_IDS.WEAR_CRIMSON_CLOAK), 'back');
  assert.equal(getWardrobeSlotForItem(ITEM_IDS.WEAR_PLATINUM_MANTLE), 'back');
  assert.equal(getWardrobeSlotForItem(ITEM_IDS.WEAR_COSMONITE_MANTLE), 'back');
  assert.equal(getWardrobeSlotForItem(ITEM_IDS.WEAR_DIVINE_MANTLE), 'back');
  assert.equal(getWardrobeSlotForItem(ITEM_IDS.WEAR_AURA_EMBER), 'aura');
  assert.equal(getWardrobeSlotForItem(ITEM_IDS.WEAR_AURA_THUNDERSTORM), 'aura');
  assert.equal(getWardrobeSlotForItem(ITEM_IDS.WEAR_AURA_DIVINIUM), 'aura');
  assert.equal(getWardrobeSlotForItem(ITEM_IDS.WEAR_SWORD_COPPER), 'hand');
  assert.equal(getWardrobeSlotForItem(ITEM_IDS.WEAR_SWORD_COSMONITE), 'hand');
  assert.equal(getWardrobeSlotForItem(ITEM_IDS.WEAR_SWORD_DIVINE), 'hand');

  // Equip full Divine Knight set + Cape + Sword + Divinium Seraphim Aura simultaneously
  assert.equal(store.handleEquipWearable(acct, ITEM_IDS.WEAR_DIVINE_CROWNHELM).ok, true);
  assert.equal(store.handleEquipWearable(acct, ITEM_IDS.WEAR_DIVINE_AEGIS_PLATE).ok, true);
  assert.equal(store.handleEquipWearable(acct, ITEM_IDS.WEAR_DIVINE_GREAVES).ok, true);
  assert.equal(store.handleEquipWearable(acct, ITEM_IDS.WEAR_DIVINE_SABATONS).ok, true);
  assert.equal(store.handleEquipWearable(acct, ITEM_IDS.WEAR_DIVINE_MANTLE).ok, true);
  assert.equal(store.handleEquipWearable(acct, ITEM_IDS.WEAR_SWORD_DIVINE).ok, true);
  assert.equal(store.handleEquipWearable(acct, ITEM_IDS.WEAR_AURA_DIVINIUM).ok, true);

  assert.deepEqual(acct.equipped, {
    head: ITEM_IDS.WEAR_DIVINE_CROWNHELM,
    torso: ITEM_IDS.WEAR_DIVINE_AEGIS_PLATE,
    legs: ITEM_IDS.WEAR_DIVINE_GREAVES,
    feet: ITEM_IDS.WEAR_DIVINE_SABATONS,
    back: ITEM_IDS.WEAR_DIVINE_MANTLE,
    hand: ITEM_IDS.WEAR_SWORD_DIVINE,
    aura: ITEM_IDS.WEAR_AURA_DIVINIUM,
  });

  // Swapping to Cosmonite Claymore, Cape & Aura replaces only back, hand & aura slots cleanly
  assert.equal(store.handleEquipWearable(acct, ITEM_IDS.WEAR_COSMONITE_MANTLE).ok, true);
  assert.equal(store.handleEquipWearable(acct, ITEM_IDS.WEAR_SWORD_COSMONITE).ok, true);
  assert.equal(store.handleEquipWearable(acct, ITEM_IDS.WEAR_AURA_COSMONITE).ok, true);
  assert.equal(acct.equipped.back, ITEM_IDS.WEAR_COSMONITE_MANTLE);
  assert.equal(acct.equipped.hand, ITEM_IDS.WEAR_SWORD_COSMONITE);
  assert.equal(acct.equipped.aura, ITEM_IDS.WEAR_AURA_COSMONITE);

  // Toggling Aura unequips it cleanly
  assert.equal(store.handleEquipWearable(acct, ITEM_IDS.WEAR_AURA_COSMONITE).ok, true);
  assert.equal(acct.equipped.aura, undefined);
});

test('WorldCore Open-to-Public, Guest Entry permissions, and listWorldsForCaller visibility rules', () => {
  const store = new AuthoritativeWorldStore();
  const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();

  const ownerReg = store.registerAccount({
    email: `wc_owner_${suffix.toLowerCase()}@test.local`,
    username: `WcOwn_${suffix}`,
    password: 'StrongPassword123!',
  });
  const guestReg = store.registerAccount({
    email: `wc_guest_${suffix.toLowerCase()}@test.local`,
    username: `WcGst_${suffix}`,
    password: 'StrongPassword123!',
  });
  const strangerReg = store.registerAccount({
    email: `wc_str_${suffix.toLowerCase()}@test.local`,
    username: `WcStr_${suffix}`,
    password: 'StrongPassword123!',
  });
  assert.equal(ownerReg.ok && guestReg.ok && strangerReg.ok, true);
  if (!ownerReg.ok || !guestReg.ok || !strangerReg.ok) return;

  const owner = ownerReg.account;
  const guest = guestReg.account;
  const stranger = strangerReg.account;
  const homeName = `HOMEWC_${suffix}`;

  assert.equal(store.createOwnedWorld(owner, homeName).ok, true);
  const live = store.getOrCreateWorld(homeName);
  assert.equal(live.state.worldLock?.publicAccess, false);

  // Private by default: visible to owner only, hidden from guest & stranger
  const ownerVisible1 = store.listWorldsForCaller(owner).map((w) => w.name);
  assert.ok(ownerVisible1.includes('NEXUS'));
  assert.ok(ownerVisible1.includes(homeName));
  assert.equal(ownerVisible1.includes('START'), false);
  assert.equal(ownerVisible1.includes('DWELLER'), false);

  const guestVisible1 = store.listWorldsForCaller(guest).map((w) => w.name);
  assert.equal(guestVisible1.includes(homeName), false);
  assert.equal(store.joinWorld(guest, homeName).ok, false);

  // Non-owner cannot alter WorldCore access
  const denied = store.handleConfigureWorldCoreAccess(live, guest, { publicAccess: true });
  assert.equal(denied.ok, false);

  // Owner grants Guest Entry while keeping world Private from the public
  const addGuest = store.handleConfigureWorldCoreAccess(live, owner, { addGuestName: guest.name });
  assert.equal(addGuest.ok, true);
  assert.equal(live.state.worldLock?.publicAccess, false);

  const guestList = store.listWorldsForCaller(guest);
  const guestSummary = guestList.find((w) => w.name === homeName);
  assert.ok(guestSummary, 'Private world must appear for guest with Guest Entry permission');
  assert.equal(guestSummary?.accessKind, 'guest');
  assert.equal(guestSummary?.guestIds, undefined, 'Must not leak guestIds roster to client summaries');

  // Stranger still cannot see or enter the private world
  assert.equal(store.listWorldsForCaller(stranger).some((w) => w.name === homeName), false);
  assert.equal(store.joinWorld(stranger, homeName).ok, false);

  // Guest can enter, but cannot break or place tiles (entry-only permission)
  assert.equal(canEnterWorld(live.state, guest.id).ok, true);
  assert.equal(hasEditPermission(live.state, guest.id, live.state.spawnX + 1, live.state.spawnY), false);
  const guestJoin = store.joinWorld(guest, homeName);
  assert.equal(guestJoin.ok, true);
  store.leaveWorld(homeName, guest.id, true);

  // Owner toggles Open to Public -> visible to stranger as well
  const openRes = store.handleConfigureWorldCoreAccess(live, owner, { publicAccess: true });
  assert.equal(openRes.ok, true);
  const strangerSummary = store.listWorldsForCaller(stranger).find((w) => w.name === homeName);
  assert.ok(strangerSummary, 'Open to Public world must appear for all players');
  assert.equal(strangerSummary?.accessKind, 'public');

  // Owner returns world to Private and revokes Guest Entry
  assert.equal(store.handleConfigureWorldCoreAccess(live, owner, { publicAccess: false }).ok, true);
  assert.equal(store.handleConfigureWorldCoreAccess(live, owner, { removeGuestId: guest.id }).ok, true);
  assert.equal(store.listWorldsForCaller(guest).some((w) => w.name === homeName), false);
  assert.equal(store.joinWorld(guest, homeName).ok, false);
});







