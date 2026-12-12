import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CATALOG,
  GEM_STORE_LISTINGS,
  ITEM_IDS,
  isStandardBaselineBlock,
  rollStoreRandomPool,
  validateCatalogReferences,
} from '../src/game/catalog.ts';
import {
  getTileJoinGroup,
  getTileJoinMode,
  isRecessedBackgroundWall,
} from '../src/game/textureOverrides.ts';
import {
  computeTileFitRect,
  isEnhancedGeneratorItem,
  MATTERAGEN_SPRITE_ASSETS,
} from '../src/game/generatorSprites.ts';
import { sanitizeGameConfig } from '../src/game/config.ts';
import { TILE_SIZE } from '../src/game/constants.ts';
import { AuthoritativeWorldStore } from '../server/worldStore.ts';

const MERGABLE_BLOCKS = [
  ITEM_IDS.SCIFI_AEGIS_ARMOR,
  ITEM_IDS.SCIFI_PULSE_CONDUIT,
  ITEM_IDS.SCIFI_AMBER_PLATING,
  ITEM_IDS.SCIFI_CARBON_LATTICE,
] as const;

const SINGLE_CHUNK_BLOCKS = [
  ITEM_IDS.SCIFI_REACTOR_CUBE,
  ITEM_IDS.SCIFI_SUPPLY_CRATE,
] as const;

const BG_WALLS = [
  ITEM_IDS.SCIFI_RIBBING_BG,
  ITEM_IDS.SCIFI_CIRCUIT_BG,
  ITEM_IDS.SCIFI_AMBER_BAY_BG,
  ITEM_IDS.SCIFI_GRATE_BG,
  ITEM_IDS.SCIFI_COOLANT_BG,
] as const;

const DECO_PROPS = [
  ITEM_IDS.SCIFI_HOLO_PROJECTOR,
  ITEM_IDS.SCIFI_RELAY_CONSOLE,
  ITEM_IDS.SCIFI_STASIS_POD,
  ITEM_IDS.SCIFI_BEACON_LAMP,
  ITEM_IDS.SCIFI_COMM_ANTENNA,
] as const;

const MERGABLE_PLATFORMS = [
  ITEM_IDS.SCIFI_GRATE_DECK,
  ITEM_IDS.SCIFI_MAGRAIL_BRIDGE,
] as const;

const SCIFI_SIGNS = [
  ITEM_IDS.SCIFI_HOLO_SIGN,
  ITEM_IDS.SCIFI_HAZARD_SIGN,
  ITEM_IDS.SCIFI_WAYFINDER_SIGN,
] as const;

const ALL_21_EXPANSION_IDS = [
  ...MERGABLE_BLOCKS,
  ...SINGLE_CHUNK_BLOCKS,
  ...BG_WALLS,
  ...DECO_PROPS,
  ...MERGABLE_PLATFORMS,
  ...SCIFI_SIGNS,
];

test('Sci-Fi expansion registers all 21 decorative items with exact categories, collisions, and 12.5% baseline drops', () => {
  assert.equal(ALL_21_EXPANSION_IDS.length, 21);
  assert.equal(new Set(ALL_21_EXPANSION_IDS).size, 21);
  const validation = validateCatalogReferences();
  assert.equal(validation.valid, true, `Catalog warnings: ${validation.warnings.join('; ')}`);

  for (const id of ALL_21_EXPANSION_IDS) {
    const def = CATALOG[id];
    assert.ok(def, `Expected item ${id} in CATALOG`);
    assert.equal(def.gemValue, 0, `${def.name} should have decorative gemValue 0`);
    assert.equal(def.xpValue, 1, `${def.name} should have decorative xpValue 1`);
    assert.equal(def.stackLimit, 500, `${def.name} should stack to 500`);
    assert.equal(isStandardBaselineBlock(def), true, `${def.name} should be standard decorative baseline`);
    assert.ok(def.drops, `${def.name} should define drops`);
    assert.equal(def.drops.length, 1);
    assert.equal(def.drops[0].itemId, id);
    assert.equal(def.drops[0].chance, 0.125);
  }

  for (const id of [...MERGABLE_BLOCKS, ...SINGLE_CHUNK_BLOCKS]) {
    assert.equal(CATALOG[id].category, 'foreground');
    assert.equal(CATALOG[id].collision, 'solid');
  }
  for (const id of BG_WALLS) {
    assert.equal(CATALOG[id].category, 'background');
    assert.equal(CATALOG[id].collision, 'none');
    assert.equal(isRecessedBackgroundWall(id), true);
  }
  for (const id of DECO_PROPS) {
    assert.equal(CATALOG[id].category, 'foreground');
    assert.equal(CATALOG[id].collision, 'none');
    assert.equal(CATALOG[id].transparent, true);
  }
  for (const id of MERGABLE_PLATFORMS) {
    assert.equal(CATALOG[id].category, 'foreground');
    assert.equal(CATALOG[id].collision, 'platform');
    assert.equal(CATALOG[id].transparent, true);
  }
  for (const id of SCIFI_SIGNS) {
    assert.equal(CATALOG[id].category, 'interactive');
    assert.equal(CATALOG[id].collision, 'none');
    assert.equal(CATALOG[id].transparent, true);
    assert.ok(CATALOG[id].key.includes('sign'), `${CATALOG[id].key} must contain 'sign' for Wrench editing`);
  }
});

test('Sci-Fi expansion tile join modes enforce 4-way, single-chunk none, recessed 4-way, horizontal platform, and prop/sign none', () => {
  for (const id of MERGABLE_BLOCKS) {
    assert.equal(getTileJoinMode(id, 'fg'), '4-way');
    assert.equal(getTileJoinGroup(id, 'fg'), `fg:${id}`);
  }
  for (const id of SINGLE_CHUNK_BLOCKS) {
    assert.equal(getTileJoinMode(id, 'fg'), 'none');
    assert.equal(getTileJoinGroup(id, 'fg'), null);
  }
  for (const id of BG_WALLS) {
    assert.equal(getTileJoinMode(id, 'bg'), '4-way');
    assert.equal(getTileJoinGroup(id, 'bg'), `bg:${id}`);
  }
  for (const id of MERGABLE_PLATFORMS) {
    assert.equal(getTileJoinMode(id, 'fg'), 'horizontal');
    assert.equal(getTileJoinGroup(id, 'fg'), `fg-plat:${id}`);
  }
  for (const id of [...DECO_PROPS, ...SCIFI_SIGNS]) {
    assert.equal(getTileJoinMode(id, 'fg'), 'none');
    assert.equal(getTileJoinGroup(id, 'fg'), null);
  }
});

test('Sci-Fi Gem Store pools scatter all 21 expansion items across the 2 existing packs with weighted sampling without replacement', () => {
  const hull = GEM_STORE_LISTINGS.find((l) => l.id === 'store_scifi_infusion_hull');
  const command = GEM_STORE_LISTINGS.find((l) => l.id === 'store_scifi_infusion_command');
  assert.ok(hull?.randomPool, 'Hull pack should define randomPool');
  assert.ok(command?.randomPool, 'Command pack should define randomPool');
  assert.equal(hull.randomPool.rolls, 4);
  assert.equal(command.randomPool.rolls, 4);

  const unionIds = new Set<number>([
    ...hull.randomPool.entries.map((e) => e.itemId),
    ...command.randomPool.entries.map((e) => e.itemId),
  ]);
  for (const id of ALL_21_EXPANSION_IDS) {
    assert.ok(unionIds.has(id), `Expansion item ${id} (${CATALOG[id].name}) missing from Sci-Fi Gem Store pools`);
  }

  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (const pack of [hull, command]) {
    const rolled = rollStoreRandomPool(pack.randomPool!, rng);
    assert.equal(rolled.length, 4);
    assert.equal(new Set(rolled.map((r) => r.itemId)).size, 4, 'Random pool rolls must be distinct');
    for (const grant of rolled) {
      const entry = pack.randomPool!.entries.find((e) => e.itemId === grant.itemId);
      assert.ok(entry);
      assert.ok(grant.qty >= entry.minQty && grant.qty <= entry.maxQty);
    }
  }
});

test('sanitizeGameConfig preserves custom randomPools and backfills pools onto legacy persisted Sci-Fi packs', () => {
  const legacyCfg = sanitizeGameConfig({
    storeListings: [
      {
        id: 'store_scifi_infusion_hull',
        section: 'blocks',
        name: 'Sci-Fi Hull Pack',
        description: 'Legacy description',
        iconItemId: ITEM_IDS.SCIFI_ORBITAL_HULL,
        gemPrice: 85,
        grants: [{ itemId: ITEM_IDS.SCIFI_ORBITAL_HULL, qty: 20 }],
      },
      {
        id: 'store_scifi_infusion_command',
        section: 'blocks',
        name: 'Sci-Fi Command Pack',
        description: 'Legacy command description',
        iconItemId: ITEM_IDS.SCIFI_AIRLOCK_DOOR,
        gemPrice: 120,
        grants: [{ itemId: ITEM_IDS.SCIFI_AIRLOCK_DOOR, qty: 2 }],
      },
    ],
  });

  const hull = legacyCfg.storeListings?.find((l) => l.id === 'store_scifi_infusion_hull');
  const cmd = legacyCfg.storeListings?.find((l) => l.id === 'store_scifi_infusion_command');
  assert.equal(hull?.randomPool?.rolls, 4);
  assert.equal(hull?.randomPool?.entries.length, 11);
  assert.equal(cmd?.randomPool?.rolls, 4);
  assert.equal(cmd?.randomPool?.entries.length, 10);
});

test('AuthoritativeWorldStore handleBuyGemStore rolls randomized Sci-Fi bonus drops and validates inventory space before deducting Gems', () => {
  const store = new AuthoritativeWorldStore();
  const suffix = Math.random().toString(36).slice(2, 8);
  const reg = store.registerAccount({
    username: `SciFi${suffix}`,
    email: `scifi_${suffix}@test.local`,
    password: 'password123',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;
  const player = reg.account;
  player.gems = 500;
  player.inventory = [];

  const hullListing = GEM_STORE_LISTINGS.find((l) => l.id === 'store_scifi_infusion_hull')!;
  const buyHull = store.handleBuyGemStore(player, 'store_scifi_infusion_hull', `tx_hull_${suffix}`);
  assert.equal(buyHull.ok, true);
  if (!buyHull.ok) return;
  assert.match(buyHull.notice, /Bonus drops:/);
  assert.equal(player.gems, 500 - hullListing.gemPrice);
  assert.equal(
    player.inventory.length,
    hullListing.grants.length + hullListing.randomPool!.rolls,
    'Core grants + 4 distinct random drops should fill exact expected distinct inventory slots'
  );

  // Fill all 20 inventory slots with unrelated items so inventory fit check rejects BEFORE deducting gems
  player.inventory = [];
  for (let i = 0; i < 20; i++) {
    player.inventory.push({ itemId: 100 + i, qty: 1 });
  }
  const gemsBeforeFull = player.gems;
  const blocked = store.handleBuyGemStore(player, 'store_scifi_infusion_command', `tx_cmd_full_${suffix}`);
  assert.equal(blocked.ok, false);
  assert.equal(player.gems, gemsBeforeFull, 'Gems must not be deducted when inventory cannot fit rolled grants');
});

test('All 3 new Sci-Fi signs support placement and Wrench text editing in AuthoritativeWorldStore', () => {
  const store = new AuthoritativeWorldStore();
  const suffix = Math.random().toString(36).slice(2, 8);
  const reg = store.registerAccount({
    username: `Sign${suffix}`,
    email: `sign_${suffix}@test.local`,
    password: 'password123',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;
  const player = reg.account;
  const worldName = `SCIFI${suffix.toUpperCase()}`;
  const world = store.getOrCreateWorld(worldName);
  const w = world.state.width ?? 100;

  // Position player near target tiles so reach checks succeed
  world.players.set(player.id, {
    id: player.id,
    name: player.name,
    role: player.role,
    x: 11 * TILE_SIZE,
    y: 18 * TILE_SIZE,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    punching: false,
    placing: false,
    shirtColor: '#38bdf8',
    level: 1,
    equipped: {},
  });

  for (let i = 0; i < SCIFI_SIGNS.length; i++) {
    const signId = SCIFI_SIGNS[i];
    const tx = 10 + i;
    const ty = 18;
    world.state.fg[ty * w + tx] = ITEM_IDS.AIR;
    world.state.fg[(ty + 1) * w + tx] = ITEM_IDS.GP_DIRT;
    player.inventory.push({ itemId: signId, qty: 1 });

    const placed = store.handlePlaceTile(world, player, signId, tx, ty);
    assert.equal(placed.ok, true, `Should place sign ${signId}: ${!placed.ok ? placed.reason : ''}`);

    const msg = `DECK SECTOR ${i + 1}`;
    const edited = store.handleConfigureSign(world, player, tx, ty, msg);
    assert.equal(edited.ok, true, `Should Wrench-edit sign ${signId}`);
    assert.equal(world.state.signs?.[`${tx},${ty}`], msg);
  }
});

test('Redesigned Matteragen crystal-reactor sprites (551..555) render procedurally while ATM Machine (556) retains its external sprite asset', async () => {
  const { drawCatalogItemRaw30 } = await import('../src/game/catalogArt30.ts');
  const matteragenIds = [
    ITEM_IDS.MATTERAGEN_BOTANICAL,
    ITEM_IDS.MATTERAGEN_GEOMINERAL,
    ITEM_IDS.MATTERAGEN_LUMINESCENT,
    ITEM_IDS.MATTERAGEN_ARCANE,
    ITEM_IDS.MATTERAGEN_COSMIC,
  ] as const;

  for (const id of matteragenIds) {
    assert.equal(isEnhancedGeneratorItem(id), false, `Matteragen ${id} must now render procedurally without external PNG mapping`);
    assert.equal(MATTERAGEN_SPRITE_ASSETS[id], undefined);
    assert.equal(CATALOG[id].transparent, true, `Generator ${id} should be transparent for clean silhouette`);
    assert.equal(getTileJoinGroup(id, 'fg'), null, `Generator ${id} must never seam-blend with adjacent blocks`);

    let drawnOps = 0;
    const mockCtx = {
      fillStyle: '#000',
      strokeStyle: '#000',
      globalAlpha: 1,
      imageSmoothingEnabled: false,
      fillRect: () => {
        drawnOps += 1;
      },
      clearRect: () => {},
      drawImage: () => {},
    } as unknown as CanvasRenderingContext2D;
    assert.equal(drawCatalogItemRaw30(mockCtx, id, CATALOG[id]), true);
    assert.ok(drawnOps >= 15, `Procedural crystal-reactor Matteragen ${id} should emit rich pixel-art rects`);
  }

  // ATM Machine (556) must remain completely untouched in MATTERAGEN_SPRITE_ASSETS
  const atmPath = MATTERAGEN_SPRITE_ASSETS[ITEM_IDS.ATM_MACHINE];
  assert.ok(atmPath, 'ATM Machine (556) must remain registered in MATTERAGEN_SPRITE_ASSETS');
  assert.equal(isEnhancedGeneratorItem(ITEM_IDS.ATM_MACHINE), true);
  const atmDiskPath = path.join(process.cwd(), 'public', atmPath.replace(/^\/+/, ''));
  assert.equal(fs.existsSync(atmDiskPath), true, `ATM asset file must exist at ${atmDiskPath}`);

  // Uniform 1:1 aspect ratio preservation (never stretches non-uniformly)
  const fitNearSquare = computeTileFitRect(960, 1020, 240);
  assert.equal(fitNearSquare.dh, 240);
  assert.equal(fitNearSquare.dy, 0);
  assert.equal(fitNearSquare.dw, Math.round((960 * 240) / 1020));
  assert.equal(fitNearSquare.dx, Math.floor((240 - fitNearSquare.dw) / 2));

  const fitTall = computeTileFitRect(500, 1000, 60);
  assert.equal(fitTall.dh, 60);
  assert.equal(fitTall.dw, 30);
  assert.equal(fitTall.dx, 15);
  assert.equal(fitTall.dy, 0);
});

test('7 new Pickaxes, 6 new Fishing Rods, and retired items comply with Catalogue & Admin only rules', () => {
  const pickaxes = [
    [ITEM_IDS.WOODEN_BRANCHAXE, 'Wooden Branchaxe'],
    [ITEM_IDS.STONETIP_PICKAXE, 'Stonetip Pickaxe'],
    [ITEM_IDS.COOPER_PICKAXE, 'Cooper Pickaxe'],
    [ITEM_IDS.IRON_PICKAXE, 'Iron Pickaxe'],
    [ITEM_IDS.TITANIUM_PICKAXE, 'Titanium Pickaxe'],
    [ITEM_IDS.CRSTALIC_PICKAXE, 'Crstalic Pickaxe'],
    [ITEM_IDS.UNIVERSIUM_PICKAXE, 'Universium Pickaxe'],
  ] as const;

  for (const [id, expectedName] of pickaxes) {
    const def = CATALOG[id];
    assert.ok(def, `Pickaxe ${id} (${expectedName}) must exist in CATALOG`);
    assert.equal(def.name, expectedName);
    assert.equal(def.category, 'tool');
    assert.equal(def.toolKind, 'pickaxe');
    assert.ok((def.maxDurability ?? 0) > 0);
  }

  const rods = [
    [ITEM_IDS.TOY_OF_A_ROD, 'Toy of a Rod', 1],
    [ITEM_IDS.RUSTY_DUSTY_ROD, 'Rusty&Dusty Rod', 2],
    [ITEM_IDS.HOBBYIST_FISHING_ROD, 'Hobbyist Fishing Rod', 3],
    [ITEM_IDS.COMPETITIVE_FISHING_ROD, 'Competitive Fishing Rod', 4],
    [ITEM_IDS.REINFORCED_STRONGMAN_ROD, 'Reinforced Strongman Rod', 5],
    [ITEM_IDS.UNIVERSAL_MASTER_ROD, 'Universal Master Rod', 6],
  ] as const;

  for (const [id, expectedName, expectedRodType] of rods) {
    const def = CATALOG[id];
    assert.ok(def, `Rod ${id} (${expectedName}) must exist in CATALOG`);
    assert.equal(def.name, expectedName);
    assert.equal(def.category, 'tool');
    assert.equal(def.toolKind, 'rod');
    assert.equal(def.rodType, expectedRodType);
  }

  // Retired items must be absent from CATALOG
  const retiredIds = [101, 102, 121, 122, 123, 150, 151, 152, 220, 221, 222, 223, 224, 230, 231, 232];
  for (const retiredId of retiredIds) {
    assert.equal(CATALOG[retiredId], undefined, `Retired item ${retiredId} must be purged from CATALOG`);
  }

  const check = validateCatalogReferences();
  assert.equal(check.valid, true, `Catalog validation failed: ${check.warnings.join('; ')}`);
});

