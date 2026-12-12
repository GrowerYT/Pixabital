# Deep Skill 03: World Simulation, Chunks, Physics, Fluids & Environment

> Covers Skills 9–11: World Generation & Chunks, 2D Physics & Collision, Lighting/Fluids/World Ticks.

---

## 1. Alteria World Structure & RLE Encoding
- Worlds are persistent **100×60** tilemaps (`WorldSnapshot` in `firebase-blueprint.json`) with foreground (`fgRle`), background (`bgRle`), fluid type (`fluidTypeRle`: `0=air, 1=water, 2=acid`), and fluid depth (`fluidLevelRle`: `0..4`).
- World generation lives in `src/game/worldGen.ts` (tested via `src/game/world.test.ts`).
- Always mark affected chunks dirty in `src/game/engineChunkCache.ts` whenever foreground tiles, background walls, crops, or fluids change—never invalidate the entire world unnecessarily.

## 2. Physics, Collision & Movement Parity
- Core 2D physics live in `src/game/physics.ts`.
- Use fixed/clamped delta steps so tab-switching or frame-rate spikes never cause tunneling through solid blocks or spawn portals.
- Keep client movement bounds, jump/wing flight modifiers, liquid drag, and interaction reach consistent with server-side validation so legitimate players never get rubber-banded while spoofed reach/teleports are rejected.

## 3. Fluids, Crops, Rifts & World Ticks
- **Fluids (`src/game/fluids.ts`):** Bound cellular fluid updates per tick so cascading water/acid cannot stall server ticks or flood network deltas.
- **Crops & Trees (`src/game/crops.test.ts`, `tests/tree-growth.test.ts`, `tests/crops-worldxp-stands.test.ts`):** Store deterministic timestamps (`plantedAt` / growth stage timers) rather than mutating every tile on every tick—compute maturity cleanly on demand and on harvest.
- **Rifts (`src/game/rifts.ts`, `server/domains/riftService.ts`):** Enforce server-authoritative entry requirements, timers, and loot rolls cleanly.
- **Share Locks & World Ownership (`src/game/shareLocks.ts`):** Always check World Lock ownership, Share Lock access lists, and public build flags before allowing tile placement, breaking, fluid dumping, or machine edits.
