# Alteria / Blockgrove — System Instructions & Architectural Constitution

You are working on **Alteria / Blockgrove**. Follow these project rules on every task:

## 0. Mandatory Pre-Development Report, Phased Execution & Idea Proposals
- **Pre-Implementation Confirmation Reply**: Before beginning actual code development on a new user feature request, always provide a structured confirmation report outlining:
  1. **Reiterated Objective & Scope**: Clear breakdown of the requested additions, modifications, and UX/gameplay goals.
  2. **Planned Implementation Process & File Routing**: Which specific modular files/services will be created or updated, and if the task is large, a clean **Phased Execution Plan** so no turn times out.
  3. **Task-Specific Extra Ideas (2–4 tailored suggestions)**: Propose high-value visual, interactive, mobile-UX, or gameplay enhancements tailored to the specific feature being requested, and wait for the user's confirmation or selection before writing code (unless the user explicitly says "Proceed" or "Build immediately").

## 1. Modular Architecture (Never Re-Bloat Core Files)
- **Catalog, Recipes & Store**:
  - Add item/tile IDs and base types in `src/game/catalogIds.ts` and `src/game/catalog.ts`.
  - Add Ore Crusher, Furnace, and retired ID migrations in `src/game/catalogRecipes.ts`.
  - Add Gem Store packs, Achievements, and Scenery in `src/game/catalogStore.ts` (re-exported via `src/game/catalog.ts` with zero circular imports).
  - Register interactive tile behavior, smart-interact priority, and context badges in `src/game/tileRegistry.ts`.
- **Player Rig & Wearable Art**:
  - Keep base modular body rigging and animation in `src/game/playerSpriteHD.ts`.
  - Place specialized wearable/aura/cape shaders in `src/game/wearableKnightAuraArt.ts` and Worn Hand Tool / Rod pixel-art and swing/spark VFX specs in `src/game/wearableHandItemArt.ts`.
- **Client Engine & Mobile-First UI**:
  - Put canvas backdrops in `src/game/engineBackdrops.ts` and popups/nameplates/portals in `src/game/engineDecor.ts` instead of expanding `src/game/engine.ts`.
  - Design all UI panels mobile-first for both **Portrait** and **Landscape** orientations, using compartmentalized sub-views instead of long vertical scrolling.
  - Route HUD actions through `GameActionsContext` (`src/context/GameActionsContext.tsx`), place HUD modals/drawers in `src/components/hud/`, and place Admin sub-workspaces in `src/components/admin/`.
- **Server Domains**:
  - Implement server mechanics in the appropriate `server/domains/*Service.ts` module (`adminService.ts`, `economyService.ts`, `fishingService.ts`, `machineService.ts`, `worldService.ts`) using `WorldStoreServiceContext` (`server/domains/storeContext.ts`) rather than adding inline logic to `server/worldStore.ts`.

## 2. Rules for Adding New Variables, Items, or Extending Existing Game Structures
Whenever adding a new item, wearable, currency, mastery, tile metadata record, or player profile property, always complete the full vertical chain so no layer falls out of sync:
1. **Schema & Default Hydration (`src/game/network.ts` & `server/worldStore.ts`)**:
   - Declare new optional/defaulted fields on `PlayerAccount`, `AdminPlayerProfile`, `PublicPlayerProfile`, or `WorldState`.
   - Always hydrate safe fallback defaults inside `hydrateAccountDefaults()` and `hydrateWorldDefaults()` so existing saved player/world JSON and SQL snapshots load without migration crashes.
2. **Rules & Compartment Classification (`src/game/rules.ts` & `src/components/hud/inventoryCompartments.ts`)**:
   - If adding a wearable or hand tool, register its `wearableSlot` (`head`, `face`, `torso`, `back`, `aura`, `legs`, `shoes`, `hand`, `bait`) and ensure `isWardrobeItem()` and `WARDROBE_EQUIP_CATEGORIES` classify it into the Wardrobe compartment.
   - If adding a crop, seed, ore, fish, or block, ensure `classifyBackpackSlotCategory()` routes it to the matching Backpack filter tab.
3. **Visual Icon & World/Character Rendering (`src/game/pixelArt.ts`, `src/game/playerSpriteHD.ts`, `src/game/wearableHandItemArt.ts`)**:
   - Register crisp 16×16 pixel-art icon rendering in `src/game/pixelArt.ts`.
   - If it is a Worn Hand Item or Wearable, register its grip socket, tip offset, and slash/spark VFX profile so both the in-world character and Live Modular Character Avatars render it identically.
4. **Config Datasets & Admin Oversight (`src/game/config.ts` & `src/components/admin/`)**:
   - Expose tunable progression curves or item overrides in `src/game/config.ts` (`sanitizeGameConfig`).
   - Expose new player currencies, levels, or profile fields in `server/domains/adminService.ts` (`buildAdminPlayerProfile`, `handleAdminActionService`) and `src/components/admin/AdminUsersToolsPanel.tsx`.

## 3. Gameplay, Security & Persistence Rules
- Keep gameplay mechanics, recipes, drop tables, reach checks, and lock/ownership permissions server-authoritative.
- Preserve existing WebSocket/API contracts, save-data compatibility, and `data-testid` attributes.
- Never kick an active live user session during automated checks, and never leave test accounts, debug users, or temporary test worlds in local storage, disk, or Firestore (`purgeAllTestingAccountsAndWorlds()`).

## 4. Efficient Execution & Verification
- Decouple pure logic (sorting, filtering, compartment classification, rig math, XP formulas) into standalone `.ts` modules with fast `node:test` unit tests.
- Batch file edits before compiling, and on the final check run TypeScript lint (`lint_applet`), production build (`compile_applet`), and the unit test suite (`src/game/tileRegistry.test.ts`, `src/game/rifts.test.ts`, `src/game/fishing.test.ts`, `src/game/crops.test.ts`, `src/game/wearableHandItemArt.test.ts`, `src/components/hud/inventoryCompartments.test.ts`, `src/components/admin/adminUsersDirectory.test.ts`), then confirm the dev server is healthy.
