# Confirmed Decisions Log (`/.agent/memory/decisions.md`)

> Atomic ID-addressable decisions (`D-###`). Manage cleanly via `MEM{`.
> Statuses: `CONFIRMED` | `SUPERSEDED by D-###`

---

- **[D-001]** `CONFIRMED` | *Agent Architecture* — Agent-only brain (workflows, skills, logic, contracts, lenses, runbooks, memory) lives in `/.agent/`, isolated from game runtime/builds, paired with a compact v5.0 Bootloader System Instructions prompt (`/.agent/BOOTLOADER_SYSTEM_INSTRUCTIONS.md`) well under the 24 KB limit. *(Ref: `/.agent/MANIFEST.md`)*
- **[D-002]** `CONFIRMED` | *Keyword Syntax* — All workflow and execution control triggers use start-of-message `KEYWORD{` syntax (e.g., `AUTO{`, `MEM{`, `BUILD{`, `OP2{`, case-insensitive) without requiring a closing brace. *(Ref: `/.agent/logic/01-approval-and-scope.md`)*
- **[D-003]** `CONFIRMED` | *Universal Router* — `AUTO{` analyzes the connected user prompt & vision, automatically routes to the best-fit primary workflow OR compiles a custom ordered workflow on the spot, while strictly enforcing the L7 Mandatory Approval Gate before writes. *(Ref: `/.agent/logic/06-universal-router.md`)*
- **[D-004]** `CONFIRMED` | *Memory Ergonomics* — `MEM{` provides fast read-only memory lookup and compact 2–4 line diff confirmation for adding, editing, superseding, removing, syncing (`MEM{ sync`), or compacting (`MEM{ compact`) memory entries. *(Ref: `/.agent/logic/04-memory-and-truth-protocol.md`)*
- **[D-005]** `CONFIRMED` | *Dual-Layer Skills* — `/.agent/skills/` pairs a wide-variety 125+ quick-reference skill file (`00-broad-library.md`) with 10 deep Alteria-calibrated engineering & game-dev playbooks (`01`..`10`). *(Ref: `/.agent/skills/00-broad-library.md`)*
- **[D-006]** `CONFIRMED` | *Modular Server Domains* — Server mechanics belong in `server/domains/*Service.ts` using `WorldStoreServiceContext` (`storeContext.ts`) rather than inline inside `server/worldStore.ts`. *(Ref: `docs/SYSTEM_INSTRUCTIONS.md`, `server/domains/`)*
- **[D-007]** `CONFIRMED` | *Mobile-First UI* — All HUD, Hub, and Admin panels must support both Portrait and Landscape orientations using compartmentalized sub-views rather than long vertical scrolling. *(Ref: `docs/SYSTEM_INSTRUCTIONS.md`)*
- **[D-008]** `CONFIRMED` | *Legacy Save Safety* — All new `PlayerAccount`, `PublicPlayerProfile`, `AdminPlayerProfile`, and `WorldState` fields must include safe defaults in `hydrateAccountDefaults()` / `hydrateWorldDefaults()`. *(Ref: `docs/SYSTEM_INSTRUCTIONS.md`, `server/worldStore.ts`)*
- **[D-009]** `CONFIRMED` | *Live Modular Character Avatar Parity* — Every wearable, aura, cape, and worn hand item must render consistently across the live world canvas and all UI avatar previews (`HubAvatarStage`, `WardrobeWornSetView`, `ProfileDrawerModal`, `MannequinModal`). *(Ref: `src/game/playerSpriteHD.ts`, `src/game/wearableHandItemArt.ts`)*
- **[D-010]** `CONFIRMED` | *User Manual* — Maintain a human-facing quick-reference command & prompt cheat sheet at `/.agent/USER_MANUAL.md`. *(Ref: `/.agent/USER_MANUAL.md`)*
