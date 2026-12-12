# Runbook 03: Adding a WebSocket Event, API Route, or Persistent Field

> Complete zero-miss checklist for network contracts, server domains, Firestore rules, and PostgreSQL/Drizzle persistence.

---

1. **Declare Shared Types First (`src/game/network.ts`):**
   - Add new client message to `ClientMessagePayload` and server response/broadcast to `ServerMessage`.
   - Add optional/defaulted fields to `PlayerAccount`, `PublicPlayerProfile`, `AdminPlayerProfile`, or `WorldState`.
2. **Implement Server Authority (`server.ts` & `server/domains/*Service.ts`):**
   - Put domain logic inside the appropriate `server/domains/*Service.ts` via `WorldStoreServiceContext` (`storeContext.ts`)—keep `server.ts` as transport/auth routing.
   - Enforce auth check, admin RBAC (if privileged), coordinate/range/quantity bounds, lock checks (`shareLocks.ts`), and atomic state mutations.
3. **Backward-Compatible Hydration (`server/worldStore.ts`):**
   - Add explicit safe defaults in `hydrateAccountDefaults()` and/or `hydrateWorldDefaults()` so existing JSON, SQL, and Firestore saves never fail on missing fields.
4. **Update Persistence Schemas & Rules (if persisted):**
   - **Firestore:** Load the platform `firebase-integration-rpc` skill first! Update `firebase-blueprint.json`, `firestore.rules` (including `hasOnly([...])` & `affectedKeys().hasOnly([...])` whitelists!), and `src/lib/firebaseSync.ts` / `announcementFirestoreSync.ts`.
   - **PostgreSQL/Drizzle:** Update `src/db/schema.ts` and `src/db/users.ts` (note: `profileData` and `stateData` are `jsonb` columns for flexible payload storage).
5. **Admin & Client Wiring:**
   - Wire client handlers in `src/game/engine.ts` / `src/contexts/GameActionsContext.tsx` and relevant HUD/Hub/Admin components.
   - Expose new player fields in `server/domains/adminService.ts` and `src/components/admin/AdminUsersToolsPanel.tsx` / `AdminPlayerValuesPanel.tsx`.
6. **Verify:**
   - Run `tsx --test tests/ws-hardening.test.ts tests/live-connectivity.test.ts` (plus affected domain tests), `lint_applet`, and `compile_applet`.
   - Ensure zero test accounts or temporary worlds remain (`purgeAllTestingAccountsAndWorlds()`).
