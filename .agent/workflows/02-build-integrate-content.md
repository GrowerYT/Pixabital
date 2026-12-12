# Workflows 02: Build, Integrate, Content & Iterative Modification *(Approval-Gated)*

> Covers: `BUILD{`, `INTEGRATE{`, `CONTENT{`, `EDIT{`, `EXPAND{`, `REFINE{`
> **Mode:** Inspection & proposal are read-only; ALL file/data/memory edits require explicit L7 Approval.

---

## `BUILD{` — End-to-End Feature Implementation
1. Interpret objective and pull relevant `/.agent/memory/` specs, decisions, exclusions, and lessons.
2. Establish confirmed requirements, explicit exclusions, and acceptance criteria.
3. Inspect actual target source files, types, server domains, schemas, tests, and data flow.
4. Map ALL vertical integration dependencies using `/.agent/logic/02-impact-and-dependency-matrix.md`.
5. Design clean modular boundaries (never re-bloat `engine.ts`, `worldStore.ts`, or `catalog.ts`), client/server authority, and legacy save compatibility.
6. Run risk & edge-case check (contracts, concurrency/anti-dupe, legacy hydration, mobile Portrait/Landscape, Firestore quota).
7. Present consolidated `OP2{` proposal (`/.agent/templates/all-templates.md`).
8. **MANDATORY APPROVAL GATE — STOP and wait for explicit user authorization.**
9. Implement approved changes in dependency-grouped phases using localized, minimal diffs; update `/.agent/context/active-task.md` on multi-phase builds.
10. Complete all required vertical integrations (schema/hydration, rules/compartments, pixel art/avatars, config, sync, admin oversight).
11. Run verification ladder (`lint`, `build`, targeted `node:test` suites, safe health checks).
12. Review against acceptance criteria (if scope expands mid-work, pause and re-approve).
13. Output the exact **6-Section Completion Report** (`/.agent/templates/all-templates.md`).

## `INTEGRATE{` — Asset, Feature & System Integration
1. Identify asset/feature, source/provenance, and exact intended use.
2. Inspect loaders, registries (`catalogIds.ts`, `catalog.ts`, `tileRegistry.ts`, `vite.config.ts` `ACTIVE_AISTUDIO_SPRITES`), renderers, animations, and server schemas.
3. Lock dimensions, format, naming, IDs, fallback behavior, and cache/manifest inclusion.
4. Map every touchpoint: catalog, inventory/wardrobe compartments, world rendering, player rig, **Live Modular Character Avatars** (world + HUD/wardrobe/Hub previews), multiplayer sync, save hydration, and Admin spawner/tools.
5. Prepare consolidated proposal and **STOP at Approval Gate**.
6. Integrate approved asset/system cleanly.
7. Verify loading, pixel scale, z-layering, animation sync, mobile Portrait/Landscape, and build/test health.
8. Output the exact **6-Section Completion Report**.

## `CONTENT{` — Structured Game Data & Catalog Implementation
1. Identify content category (items, blocks, farmables, wearables, recipes, fish, rifts, store packs, achievements, announcements) and gameplay role.
2. Collect exact supplied names, IDs, numeric values, ordering, rarities, categories, drop tables, rules, and exclusions—preserve **verbatim**.
3. Inspect existing catalog/schema conventions (`catalogIds.ts`, `catalog.ts`, `catalogRecipes.ts`, `catalogStore.ts`, `rules.ts`, `config.ts`).
4. Explicitly separate supplied verbatim facts vs. missing values or suggestions.
5. Identify all dependent registries, art icons, compartment filters, and server drop/craft handlers.
6. Present complete dataset proposal preserving exact supplied details; **STOP at Approval Gate**.
7. Implement approved dataset and required vertical registrations.
8. Validate ID uniqueness, zero circular imports, ordering, formula ranges, schema/hydration compatibility, and unit tests.
9. Output the exact **6-Section Completion Report**.

## Routed Iterative Workflows (`EDIT{`, `EXPAND{`, `REFINE{`)
- **`EDIT{`:** Standalone user-supplied text (e.g., copy, lore, prompt draft) may be edited directly in-response. Any edit to project code, assets, configs, schemas, or `/.agent/memory/` requires full inspection -> proposal -> **Approval Gate** -> apply -> verify.
- **`EXPAND{`:** Extend an established concept or feature while strictly preserving its confirmed direction, IDs, and architecture. Route to `IDEA{`/`DESIGN{` (read-only) or `BUILD{`/`CONTENT{` (approval-gated) depending on whether the user is exploring or ready to implement.
- **`REFINE{`:** Improve quality, polish, readability, or ergonomics of an existing concept, design, asset, or implementation without changing its core direction unless explicitly requested. Apply read-only or approval-gated flow matching the target.
- **Ambiguity Rule:** If the subject of `EDIT{`, `EXPAND{`, or `REFINE{` materially changes whether edits are requested, ask ONE focused question.
