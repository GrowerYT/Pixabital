import { CATALOG, type ItemCategory, type ItemDefinition, type ItemRarity } from './catalog.ts';

/**
 * Pre-computed O(1) Catalog Indices & Compact Item Factories
 *
 * Eliminates repeated `Object.values(CATALOG).filter(...)` scans across HUD,
 * Admin Panel, and gameplay rules, and provides compact factories for adding
 * new blocks/farmables/wearables without boilerplate.
 */

let cachedAllItems: readonly ItemDefinition[] | null = null;
let cachedByCategory: ReadonlyMap<ItemCategory, readonly ItemDefinition[]> | null = null;

function ensureCatalogIndices(): void {
  if (cachedAllItems && cachedByCategory) return;
  const all: ItemDefinition[] = [];
  const byCat = new Map<ItemCategory, ItemDefinition[]>();
  for (const def of Object.values(CATALOG)) {
    if (!def || def.id <= 0) continue;
    all.push(def);
    let bucket = byCat.get(def.category);
    if (!bucket) {
      bucket = [];
      byCat.set(def.category, bucket);
    }
    bucket.push(def);
  }
  all.sort((a, b) => a.id - b.id);
  for (const bucket of byCat.values()) {
    bucket.sort((a, b) => a.id - b.id);
  }
  cachedAllItems = all;
  cachedByCategory = byCat;
}

export function getAllCatalogItemsSorted(): readonly ItemDefinition[] {
  ensureCatalogIndices();
  return cachedAllItems!;
}

export function getCatalogItemsByCategory(category: ItemCategory): readonly ItemDefinition[] {
  ensureCatalogIndices();
  return cachedByCategory!.get(category) ?? [];
}

/**
 * Compact factory for standard foreground/background placeable blocks.
 */
export function makeStandardBlockDef(opts: {
  id: number;
  key?: string;
  name: string;
  category?: 'foreground' | 'background';
  hardness?: number;
  rarity?: ItemRarity;
  colorPrimary: string;
  colorSecondary?: string;
  colorAccent: string;
  collision?: 'none' | 'solid' | 'platform';
  description?: string;
}): ItemDefinition {
  const category = opts.category ?? 'foreground';
  const key =
    opts.key ??
    opts.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
  return {
    id: opts.id,
    key,
    name: opts.name,
    description: opts.description ?? opts.name,
    category,
    rarity: opts.rarity ?? 'common',
    stackLimit: 200,
    collision: opts.collision ?? (category === 'foreground' ? 'solid' : 'none'),
    breakable: true,
    hardness: opts.hardness ?? 3,
    placeable: true,
    tradeable: true,
    gemValue: 0,
    xpValue: 1,
    drops: [{ itemId: opts.id, chance: 0.125, minQty: 1, maxQty: 1 }],
    colorPrimary: opts.colorPrimary,
    colorSecondary: opts.colorSecondary ?? opts.colorPrimary,
    colorAccent: opts.colorAccent,
  };
}
