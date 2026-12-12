import { getItemDef, ITEM_IDS } from '../../game/catalog.ts';
import { isWearableHandTool } from '../../game/rules.ts';

export const FIRST_ASSIGNABLE_HOTBAR_SLOT = 1;
export const DEFAULT_HOTBAR_LENGTH = 5;

export interface DirectHotbarAssignResult {
  nextHotbar: number[];
  assignedSlotIndex: number;
  previousSlotIndex: number | null;
  swappedWithItemId: number | null;
  changed: boolean;
}

/**
 * Returns true if an item can be placed into quick-assign Toolbar Slots #2..#5.
 * Slot #1 is reserved for Fist / Equipped Hand Tool / Wrench, and wearables belong in Wardrobe.
 */
export function isHotbarAssignableItem(itemId: number): boolean {
  if (
    !Number.isFinite(itemId) ||
    itemId === ITEM_IDS.AIR ||
    itemId === ITEM_IDS.FIST ||
    itemId === ITEM_IDS.WRENCH
  ) {
    return false;
  }
  const def = getItemDef(itemId);
  if (!def) return false;
  if (def.category === 'wearable' || isWearableHandTool(itemId)) return false;
  return true;
}

export function clampAssignableHotbarSlot(
  slotIndex: number,
  hotbarLength = DEFAULT_HOTBAR_LENGTH
): number {
  const maxIdx = Math.max(FIRST_ASSIGNABLE_HOTBAR_SLOT, hotbarLength - 1);
  if (!Number.isFinite(slotIndex)) return FIRST_ASSIGNABLE_HOTBAR_SLOT;
  const floored = Math.floor(slotIndex);
  if (floored < FIRST_ASSIGNABLE_HOTBAR_SLOT) return FIRST_ASSIGNABLE_HOTBAR_SLOT;
  if (floored > maxIdx) return maxIdx;
  return floored;
}

/**
 * Assigns an item directly to a toolbar quick-slot (#2..#5, index 1..len-1).
 * Prevents duplicate entries across slots by swapping/moving when the item already occupies another slot.
 */
export function applyDirectHotbarAssignment(
  hotbarItemIds: readonly number[],
  targetSlotIndex: number,
  itemId: number
): DirectHotbarAssignResult {
  const len = Math.max(DEFAULT_HOTBAR_LENGTH, hotbarItemIds.length);
  const nextHotbar = Array.from({ length: len }, (_, i) => hotbarItemIds[i] ?? ITEM_IDS.AIR);
  const slotIdx = clampAssignableHotbarSlot(targetSlotIndex, len);

  if (!isHotbarAssignableItem(itemId)) {
    return {
      nextHotbar,
      assignedSlotIndex: slotIdx,
      previousSlotIndex: null,
      swappedWithItemId: null,
      changed: false,
    };
  }

  let existingIdx: number | null = null;
  for (let i = FIRST_ASSIGNABLE_HOTBAR_SLOT; i < len; i++) {
    if (nextHotbar[i] === itemId) {
      existingIdx = i;
      break;
    }
  }

  if (existingIdx === slotIdx) {
    return {
      nextHotbar,
      assignedSlotIndex: slotIdx,
      previousSlotIndex: slotIdx,
      swappedWithItemId: null,
      changed: false,
    };
  }

  const displacedItemId = nextHotbar[slotIdx];
  let swappedWithItemId: number | null = null;

  if (existingIdx !== null) {
    nextHotbar[existingIdx] = displacedItemId;
    if (displacedItemId !== ITEM_IDS.AIR) {
      swappedWithItemId = displacedItemId;
    }
  }

  nextHotbar[slotIdx] = itemId;

  return {
    nextHotbar,
    assignedSlotIndex: slotIdx,
    previousSlotIndex: existingIdx,
    swappedWithItemId,
    changed: true,
  };
}

/**
 * Picks the next target slot after an assignment so players can fill Slots #2 -> #5 rapidly.
 * Prioritizes the next empty slot (wrapping around if needed); if all slots are occupied,
 * advances cyclically (#2 -> #3 -> #4 -> #5 -> #2).
 */
export function resolveNextAutoAdvanceSlot(
  hotbarItemIds: readonly number[],
  justAssignedSlotIndex: number
): number {
  const len = Math.max(DEFAULT_HOTBAR_LENGTH, hotbarItemIds.length);
  const assignableCount = len - FIRST_ASSIGNABLE_HOTBAR_SLOT;
  if (assignableCount <= 1) return FIRST_ASSIGNABLE_HOTBAR_SLOT;

  const startIdx = clampAssignableHotbarSlot(justAssignedSlotIndex, len);

  for (let offset = 1; offset < assignableCount; offset++) {
    const candidate =
      FIRST_ASSIGNABLE_HOTBAR_SLOT +
      ((startIdx - FIRST_ASSIGNABLE_HOTBAR_SLOT + offset) % assignableCount);
    if ((hotbarItemIds[candidate] ?? ITEM_IDS.AIR) === ITEM_IDS.AIR) {
      return candidate;
    }
  }

  return (
    FIRST_ASSIGNABLE_HOTBAR_SLOT +
    ((startIdx - FIRST_ASSIGNABLE_HOTBAR_SLOT + 1) % assignableCount)
  );
}

/**
 * Returns the 1-based toolbar slot number (2..5) where itemId is assigned, or null if unassigned.
 */
export function getHotbarSlotNumberForItem(
  hotbarItemIds: readonly number[],
  itemId: number
): number | null {
  if (!isHotbarAssignableItem(itemId)) return null;
  for (let i = FIRST_ASSIGNABLE_HOTBAR_SLOT; i < hotbarItemIds.length; i++) {
    if (hotbarItemIds[i] === itemId) return i + 1;
  }
  return null;
}

/**
 * Builds a lookup map from itemId -> 1-based toolbar slot number (2..5) for O(1) Backpack grid badges.
 */
export function buildItemToHotbarSlotMap(hotbarItemIds: readonly number[]): Map<number, number> {
  const map = new Map<number, number>();
  for (let i = FIRST_ASSIGNABLE_HOTBAR_SLOT; i < hotbarItemIds.length; i++) {
    const id = hotbarItemIds[i];
    if (id !== ITEM_IDS.AIR && !map.has(id)) {
      map.set(id, i + 1);
    }
  }
  return map;
}
