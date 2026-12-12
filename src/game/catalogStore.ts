import {
  BAIT_CATALOG_SEEDS,
  ITEM_IDS,
  type SceneryThemeSpec,
  type WorldSceneryTheme,
} from './catalogIds.ts';

export type StoreSection = 'locks' | 'blocks' | 'seeds' | 'wearables' | 'tools';

export interface GemStoreRandomPoolEntry {
  itemId: number;
  minQty: number;
  maxQty: number;
  weight?: number;
}

export interface GemStoreRandomPool {
  rolls: number;
  entries: GemStoreRandomPoolEntry[];
}

export interface GemStoreListing {
  id: string;
  section: StoreSection;
  name: string;
  description: string;
  iconItemId: number;
  gemPrice: number;
  grants: { itemId: number; qty: number }[];
  randomPool?: GemStoreRandomPool;
}

export const GEM_STORE_LISTINGS: GemStoreListing[] = [
  {
    id: 'store_seed_pot',
    section: 'seeds',
    name: 'Seed Pot / Growbox',
    description: 'Specialized terracotta planter required to plant any farmable seed. Holds 1 seed at a time.',
    iconItemId: ITEM_IDS.SEED_POT,
    gemPrice: 500,
    grants: [
      { itemId: ITEM_IDS.SEED_POT, qty: 1 },
    ],
  },
  {
    id: 'store_seed_pot_bundle',
    section: 'seeds',
    name: 'Seed Pot 5-Pack Bundle',
    description: 'Bulk bundle of 5 Seed Pots for expanding your personal farm groves.',
    iconItemId: ITEM_IDS.SEED_POT,
    gemPrice: 2500,
    grants: [
      { itemId: ITEM_IDS.SEED_POT, qty: 5 },
    ],
  },
  {
    id: 'store_matteragen_botanical',
    section: 'blocks',
    name: 'Botanical Matteragen Engine',
    description: 'Tier 1 generator yielding Botanical farmables every 10 min. Upgradeable Lv.1-5. (World cap: 20 engines total)',
    iconItemId: ITEM_IDS.MATTERAGEN_BOTANICAL,
    gemPrice: 1000,
    grants: [
      { itemId: ITEM_IDS.MATTERAGEN_BOTANICAL, qty: 1 },
    ],
  },
  {
    id: 'store_matteragen_geomineral',
    section: 'blocks',
    name: 'Geomineral Matteragen Engine',
    description: 'Tier 2 generator yielding Geomineral farmables every 30 min. Upgradeable Lv.1-5. (World cap: 20 engines total)',
    iconItemId: ITEM_IDS.MATTERAGEN_GEOMINERAL,
    gemPrice: 2500,
    grants: [
      { itemId: ITEM_IDS.MATTERAGEN_GEOMINERAL, qty: 1 },
    ],
  },
  {
    id: 'store_matteragen_luminescent',
    section: 'blocks',
    name: 'Luminescent Matteragen Engine',
    description: 'Tier 3 generator yielding Luminescent farmables every 1h. Upgradeable Lv.1-5. (World cap: 20 engines total)',
    iconItemId: ITEM_IDS.MATTERAGEN_LUMINESCENT,
    gemPrice: 5000,
    grants: [
      { itemId: ITEM_IDS.MATTERAGEN_LUMINESCENT, qty: 1 },
    ],
  },
  {
    id: 'store_matteragen_arcane',
    section: 'blocks',
    name: 'Arcane Matteragen Engine',
    description: 'Tier 4 generator yielding Arcane farmables every 2h. Upgradeable Lv.1-5. (World cap: 20 engines total)',
    iconItemId: ITEM_IDS.MATTERAGEN_ARCANE,
    gemPrice: 10000,
    grants: [
      { itemId: ITEM_IDS.MATTERAGEN_ARCANE, qty: 1 },
    ],
  },
  {
    id: 'store_matteragen_cosmic',
    section: 'blocks',
    name: 'Cosmic Matteragen Engine',
    description: 'Tier 5 generator yielding Cosmic farmables every 5h. Upgradeable Lv.1-5. (World cap: 20 engines total)',
    iconItemId: ITEM_IDS.MATTERAGEN_COSMIC,
    gemPrice: 20000,
    grants: [
      { itemId: ITEM_IDS.MATTERAGEN_COSMIC, qty: 1 },
    ],
  },
  {
    id: 'store_atm_machine',
    section: 'blocks',
    name: 'ATM Machine',
    description: 'Generates 5–125 Gems directly at random 30m–1.5h intervals. Punch when ready to collect.',
    iconItemId: ITEM_IDS.ATM_MACHINE,
    gemPrice: 10000,
    grants: [
      { itemId: ITEM_IDS.ATM_MACHINE, qty: 1 },
    ],
  },
  {
    id: 'store_ore_crusher',
    section: 'blocks',
    name: 'Ore Crusher',
    description: 'Industrial extraction mill. Crushes Raw Coal Ore into Coal Fuel and Raw Ores into Ore Fragments for smelting.',
    iconItemId: ITEM_IDS.ORE_CRUSHER,
    gemPrice: 800,
    grants: [
      { itemId: ITEM_IDS.ORE_CRUSHER, qty: 1 },
    ],
  },
  {
    id: 'store_display_block',
    section: 'blocks',
    name: 'Display Block',
    description: 'Crystalline glass showcase cube. Owner stores 1 item inside for everyone in the world to view.',
    iconItemId: ITEM_IDS.DISPLAY_BLOCK,
    gemPrice: 750,
    grants: [
      { itemId: ITEM_IDS.DISPLAY_BLOCK, qty: 1 },
    ],
  },
  {
    id: 'store_guestbook',
    section: 'blocks',
    name: 'Guestbook',
    description: 'Walkable background message board where visitors can leave notes and owners can edit or wipe.',
    iconItemId: ITEM_IDS.GUESTBOOK,
    gemPrice: 600,
    grants: [
      { itemId: ITEM_IDS.GUESTBOOK, qty: 1 },
    ],
  },
  {
    id: 'store_mannequin',
    section: 'blocks',
    name: 'Wearable Mannequin',
    description: 'Special placeable background mannequin display block with 8 wearable slots to display cosmetics like a static player model.',
    iconItemId: ITEM_IDS.MANNEQUIN,
    gemPrice: 950,
    grants: [
      { itemId: ITEM_IDS.MANNEQUIN, qty: 1 },
    ],
  },
  {
    id: 'store_scenic_modulator',
    section: 'blocks',
    name: 'Scenic Modulator',
    description: 'Unique owned-world scenery array (max 1 per world). Consumes Shifter Orbs to transform world backdrop visuals.',
    iconItemId: ITEM_IDS.SCENIC_MODULATOR,
    gemPrice: 3500,
    grants: [
      { itemId: ITEM_IDS.SCENIC_MODULATOR, qty: 1 },
    ],
  },
  {
    id: 'store_shifter_orb_baseline',
    section: 'blocks',
    name: 'Shifter Orb: Baseline',
    description: 'Consumable Scenic Modulator orb. Restores the world background to the default Baseline sky & biome view.',
    iconItemId: ITEM_IDS.SHIFTER_ORB_BASELINE,
    gemPrice: 250,
    grants: [
      { itemId: ITEM_IDS.SHIFTER_ORB_BASELINE, qty: 1 },
    ],
  },
  {
    id: 'store_shifter_orb_deep_space',
    section: 'blocks',
    name: 'Shifter Orb: Deep Space Station',
    description: 'Consumable Scenic Modulator orb. Shifts world background to an orbital glass-dome Mega Space Station view.',
    iconItemId: ITEM_IDS.SHIFTER_ORB_DEEP_SPACE,
    gemPrice: 800,
    grants: [
      { itemId: ITEM_IDS.SHIFTER_ORB_DEEP_SPACE, qty: 1 },
    ],
  },
  {
    id: 'store_shifter_orb_asteroid_rain',
    section: 'blocks',
    name: 'Shifter Orb: Apocalyptic Asteroid Rain',
    description: 'Consumable Scenic Modulator orb. Shifts world background to a burning sky with animated falling meteors.',
    iconItemId: ITEM_IDS.SHIFTER_ORB_ASTEROID_RAIN,
    gemPrice: 950,
    grants: [
      { itemId: ITEM_IDS.SHIFTER_ORB_ASTEROID_RAIN, qty: 1 },
    ],
  },
  {
    id: 'store_shifter_orb_event_horizon',
    section: 'blocks',
    name: 'Shifter Orb: Event Horizon',
    description: 'Consumable Scenic Modulator orb. Shifts world background to a Supermassive Black Hole with gravitational lensing.',
    iconItemId: ITEM_IDS.SHIFTER_ORB_EVENT_HORIZON,
    gemPrice: 1250,
    grants: [
      { itemId: ITEM_IDS.SHIFTER_ORB_EVENT_HORIZON, qty: 1 },
    ],
  },
  {
    id: 'store_shifter_orb_abyssal_trench',
    section: 'blocks',
    name: 'Shifter Orb: Amethyst Crystal Geode',
    description: 'Consumable Scenic Modulator orb. Shifts world background to a colossal subterranean amethyst & rose-quartz crystal geode cavern.',
    iconItemId: ITEM_IDS.SHIFTER_ORB_ABYSSAL_TRENCH,
    gemPrice: 1100,
    grants: [
      { itemId: ITEM_IDS.SHIFTER_ORB_ABYSSAL_TRENCH, qty: 1 },
    ],
  },
  {
    id: 'store_shifter_orb_cyber_synth',
    section: 'blocks',
    name: 'Shifter Orb: Crimson Blood-Moon Eclipse',
    description: 'Consumable Scenic Modulator orb. Shifts world background to a total blood-moon solar eclipse with floating runic obelisks.',
    iconItemId: ITEM_IDS.SHIFTER_ORB_CYBER_SYNTH,
    gemPrice: 1150,
    grants: [
      { itemId: ITEM_IDS.SHIFTER_ORB_CYBER_SYNTH, qty: 1 },
    ],
  },
  {
    id: 'store_shifter_orb_celestial_sanctuary',
    section: 'blocks',
    name: 'Shifter Orb: Spirit Blossom Valley',
    description: 'Consumable Scenic Modulator orb. Shifts world background to a misty twilight valley with glowing Sakura Spirit trees, pagodas & sky lanterns.',
    iconItemId: ITEM_IDS.SHIFTER_ORB_CELESTIAL_SANCTUARY,
    gemPrice: 1400,
    grants: [
      { itemId: ITEM_IDS.SHIFTER_ORB_CELESTIAL_SANCTUARY, qty: 1 },
    ],
  },
  {
    id: 'store_shifter_orb_aurora_horizon',
    section: 'blocks',
    name: 'Shifter Orb: Aurora Horizon',
    description: 'Scenic Modulator Orb (#1). Arctic midnight sky illuminated by broad, fluidly folding aurora curtains and sweeping horizon waves over snow ridges.',
    iconItemId: ITEM_IDS.SHIFTER_ORB_AURORA_HORIZON,
    gemPrice: 800,
    grants: [
      { itemId: ITEM_IDS.SHIFTER_ORB_AURORA_HORIZON, qty: 1 },
    ],
  },
  {
    id: 'store_shifter_orb_solar_flare',
    section: 'blocks',
    name: 'Shifter Orb: Solar Flare',
    description: 'Scenic Modulator Orb (#2). Direct celestial view of a blazing orange-gold star with churning granular surface activity and erupting plasma prominences.',
    iconItemId: ITEM_IDS.SHIFTER_ORB_SOLAR_FLARE,
    gemPrice: 1000,
    grants: [
      { itemId: ITEM_IDS.SHIFTER_ORB_SOLAR_FLARE, qty: 1 },
    ],
  },
  {
    id: 'store_shifter_orb_nebula_drift',
    section: 'blocks',
    name: 'Shifter Orb: Nebula Drift',
    description: 'Scenic Modulator Orb (#4). Deep-space vista of multi-layered cosmic gas clouds slowly curling across parallax starfields and brightening from within.',
    iconItemId: ITEM_IDS.SHIFTER_ORB_NEBULA_DRIFT,
    gemPrice: 900,
    grants: [
      { itemId: ITEM_IDS.SHIFTER_ORB_NEBULA_DRIFT, qty: 1 },
    ],
  },
  {
    id: 'store_shifter_orb_frozen_expanse',
    section: 'blocks',
    name: 'Shifter Orb: Frozen Expanse',
    description: 'Scenic Modulator Orb (#7). Grounded polar landscape of glacier cliffs, icy peaks, ground-level wind snow sweeps, and heavy fracturing ice calves.',
    iconItemId: ITEM_IDS.SHIFTER_ORB_FROZEN_EXPANSE,
    gemPrice: 850,
    grants: [
      { itemId: ITEM_IDS.SHIFTER_ORB_FROZEN_EXPANSE, qty: 1 },
    ],
  },
  {
    id: 'store_shifter_orb_autumn_valley',
    section: 'blocks',
    name: 'Shifter Orb: Autumn Valley',
    description: 'Scenic Modulator Orb (#13). Warm late-afternoon valley of amber and russet trees where sequential wind gusts bend treetops and sweep leaves.',
    iconItemId: ITEM_IDS.SHIFTER_ORB_AUTUMN_VALLEY,
    gemPrice: 880,
    grants: [
      { itemId: ITEM_IDS.SHIFTER_ORB_AUTUMN_VALLEY, qty: 1 },
    ],
  },
  {
    id: 'store_shifter_orb_cherry_blossom',
    section: 'blocks',
    name: 'Shifter Orb: Cherry Blossom',
    description: 'Scenic Modulator Orb (#14). Ornamental flowering cherry trees with delicate swaying branches, fluttering petal trajectories, and blossom cascades.',
    iconItemId: ITEM_IDS.SHIFTER_ORB_CHERRY_BLOSSOM,
    gemPrice: 1050,
    grants: [
      { itemId: ITEM_IDS.SHIFTER_ORB_CHERRY_BLOSSOM, qty: 1 },
    ],
  },
  {
    id: 'store_shifter_orb_industrial_skyline',
    section: 'blocks',
    name: 'Shifter Orb: Industrial Skyline',
    description: 'Scenic Modulator Orb (#15). Distant industrial cityscape of factories, smokestacks, rising plumes, warning beacons, and coordinated steam venting.',
    iconItemId: ITEM_IDS.SHIFTER_ORB_INDUSTRIAL_SKYLINE,
    gemPrice: 1100,
    grants: [
      { itemId: ITEM_IDS.SHIFTER_ORB_INDUSTRIAL_SKYLINE, qty: 1 },
    ],
  },
  {
    id: 'store_shifter_orb_radiation_zone',
    section: 'blocks',
    name: 'Shifter Orb: Radiation Zone',
    description: 'Scenic Modulator Orb (#17). Contaminated wasteland with hazard barriers, low creeping yellow-green ground vapor, and erupting fissure plumes.',
    iconItemId: ITEM_IDS.SHIFTER_ORB_RADIATION_ZONE,
    gemPrice: 1200,
    grants: [
      { itemId: ITEM_IDS.SHIFTER_ORB_RADIATION_ZONE, qty: 1 },
    ],
  },
  {
    id: 'store_shifter_orb_red_giant',
    section: 'blocks',
    name: 'Shifter Orb: Red Giant — Dyson Sphere',
    description: 'Scenic Modulator Orb (#20). Colossal close red giant star encased in an enormous Dyson Sphere megastructure with independent orbital rings and stellar prominences.',
    iconItemId: ITEM_IDS.SHIFTER_ORB_RED_GIANT,
    gemPrice: 1500,
    grants: [
      { itemId: ITEM_IDS.SHIFTER_ORB_RED_GIANT, qty: 1 },
    ],
  },
  {
    id: 'store_builders_mix',
    section: 'blocks',
    name: 'Builders Mix Pack',
    description: '10 Wooden Platforms (pass-through from underneath), 10 Bricks, 10 Wood Blocks, and 10 Glass Panes.',
    iconItemId: ITEM_IDS.GP_WOODEN_PLATFORM,
    gemPrice: 120,
    grants: [
      { itemId: ITEM_IDS.GP_WOODEN_PLATFORM, qty: 10 },
      { itemId: ITEM_IDS.GP_BRICKS, qty: 10 },
      { itemId: ITEM_IDS.GP_WOOD_BLOCK, qty: 10 },
      { itemId: ITEM_IDS.GP_GLASS_PANE, qty: 10 },
    ],
  },
  {
    id: 'store_colour_splatter',
    section: 'blocks',
    name: 'Colour Splatter Paint Pack',
    description: '5 Black, 5 Brown, 5 Grey, 5 Red, and 5 Aqua blocks (total 25 colored blocks).',
    iconItemId: ITEM_IDS.GP_RED_BLOCK,
    gemPrice: 60,
    grants: [
      { itemId: ITEM_IDS.GP_BLACK_BLOCK, qty: 5 },
      { itemId: ITEM_IDS.GP_BROWN_BLOCK, qty: 5 },
      { itemId: ITEM_IDS.GP_GREY_BLOCK, qty: 5 },
      { itemId: ITEM_IDS.GP_RED_BLOCK, qty: 5 },
      { itemId: ITEM_IDS.GP_AQUA_BLOCK, qty: 5 },
    ],
  },
  {
    id: 'store_architect_support',
    section: 'blocks',
    name: 'Architect Support Bundle',
    description: '30 design blocks: 10 Bricks, 10 Glass Panes, 5 Windows, and 5 Wood Blocks.',
    iconItemId: ITEM_IDS.GP_BRICKS,
    gemPrice: 45,
    grants: [
      { itemId: ITEM_IDS.GP_BRICKS, qty: 10 },
      { itemId: ITEM_IDS.GP_GLASS_PANE, qty: 10 },
      { itemId: ITEM_IDS.GP_WINDOW, qty: 5 },
      { itemId: ITEM_IDS.GP_WOOD_BLOCK, qty: 5 },
    ],
  },
  {
    id: 'store_natural_resources',
    section: 'blocks',
    name: 'World Default Natural Resources',
    description: '15 of each world default block: Desert Sand, Red Sandstone, Frost Snow, and Cave Limestone.',
    iconItemId: ITEM_IDS.DESERT_SAND,
    gemPrice: 55,
    grants: [
      { itemId: ITEM_IDS.DESERT_SAND, qty: 15 },
      { itemId: ITEM_IDS.RED_SANDSTONE, qty: 15 },
      { itemId: ITEM_IDS.FROST_SNOW, qty: 15 },
      { itemId: ITEM_IDS.CAVE_LIMESTONE, qty: 15 },
    ],
  },
  {
    id: 'store_scifi_infusion_hull',
    section: 'blocks',
    name: 'Sci-fi Infusion Station Hull Pack',
    description: 'Core: 5 Orbital Hull, 5 Bulkhead Wall, 2 Airlock Doors + 4 random orbital hull, wall, decking, prop & hazard drops.',
    iconItemId: ITEM_IDS.SCIFI_ORBITAL_HULL,
    gemPrice: 85,
    grants: [
      { itemId: ITEM_IDS.SCIFI_ORBITAL_HULL, qty: 5 },
      { itemId: ITEM_IDS.SCIFI_BULKHEAD_BG, qty: 5 },
      { itemId: ITEM_IDS.SCIFI_AIRLOCK_DOOR, qty: 2 },
    ],
    randomPool: {
      rolls: 4,
      entries: [
        { itemId: ITEM_IDS.SCIFI_AEGIS_ARMOR, minQty: 5, maxQty: 10, weight: 12 },
        { itemId: ITEM_IDS.SCIFI_AMBER_PLATING, minQty: 5, maxQty: 10, weight: 12 },
        { itemId: ITEM_IDS.SCIFI_CARBON_LATTICE, minQty: 5, maxQty: 10, weight: 12 },
        { itemId: ITEM_IDS.SCIFI_SUPPLY_CRATE, minQty: 3, maxQty: 6, weight: 10 },
        { itemId: ITEM_IDS.SCIFI_RIBBING_BG, minQty: 5, maxQty: 10, weight: 12 },
        { itemId: ITEM_IDS.SCIFI_AMBER_BAY_BG, minQty: 5, maxQty: 10, weight: 11 },
        { itemId: ITEM_IDS.SCIFI_GRATE_BG, minQty: 5, maxQty: 10, weight: 11 },
        { itemId: ITEM_IDS.SCIFI_GRATE_DECK, minQty: 3, maxQty: 5, weight: 10 },
        { itemId: ITEM_IDS.SCIFI_BEACON_LAMP, minQty: 1, maxQty: 2, weight: 8 },
        { itemId: ITEM_IDS.SCIFI_COMM_ANTENNA, minQty: 1, maxQty: 2, weight: 8 },
        { itemId: ITEM_IDS.SCIFI_HAZARD_SIGN, minQty: 1, maxQty: 2, weight: 8 },
      ],
    },
  },
  {
    id: 'store_scifi_infusion_command',
    section: 'blocks',
    name: 'Sci-fi Infusion Command Pack',
    description: 'Core: 5 Cryo-Core Panels, 5 Starfield Walls, 3 Holo-Catwalks + 4 random conduit, reactor, lab prop, mag-rail & sign drops.',
    iconItemId: ITEM_IDS.SCIFI_CRYO_PANEL,
    gemPrice: 110,
    grants: [
      { itemId: ITEM_IDS.SCIFI_CRYO_PANEL, qty: 5 },
      { itemId: ITEM_IDS.SCIFI_STARFIELD_BG, qty: 5 },
      { itemId: ITEM_IDS.SCIFI_HOLO_CATWALK, qty: 3 },
    ],
    randomPool: {
      rolls: 4,
      entries: [
        { itemId: ITEM_IDS.SCIFI_PULSE_CONDUIT, minQty: 5, maxQty: 10, weight: 12 },
        { itemId: ITEM_IDS.SCIFI_REACTOR_CUBE, minQty: 3, maxQty: 6, weight: 10 },
        { itemId: ITEM_IDS.SCIFI_CIRCUIT_BG, minQty: 5, maxQty: 10, weight: 12 },
        { itemId: ITEM_IDS.SCIFI_COOLANT_BG, minQty: 5, maxQty: 10, weight: 12 },
        { itemId: ITEM_IDS.SCIFI_HOLO_PROJECTOR, minQty: 1, maxQty: 2, weight: 9 },
        { itemId: ITEM_IDS.SCIFI_RELAY_CONSOLE, minQty: 1, maxQty: 2, weight: 9 },
        { itemId: ITEM_IDS.SCIFI_STASIS_POD, minQty: 1, maxQty: 2, weight: 9 },
        { itemId: ITEM_IDS.SCIFI_MAGRAIL_BRIDGE, minQty: 3, maxQty: 5, weight: 10 },
        { itemId: ITEM_IDS.SCIFI_HOLO_SIGN, minQty: 1, maxQty: 2, weight: 8 },
        { itemId: ITEM_IDS.SCIFI_WAYFINDER_SIGN, minQty: 1, maxQty: 2, weight: 8 },
      ],
    },
  },
  {
    id: 'store_explorer_set',
    section: 'wearables',
    name: 'Explorer Ranger Hat & Visor',
    description: 'Equip this expedition hat and crystal sight visor in your profile wardrobe.',
    iconItemId: ITEM_IDS.WEAR_EXPLORER_HAT,
    gemPrice: 90,
    grants: [
      { itemId: ITEM_IDS.WEAR_EXPLORER_HAT, qty: 1 },
      { itemId: ITEM_IDS.WEAR_CYBER_VISOR, qty: 1 },
    ],
  },
  {
    id: 'store_monarch_set',
    section: 'wearables',
    name: 'Sunforged Monarch Crown & Wings',
    description: 'Prestigious royal crown and aether feather wings.',
    iconItemId: ITEM_IDS.WEAR_SKY_WINGS,
    gemPrice: 220,
    grants: [
      { itemId: ITEM_IDS.WEAR_GOLD_CROWN, qty: 1 },
      { itemId: ITEM_IDS.WEAR_SKY_WINGS, qty: 1 },
    ],
  },
  {
    id: 'store_astro_set',
    section: 'wearables',
    name: 'Full Astronaut EVA Suit Set',
    description: 'Complete 5-piece Spacesuit wardrobe: Space Helmet, Astro Suit, Astro Pants, Astro Boots & Lifesup Backpack.',
    iconItemId: ITEM_IDS.WEAR_SPACE_HELMET,
    gemPrice: 380,
    grants: [
      { itemId: ITEM_IDS.WEAR_SPACE_HELMET, qty: 1 },
      { itemId: ITEM_IDS.WEAR_ASTRO_SUIT, qty: 1 },
      { itemId: ITEM_IDS.WEAR_ASTRO_PANTS, qty: 1 },
      { itemId: ITEM_IDS.WEAR_ASTRO_BOOTS, qty: 1 },
      { itemId: ITEM_IDS.WEAR_LIFESUP_BACKPACK, qty: 1 },
    ],
  },
  {
    id: 'store_dragon_bone_wings',
    section: 'wearables',
    name: 'Dragon Bone Wings',
    description: 'Skeletal drake back wings that flap rhythmically behind your torso in flight and rest.',
    iconItemId: ITEM_IDS.WEAR_DRAGON_BONE_WINGS,
    gemPrice: 210,
    grants: [
      { itemId: ITEM_IDS.WEAR_DRAGON_BONE_WINGS, qty: 1 },
    ],
  },
  {
    id: 'store_angel_wings',
    section: 'wearables',
    name: 'Angel Wings',
    description: 'Celestial seraphim back wings with alabaster feather tiers and golden halo shoulder mounts.',
    iconItemId: ITEM_IDS.WEAR_ANGEL_WINGS,
    gemPrice: 220,
    grants: [
      { itemId: ITEM_IDS.WEAR_ANGEL_WINGS, qty: 1 },
    ],
  },
  {
    id: 'store_demonic_wings',
    section: 'wearables',
    name: 'Devil Wings',
    description: 'Crimson and dark obsidian devil bat wings that spread wide across 5 animated wingspan stages.',
    iconItemId: ITEM_IDS.WEAR_DEMONIC_WINGS,
    gemPrice: 230,
    grants: [
      { itemId: ITEM_IDS.WEAR_DEMONIC_WINGS, qty: 1 },
    ],
  },
  {
    id: 'store_legendary_stellar_wings',
    section: 'wearables',
    name: 'Legendary Stellar Wings',
    description: 'Mythic astral nebula wings inlaid with golden constellation nodes and starlight pinions.',
    iconItemId: ITEM_IDS.WEAR_LEGENDARY_STELLAR_WINGS,
    gemPrice: 320,
    grants: [
      { itemId: ITEM_IDS.WEAR_LEGENDARY_STELLAR_WINGS, qty: 1 },
    ],
  },
  // Temporary Cheap Trial Packs: Knight Armor Sets & Capes + Wearable Auras
  {
    id: 'store_temp_copper_knight_pack',
    section: 'wearables',
    name: 'Copper Knight Full Pack (Temp)',
    description: 'Promo pack: Copper Greathelm, Chainmail Hauberk, Greaves, Sabatons & Tattered Squire Cape.',
    iconItemId: ITEM_IDS.WEAR_COPPER_GREATHELM,
    gemPrice: 5,
    grants: [
      { itemId: ITEM_IDS.WEAR_COPPER_GREATHELM, qty: 1 },
      { itemId: ITEM_IDS.WEAR_COPPER_HAUBERK, qty: 1 },
      { itemId: ITEM_IDS.WEAR_COPPER_GREAVES, qty: 1 },
      { itemId: ITEM_IDS.WEAR_COPPER_SABATONS, qty: 1 },
      { itemId: ITEM_IDS.WEAR_SQUIRE_CAPE, qty: 1 },
    ],
  },
  {
    id: 'store_temp_iron_knight_pack',
    section: 'wearables',
    name: 'Iron Knight Full Pack (Temp)',
    description: 'Promo pack: Iron Barbute Helm, Plate & Mail Cuirass, Cuisses, Sabatons & Crimson Knight Cloak.',
    iconItemId: ITEM_IDS.WEAR_IRON_BARBUTE_HELM,
    gemPrice: 10,
    grants: [
      { itemId: ITEM_IDS.WEAR_IRON_BARBUTE_HELM, qty: 1 },
      { itemId: ITEM_IDS.WEAR_IRON_CUIRASS, qty: 1 },
      { itemId: ITEM_IDS.WEAR_IRON_CUISSES, qty: 1 },
      { itemId: ITEM_IDS.WEAR_IRON_SABATONS, qty: 1 },
      { itemId: ITEM_IDS.WEAR_CRIMSON_CLOAK, qty: 1 },
    ],
  },
  {
    id: 'store_temp_platinum_knight_pack',
    section: 'wearables',
    name: 'Platinum Knight Full Pack (Temp)',
    description: 'Promo pack: Platinum Royal Crownhelm, Aegis Breastplate, Paladin Greaves, Sabatons & Mantle.',
    iconItemId: ITEM_IDS.WEAR_PLATINUM_CROWNHELM,
    gemPrice: 15,
    grants: [
      { itemId: ITEM_IDS.WEAR_PLATINUM_CROWNHELM, qty: 1 },
      { itemId: ITEM_IDS.WEAR_PLATINUM_BREASTPLATE, qty: 1 },
      { itemId: ITEM_IDS.WEAR_PLATINUM_GREAVES, qty: 1 },
      { itemId: ITEM_IDS.WEAR_PLATINUM_SABATONS, qty: 1 },
      { itemId: ITEM_IDS.WEAR_PLATINUM_MANTLE, qty: 1 },
    ],
  },
  {
    id: 'store_temp_aura_pack',
    section: 'wearables',
    name: '10-Aura Collector Bundle',
    description: 'Complete bundle containing all 10 high-intensity wearable Auras: Ember, Verdant, Frostbite, Arcane, Void, Celestial, Thunderstorm, Pixobyte, Cosmonite & Divinium.',
    iconItemId: ITEM_IDS.WEAR_AURA_DIVINIUM,
    gemPrice: 20,
    grants: [
      { itemId: ITEM_IDS.WEAR_AURA_EMBER, qty: 1 },
      { itemId: ITEM_IDS.WEAR_AURA_VERDANT, qty: 1 },
      { itemId: ITEM_IDS.WEAR_AURA_FROSTBITE, qty: 1 },
      { itemId: ITEM_IDS.WEAR_AURA_ARCANE, qty: 1 },
      { itemId: ITEM_IDS.WEAR_AURA_VOID, qty: 1 },
      { itemId: ITEM_IDS.WEAR_AURA_CELESTIAL, qty: 1 },
      { itemId: ITEM_IDS.WEAR_AURA_THUNDERSTORM, qty: 1 },
      { itemId: ITEM_IDS.WEAR_AURA_PIXOBYTE, qty: 1 },
      { itemId: ITEM_IDS.WEAR_AURA_COSMONITE, qty: 1 },
      { itemId: ITEM_IDS.WEAR_AURA_DIVINIUM, qty: 1 },
    ],
  },
  {
    id: 'store_cosmonite_knight_pack',
    section: 'wearables',
    name: 'Cosmonite Knight Full Set & Claymore',
    description: 'Complete 6-piece Tier-4 Cosmonite Knight armor set including Astral Greathelm, Nebula Cuirass, Greaves, Sabatons, Starlight Mantle & Cosmonite Claymore.',
    iconItemId: ITEM_IDS.WEAR_COSMONITE_GREATHELM,
    gemPrice: 25,
    grants: [
      { itemId: ITEM_IDS.WEAR_COSMONITE_GREATHELM, qty: 1 },
      { itemId: ITEM_IDS.WEAR_COSMONITE_CUIRASS, qty: 1 },
      { itemId: ITEM_IDS.WEAR_COSMONITE_GREAVES, qty: 1 },
      { itemId: ITEM_IDS.WEAR_COSMONITE_SABATONS, qty: 1 },
      { itemId: ITEM_IDS.WEAR_COSMONITE_MANTLE, qty: 1 },
      { itemId: ITEM_IDS.WEAR_SWORD_COSMONITE, qty: 1 },
    ],
  },
  {
    id: 'store_divine_knight_pack',
    section: 'wearables',
    name: 'Divine Knight Full Set & Excalibur',
    description: 'Complete 6-piece Tier-5 Divine Knight armor set including Seraph Crownhelm, Aegis Plate, Sanctum Greaves, Sabatons, Seraphim Mantle & Divine Excalibur.',
    iconItemId: ITEM_IDS.WEAR_DIVINE_CROWNHELM,
    gemPrice: 35,
    grants: [
      { itemId: ITEM_IDS.WEAR_DIVINE_CROWNHELM, qty: 1 },
      { itemId: ITEM_IDS.WEAR_DIVINE_AEGIS_PLATE, qty: 1 },
      { itemId: ITEM_IDS.WEAR_DIVINE_GREAVES, qty: 1 },
      { itemId: ITEM_IDS.WEAR_DIVINE_SABATONS, qty: 1 },
      { itemId: ITEM_IDS.WEAR_DIVINE_MANTLE, qty: 1 },
      { itemId: ITEM_IDS.WEAR_SWORD_DIVINE, qty: 1 },
    ],
  },
  {
    id: 'store_knight_swords_armory',
    section: 'wearables',
    name: '5-Tier Knight Swords Armory Pack',
    description: 'Equip all 5 Knight Set swords in your Wardrobe Hand slot: Copper Broadsword, Iron Longsword, Platinum Greatsword, Cosmonite Claymore & Divine Excalibur.',
    iconItemId: ITEM_IDS.WEAR_SWORD_DIVINE,
    gemPrice: 15,
    grants: [
      { itemId: ITEM_IDS.WEAR_SWORD_COPPER, qty: 1 },
      { itemId: ITEM_IDS.WEAR_SWORD_IRON, qty: 1 },
      { itemId: ITEM_IDS.WEAR_SWORD_PLATINUM, qty: 1 },
      { itemId: ITEM_IDS.WEAR_SWORD_COSMONITE, qty: 1 },
      { itemId: ITEM_IDS.WEAR_SWORD_DIVINE, qty: 1 },
    ],
  },
  {
    id: 'store_biohazard_suit_pack',
    section: 'wearables',
    name: 'Bio-Hazard Protective Suit Set',
    description: 'Complete 5-piece Hazmat containment bundle: Respirator Hood, Hazmat Suit, Sealed Hazard Trousers, Chemical Boots & Twin Scrubber Tank.',
    iconItemId: ITEM_IDS.WEAR_BIOHAZARD_HOOD,
    gemPrice: 180,
    grants: [
      { itemId: ITEM_IDS.WEAR_BIOHAZARD_HOOD, qty: 1 },
      { itemId: ITEM_IDS.WEAR_BIOHAZARD_SUIT, qty: 1 },
      { itemId: ITEM_IDS.WEAR_BIOHAZARD_TROUSERS, qty: 1 },
      { itemId: ITEM_IDS.WEAR_BIOHAZARD_BOOTS, qty: 1 },
      { itemId: ITEM_IDS.WEAR_BIOHAZARD_TANK, qty: 1 },
    ],
  },
  {
    id: 'store_cyber_operative_pack',
    section: 'wearables',
    name: 'Cybernetic Operative Full Set',
    description: 'Complete 5-piece stealth cyber-armor bundle: Cybernetic Visor Helm, Circuitry Tactical Armor, Operative Greaves, Mag-Stride Boots & Modular Shoulder Relay Rig.',
    iconItemId: ITEM_IDS.WEAR_CYBER_OP_HELM,
    gemPrice: 240,
    grants: [
      { itemId: ITEM_IDS.WEAR_CYBER_OP_HELM, qty: 1 },
      { itemId: ITEM_IDS.WEAR_CYBER_OP_ARMOR, qty: 1 },
      { itemId: ITEM_IDS.WEAR_CYBER_OP_GREAVES, qty: 1 },
      { itemId: ITEM_IDS.WEAR_CYBER_OP_BOOTS, qty: 1 },
      { itemId: ITEM_IDS.WEAR_CYBER_OP_RELAY_RIG, qty: 1 },
    ],
  },
  {
    id: 'store_titan_exoskeleton_pack',
    section: 'wearables',
    name: 'Titan Exoskeleton Full Set',
    description: 'Complete 5-piece heavy siege exoskeleton: Heavy Titan Dome Helm, Oversized Exo-Pauldron Chassis, Reinforced Hydraulic Legs, Heavy Exo-Sabatons & External Fusion Power Core.',
    iconItemId: ITEM_IDS.WEAR_TITAN_DOME_HELM,
    gemPrice: 300,
    grants: [
      { itemId: ITEM_IDS.WEAR_TITAN_DOME_HELM, qty: 1 },
      { itemId: ITEM_IDS.WEAR_TITAN_EXO_CHASSIS, qty: 1 },
      { itemId: ITEM_IDS.WEAR_TITAN_HYDRAULIC_LEGS, qty: 1 },
      { itemId: ITEM_IDS.WEAR_TITAN_SABATONS, qty: 1 },
      { itemId: ITEM_IDS.WEAR_TITAN_FUSION_CORE, qty: 1 },
    ],
  },
  {
    id: 'store_interstellar_marine_pack',
    section: 'wearables',
    name: 'Interstellar Marine Full Set',
    description: 'Complete 5-piece space-marine combat bundle: Tactical Marine Helmet, Reinforced Space Chestplate, Combat Marine Greaves, Zero-G Mag Boots & Compact Propulsion Pack.',
    iconItemId: ITEM_IDS.WEAR_MARINE_HELMET,
    gemPrice: 380,
    grants: [
      { itemId: ITEM_IDS.WEAR_MARINE_HELMET, qty: 1 },
      { itemId: ITEM_IDS.WEAR_MARINE_CHESTPLATE, qty: 1 },
      { itemId: ITEM_IDS.WEAR_MARINE_GREAVES, qty: 1 },
      { itemId: ITEM_IDS.WEAR_MARINE_BOOTS, qty: 1 },
      { itemId: ITEM_IDS.WEAR_MARINE_PROPULSION_PACK, qty: 1 },
    ],
  },
  // 12 Depth-Tiered Fishing Baits & Lures (5-Packs in Tools / Tackle)
  ...BAIT_CATALOG_SEEDS.map((b) => ({
    id: `store_${b.key}`,
    section: 'tools' as StoreSection,
    name: `${b.name} (5×)`,
    description: `Depth ${b.depth} ${b.pairRank === 2 ? 'Upgraded Lure' : 'Standard Bait'} pack (5 uses). ${b.description}`,
    iconItemId: b.id,
    gemPrice: b.gemPrice * 5,
    grants: [{ itemId: b.id, qty: 5 }],
  })),
];

export type PlayerStatKey =
  | 'blocksBroken'
  | 'blocksPlaced'
  | 'treesHarvested'
  | 'seedsSpliced'
  | 'storePurchases'
  | 'vendingTrades'
  | 'locksPlaced'
  | 'friendsAdded'
  | 'oresMined'
  | 'fishCaught'
  | 'itemsSmelted'
  | 'exchangeTrades';

export interface AchievementDefinition {
  id: string;
  name: string;
  description: string;
  category: string;
  statKey: PlayerStatKey;
  target: number;
  gemReward: number;
  xpReward: number;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'ach_first_break',
    name: 'Groundbreaker',
    description: 'Break 5 blocks across any world.',
    category: 'Mining',
    statKey: 'blocksBroken',
    target: 5,
    gemReward: 25,
    xpReward: 20,
  },
  {
    id: 'ach_deep_miner',
    name: 'Deep Delver',
    description: 'Break 40 blocks while mining resources.',
    category: 'Mining',
    statKey: 'blocksBroken',
    target: 40,
    gemReward: 80,
    xpReward: 60,
  },
  {
    id: 'ach_builder',
    name: 'World Architect',
    description: 'Place 10 blocks or background walls.',
    category: 'Building',
    statKey: 'blocksPlaced',
    target: 10,
    gemReward: 30,
    xpReward: 25,
  },
  {
    id: 'ach_harvester',
    name: 'Grove Harvester',
    description: 'Harvest 3 mature trees grown from seeds.',
    category: 'Farming',
    statKey: 'treesHarvested',
    target: 3,
    gemReward: 45,
    xpReward: 35,
  },
  {
    id: 'ach_splicer',
    name: 'Botanical Alchemist',
    description: 'Splice 1 hybrid seed combination.',
    category: 'Discovery',
    statKey: 'seedsSpliced',
    target: 1,
    gemReward: 50,
    xpReward: 40,
  },
  {
    id: 'ach_landlord',
    name: 'Sovereign Claim',
    description: 'Place a Share Lock in a world you own.',
    category: 'Ownership',
    statKey: 'locksPlaced',
    target: 1,
    gemReward: 60,
    xpReward: 50,
  },
  {
    id: 'ach_patron',
    name: 'Gem Store Patron',
    description: 'Complete 1 purchase in the Gem Store.',
    category: 'Economy',
    statKey: 'storePurchases',
    target: 1,
    gemReward: 35,
    xpReward: 30,
  },
  {
    id: 'ach_merchant',
    name: 'Vending Merchant',
    description: 'Complete 1 trade at a Personal Vending Machine.',
    category: 'Economy',
    statKey: 'vendingTrades',
    target: 1,
    gemReward: 60,
    xpReward: 50,
  },
  {
    id: 'ach_social',
    name: 'Friendly Neighbor',
    description: 'Add 1 player to your Friend List.',
    category: 'Social',
    statKey: 'friendsAdded',
    target: 1,
    gemReward: 40,
    xpReward: 30,
  },
  {
    id: 'ach_shaft_miner',
    name: 'Shaft Prospector',
    description: 'Mine 10 ore veins inside a Mining Shaft.',
    category: 'Mining',
    statKey: 'oresMined',
    target: 10,
    gemReward: 50,
    xpReward: 45,
  },
  {
    id: 'ach_angler',
    name: 'Depth Angler',
    description: 'Catch 3 fish from dynamic Water or Acid pools.',
    category: 'Fishing',
    statKey: 'fishCaught',
    target: 3,
    gemReward: 45,
    xpReward: 40,
  },
  {
    id: 'ach_smelter',
    name: 'Master Smelter',
    description: 'Smelt or cook 3 recipes in a Stone Furnace.',
    category: 'Crafting',
    statKey: 'itemsSmelted',
    target: 3,
    gemReward: 50,
    xpReward: 45,
  },
  {
    id: 'ach_exchanger',
    name: 'Global Broker',
    description: 'Complete 1 trade on the World-Lock Global Exchange.',
    category: 'Economy',
    statKey: 'exchangeTrades',
    target: 1,
    gemReward: 65,
    xpReward: 55,
  },
];

export const SCENERY_THEME_SPECS: SceneryThemeSpec[] = [
  {
    theme: 'baseline',
    orbItemId: ITEM_IDS.SHIFTER_ORB_BASELINE,
    name: 'Baseline',
    shortLabel: 'Baseline',
    description: 'Default system-generated biome sky and mountain horizon.',
    signatureEventLabel: 'Natural daylight sky & drifting horizon clouds',
    accentHex: '#38bdf8',
    secondaryHex: '#7dd3fc',
  },
  {
    theme: 'deep_space_station',
    orbItemId: ITEM_IDS.SHIFTER_ORB_DEEP_SPACE,
    name: 'Deep Space Observational Station',
    shortLabel: 'Space Dome',
    description: 'View from inside a glass-dome Mega Space Station overlooking starfields and glowing galaxies.',
    signatureEventLabel: 'Cruising starcruiser armada & spiral galaxy rotation',
    accentHex: '#67e8f9',
    secondaryHex: '#818cf8',
  },
  {
    theme: 'apocalyptic_asteroid_rain',
    orbItemId: ITEM_IDS.SHIFTER_ORB_ASTEROID_RAIN,
    name: 'Apocalyptic Asteroid Rain',
    shortLabel: 'Asteroid Rain',
    description: 'Scorched sky in flames with animated meteors streaking downward like burning rain.',
    signatureEventLabel: 'Multi-depth blazing meteor shower & rising caldera embers',
    accentHex: '#f97316',
    secondaryHex: '#fde047',
  },
  {
    theme: 'event_horizon',
    orbItemId: ITEM_IDS.SHIFTER_ORB_EVENT_HORIZON,
    name: 'Event Horizon',
    shortLabel: 'Black Hole',
    description: 'Close orbital lock around a gargantuan Supermassive Black Hole and its lensed accretion disk.',
    signatureEventLabel: 'Relativistic accretion plasma knots & gravitational lensing',
    accentHex: '#c084fc',
    secondaryHex: '#fb923c',
  },
  {
    theme: 'abyssal_bioluminescent_trench',
    orbItemId: ITEM_IDS.SHIFTER_ORB_ABYSSAL_TRENCH,
    name: 'Amethyst Crystal Geode Cavern',
    shortLabel: 'Crystal Geode',
    description: 'Colossal subterranean amethyst and rose-quartz crystal spires, underground mirror lake reflections, and drifting luminous crystal wisps.',
    signatureEventLabel: 'Shimmering mirror-lake crystal reflections & rising firefly wisps',
    accentHex: '#d946ef',
    secondaryHex: '#38bdf8',
  },
  {
    theme: 'cyber_synth_grid',
    orbItemId: ITEM_IDS.SHIFTER_ORB_CYBER_SYNTH,
    name: 'Crimson Blood-Moon Eclipse',
    shortLabel: 'Crimson Eclipse',
    description: 'Total solar blood-moon eclipse with an undulating scarlet corona over shattered gothic monoliths, floating runic obelisks, and drifting crimson mist.',
    signatureEventLabel: 'Levitating runic obelisks & undulating eclipse corona flares',
    accentHex: '#e11d48',
    secondaryHex: '#fda4af',
  },
  {
    theme: 'celestial_divinium_sanctuary',
    orbItemId: ITEM_IDS.SHIFTER_ORB_CELESTIAL_SANCTUARY,
    name: 'Spirit Blossom Twilight Valley',
    shortLabel: 'Spirit Blossom',
    description: 'Misty twilight mountain karsts crowned with lantern-lit pagodas, ancient glowing Sakura Spirit trees, ascending paper sky-lanterns, and drifting blossom petals.',
    signatureEventLabel: 'Ascending paper sky-lanterns & twilight sakura petal drift',
    accentHex: '#f472b6',
    secondaryHex: '#fbbf24',
  },
  {
    theme: 'aurora_horizon',
    orbItemId: ITEM_IDS.SHIFTER_ORB_AURORA_HORIZON,
    conceptNumber: 1,
    name: 'Aurora Horizon',
    shortLabel: '#1 Aurora Horizon',
    description: 'Immense arctic night landscape beneath broad, flowing aurora curtains and layered snow ridgelines.',
    signatureEventLabel: 'Sweeping horizon aurora wave & arctic ridge illumination',
    accentHex: '#34d399',
    secondaryHex: '#a855f7',
  },
  {
    theme: 'solar_flare',
    orbItemId: ITEM_IDS.SHIFTER_ORB_SOLAR_FLARE,
    conceptNumber: 2,
    name: 'Solar Flare',
    shortLabel: '#2 Solar Flare',
    description: 'Direct celestial spectacle of a blazing orange-gold star with churning surface convection and plasma arcs.',
    signatureEventLabel: 'Major curling solar prominence eruption & plasma stream breakup',
    accentHex: '#f97316',
    secondaryHex: '#fef08a',
  },
  {
    theme: 'nebula_drift',
    orbItemId: ITEM_IDS.SHIFTER_ORB_NEBULA_DRIFT,
    conceptNumber: 4,
    name: 'Nebula Drift',
    shortLabel: '#4 Nebula Drift',
    description: 'Deep-space vista of layered violet, blue, magenta, and cyan gas formations drifting across deep-space parallax.',
    signatureEventLabel: 'Internal volumetric nebula brightening & filament expansion',
    accentHex: '#a855f7',
    secondaryHex: '#38bdf8',
  },
  {
    theme: 'frozen_expanse',
    orbItemId: ITEM_IDS.SHIFTER_ORB_FROZEN_EXPANSE,
    conceptNumber: 7,
    name: 'Frozen Expanse',
    shortLabel: '#7 Frozen Expanse',
    description: 'Grounded polar expanse of glacier cliffs, icy mountains, steady snowfall, and low ground-level wind gusts.',
    signatureEventLabel: 'Glacier fracture, heavy ice calving & settling ice-dust plume',
    accentHex: '#7dd3fc',
    secondaryHex: '#f8fafc',
  },
  {
    theme: 'autumn_valley',
    orbItemId: ITEM_IDS.SHIFTER_ORB_AUTUMN_VALLEY,
    conceptNumber: 13,
    name: 'Autumn Valley',
    shortLabel: '#13 Autumn Valley',
    description: 'Rolling late-afternoon valley with amber, russet, and orange trees responding to directional wind currents.',
    signatureEventLabel: 'Sequential valley wind gust across treetops & sweeping leaf wave',
    accentHex: '#ea580c',
    secondaryHex: '#fbbf24',
  },
  {
    theme: 'cherry_blossom',
    orbItemId: ITEM_IDS.SHIFTER_ORB_CHERRY_BLOSSOM,
    conceptNumber: 14,
    name: 'Cherry Blossom',
    shortLabel: '#14 Cherry Blossom',
    description: 'Ornamental flowering cherry trees with dark branching silhouettes, dense pink crowns, and fluttering petals.',
    signatureEventLabel: 'Concentrated canopy blossom cascade & spiraling petal descent',
    accentHex: '#f472b6',
    secondaryHex: '#fce7f3',
  },
  {
    theme: 'industrial_skyline',
    orbItemId: ITEM_IDS.SHIFTER_ORB_INDUSTRIAL_SKYLINE,
    conceptNumber: 15,
    name: 'Industrial Skyline',
    shortLabel: '#15 Industrial Skyline',
    description: 'Distant operational factory skyline with smokestacks, rising plumes, warning lights, and crane silhouettes.',
    signatureEventLabel: 'Coordinated multi-facility steam venting & beacon response',
    accentHex: '#94a3b8',
    secondaryHex: '#f59e0b',
  },
  {
    theme: 'radiation_zone',
    orbItemId: ITEM_IDS.SHIFTER_ORB_RADIATION_ZONE,
    conceptNumber: 17,
    name: 'Radiation Zone',
    shortLabel: '#17 Radiation Zone',
    description: 'Contaminated wasteland with hazard barriers, sickly yellow-green atmosphere, and low creeping ground vapor.',
    signatureEventLabel: 'Contaminated ground-vent eruption & fluorescent terrain pool reaction',
    accentHex: '#a3e635',
    secondaryHex: '#facc15',
  },
  {
    theme: 'red_giant_dyson_sphere',
    orbItemId: ITEM_IDS.SHIFTER_ORB_RED_GIANT,
    conceptNumber: 20,
    name: 'Red Giant — Dyson Sphere',
    shortLabel: '#20 Red Giant Dyson',
    description: 'Colossal close red giant star surrounded by an immense Dyson Sphere megastructure with independently moving rings and panels.',
    signatureEventLabel: 'Colossal red-giant prominence surging across moving Dyson megastructure',
    accentHex: '#ef4444',
    secondaryHex: '#fb923c',
  },
];

export const SHIFTER_ORB_THEME_MAP: Record<number, WorldSceneryTheme> = {
  [ITEM_IDS.SHIFTER_ORB_BASELINE]: 'baseline',
  [ITEM_IDS.SHIFTER_ORB_DEEP_SPACE]: 'deep_space_station',
  [ITEM_IDS.SHIFTER_ORB_ASTEROID_RAIN]: 'apocalyptic_asteroid_rain',
  [ITEM_IDS.SHIFTER_ORB_EVENT_HORIZON]: 'event_horizon',
  [ITEM_IDS.SHIFTER_ORB_ABYSSAL_TRENCH]: 'abyssal_bioluminescent_trench',
  [ITEM_IDS.SHIFTER_ORB_CYBER_SYNTH]: 'cyber_synth_grid',
  [ITEM_IDS.SHIFTER_ORB_CELESTIAL_SANCTUARY]: 'celestial_divinium_sanctuary',
  [ITEM_IDS.SHIFTER_ORB_AURORA_HORIZON]: 'aurora_horizon',
  [ITEM_IDS.SHIFTER_ORB_SOLAR_FLARE]: 'solar_flare',
  [ITEM_IDS.SHIFTER_ORB_NEBULA_DRIFT]: 'nebula_drift',
  [ITEM_IDS.SHIFTER_ORB_FROZEN_EXPANSE]: 'frozen_expanse',
  [ITEM_IDS.SHIFTER_ORB_AUTUMN_VALLEY]: 'autumn_valley',
  [ITEM_IDS.SHIFTER_ORB_CHERRY_BLOSSOM]: 'cherry_blossom',
  [ITEM_IDS.SHIFTER_ORB_INDUSTRIAL_SKYLINE]: 'industrial_skyline',
  [ITEM_IDS.SHIFTER_ORB_RADIATION_ZONE]: 'radiation_zone',
  [ITEM_IDS.SHIFTER_ORB_RED_GIANT]: 'red_giant_dyson_sphere',
};

export function isShifterOrbItem(itemId: number): boolean {
  return Object.prototype.hasOwnProperty.call(SHIFTER_ORB_THEME_MAP, itemId);
}

export function getSceneryThemeForOrb(itemId: number): WorldSceneryTheme | null {
  return SHIFTER_ORB_THEME_MAP[itemId] ?? null;
}

export function getSceneryThemeSpec(theme?: WorldSceneryTheme | null): SceneryThemeSpec {
  if (!theme) return SCENERY_THEME_SPECS[0];
  return SCENERY_THEME_SPECS.find((s) => s.theme === theme) ?? SCENERY_THEME_SPECS[0];
}
