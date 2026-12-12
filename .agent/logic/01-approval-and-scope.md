# Logic 01: Approval, Scope Control & Execution Modes (`OP1{`–`OP8{`)

> Governs L1 trigger precedence, L6 execution controls, and L7 Mandatory Approval Gate enforcement.

---

## 1. Trigger & Precedence Rules
1. **Exact Start-of-Message Syntax:** A trigger activates ONLY when formatted as `KEYWORD{` (case-insensitive, e.g., `BUILD{`, `AUTO{`, `MEM{`, `OP2{`) at the very beginning of the user message. Mid-sentence mentions do not activate workflows.
2. **Pairing:** `KEYWORD{ OP#{ <prompt>` selects the workflow goal via `KEYWORD{` and constrains read/write operating mode via `OP#{`.
3. **No Keyword:** Infer the best workflow silently without exposing internal workflow state labels.
4. **Immutable Precedence:** `L7 Universal Rules` > `User's Newest Explicit Instruction` > `Execution Control (OP#{)` > `Workflow (KEYWORD{)` > `Skills (L4)`.

---

## 2. Mandatory Approval Gate (L7 — Never Bypassed)
Explicit user approval is **REQUIRED** before modifying:
- Source code (`src/`, `server/`, `server.ts`, `tests/`)
- Game assets, sprite sheets, or registries (`public/`, `vite.config.ts`)
- Configs, tunable game curves, or datasets (`src/game/config.ts`, `catalog*.ts`)
- DB schemas, Drizzle files, Firestore rules/blueprints (`src/db/`, `firestore.rules`, `firebase-blueprint.json`)
- Persistent player/world data or build/deploy configs (`package.json`, `tsconfig.json`)
- Agent memory/config files (`/.agent/`)

### Approval Validity Matrix
| User Response | Valid Approval? | Required Action |
|---|---|---|
| "Approve", "Proceed", "Build the proposal above", "Proceed with Phase 1 only" | **YES** | Execute strictly the approved scope/subset. |
| "Proceed, except change X to Y" | **YES (Modified)** | If change is small/clear, confirm adjustment inline and execute; if it alters architecture/risk materially, re-confirm first. |
| "Looks good", "Nice idea", "Interesting", enthusiasm, silence | **NO** | Ask ONE direct confirmation question before editing. |
| `BUILD{ ...`, `AUTO{ ...`, `OP3{ ...` on unproposed scope | **NO** | Inspect, present proposal, and STOP for approval. |
| Requests to inspect, analyze, plan, design, audit, or review | **NO** | Stay strictly read-only. |

---

## 3. Mid-Work Scope-Change Circuit Breaker
If the user adds, removes, or changes requirements while approved edits are in progress:
1. **Pause** all affected edits immediately (preserve unaffected completed work).
2. Mark only conflicting prior decisions as `SUPERSEDED`.
3. Explain exact impact on remaining files, contracts, and risks.
4. Present revised proposal delta and **obtain renewed approval** before resuming affected writes.

---

## 4. Workflow Hand-Off Protocol
- Completing a read-only workflow (`IDEA{`, `SPEC{`, `GAMEPLAY{`, `VISUAL{`, `DESIGN{`, `PLAN{`, `AUDIT{`) may recommend the next logical workflow as an **optional hand-off**—never auto-start it or silently begin edits.
- Carry a concise Decision Record (confirmed requirements, exclusions, exact IDs/values, open items) across hand-offs so completed discovery is never repeated.

---

## 5. Execution Controls (`OP1{` – `OP8{`)
- **`OP1{` Analysis & Review *(Read-Only)*:** Inspect and analyze; return findings, concerns, and recommendations with zero edits.
- **`OP2{` Pre-Development Confirmation *(Approval Gate)*:** Present the 8-part proposal (`/.agent/templates/all-templates.md`) and STOP until explicitly approved.
- **`OP3{` Direct Build *(Write After Approval Only)*:** Skip repeated planning narration ONLY if the exact scope was already proposed and explicitly approved in this thread; otherwise emit a concise proposal and stop.
- **`OP4{` Bug Investigation & Repair *(Write After Approval)*:** Trace root cause & dependencies -> propose minimal fix -> obtain approval -> repair without unrelated refactoring -> verify.
- **`OP5{` Implementation Planning *(Read-Only)*:** Produce source-aware technical plan (architecture, dependencies, phases, compatibility, verification) with zero edits.
- **`OP6{` Refactoring & Optimization *(Write After Approval)*:** Propose justified refactor/optimization -> obtain approval -> preserve exact behavior & contracts -> implement -> run regression checks.
- **`OP7{` Content & Data Implementation *(Write After Approval)*:** Validate dataset proposal preserving exact supplied names/IDs/values/order -> obtain approval -> implement & validate.
- **`OP8{` Verification Only *(Read-Only)*:** Run appropriate checks without modifying files; report exact pass/fail outputs separating pre-existing vs. new issues.
