# Open Items, Assumptions, Known Issues & Tech Debt (`/.agent/memory/open-items.md`)

> Atomic ID-addressable tracker (`O-###`). Manage cleanly via `MEM{`.
> Statuses: `OPEN` | `ASSUMPTION` | `KNOWN_BUG` | `RESOLVED`

---

- **[O-001]** `OPEN` | *Security / Admin API* — In `server.ts:111-141`, `GET /api/admin/player-profile` and `GET /api/admin/users` check `if (caller && caller.role !== 'admin')`, which currently allows unauthenticated requests when no Bearer token (`!caller`) is supplied. Flagged for future `AUDIT{` / `DEBUG{` review (not modified during `/.agent/` setup). *(Ref: `server.ts:111-141`)*
- **[O-002]** `OPEN` | *Docs Drift* — `docs/SYSTEM_INSTRUCTIONS.md` contains three minor outdated references compared to live source: (1) `src/context/GameActionsContext.tsx` vs actual `src/contexts/GameActionsContext.tsx`; (2) `wearableSlot` `'shoes'` vs actual `'feet'` in `src/game/catalogIds.ts:19`; (3) `machineService.ts`/`worldService.ts` vs actual `server/domains/` modules (`metallurgyService`, `storageService`, `riftService`, `socialService`, `announcementService`, etc.). Left untouched per `[E-007]`. *(Ref: `docs/SYSTEM_INSTRUCTIONS.md`)*
- **[O-003]** `OPEN` | *User Custom Prompt* — Copy the v5.0 Bootloader XML block from `/.agent/BOOTLOADER_SYSTEM_INSTRUCTIONS.md` into your AI Studio Custom System Instructions settings to eliminate the 24 KB truncation and activate `KEYWORD{` syntax permanently. *(Ref: `/.agent/BOOTLOADER_SYSTEM_INSTRUCTIONS.md`)*
