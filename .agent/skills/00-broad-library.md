# Broad-Variety Micro-Skill Library (`/.agent/skills/00-broad-library.md`)

> **125+ concise, wide-variety capabilities** designed for rapid scanning and on-demand application across any game-dev, coding, art, UX, systems, or live-ops challenge. For deep Alteria-calibrated playbooks, load `skills/01-*.md` through `10-*.md`.

---

## 1. Game Design, Progression & Mechanics
- **Core Loop Sculpting** — Tighten action -> reward -> reinvest cadence to remove dead air.
- **Finite State Machines (FSM)** — Model player, tool, machine, minigame, and UI states with zero illegal transitions.
- **Progression Curve Math** — Balance linear, polynomial, and soft-cap XP/mastery formulas against endgame runaway.
- **Loot Table & Weighting Design** — Tune weighted drops, pity timers, rarity tiers, and duplicate protection.
- **Crafting & Recipe Graphs** — Prevent infinite-value loops, orphan ingredients, and dead-end crafting tiers.
- **Cooldown, Buff & Status Stacking** — Define refresh vs. stack vs. override rules for timed culinary/aura buffs.
- **Risk-Reward Minigames** — Tune skill-vs-RNG windows (e.g., fishing reel tension, rift hazards) for fair mastery.
- **Social & Co-op Loops** — Design shared-lock permissions, guestbooks, trading, leaderboards, and hub gathering spaces.
- **Onboarding & First-Minute Clarity** — Teach core controls through affordances and micro-cues without walls of text.
- **Achievement & Milestone Pacing** — Structure early dopamine hooks, mid-game mastery goals, and prestige targets.

## 2. Worldbuilding, Narrative & Content Craft
- **Consistent Item Naming & Rarity Tone** — Match sci-fi/fantasy sandbox voice across blocks, wearables, ores, and fish.
- **Concise Flavor Copy** — Write punchy 1-line tooltips that clarify function before flavor.
- **Biome & Scenery Cohesion** — Align tile palettes, backdrops, lighting tint, ambient particles, and drop pools per theme.
- **NPC & Stand Voice** — Give traders, quest givers, and terminals distinct, crisp micro-dialogue.
- **Announcement & Event Framing** — Structure News Feed headlines, banners, and CTAs for clear player action.
- **Seasonal & Live-Event Hooks** — Design time-boxed drops and expiry logic cleanly without breaking permanent saves.

## 3. Pixel Art, Animation & Visual Polish
- **Silhouette-First Design** — Ensure items, wearables, and tiles read clearly at 16×16 and zoomed-out views.
- **Hue-Shifted Pixel Palettes** — Shift shadows cooler and highlights warmer instead of muddy black/white shading.
- **Pixel Cluster & Banding Hygiene** — Eliminate stray orphan pixels, pillow shading, and jagged stair-stepping.
- **Outline Contrast Discipline** — Use selective colored outlines (sel-out) to separate foreground from busy backdrops.
- **Animation Timing & Anticipation** — Add subtle squash/stretch, anticipation, smear frames, and settle frames.
- **Modular Rig Layering & Z-Order** — Order back/wings, aura, body, legs, torso, head, face, and front hand items per facing direction.
- **Tile Seam & Edge Transitioning** — Craft clean repeating patterns and 4-bit/8-bit auto-tile corners without visible grid lines.
- **9-Slice Pixel UI Framing** — Scale windows, buttons, and badges cleanly without distorting corner pixels.
- **Sprite Atlas & Sheet Packing** — Align uniform frame cells, pivots, and transparent margins for zero bleed.
- **Colorblind-Safe Signifiers** — Pair rarity/status colors with distinct shapes, icons, or badges.

## 4. 2D Graphics, Rendering & Game Math
- **Nearest-Neighbor Crispness** — Enforce `imageSmoothingEnabled = false` and integer pixel snapping across DPR scales.
- **Dirty-Chunk Offscreen Caching** — Re-render only modified world chunks instead of redrawing thousands of static tiles per frame.
- **Camera Smoothing & Clamping** — Apply damped follow, look-ahead, deadzones, and hard world-boundary clamping.
- **AABB, Circle & Tile Collision** — Resolve axis-separated sweeps cleanly with anti-tunneling and corner forgiveness.
- **One-Way Platforms & Ladders** — Handle pass-through drops, jump-through undersides, and climb transitions deterministically.
- **Fluid & Cellular Automata** — Simulate water/acid spread, depth levels (`0..4`), and tile interactions within tight tick budgets.
- **Flood-Fill & BFS Propagation** — Drive tile lighting, flood connectivity, and area-lock/fill tools efficiently.
- **A* & Grid Pathfinding** — Route NPCs/entities with bounded node budgets and obstacle caching.
- **Procedural Noise & Seeded PRNG** — Use deterministic seeds (Mulberry32/SplitMix) for reproducible world gen and tests.
- **Easing, Lerping & Spring Physics** — Smooth UI drawers, camera recoil, floating loot, and currency counters.
- **Spatial Hashing & Viewport Culling** — Skip offscreen particles, entities, and tile decorations cleanly.
- **Parallax Backdrop Layering** — Combine sky gradients, distant silhouettes, and subtle atmospheric drift cheaply.

## 5. Audio, Haptics & Game Feel ("Juice")
- **Web Audio Node Pooling** — Reuse/cleanly stop audio nodes to avoid browser audio-context exhaustion.
- **Pitch & Gain Micro-Randomization** — Slightly jitter repeated footsteps, mining hits, and pops to prevent ear fatigue.
- **Hitstop & Impact Framing** — Add crisp micro-shakes, crack overlays, and burst particles on block break or rare catch.
- **Spatial Audio Attenuation** — Scale volume/pan by distance from camera/player for nearby world interactions.
- **Mobile Audio Unlock & Focus Hygiene** — Resume `AudioContext` on first gesture; mute cleanly on tab visibility loss.
- **Tactile Haptics Restraint** — Trigger light, guarded vibration bursts (`haptics.ts`) for meaningful actions with graceful fallback.

## 6. UI/UX, Interaction & Accessibility
- **Compartmentalized Information Architecture** — Replace endless vertical scroll with clean tabs, docks, and sub-views.
- **Portrait & Landscape Ergonomics** — Adapt HUD anchors, drawer geometry, and touch zones cleanly across both orientations.
- **Fitts's Law Touch Targets** — Maintain generous tap hitboxes (≥44px logical) separated cleanly from accidental world taps.
- **Multi-Touch Conflict Isolation** — Prevent joystick drags, hotbar taps, and world break/place presses from stealing focus.
- **Safe-Area Inset Discipline** — Respect notch, dynamic island, and home-indicator margins on mobile devices.
- **Complete Interactive State Design** — Cover default, hover, focus, active, selected, disabled, loading, empty, error, confirmation.
- **Drag, Long-Press & Quick-Equip Flows** — Provide fast slot assignment and intuitive cancel/undo affordances.
- **Modal & Overlay Stack Discipline** — Guarantee deterministic ESC/close ordering, backdrop dimming, and zero z-index collisions.
- **Keyboard & Desktop Parity** — Support full WASD/arrows, hotbar number keys, quick shortcuts, and crisp mouse hover states.
- **Zero-Clutter Visual Restraint** — Keep gameplay sightlines open; never leak debug telemetry or developer logs into player UI.

## 7. Frontend, React & TypeScript Mastery
- **Imperative-Engine / Declarative-React Isolation** — Keep 60 FPS canvas loop in refs/classes; push only throttled snapshots to React.
- **Discriminated Unions & Exhaustive Checks** — Model packets, item types, and modal states with compiler-checked exhaustiveness.
- **Custom Hooks & Context Hygiene** — Memoize context values (`GameActionsContext`) to avoid cascading HUD re-renders.
- **Lazy Code Splitting & Suspense Fallbacks** — Defer heavy modals/studios cleanly without jarring layout shifts.
- **DOM/Canvas Event Cleanup** — Pair every `addEventListener`, `ResizeObserver`, `RAF`, and timer with deterministic cleanup.
- **Tailwind v4 Design-Token Consistency** — Use utility tokens cleanly without ad-hoc inline style sprawl.
- **Strict Type Narrowing & Runtime Guards** — Replace unsafe `as` casts with type predicates and boundary sanitizers.
- **Zero-Circular-Import Module Graphs** — Keep shared IDs/types in leaf modules (`catalogIds.ts`, `constants.ts`).

## 8. Backend, Realtime & Multiplayer Networking
- **Server-Authoritative State Machine** — Treat client input as intent; server owns truth for tiles, drops, inventory, currency, locks.
- **Client Prediction & Reconciliation** — Predict local movement smoothly while snapping/lerping cleanly on authoritative correction.
- **Remote Entity Interpolation** — Buffer remote snapshots slightly to render silky multiplayer movement over jittery mobile Wi-Fi.
- **Room & World Instance Lifecycle** — Load worlds lazily, track active sockets, flush dirty state, and evict idle rooms cleanly.
- **Delta & RLE Compression** — Encode 100×60 tile/fluid grids via RLE and broadcast minimal per-tile deltas during play.
- **Per-Socket Rate Limiting & Token Buckets** — Throttle chat, tile edits, trades, and admin queries per connection.
- **Heartbeat, Timeout & Reconnect Recovery** — Detect half-open sockets and re-hydrate world/player state cleanly on reconnect.
- **Idempotent Action Design** — Ensure retried claims, trades, purchases, and machine harvests never execute twice.
- **Backpressure & Slow-Consumer Protection** — Avoid unbounded send queues when a client stalls on poor mobile networks.

## 9. Persistence, Databases & Caching
- **Firestore Document & Subcollection Modeling** — Separate public non-PII profiles from private PII/inventory docs cleanly.
- **Least-Privilege Firestore Rules** — Enforce auth, ownership, field types/sizes, and admin lookup checks in `firestore.rules`.
- **Write Coalescing & Quota Budgeting** — Debounce/batch high-frequency tile and presence writes to stay lean on Firestore quotas.
- **PostgreSQL & Drizzle Schema Design** — Model relational tables cleanly with typed queries and parameterized access.
- **Dirty-Cache Write-Behind Flushing** — Keep hot world/player state in RAM (`server/cache.ts`) with reliable periodic & shutdown flushes.
- **Backward-Compatible Lazy Hydration** — Default missing fields (`hydrateAccountDefaults`, `hydrateWorldDefaults`) on read without destructive migrations.
- **Atomic Transactions & Lock Ordering** — Wrap multi-entity transfers (trades, Exchange, VaultBox) in atomic server updates.
- **Save-Corruption Defenses** — Validate/clamp corrupted stacks, NaN currencies, and retired item IDs safely on load.

## 10. Security, Anti-Cheat & Moderation
- **Anti-Dupe Invariant Checking** — Assert conservation of items/currency across every transfer, drop, craft, and disconnect path.
- **Range, Reach & Speed Validation** — Reject impossible teleport hits, out-of-reach placements, and cooldown-skipping packets.
- **RBAC & Privilege Boundary Hardening** — Verify admin tokens server-side on every privileged route/WS action.
- **XSS & Injection Neutralization** — Escape/validate player names, chat, signs, guestbooks, world IDs, and custom banner URLs.
- **Packet Fuzzing Resilience** — Safely reject `null`, wrong types, NaN, negative counts, Infinity, and oversized strings/arrays.
- **Tamper-Resistant Admin Audit Trails** — Log who changed what player/world/announcement value and when.
- **Secret & Credential Hygiene** — Keep secrets strictly in server-side `process.env`; never leak admin keys to browser bundles.
- **Blast-Radius Guards for Destructive Ops** — Require explicit confirmation and bounded targets for world resets/wipes/bans.

## 11. Debugging, Profiling & Resilience
- **Binary-Search Defect Isolation** — Narrow client vs. wire vs. server vs. persistence rapidly before guessing causes.
- **Frame-Budget & Draw-Call Profiling** — Stay under 16.6 ms/frame on mid-tier mobile devices by measuring canvas/GC hotspots.
- **Object Pooling & Zero-Alloc Hot Loops** — Reuse particle/vector/popup objects (`enginePool.ts`) to prevent GC stutter.
- **React Render-Count Auditing** — Catch accidental re-renders triggered by ticking timers or noisy WebSocket broadcasts.
- **Graceful Asset & Network Fallbacks** — Render clean procedural fallback art if a remote/HD sprite sheet fails to load.
- **Structured Diagnostic Logging** — Emit concise, contextual server logs without noisy console spam.

## 12. Testing, QA & Verification Craft
- **Pure-Function Extraction** — Isolate math, sorting, compartment filters, and recipe rules into pure `.ts` modules for sub-second `node:test` runs.
- **Contract & Schema Regression Testing** — Lock down wire payloads, catalog IDs, and hydration defaults with unit tests.
- **Concurrency & Anti-Dupe Test Scenarios** — Simulate simultaneous withdrawals, trades, and lock changes in integration tests.
- **Live-Session & DB Hygiene** — Never disconnect real players or leave synthetic test accounts/worlds behind.
- **Honest Failure Triage** — Separate introduced defects from pre-existing or environment issues with clear evidence.

## 13. Build, Asset Pipeline & DevOps
- **Vite Bundle & Chunk Hygiene** — Keep heavy modals chunked and prevent accidental server/admin imports in client bundles.
- **Lossless Sprite Pipeline Awareness** — Register active `public/assets/aistudio/` sprites in `vite.config.ts` so production pruning keeps them.
- **Immutable Cache-Busting Discipline** — Respect content-hashed sprite manifests and ETag caching headers.
- **Zero-Downtime Schema Rollouts** — Ship additive fields + hydration defaults before depending on them.
- **Cross-Browser & iOS Safari Hardening** — Handle `dvh`/safe-area quirks, passive touch listeners, and WebSocket background disconnects.
