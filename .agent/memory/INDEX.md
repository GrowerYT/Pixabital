# L5 Project Memory Index (`/.agent/memory/INDEX.md`)

> `Last-Verified: 2026-12-04` | **Truth Rule:** Inspected live source code ALWAYS overrides stale notes. Manage quickly via `MEM{` (`/.agent/logic/04-memory-and-truth-protocol.md`).

---

## 1. Core Memory Files
| File | ID Prefix | Purpose | Edit Frequency |
|---|---|---|---|
| `architecture.md` | — | Verified client, server, DB, Firestore & build topology | On architectural changes (`MEM{ sync`) |
| `registries.md` | — | Canonical `ITEM_IDS` ranges, wearable slots, scenery themes, test suites | On content/catalog changes (`MEM{ sync`) |
| `decisions.md` | `D-###` | Numbered confirmed decisions (`CONFIRMED` / `SUPERSEDED`) | Frequent (`MEM{ add` / `edit`) |
| `exclusions.md` | `E-###` | Locked boundaries, "do not touch" & rejected ideas (`LOCKED` / `LIFTED`) | Frequent (`MEM{ add` / `remove`) |
| `open-items.md` | `O-###` | Unresolved questions, assumptions, known bugs & tech debt | Frequent (`MEM{ add` / `edit`) |
| `lessons.md` | `L-###` | Past bug root causes & permanent guardrails (`ACTIVE` / `OBSOLETE`) | After subtle bugs/audits |
| `session-ledger.md` | — | Rolling chronological log of completed work & verification status | After completed tasks (`MEM{ compact`) |

## 2. Per-System Living Specs (`/.agent/memory/specs/`)
- `specs/avatars-and-wearables.md` — Live Modular Character Avatars, wearable slots, rig layers, HD wing sheets, and Wardrobe compartments.
- `specs/world-and-persistence.md` — 100×60 worlds, RLE layers, fluids, locks, Firestore (`alterbitrealmsserver-db`), PostgreSQL/Drizzle, and hydration defaults.

## 3. Active Mid-Flight Checkpoint
- `/.agent/context/active-task.md` — Current multi-phase task state & resume anchor.
