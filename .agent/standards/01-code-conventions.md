# Standards 01: Alteria Code Conventions (`/.agent/standards/01-code-conventions.md`)

> Verified against the live Alteria / Blockgrove repository (`2026-12-04`). Keep every new file aligned with these conventions.

---

## 1. Directory & Module Placement
- **Core Game Logic (`src/game/`):** Pure TS game constants, catalog definitions, physics, fluids, fishing, rifts, share locks, procedural art, and canvas engine modules.
- **Colocated Unit Tests:** Pure logic modules get a sibling `*.test.ts` (`node:test` via `tsx --test`) right beside the source file (`tileRegistry.test.ts`, `rifts.test.ts`, `inventoryCompartments.test.ts`, `adminDirectory.test.ts`, `hubLogic.test.ts`).
- **Integration & Feature Suites (`tests/*.test.ts`):** End-to-end WS/server/economy/art/lock suites.
- **UI Architecture:**
  - `src/contexts/GameActionsContext.tsx` — Centralized HUD gameplay action routing.
  - `src/components/hud/` — All gameplay HUD modals, drawers, hotbar, fishing HUD, profile/wardrobe views.
  - `src/components/hub/` — Hub pages (`HubPlayPage`, `HubWorldsPage`, `HubNewsPage`, `HubProfilePage`, `HubAvatarStage`).
  - `src/components/admin/` — Admin sub-workspaces (`AdminUsersToolsPanel`, `AdminPlayerValuesPanel`, `AdminItemSpawnerDock`, `announcementStudio/`).
- **Authoritative Server (`server/`):**
  - `server.ts` — Express REST + WebSocket (`ws`) transport + Vite dev middleware on port `3000`.
  - `server/worldStore.ts` — Central store orchestration & default hydration (`hydrateAccountDefaults`, `hydrateWorldDefaults`).
  - `server/domains/*Service.ts` — Domain business logic (`adminService`, `announcementService`, `economyService`, `fishingService`, `metallurgyService`, `riftService`, `socialService`, `storageService`) consuming `WorldStoreServiceContext` (`storeContext.ts`).
  - `server/cache.ts` & `server/persistence.ts` — Caching and durable save flushing.
- **Persistence & Auth (`src/db/`, `src/lib/`, `src/middleware/`):**
  - PostgreSQL/Drizzle in `src/db/` (`schema.ts`, `users.ts`, `index.ts`).
  - Firebase client/admin & Firestore sync in `src/lib/` (`firebase.ts`, `firebase-admin.ts`, `firebaseSync.ts`, `announcementFirestoreSync.ts`).
  - Auth middleware in `src/middleware/auth.ts`.

## 2. TypeScript & Styling Conventions
- **Imports:** Top-level ESM imports with `.ts` extensions in server/shared modules (`allowImportingTsExtensions: true` in `tsconfig.json`).
- **Zero Circular Imports:** Leaf files (`catalogIds.ts`, `constants.ts`) NEVER import `catalog.ts`, renderers, or server modules.
- **Styling:** Tailwind CSS v4 (`@import "tailwindcss";` in `src/index.css`); avoid ad-hoc inline style sprawl or separate CSS files.
- **Test Selectors:** Always preserve existing `data-testid` attributes.
- **No Browser Popups:** Never use `window.alert`, `window.confirm`, or `window.open` (iFrame runtime constraint).
