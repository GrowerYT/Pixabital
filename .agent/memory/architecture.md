# Verified Project Architecture (`/.agent/memory/architecture.md`)

> `Last-Verified: 2026-12-04` | Reconstructed strictly from live repository inspection.

---

## 1. Runtime & Build Stack
- **Client:** React `19.0.1` + TypeScript `7.0.2` + Tailwind CSS v4 (`@tailwindcss/vite`) + Vite `8.3.0` (`index.html`, `src/main.tsx`, `src/App.tsx`).
- **Server:** Express `4.21.2` + `ws` `8.23.0` running via `tsx server.ts` on **port `3000`** (`vite.middlewares` mounted in dev; static `dist/` served in production).
- **Build Pipeline (`vite.config.ts`):** Custom `alteria-sprite-asset-pipeline` plugin adds ETag/304 headers in dev/preview, prunes unreferenced `public/assets/aistudio/` dumps from `dist/`, losslessly re-compresses PNGs (cached in `node_modules/.vite/sprite-opt-cache`), minifies SVGs, and emits `dist/assets/sprite-manifest.json`.
- **Persistence:**
  - **Firestore (`alterbitrealmsserver-db`):** `firebase` `13.3.0` + `firebase-admin` `14.5.1`, schema in `firebase-blueprint.json`, rules in `firestore.rules`, sync helpers in `src/lib/firebaseSync.ts` and `src/lib/announcementFirestoreSync.ts`.
  - **PostgreSQL / Drizzle (`src/db/`):** `drizzle-orm` `0.45.4` + `pg` (`schema.ts`, `users.ts`, `index.ts`, `drizzle.config.ts`).
  - **Authoritative Memory Store:** `server/worldStore.ts` + `server/cache.ts` + `server/persistence.ts`.

---

## 2. Client Architecture (`src/`)
- **Game Engine & Logic (`src/game/` — 64 files):**
  - Core Loop & Canvas: `engine.ts`, `engineBackdrops.ts`, `engineChunkCache.ts`, `engineDecor.ts`, `engineOverlay.ts`, `enginePool.ts`, `openingFrameTick.ts`.
  - Catalogs & Rules: `catalogIds.ts`, `catalog.ts`, `catalogIndex.ts`, `catalogRecipes.ts`, `catalogStore.ts`, `tileRegistry.ts`, `config.ts`, `constants.ts`, `rules.ts`, `network.ts`.
  - Gameplay Subsystems: `physics.ts`, `fluids.ts`, `worldGen.ts`, `fishing.ts`, `fishingReelerMath.ts`, `rifts.ts`, `shareLocks.ts`, `pixobyteMarket.ts`, `gems.ts`, `expansion.ts`, `announcements.ts`.
  - Art & Avatars: `playerSpriteHD.ts`, `pixelArt.ts`, `tileAtlas.ts`, `wearableHandItemArt.ts`, `wearableKnightAuraArt.ts`, `wearableSciFiArmorArt.ts`, `cropArt.ts`, `farmableArt.ts`, `fishingArt.ts`, `generatorSprites.ts`, `catalogArt30.ts`, `modernStructuralArt30.ts`, `npcStandArt.ts`, `sceneryThemeRenderers.ts`, `sceneryThemeRenderersPart2.ts`, `textureOverrides.ts`, `artTheme.ts`, `uiTheme.ts`.
  - UX / Device Helpers: `audio.ts`, `haptics.ts`, `orientation.ts`, `format.ts`, `authTransitionController.ts`, `worldTransitionController.ts`.
- **UI & Contexts (`src/components/`, `src/contexts/`):**
  - `src/contexts/GameActionsContext.tsx` — Centralized HUD action router.
  - `src/components/hud/` (36 files) — Inventory/Wardrobe drawers, Hotbar dock, Fishing HUD/reeler/slider, Profile, Chat, Guestbook, DisplayBlock, Mannequin, RiftTerminal, ScenicModulator, TileInspect, GemStore, PauseMenu, reactive top HUD values.
  - `src/components/hub/` (7 files) — `HubPlayPage`, `HubWorldsPage`, `HubNewsPage`, `HubProfilePage`, `HubAvatarStage`, `hubLogic`.
  - `src/components/admin/` (14 files + `announcementStudio/`) — Users/Values/ItemSpawner/Directory/WorkspaceLayout/OverlayStack/AnnouncementStudio tools.
  - Top-Level Modals/Screens: `TitleScreen`, `ModeSelection`, `LoadingScreen`, `GameHud`, `ExchangeModal`, `BytomergeTerminalModal`, `LeaderboardModal`, `MachinePanels`, `AnnouncementStudioModal`, `AdminPanel`, `AdminWorldsBrowser`, `AdminTextureStudio`, `AdminDatasetPanel`, `AdminEntityPanel`, `AdminFishingPanel`, `AlteriaWindow`.

---

## 3. Server Architecture (`server.ts`, `server/`)
- `server.ts` — Express REST API + WebSocket server + session/AFK/heartbeat management.
- `server/worldStore.ts` — `AuthoritativeWorldStore`, `hydrateAccountDefaults()`, `hydrateWorldDefaults()`, `purgeAllTestingAccountsAndWorlds()`.
- `server/domains/` (9 verified modules):
  - `storeContext.ts` (`WorldStoreServiceContext`)
  - `adminService.ts`
  - `announcementService.ts`
  - `economyService.ts`
  - `fishingService.ts`
  - `metallurgyService.ts`
  - `riftService.ts`
  - `socialService.ts`
  - `storageService.ts`
- `src/middleware/auth.ts` — Request authentication middleware.
