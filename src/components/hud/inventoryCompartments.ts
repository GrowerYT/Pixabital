import {
  getItemDef,
  isCropBlock,
  isCropItem,
  isCropSeed,
  isShifterOrbItem,
  ITEM_IDS,
} from '../../game/catalog.ts';
import type { GameConfig } from '../../game/config.ts';
import {
  clampRodHandlingQuality,
  getFishSpeciesProfile,
  getIndividualFishGemValue,
  isBaitItem,
  isFishItem,
} from '../../game/fishing.ts';
import type { InventorySlot } from '../../game/network.ts';
import type { EquippedWearables } from '../../game/pixelArt.ts';
import {
  getWardrobeSlotForItem,
  isFishingRodItem,
  isStandardBackpackItem,
  isWardrobeItem,
  type WardrobeCategoryKey,
} from '../../game/rules.ts';
import {
  getRarityRank,
  resolveInventoryItemMeta,
  type BackpackSortMode,
  type WardrobeSortMode,
} from './inventoryItemMeta.ts';

export type BackpackCategoryId =
  | 'all'
  | 'blocks'
  | 'utility'
  | 'seeds_crops'
  | 'ores_craft'
  | 'consumables'
  | 'fish_bait';

export type SpecificBackpackCategoryId = Exclude<BackpackCategoryId, 'all'>;

export interface BackpackCategorySpec {
  id: BackpackCategoryId;
  label: string;
  shortLabel: string;
}

export const BACKPACK_CATEGORY_SPECS: ReadonlyArray<BackpackCategorySpec> = [
  { id: 'all', label: 'All Items', shortLabel: 'All' },
  { id: 'blocks', label: 'Blocks & Walls', shortLabel: 'Build' },
  { id: 'utility', label: 'Utility & Locks', shortLabel: 'Utility' },
  { id: 'seeds_crops', label: 'Seeds & Crops', shortLabel: 'Farm' },
  { id: 'ores_craft', label: 'Ores & Refining', shortLabel: 'Craft' },
  { id: 'consumables', label: 'Consumables & Buffs', shortLabel: 'Use' },
  { id: 'fish_bait', label: 'Fish & Bait', shortLabel: 'Fish' },
];

const BACKPACK_SHELF_ORDER: ReadonlyArray<SpecificBackpackCategoryId> = [
  'blocks',
  'utility',
  'seeds_crops',
  'ores_craft',
  'consumables',
  'fish_bait',
];

const BACKPACK_SHELF_RANK: Record<SpecificBackpackCategoryId, number> = {
  blocks: 0,
  utility: 1,
  seeds_crops: 2,
  ores_craft: 3,
  consumables: 4,
  fish_bait: 5,
};

const WARDROBE_SOCKET_ORDER: Record<WardrobeCategoryKey, number> = {
  head: 0,
  face: 1,
  torso: 2,
  back: 3,
  hand: 4,
  legs: 5,
  feet: 6,
  aura: 7,
  bait: 8,
};

export type WardrobeGroupId = 'all' | 'armor' | 'back_aura' | 'tools_rods' | 'bait';

export interface WardrobeGroupSpec {
  id: WardrobeGroupId;
  label: string;
  shortLabel: string;
  slots: ReadonlyArray<WardrobeCategoryKey>;
}

export const WARDROBE_GROUP_SPECS: ReadonlyArray<WardrobeGroupSpec> = [
  {
    id: 'all',
    label: 'All Gear',
    shortLabel: 'All',
    slots: ['head', 'face', 'torso', 'back', 'hand', 'legs', 'feet', 'aura'],
  },
  {
    id: 'armor',
    label: 'Armor & Attire',
    shortLabel: 'Armor',
    slots: ['head', 'face', 'torso', 'legs', 'feet'],
  },
  {
    id: 'back_aura',
    label: 'Back & Aura',
    shortLabel: 'Back/Aura',
    slots: ['back', 'aura'],
  },
  {
    id: 'tools_rods',
    label: 'Hand & Rods',
    shortLabel: 'Hand/Rods',
    slots: ['hand'],
  },
  {
    id: 'bait',
    label: 'Fishing Baits',
    shortLabel: 'Baits',
    slots: ['bait'],
  },
];

export type WardrobeSubView = 'worn_set' | 'vault';

/**
 * Classifies a standard backpack item ID into one of the 6 specific functional compartments.
 * Preserves 'blocks' for FG blocks and BG walls (required by tileRegistry.test.ts).
 */
export function classifyBackpackSlotCategory(itemId: number): SpecificBackpackCategoryId {
  if (isFishItem(itemId) || isBaitItem(itemId)) {
    return 'fish_bait';
  }
  const def = getItemDef(itemId);
  if (!def) return 'blocks';

  if (
    def.category === 'seed' ||
    itemId === ITEM_IDS.SEED_POT ||
    isCropSeed(itemId) ||
    isCropBlock(itemId) ||
    isCropItem(itemId) ||
    def.cropSellAlterbits !== undefined ||
    def.key.startsWith('crop_')
  ) {
    return 'seeds_crops';
  }

  const keyLower = def.key.toLowerCase();

  if (
    def.category === 'lock' ||
    def.category === 'interactive' ||
    isShifterOrbItem(itemId) ||
    keyLower.includes('rift_key') ||
    keyLower.includes('scenic_modulator') ||
    keyLower.includes('matteragen')
  ) {
    return 'utility';
  }

  if (def.category === 'consumable') {
    return 'consumables';
  }

  if (
    def.category === 'material' ||
    def.category === 'misc' ||
    keyLower.includes('ore') ||
    keyLower.includes('fragment') ||
    keyLower.includes('ingot') ||
    (keyLower.includes('bar') && !keyLower.includes('rebar')) ||
    keyLower.includes('coal') ||
    keyLower.includes('token')
  ) {
    return 'ores_craft';
  }

  return 'blocks';
}

/**
 * Returns all non-empty standard backpack slots matching the selected category compartment.
 */
export function filterBackpackSlotsByCategory(
  inventory: ReadonlyArray<InventorySlot>,
  category: BackpackCategoryId
): InventorySlot[] {
  const base = inventory.filter(
    (slot) =>
      slot.qty > 0 &&
      isStandardBackpackItem(slot.itemId) &&
      Boolean(getItemDef(slot.itemId))
  );
  if (category === 'all') return base;
  return base.filter((slot) => classifyBackpackSlotCategory(slot.itemId) === category);
}

/**
 * Computes live slot counts for each Backpack compartment tab.
 */
export function countBackpackSlotsByCategory(
  inventory: ReadonlyArray<InventorySlot>
): Record<BackpackCategoryId, number> {
  const counts: Record<BackpackCategoryId, number> = {
    all: 0,
    blocks: 0,
    utility: 0,
    seeds_crops: 0,
    ores_craft: 0,
    consumables: 0,
    fish_bait: 0,
  };
  for (const slot of inventory) {
    if (slot.qty <= 0 || !isStandardBackpackItem(slot.itemId) || !getItemDef(slot.itemId)) {
      continue;
    }
    counts.all += 1;
    const cat = classifyBackpackSlotCategory(slot.itemId);
    counts[cat] += 1;
  }
  return counts;
}

/**
 * Normalizes a catalog WearableSlot (where 'hair' is legacy for 'head') into a canonical WardrobeCategoryKey.
 */
export function normalizeWardrobeSocket(
  slot: ReturnType<typeof getWardrobeSlotForItem>
): WardrobeCategoryKey | null {
  if (!slot) return null;
  if (slot === 'hair') return 'head';
  return slot;
}

/**
 * Maps a Wardrobe equipment socket key to its parent broad WardrobeGroupId.
 */
export function getWardrobeGroupForSocket(socket: WardrobeCategoryKey): WardrobeGroupId {
  if (socket === 'bait') return 'bait';
  if (socket === 'hand') return 'tools_rods';
  if (socket === 'back' || socket === 'aura') return 'back_aura';
  return 'armor';
}

/**
 * Filters inventory slots for the Wardrobe Gear Vault stage by either an explicit
 * equipment socket (`socketFilter`) or a broad category tab (`group`).
 */
export function filterWardrobeVaultSlots(
  inventory: ReadonlyArray<InventorySlot>,
  opts: {
    group: WardrobeGroupId;
    socketFilter: WardrobeCategoryKey | null;
  }
): InventorySlot[] {
  const { group, socketFilter } = opts;
  return inventory.filter((slot) => {
    if (slot.qty <= 0 || !getItemDef(slot.itemId)) return false;

    if (socketFilter === 'bait' || (!socketFilter && group === 'bait')) {
      return isBaitItem(slot.itemId);
    }

    if (!isWardrobeItem(slot.itemId)) return false;
    const itemSocket = normalizeWardrobeSocket(getWardrobeSlotForItem(slot.itemId));
    if (!itemSocket) return false;

    if (socketFilter) {
      return itemSocket === socketFilter;
    }

    if (group === 'all') return true;
    const spec = WARDROBE_GROUP_SPECS.find((g) => g.id === group);
    return spec ? spec.slots.includes(itemSocket) : true;
  });
}

/**
 * Computes live slot counts for each broad Wardrobe group tab.
 */
export function countWardrobeSlotsByGroup(
  inventory: ReadonlyArray<InventorySlot>
): Record<WardrobeGroupId, number> {
  const counts: Record<WardrobeGroupId, number> = {
    all: 0,
    armor: 0,
    back_aura: 0,
    tools_rods: 0,
    bait: 0,
  };
  for (const slot of inventory) {
    if (slot.qty <= 0 || !getItemDef(slot.itemId)) continue;
    if (isBaitItem(slot.itemId)) {
      counts.bait += 1;
      continue;
    }
    if (!isWardrobeItem(slot.itemId)) continue;
    const socket = normalizeWardrobeSocket(getWardrobeSlotForItem(slot.itemId));
    if (!socket) continue;
    counts.all += 1;
    const grp = getWardrobeGroupForSocket(socket);
    if (grp !== 'bait') {
      counts[grp] += 1;
    }
  }
  return counts;
}

/**
 * Matches an inventory slot against a user search query (name, role label, category, tags, description).
 */
export function matchesInventorySearch(
  slot: InventorySlot,
  query: string,
  gameConfig?: GameConfig
): boolean {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  const meta = resolveInventoryItemMeta(slot, gameConfig);
  return meta.searchableText.includes(normalized);
}

function getSlotWeightGrams(slot: InventorySlot, gameConfig?: GameConfig): number {
  if (!isFishItem(slot.itemId)) return 0;
  if (typeof slot.fishWeightGrams === 'number' && Number.isFinite(slot.fishWeightGrams)) {
    return slot.fishWeightGrams;
  }
  return getFishSpeciesProfile(slot.itemId, gameConfig?.fishing?.system)?.minWeightGrams ?? 0;
}

function getSlotAppraisedValue(slot: InventorySlot, gameConfig?: GameConfig): number {
  if (isFishItem(slot.itemId)) {
    return getIndividualFishGemValue(
      slot.itemId,
      slot.fishWeightGrams,
      slot.fishGemValue,
      gameConfig?.fishing?.system
    );
  }
  const def = getItemDef(slot.itemId);
  if (!def) return 0;
  if (typeof def.cropSellAlterbits === 'number') return def.cropSellAlterbits;
  return def.gemValue ?? 0;
}

function getBlockSubOrder(itemId: number): number {
  const def = getItemDef(itemId);
  if (!def) return 99;
  if (def.category === 'foreground') return def.collision === 'platform' ? 1 : 0;
  if (def.category === 'farmable') return 2;
  if (def.category === 'background') return 3;
  if (def.category === 'fluid') return 4;
  return 5;
}

/**
 * Pure, deterministic Backpack slot sorter honoring pinned items at the top (except in 'raw' order).
 */
export function sortBackpackSlots(
  slots: ReadonlyArray<InventorySlot>,
  opts: {
    sortMode: BackpackSortMode;
    pinnedIds?: ReadonlyArray<number>;
    gameConfig?: GameConfig;
  }
): InventorySlot[] {
  const { sortMode, pinnedIds = [], gameConfig } = opts;
  if (sortMode === 'raw') {
    return [...slots];
  }

  const pinRank = new Map<number, number>();
  pinnedIds.forEach((id, idx) => pinRank.set(id, idx));

  return [...slots].sort((a, b) => {
    const aPin = pinRank.get(a.itemId);
    const bPin = pinRank.get(b.itemId);
    if (aPin !== undefined && bPin === undefined) return -1;
    if (aPin === undefined && bPin !== undefined) return 1;
    if (aPin !== undefined && bPin !== undefined && aPin !== bPin) return aPin - bPin;

    const defA = getItemDef(a.itemId);
    const defB = getItemDef(b.itemId);
    const nameA = defA?.name ?? '';
    const nameB = defB?.name ?? '';

    if (sortMode === 'qty') {
      if (b.qty !== a.qty) return b.qty - a.qty;
      return nameA.localeCompare(nameB);
    }
    if (sortMode === 'rarity') {
      const rDiff = getRarityRank(defB?.rarity) - getRarityRank(defA?.rarity);
      if (rDiff !== 0) return rDiff;
      if (b.qty !== a.qty) return b.qty - a.qty;
      return nameA.localeCompare(nameB);
    }
    if (sortMode === 'value') {
      const vDiff = getSlotAppraisedValue(b, gameConfig) - getSlotAppraisedValue(a, gameConfig);
      if (vDiff !== 0) return vDiff;
      return nameA.localeCompare(nameB);
    }
    if (sortMode === 'weight') {
      const wDiff = getSlotWeightGrams(b, gameConfig) - getSlotWeightGrams(a, gameConfig);
      if (wDiff !== 0) return wDiff;
      return nameA.localeCompare(nameB);
    }
    if (sortMode === 'name') {
      const cmp = nameA.localeCompare(nameB);
      if (cmp !== 0) return cmp;
      return b.qty - a.qty;
    }

    // Default 'smart': group by shelf category, sub-order blocks (FG -> Platforms -> BG), then rarity & name
    const catA = classifyBackpackSlotCategory(a.itemId);
    const catB = classifyBackpackSlotCategory(b.itemId);
    if (catA !== catB) {
      return BACKPACK_SHELF_RANK[catA] - BACKPACK_SHELF_RANK[catB];
    }
    if (catA === 'blocks') {
      const subDiff = getBlockSubOrder(a.itemId) - getBlockSubOrder(b.itemId);
      if (subDiff !== 0) return subDiff;
    }
    if (catA === 'fish_bait') {
      const aBait = isBaitItem(a.itemId) ? 0 : 1;
      const bBait = isBaitItem(b.itemId) ? 0 : 1;
      if (aBait !== bBait) return aBait - bBait;
      if (aBait === 1) {
        const wDiff = getSlotWeightGrams(b, gameConfig) - getSlotWeightGrams(a, gameConfig);
        if (wDiff !== 0) return wDiff;
      }
    }
    const rDiff = getRarityRank(defB?.rarity) - getRarityRank(defA?.rarity);
    if (rDiff !== 0) return rDiff;
    const nameCmp = nameA.localeCompare(nameB);
    if (nameCmp !== 0) return nameCmp;
    return b.qty - a.qty;
  });
}

export interface BackpackShelfGroup {
  id: 'pinned' | SpecificBackpackCategoryId;
  label: string;
  slots: InventorySlot[];
}

/**
 * Partitions sorted Backpack slots into collapsible shelf sections (`Pinned` first, then functional shelves).
 */
export function groupBackpackSlotsIntoShelves(
  sortedSlots: ReadonlyArray<InventorySlot>,
  pinnedIds: ReadonlyArray<number> = []
): BackpackShelfGroup[] {
  const pinnedSet = new Set(pinnedIds);
  const pinnedSlots: InventorySlot[] = [];
  const buckets = new Map<SpecificBackpackCategoryId, InventorySlot[]>();

  for (const slot of sortedSlots) {
    if (pinnedSet.has(slot.itemId)) {
      pinnedSlots.push(slot);
      continue;
    }
    const cat = classifyBackpackSlotCategory(slot.itemId);
    const arr = buckets.get(cat) ?? [];
    arr.push(slot);
    buckets.set(cat, arr);
  }

  const shelves: BackpackShelfGroup[] = [];
  if (pinnedSlots.length > 0) {
    shelves.push({ id: 'pinned', label: 'Pinned', slots: pinnedSlots });
  }
  for (const catId of BACKPACK_SHELF_ORDER) {
    const slots = buckets.get(catId);
    if (!slots || slots.length === 0) continue;
    const spec = BACKPACK_CATEGORY_SPECS.find((s) => s.id === catId);
    shelves.push({
      id: catId,
      label: spec?.label ?? catId,
      slots,
    });
  }
  return shelves;
}

/**
 * Pure, deterministic Wardrobe Vault slot sorter honoring pinned items and equipped state.
 */
export function sortWardrobeSlots(
  slots: ReadonlyArray<InventorySlot>,
  opts: {
    sortMode: WardrobeSortMode;
    equipped: EquippedWearables;
    pinnedIds?: ReadonlyArray<number>;
  }
): InventorySlot[] {
  const { sortMode, equipped, pinnedIds = [] } = opts;
  const pinRank = new Map<number, number>();
  pinnedIds.forEach((id, idx) => pinRank.set(id, idx));

  const isSlotEquipped = (slot: InventorySlot): boolean => {
    const socket = normalizeWardrobeSocket(getWardrobeSlotForItem(slot.itemId));
    return Boolean(socket && equipped[socket] === slot.itemId);
  };

  const getSocketOrder = (itemId: number): number => {
    const socket = normalizeWardrobeSocket(getWardrobeSlotForItem(itemId));
    return socket ? WARDROBE_SOCKET_ORDER[socket] : 99;
  };

  return [...slots].sort((a, b) => {
    const aPin = pinRank.get(a.itemId);
    const bPin = pinRank.get(b.itemId);
    if (aPin !== undefined && bPin === undefined) return -1;
    if (aPin === undefined && bPin !== undefined) return 1;
    if (aPin !== undefined && bPin !== undefined && aPin !== bPin) return aPin - bPin;

    const defA = getItemDef(a.itemId);
    const defB = getItemDef(b.itemId);
    const nameA = defA?.name ?? '';
    const nameB = defB?.name ?? '';

    if (sortMode === 'equipped') {
      const eqA = isSlotEquipped(a) ? 0 : 1;
      const eqB = isSlotEquipped(b) ? 0 : 1;
      if (eqA !== eqB) return eqA - eqB;
      const sockDiff = getSocketOrder(a.itemId) - getSocketOrder(b.itemId);
      if (sockDiff !== 0) return sockDiff;
      const rDiff = getRarityRank(defB?.rarity) - getRarityRank(defA?.rarity);
      if (rDiff !== 0) return rDiff;
      return nameA.localeCompare(nameB);
    }

    if (sortMode === 'rarity') {
      const rDiff = getRarityRank(defB?.rarity) - getRarityRank(defA?.rarity);
      if (rDiff !== 0) return rDiff;
      return nameA.localeCompare(nameB);
    }

    if (sortMode === 'socket') {
      const sockDiff = getSocketOrder(a.itemId) - getSocketOrder(b.itemId);
      if (sockDiff !== 0) return sockDiff;
      return nameA.localeCompare(nameB);
    }

    if (sortMode === 'handling') {
      const lvA = isFishingRodItem(a.itemId)
        ? clampRodHandlingQuality(a.rodHandlingQuality ?? 1)
        : 0;
      const lvB = isFishingRodItem(b.itemId)
        ? clampRodHandlingQuality(b.rodHandlingQuality ?? 1)
        : 0;
      if (lvB !== lvA) return lvB - lvA;
      return nameA.localeCompare(nameB);
    }

    return nameA.localeCompare(nameB);
  });
}

export interface SlotTapRecord {
  key: string;
  atMs: number;
}

/**
 * Distinguishes a single-tap (inspect only) from a double-tap within `windowMs`
 * (execute primary quick action: hotbar assign or equip/unequip).
 */
export function resolveSlotTapIntent(
  prevTap: SlotTapRecord | null,
  slotKey: string,
  nowMs: number,
  windowMs = 340
): {
  intent: 'inspect' | 'quick_action';
  nextTap: SlotTapRecord | null;
} {
  if (
    prevTap &&
    prevTap.key === slotKey &&
    nowMs - prevTap.atMs >= 0 &&
    nowMs - prevTap.atMs <= windowMs
  ) {
    return {
      intent: 'quick_action',
      nextTap: null,
    };
  }
  return {
    intent: 'inspect',
    nextTap: { key: slotKey, atMs: nowMs },
  };
}
