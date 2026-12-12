# Deep Skill 05: Server-Authoritative Multiplayer, Sync & Concurrency

> Covers Skills 15–17: Authoritative Netcode, Sync & Bandwidth Optimization, Concurrency & Race-Condition Defense.

---

## 1. Authoritative Server Architecture
- `server.ts` mounts Express + Vite dev middleware + WebSocket (`ws`) server on **port 3000**.
- Core world/account runtime state is managed by `server/worldStore.ts` + `server/cache.ts` + `server/persistence.ts`, with domain mechanics cleanly modularized in `server/domains/`:
  - `adminService.ts` | `announcementService.ts` | `economyService.ts` | `fishingService.ts`
  - `metallurgyService.ts` | `riftService.ts` | `socialService.ts` | `storageService.ts` | `storeContext.ts`
- **Rule:** Add new server mechanics into the matching `server/domains/*Service.ts` using `WorldStoreServiceContext` (`storeContext.ts`)—never pile inline logic into `server/worldStore.ts`.

## 2. Wire Contracts & Sync Discipline
- Keep shared client/server types and message payloads strictly aligned in `src/game/network.ts`.
- Broadcast world tile edits, player presence, and drops **only to sockets currently occupying the same world** (room-scoped interest management).
- Use compact deltas during active play; send full RLE snapshots (`fgRle`, `bgRle`, `fluidTypeRle`, `fluidLevelRle`) only on world entry or explicit resync.
- Handle transitions cleanly using `src/game/authTransitionController.ts` and `src/game/worldTransitionController.ts` so stale packets from a previous world are ignored after warping.

## 3. Concurrency, Race Conditions & Disconnect Resilience
- Serialize mutations to the same world tile, dropped item, VaultBox/storage stack, machine slot, or Global Exchange listing inside single-threaded server memory before persisting.
- Guard against:
  - Two players breaking/claiming the same block or drop in the same tick
  - Double-spend on simultaneous store purchase / trade / Bytomerge / Exchange buy
  - Disconnect mid-trade, mid-fishing, or mid-rift (ensure unclaimed rewards route cleanly to safe storage like `unclaimedWl` and temporary locks release automatically).
- Validate every WebSocket message against `tests/ws-hardening.test.ts` patterns (malformed JSON, unknown opcodes, out-of-range coordinates, invalid quantities, unauthenticated mutations).
