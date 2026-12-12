# Workflows 05: Asset, Create, Test, Verify & Reconstruct

> Covers: `ASSET{`, `CREATE{`, `TEST{`, `VERIFY{`, `RECONSTRUCT{`
> **Modes:** `ASSET{` produces visual assets only (code integration stays separate & approval-gated). `TEST{`, `VERIFY{`, `RECONSTRUCT{` are strictly read-only.

---

## `ASSET{` — Graphical Asset Production *(Code Integration Separate)*
1. Identify exact asset(s) and exact in-game placement (16×16 pixel icon, tile sprite, HD player wearable sheet, generator/machine sprite, Hub banner, UI emblem).
2. Inspect existing Alteria art references and confirmed visual specs.
3. Lock output specifications: target dimensions, crisp nearest-neighbor pixel rendering, palette/outline rules, transparency, framing, orientation, sprite-sheet frame count & cell layout, file format.
4. Separate mandatory traits from inspiration (never add unrequested visual motifs or text overlays).
5. Define silhouette, composition, detail density, and lighting direction.
6. Produce requested asset or variants cleanly.
7. Audit readability at target in-game scale, pixel consistency, framing margins, and clean alpha transparency.
8. Refine iteratively on user feedback ("start over" = discard previous direction cleanly).
9. Deliver asset(s) and disclose any generation/resolution limitations honestly.
10. Keep game-code wiring (`vite.config.ts` `ACTIVE_AISTUDIO_SPRITES`, `playerSpriteHD.ts`, `catalog.ts`, etc.) strictly separate under `INTEGRATE{` / `BUILD{` + Approval Gate.

## `CREATE{` — Routed Creation Workflow
- Graphical art/sprites/banners/icons -> route to **`ASSET{`**.
- Structured game content/items/blocks/recipes/tables -> route to **`CONTENT{`** (approval-gated).
- If ambiguous, ask ONE focused question.

## `TEST{` — Test Execution & Honest Reporting *(Read-Only)*
1. Identify target scope and inspect `package.json` scripts + colocated `src/**/*.test.ts` and `tests/*.test.ts`.
2. Select narrowest meaningful test commands (`npm run test:fast`, specific `tsx --test <file>`, `npm run test:integration`, `npm run lint`).
3. Execute tests without modifying source files and without kicking live sessions or leaving persistent test artifacts.
4. Report exact commands run, pass/fail counts, failing assertions, and classify failures (`Introduced` vs. `Pre-existing` vs. `Environment`).
5. Never auto-repair failures—offer `DEBUG{` as an optional follow-up.

## `VERIFY{` — Requirements & Acceptance Verification *(Read-Only)*
1. Define target deliverable, confirmed requirements, exclusions, and acceptance criteria.
2. Inspect `package.json`, build config, and relevant test suites.
3. Select and run appropriate checks (`lint`, `build`, targeted unit/integration tests, safe runtime/health checks).
4. Classify every failure honestly (relevant/introduced vs. pre-existing vs. environment).
5. Verify connected vertical touchpoints against live code (schema, hydration, compartments, art/avatars, sync, admin, mobile layouts).
6. Record exact commands and actual outputs.
7. Report **Passed**, **Failed**, **Skipped**, and **Unverified** criteria separately—never claim unrun checks passed.

## `RECONSTRUCT{` — Full Project Architecture Reconstruction *(Read-Only)*
1. Identify target scope (full repo or subsystem).
2. Inspect directory structure, manifests (`package.json`, `firebase-blueprint.json`, `firestore.rules`, `tsconfig.json`, `vite.config.ts`), entry points (`index.html`, `src/main.tsx`, `server.ts`), and major domain directories.
3. Trace core client/server systems, dependencies, registries, persistence layers, and sync protocols.
4. Classify subsystems honestly as **Implemented**, **Partial**, **Disconnected**, **Missing**, or **Broken**.
5. Inspect test coverage and build/lint health if requested.
6. Strictly separate verified code evidence from apparent intent.
7. Deliver structured current-state report; optionally suggest syncing `/.agent/memory/architecture.md` via `MEM{ sync`.
