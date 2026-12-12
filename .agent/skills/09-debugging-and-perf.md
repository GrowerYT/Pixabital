# Deep Skill 09: Root-Cause Debugging, Performance Profiling & Resilience

> Covers Skills 29–31: Systematic Root-Cause Debugging, Evidence-Based Optimization, Resilience & Clean Error Handling.

---

## 1. Systematic Root-Cause Debugging
1. Reproduce or trace the exact symptom cleanly (client vs. wire vs. server vs. persistence).
2. Check `/.agent/memory/lessons.md` first to see if a similar failure pattern has occurred before.
3. Follow data mutations step-by-step until the exact invariant breaks—never mask symptoms with silent `try/catch` fallbacks or arbitrary `setTimeout` hacks.
4. Check `/.agent/contracts/04-high-blast-radius.md` before patching shared hubs (`engine.ts`, `worldStore.ts`, `network.ts`, `catalog.ts`, `playerSpriteHD.ts`).
5. Add or update a targeted deterministic unit/integration test locking the fix against regression.

## 2. Evidence-Based Performance Engineering
Measure or verify bottleneck sources before touching hot paths:
- **Client 60 FPS Budget:** Check draw calls, chunk cache invalidation frequency (`engineChunkCache.ts`), particle allocation churn (`enginePool.ts`), HD sprite scaling, and accidental React re-renders (`topHudReactiveValues.ts`).
- **Server & Network Budget:** Check broadcast fan-out (ensure room-scoped), RLE/delta sizes, fluid/world tick cost, and Firestore/SQL flush batching (`server/cache.ts`, `server/persistence.ts`).
- **Bundle & Asset Budget:** Verify `vite.config.ts` `alteria-sprite-asset-pipeline` prunes unreferenced archival dumps while keeping active sprites minified and immutably cached.

## 3. Resilience & Player-Facing Error Hygiene
- Handle transient network drops (`HubPrepRecoveryDialog.tsx`, `AuthCinematicTransition.tsx`, `WorldShutterTransition.tsx`) and failed sprite loads gracefully without freezing gameplay or losing unsaved actions.
- Keep diagnostics in structured server logs—never render raw stack traces, telemetry banners, or debug status pills in the player UI.
