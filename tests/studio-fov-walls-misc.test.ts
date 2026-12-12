import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, ITEM_IDS, validateCatalogReferences } from '../src/game/catalog.ts';
import { DEFAULT_GAME_CONFIG, sanitizeGameConfig } from '../src/game/config.ts';
import {
  clampZoomViewIndex,
  computeViewportFitFactor,
  DEFAULT_ZOOM_VIEW,
  getZoomViewPreset,
  resolveUniversalViewScale,
  ZOOM_VIEW_PRESETS,
} from '../src/game/orientation.ts';
import { getTileJoinGroup, getTileJoinMode, isRecessedBackgroundWall } from '../src/game/textureOverrides.ts';

test('Universal FOV normalization & 5-view instant zoom presets match exact specification', () => {
  assert.equal(DEFAULT_ZOOM_VIEW, 2);
  assert.equal(ZOOM_VIEW_PRESETS.length, 5);

  // Exact multipliers relative to View 2 (System Standard Default = 1.00):
  // View 1: +22% (1.22), View 2: Default (1.00), View 3: -10% (0.90),
  // View 4: -20% from View 2 (0.80, NOT relative to View 3),
  // View 5: -27.5% from View 2 (0.725, NOT relative to View 4).
  assert.equal(getZoomViewPreset(1).multiplier, 1.22);
  assert.equal(getZoomViewPreset(2).multiplier, 1.0);
  assert.equal(getZoomViewPreset(3).multiplier, 0.9);
  assert.equal(getZoomViewPreset(4).multiplier, 0.8);
  assert.equal(getZoomViewPreset(5).multiplier, 0.725);

  assert.equal(clampZoomViewIndex(0), 1);
  assert.equal(clampZoomViewIndex(99), 5);
  assert.equal(clampZoomViewIndex(3.4), 3);

  // Area-normalized universal FOV: visible world area (W*H / scale^2) stays constant across screen sizes
  const canonicalArea = (1280 * 720) / (resolveUniversalViewScale(2, 1280, 720) ** 2);
  const screens: Array<[number, number]> = [
    [1920, 1080],
    [1440, 900],
    [960, 540],
    [800, 600],
    [390, 844],
  ];

  for (const [w, h] of screens) {
    const scaleV2 = resolveUniversalViewScale(2, w, h);
    const visibleArea = (w * h) / (scaleV2 ** 2);
    assert.ok(
      Math.abs(visibleArea - canonicalArea) / canonicalArea < 0.01,
      `Expected universal visible world area on ${w}x${h} (got ${visibleArea.toFixed(0)} vs ${canonicalArea.toFixed(0)})`
    );

    // Relative zoom ratios across views must stay exact on every viewport
    const s1 = resolveUniversalViewScale(1, w, h);
    const s3 = resolveUniversalViewScale(3, w, h);
    const s4 = resolveUniversalViewScale(4, w, h);
    const s5 = resolveUniversalViewScale(5, w, h);
    assert.ok(Math.abs(s1 / scaleV2 - 1.22) < 0.002);
    assert.ok(Math.abs(s3 / scaleV2 - 0.9) < 0.002);
    assert.ok(Math.abs(s4 / scaleV2 - 0.8) < 0.002);
    assert.ok(Math.abs(s5 / scaleV2 - 0.725) < 0.002);
  }

  assert.equal(computeViewportFitFactor(1280, 720), 1);
  assert.ok(Math.abs(computeViewportFitFactor(1920, 1080) - 1.5) < 1e-6);
});

test('sanitizeGameConfig preserves valid textureOverride PNG data URLs and strips malformed ones', () => {
  const validPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const cfg = sanitizeGameConfig({
    ...DEFAULT_GAME_CONFIG,
    itemOverrides: {
      [ITEM_IDS.GP_DIRT]: {
        textureOverride: {
          dataUrl: validPng,
          width: 32,
          height: 32,
          updatedAt: 1700000000000,
          updatedBy: 'AdminUser',
        },
      },
      [ITEM_IDS.GP_BRICKS]: {
        textureOverride: {
          dataUrl: 'javascript:alert(1)',
          width: 32,
          height: 32,
          updatedAt: 1700000000000,
        },
      },
      [ITEM_IDS.GP_GRASS]: {
        textureOverride: {
          dataUrl: 'data:image/png;base64,' + 'A'.repeat(30000),
          width: 32,
          height: 32,
          updatedAt: 1700000000000,
        },
      },
    },
  });

  const dirtOverride = cfg.itemOverrides[ITEM_IDS.GP_DIRT]?.textureOverride;
  assert.ok(dirtOverride, 'Valid PNG textureOverride should be preserved');
  assert.equal(dirtOverride.dataUrl, validPng);
  assert.equal(dirtOverride.width, 32);
  assert.equal(dirtOverride.height, 32);
  assert.equal(dirtOverride.updatedBy, 'AdminUser');

  assert.equal(
    cfg.itemOverrides[ITEM_IDS.GP_BRICKS]?.textureOverride,
    undefined,
    'Non-PNG/XSS dataUrl must be stripped'
  );
  assert.equal(
    cfg.itemOverrides[ITEM_IDS.GP_GRASS]?.textureOverride,
    undefined,
    'Oversized textureOverride payload (>24KB) must be stripped'
  );
});

test('Universal recessed background wall classifier & 4-way seamless border join groups behave logically', () => {
  // All passive category === 'background' walls are universally recessed
  const interactiveBgIds = new Set<number>([
    ITEM_IDS.PIXOBYTE_DIGICHANGE,
    ITEM_IDS.GP_DOOR,
    ITEM_IDS.GP_DUNGEON_DOOR,
    557,
    ITEM_IDS.GUESTBOOK,
    ITEM_IDS.FISH_ARCHIVE,
    1112,
    ITEM_IDS.STONE_FURNACE,
  ]);
  const passiveWalls = Object.values(CATALOG).filter(
    (def) =>
      def.category === 'background' &&
      def.id !== ITEM_IDS.BG_SKY &&
      !interactiveBgIds.has(def.id)
  );
  assert.ok(passiveWalls.length > 0, 'Catalog must contain passive background wall blocks');
  for (const wall of passiveWalls) {
    assert.equal(
      isRecessedBackgroundWall(wall.id),
      true,
      `Passive wall ${wall.name} (#${wall.id}) must be treated as a recessed background wall`
    );
    assert.equal(
      getTileJoinGroup(wall.id, 'bg'),
      `bg:${wall.id}`,
      `Passive wall ${wall.name} (#${wall.id}) must seamlessly join matching wall neighbors`
    );
  }

  // Interactive background terminals, doors/portals, and foreground solids are NOT recessed background walls
  assert.equal(isRecessedBackgroundWall(ITEM_IDS.PIXOBYTE_DIGICHANGE), false);
  assert.equal(isRecessedBackgroundWall(ITEM_IDS.GP_DOOR), false);
  assert.equal(isRecessedBackgroundWall(ITEM_IDS.GP_DUNGEON_DOOR), false);
  assert.equal(isRecessedBackgroundWall(ITEM_IDS.ENTRANCE_PORTAL), false);
  assert.equal(isRecessedBackgroundWall(ITEM_IDS.GP_DIRT), false);
  assert.equal(isRecessedBackgroundWall(ITEM_IDS.GP_BRICKS), false);

  // Soil blocks (Dirt + Grass) share a join group so grass top + dirt below blend seamlessly
  assert.equal(getTileJoinGroup(ITEM_IDS.GP_DIRT, 'fg'), 'fg:soil_earth');
  assert.equal(getTileJoinGroup(ITEM_IDS.GP_GRASS, 'fg'), 'fg:soil_earth');

  // Matching structural solid blocks join seamlessly; standalone props/doors/glass stay individually framed
  assert.equal(getTileJoinGroup(ITEM_IDS.GP_BRICKS, 'fg'), `fg:${ITEM_IDS.GP_BRICKS}`);
  assert.equal(getTileJoinGroup(ITEM_IDS.GP_DOOR, 'fg'), null);
  assert.equal(getTileJoinGroup(ITEM_IDS.GP_SIGN, 'fg'), null);
  assert.equal(getTileJoinGroup(ITEM_IDS.GP_GLASS_PANE, 'fg'), null);
  assert.equal(getTileJoinGroup(ITEM_IDS.WORLD_CORE, 'fg'), null);

  // All 4 Sci-Fi platforms fuse horizontally; Sci-Fi Viewglass & hull blocks join 4-way; standalone crates stay unmerged
  for (const platId of [
    ITEM_IDS.SCIFI_HOVER_PLATFORM,
    ITEM_IDS.SCIFI_HOLO_CATWALK,
    ITEM_IDS.SCIFI_GRATE_DECK,
    ITEM_IDS.SCIFI_MAGRAIL_BRIDGE,
  ]) {
    assert.equal(getTileJoinMode(platId, 'fg'), 'horizontal', `Sci-Fi platform #${platId} must merge horizontally`);
    assert.equal(getTileJoinGroup(platId, 'fg'), `fg-plat:${platId}`);
  }
  for (const blockId of [
    ITEM_IDS.SCIFI_ORBITAL_HULL,
    ITEM_IDS.SCIFI_AIRLOCK_FRAME,
    ITEM_IDS.SCIFI_CRYO_PANEL,
    ITEM_IDS.SCIFI_SOLAR_LATTICE,
    ITEM_IDS.SCIFI_VIEWGLASS,
    ITEM_IDS.SCIFI_ION_CONDUIT,
    ITEM_IDS.SCIFI_AEGIS_ARMOR,
    ITEM_IDS.SCIFI_PULSE_CONDUIT,
    ITEM_IDS.SCIFI_AMBER_PLATING,
    ITEM_IDS.SCIFI_CARBON_LATTICE,
  ]) {
    assert.equal(getTileJoinMode(blockId, 'fg'), '4-way', `Sci-Fi block #${blockId} must merge 4-way seamlessly`);
  }
  assert.equal(getTileJoinMode(ITEM_IDS.SCIFI_REACTOR_CUBE, 'fg'), 'none');
  assert.equal(getTileJoinMode(ITEM_IDS.SCIFI_SUPPLY_CRATE, 'fg'), 'none');
});

test('All Misc items (950..989) are completely purged from CATALOG with zero dangling references', () => {
  for (let id = 950; id <= 989; id++) {
    assert.equal(CATALOG[id], undefined, `Misc item #${id} must not exist in CATALOG`);
  }
  const miscEntries = Object.values(CATALOG).filter((item) => item.category === 'misc');
  assert.equal(miscEntries.length, 0, 'No category === "misc" entries may remain in CATALOG');

  const check = validateCatalogReferences();
  assert.equal(check.valid, true, `Catalog validation failed: ${check.warnings.join('; ')}`);
});
