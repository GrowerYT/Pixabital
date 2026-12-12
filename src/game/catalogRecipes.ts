import { ITEM_IDS, type BiomeBranch } from './catalogIds.ts';

export const GROWPIXEL_COLLECTION_IDS = {
  blocks: [ITEM_IDS.GP_DIRT, ITEM_IDS.GP_ROCK, ITEM_IDS.GP_LAVA, ITEM_IDS.GP_CAVE_BACKGROUND, ITEM_IDS.GP_SAND, ITEM_IDS.GP_DOOR, ITEM_IDS.GP_GLASS_PANE, ITEM_IDS.GP_GRASS, ITEM_IDS.GP_LAVA_ROCK, ITEM_IDS.GP_SIGN, ITEM_IDS.GP_WOOD_BLOCK, ITEM_IDS.GP_BRICKS, ITEM_IDS.GP_CRAPPY_SIGN, ITEM_IDS.GP_DAISY, ITEM_IDS.GP_MUSHROOM, ITEM_IDS.GP_ROSE, ITEM_IDS.GP_WHEAT, ITEM_IDS.GP_WOODEN_PLATFORM, ITEM_IDS.GP_BLACK_BLOCK, ITEM_IDS.GP_BROWN_BLOCK, ITEM_IDS.GP_GREY_BLOCK, ITEM_IDS.GP_RED_BLOCK, ITEM_IDS.GP_AQUA_BLOCK, ITEM_IDS.GP_GREEN_BLOCK, ITEM_IDS.GP_WHITE_BLOCK, ITEM_IDS.GP_WINDOW, ITEM_IDS.GP_YELLOW_BLOCK, ITEM_IDS.GP_GLASS_BLOCK, ITEM_IDS.GP_TOILET, ITEM_IDS.GP_RED_BRICKS, ITEM_IDS.GP_DEATH_SPIKES, ITEM_IDS.GP_DUNGEON_DOOR, ITEM_IDS.GP_BUSH, ITEM_IDS.GP_HEDGE, ITEM_IDS.GP_ORANGE_BLOCK, ITEM_IDS.GP_BLUE_BLOCK, ITEM_IDS.GP_POPPY, ITEM_IDS.GP_WOODEN_BACKGROUND, ITEM_IDS.GP_ROCK_BACKGROUND, ITEM_IDS.GP_POINTY_SIGN, ITEM_IDS.GP_DANGER_SIGN, ITEM_IDS.GP_BLUEBERRY],
  seeds: [] as readonly number[],
} as const;

export interface SpliceRecipe {
  seedA: number;
  seedB: number;
  resultSeedId: number;
  branch?: BiomeBranch;
}

// Splicing system removed: only Crop Seeds and Farmable Seeds exist, with no splice recipes.
export const SPLICE_RECIPES: SpliceRecipe[] = [];

export type FurnaceCategory = 'smelting' | 'gear' | 'culinary';

export interface FurnaceRecipe {
  id: string;
  category: FurnaceCategory;
  name: string;
  description: string;
  inputs: { itemId: number; qty: number }[];
  fuelQty: number; // Coal Fuel required
  outputItemId: number;
  outputQty: number;
  durationMs: number;
}

export interface OreCrusherRecipe {
  id: string;
  name: string;
  inputItemId: number;
  inputQty: number;
  outputItemId: number;
  outputQty: number;
  durationMs: number;
}

export const ORE_CRUSHER_RECIPES: OreCrusherRecipe[] = [
  {
    id: 'crush_coal',
    name: 'Extract Coal Fuel',
    inputItemId: ITEM_IDS.RAW_COAL_ORE,
    inputQty: 1,
    outputItemId: ITEM_IDS.COAL_FUEL,
    outputQty: 2,
    durationMs: 3000,
  },
  {
    id: 'crush_copper',
    name: 'Extract Copper Fragment',
    inputItemId: ITEM_IDS.RAW_COPPER_ORE,
    inputQty: 1,
    outputItemId: ITEM_IDS.COPPER_FRAGMENT,
    outputQty: 1,
    durationMs: 3000,
  },
  {
    id: 'crush_iron',
    name: 'Extract Iron Fragment',
    inputItemId: ITEM_IDS.RAW_IRON_ORE,
    inputQty: 1,
    outputItemId: ITEM_IDS.IRON_FRAGMENT,
    outputQty: 1,
    durationMs: 4000,
  },
  {
    id: 'crush_silver',
    name: 'Extract Silver Fragment',
    inputItemId: ITEM_IDS.RAW_SILVER_ORE,
    inputQty: 1,
    outputItemId: ITEM_IDS.SILVER_FRAGMENT,
    outputQty: 1,
    durationMs: 4500,
  },
  {
    id: 'crush_diamond',
    name: 'Extract Diamond Fragment',
    inputItemId: ITEM_IDS.RAW_DIAMOND_ORE,
    inputQty: 1,
    outputItemId: ITEM_IDS.DIAMOND_FRAGMENT,
    outputQty: 1,
    durationMs: 5500,
  },
  {
    id: 'crush_platinum',
    name: 'Extract Platinum Fragment',
    inputItemId: ITEM_IDS.RAW_PLATINUM_ORE,
    inputQty: 1,
    outputItemId: ITEM_IDS.PLATINUM_FRAGMENT,
    outputQty: 1,
    durationMs: 6500,
  },
  {
    id: 'crush_cosmonite',
    name: 'Extract Cosmonite Fragment',
    inputItemId: ITEM_IDS.RAW_COSMONITE_ORE,
    inputQty: 1,
    outputItemId: ITEM_IDS.COSMONITE_FRAGMENT,
    outputQty: 1,
    durationMs: 7500,
  },
  {
    id: 'crush_divinium',
    name: 'Extract Divinium Fragment',
    inputItemId: ITEM_IDS.RAW_DIVINIUM_ORE,
    inputQty: 1,
    outputItemId: ITEM_IDS.DIVINIUM_FRAGMENT,
    outputQty: 1,
    durationMs: 8000,
  },
];

export const FURNACE_RECIPES: FurnaceRecipe[] = [
  {
    id: 'smelt_copper',
    category: 'smelting',
    name: 'Refined Copper Ingot',
    description: 'Smelt 8 Copper Fragments with 4 Coal Fuel into a Refined Copper Ingot.',
    inputs: [{ itemId: ITEM_IDS.COPPER_FRAGMENT, qty: 8 }],
    fuelQty: 4,
    outputItemId: ITEM_IDS.COPPER_INGOT,
    outputQty: 1,
    durationMs: 30_000,
  },
  {
    id: 'smelt_iron',
    category: 'smelting',
    name: 'Refined Iron Ingot',
    description: 'Smelt 12 Iron Fragments with 8 Coal Fuel into a Refined Iron Ingot.',
    inputs: [{ itemId: ITEM_IDS.IRON_FRAGMENT, qty: 12 }],
    fuelQty: 8,
    outputItemId: ITEM_IDS.IRON_INGOT,
    outputQty: 1,
    durationMs: 60_000,
  },
  {
    id: 'smelt_silver',
    category: 'smelting',
    name: 'Refined Silver Ingot',
    description: 'Smelt 16 Silver Fragments with 14 Coal Fuel into a Refined Silver Ingot.',
    inputs: [{ itemId: ITEM_IDS.SILVER_FRAGMENT, qty: 16 }],
    fuelQty: 14,
    outputItemId: ITEM_IDS.SILVER_INGOT,
    outputQty: 1,
    durationMs: 95_000,
  },
  {
    id: 'smelt_diamond',
    category: 'smelting',
    name: 'Refined Diamond Ingot',
    description: 'Fuse 20 Diamond Fragments with 22 Coal Fuel into a Refined Diamond Ingot.',
    inputs: [{ itemId: ITEM_IDS.DIAMOND_FRAGMENT, qty: 20 }],
    fuelQty: 22,
    outputItemId: ITEM_IDS.DIAMOND_INGOT,
    outputQty: 1,
    durationMs: 140_000,
  },
  {
    id: 'smelt_platinum',
    category: 'smelting',
    name: 'Refined Platinum Ingot',
    description: 'Smelt 24 Platinum Fragments with 34 Coal Fuel into a Refined Platinum Ingot.',
    inputs: [{ itemId: ITEM_IDS.PLATINUM_FRAGMENT, qty: 24 }],
    fuelQty: 34,
    outputItemId: ITEM_IDS.PLATINUM_INGOT,
    outputQty: 1,
    durationMs: 190_000,
  },
  {
    id: 'smelt_cosmonite',
    category: 'smelting',
    name: 'Refined Cosmonite Ingot',
    description: 'Forge 28 Cosmonite Fragments with 48 Coal Fuel into a Refined Cosmonite Ingot.',
    inputs: [{ itemId: ITEM_IDS.COSMONITE_FRAGMENT, qty: 28 }],
    fuelQty: 48,
    outputItemId: ITEM_IDS.COSMONITE_INGOT,
    outputQty: 1,
    durationMs: 245_000,
  },
  {
    id: 'smelt_divinium',
    category: 'smelting',
    name: 'Refined Divinium Ingot',
    description: 'Transmute 32 Divinium Fragments with 64 Coal Fuel into a Refined Divinium Ingot.',
    inputs: [{ itemId: ITEM_IDS.DIVINIUM_FRAGMENT, qty: 32 }],
    fuelQty: 64,
    outputItemId: ITEM_IDS.DIVINIUM_INGOT,
    outputQty: 1,
    durationMs: 300_000,
  },
];

export const RETIRED_ITEM_IDS: ReadonlySet<number> = new Set<number>([
  101, // WORLD_LOCK
  102, // SMALL_LOCK (Builder Area Lock)
  121, // BFG_COLLECTOR
  122, // EXCHANGE_TERMINAL
  123, // MINING_SCROLL
  150, // MICRO_SHARE_LOCK
  151, // SMALL_SHARE_LOCK
  152, // COVER_SHARE_LOCK
  220, // FISH_MINNOW (legacy)
  221, // FISH_CARP (legacy)
  222, // FISH_GLACIER_TROUT (legacy)
  223, // FISH_SLIMEFIN (legacy)
  224, // STARTER_BAIT (legacy)
  230, // BUFF_GLACIER_FILLET
  231, // BUFF_MINER_CHOWDER
  232, // BUFF_LUCK_BROTH
  746, // CRYSTAL_ORE (retired legacy ore)
  772, // SEED_CRYSTAL_ORE (retired legacy ore seed)
  793, // OBSIDIAN_VEIN (retired legacy ore vein)
  834, // RAW_GOLD_ORE (retired non-canonical ore)
  836, // RAW_RUBIDRITE_ORE (retired non-canonical ore)
  837, // RAW_EMERALDAZYTE_ORE (retired non-canonical ore)
  838, // RAW_OBSIDIUM_ORE (retired non-canonical ore)
  840, // RAW_MYTHRILYTE_ORE (retired non-canonical ore)
  841, // RAW_OMEGAZYTE_ORE (retired non-canonical ore)
  // All 40 retired legacy Farmablocks (900..939) & 40 legacy Seeds (950..989)
  ...Array.from({ length: 40 }, (_, i) => 900 + i),
  ...Array.from({ length: 40 }, (_, i) => 950 + i),
]);
