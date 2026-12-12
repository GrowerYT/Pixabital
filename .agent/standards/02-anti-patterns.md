# Standards 02: Alteria Anti-Patterns ("Never Do This")

> Hard engineering guardrails derived from Alteria's architecture and production constraints.

---

1. **NEVER re-bloat core hubs:** Do not dump new backdrops into `src/game/engine.ts`, new inline service logic into `server/worldStore.ts`, or new store/recipe blocks directly into `src/game/catalog.ts` when a dedicated domain module exists (`engineBackdrops.ts`, `engineDecor.ts`, `server/domains/*Service.ts`, `catalogRecipes.ts`, `catalogStore.ts`).
2. **NEVER push per-frame canvas state into React `useState`:** Keep 60 FPS movement/particles/camera inside imperative engine refs; publish only throttled, value-changed HUD snapshots (`topHudReactiveValues.ts`).
3. **NEVER trust client gameplay payloads:** Never accept client-computed rewards, item drops, currency totals, reach bypasses, recipe outputs, cooldown skips, or client-claimed `role: 'admin'`.
4. **NEVER break legacy player or world saves:** Adding a field to `PlayerAccount` or `WorldState` without explicit fallback defaults in `hydrateAccountDefaults()` / `hydrateWorldDefaults()` is forbidden.
5. **NEVER reuse or renumber shipped numeric `ITEM_IDS`:** Existing player inventories and RLE world grids store raw numeric IDs; use `catalogRecipes.ts` retired-ID migration maps instead.
6. **NEVER forget `vite.config.ts` sprite registration:** Unreferenced files in `public/assets/aistudio/` are automatically pruned from `dist/` during production builds unless referenced in `src/` or listed in `ACTIVE_AISTUDIO_SPRITES`.
7. **NEVER write to Firestore on every tick or animation frame:** Always batch/coalesce writes and respect `firestore.rules` field whitelists (`hasOnly(...)`) and size caps.
8. **NEVER render blurry upscaled pixel art:** Always keep `imageSmoothingEnabled = false` and integer-snapped coordinates.
9. **NEVER build Portrait-only or Desktop-only modals:** Long vertically scrolling modals break Landscape mobile play—use compartmentalized tabs/sub-views cleanly across both orientations.
10. **NEVER disrupt live sessions or leave test residue:** Automated verification must never kick active players or leave synthetic test accounts/worlds in local storage, disk, SQL, or Firestore (`purgeAllTestingAccountsAndWorlds()`).
11. **NEVER ship internal telemetry/debug chrome in player UI:** Keep diagnostic logs strictly server-side or in test output.
12. **NEVER mix unrelated refactoring into bug fixes or scoped features:** Keep diffs localized and reviewable.
