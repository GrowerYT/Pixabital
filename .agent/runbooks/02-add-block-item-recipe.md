# Runbook 02: Adding a New Block, Tile, Crop, Machine or Recipe

> Complete zero-miss vertical checklist for world blocks, farmables, crops, interactive tiles, and crafting recipes.

---

1. **Assign Stable Numeric ID(s) (`src/game/catalogIds.ts`):**
   - Follow existing ID ranges (e.g., Machines/Props `550..599`, Crops `1000..1089`, Sci-Fi `1100..1139`, Modern Structural `1140..1169`, Fuelcells `1200..1224`). Never renumber shipped IDs.
2. **Register Item & Tile Definition (`src/game/catalog.ts`):**
   - Set `category`, `collision` (`'none' | 'solid' | 'platform'`), `breakable`, `hardness`, `placeable`, `tradeable`, `gemValue`, `xpValue`, `drops`, `seedId`/`producesTileId`/`growthTimeMs` (if plantable), `surfaceEffect` (if ice/bounce/hazard).
3. **Recipes, Store & Migrations (`src/game/catalogRecipes.ts` & `src/game/catalogStore.ts`):**
   - Add Ore Crusher / Furnace / crafting recipes or retired-ID migrations in `catalogRecipes.ts`.
   - Add Gem Store packs/achievements/scenery in `catalogStore.ts`.
4. **Interactive Behavior (`src/game/tileRegistry.ts`):**
   - If the tile can be tapped/wrenched/interacted with, register its behavior, smart-interact priority, and context badge in `tileRegistry.ts`.
5. **Visual Rendering & Icons:**
   - 16×16 icon in `src/game/pixelArt.ts`.
   - World tile art in the appropriate module (`tileAtlas.ts`, `cropArt.ts`, `farmableArt.ts`, `generatorSprites.ts`, `catalogArt30.ts`, `modernStructuralArt30.ts`, `npcStandArt.ts`).
   - Verify chunk cache dirtying (`engineChunkCache.ts`) and collision parity (`physics.ts`).
6. **Inventory Compartment Routing (`src/components/hud/inventoryCompartments.ts`):**
   - Confirm `classifyBackpackSlotCategory()` routes the item/seed/block/crop/ore into the right Backpack filter tab.
7. **Server Authority & Persistence (`server/worldStore.ts` & `server/domains/*Service.ts`):**
   - Route server mechanics to the right domain (`metallurgyService`, `economyService`, `storageService`, `fishingService`, `riftService`, `socialService`).
   - Add default hydration in `hydrateWorldDefaults()` if the tile stores per-tile metadata records.
   - Expose tunable rates in `src/game/config.ts` (`sanitizeGameConfig`) if appropriate.
8. **Verify:**
   - Run `tsx --test src/game/tileRegistry.test.ts src/game/crops.test.ts src/components/hud/inventoryCompartments.test.ts` + `npm run test:fast` + `lint_applet` + `compile_applet`.
