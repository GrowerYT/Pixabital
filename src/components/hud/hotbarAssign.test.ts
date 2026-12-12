import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEM_IDS } from '../../game/catalog.ts';
import {
  applyDirectHotbarAssignment,
  buildItemToHotbarSlotMap,
  clampAssignableHotbarSlot,
  getHotbarSlotNumberForItem,
  isHotbarAssignableItem,
  resolveNextAutoAdvanceSlot,
} from './hotbarAssign.ts';

const ITEM_A = ITEM_IDS.BOUNCE_PAD;
const ITEM_B = ITEM_IDS.STONE_FURNACE;
const ITEM_C = ITEM_IDS.ORE_CRUSHER;
const ITEM_D = ITEM_IDS.VENDING_MACHINE;

test('isHotbarAssignableItem allows backpack items and rejects tools, wearables, and reserved IDs', () => {
  assert.equal(isHotbarAssignableItem(ITEM_A), true);
  assert.equal(isHotbarAssignableItem(ITEM_B), true);
  assert.equal(isHotbarAssignableItem(ITEM_C), true);

  assert.equal(isHotbarAssignableItem(ITEM_IDS.AIR), false);
  assert.equal(isHotbarAssignableItem(ITEM_IDS.FIST), false);
  assert.equal(isHotbarAssignableItem(ITEM_IDS.WRENCH), false);
  assert.equal(isHotbarAssignableItem(ITEM_IDS.WEAR_SWORD_DIVINE), false);
  assert.equal(isHotbarAssignableItem(ITEM_IDS.WEAR_COPPER_GREATHELM), false);
  assert.equal(isHotbarAssignableItem(ITEM_IDS.IRON_PICKAXE), false);
  assert.equal(isHotbarAssignableItem(999999), false);
});

test('clampAssignableHotbarSlot keeps target indices inside assignable slots #2..#5', () => {
  assert.equal(clampAssignableHotbarSlot(0, 5), 1);
  assert.equal(clampAssignableHotbarSlot(-3, 5), 1);
  assert.equal(clampAssignableHotbarSlot(2, 5), 2);
  assert.equal(clampAssignableHotbarSlot(4, 5), 4);
  assert.equal(clampAssignableHotbarSlot(9, 5), 4);
});

test('applyDirectHotbarAssignment assigns directly and swaps/moves duplicates cleanly', () => {
  const initial = [ITEM_IDS.FIST, ITEM_A, ITEM_IDS.AIR, ITEM_C, ITEM_IDS.AIR];

  // Assign new item to empty Slot #3 (index 2)
  const res1 = applyDirectHotbarAssignment(initial, 2, ITEM_B);
  assert.equal(res1.changed, true);
  assert.equal(res1.assignedSlotIndex, 2);
  assert.equal(res1.previousSlotIndex, null);
  assert.equal(res1.swappedWithItemId, null);
  assert.deepEqual(res1.nextHotbar, [ITEM_IDS.FIST, ITEM_A, ITEM_B, ITEM_C, ITEM_IDS.AIR]);

  // Move ITEM_A from Slot #2 (index 1) to occupied Slot #4 (index 3) -> swaps ITEM_A and ITEM_C cleanly
  const res2 = applyDirectHotbarAssignment(res1.nextHotbar, 3, ITEM_A);
  assert.equal(res2.changed, true);
  assert.equal(res2.assignedSlotIndex, 3);
  assert.equal(res2.previousSlotIndex, 1);
  assert.equal(res2.swappedWithItemId, ITEM_C);
  assert.deepEqual(res2.nextHotbar, [ITEM_IDS.FIST, ITEM_C, ITEM_B, ITEM_A, ITEM_IDS.AIR]);

  // Move ITEM_B from Slot #3 (index 2) to empty Slot #5 (index 4) -> clears old Slot #3
  const res3 = applyDirectHotbarAssignment(res2.nextHotbar, 4, ITEM_B);
  assert.equal(res3.changed, true);
  assert.equal(res3.previousSlotIndex, 2);
  assert.equal(res3.swappedWithItemId, null);
  assert.deepEqual(res3.nextHotbar, [ITEM_IDS.FIST, ITEM_C, ITEM_IDS.AIR, ITEM_A, ITEM_B]);

  // Re-assigning same item to the same slot is a no-op
  const res4 = applyDirectHotbarAssignment(res3.nextHotbar, 4, ITEM_B);
  assert.equal(res4.changed, false);
  assert.deepEqual(res4.nextHotbar, res3.nextHotbar);

  // Rejects wearable hand tool
  const res5 = applyDirectHotbarAssignment(res3.nextHotbar, 2, ITEM_IDS.WEAR_SWORD_COPPER);
  assert.equal(res5.changed, false);
  assert.deepEqual(res5.nextHotbar, res3.nextHotbar);
});

test('resolveNextAutoAdvanceSlot prefers the next empty slot and cycles when full', () => {
  // Empty slots ahead -> advances to next empty slot
  const partial1 = [ITEM_IDS.FIST, ITEM_A, ITEM_IDS.AIR, ITEM_IDS.AIR, ITEM_IDS.AIR];
  assert.equal(resolveNextAutoAdvanceSlot(partial1, 1), 2);

  // Skip already occupied Slot #3 and jump to empty Slot #4
  const partial2 = [ITEM_IDS.FIST, ITEM_A, ITEM_B, ITEM_IDS.AIR, ITEM_C];
  assert.equal(resolveNextAutoAdvanceSlot(partial2, 1), 3);

  // Wrap around from Slot #5 to empty Slot #2
  const partial3 = [ITEM_IDS.FIST, ITEM_IDS.AIR, ITEM_B, ITEM_C, ITEM_A];
  assert.equal(resolveNextAutoAdvanceSlot(partial3, 4), 1);

  // All full -> cycles sequentially #2 -> #3 -> #4 -> #5 -> #2
  const full = [ITEM_IDS.FIST, ITEM_A, ITEM_B, ITEM_C, ITEM_D];
  assert.equal(resolveNextAutoAdvanceSlot(full, 1), 2);
  assert.equal(resolveNextAutoAdvanceSlot(full, 2), 3);
  assert.equal(resolveNextAutoAdvanceSlot(full, 3), 4);
  assert.equal(resolveNextAutoAdvanceSlot(full, 4), 1);
});

test('getHotbarSlotNumberForItem and buildItemToHotbarSlotMap map Slots #2..#5 and ignore Slot #1', () => {
  const hotbar = [ITEM_IDS.FIST, ITEM_A, ITEM_IDS.AIR, ITEM_B, ITEM_C];

  assert.equal(getHotbarSlotNumberForItem(hotbar, ITEM_IDS.FIST), null);
  assert.equal(getHotbarSlotNumberForItem(hotbar, ITEM_A), 2);
  assert.equal(getHotbarSlotNumberForItem(hotbar, ITEM_B), 4);
  assert.equal(getHotbarSlotNumberForItem(hotbar, ITEM_C), 5);
  assert.equal(getHotbarSlotNumberForItem(hotbar, ITEM_D), null);

  const map = buildItemToHotbarSlotMap(hotbar);
  assert.equal(map.get(ITEM_IDS.FIST), undefined);
  assert.equal(map.get(ITEM_A), 2);
  assert.equal(map.get(ITEM_B), 4);
  assert.equal(map.get(ITEM_C), 5);
  assert.equal(map.size, 3);
});
