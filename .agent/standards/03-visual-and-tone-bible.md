# Standards 03: Alteria Visual, Pixel-Art & Tone Bible

> Ensures consistent visual craftsmanship, avatar parity, UI feel, and player-facing copy across Alteria / Blockgrove.

---

## 1. World & Pixel Scale
- **World Tile Size:** `TILE_SIZE = 60` px (with `DEFAULT_VIEW_SCALE = 1.5`, zoom range `0.75`..`2.25`).
- **Inventory Icon Standard:** Crisp **16×16** pixel art (`src/game/pixelArt.ts`), rendered nearest-neighbor with clean silhouette readability at small hotbar/backpack sizes.
- **Player Visual Model (`src/game/constants.ts` & `playerSpriteHD.ts`):**
  - `PLAYER_MODEL_SCALE = 1.15`, outer frame `55×119` px (`yOffset 0..35` reserved for overhead Nameplate air space; `yOffset 35..119` = `84px` rendered character height across 4 contoured bands).
  - **Live Modular Character Avatars:** Every wearable/hand-tool/aura must render consistently across the live world canvas, `HubAvatarStage.tsx`, `WardrobeWornSetView.tsx`, `ProfileDrawerModal.tsx`, and `MannequinModal.tsx`.

## 2. Visual Cohesion & Themes
- Blend tactile retro pixel craft with crisp sci-fi/cosmic sandbox energy (Matteragen engines, Shifter Orbs, Sci-Fi Infusion space packs, Medieval Knight tiers, Fresh Greens agriculture, Deep-Sea Fishing).
- Respect existing rarity palettes (`common`, `uncommon`, `rare`, `epic`, `legendary`) and announcement accents (`cyan`, `gold`, `emerald`, `purple`, `ruby`).
- Use hue-shifted shading and clean contrast against varied world backdrops (`aurora_horizon`, `solar_flare`, `nebula_drift`, `frozen_expanse`, `autumn_valley`, `cherry_blossom`, `industrial_skyline`, `radiation_zone`, `red_giant_dyson_sphere`).

## 3. UI Chrome & Mobile Polish
- Frame windows consistently with `AlteriaWindow.tsx`, `WindowCloseButton.tsx`, and `uiTheme.ts`.
- Prefer crisp compartmentalized docks, category filter tabs, and compact stat badges over bloated walls of text.
- Keep touch controls clear of the active playfield and respect safe-area insets in both Portrait and Landscape.

## 4. In-Game Copy & Naming Tone
- **Item Names:** Punchy, evocative, clearly communicating tier/theme (e.g., *Copper Greathelm*, *Celestial Deep-Sea Lure*, *Scenic Modulator*).
- **Descriptions:** Concise 1–2 lines explaining gameplay utility first, flavor second.
- **Error & Feedback Messages:** Plain, helpful, player-safe wording (never expose internal stack traces, UIDs, or DB error codes).
