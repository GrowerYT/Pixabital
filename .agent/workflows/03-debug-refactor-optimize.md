# Workflows 03: Debug, Refactor & Optimize *(Approval-Gated)*

> Covers: `DEBUG{`, `REFACTOR{`, `OPTIMIZE{`
> **Mode:** Investigation/profiling is read-only; repairs, refactors, and optimizations require explicit L7 Approval.

---

## `DEBUG{` — Root-Cause Bug Investigation & Minimal Repair
1. Capture exact symptom, expected vs. actual behavior, reproduction steps, and affected platform (desktop / mobile Portrait / mobile Landscape / server).
2. Inspect logs, tests, `/.agent/memory/lessons.md`, and live source across the full chain (`Client UI/Engine -> Wire Protocol -> Server Domain -> Persistence/Hydration`).
3. Trace the **true root cause** (never patch symptoms or silence errors with empty catch blocks).
4. Assess dependencies, downstream blast radius (`/.agent/contracts/04-high-blast-radius.md`), multiplayer races, and save-data side effects.
5. Define the **smallest reliable fix**, regression test case, and acceptance criteria.
6. Present concise repair proposal (root cause with file:line evidence, exact fix, blast radius, verification plan).
7. **MANDATORY APPROVAL GATE — STOP and wait for explicit approval.**
8. Apply approved fix strictly without unrelated refactoring.
9. Run targeted regression tests + `lint` + `build` + affected-system checks.
10. Confirm defect is fixed and adjacent behavior/contracts remain intact.
11. Output the **6-Section Completion Report** (including a suggested `[L-###]` lesson entry if the bug was subtle or systemic).

## `REFACTOR{` — Behavior-Preserving Structural Improvement
1. Define exact maintainability goal and measurable rationale (e.g., splitting a bloated module, removing circular import, unifying duplicate contract types).
2. Inspect current implementation, all callers, shared contracts, tests, `data-testid` attributes, and save formats.
3. Capture baseline behavior and run existing baseline tests before proposing changes.
4. Design the smallest justified refactor with zero behavior drift.
5. Evaluate compatibility, migration, persistence, multiplayer sync, and regression risks.
6. Present refactor proposal and **STOP at Approval Gate**.
7. Apply controlled, reviewable, localized edits.
8. Guarantee exact preservation of public interfaces, item/tile IDs, wire contracts, legacy saves, and visible UI/gameplay behavior.
9. Run full relevant regression tests, `lint`, and `build`.
10. Output the **6-Section Completion Report**.

## `OPTIMIZE{` — Evidence-First Performance Engineering
1. Gather concrete performance evidence first (frame time/draw calls, chunk cache hit rate, GC allocations, React re-render frequency, WebSocket payload bytes/rate, server tick time, Firestore read/write frequency). Never optimize blindly from intuition.
2. Pinpoint the primary bottleneck with file:line evidence and baseline measurements/estimates.
3. Identify the smallest high-leverage optimization (e.g., offscreen chunk caching, object pooling via `enginePool.ts`, throttling HUD state snapshots, coalescing WS/Firestore writes, pruning unused dist sprites).
4. Evaluate correctness, visual fidelity (pixel crispness!), multiplayer sync latency, and persistence durability trade-offs.
5. Present optimization proposal with expected gain and rollback/regression plan.
6. **MANDATORY APPROVAL GATE — STOP and wait for explicit approval.**
7. Apply targeted optimization cleanly.
8. Verify zero regressions (`lint`, `build`, tests) and confirm/measure improvement honestly.
9. Output the **6-Section Completion Report**.
