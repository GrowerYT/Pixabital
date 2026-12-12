# Contract 02: Firestore & PostgreSQL Persistence Schema (`/.agent/contracts/02-firestore-and-db-schema.md`)

> `Last-Verified: 2026-12-04` | **Sources:** `firebase-blueprint.json`, `firestore.rules`, `src/db/schema.ts`
> **Reminder:** Always load the platform `firebase-integration-rpc` skill before modifying Firestore schemas, SDK setup, or `firestore.rules`.

---

## 1. Firestore Database (`alterbitrealmsserver-db`)
Global default-deny (`allow read, write: if false;`) is active at root. Admin check in `firestore.rules`: document exists in `/admins/{uid}` OR verified email `puncisters@gmail.com`.

| Collection Path | Schema Entity | Access & Key Rules (`firestore.rules`) |
|---|---|---|
| `/test/connection` | Health check | `get` allowed for `docId == 'connection'`. |
| `/admins/{userId}` | `AdminRole` | `get` for owner/admin only; `list/create/update/delete` denied to clients. |
| `/users/{userId}/public/profile` | `UserPublicProfile` | Non-PII (`uid`, `playerName`, `level`, `role`, `currentWorld`, `updatedAt`). Role escalation blocked unless `isAdmin()`. `delete: false`. |
| `/users/{userId}/private/account` | `UserPrivateAccount` | PII-isolated (`email`, `gems`, `xp`, `level`, `favoriteWorlds`, `recentWorlds`, `inventory`, `equipped`, `stats`, `unclaimedWl`, `activeBuffs`, `createdAt`, `updatedAt`). Strict `hasOnly(...)` whitelist + bounds (`gems <= 1e8`, `inventory <= 200`, `unclaimedWl <= 1e6`, `activeBuffs <= 10`). `delete: false`. |
| `/worlds/{worldId}` | `WorldSnapshot` | **Server-authoritative read-only mirror for clients** (`create/update/delete: false` in client rules!). Holds `fgRle`, `bgRle`, `fluidTypeRle`, `fluidLevelRle` (each `<= 120,000` chars), `spawnX` (`0..99`), `spawnY` (`0..149`), `revision`, `ownerUid`, `publicAccess`. |
| `/worlds/{worldId}/presence/{userId}` | `WorldPresence` | Verified owner writes presence only if parent `/worlds/{worldId}` exists. `x: 0..4800`, `y: 0..7200`, `online: bool`. |
| `/fishing_leaderboard/{playerId}` | `FishingLeaderboardEntry` | Public PII-free (`publicVisible == true`). Owner or admin writes; `delete: false`. |
| `/announcements/{announcementId}` | `GameAnnouncement` | Public reads when `publicVisible == true` (`status == 'published'`); **Admin-only** create/update/delete. `bannerImageUrl <= 450,000` chars, `body <= 2400`. |

---

## 2. PostgreSQL / Drizzle Schema (`src/db/schema.ts`)
- **`users`:** `id` (serial PK), `uid` (unique), `email`, `username`, `role` (`'player'`), `gems`, `xp`, `level`, `profileData` (`jsonb`), `createdAt`, `updatedAt`.
- **`accounts`:** `accountId` (PK), `email`, `username`, `usernameLower` (unique), `passwordHash`, `role`, `createdAt`.
- **`sessions`:** `token` (PK), `accountId`, `createdAt`.
- **`worlds`:** `id` (serial PK), `name` (unique), `ownerUid` (FK -> `users.uid`), `ownerName`, `revision`, `width` (`100`), `height` (`60`), `worldKind` (`'standard'`), `stateData` (`jsonb`), `createdAt`, `updatedAt`.
- **`app_state`:** `key` (PK), `value` (`jsonb`), `updatedAt`.

---

## 3. Hydration & Compatibility Guarantees
- `server/worldStore.ts` (`hydrateAccountDefaults` / `hydrateWorldDefaults`) MUST default every newly added field safely for older JSON, SQL (`jsonb`), and Firestore records.
- Any new Firestore field added to `/users/*/private/account`, `/users/*/public/profile`, `/worlds/*`, or `/announcements/*` MUST also be added to `hasOnly([...])` and `affectedKeys().hasOnly([...])` in `firestore.rules` AND `firebase-blueprint.json` or writes will fail silently with `PERMISSION_DENIED`.
