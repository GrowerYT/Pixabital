# Contract 03: Unbreakable Alteria Invariants (`/.agent/contracts/03-invariants.md`)

> `Last-Verified: 2026-12-04` | **Sources:** `src/game/constants.ts`, `src/game/catalogIds.ts`, `vite.config.ts`, `docs/SYSTEM_INSTRUCTIONS.md`

---

## 1. World & Physics Constants (`src/game/constants.ts`)
- **World Grid:** `WORLD_WIDTH = 100`, `WORLD_HEIGHT = 60`, `BEDROCK_ROWS = 6`, `PLAYABLE_ROWS = 54`, `WORLD_TILE_COUNT = 6,000`.
- **Tile & View Scale:** `TILE_SIZE = 60` px | `DEFAULT_VIEW_SCALE = 1.5` | Zoom range `0.75..2.25`.
- **Multiplayer & Reach:** `MAX_WORLD_PLAYERS = 20` | `MAX_REACH_TILES = 3.05` | `PUNCH_COOLDOWN_MS = 310`.
- **Player Model & Contoured Outline:**
  - `PLAYER_MODEL_SCALE = 1.15`, outer frame `55×119` px (`PLAYER_WIDTH = 55`, `PLAYER_HEIGHT = 119`).
  - `yOffset 0..35` (`PLAYER_VISUAL_TOP_OFFSET = 35`) is overhead Nameplate air space and **NEVER collides**.
  - `yOffset 35..119` (`84px` rendered character height) uses 4 contoured half-width bands: `head_crown` (`13`), `head` (`16`), `torso_arms` (`18`), `legs_feet` (`18`).
- **Physics:** `MOVE_ACCEL = 1280`, `MOVE_DECEL = 1480`, `MAX_RUN_SPEED = 228`, `GRAVITY = 1480`, `MAX_FALL_SPEED = 820`, `JUMP_VELOCITY = -769`, `COYOTE_TIME = 0.1`, `JUMP_BUFFER_TIME = 0.12`.

## 2. Inventory, Wardrobe & Progression Constants (`src/game/constants.ts`)
- **Backpack:** Base `MAX_INVENTORY_SLOTS = 20`, upgradable in steps of `5` up to `MAX_UPGRADED_INVENTORY_SLOTS = 50` with costs `[150, 300, 500, 800, 1200, 1800]`.
- **Wardrobe & Stack Cap:** `MAX_WARDROBE_SLOTS = 50` | `MAX_INVENTORY_STACK = 500`.
- **Unstackable Instances (`src/game/network.ts`):** Individual caught fish (`fishInstanceId`) and upgraded fishing rods (`rodInstanceId`) carry instance metadata and must never be blindly merged into generic stacks.
- **Fish Archive:** Min level `10`, upgrade cost `25` Pixobytes, placement radius `5`.
- **Guestbook:** Max title `48`, max message `160`, max entries `30`.

## 3. Canonical Wearable Slots (`src/game/catalogIds.ts:19`)
`'head' | 'face' | 'back' | 'torso' | 'hair' | 'hand' | 'legs' | 'feet' | 'bait' | 'aura'`
*(Note: uses `'feet'`, NOT `'shoes'`.)*

## 4. Asset & Build Invariants (`vite.config.ts`)
- Active PNG sprite sheets in `public/assets/aistudio/` MUST be listed in `ACTIVE_AISTUDIO_SPRITES` or referenced via `/assets/aistudio/<file>` in `src/` so `alteria-sprite-asset-pipeline` preserves them in `dist/`.
- `/.agent/` sits outside `src/` and `public/` and MUST NEVER be bundled into `dist/`.
- Dev server runs on port `3000` with HMR controlled by `DISABLE_HMR`.
