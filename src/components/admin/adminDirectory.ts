import {
  isCropBlock,
  isCropItem,
  isCropSeed,
  isStandardBaselineBlock,
  type ItemDefinition,
} from '../../game/catalog.ts';
import type { GameConfig } from '../../game/config.ts';
import { getWardrobeSlotForItem } from '../../game/rules.ts';

export type AdminWorkspaceTab =
  | 'catalog'
  | 'values'
  | 'entities'
  | 'worlds'
  | 'textures'
  | 'fishing'
  | 'datasets';

export const ADMIN_WORKSPACE_TABS: ReadonlyArray<AdminWorkspaceTab> = [
  'catalog',
  'values',
  'entities',
  'worlds',
  'textures',
  'fishing',
  'datasets',
];

const LAST_ADMIN_TAB_STORAGE_KEY = 'alteria_admin_last_tab_v1';

export function loadLastAdminTab(): AdminWorkspaceTab {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'catalog';
    const saved = window.localStorage.getItem(LAST_ADMIN_TAB_STORAGE_KEY);
    if (saved && (ADMIN_WORKSPACE_TABS as ReadonlyArray<string>).includes(saved)) {
      return saved as AdminWorkspaceTab;
    }
  } catch {
    // Ignore storage unavailability
  }
  return 'catalog';
}

export function saveLastAdminTab(tab: AdminWorkspaceTab): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(LAST_ADMIN_TAB_STORAGE_KEY, tab);
  } catch {
    // Ignore storage unavailability
  }
}

export type AdminDirectoryCategory =
  | 'all'
  | 'blocks'
  | 'walls'
  | 'farmables'
  | 'crops_seeds'
  | 'interactive'
  | 'tools'
  | 'armor'
  | 'capes_wings'
  | 'auras'
  | 'consumables'
  | 'materials';

export type AdminAuditFilter =
  | 'all'
  | 'edited'
  | 'non_baseline'
  | 'missing_drops';

export const ADMIN_DIRECTORY_CATEGORIES: ReadonlyArray<{
  id: AdminDirectoryCategory;
  label: string;
}> = [
  { id: 'all', label: 'All' },
  { id: 'blocks', label: 'Blocks' },
  { id: 'walls', label: 'Walls' },
  { id: 'farmables', label: 'Farmables' },
  { id: 'crops_seeds', label: 'Crops & Seeds' },
  { id: 'interactive', label: 'Interactive' },
  { id: 'tools', label: 'Tools & Rods' },
  { id: 'armor', label: 'Armor & Gear' },
  { id: 'capes_wings', label: 'Capes & Wings' },
  { id: 'auras', label: 'Auras' },
  { id: 'consumables', label: 'Consumables' },
  { id: 'materials', label: 'Ores & Mats' },
];

export const ADMIN_AUDIT_FILTERS: ReadonlyArray<{
  id: AdminAuditFilter;
  label: string;
}> = [
  { id: 'all', label: 'All Statuses' },
  { id: 'edited', label: 'Edited Overrides' },
  { id: 'non_baseline', label: 'Non-Baseline Blocks' },
  { id: 'missing_drops', label: 'Missing Drops' },
];

export function isNonBaselineCatalogBlock(item: ItemDefinition): boolean {
  if (!isStandardBaselineBlock(item)) return false;
  const drops = item.drops ?? [];
  const hasExactSelfDrop =
    drops.length === 1 &&
    drops[0].itemId === item.id &&
    Math.abs(drops[0].chance - 0.125) < 0.0001 &&
    drops[0].minQty === 1 &&
    drops[0].maxQty === 1;
  const hasZeroGems = (item.gemValue ?? 0) === 0;
  const hasOneXp = (item.xpValue ?? 1) === 1;
  return !(hasExactSelfDrop && hasZeroGems && hasOneXp);
}

export function matchesAdminDirectoryCategory(
  item: ItemDefinition,
  category: AdminDirectoryCategory
): boolean {
  switch (category) {
    case 'all':
      return true;
    case 'blocks':
      return item.category === 'foreground' && !item.farmableTier && !isCropBlock(item.id);
    case 'walls':
      return item.category === 'background';
    case 'farmables':
      return item.category === 'farmable' || Boolean(item.farmableTier);
    case 'crops_seeds':
      return (
        item.category === 'seed' ||
        isCropBlock(item.id) ||
        isCropItem(item.id) ||
        isCropSeed(item.id)
      );
    case 'interactive':
      return item.category === 'interactive';
    case 'tools':
      return item.category === 'tool';
    case 'armor':
      return (
        item.category === 'wearable' &&
        item.wearableSlot !== 'back' &&
        item.wearableSlot !== 'aura'
      );
    case 'capes_wings':
      return item.category === 'wearable' && item.wearableSlot === 'back';
    case 'auras':
      return item.category === 'wearable' && item.wearableSlot === 'aura';
    case 'consumables':
      return item.category === 'consumable';
    case 'materials':
      return (
        item.category === 'material' ||
        (item.category !== 'foreground' &&
          item.category !== 'background' &&
          item.category !== 'farmable' &&
          item.category !== 'seed' &&
          item.category !== 'interactive' &&
          item.category !== 'tool' &&
          item.category !== 'wearable' &&
          item.category !== 'consumable')
      );
    default:
      return true;
  }
}

export function matchesAdminAuditFilter(
  item: ItemDefinition,
  audit: AdminAuditFilter,
  gameConfig: GameConfig
): boolean {
  switch (audit) {
    case 'all':
      return true;
    case 'edited':
      return Boolean(gameConfig.itemOverrides?.[item.id]);
    case 'non_baseline':
      return isNonBaselineCatalogBlock(item);
    case 'missing_drops':
      return (
        item.breakable &&
        (item.category === 'foreground' ||
          item.category === 'background' ||
          item.category === 'interactive') &&
        (!item.drops || item.drops.length === 0)
      );
    default:
      return true;
  }
}

export function getSmartDefaultSpawnQty(item: ItemDefinition): number {
  if (
    item.category === 'wearable' ||
    item.category === 'tool' ||
    (item.stackLimit !== undefined && item.stackLimit <= 1)
  ) {
    return 1;
  }
  if (item.category === 'consumable' || item.category === 'interactive') {
    return 10;
  }
  return 50;
}

export function canSpawnAndEquip(item: ItemDefinition): boolean {
  const slot = getWardrobeSlotForItem(item.id);
  return Boolean(slot && slot !== 'bait');
}

export const SPAWN_QTY_PRESETS = [1, 10, 50, 200] as const;
