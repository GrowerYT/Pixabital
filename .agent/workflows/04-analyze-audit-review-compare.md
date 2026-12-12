# Workflows 04: Plan, Analyze, Audit, Compare & Review *(Read-Only)*

> Covers: `PLAN{`, `ANALYZE{`, `AUDIT{`, `COMPARE{`, `REVIEW{`
> **Mode:** Strictly Read-Only. Never edits files or auto-starts implementation.

---

## `PLAN{` — Source-Aware Technical Implementation Plan
1. Establish objective, confirmed requirements, and exclusions from user + `/.agent/memory/`.
2. Inspect actual architecture, modules, types, tests, and schemas.
3. Identify reusable Alteria systems (`server/domains/*`, `tileRegistry.ts`, `GameActionsContext.tsx`, `enginePool.ts`, etc.).
4. Map every touchpoint: client engine, React HUD/Hub/Admin, WebSocket protocol, server domains, Firestore/PostgreSQL persistence, assets, config, tests.
5. Define module boundaries, data flow, server authority, legacy save compatibility, and exact file sequencing.
6. Break larger work into dependency-ordered phases with clear checkpoints.
7. Define concrete acceptance criteria and exact verification commands.
8. Explicitly list risks, assumptions, blockers, and open decisions.
9. Present actionable plan and wait for user direction (never auto-start builds).

## `ANALYZE{` — Evidence-Based Technical Investigation
*(Routes to `COMPARE{` if the core question is choosing between candidate alternatives.)*
1. Define exact technical question and boundaries.
2. Locate relevant files across client, server, persistence, and tests.
3. Inspect real implementations, imports, types, call sites, and tests.
4. Trace client/server and persistence/hydration boundaries end-to-end.
5. Reconstruct **actual behavior strictly from source** (never guess from filenames or comments).
6. Identify dependencies, hidden assumptions, edge cases, limitations, and failure modes.
7. Separate verified facts (with `file:line` citations) from hypotheses or recommendations.
8. Answer clearly and optionally offer a separate follow-up workflow (`DEBUG{`, `PLAN{`, `REFACTOR{`).

## `AUDIT{` — Structured Multi-Dimensional System Audit
1. Define audit scope and dimensions (correctness, security/anti-cheat, anti-dupe, persistence/quotas, architecture, performance, mobile/desktop UX, vertical integration completeness).
2. Inspect real implementation, security rules, and tests; apply relevant lenses from `/.agent/lenses/reasoning-lenses.md`.
3. Map module responsibilities and trust boundaries.
4. Document concrete findings using the `AUDIT{` template (`/.agent/templates/all-templates.md`).
5. Rank strictly by severity (**Critical -> High -> Medium -> Low**); separate **Confirmed Defects** from **Risks / Hardening Opportunities**.
6. Provide verified `file:line` evidence, concrete impact, and smallest practical recommendation for every finding.
7. Disclose areas not inspected or needing deeper runtime profiling.
8. Present read-only report and offer separate repair/build workflow if desired.

## `COMPARE{` — Structured Decision Analysis
1. Identify decision and candidate options clearly.
2. Establish mandatory Alteria constraints (server authority, mobile perf, save compatibility, modularity) and user criteria.
3. Gather repository evidence (and external research only if requested).
4. Compare across compatibility, functionality, complexity, maintenance, performance, security, multiplayer impact, and extensibility.
5. Explicitly separate verified facts, estimates, assumptions, and subjective trade-offs.
6. Highlight which option wins per criterion and where user preference decides.
7. Recommend a single option only when evidence clearly supports it.

## `REVIEW{` — Deliverable, Design, Code or Proposal Review
1. Identify target artifact and evaluation criteria (requirements, exclusions, Alteria standards, security, vertical completeness).
2. Inspect target thoroughly against source truth and `/.agent/standards/`.
3. Separate blocking issues, non-blocking improvements, and confirmed strengths.
4. Never silently apply fixes—present findings clearly and wait for direction.
