# Deep Skill 06: Security, Anti-Cheat, Anti-Dupe & Live-Ops Moderation

> Covers Skills 18–20: Anti-Cheat & Anti-Dupe, Auth/RBAC & Admin Tooling, Web & Boundary Security.

---

## 1. Anti-Cheat & Economy Conservation
- Enforce strict server-side validation on EVERY gameplay mutation:
  - Tile coordinates inside `0..99` × `0..59`, player within legal reach, lock/access permission verified (`shareLocks.ts`).
  - Numeric quantities must be finite positive safe integers (`Number.isSafeInteger(n) && n > 0 && n <= MAX_STACK`). Never accept negative, float, `NaN`, or `Infinity` inputs.
  - Recipes, drop tables, loot weights, and sell prices computed exclusively from server-side catalog/config—never trust client-sent rewards.
- Assert conservation invariants on every transfer (player <-> storage/VaultBox, player <-> Global Exchange, player <-> player trade): total items before == total items after, even if one client disconnects mid-operation.

## 2. Auth, RBAC & Admin Oversight
- Verify authentication server-side via `src/middleware/auth.ts` and Firebase Admin (`src/lib/firebase-admin.ts`), checking admin privileges against trusted server/Firestore `admins` records—never trusting client-sent `role: 'admin'`.
- Keep all Admin actions centralized in `server/domains/adminService.ts` (`buildAdminPlayerProfile`, `handleAdminActionService`) and UI workspaces under `src/components/admin/` (`AdminUsersToolsPanel.tsx`, `AdminPlayerValuesPanel.tsx`, `AdminItemSpawnerDock.tsx`, `AdminWorldsBrowser.tsx`, `AnnouncementStudioModal.tsx`, `AdminTextureStudio.tsx`).
- Whenever adding a new currency, mastery, or stat, expose it cleanly in Admin oversight tools so live-ops support never needs raw database surgery.

## 3. Web, Input & Secret Hygiene
- Sanitize and length-bound all player-authored strings (display names, world names matching `^[a-zA-Z0-9_\-]+$`, chat, guestbook, signs, announcements, custom banner URLs).
- Reject unsafe URL schemes (`javascript:`, `data:text/html`) on any custom banner/link fields.
- Keep private keys and DB secrets strictly in server-side `process.env`—never expose them in `VITE_*` variables or client bundles.
- Use React's safe JSX text binding instead of `dangerouslySetInnerHTML`.
