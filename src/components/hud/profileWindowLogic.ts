import type { InventorySlot } from '../../game/network.ts';
import type { EquippedWearables } from '../../game/pixelArt.ts';
import {
  getWardrobeSlotForItem,
  isBaitOrLureItem,
  isFishingRodItem,
  WARDROBE_EQUIP_CATEGORIES,
  type WardrobeCategoryKey,
} from '../../game/rules.ts';

export type GearQuickViewSlotKey = WardrobeCategoryKey | 'bait';

export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface OriginMorphOffset {
  dx: number;
  dy: number;
}

export interface GearSlotSummary {
  key: GearQuickViewSlotKey;
  label: string;
  equippedItemId: number | null;
  ownedCount: number;
}

export interface EquipmentQuickViewState {
  slots: GearSlotSummary[];
  rodEquipped: boolean;
  baitSlot: GearSlotSummary | null;
  wornCoreCount: number;
  totalCoreSlots: number;
}

/**
 * Computes the GPU-composited translation vector from the resting top-left nameplate
 * trigger rect to the viewport center so the Player Window launches cleanly from its
 * exact anchor point and reverses back smoothly on close.
 */
export function computeOriginMorphOffset(
  triggerRect: RectLike | null | undefined,
  viewport: ViewportSize | null | undefined
): OriginMorphOffset {
  const vw = viewport && Number.isFinite(viewport.width) && viewport.width > 0 ? viewport.width : 1280;
  const vh = viewport && Number.isFinite(viewport.height) && viewport.height > 0 ? viewport.height : 720;

  if (
    !triggerRect ||
    !Number.isFinite(triggerRect.left) ||
    !Number.isFinite(triggerRect.top) ||
    !Number.isFinite(triggerRect.width) ||
    !Number.isFinite(triggerRect.height) ||
    (triggerRect.width <= 0 && triggerRect.height <= 0)
  ) {
    return {
      dx: Math.round(-Math.min(260, vw * 0.28)),
      dy: Math.round(-Math.min(220, vh * 0.28)),
    };
  }

  const triggerCenterX = triggerRect.left + triggerRect.width / 2;
  const triggerCenterY = triggerRect.top + triggerRect.height / 2;
  const rawDx = triggerCenterX - vw / 2;
  const rawDy = triggerCenterY - vh / 2;

  const maxDx = vw * 0.48;
  const maxDy = vh * 0.48;

  return {
    dx: Math.round(Math.max(-maxDx, Math.min(maxDx, rawDx))),
    dy: Math.round(Math.max(-maxDy, Math.min(maxDy, rawDy))),
  };
}

/**
 * Filters owned inventory entries strictly to items compatible with a given
 * equipment slot (or fishing baits/lures for the linked 'bait' slot).
 */
export function getOwnedItemsForQuickAssignSlot(
  slotKey: GearQuickViewSlotKey,
  inventory: readonly InventorySlot[]
): InventorySlot[] {
  if (slotKey === 'bait') {
    return inventory.filter((slot) => slot.qty > 0 && isBaitOrLureItem(slot.itemId));
  }
  return inventory.filter(
    (slot) => slot.qty > 0 && getWardrobeSlotForItem(slot.itemId) === slotKey
  );
}

const CORE_CATEGORY_KEYS: ReadonlySet<string> = new Set(
  WARDROBE_EQUIP_CATEGORIES.map((c) => c.key)
);

/**
 * Builds the 8 core wearable slot summaries plus the conditional linked Bait slot
 * whenever a Fishing Rod is equipped in the player's Hand slot.
 */
export function getEquipmentQuickViewState(
  equipped: EquippedWearables,
  inventory: readonly InventorySlot[]
): EquipmentQuickViewState {
  const ownedCounts = new Map<GearQuickViewSlotKey, number>();

  for (const inv of inventory) {
    if (inv.qty <= 0) continue;
    if (isBaitOrLureItem(inv.itemId)) {
      ownedCounts.set('bait', (ownedCounts.get('bait') ?? 0) + 1);
      continue;
    }
    const cat = getWardrobeSlotForItem(inv.itemId);
    if (cat && CORE_CATEGORY_KEYS.has(cat)) {
      const slotKey = cat as WardrobeCategoryKey;
      ownedCounts.set(slotKey, (ownedCounts.get(slotKey) ?? 0) + 1);
    }
  }

  let wornCoreCount = 0;
  const slots: GearSlotSummary[] = WARDROBE_EQUIP_CATEGORIES.map(({ key, label }) => {
    const rawId = equipped[key];
    const equippedItemId = typeof rawId === 'number' && rawId > 0 ? rawId : null;
    if (equippedItemId !== null) wornCoreCount += 1;
    return {
      key,
      label,
      equippedItemId,
      ownedCount: ownedCounts.get(key) ?? 0,
    };
  });

  const rodEquipped = isFishingRodItem(equipped.hand);
  const rawBaitId = equipped.bait;
  const baitEquippedId =
    rodEquipped && typeof rawBaitId === 'number' && rawBaitId > 0 ? rawBaitId : null;

  const baitSlot: GearSlotSummary | null = rodEquipped
    ? {
        key: 'bait',
        label: 'Bait',
        equippedItemId: baitEquippedId,
        ownedCount: ownedCounts.get('bait') ?? 0,
      }
    : null;

  return {
    slots,
    rodEquipped,
    baitSlot,
    wornCoreCount,
    totalCoreSlots: WARDROBE_EQUIP_CATEGORIES.length,
  };
}

/**
 * Ensures an open Bait Quick-Assign selection is automatically cleared if the
 * player unequips or swaps away from a Fishing Rod.
 */
export function resolveSafeSelectedGearSlot(
  selectedSlot: GearQuickViewSlotKey | null,
  rodEquipped: boolean
): GearQuickViewSlotKey | null {
  if (selectedSlot === 'bait' && !rodEquipped) {
    return null;
  }
  return selectedSlot;
}
