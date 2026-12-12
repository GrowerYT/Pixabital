# Contract 04: High-Blast-Radius Hub Map (`/.agent/contracts/04-high-blast-radius.md`)

> `Last-Verified: 2026-12-04` | **Touch these files with surgical care and always check listed downstream consumers.**

---

| High-Blast-Radius File | Role | What Breaks If Edited Carelessly | Required Checks |
|---|---|---|---|
| `src/game/catalogIds.ts` | Leaf IDs & core item/slot union types | Existing player inventories, saved world RLE tile grids, circular imports across client & server | `lint`, `npm run test:fast`, `tileRegistry.test.ts` |
| `src/game/constants.ts` | World size, tile size, player collision bands, inventory limits | Physics/collision parity, world gen, Firestore presence bounds, upgrade math | `lint`, `world.test.ts`, `inventoryCompartments.test.ts` |
| `src/game/network.ts` | Shared client/server DTOs & WS message unions (`1615` lines) | Client/server wire desync, Admin profiles, Exchange, Fishing, World snapshots | `lint`, `build`, `tests/ws-hardening.test.ts`, `tests/live-connectivity.test.ts` |
| `src/game/engine.ts` | Main 2D Canvas game loop & input orchestrator | 60 FPS mobile frame rate, camera/chunk cache, avatar rendering, input routing | `lint`, `build`, visual & mobile orientation verification |
| `src/game/playerSpriteHD.ts` | Base HD modular character rig & wing sheet renderer | In-world players, `HubAvatarStage`, `WardrobeWornSetView`, `ProfileDrawerModal`, `MannequinModal` | `lint`, `build`, `wearableHandItemArt.test.ts`, `tests/vaultbox-portal-wings.test.ts` |
| `server/worldStore.ts` | Authoritative state orchestrator & legacy save hydration | Every server domain, player/world save loading, memory leaks, race conditions | `lint`, `tests/ws-hardening.test.ts`, `npm run test:integration` |
| `server.ts` | Express REST API + WS transport + session lifecycle (`2681` lines) | Auth, live WS connections, AFK/reconnect timers, production static serving | `lint`, `tests/live-connectivity.test.ts`, `tests/ws-hardening.test.ts` |
| `firestore.rules` & `firebase-blueprint.json` | Cloud Firestore access control & strict field whitelists | Silent `PERMISSION_DENIED` on profile, account, world, presence, leaderboard, or announcements | Firebase skill rules audit + explicit deployment approval |
| `vite.config.ts` | Build bundler & `alteria-sprite-asset-pipeline` pruning | Production sprite loss (if `ACTIVE_AISTUDIO_SPRITES` breaks), broken ETag/caching | `compile_applet` (`vite build`) + inspect `dist/assets/sprite-manifest.json` |
| `src/contexts/GameActionsContext.tsx` | Central HUD gameplay action dispatcher | All HUD drawers, hotbar actions, modals, and mobile triggers | `lint`, `build`, HUD unit tests |
