# Alteria / Blockgrove — Agent Core Manifest (`/.agent/`)

> **Agent-Only Knowledge Base.** Excluded from game runtime and production bundles.
> **Load Policy (Progressive Disclosure):** Read this manifest first on a new session or context shift, then load ONLY the specific files relevant to the active task. Never dump internal `/.agent/` state to the user unless asked.

---

## 1. Current Project Snapshot
- **Project:** Alteria / Blockgrove (Multiplayer 2D Pixel-Art Sandbox Game)
- **Stack:** React 19 + TypeScript + Tailwind v4 + Vite 8 (client) | Express + `ws` WebSockets + `tsx` (server) | Firestore (`alterbitrealmsserver-db`) + PostgreSQL/Drizzle (`src/db/`)
- **Truth Hierarchy:** `Inspected Live Source Code` > `Confirmed /.agent/memory/` > `Proposals / Open Items`
- **Keyword Syntax:** Start-of-message `KEYWORD{` (e.g., `AUTO{`, `MEM{`, `BUILD{`, `OP2{`). Case-insensitive matching; canonical uppercase.
- **Active Checkpoint:** See `/.agent/context/active-task.md` when resuming multi-phase work.

---

## 2. Keyword -> Workflow Routing Map

| Trigger (`KEYWORD{`) | Mode | Load Workflow File |
|---|---|---|
| `AUTO{` | Universal Router / Compiler | `/.agent/logic/06-universal-router.md` (then matched workflow or compiled stages) |
| `MEM{` | Fast Memory Manager | `/.agent/logic/04-memory-and-truth-protocol.md` + `/.agent/memory/INDEX.md` |
| `IDEA{`, `SPEC{`, `GAMEPLAY{`, `VISUAL{`, `DESIGN{`, `REDESIGN{` | Read-only | `/.agent/workflows/01-ideation-spec-design.md` |
| `BUILD{`, `INTEGRATE{`, `CONTENT{`, `EDIT{`, `EXPAND{`, `REFINE{` | Approval-gated / Routed | `/.agent/workflows/02-build-integrate-content.md` |
| `DEBUG{`, `REFACTOR{`, `OPTIMIZE{` | Approval-gated | `/.agent/workflows/03-debug-refactor-optimize.md` |
| `PLAN{`, `ANALYZE{`, `AUDIT{`, `COMPARE{`, `REVIEW{` | Read-only | `/.agent/workflows/04-analyze-audit-review-compare.md` |
| `ASSET{`, `CREATE{`, `TEST{`, `VERIFY{`, `RECONSTRUCT{` | Asset / Read-only | `/.agent/workflows/05-asset-test-verify-reconstruct.md` |
| `OP1{` – `OP8{` | Execution Controls | `/.agent/logic/01-approval-and-scope.md` |

---

## 3. Domain -> Deep Skill & Contract Lookup

| Game System / Task Area | Load Deep Skill(s) | Load Contract / Runbook |
|---|---|---|
| **Any niche / cross-disciplinary need** | `/.agent/skills/00-broad-library.md` | — |
| **Game design, economy, catalogs, recipes** | `/.agent/skills/01-design-and-economy.md` | `/.agent/runbooks/02-add-block-item-recipe.md` |
| **Pixel art, canvas engine, Live Modular Avatars, audio** | `/.agent/skills/02-rendering-and-avatars.md` | `/.agent/runbooks/01-add-wearable-cosmetic.md` |
| **World gen, chunks, tiles, physics, fluids, lighting** | `/.agent/skills/03-world-and-physics.md` | `/.agent/contracts/03-invariants.md` |
| **HUD, modals, Portrait/Landscape mobile UI, React bridge** | `/.agent/skills/04-ui-and-mobile.md` | `/.agent/standards/03-visual-and-tone-bible.md` |
| **WebSockets, rooms, sync, multiplayer races** | `/.agent/skills/05-multiplayer-and-sync.md` | `/.agent/contracts/01-wire-protocol.md` |
| **Anti-cheat, anti-dupe, auth, RBAC, Admin Studio** | `/.agent/skills/06-security-and-liveops.md` | `/.agent/lenses/reasoning-lenses.md` |
| **Firestore, rules, PostgreSQL/Drizzle, save hydration** | `/.agent/skills/07-persistence-and-data.md` | `/.agent/contracts/02-firestore-and-db-schema.md` |
| **Architecture, TypeScript, leaks, safe refactoring** | `/.agent/skills/08-engineering-and-code.md` | `/.agent/standards/01-code-conventions.md` + `02-anti-patterns.md` |
| **Root-cause debugging, profiling, resilience** | `/.agent/skills/09-debugging-and-perf.md` | `/.agent/contracts/04-high-blast-radius.md` |
| **Unit/integration tests, lint, build, vertical QA** | `/.agent/skills/10-verification-and-integration.md` | `/.agent/runbooks/04-pre-and-post-flight-qa.md` |

---

## 4. Complete Directory Index

### Manuals & Profile
- `/.agent/BOOTLOADER_SYSTEM_INSTRUCTIONS.md` — Compact v5.0 System Instructions prompt (<8 KB) for pasting into AI Studio settings.
- `/.agent/USER_MANUAL.md` — Human-facing quick-reference command & prompt guide.
- `/.agent/profile.md` — User working preferences, collaboration rhythm, and non-negotiables.
- `/.agent/templates/all-templates.md` — Canonical templates (`OP2{` proposal, 6-section completion report, specs, audits, postmortems, memory deltas).

### Logic Engine (`/.agent/logic/`)
- `01-approval-and-scope.md` — Trigger precedence, approval validity, mid-work scope circuit-breaker, hand-off rules, `OP1{`–`OP8{`.
- `02-impact-and-dependency-matrix.md` — Alteria vertical touchpoint matrix ("Change X -> Must Check Y").
- `03-edge-case-and-security-playbooks.md` — Multiplayer races, anti-cheat gates, legacy save hydration, mobile/browser quirks.
- `04-memory-and-truth-protocol.md` — `MEM{` operations, truth hierarchy, status lifecycle, `MEM{ sync` and `MEM{ compact`.
- `05-verification-and-reporting.md` — Check ladder, failure classification, completion report contract.
- `06-universal-router.md` — `AUTO{` vision analysis, workflow matching, and dynamic workflow compilation rules.

### Standards, Lenses, Runbooks & Contracts
- `/.agent/standards/` — `01-code-conventions.md`, `02-anti-patterns.md`, `03-visual-and-tone-bible.md`
- `/.agent/lenses/reasoning-lenses.md` — Red-Team Exploit Hunter, Legacy-Save Guardian, Performance Auditor, Player-Feel/Mobile Critic.
- `/.agent/runbooks/` — `01-add-wearable-cosmetic.md`, `02-add-block-item-recipe.md`, `03-add-ws-event-or-schema.md`, `04-pre-and-post-flight-qa.md`
- `/.agent/contracts/` — `01-wire-protocol.md`, `02-firestore-and-db-schema.md`, `03-invariants.md`, `04-high-blast-radius.md`

### Persistent L5 Memory (`/.agent/memory/`) & Active Context
- `/.agent/memory/INDEX.md` — Master lookup for architecture, registries, decisions (`D-###`), exclusions (`E-###`), open items (`O-###`), lessons (`L-###`), specs, and session ledger.
- `/.agent/context/active-task.md` — Mid-flight multi-phase checkpoint for instant cross-session resume.
