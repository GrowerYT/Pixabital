# Runbook 01: Adding a New Wearable, Cosmetic, Aura or Worn Hand Tool

> Complete zero-miss vertical checklist for Alteria wearables (`head`, `face`, `back`, `torso`, `hair`, `hand`, `legs`, `feet`, `bait`, `aura`).

---

1. **Assign Stable Numeric ID (`src/game/catalogIds.ts`):**
   - Pick an unused ID in the wearable block (`401+`; check existing highest ID—currently `473` for `WEAR_MARINE_PROPULSION_PACK`). Never reuse retired IDs.
2. **Define Item Entry (`src/game/catalog.ts`):**
   - Set `category: 'wearable'` (or `'tool'` for hand tools/rods), `wearableSlot`, optional `backMobilityTrait` (`'wings'` | `'propulsion_pack'`), `rarity`, `stackLimit`, `tradeable`, `gemValue`, `colorPrimary/Secondary/Accent`.
   - If obtainable via crafting/recipes or store pack, register in `src/game/catalogRecipes.ts` or `src/game/catalogStore.ts`.
3. **Compartment & Rule Classification (`src/game/rules.ts` & `src/components/hud/inventoryCompartments.ts`):**
   - Confirm `isWardrobeItem()` returns `true` and `WARDROBE_EQUIP_CATEGORIES` routes the slot cleanly into the Wardrobe UI.
4. **16×16 Inventory Icon (`src/game/pixelArt.ts`):**
   - Add crisp nearest-neighbor 16×16 icon rendering matching silhouette and palette.
5. **Rig, Shader & Live Modular Character Avatar Parity:**
   - Base modular rig / wing sheets: `src/game/playerSpriteHD.ts`
   - Knight/aura/cape shaders: `src/game/wearableKnightAuraArt.ts`
   - Sci-fi armor/packs: `src/game/wearableSciFiArmorArt.ts`
   - Worn hand tools / swords / rods (grip socket, tip offset, slash/spark VFX): `src/game/wearableHandItemArt.ts`
   - Verify identical rendering across **World Canvas**, **HubAvatarStage**, **WardrobeWornSetView**, **ProfileDrawerModal**, and **MannequinModal**.
6. **External Sprite Sheet Registration (if using PNG in `public/assets/aistudio/`):**
   - Add filename to `ACTIVE_AISTUDIO_SPRITES` in `vite.config.ts` so production pruning keeps it and adds it to `sprite-manifest.json`.
7. **Sync, Hydration & Admin Oversight:**
   - Verify `equip_wearable` in `server/worldStore.ts` handles the slot and `hydrateAccountDefaults()` stays compatible.
   - Verify `AdminItemSpawnerDock.tsx` lists the item automatically from catalog.
8. **Verify:**
   - Run `tsx --test src/game/wearableHandItemArt.test.ts src/components/hud/inventoryCompartments.test.ts tests/alteria-wearables-farmables.test.ts`, plus `lint_applet` and `compile_applet`.
