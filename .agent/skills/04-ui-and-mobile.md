# Deep Skill 04: UI/UX, Mobile-First Ergonomics & React-Engine Bridge

> Covers Skills 12–14: Game UI/UX & HUD Architecture, Mobile Portrait/Landscape Controls, React-to-Canvas Isolation.

---

## 1. Mobile-First Portrait & Landscape Design
- Every HUD modal, drawer, Hub page, and Admin panel MUST work cleanly in **both Portrait and Landscape** mobile orientations (`src/game/orientation.ts`, `orientation.test.ts`) as well as desktop viewports.
- Use **compartmentalized sub-views / tabs** (e.g., Backpack vs. Wardrobe compartments in `src/components/hud/inventoryCompartments.ts`) rather than long vertically scrolling walls.
- Maintain comfortable touch targets, safe-area insets (notches/home bars), and clear visual separation between movement controls, hotbar (`InventoryHotbarDock.tsx`), and world tap/break inputs.

## 2. Alteria UI Modularity & Action Routing
- Route HUD gameplay actions through `src/contexts/GameActionsContext.tsx` instead of prop-drilling callbacks through dozens of components.
- Place HUD modals/drawers under `src/components/hud/` (36+ modular components), Hub pages under `src/components/hub/`, and Admin sub-workspaces under `src/components/admin/`.
- Reuse shared window/chrome primitives (`AlteriaWindow.tsx`, `WindowCloseButton.tsx`, `AdminOverlayPrimitives.tsx`, `overlayStack.ts`) so z-index stacking and dismissal stay predictable.
- Always preserve existing `data-testid` attributes for browser/integration tests (`tests/admin-tools-browser.test.ts`).

## 3. React-to-Canvas Performance Bridge (Critical)
- **NEVER push per-frame (`requestAnimationFrame`) engine state into React `useState`.**
- Keep high-frequency animation/physics/camera state inside `src/game/engine.ts` refs/instances; emit only **coalesced, value-changed snapshots** (`src/components/hud/topHudReactiveValues.ts`) to React HUD components.
- Memoize context providers and heavy sub-panels; keep `HudLazyFallback.tsx` smooth when lazy-loading drawers/modals.
- Keep player UI completely free of internal debug logs, telemetry counters, or system diagnostics.
