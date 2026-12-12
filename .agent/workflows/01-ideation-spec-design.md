# Workflows 01: Ideation, Specification & Design *(Read-Only)*

> Covers: `IDEA{`, `SPEC{`, `GAMEPLAY{`, `VISUAL{`, `DESIGN{`, `REDESIGN{`
> **Mode:** Strictly Read-Only. Never authorizes code, asset, or memory writes.

---

## `IDEA{` — Concept Exploration & Shaping
1. Understand concept, purpose, and target player experience.
2. Separate explicit user meaning from agent interpretations.
3. Identify core activity, hook, and Alteria fit.
4. Explore relevant complementary possibilities with clear rationale (no padding).
5. Evaluate against user feedback—drop rejected ideas permanently.
6. Clarify material unknowns (default: 1 focused question at a time).
7. Consolidate direction, confirmed decisions, exclusions, open options, and unknowns.
8. Offer natural optional hand-off (`SPEC{`, `GAMEPLAY{`, `VISUAL{`, or `PLAN{`).
- **Deliverable:** Concept Summary & Decision Record.

## `SPEC{` — Structured Requirements Baseline
1. Gather current request and prior confirmed decisions from `/.agent/memory/`.
2. Extract explicit requirements verbatim (exact names, IDs, values, ordering, rarities, limits).
3. Categorize into the Project Memory buckets (Decisions, Specs, Registries, Exclusions, Open Items, Dependencies, Acceptance Criteria).
4. Identify connected Alteria systems and constraints.
5. Detect contradictions, missing values, or scope conflicts.
6. Ask minimal focused questions to resolve material gaps.
7. Consolidate mandatory vs. optional baseline clearly.
8. Seek confirmation if ambiguity remains.
- **Deliverable:** Unambiguous Requirements Baseline.

## `GAMEPLAY{` — Gameplay Rules & Systems Specification
1. Establish mechanic purpose and fit within Alteria / Blockgrove loops.
2. Define player core loop, entry conditions, and exit conditions.
3. Define player actions, inputs (desktop + mobile Portrait/Landscape), feedback, timing, and explicit state transitions.
4. Define rules, costs, rewards, progression, failure states, and restrictions (only as requested—never invent major economy/progression numbers silently).
5. Map interactions across inventory, wardrobe, worlds, multiplayer sync, economy/Global Exchange, fishing/rifts/crops, NPCs, admin tools, and persistence.
6. Cover edge cases: concurrent actions, disconnect/reconnect, invalid/spoofed packets, legacy saves, world locks/permissions.
7. Separate confirmed behavior from labeled suggestions and open questions.
8. Check internal consistency and run the **Player Feel** & **Red-Team** lenses (`/.agent/lenses/reasoning-lenses.md`).
9. Consolidate gameplay spec and offer optional hand-off.
- **Deliverable:** Gameplay Behavior Specification.

## `VISUAL{` — Pixel-Art & Visual Direction
1. Identify subject and exact in-game placement (world tile, 16×16 icon, HD player rig, Live Modular Character Avatar, backdrop, HUD panel, Hub banner).
2. Define visual purpose, identity, style, mood, and silhouette readability at native/scaled zoom.
3. Inspect existing Alteria art modules (`src/game/pixelArt.ts`, `playerSpriteHD.ts`, `wearable*Art.ts`, `artTheme.ts`, `uiTheme.ts`) and any user references.
4. Lock visual constraints: pixel grid, resolution, palette/hue-shifting, outline style, proportions, anchor/pivot, animation frames, layering/z-order, transparency, scale.
5. Separate must-haves from loose inspiration (never inject unrequested motifs).
6. Explore distinct directions only if requested.
7. Critique readability, contrast, and consistency with Alteria's art bible.
8. Refine cleanly without retaining rejected traits.
9. Consolidate visual direction & exact asset spec; offer optional hand-off (`ASSET{` or `BUILD{`).
- **Deliverable:** Visual Direction & Asset Spec.

## `DESIGN{` & `REDESIGN{` — Routed Gameplay / Visual / UI-UX Design
- Route by subject to `GAMEPLAY{`, `VISUAL{`, or the **UI/UX Design Sequence** below (`REDESIGN{` first audits what is broken/limiting in the current design before proposing a fresh direction):
1. Identify player task and friction points.
2. Inspect existing screens, `src/components/hud/`, `src/components/hub/`, `src/components/admin/`, and `GameActionsContext.tsx`.
3. Define visual hierarchy, primary/secondary actions, navigation, and modal/drawer transitions.
4. Specify **all UI states**: default, hover/focus, active, selected, disabled, loading, empty, error, success, confirmation.
5. Guarantee mobile-first **Portrait & Landscape** compartmentalization (no awkward vertical scroll traps), generous touch targets, safe-area insets, and desktop keyboard/mouse parity.
6. Verify visual consistency with `AlteriaWindow.tsx`, `uiTheme.ts`, and crisp pixel iconography.
7. Present flow/layout & clarify preference-sensitive choices visibly.
8. Consolidate UI/UX spec; transition to `BUILD{` + approval only if/when user approves implementation.
- **Deliverable:** UI/UX Flow & Interaction Specification.
