# Verified Registries, ID Ranges & Test Suites (`/.agent/memory/registries.md`)

> `Last-Verified: 2026-12-04` | **Sources:** `src/game/catalogIds.ts`, `vite.config.ts`, `package.json`

---

## 1. Canonical `ITEM_IDS` Numeric Ranges (`src/game/catalogIds.ts`)
*(Never renumber or reuse shipped IDs; use `src/game/catalogRecipes.ts` for retired ID migrations.)*

| Range | Domain | Notes / Highest Verified ID |
|---|---|---|
| `0..3` | Core Primitives | `AIR (0)`, `FIST (1)`, `WRENCH (2)`, `BG_SKY (3)` |
| `10`, `100..103`, `153..159` | World Core, Portals, NPCs & Vending | `BEDROCK (10)`, `ENTRANCE_PORTAL (100)`, `VENDING_MACHINE (103)`, `WORLD_CORE (153)`..`RIFT_TERMINAL_NPC (159)` |
| `110..114` | Fluids & Parkour | `WATER_SOURCE / SHALLOW_WATER (110)`, `ACID_SOURCE (111)`, `BOUNCE_PAD (112)`, `OCEAN_WATER (113)`, `DARKDEPTH_WATER (114)` |
| `120`, `124` | Core Machines | `STONE_FURNACE (120)`, `ORE_CRUSHER (124)` |
| `130..143` | Pickaxes, Hoe & Fishing Rods | 7 tiered pickaxes, `FARMING_HOE (133)`, rods `135..140` |
| `200..218` | Mining Fuel, Ore Fragments & Ingots | `COAL_FUEL (200)`, 9 fragments (`201..209`), 9 ingots (`210..218`) |
| `240..251` | Water-Tiered Fishing Baits & Lures | 12 baits (4 per Water Pool Tier 1..3) |
| `260..286` | 27 Water-Type Fish Species | Shallow `260..270` (11), Ocean `271..279` (9), Darkdepth `280..286` (7) + legacy aliases |
| `401..473` | Wearables, Armor Sets, Auras & Swords | Core `401..413`, 5 Knight Sets (`414..428`, `435..444`), Auras (`429..434`, `445..448`), Knight Swords (`449..453`), Sci-Fi Sets Biohazard/Cyber/Titan/Marine (`454..473`) |
| `500..541` | GrowPixel Blocks | Core collection blocks (`GP_DIRT`..`GP_BLUEBERRY`) |
| `550..580` | Agricultural Machinery, Utilities & Shifter Orbs | `SEED_POT (550)`, 5 Matteragen Engines (`551..555`), `ATM_MACHINE (556)`, `VAULTBOX (557)`, `PLOWED_DIRT_SOIL (558)`, `SCENIC_MODULATOR (560)`, `DISPLAY_BLOCK (565)`, `GUESTBOOK (566)`, `FISH_ARCHIVE (567)`, `MANNEQUIN (571)`, Shifter Orbs (`561..564`, `568..570`, `572..580`) |
| `600..641` | GrowPixel Seeds | Matching seeds for `500..541` |
| `700..784` | Biome Natural Blocks & Seeds | Desert (`700..707`), Arctic (`720..727`), Cave (`740..748`), Biome/Tech Seeds (`750..784`) |
| `789..843` | Rifts, Ore Chunks, Gate Keys & Raw Ores | `RIFT_STONE (789)`, 8 Ore Chunks (`790..798`), `GATE_KEY_I..V (810..814)`, 8 Raw Ores (`830..843`) |
| `1000..1083` | Fresh Greens Crops | Seeds (`1000..1005`, `1030..1043`), Blocks (`1010..1015`, `1050..1063`), Crops (`1020..1025`, `1070..1083`) |
| `1100..1135` | Sci-Fi Infusion Space Station Pack | Core (`1100..1114`) + Orbital Expansion (`1115..1135`) |
| `1140..1169` | Modern Architectural Pack | 20 Foreground Solid Blocks (`1140..1159`) + 10 Recessed Walls (`1160..1169`) |
| `1200..1224` | 25 Fuelcell Stasis Farmablocks | 5 Matteragen Tiers × 5 Volume States (`FUELCELL_T1_V1`..`FUELCELL_T5_V5`) |

---

## 2. Canonical Union Registries (`src/game/catalogIds.ts`)
- **`WearableSlot`:** `'head' | 'face' | 'back' | 'torso' | 'hair' | 'hand' | 'legs' | 'feet' | 'bait' | 'aura'`
- **`ItemCategory`:** `'tool' | 'foreground' | 'farmable' | 'background' | 'seed' | 'interactive' | 'lock' | 'wearable' | 'fluid' | 'material' | 'consumable' | 'misc'`
- **`ItemRarity`:** `'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'`
- **`BackMobilityTrait`:** `'wings' | 'propulsion_pack'`
- **`ToolKind`:** `'fist' | 'wrench' | 'pickaxe' | 'rod' | 'hoe'`
- **`BuffType`:** `'move_speed' | 'break_speed' | 'luck'`
- **`WorldSceneryTheme`:** 10 active (`baseline`, `aurora_horizon`, `solar_flare`, `nebula_drift`, `frozen_expanse`, `autumn_valley`, `cherry_blossom`, `industrial_skyline`, `radiation_zone`, `red_giant_dyson_sphere`) + 6 legacy compatibility keys.

---

## 3. Active Runtime Sprite Sheets (`vite.config.ts` -> `ACTIVE_AISTUDIO_SPRITES`)
11 registered PNG sheets under `public/assets/aistudio/`:
- 4 HD Wing sheets (`playerSpriteHD.ts`): Dragon Bone (6-frame), Angel, Devil, Legendary Stellar (5-frame).
- 6 Generator & ATM sheets (`generatorSprites.ts`): Matteragen Tiers I–V + ATM Machine.
- 1 DigiBits emblem (`src/components/DigiBitsIcon.tsx`).

---

## 4. Test & Verification Commands (`package.json`)
- `npm run lint` -> `tsc --noEmit`
- `npm run build` -> `vite build`
- `npm run test:fast` -> 6 fast catalog/art/growth/wearable suites in `tests/`
- `npm run test:integration` -> 10 integration suites in `tests/`
- `npm run test` -> all 19 suites in `tests/*.test.ts`
- Colocated unit tests: `tsx --test <src/**/*.test.ts>` (23 colocated test files across `src/game/`, `src/components/hud/`, `src/components/admin/`, `src/components/hub/`).
