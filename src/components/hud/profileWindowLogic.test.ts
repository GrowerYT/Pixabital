import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeOriginMorphOffset,
  getEquipmentQuickViewState,
  getOwnedItemsForQuickAssignSlot,
  resolveSafeSelectedGearSlot,
} from './profileWindowLogic.ts';
import { ALL_FISHING_BAIT_IDS, ALL_FISHING_ROD_IDS } from '../../game/fishing.ts';
import { ITEM_IDS } from '../../game/catalogIds.ts';
import { getWardrobeSlotForItem } from '../../game/rules.ts';
import type { InventorySlot } from '../../game/network.ts';

const ALL_NUMERIC_IDS: number[] = (Object.values(ITEM_IDS) as unknown[]).filter(
  (v): v is number => typeof v === 'number'
);
const SAMPLE_ROD_ID = Array.from(ALL_FISHING_ROD_IDS)[0];
const SAMPLE_BAIT_ID = Array.from(ALL_FISHING_BAIT_IDS)[0];
const SAMPLE_HEAD_ID = ALL_NUMERIC_IDS.find((id) => getWardrobeSlotForItem(id) === 'head') ?? 0;
const SAMPLE_TORSO_ID = ALL_NUMERIC_IDS.find((id) => getWardrobeSlotForItem(id) === 'torso') ?? 0;

test('computeOriginMorphOffset maps top-left trigger rect to clamped offset toward viewport center', () => {
  const offset = computeOriginMorphOffset(
    { left: 12, top: 10, width: 208, height: 38 },
    { width: 1280, height: 720 }
  );
  assert.equal(offset.dx, Math.round(12 + 104 - 640));
  assert.equal(offset.dy, Math.round(10 + 19 - 360));

  // Fallback when trigger rect is unavailable or zero-sized
  const fallback = computeOriginMorphOffset(null, { width: 1000, height: 800 });
  assert.ok(fallback.dx < 0 && fallback.dy < 0);

  // Clamps extreme offscreen coordinates cleanly
  const clamped = computeOriginMorphOffset(
    { left: -5000, top: -5000, width: 100, height: 40 },
    { width: 1000, height: 800 }
  );
  assert.equal(clamped.dx, -480);
  assert.equal(clamped.dy, -384);
});

test('getEquipmentQuickViewState returns 8 core slots and links conditional Bait slot only when a Fishing Rod is worn', () => {
  const inv: InventorySlot[] = [
    { itemId: SAMPLE_ROD_ID, qty: 1, rodInstanceId: 'rod-1', rodHandlingQuality: 3 },
    { itemId: SAMPLE_BAIT_ID, qty: 12 },
    ...(SAMPLE_HEAD_ID ? [{ itemId: SAMPLE_HEAD_ID, qty: 1 }] : []),
    ...(SAMPLE_TORSO_ID ? [{ itemId: SAMPLE_TORSO_ID, qty: 1 }] : []),
  ];

  const withoutRod = getEquipmentQuickViewState(
    { head: SAMPLE_HEAD_ID || undefined, bait: SAMPLE_BAIT_ID },
    inv
  );
  assert.equal(withoutRod.slots.length, 8);
  assert.equal(withoutRod.rodEquipped, false);
  assert.equal(withoutRod.baitSlot, null);
  assert.equal(withoutRod.wornCoreCount, SAMPLE_HEAD_ID ? 1 : 0);

  const withRod = getEquipmentQuickViewState(
    {
      head: SAMPLE_HEAD_ID || undefined,
      hand: SAMPLE_ROD_ID,
      bait: SAMPLE_BAIT_ID,
    },
    inv
  );
  assert.equal(withRod.rodEquipped, true);
  assert.ok(withRod.baitSlot !== null);
  assert.equal(withRod.baitSlot.key, 'bait');
  assert.equal(withRod.baitSlot.equippedItemId, SAMPLE_BAIT_ID);
  assert.equal(withRod.baitSlot.ownedCount, 1);
  const handSlot = withRod.slots.find((s) => s.key === 'hand');
  assert.equal(handSlot?.equippedItemId, SAMPLE_ROD_ID);
  assert.equal(handSlot?.ownedCount, 1);
});

test('getOwnedItemsForQuickAssignSlot filters strictly to matching wearable slot or fishing baits', () => {
  const inv: InventorySlot[] = [
    { itemId: SAMPLE_ROD_ID, qty: 1 },
    { itemId: SAMPLE_BAIT_ID, qty: 7 },
    { itemId: SAMPLE_BAIT_ID, qty: 0 }, // zero-qty ignored
    ...(SAMPLE_HEAD_ID ? [{ itemId: SAMPLE_HEAD_ID, qty: 1 }] : []),
    ...(SAMPLE_TORSO_ID ? [{ itemId: SAMPLE_TORSO_ID, qty: 1 }] : []),
  ];

  const handItems = getOwnedItemsForQuickAssignSlot('hand', inv);
  assert.deepEqual(
    handItems.map((s) => s.itemId),
    [SAMPLE_ROD_ID]
  );

  const baitItems = getOwnedItemsForQuickAssignSlot('bait', inv);
  assert.deepEqual(
    baitItems.map((s) => ({ id: s.itemId, qty: s.qty })),
    [{ id: SAMPLE_BAIT_ID, qty: 7 }]
  );

  if (SAMPLE_HEAD_ID) {
    const headItems = getOwnedItemsForQuickAssignSlot('head', inv);
    assert.deepEqual(
      headItems.map((s) => s.itemId),
      [SAMPLE_HEAD_ID]
    );
  }
});

test('resolveSafeSelectedGearSlot clears bait selection when rod is unequipped and preserves core slots', () => {
  assert.equal(resolveSafeSelectedGearSlot('bait', false), null);
  assert.equal(resolveSafeSelectedGearSlot('bait', true), 'bait');
  assert.equal(resolveSafeSelectedGearSlot('hand', false), 'hand');
  assert.equal(resolveSafeSelectedGearSlot(null, false), null);
});
