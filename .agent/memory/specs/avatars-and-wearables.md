# Living Spec: Live Modular Character Avatars & Wearables (`/.agent/memory/specs/avatars-and-wearables.md`)

> `Last-Verified: 2026-12-04` | **Sources:** `src/game/constants.ts`, `src/game/catalogIds.ts`, `src/game/playerSpriteHD.ts`, `src/game/wearableHandItemArt.ts`, `src/game/wearableKnightAuraArt.ts`, `src/game/wearableSciFiArmorArt.ts`, `vite.config.ts`

---

## 1. Geometry & Coordinate Frame (`src/game/constants.ts`)
- `PLAYER_MODEL_SCALE = 1.15`, `PLAYER_WIDTH = 55`, `PLAYER_HEIGHT = 119`.
- `yOffset 0..35` (`PLAYER_VISUAL_TOP_OFFSET = 35`): Overhead Nameplate air space (never collides).
- `yOffset 35..119` (`84px` visual height): Contoured into 4 collision outline bands (`head_crown` halfW 13, `head` halfW 16, `torso_arms` halfW 18, `legs_feet` halfW 18).

## 2. Canonical Wearable Slots (`src/game/catalogIds.ts:19`)
`'head' | 'face' | 'back' | 'torso' | 'hair' | 'hand' | 'legs' | 'feet' | 'bait' | 'aura'`
- Back mobility traits: `'wings' | 'propulsion_pack'`.
- Wardrobe capacity: `MAX_WARDROBE_SLOTS = 50`.

## 3. Current Wearable ID Allocation (`401..473`)
- Core & HD Wings (`401..413`): Crown, Explorer Hat, Cyber Visor, Sky Wings, Space Suit set, Dragon Bone / Angel / Demonic / Legendary Stellar Wings.
- 5 Medieval Knight Armor Sets & Capes (`414..428`, `435..444`): Copper, Iron, Platinum, Cosmonite, Divine.
- 10 Wearable Auras (`429..434`, `445..448`): Ember, Verdant, Frostbite, Arcane, Void, Celestial, Thunderstorm, Pixobyte, Cosmonite, Divinium.
- 5 Knight Swords (`449..453`): Copper, Iron, Platinum, Cosmonite, Divine.
- 4 Sci-Fi Armor Sets (`454..473`): Bio-Hazard, Cybernetic Operative, Titan Exoskeleton, Interstellar Marine.

## 4. Parity Surfaces (Must Always Stay Synchronized)
Every wearable/hand item must render identically across:
1. Live 2D Canvas World (`src/game/engine.ts` -> `playerSpriteHD.ts`)
2. Hub Character Stage (`src/components/hub/HubAvatarStage.tsx`)
3. Wardrobe Worn Set (`src/components/hud/WardrobeWornSetView.tsx`)
4. Profile Drawer & Quick Gear (`ProfileDrawerModal.tsx`, `ProfileGearQuickView.tsx`)
5. Placed World Mannequins (`MannequinModal.tsx`)
