import assert from 'node:assert/strict';
import test from 'node:test';
import {
  GEM_STORE_LISTINGS,
  getItemDef,
  getSceneryThemeForOrb,
  getSceneryThemeSpec,
  isShifterOrbItem,
  ITEM_IDS,
  SCENERY_THEME_SPECS,
} from './catalog.ts';
import { getMaterialForItem } from './audio.ts';
import { getTileJoinMode, isRecessedBackgroundWall } from './textureOverrides.ts';
import { classifyBackpackSlotCategory } from '../components/hud/inventoryCompartments.ts';
import { computeSignatureEventEnvelope } from './sceneryThemeRenderers.ts';
import {
  PLAYER_HEIGHT,
  PLAYER_VISUAL_BODY_HALF_W,
  PLAYER_VISUAL_HEAD_CROWN_HALF_W,
  PLAYER_VISUAL_HEAD_HALF_W,
  PLAYER_VISUAL_HEIGHT,
  PLAYER_VISUAL_TOP_OFFSET,
  PLAYER_WIDTH,
  TILE_SIZE,
} from './constants.ts';
import { createPlayerBody, getPlayerVisualBounds, stepPlayerPhysics } from './physics.ts';
import { canBreakTile, playerOverlapsTile, tileIndex, tileIndexIn } from './rules.ts';
import {
  blocksJoystickBreakRay,
  buildTileRegistryContext,
  detectRegistrySmartContext,
  isRegistrySpecialBlock,
  shouldInspectOnBlockedBreak,
  shouldSmartInteractOnTap,
} from './tileRegistry.ts';
import { generateWorld, MANNEQUIN_SLOT_KEYS, normalizeMannequinSlots } from './worldGen.ts';

test('tileRegistry identifies special blocks, smart interact priority, and context badges accurately', () => {
  const world = generateWorld('REGISTRY_TEST');
  world.oreCrushers ??= {};
  world.displayBlocks ??= {};
  world.matteragenEngines ??= {};

  // Stone Furnace in background
  const fTx = 12;
  const fTy = 18;
  world.fg[tileIndexIn(world, fTx, fTy)] = ITEM_IDS.AIR;
  world.bg[tileIndexIn(world, fTx, fTy)] = ITEM_IDS.STONE_FURNACE;
  const furnaceCtx = buildTileRegistryContext(world, fTx, fTy, ITEM_IDS.FIST);
  assert.equal(isRegistrySpecialBlock(furnaceCtx), true);
  assert.equal(blocksJoystickBreakRay(furnaceCtx), true);
  assert.equal(shouldSmartInteractOnTap(furnaceCtx), true);
  assert.equal(shouldInspectOnBlockedBreak(furnaceCtx), true);
  const furnaceAction = detectRegistrySmartContext(furnaceCtx);
  assert.equal(furnaceAction?.label, 'Stone Furnace');
  assert.equal(furnaceAction?.verb, 'Smelt');

  // Ore Crusher transitions: idle (breakable on fist tap) -> active (smart interact) -> ready (Collect badge)
  const cTx = 14;
  const cTy = 18;
  world.fg[tileIndexIn(world, cTx, cTy)] = ITEM_IDS.ORE_CRUSHER;
  const crusherIdleCtx = buildTileRegistryContext(world, cTx, cTy, ITEM_IDS.FIST);
  assert.equal(isRegistrySpecialBlock(crusherIdleCtx), true);
  assert.equal(shouldSmartInteractOnTap(crusherIdleCtx), false);
  assert.equal(detectRegistrySmartContext(crusherIdleCtx)?.verb, 'Crush');

  world.oreCrushers[`${cTx},${cTy}`] = {
    x: cTx,
    y: cTy,
    ownerId: 'u1',
    recipeId: 'copper',
    batchQty: 1,
    startedAt: 1000,
    finishesAt: 2000,
    readyOutputItemId: 0,
    readyOutputQty: 0,
  };
  const crusherBusyCtx = buildTileRegistryContext(world, cTx, cTy, ITEM_IDS.FIST);
  assert.equal(shouldSmartInteractOnTap(crusherBusyCtx), true);
  assert.equal(detectRegistrySmartContext(crusherBusyCtx)?.verb, 'Inspect');

  world.oreCrushers[`${cTx},${cTy}`].recipeId = null;
  world.oreCrushers[`${cTx},${cTy}`].readyOutputItemId = ITEM_IDS.COPPER_FRAGMENT;
  world.oreCrushers[`${cTx},${cTy}`].readyOutputQty = 4;
  const crusherReadyCtx = buildTileRegistryContext(world, cTx, cTy, ITEM_IDS.FIST);
  assert.equal(shouldSmartInteractOnTap(crusherReadyCtx), true);
  const crusherReadyBadge = detectRegistrySmartContext(crusherReadyCtx);
  assert.equal(crusherReadyBadge?.verb, 'Collect');
  assert.equal(crusherReadyBadge?.tone, 'emerald');

  // Background Fish Archive & Guestbook require AIR in foreground to smart-badge
  const aTx = 16;
  const aTy = 18;
  world.fg[tileIndexIn(world, aTx, aTy)] = ITEM_IDS.AIR;
  world.bg[tileIndexIn(world, aTx, aTy)] = ITEM_IDS.FISH_ARCHIVE;
  const archiveCtx = buildTileRegistryContext(world, aTx, aTy, ITEM_IDS.FIST);
  assert.equal(isRegistrySpecialBlock(archiveCtx), true);
  assert.equal(shouldSmartInteractOnTap(archiveCtx), true);
  assert.equal(detectRegistrySmartContext(archiveCtx)?.label, 'Fish Archive');

  const gTx = 17;
  const gTy = 18;
  world.fg[tileIndexIn(world, gTx, gTy)] = ITEM_IDS.AIR;
  world.bg[tileIndexIn(world, gTx, gTy)] = ITEM_IDS.GUESTBOOK;
  const guestbookCtx = buildTileRegistryContext(world, gTx, gTy, ITEM_IDS.FIST);
  assert.equal(isRegistrySpecialBlock(guestbookCtx), true);
  assert.equal(shouldInspectOnBlockedBreak(guestbookCtx), true);
  assert.equal(detectRegistrySmartContext(guestbookCtx)?.label, 'Guestbook');

  // Display block smart-interacts only when an item is displayed
  const dTx = 19;
  const dTy = 18;
  world.fg[tileIndexIn(world, dTx, dTy)] = ITEM_IDS.DISPLAY_BLOCK;
  const dispEmptyCtx = buildTileRegistryContext(world, dTx, dTy, ITEM_IDS.FIST);
  assert.equal(shouldSmartInteractOnTap(dispEmptyCtx), false);
  world.displayBlocks[`${dTx},${dTy}`] = {
    x: dTx,
    y: dTy,
    ownerId: 'u1',
    ownerName: 'Tester',
    item: { itemId: ITEM_IDS.COPPER_INGOT, qty: 1 },
  };
  const dispFullCtx = buildTileRegistryContext(world, dTx, dTy, ITEM_IDS.FIST);
  assert.equal(shouldSmartInteractOnTap(dispFullCtx), true);

  // Matteragen ready requires punch to collect (like ATM) and Wrench to inspect
  const mTx = 21;
  const mTy = 18;
  world.fg[tileIndexIn(world, mTx, mTy)] = ITEM_IDS.MATTERAGEN_BOTANICAL;
  world.matteragenEngines[`${mTx},${mTy}`] = {
    x: mTx,
    y: mTy,
    typeId: ITEM_IDS.MATTERAGEN_BOTANICAL,
    level: 1,
    active: true,
    placedAtMs: 0,
    lastHarvestMs: 0,
    isReady: true,
    storedDrops: [],
  };
  const matCtx = buildTileRegistryContext(world, mTx, mTy, ITEM_IDS.FIST);
  assert.equal(isRegistrySpecialBlock(matCtx), true);
  assert.equal(blocksJoystickBreakRay(matCtx), true);
  assert.equal(shouldSmartInteractOnTap(matCtx), false);
  assert.equal(detectRegistrySmartContext(matCtx)?.verb, 'Collect');
  assert.equal(detectRegistrySmartContext(matCtx)?.actionKind, 'harvest');

  // Wearable Mannequin: passable foreground block with 8 canonical wearable slots
  const mqDef = getItemDef(ITEM_IDS.MANNEQUIN);
  assert.equal(mqDef?.category, 'interactive');
  assert.equal(mqDef?.collision, 'none');
  assert.equal(mqDef?.transparent, true);
  assert.deepEqual(MANNEQUIN_SLOT_KEYS, ['head', 'face', 'torso', 'back', 'hand', 'legs', 'feet', 'aura']);

  world.mannequinBlocks ??= {};
  const mqTx = 23;
  const mqTy = 18;
  world.fg[tileIndexIn(world, mqTx, mqTy)] = ITEM_IDS.MANNEQUIN;
  const mqEmptyCtx = buildTileRegistryContext(world, mqTx, mqTy, ITEM_IDS.FIST);
  assert.equal(isRegistrySpecialBlock(mqEmptyCtx), true);
  assert.equal(shouldSmartInteractOnTap(mqEmptyCtx), false);
  assert.equal(shouldInspectOnBlockedBreak(mqEmptyCtx), true);
  assert.equal(detectRegistrySmartContext(mqEmptyCtx)?.label, 'Mannequin');
  assert.equal(detectRegistrySmartContext(mqEmptyCtx)?.verb, 'Dress');

  const normalizedSlots = normalizeMannequinSlots({
    helmet: { itemId: ITEM_IDS.WEAR_GOLD_CROWN, qty: 1 },
    chest: { itemId: ITEM_IDS.WEAR_ASTRO_SUIT, qty: 1 },
    handItem: { itemId: ITEM_IDS.IRON_PICKAXE, qty: 1, durability: 88, maxDurability: 100 },
  });
  assert.equal(normalizedSlots.head?.itemId, ITEM_IDS.WEAR_GOLD_CROWN);
  assert.equal(normalizedSlots.torso?.itemId, ITEM_IDS.WEAR_ASTRO_SUIT);
  assert.equal(normalizedSlots.hand?.itemId, ITEM_IDS.IRON_PICKAXE);
  assert.equal(normalizedSlots.hand?.durability, 88);

  world.mannequinBlocks[`${mqTx},${mqTy}`] = {
    x: mqTx,
    y: mqTy,
    ownerId: 'u1',
    ownerName: 'Tester',
    slots: normalizedSlots,
  };
  const mqDressedCtx = buildTileRegistryContext(world, mqTx, mqTy, ITEM_IDS.FIST);
  assert.equal(shouldSmartInteractOnTap(mqDressedCtx), true);

  // Blocked break while dressed, allowed break once emptied by owner
  const playerCtx = { id: 'u1', x: mqTx * 60, y: mqTy * 60 };
  const breakWhileDressed = canBreakTile(world, playerCtx, mqTx, mqTy);
  assert.equal(breakWhileDressed.ok, false);
  assert.match(breakWhileDressed.reason ?? '', /Unequip all wearable items/);

  world.mannequinBlocks[`${mqTx},${mqTy}`].slots = {};
  const breakWhenEmpty = canBreakTile(world, playerCtx, mqTx, mqTy);
  assert.equal(breakWhenEmpty.ok, true);
});

test('visual player model outline collision excludes overhead nameplate zone and padded side margins', () => {
  assert.equal(PLAYER_WIDTH, 55);
  assert.equal(PLAYER_HEIGHT, 119);
  assert.equal(PLAYER_VISUAL_TOP_OFFSET, 35);
  assert.equal(PLAYER_VISUAL_HEIGHT, 84);
  assert.equal(PLAYER_VISUAL_HEAD_CROWN_HALF_W, 13);
  assert.equal(PLAYER_VISUAL_HEAD_HALF_W, 16);
  assert.equal(PLAYER_VISUAL_BODY_HALF_W, 18);

  const world = generateWorld('VISUAL_COLLISION_TEST');
  for (let x = 40; x <= 55; x++) {
    for (let y = 26; y <= 30; y++) {
      world.fg[tileIndex(x, y)] = ITEM_IDS.AIR;
    }
    world.fg[tileIndex(x, 31)] = ITEM_IDS.GP_DIRT;
  }

  // 1) Ceiling collision occurs strictly at the visual head crown outline (body.y + 35), allowing the Nameplate (0..35) into the ceiling tile
  world.fg[tileIndex(46, 28)] = ITEM_IDS.GP_ROCK;
  const jumpBody = createPlayerBody(46, 30);
  jumpBody.grounded = true;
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
  const ceilingBottomY = 29 * TILE_SIZE;
  assert.ok(minBodyY < ceilingBottomY - 20, 'Nameplate region (body.y .. body.y + 35) must not collide with ceiling');
  assert.ok(
    minVisualTopY >= ceilingBottomY - 0.05 && minVisualTopY <= ceilingBottomY + 2,
    'Visual head crown outline (body.y + 35) must stop flush at ceiling bottom'
  );

  // 2) Horizontal wall stops the visual body outline (centerX + 18) flush against the tile face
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
    'Visual body outline must stop flush against solid wall without invisible side box padding'
  );

  // 3) playerOverlapsTile ignores the top 35px nameplate air region
  const samplePlayer = {
    id: 'p_vis',
    x: 45 * TILE_SIZE + (TILE_SIZE - PLAYER_WIDTH) * 0.5,
    y: 29 * TILE_SIZE - 20,
  };
  assert.equal(playerOverlapsTile(samplePlayer, 45, 28), false);
  assert.equal(playerOverlapsTile(samplePlayer, 45, 29), true);
});

test('Existing 6 and 9 new Shifter Orb sceneries coexist in SCENERY_THEME_SPECS and GEM_STORE_LISTINGS', () => {
  // Baseline + 6 existing Shifter Orbs + 9 new Shifter Orbs = 16 active Scenery Theme Specs
  assert.equal(SCENERY_THEME_SPECS.length, 16);
  assert.equal(SCENERY_THEME_SPECS[0]?.theme, 'baseline');
  assert.equal(SCENERY_THEME_SPECS[0]?.orbItemId, ITEM_IDS.SHIFTER_ORB_BASELINE);

  const existingOrbs = SCENERY_THEME_SPECS.slice(1, 7);
  assert.deepEqual(
    existingOrbs.map((s) => s.orbItemId),
    [
      ITEM_IDS.SHIFTER_ORB_DEEP_SPACE,
      ITEM_IDS.SHIFTER_ORB_ASTEROID_RAIN,
      ITEM_IDS.SHIFTER_ORB_EVENT_HORIZON,
      ITEM_IDS.SHIFTER_ORB_ABYSSAL_TRENCH,
      ITEM_IDS.SHIFTER_ORB_CYBER_SYNTH,
      ITEM_IDS.SHIFTER_ORB_CELESTIAL_SANCTUARY,
    ]
  );

  const selectedOrbs = SCENERY_THEME_SPECS.slice(7);
  assert.deepEqual(
    selectedOrbs.map((s) => s.conceptNumber),
    [1, 2, 4, 7, 13, 14, 15, 17, 20]
  );
  assert.deepEqual(
    selectedOrbs.map((s) => s.theme),
    [
      'aurora_horizon',
      'solar_flare',
      'nebula_drift',
      'frozen_expanse',
      'autumn_valley',
      'cherry_blossom',
      'industrial_skyline',
      'radiation_zone',
      'red_giant_dyson_sphere',
    ]
  );
  assert.deepEqual(
    selectedOrbs.map((s) => s.orbItemId),
    [
      ITEM_IDS.SHIFTER_ORB_AURORA_HORIZON,
      ITEM_IDS.SHIFTER_ORB_SOLAR_FLARE,
      ITEM_IDS.SHIFTER_ORB_NEBULA_DRIFT,
      ITEM_IDS.SHIFTER_ORB_FROZEN_EXPANSE,
      ITEM_IDS.SHIFTER_ORB_AUTUMN_VALLEY,
      ITEM_IDS.SHIFTER_ORB_CHERRY_BLOSSOM,
      ITEM_IDS.SHIFTER_ORB_INDUSTRIAL_SKYLINE,
      ITEM_IDS.SHIFTER_ORB_RADIATION_ZONE,
      ITEM_IDS.SHIFTER_ORB_RED_GIANT,
    ]
  );

  const uniqueSignatureLabels = new Set(selectedOrbs.map((s) => s.signatureEventLabel));
  assert.equal(uniqueSignatureLabels.size, 9, 'Each of the 9 Shifter Orbs must have a distinct signature event label');

  for (const spec of [...existingOrbs, ...selectedOrbs]) {
    assert.equal(isShifterOrbItem(spec.orbItemId), true);
    assert.equal(getSceneryThemeForOrb(spec.orbItemId), spec.theme);
    assert.equal(getSceneryThemeSpec(spec.theme).name, spec.name);
    const itemDef = getItemDef(spec.orbItemId);
    assert.ok(itemDef, `Catalog definition must exist for orb ${spec.orbItemId}`);
    assert.equal(itemDef.category, 'consumable');
    const listing = GEM_STORE_LISTINGS.find((l) => l.grants[0]?.itemId === spec.orbItemId);
    assert.ok(listing, `Gem Store listing must exist for ${spec.name}`);
  }

  // Signature event envelope transitions smoothly between active event window (0..duration) and ambient window (duration..period)
  const idleEnv = computeSignatureEventEnvelope(12.0, 20, 6, 0, false);
  assert.equal(idleEnv.active, false);
  assert.equal(idleEnv.intensity, 0);

  const peakEnv = computeSignatureEventEnvelope(3.0, 20, 6, 0, false);
  assert.equal(peakEnv.active, true);
  assert.ok(peakEnv.progress > 0.45 && peakEnv.progress < 0.55);
  assert.ok(peakEnv.intensity > 0.9);
});

test('Shifter Orb direct-tap targeting routes cleanly to Scenic Modulator without smart-interact hijack', () => {
  const world = generateWorld('SHIFTER_DIRECT_TAP_TEST');
  const mx = 20;
  const my = 18;
  world.fg[tileIndexIn(world, mx, my)] = ITEM_IDS.SCENIC_MODULATOR;
  const modCtx = buildTileRegistryContext(world, mx, my, ITEM_IDS.SHIFTER_ORB_AURORA_HORIZON);
  assert.equal(isRegistrySpecialBlock(modCtx), true);
  assert.equal(
    shouldSmartInteractOnTap(modCtx),
    false,
    'Holding a Shifter Orb and tapping Scenic Modulator must not open inspect; it must apply the orb directly'
  );
  assert.equal(isShifterOrbItem(ITEM_IDS.SHIFTER_ORB_AURORA_HORIZON), true);
});

test('30 Modern Processed Structural Blocks (1140..1159) and Background Walls (1160..1169) satisfy catalog, join, audio, compartment, and Admin-only rules', () => {
  const foregroundIds: number[] = [];
  for (let id = 1140; id <= 1159; id++) foregroundIds.push(id);
  const backgroundIds: number[] = [];
  for (let id = 1160; id <= 1169; id++) backgroundIds.push(id);
  const allModernIds = [...foregroundIds, ...backgroundIds];

  assert.equal(foregroundIds.length, 20);
  assert.equal(backgroundIds.length, 10);

  const standaloneIds = new Set<number>([
    ITEM_IDS.MODERN_STEEL_GIRDER,
    ITEM_IDS.MODERN_CORTEN_PLATE,
    ITEM_IDS.MODERN_REBAR_CONCRETE,
    ITEM_IDS.MODERN_HAZARD_CURB,
  ]);

  for (const id of foregroundIds) {
    const def = getItemDef(id);
    assert.ok(def, `Foreground modern block ${id} must exist in CATALOG`);
    assert.equal(def.category, 'foreground');
    assert.equal(def.collision, 'solid');
    assert.equal(def.placeable, true);
    assert.equal(def.breakable, true);
    assert.equal(def.stackLimit, 500);
    assert.equal(isRecessedBackgroundWall(id), false);
    const expectedJoin = standaloneIds.has(id) ? 'none' : '4-way';
    assert.equal(
      getTileJoinMode(id, 'fg'),
      expectedJoin,
      `Block ${def.key} should have fg join mode ${expectedJoin}`
    );
    assert.equal(
      classifyBackpackSlotCategory(id),
      'blocks',
      `Block ${def.key} must classify into Backpack 'blocks' compartment`
    );
  }

  // Curtain glass is transparent yet joins 4-way seamlessly
  assert.equal(getItemDef(ITEM_IDS.MODERN_CURTAIN_GLASS)?.transparent, true);
  assert.equal(getTileJoinMode(ITEM_IDS.MODERN_CURTAIN_GLASS, 'fg'), '4-way');

  for (const id of backgroundIds) {
    const def = getItemDef(id);
    assert.ok(def, `Background modern wall ${id} must exist in CATALOG`);
    assert.equal(def.category, 'background');
    assert.equal(def.collision, 'none');
    assert.equal(def.placeable, true);
    assert.equal(def.breakable, true);
    assert.equal(def.stackLimit, 500);
    assert.equal(isRecessedBackgroundWall(id), true);
    assert.equal(getTileJoinMode(id, 'bg'), '4-way');
    assert.equal(
      classifyBackpackSlotCategory(id),
      'blocks',
      `Wall ${def.key} must classify into Backpack 'blocks' compartment`
    );
  }

  // Material audio checks across mixed urban/industrial/wood/glass/stone materials
  assert.equal(getMaterialForItem(ITEM_IDS.MODERN_OAK_PLANK), 'wood');
  assert.equal(getMaterialForItem(ITEM_IDS.MODERN_WALNUT_TIMBER), 'wood');
  assert.equal(getMaterialForItem(ITEM_IDS.MODERN_WHITEWASH_PINE), 'wood');
  assert.equal(getMaterialForItem(ITEM_IDS.MODERN_CEDAR_SLAT_WALL), 'wood');
  assert.equal(getMaterialForItem(ITEM_IDS.MODERN_PARQUET_WALL), 'wood');

  assert.equal(getMaterialForItem(ITEM_IDS.MODERN_STEEL_GIRDER), 'metal');
  assert.equal(getMaterialForItem(ITEM_IDS.MODERN_CORRUGATED_ZINC), 'metal');
  assert.equal(getMaterialForItem(ITEM_IDS.MODERN_CORTEN_PLATE), 'metal');
  assert.equal(getMaterialForItem(ITEM_IDS.MODERN_COPPER_CLADDING), 'metal');
  assert.equal(getMaterialForItem(ITEM_IDS.MODERN_RIBBED_METAL_WALL), 'metal');
  assert.equal(getMaterialForItem(ITEM_IDS.MODERN_CONDUIT_WALL), 'metal');

  assert.equal(getMaterialForItem(ITEM_IDS.MODERN_CURTAIN_GLASS), 'glass');
  assert.equal(getMaterialForItem(ITEM_IDS.MODERN_FROSTED_GLASS_WALL), 'glass');

  assert.equal(getMaterialForItem(ITEM_IDS.MODERN_POURED_CONCRETE), 'stone');
  assert.equal(getMaterialForItem(ITEM_IDS.MODERN_RED_BRICK), 'stone');
  assert.equal(getMaterialForItem(ITEM_IDS.MODERN_CARRARA_MARBLE), 'stone');
  assert.equal(getMaterialForItem(ITEM_IDS.MODERN_ASPHALT_PAVING), 'stone');
  assert.equal(getMaterialForItem(ITEM_IDS.MODERN_PLASTER_WALL), 'stone');

  // Admin Panel only for now: none of the 30 items should appear in GEM_STORE_LISTINGS
  const modernSet = new Set<number>(allModernIds);
  for (const listing of GEM_STORE_LISTINGS) {
    for (const grant of listing.grants) {
      assert.equal(
        modernSet.has(grant.itemId),
        false,
        `Modern item ${grant.itemId} must remain Admin Panel only (not listed in Gem Store)`
      );
    }
  }
});




