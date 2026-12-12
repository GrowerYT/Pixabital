import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEM_IDS } from '../../game/catalog.ts';
import type { InventorySlot } from '../../game/network.ts';
import {
  classifyBackpackSlotCategory,
  countBackpackSlotsByCategory,
  countWardrobeSlotsByGroup,
  filterBackpackSlotsByCategory,
  filterWardrobeVaultSlots,
  getWardrobeGroupForSocket,
  groupBackpackSlotsIntoShelves,
  matchesInventorySearch,
  resolveSlotTapIntent,
  sortBackpackSlots,
  sortWardrobeSlots,
} from './inventoryCompartments.ts';

test('classifyBackpackSlotCategory partitions blocks, utility, seeds/crops, ores/craft, consumables, and fish/baits accurately', () => {
  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.GP_DIRT), 'blocks');
  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.GP_CAVE_BACKGROUND), 'blocks');

  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.STONE_FURNACE), 'utility');
  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.STARTER_LOOTBOX), 'utility');
  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.SHIFTER_ORB_AURORA_HORIZON), 'utility');

  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.CROP_SEED_RADISH), 'seeds_crops');
  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.CROP_RADISH), 'seeds_crops');
  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.SEED_POT), 'seeds_crops');

  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.RAW_COPPER_ORE), 'ores_craft');
  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.RAW_COAL_ORE), 'ores_craft');

  assert.equal(classifyBackpackSlotCategory(ITEM_IDS.WORLD_BLAST), 'consumables');

  // Bait (240 = Earthworm Bait) & Fish (260 = Bluegill Sunfish)
  assert.equal(classifyBackpackSlotCategory(240), 'fish_bait');
  assert.equal(classifyBackpackSlotCategory(260), 'fish_bait');
});

test('filterBackpackSlotsByCategory and countBackpackSlotsByCategory isolate compartments without leaking wardrobe items', () => {
  const sampleInventory: InventorySlot[] = [
    { itemId: ITEM_IDS.FIST, qty: 1 },
    { itemId: ITEM_IDS.WRENCH, qty: 1 },
    { itemId: ITEM_IDS.GP_DIRT, qty: 45 },
    { itemId: ITEM_IDS.STONE_FURNACE, qty: 2 },
    { itemId: ITEM_IDS.CROP_SEED_RADISH, qty: 10 },
    { itemId: ITEM_IDS.RAW_IRON_ORE, qty: 8 },
    { itemId: ITEM_IDS.WORLD_BLAST, qty: 1 },
    { itemId: 240, qty: 12 }, // Earthworm Bait
    { itemId: 260, qty: 1, fishInstanceId: 'fish_1', fishWeightGrams: 420 }, // Bluegill
    { itemId: ITEM_IDS.WEAR_IRON_BARBUTE_HELM, qty: 1 }, // Wardrobe item (excluded from Backpack)
  ];

  const counts = countBackpackSlotsByCategory(sampleInventory);
  assert.equal(counts.all, 7);
  assert.equal(counts.blocks, 1);
  assert.equal(counts.utility, 1);
  assert.equal(counts.seeds_crops, 1);
  assert.equal(counts.ores_craft, 1);
  assert.equal(counts.consumables, 1);
  assert.equal(counts.fish_bait, 2);

  assert.equal(filterBackpackSlotsByCategory(sampleInventory, 'blocks').length, 1);
  assert.equal(filterBackpackSlotsByCategory(sampleInventory, 'utility').length, 1);
  assert.equal(filterBackpackSlotsByCategory(sampleInventory, 'seeds_crops').length, 1);
  assert.equal(filterBackpackSlotsByCategory(sampleInventory, 'ores_craft').length, 1);
  assert.equal(filterBackpackSlotsByCategory(sampleInventory, 'consumables').length, 1);
  assert.equal(filterBackpackSlotsByCategory(sampleInventory, 'fish_bait').length, 2);
});

test('sortBackpackSlots and groupBackpackSlotsIntoShelves honor pinned items, smart grouping, qty, and fish weight', () => {
  const bag: InventorySlot[] = [
    { itemId: ITEM_IDS.RAW_COPPER_ORE, qty: 5 },
    { itemId: ITEM_IDS.GP_CAVE_BACKGROUND, qty: 90 },
    { itemId: ITEM_IDS.GP_DIRT, qty: 25 },
    { itemId: ITEM_IDS.STONE_FURNACE, qty: 1 },
    { itemId: 260, qty: 1, fishInstanceId: 'f_small', fishWeightGrams: 300, fishGemValue: 10 },
    { itemId: 260, qty: 1, fishInstanceId: 'f_big', fishWeightGrams: 2400, fishGemValue: 95 },
  ];

  // Smart sort places pinned item first, then Blocks (FG before BG), Utility, Ores, Fish (heaviest first)
  const smart = sortBackpackSlots(bag, {
    sortMode: 'smart',
    pinnedIds: [ITEM_IDS.RAW_COPPER_ORE],
  });
  assert.equal(smart[0].itemId, ITEM_IDS.RAW_COPPER_ORE);
  assert.equal(smart[1].itemId, ITEM_IDS.GP_DIRT);
  assert.equal(smart[2].itemId, ITEM_IDS.GP_CAVE_BACKGROUND);
  assert.equal(smart[3].itemId, ITEM_IDS.STONE_FURNACE);
  assert.equal(smart[4].fishInstanceId, 'f_big');
  assert.equal(smart[5].fishInstanceId, 'f_small');

  // Shelves put Pinned shelf first, followed by functional shelves
  const shelves = groupBackpackSlotsIntoShelves(smart, [ITEM_IDS.RAW_COPPER_ORE]);
  assert.deepEqual(
    shelves.map((s) => s.id),
    ['pinned', 'blocks', 'utility', 'fish_bait']
  );
  assert.equal(shelves[0].slots.length, 1);

  // Qty sort puts highest qty first (when nothing is pinned)
  const byQty = sortBackpackSlots(bag, { sortMode: 'qty' });
  assert.equal(byQty[0].itemId, ITEM_IDS.GP_CAVE_BACKGROUND);
  assert.equal(byQty[1].itemId, ITEM_IDS.GP_DIRT);

  // Weight sort floats heaviest fish to the top
  const byWeight = sortBackpackSlots(bag, { sortMode: 'weight' });
  assert.equal(byWeight[0].fishInstanceId, 'f_big');

  // Search matches by name, role label, and usage tags
  assert.equal(matchesInventorySearch({ itemId: ITEM_IDS.GP_CAVE_BACKGROUND, qty: 5 }, 'background'), true);
  assert.equal(matchesInventorySearch({ itemId: ITEM_IDS.RAW_COPPER_ORE, qty: 5 }, 'crusher'), true);
  assert.equal(matchesInventorySearch({ itemId: ITEM_IDS.GP_DIRT, qty: 5 }, 'crusher'), false);
});

test('filterWardrobeVaultSlots and sortWardrobeSlots filter and sort by equipped state, socket, and rod handling', () => {
  const sampleInventory: InventorySlot[] = [
    { itemId: ITEM_IDS.WEAR_IRON_BARBUTE_HELM, qty: 1 }, // head
    { itemId: ITEM_IDS.WEAR_COPPER_GREATHELM, qty: 1 }, // head
    { itemId: ITEM_IDS.WEAR_CRIMSON_CLOAK, qty: 1 }, // back
    { itemId: ITEM_IDS.WEAR_AURA_CELESTIAL, qty: 1 }, // aura
    { itemId: 135, qty: 1, rodInstanceId: 'rod_lv2', rodHandlingQuality: 2 },
    { itemId: 135, qty: 1, rodInstanceId: 'rod_lv5', rodHandlingQuality: 5 },
    { itemId: 240, qty: 15 }, // Earthworm Bait (bait)
  ];

  const counts = countWardrobeSlotsByGroup(sampleInventory);
  assert.equal(counts.all, 6);
  assert.equal(counts.armor, 2);
  assert.equal(counts.back_aura, 2);
  assert.equal(counts.tools_rods, 2);
  assert.equal(counts.bait, 1);

  assert.equal(getWardrobeGroupForSocket('head'), 'armor');
  assert.equal(getWardrobeGroupForSocket('back'), 'back_aura');
  assert.equal(getWardrobeGroupForSocket('hand'), 'tools_rods');
  assert.equal(getWardrobeGroupForSocket('bait'), 'bait');

  const headOnly = filterWardrobeVaultSlots(sampleInventory, {
    group: 'all',
    socketFilter: 'head',
  });
  assert.equal(headOnly.length, 2);

  // Equipped sort puts equipped Crimson Cloak at the very top
  const equippedSorted = sortWardrobeSlots(
    filterWardrobeVaultSlots(sampleInventory, { group: 'all', socketFilter: null }),
    { sortMode: 'equipped', equipped: { back: ITEM_IDS.WEAR_CRIMSON_CLOAK } }
  );
  assert.equal(equippedSorted[0].itemId, ITEM_IDS.WEAR_CRIMSON_CLOAK);

  // Handling sort puts Lv 5 rod before Lv 2 rod
  const handOnly = filterWardrobeVaultSlots(sampleInventory, {
    group: 'tools_rods',
    socketFilter: 'hand',
  });
  const byHandling = sortWardrobeSlots(handOnly, {
    sortMode: 'handling',
    equipped: {},
  });
  assert.equal(byHandling[0].rodInstanceId, 'rod_lv5');
  assert.equal(byHandling[1].rodInstanceId, 'rod_lv2');
});

test('resolveSlotTapIntent differentiates single-tap inspection from double-tap quick action', () => {
  const tap1 = resolveSlotTapIntent(null, 'slot-100', 1000, 340);
  assert.equal(tap1.intent, 'inspect');
  assert.deepEqual(tap1.nextTap, { key: 'slot-100', atMs: 1000 });

  const tap2 = resolveSlotTapIntent(tap1.nextTap, 'slot-100', 1210, 340);
  assert.equal(tap2.intent, 'quick_action');
  assert.equal(tap2.nextTap, null);

  const tap3 = resolveSlotTapIntent(tap1.nextTap, 'slot-200', 1150, 340);
  assert.equal(tap3.intent, 'inspect');
  assert.deepEqual(tap3.nextTap, { key: 'slot-200', atMs: 1150 });

  const tap4 = resolveSlotTapIntent(tap3.nextTap, 'slot-200', 1600, 340);
  assert.equal(tap4.intent, 'inspect');
});
