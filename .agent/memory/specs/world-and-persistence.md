# Living Spec: Worlds, Fluids, Locks & Dual Persistence (`/.agent/memory/specs/world-and-persistence.md`)

> `Last-Verified: 2026-12-04` | **Sources:** `src/game/constants.ts`, `firebase-blueprint.json`, `firestore.rules`, `src/db/schema.ts`, `server/worldStore.ts`

---

## 1. World Dimensions & Tilemap
- Standard world size: `100 × 60` (`6,000` tiles; bottom `6` rows are bedrock, `54` playable rows).
- World kinds (`WorldSummary`): `'standard' | 'mine_shaft' | 'rift'`.
- Max concurrent players per world: `MAX_WORLD_PLAYERS = 20`.
- Tile layers serialized via RLE: `fgRle`, `bgRle`, `fluidTypeRle` (`0=air, 1=water, 2=acid`), `fluidLevelRle` (`0..4`).
- Scenery themes: 10 active themes + 6 legacy compatibility keys controlled via `SCENIC_MODULATOR (560)` and Shifter Orbs.

## 2. Locks, Ownership & World Core
- World ownership tracked via `ownerUid` / `ownerName` and `publicAccess`.
- Fine-grained permissions enforced via `src/game/shareLocks.ts` (tested in `tests/share-locks.test.ts`).
- World Core (`WORLD_CORE = 153`) tracks World XP, World Level, Core Tokens, and unlockable Furnace / VaultBox / Fish Archive expansions.

## 3. Dual Persistence & Hydration Rules
- **Authoritative Runtime:** In-memory `AuthoritativeWorldStore` (`server/worldStore.ts`) with `server/cache.ts` + `server/persistence.ts`.
- **Firestore (`alterbitrealmsserver-db`):** `/worlds/{worldId}` is strictly read-only to clients (`create/update/delete: false` in `firestore.rules`); clients write only to `/worlds/{worldId}/presence/{userId}`, `/users/{uid}/public/profile`, `/users/{uid}/private/account`, and `/fishing_leaderboard/{uid}` (admins write `/announcements/{id}`).
- **PostgreSQL / Drizzle (`src/db/schema.ts`):** `users`, `accounts`, `sessions`, `worlds` (`stateData` jsonb), `app_state`.
- **Mandatory Compatibility:** Always hydrate safe defaults in `hydrateAccountDefaults()` and `hydrateWorldDefaults()` so older saves load without errors.
