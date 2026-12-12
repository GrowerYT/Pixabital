# Deep Skill 07: Persistence, Firestore, PostgreSQL & Save Compatibility

> Covers Skills 21–23: Firestore Modeling/Rules/Quotas, Save Versioning & Legacy Migrations, Caching & State Recovery.

---

## 1. Dual Persistence Architecture in Alteria
Alteria maintains coordinated persistence across:
- **Firestore (`alterbitrealmsserver-db`):** Defined in `firebase-blueprint.json` and enforced by `firestore.rules`, synced via `src/lib/firebaseSync.ts`, `src/lib/announcementFirestoreSync.ts`, and `src/lib/firebase-admin.ts`.
  - Collections: `/users/{uid}/public/{docId}` (non-PII), `/users/{uid}/private/{docId}` (PII + wallet/inventory), `/worlds/{worldId}`, `/worlds/{worldId}/presence/{uid}`, `/admins/{uid}`, `/fishing_leaderboard/{playerId}`, `/announcements/{announcementId}`.
  - **CRITICAL:** Always load the platform `firebase-integration-rpc` skill before modifying Firestore schemas, SDK setup, or `firestore.rules`.
- **PostgreSQL / Drizzle (`src/db/`):** `schema.ts`, `users.ts`, `index.ts`, `drizzle.config.ts`.
- **Authoritative Server Cache & Flush (`server/cache.ts`, `server/persistence.ts`, `server/worldStore.ts`):** Hot worlds and player states live in memory and flush dirty deltas on coalesced timers/checkpoints to avoid burning Firestore write quotas on every single block hit.

## 2. Backward-Compatible Save Hydration (Zero Migration Crashes)
- Existing player accounts and worlds exist across older save shapes.
- Whenever adding a new field to `PlayerAccount`, `PublicPlayerProfile`, `AdminPlayerProfile`, or `WorldState`:
  1. Mark it optional or provide safe defaults in `src/game/network.ts`.
  2. Hydrate explicit fallback defaults inside `hydrateAccountDefaults()` and `hydrateWorldDefaults()` in `server/worldStore.ts`.
  3. Map any retired/renamed item IDs in `src/game/catalogRecipes.ts` so legacy inventories auto-heal on load.

## 3. Quota, Transaction & Cleanup Hygiene
- Debounce/batch high-frequency tile edits and presence heartbeats—never write a Firestore doc on every animation frame or individual movement packet.
- Keep public collections strictly PII-free (never store emails or private tokens in `/users/{uid}/public/` or `/fishing_leaderboard/`).
- Never leave synthetic test accounts or temporary test worlds in local storage, disk, SQL, or Firestore (`purgeAllTestingAccountsAndWorlds()`).
