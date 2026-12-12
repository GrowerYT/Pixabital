import test from 'node:test';
import assert from 'node:assert/strict';
import { getItemDef, ITEM_IDS } from '../../game/catalog.ts';
import {
  formatDurationShort,
  MAX_PINNED_INVENTORY_ITEMS,
  resolveInventoryItemMeta,
  togglePinnedItemId,
} from './inventoryItemMeta.ts';

test('resolveInventoryItemMeta derives clear role labels, grid tags, descriptions, and connected loops across item types', () => {
  // 1. Background wall receives BG disambiguation tag and clear role
  const bgMeta = resolveInventoryItemMeta({ itemId: ITEM_IDS.GP_CAVE_BACKGROUND, qty: 40 });
  assert.equal(bgMeta.gridTag?.code, 'BG');
  assert.equal(bgMeta.roleLabel, 'Background Wall');
  assert.ok(bgMeta.usageBadges.some((b) => b.label.includes('Behind Blocks')));
  assert.ok(bgMeta.stackFillRatio !== null && bgMeta.stackFillRatio > 0 && bgMeta.stackFillRatio <= 1);

  // 2. Slippery ice foreground block surfaces surface effect without redundant BG tag
  const iceDef = getItemDef(ITEM_IDS.GLACIER_ICE)!;
  const iceMeta = resolveInventoryItemMeta({ itemId: ITEM_IDS.GLACIER_ICE, qty: 100 });
  assert.equal(iceMeta.gridTag, null);
  assert.ok(iceMeta.roleLabel.includes('Slippery Ice'));
  assert.ok(iceMeta.description.length > 10);
  assert.equal(iceMeta.stackFillRatio, 100 / iceDef.stackLimit);

  // 3. Crop seed displays SEED tag, grow duration, and connected farming/sell loop
  const seedMeta = resolveInventoryItemMeta({ itemId: ITEM_IDS.CROP_SEED_RADISH, qty: 12 });
  assert.equal(seedMeta.gridTag?.code, 'SEED');
  assert.ok(seedMeta.roleLabel.includes('Crop Seed'));
  assert.ok(seedMeta.connectedLoop && seedMeta.connectedLoop.heading === 'Farming Loop');
  assert.ok(seedMeta.connectedLoop.steps.some((s) => s.includes('DigiBits')));

  // 4. Raw ore links directly to Ore Crusher -> Fragment -> Furnace Ingot pipeline
  const oreMeta = resolveInventoryItemMeta({ itemId: ITEM_IDS.RAW_COPPER_ORE, qty: 15 });
  assert.equal(oreMeta.roleLabel, 'Raw Ore Material');
  assert.ok(oreMeta.connectedLoop && oreMeta.connectedLoop.heading === 'Refining Pipeline');
  assert.ok(oreMeta.connectedLoop.steps.includes('Ore Crusher'));

  // 5. Fragment links to Stone Furnace ingot smelting
  const fragMeta = resolveInventoryItemMeta({ itemId: ITEM_IDS.COPPER_FRAGMENT, qty: 8 });
  assert.equal(fragMeta.roleLabel, 'Refining Material');
  assert.ok(fragMeta.connectedLoop && fragMeta.connectedLoop.heading === 'Smelting Pipeline');

  // 6. Individual caught fish displays depth, weight, gem value, and null stackFillRatio
  const fishMeta = resolveInventoryItemMeta({
    itemId: 260,
    qty: 1,
    fishInstanceId: 'fish_unit_1',
    fishWeightGrams: 1850,
    fishSizeTier: 'large',
    caughtDepth: 2,
    fishGemValue: 64,
  });
  assert.equal(fishMeta.gridTag, null);
  assert.equal(fishMeta.stackFillRatio, null);
  assert.equal(fishMeta.sortValue, 64);
  assert.ok(fishMeta.roleLabel.includes('Caught Fish'));
  assert.ok(fishMeta.connectedLoop?.steps.some((s) => s.includes('64 Gems')));

  // 7. Interactive machine receives MACH tag
  const furnaceMeta = resolveInventoryItemMeta({ itemId: ITEM_IDS.STONE_FURNACE, qty: 1 });
  assert.equal(furnaceMeta.gridTag?.code, 'MACH');
  assert.equal(furnaceMeta.roleLabel, 'Interactive Station');

  // 8. Scenery Shifter Orb receives ORB tag and sky theme loop
  const orbMeta = resolveInventoryItemMeta({
    itemId: ITEM_IDS.SHIFTER_ORB_AURORA_HORIZON,
    qty: 1,
  });
  assert.equal(orbMeta.gridTag?.code, 'ORB');
  assert.equal(orbMeta.roleLabel, 'Scenery Shifter Orb');
  assert.ok(orbMeta.connectedLoop?.heading === 'World Scenery');
});

test('togglePinnedItemId adds, removes, deduplicates, and caps pinned items cleanly', () => {
  let pins: number[] = [];
  pins = togglePinnedItemId(pins, ITEM_IDS.GP_DIRT);
  assert.deepEqual(pins, [ITEM_IDS.GP_DIRT]);

  pins = togglePinnedItemId(pins, ITEM_IDS.STONE_FURNACE);
  assert.deepEqual(pins, [ITEM_IDS.STONE_FURNACE, ITEM_IDS.GP_DIRT]);

  // Toggling an existing pin removes it
  pins = togglePinnedItemId(pins, ITEM_IDS.GP_DIRT);
  assert.deepEqual(pins, [ITEM_IDS.STONE_FURNACE]);

  // Capped at MAX_PINNED_INVENTORY_ITEMS
  let many: number[] = [];
  for (let i = 1; i <= MAX_PINNED_INVENTORY_ITEMS + 6; i++) {
    many = togglePinnedItemId(many, 1000 + i);
  }
  assert.equal(many.length, MAX_PINNED_INVENTORY_ITEMS);
});

test('formatDurationShort formats seconds, minutes, and hours cleanly', () => {
  assert.equal(formatDurationShort(45, 'sec'), '45s');
  assert.equal(formatDurationShort(125, 'sec'), '2m 5s');
  assert.equal(formatDurationShort(300_000, 'ms'), '5m');
  assert.equal(formatDurationShort(3660, 'sec'), '1h 1m');
});
