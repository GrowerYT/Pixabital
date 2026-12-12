export type ItemCategory =
  | 'tool'
  | 'foreground'
  | 'farmable'
  | 'background'
  | 'seed'
  | 'interactive'
  | 'lock'
  | 'wearable'
  | 'fluid'
  | 'material'
  | 'consumable'
  | 'misc';

export type CollisionType = 'none' | 'solid' | 'platform';

export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type WearableSlot = 'head' | 'face' | 'back' | 'torso' | 'hair' | 'hand' | 'legs' | 'feet' | 'bait' | 'aura';

export type BackMobilityTrait = 'wings' | 'propulsion_pack';

export type ToolKind = 'fist' | 'wrench' | 'pickaxe' | 'rod' | 'hoe';

export type BiomeBranch = 'starter' | 'desert' | 'arctic' | 'cave' | 'tech';

export type BuffType = 'move_speed' | 'break_speed' | 'luck';

export type WorldSceneryTheme =
  | 'baseline'
  | 'aurora_horizon'
  | 'solar_flare'
  | 'nebula_drift'
  | 'frozen_expanse'
  | 'autumn_valley'
  | 'cherry_blossom'
  | 'industrial_skyline'
  | 'radiation_zone'
  | 'red_giant_dyson_sphere'
  // Legacy compatibility keys for existing saved worlds
  | 'deep_space_station'
  | 'apocalyptic_asteroid_rain'
  | 'event_horizon'
  | 'abyssal_bioluminescent_trench'
  | 'cyber_synth_grid'
  | 'celestial_divinium_sanctuary';

export interface SceneryThemeSpec {
  theme: WorldSceneryTheme;
  orbItemId: number;
  conceptNumber?: number;
  name: string;
  shortLabel: string;
  description: string;
  signatureEventLabel?: string;
  accentHex: string;
  secondaryHex: string;
}

export interface BuffEffect {
  buffType: BuffType;
  label: string;
  bonusPct: number;
  durationMs: number;
}

export interface DropEntry {
  itemId: number;
  chance: number; // 0..1
  minQty: number;
  maxQty: number;
}

export interface ItemDefinition {
  id: number;
  key: string;
  name: string;
  description: string;
  category: ItemCategory;
  rarity: ItemRarity;
  stackLimit: number;
  collision: CollisionType;
  breakable: boolean;
  hardness: number;
  placeable: boolean;
  tradeable: boolean;
  gemValue: number;
  xpValue: number;
  storePrice?: number;
  producesTileId?: number;
  growthTimeMs?: number;
  seedId?: number;
  wearableSlot?: WearableSlot;
  backMobilityTrait?: BackMobilityTrait;
  lockRadius?: number;
  drops?: DropEntry[];
  colorPrimary: string;
  colorSecondary: string;
  colorAccent: string;
  transparent?: boolean;
  growPixelRarity?: number;
  hardnessVerified?: boolean;
  seedDropChance?: number | null;
  seedDropChanceVerified?: boolean;
  gemValueVerified?: boolean;
  treeHarvestYield?: { minBlocks: number; maxBlocks: number; seedChance: number };
  treeHarvestYieldVerified?: boolean;
  bonusHarvestDrops?: DropEntry[];
  bonusHarvestDropsVerified?: boolean;
  referenceNote?: string;
  economyValue?: number | null;
  spliceIngredients?: [number, number];
  biomeBranch?: BiomeBranch;
  fluidKind?: 'water' | 'acid';
  surfaceEffect?: 'ice' | 'bounce' | 'hazard';
  toolKind?: ToolKind;
  toolPower?: number;
  rodType?: 1 | 2 | 3 | 4 | 5 | 6;
  rodUpgradeLevels?: readonly [1, 2, 3];
  fishDepthProfile?: { minDepthLevel: number; maxDepthLevel: number; preferredDepthLevel: number };
  maxDurability?: number;
  repairMaterialId?: number;
  repairQty?: number;
  buffEffect?: BuffEffect;
  farmableTier?: 1 | 2 | 3 | 4 | 5;
  fuelCellVolume?: 1 | 2 | 3 | 4 | 5;
  baitIntendedDepth?: 1 | 2 | 3 | 4 | 5 | 6;
  fishDepth?: 1 | 2 | 3 | 4 | 5 | 6;
  seedMedium?: 'pot' | 'plowed_soil';
  worldXpValue?: number;
  cropSellAlterbits?: number;
  cropGemPrice?: number;
  cropAlterbitPrice?: number;
  undroppable?: boolean;
}

// Stable numeric item & tile IDs (Unified GrowPixel + Core Primitives + Locks + Vending + Wearables)
export const ITEM_IDS = {
  AIR: 0,
  FIST: 1,
  WRENCH: 2,
  BG_SKY: 3,

  // Abyssal Bedrock (10) & Entrance Portal (100) & World Core & Vending
  BEDROCK: 10,
  ENTRANCE_PORTAL: 100,
  WORLD_CORE: 153,
  LANDLORD_NPC: 154,
  WORLD_BLAST: 155,
  GREENS_VENDOR_NPC: 156,
  STARTER_LOOTBOX: 157,
  PIXOBYTE_DIGICHANGE: 158,
  RIFT_TERMINAL_NPC: 159,
  VENDING_MACHINE: 103,

  // Fluids & Parkour (110..119)
  WATER_SOURCE: 110,
  SHALLOW_WATER: 110,
  ACID_SOURCE: 111,
  BOUNCE_PAD: 112,
  OCEAN_WATER: 113,
  DARKDEPTH_WATER: 114,

  // Machines (120, 124)
  STONE_FURNACE: 120,
  ORE_CRUSHER: 124,

  // 7 Tiered Pickaxes, Farming Hoe & 3 Water-Tier Fishing Rods (130..143)
  WOODEN_BRANCHAXE: 130,
  STONETIP_PICKAXE: 131,
  COOPER_PICKAXE: 132,
  FARMING_HOE: 133,
  IRON_PICKAXE: 134,
  TOY_OF_A_ROD: 135,
  SHALLOW_WATER_ROD: 135,
  RUSTY_DUSTY_ROD: 136,
  OCEAN_WATER_ROD: 136,
  HOBBYIST_FISHING_ROD: 137,
  DARKDEPTH_WATER_ROD: 137,
  COMPETITIVE_FISHING_ROD: 138,
  REINFORCED_STRONGMAN_ROD: 139,
  UNIVERSAL_MASTER_ROD: 140,
  TITANIUM_PICKAXE: 141,
  CRSTALIC_PICKAXE: 142,
  UNIVERSIUM_PICKAXE: 143,

  // Exclusive Mining Fuel, Ore Fragments & Refined Ingots (200..219)
  COAL_FUEL: 200,
  COPPER_FRAGMENT: 201,
  IRON_FRAGMENT: 202,
  CRYSTAL_FRAGMENT: 203,
  OBSIDIAN_FRAGMENT: 204,
  SILVER_FRAGMENT: 205,
  DIAMOND_FRAGMENT: 206,
  PLATINUM_FRAGMENT: 207,
  COSMONITE_FRAGMENT: 208,
  DIVINIUM_FRAGMENT: 209,
  COPPER_INGOT: 210,
  IRON_INGOT: 211,
  CRYSTAL_INGOT: 212,
  OBSIDIAN_INGOT: 213,
  SILVER_INGOT: 214,
  DIAMOND_INGOT: 215,
  PLATINUM_INGOT: 216,
  COSMONITE_INGOT: 217,
  DIVINIUM_INGOT: 218,

  // 12 Water-Tiered Fishing Baits & Lures (240..251 — 4 per Water Pool Tier)
  BAIT_D1_EARTHWORM: 240,
  BAIT_D1_GOLDEN_CRICKET: 241,
  BAIT_D2_MINNOW_JIG: 242,
  BAIT_D2_SHIMMER_SPINNER: 243,
  BAIT_D3_SAND_SHRIMP: 244,
  BAIT_D3_EMERALD_SPOON: 245,
  BAIT_D4_SQUID_STRIP: 246,
  BAIT_D4_LUMINOUS_PLUG: 247,
  BAIT_D5_LANTERN_GRUB: 248,
  BAIT_D5_ABYSSAL_CRANK: 249,
  BAIT_D6_VIPERFISH_CHUNK: 250,
  BAIT_D6_CELESTIAL_LURE: 251,

  // 27 Water-Type Fish Species (260..286 — Shallow: 11 [260..270], Ocean: 9 [271..279], Darkdepth: 7 [280..286])
  // Pool 1: Shallow Water (11 species: Common x4, Uncommon x3, Rare x2, Epic x1, Legendary x1)
  FISH_BLUEGILL: 260,
  FISH_YELLOW_PERCH: 261,
  FISH_CREEK_CHUB: 262,
  FISH_BROOK_SILVERSIDE: 263,
  FISH_RAINBOW_TROUT: 264,
  FISH_SPOTTED_BASS: 265,
  FISH_REDEAR_SUNFISH: 266,
  FISH_NORTHERN_PIKE: 267,
  FISH_CHANNEL_CATFISH: 268,
  FISH_GOLDEN_DORADO: 269,
  FISH_ARAPAIMA: 270,
  // Pool 2: Ocean Water (9 species: Common x4, Uncommon x2, Rare x1, Epic x1, Legendary x1)
  FISH_ATLANTIC_MACKEREL: 271,
  FISH_SILVER_HERRING: 272,
  FISH_PACIFIC_SARDINE: 273,
  FISH_BLUERUNNER_JACK: 274,
  FISH_RED_SNAPPER: 275,
  FISH_MAHI_MAHI: 276,
  FISH_YELLOWFIN_TUNA: 277,
  FISH_SWORDFISH: 278,
  FISH_BLUE_MARLIN: 279,
  // Pool 3: Darkdepth Water (7 species: Common x2, Uncommon x2, Rare x1, Epic x1, Legendary x1)
  FISH_SABLEFISH: 280,
  FISH_FANGTOOTH: 281,
  FISH_BLACK_SWALLOWER: 282,
  FISH_BLOBFISH: 283,
  FISH_DEEP_SEA_ANGLERFISH: 284,
  FISH_VAMPIRE_SQUID: 285,
  FISH_COELACANTH: 286,
  // Legacy compatibility aliases
  FISH_ATLANTIC_COD: 272,
  FISH_PACIFIC_HALIBUT: 273,
  FISH_OPAH: 269,
  FISH_GIANT_OARFISH: 270,
  FISH_FRILLED_SHARK: 279,

  // Wearables & Cosmetics (401..413)
  WEAR_GOLD_CROWN: 401,
  WEAR_EXPLORER_HAT: 402,
  WEAR_CYBER_VISOR: 403,
  WEAR_SKY_WINGS: 404,
  WEAR_SPACE_HELMET: 405,
  WEAR_ASTRO_SUIT: 406,
  WEAR_ASTRO_PANTS: 407,
  WEAR_ASTRO_BOOTS: 408,
  WEAR_LIFESUP_BACKPACK: 409,
  WEAR_DRAGON_BONE_WINGS: 410,
  WEAR_ANGEL_WINGS: 411,
  WEAR_DEMONIC_WINGS: 412,
  WEAR_LEGENDARY_STELLAR_WINGS: 413,
  // Medieval Knight Armor Sets & Capes (Copper: 414..418, Iron: 419..423, Platinum: 424..428)
  WEAR_COPPER_GREATHELM: 414,
  WEAR_COPPER_HAUBERK: 415,
  WEAR_COPPER_GREAVES: 416,
  WEAR_COPPER_SABATONS: 417,
  WEAR_SQUIRE_CAPE: 418,
  WEAR_IRON_BARBUTE_HELM: 419,
  WEAR_IRON_CUIRASS: 420,
  WEAR_IRON_CUISSES: 421,
  WEAR_IRON_SABATONS: 422,
  WEAR_CRIMSON_CLOAK: 423,
  WEAR_PLATINUM_CROWNHELM: 424,
  WEAR_PLATINUM_BREASTPLATE: 425,
  WEAR_PLATINUM_GREAVES: 426,
  WEAR_PLATINUM_SABATONS: 427,
  WEAR_PLATINUM_MANTLE: 428,
  // Wearable Aura Effects (429..434, 445..448)
  WEAR_AURA_EMBER: 429,
  WEAR_AURA_VERDANT: 430,
  WEAR_AURA_FROSTBITE: 431,
  WEAR_AURA_ARCANE: 432,
  WEAR_AURA_VOID: 433,
  WEAR_AURA_CELESTIAL: 434,
  // Tier 4: Cosmonite Knight Set (435..439)
  WEAR_COSMONITE_GREATHELM: 435,
  WEAR_COSMONITE_CUIRASS: 436,
  WEAR_COSMONITE_GREAVES: 437,
  WEAR_COSMONITE_SABATONS: 438,
  WEAR_COSMONITE_MANTLE: 439,
  // Tier 5: Divine Knight Set (440..444)
  WEAR_DIVINE_CROWNHELM: 440,
  WEAR_DIVINE_AEGIS_PLATE: 441,
  WEAR_DIVINE_GREAVES: 442,
  WEAR_DIVINE_SABATONS: 443,
  WEAR_DIVINE_MANTLE: 444,
  // 4 Game-Themed Wearable Auras (445..448)
  WEAR_AURA_THUNDERSTORM: 445,
  WEAR_AURA_PIXOBYTE: 446,
  WEAR_AURA_COSMONITE: 447,
  WEAR_AURA_DIVINIUM: 448,
  // 5 Wearable Knight Swords Completing All 5 Knight Sets (449..453)
  WEAR_SWORD_COPPER: 449,
  WEAR_SWORD_IRON: 450,
  WEAR_SWORD_PLATINUM: 451,
  WEAR_SWORD_COSMONITE: 452,
  WEAR_SWORD_DIVINE: 453,
  // Bio-Hazard Protective Suit Set (454..458)
  WEAR_BIOHAZARD_HOOD: 454,
  WEAR_BIOHAZARD_SUIT: 455,
  WEAR_BIOHAZARD_TROUSERS: 456,
  WEAR_BIOHAZARD_BOOTS: 457,
  WEAR_BIOHAZARD_TANK: 458,
  // Cybernetic Operative Set (459..463)
  WEAR_CYBER_OP_HELM: 459,
  WEAR_CYBER_OP_ARMOR: 460,
  WEAR_CYBER_OP_GREAVES: 461,
  WEAR_CYBER_OP_BOOTS: 462,
  WEAR_CYBER_OP_RELAY_RIG: 463,
  // Titan Exoskeleton Set (464..468)
  WEAR_TITAN_DOME_HELM: 464,
  WEAR_TITAN_EXO_CHASSIS: 465,
  WEAR_TITAN_HYDRAULIC_LEGS: 466,
  WEAR_TITAN_SABATONS: 467,
  WEAR_TITAN_FUSION_CORE: 468,
  // Interstellar Marine Set (469..473)
  WEAR_MARINE_HELMET: 469,
  WEAR_MARINE_CHESTPLATE: 470,
  WEAR_MARINE_GREAVES: 471,
  WEAR_MARINE_BOOTS: 472,
  WEAR_MARINE_PROPULSION_PACK: 473,

  // GrowPixel collection blocks (500..541) and matching seeds (600..641)
  GP_DIRT: 500,
  GP_ROCK: 501,
  GP_LAVA: 502,
  GP_CAVE_BACKGROUND: 503,
  GP_SAND: 504,
  GP_DOOR: 505,
  GP_GLASS_PANE: 506,
  GP_GRASS: 507,
  GP_LAVA_ROCK: 508,
  GP_SIGN: 509,
  WOODEN_SIGN: 509,
  GP_WOOD_BLOCK: 510,
  GP_BRICKS: 511,
  GP_CRAPPY_SIGN: 512,
  GP_DAISY: 513,
  GP_MUSHROOM: 514,
  GP_ROSE: 515,
  GP_WHEAT: 516,
  GP_WOODEN_PLATFORM: 517,
  GP_BLACK_BLOCK: 518,
  GP_BROWN_BLOCK: 519,
  GP_GREY_BLOCK: 520,
  GP_RED_BLOCK: 521,
  GP_AQUA_BLOCK: 522,
  GP_GREEN_BLOCK: 523,
  GP_WHITE_BLOCK: 524,
  GP_WINDOW: 525,
  GP_YELLOW_BLOCK: 526,
  GP_GLASS_BLOCK: 527,
  GP_TOILET: 528,
  GP_RED_BRICKS: 529,
  GP_DEATH_SPIKES: 530,
  GP_DUNGEON_DOOR: 531,
  GP_BUSH: 532,
  GP_HEDGE: 533,
  GP_ORANGE_BLOCK: 534,
  GP_BLUE_BLOCK: 535,
  GP_POPPY: 536,
  GP_WOODEN_BACKGROUND: 537,
  GP_ROCK_BACKGROUND: 538,
  GP_POINTY_SIGN: 539,
  GP_DANGER_SIGN: 540,
  GP_BLUEBERRY: 541,

  GP_SEED_DIRT: 600,
  GP_SEED_ROCK: 601,
  GP_SEED_LAVA: 602,
  GP_SEED_CAVE_BACKGROUND: 603,
  GP_SEED_SAND: 604,
  GP_SEED_DOOR: 605,
  GP_SEED_GLASS_PANE: 606,
  GP_SEED_GRASS: 607,
  GP_SEED_LAVA_ROCK: 608,
  GP_SEED_SIGN: 609,
  GP_SEED_WOOD_BLOCK: 610,
  GP_SEED_BRICKS: 611,
  GP_SEED_CRAPPY_SIGN: 612,
  GP_SEED_DAISY: 613,
  GP_SEED_MUSHROOM: 614,
  GP_SEED_ROSE: 615,
  GP_SEED_WHEAT: 616,
  GP_SEED_WOODEN_PLATFORM: 617,
  GP_SEED_BLACK_BLOCK: 618,
  GP_SEED_BROWN_BLOCK: 619,
  GP_SEED_GREY_BLOCK: 620,
  GP_SEED_RED_BLOCK: 621,
  GP_SEED_AQUA_BLOCK: 622,
  GP_SEED_GREEN_BLOCK: 623,
  GP_SEED_WHITE_BLOCK: 624,
  GP_SEED_WINDOW: 625,
  GP_SEED_YELLOW_BLOCK: 626,
  GP_SEED_GLASS_BLOCK: 627,
  GP_SEED_TOILET: 628,
  GP_SEED_RED_BRICKS: 629,
  GP_SEED_DEATH_SPIKES: 630,
  GP_SEED_DUNGEON_DOOR: 631,
  GP_SEED_BUSH: 632,
  GP_SEED_HEDGE: 633,
  GP_SEED_ORANGE_BLOCK: 634,
  GP_SEED_BLUE_BLOCK: 635,
  GP_SEED_POPPY: 636,
  GP_SEED_WOODEN_BACKGROUND: 637,
  GP_SEED_ROCK_BACKGROUND: 638,
  GP_SEED_POINTY_SIGN: 639,
  GP_SEED_DANGER_SIGN: 640,
  GP_SEED_BLUEBERRY: 641,

  // World-specific natural blocks (700..748)
  DESERT_SAND: 700,
  RED_SANDSTONE: 701,
  DESERT_HARDPAN: 702,
  SALT_CRUST: 703,
  DUNE_GRASS: 704,
  CACTUS: 705,
  DRY_ROOT: 706,
  DESERT_GRAVEL: 707,
  FROST_SNOW: 720,
  PACKED_SNOW: 721,
  GLACIER_ICE: 722,
  PERMAFROST: 723,
  FROZEN_DIRT: 724,
  BLUE_ICE: 725,
  FROST_ROCK: 726,
  ICICLE: 727,
  CAVE_LIMESTONE: 740,
  CAVE_SHALE: 741,
  CAVE_GRAVEL: 742,
  GRANITE: 743,
  STALACTITE: 744,
  STALAGMITE: 745,
  UNDERGROUND_CLAY: 747,
  CAVE_BACKGROUND_WALL: 748,

  // Biome Tech Tree Seeds (750..774) & Tech Splices (780..784)
  SEED_DESERT_SAND: 750,
  SEED_RED_SANDSTONE: 751,
  SEED_DESERT_HARDPAN: 752,
  SEED_SALT_CRUST: 753,
  SEED_DUNE_GRASS: 754,
  SEED_CACTUS: 755,
  SEED_DRY_ROOT: 756,
  SEED_DESERT_GRAVEL: 757,
  SEED_FROST_SNOW: 758,
  SEED_PACKED_SNOW: 759,
  SEED_GLACIER_ICE: 760,
  SEED_PERMAFROST: 761,
  SEED_FROZEN_DIRT: 762,
  SEED_BLUE_ICE: 763,
  SEED_FROST_ROCK: 764,
  SEED_ICICLE: 765,
  SEED_CAVE_LIMESTONE: 766,
  SEED_CAVE_SHALE: 767,
  SEED_CAVE_GRAVEL: 768,
  SEED_GRANITE: 769,
  SEED_STALACTITE: 770,
  SEED_STALAGMITE: 771,
  SEED_UNDERGROUND_CLAY: 773,
  SEED_CAVE_BACKGROUND_WALL: 774,
  SEED_WATER_SOURCE: 780,
  SEED_ACID_SOURCE: 781,
  SEED_BOUNCE_PAD: 782,
  SEED_OCEAN_WATER: 783,
  SEED_DARKDEPTH_WATER: 784,

  // Rift World Filler Stone & 8 Canonical Ore Chunk Blocks (789..798)
  RIFT_STONE: 789,
  ORE_CHUNK_COAL: 790,
  COAL_VEIN: 790,
  ORE_CHUNK_COPPER: 791,
  COPPER_VEIN: 791,
  ORE_CHUNK_IRON: 792,
  IRON_VEIN: 792,
  ORE_CHUNK_SILVER: 794,
  ORE_CHUNK_DIAMOND: 795,
  ORE_CHUNK_PLATINUM: 796,
  ORE_CHUNK_COSMONITE: 797,
  ORE_CHUNK_DIVINIUM: 798,

  // Rift Access Keys T-1 .. T-5 (810..814)
  GATE_KEY_I: 810,
  GATE_KEY_II: 811,
  GATE_KEY_III: 812,
  GATE_KEY_IV: 813,
  GATE_KEY_V: 814,

  // 8 Canonical Ores (Coal, Copper, Iron, Silver, Diamond, Platinum, Cosmonite, Divinium)
  RAW_COAL_ORE: 830,
  RAW_COPPER_ORE: 831,
  RAW_IRON_ORE: 832,
  RAW_SILVER_ORE: 833,
  RAW_DIAMOND_ORE: 835,
  RAW_DIVINIUM_ORE: 839,
  RAW_PLATINUM_ORE: 842,
  RAW_COSMONITE_ORE: 843,

  // Agricultural Overhaul & Machinery
  SEED_POT: 550,
  MATTERAGEN_BOTANICAL: 551,
  MATTERAGEN_GEOMINERAL: 552,
  MATTERAGEN_LUMINESCENT: 553,
  MATTERAGEN_ARCANE: 554,
  MATTERAGEN_COSMIC: 555,
  ATM_MACHINE: 556,
  VAULTBOX: 557,
  PLOWED_DIRT_SOIL: 558,
  SCENIC_MODULATOR: 560,
  SHIFTER_ORB_BASELINE: 561,
  SHIFTER_ORB_DEEP_SPACE: 562,
  SHIFTER_ORB_ASTEROID_RAIN: 563,
  SHIFTER_ORB_EVENT_HORIZON: 564,
  DISPLAY_BLOCK: 565,
  GUESTBOOK: 566,
  FISH_ARCHIVE: 567,
  MANNEQUIN: 571,
  SHIFTER_ORB_ABYSSAL_TRENCH: 568,
  SHIFTER_ORB_CYBER_SYNTH: 569,
  SHIFTER_ORB_CELESTIAL_SANCTUARY: 570,
  // 9 Selected Shifter Orb Scenery Concepts (#1, #2, #4, #7, #13, #14, #15, #17, #20)
  SHIFTER_ORB_AURORA_HORIZON: 572,
  SHIFTER_ORB_SOLAR_FLARE: 573,
  SHIFTER_ORB_NEBULA_DRIFT: 574,
  SHIFTER_ORB_FROZEN_EXPANSE: 575,
  SHIFTER_ORB_AUTUMN_VALLEY: 576,
  SHIFTER_ORB_CHERRY_BLOSSOM: 577,
  SHIFTER_ORB_INDUSTRIAL_SKYLINE: 578,
  SHIFTER_ORB_RADIATION_ZONE: 579,
  SHIFTER_ORB_RED_GIANT: 580,

  // 25 Generator-Themed Framed Stasis Field Farmablocks (1200..1224): 5 Matteragen Tiers × 5 Volume States
  FUELCELL_T1_V1: 1200,
  FUELCELL_T1_V2: 1201,
  FUELCELL_T1_V3: 1202,
  FUELCELL_T1_V4: 1203,
  FUELCELL_T1_V5: 1204,
  FUELCELL_T2_V1: 1205,
  FUELCELL_T2_V2: 1206,
  FUELCELL_T2_V3: 1207,
  FUELCELL_T2_V4: 1208,
  FUELCELL_T2_V5: 1209,
  FUELCELL_T3_V1: 1210,
  FUELCELL_T3_V2: 1211,
  FUELCELL_T3_V3: 1212,
  FUELCELL_T3_V4: 1213,
  FUELCELL_T3_V5: 1214,
  FUELCELL_T4_V1: 1215,
  FUELCELL_T4_V2: 1216,
  FUELCELL_T4_V3: 1217,
  FUELCELL_T4_V4: 1218,
  FUELCELL_T4_V5: 1219,
  FUELCELL_T5_V1: 1220,
  FUELCELL_T5_V2: 1221,
  FUELCELL_T5_V3: 1222,
  FUELCELL_T5_V4: 1223,
  FUELCELL_T5_V5: 1224,

  // Fresh Greens Vendor Crop Seeds (1000..1005, 1030..1043), Crop Blocks (1010..1015, 1050..1063), and Harvested Crops (1020..1025, 1070..1083)
  CROP_SEED_RADISH: 1000,
  CROP_SEED_CARROT: 1001,
  CROP_SEED_CABBAGE: 1002,
  CROP_SEED_TOMATO: 1003,
  CROP_SEED_CORN: 1004,
  CROP_SEED_MELON: 1005,
  CROP_SEED_EGGPLANT: 1030,
  CROP_SEED_CHILI: 1031,
  CROP_SEED_SQUASH: 1032,
  CROP_SEED_STRAWBERRY: 1033,
  CROP_SEED_PUMPKIN: 1034,
  CROP_SEED_PINEAPPLE: 1035,
  CROP_SEED_FROSTBERRY: 1036,
  CROP_SEED_ARTICHOKE: 1037,
  CROP_SEED_DRAGONFRUIT: 1038,
  CROP_SEED_BELLFLOWER: 1039,
  CROP_SEED_LOTUS: 1040,
  CROP_SEED_TRUFFLE: 1041,
  CROP_SEED_ELDERBERRY: 1042,
  CROP_SEED_AMBROSIA: 1043,

  CROP_BLOCK_RADISH: 1010,
  CROP_BLOCK_CARROT: 1011,
  CROP_BLOCK_CABBAGE: 1012,
  CROP_BLOCK_TOMATO: 1013,
  CROP_BLOCK_CORN: 1014,
  CROP_BLOCK_MELON: 1015,
  CROP_BLOCK_EGGPLANT: 1050,
  CROP_BLOCK_CHILI: 1051,
  CROP_BLOCK_SQUASH: 1052,
  CROP_BLOCK_STRAWBERRY: 1053,
  CROP_BLOCK_PUMPKIN: 1054,
  CROP_BLOCK_PINEAPPLE: 1055,
  CROP_BLOCK_FROSTBERRY: 1056,
  CROP_BLOCK_ARTICHOKE: 1057,
  CROP_BLOCK_DRAGONFRUIT: 1058,
  CROP_BLOCK_BELLFLOWER: 1059,
  CROP_BLOCK_LOTUS: 1060,
  CROP_BLOCK_TRUFFLE: 1061,
  CROP_BLOCK_ELDERBERRY: 1062,
  CROP_BLOCK_AMBROSIA: 1063,

  CROP_RADISH: 1020,
  CROP_CARROT: 1021,
  CROP_CABBAGE: 1022,
  CROP_TOMATO: 1023,
  CROP_CORN: 1024,
  CROP_MELON: 1025,
  CROP_EGGPLANT: 1070,
  CROP_CHILI: 1071,
  CROP_SQUASH: 1072,
  CROP_STRAWBERRY: 1073,
  CROP_PUMPKIN: 1074,
  CROP_PINEAPPLE: 1075,
  CROP_FROSTBERRY: 1076,
  CROP_ARTICHOKE: 1077,
  CROP_DRAGONFRUIT: 1078,
  CROP_BELLFLOWER: 1079,
  CROP_LOTUS: 1080,
  CROP_TRUFFLE: 1081,
  CROP_ELDERBERRY: 1082,
  CROP_AMBROSIA: 1083,

  // Sci-fi Infusion Space Station Pack (1100..1114: Core Pack + 1115..1135: 21-Item Orbital Expansion)
  SCIFI_ORBITAL_HULL: 1100,
  SCIFI_AIRLOCK_FRAME: 1101,
  SCIFI_CRYO_PANEL: 1102,
  SCIFI_SOLAR_LATTICE: 1103,
  SCIFI_VIEWGLASS: 1104,
  SCIFI_ION_CONDUIT: 1105,
  SCIFI_BULKHEAD_BG: 1106,
  SCIFI_TELEMETRY_BG: 1107,
  SCIFI_STARFIELD_BG: 1108,
  SCIFI_POWER_SPINE_BG: 1109,
  SCIFI_QUARANTINE_BG: 1110,
  SCIFI_HEX_REACTOR_BG: 1111,
  SCIFI_AIRLOCK_DOOR: 1112,
  SCIFI_HOVER_PLATFORM: 1113,
  SCIFI_HOLO_CATWALK: 1114,
  // 4 Mergable Solid Blocks
  SCIFI_AEGIS_ARMOR: 1115,
  SCIFI_PULSE_CONDUIT: 1116,
  SCIFI_AMBER_PLATING: 1117,
  SCIFI_CARBON_LATTICE: 1118,
  // 2 Single-Chunk Solid Blocks (distinct individual borders)
  SCIFI_REACTOR_CUBE: 1119,
  SCIFI_SUPPLY_CRATE: 1120,
  // 5 Recessed Background Walls
  SCIFI_RIBBING_BG: 1121,
  SCIFI_CIRCUIT_BG: 1122,
  SCIFI_AMBER_BAY_BG: 1123,
  SCIFI_GRATE_BG: 1124,
  SCIFI_COOLANT_BG: 1125,
  // 5 Walkthrough Decorative Props
  SCIFI_HOLO_PROJECTOR: 1126,
  SCIFI_RELAY_CONSOLE: 1127,
  SCIFI_STASIS_POD: 1128,
  SCIFI_BEACON_LAMP: 1129,
  SCIFI_COMM_ANTENNA: 1130,
  // 2 Horizontally Mergable Platforms
  SCIFI_GRATE_DECK: 1131,
  SCIFI_MAGRAIL_BRIDGE: 1132,
  // 3 Wrench-Editable Sci-Fi Signs
  SCIFI_HOLO_SIGN: 1133,
  SCIFI_HAZARD_SIGN: 1134,
  SCIFI_WAYFINDER_SIGN: 1135,

  // Modern Processed Structural Blocks (20 Foreground Solid Blocks: 1140..1159)
  MODERN_POURED_CONCRETE: 1140,
  MODERN_RED_BRICK: 1141,
  MODERN_CINDER_BLOCK: 1142,
  MODERN_TRAVERTINE: 1143,
  MODERN_CARRARA_MARBLE: 1144,
  MODERN_HONED_BASALT: 1145,
  MODERN_OAK_PLANK: 1146,
  MODERN_WALNUT_TIMBER: 1147,
  MODERN_WHITEWASH_PINE: 1148,
  MODERN_TERRACOTTA_TILE: 1149,
  MODERN_STEEL_GIRDER: 1150,
  MODERN_CORRUGATED_ZINC: 1151,
  MODERN_CORTEN_PLATE: 1152,
  MODERN_COPPER_CLADDING: 1153,
  MODERN_REBAR_CONCRETE: 1154,
  MODERN_ASPHALT_PAVING: 1155,
  MODERN_SUBWAY_CERAMIC: 1156,
  MODERN_TERRAZZO_SLAB: 1157,
  MODERN_CURTAIN_GLASS: 1158,
  MODERN_HAZARD_CURB: 1159,

  // Modern Architectural Background Walls (10 Recessed Walls: 1160..1169)
  MODERN_PLASTER_WALL: 1160,
  MODERN_LOFT_BRICK_WALL: 1161,
  MODERN_CONCRETE_WALL: 1162,
  MODERN_CEDAR_SLAT_WALL: 1163,
  MODERN_SLATE_TILE_WALL: 1164,
  MODERN_RIBBED_METAL_WALL: 1165,
  MODERN_FROSTED_GLASS_WALL: 1166,
  MODERN_PARQUET_WALL: 1167,
  MODERN_SAGE_TILE_WALL: 1168,
  MODERN_CONDUIT_WALL: 1169,
} as const;

export interface BaitCatalogSeed {
  id: number;
  key: string;
  name: string;
  depth: 1 | 2 | 3;
  pairRank: 1 | 2;
  rarity: ItemRarity;
  gemPrice: number;
  description: string;
  colorPrimary: string;
  colorSecondary: string;
  colorAccent: string;
}

// Register the 12 Water-Tiered Fishing Baits & Lures (240..251 — 4 per Water Pool Tier 1..3)
export const BAIT_CATALOG_SEEDS: ReadonlyArray<BaitCatalogSeed> = [
  { id: ITEM_IDS.BAIT_D1_EARTHWORM, key: 'bait_d1_earthworm', name: 'Earthworm Bait', depth: 1, pairRank: 1, rarity: 'common', gemPrice: 15, description: 'Shallow Water standard bait. Modest Big Fish Magnet & Exotic Filter for Shallow Water pools.', colorPrimary: '#e17055', colorSecondary: '#7f3d2c', colorAccent: '#fab1a0' },
  { id: ITEM_IDS.BAIT_D1_GOLDEN_CRICKET, key: 'bait_d1_golden_cricket', name: 'Golden Cricket Lure', depth: 1, pairRank: 2, rarity: 'uncommon', gemPrice: 40, description: 'Shallow Water upgraded lure. Stronger Big Fish Magnet & Exotic Filter for Shallow Water species.', colorPrimary: '#facc15', colorSecondary: '#854d0e', colorAccent: '#fef08a' },
  { id: ITEM_IDS.BAIT_D2_MINNOW_JIG, key: 'bait_d2_minnow_jig', name: 'Minnow Jig', depth: 1, pairRank: 1, rarity: 'common', gemPrice: 30, description: 'Shallow Water precision jig tuned for swift freshwater strikes.', colorPrimary: '#38bdf8', colorSecondary: '#0c4a6e', colorAccent: '#e0f2fe' },
  { id: ITEM_IDS.BAIT_D2_SHIMMER_SPINNER, key: 'bait_d2_shimmer_spinner', name: 'Shimmer Spinner Lure', depth: 1, pairRank: 2, rarity: 'uncommon', gemPrice: 75, description: 'Shallow Water flash-blade spinner attracting rare & legendary freshwater giants.', colorPrimary: '#fb7185', colorSecondary: '#881337', colorAccent: '#fef08a' },
  { id: ITEM_IDS.BAIT_D3_SAND_SHRIMP, key: 'bait_d3_sand_shrimp', name: 'Sand Shrimp Bait', depth: 2, pairRank: 1, rarity: 'uncommon', gemPrice: 55, description: 'Ocean Water standard bait scented for marine reef and pelagic predators.', colorPrimary: '#fb923c', colorSecondary: '#7c2d12', colorAccent: '#fed7aa' },
  { id: ITEM_IDS.BAIT_D3_EMERALD_SPOON, key: 'bait_d3_emerald_spoon', name: 'Emerald Spoon Lure', depth: 2, pairRank: 2, rarity: 'rare', gemPrice: 130, description: 'Ocean Water upgraded emerald wobbler boosting marine exotic & heavy bites.', colorPrimary: '#10b981', colorSecondary: '#064e3b', colorAccent: '#6ee7b7' },
  { id: ITEM_IDS.BAIT_D4_SQUID_STRIP, key: 'bait_d4_squid_strip', name: 'Squid Strip Bait', depth: 2, pairRank: 1, rarity: 'rare', gemPrice: 95, description: 'Ocean Water pelagic strip bait built for open-ocean hunters.', colorPrimary: '#e2e8f0', colorSecondary: '#475569', colorAccent: '#f472b6' },
  { id: ITEM_IDS.BAIT_D4_LUMINOUS_PLUG, key: 'bait_d4_luminous_plug', name: 'Luminous Plug Lure', depth: 2, pairRank: 2, rarity: 'rare', gemPrice: 210, description: 'Ocean Water glow-bodied plug attracting epic Swordfish and legendary Blue Marlin.', colorPrimary: '#22d3ee', colorSecondary: '#164e63', colorAccent: '#cffafe' },
  { id: ITEM_IDS.BAIT_D5_LANTERN_GRUB, key: 'bait_d5_lantern_grub', name: 'Lantern Grub Bait', depth: 3, pairRank: 1, rarity: 'rare', gemPrice: 160, description: 'Darkdepth Water bioluminescent bait engineered for abyssal trench waters.', colorPrimary: '#a855f7', colorSecondary: '#3b0764', colorAccent: '#e9d5ff' },
  { id: ITEM_IDS.BAIT_D5_ABYSSAL_CRANK, key: 'bait_d5_abyssal_crank', name: 'Abyssal Crank Lure', depth: 3, pairRank: 2, rarity: 'epic', gemPrice: 340, description: 'Darkdepth Water deep-diver crankbait tuned for darkdepth apex species.', colorPrimary: '#d946ef', colorSecondary: '#4a044e', colorAccent: '#67e8f9' },
  { id: ITEM_IDS.BAIT_D6_VIPERFISH_CHUNK, key: 'bait_d6_viperfish_chunk', name: 'Viperfish Chunk Bait', depth: 3, pairRank: 1, rarity: 'epic', gemPrice: 260, description: 'Darkdepth Water high-pressure bait tailored for hadal giants.', colorPrimary: '#ef4444', colorSecondary: '#450a0a', colorAccent: '#fca5a5' },
  { id: ITEM_IDS.BAIT_D6_CELESTIAL_LURE, key: 'bait_d6_celestial_lure', name: 'Celestial Deep-Sea Lure', depth: 3, pairRank: 2, rarity: 'epic', gemPrice: 520, description: 'Darkdepth Water apex starlight lure maximizing Big Fish Magnet & Exotic Filter in Darkdepth Water.', colorPrimary: '#fbbf24', colorSecondary: '#311042', colorAccent: '#38bdf8' },
];
