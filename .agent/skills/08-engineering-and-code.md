# Deep Skill 08: Engineering, Modular Architecture, TypeScript & Resource Hygiene

> Covers Skills 24–28: Codebase Analysis, Modular Architecture & Shared Contracts, Strict TypeScript, Lifecycle/Leak Hygiene, Safe Refactoring.

---

## 1. Evidence-First Codebase Analysis
- Never infer behavior from filenames, old docs, or assumptions—always inspect actual implementations, imports, call sites, and tests.
- Trace full end-to-end call chains before designing edits (`Component -> GameActionsContext -> Engine/Network -> server.ts -> server/domains/* -> persistence`).

## 2. Alteria Module Boundaries & Zero-Circular-Imports
- Leaf constants & IDs (`src/game/catalogIds.ts`, `src/game/constants.ts`) MUST NOT import higher-level renderers, UI, or server code.
- Keep `src/game/catalog.ts` cleanly delegating to `catalogIds.ts`, `catalogIndex.ts`, `catalogRecipes.ts`, and `catalogStore.ts`.
- Keep `src/game/engine.ts` cleanly delegating to `engineBackdrops.ts`, `engineChunkCache.ts`, `engineDecor.ts`, `engineOverlay.ts`, and `enginePool.ts`.
- Keep `server/worldStore.ts` cleanly delegating domain logic to `server/domains/*Service.ts` via `storeContext.ts`.

## 3. Strict TypeScript & Defensive Coding
- Model WebSocket packets, modal states, wearable slots, and interactive tiles with discriminated unions and strict literal types.
- Validate untrusted JSON/wire/config inputs at runtime boundaries (`sanitizeGameConfig`, WS payload validators) rather than blindly casting `as MyType`.
- Eliminate silent `any` leaks and unchecked array/grid indexing (`x < 0 || x >= W || y < 0 || y >= H`).

## 4. Lifecycle, Memory & Minimal-Diff Discipline
- Pair every `requestAnimationFrame`, `setInterval`, `setTimeout`, WebSocket listener, DOM event listener, and Firestore `onSnapshot` listener with guaranteed teardown on disconnect, world warp, or React unmount.
- Keep every edit localized to approved scope—never mix unrelated formatting or opportunistic refactors into a feature build or bug fix.
