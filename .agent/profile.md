# User Collaboration Profile (`/.agent/profile.md`)

> Captures confirmed user preferences, communication style, and non-negotiable engineering tastes so every new session aligns immediately. Modify anytime via `MEM{` or direct edit.

---

## 1. Project Identity & Vision
- **Game:** Alteria / Blockgrove — production multiplayer 2D pixel-art sandbox game.
- **Core Ethos:** Crisp pixel-art craftsmanship, modular Live Character Avatars, responsive mobile-first (Portrait + Landscape) & desktop UX, rock-solid server-authoritative multiplayer, and zero regression on existing player worlds/saves.

## 2. Working Style & Communication Preferences
- **Approval-First Discipline:** Always inspect real code, present a clear, proportionate proposal, and wait for explicit approval before modifying files, registries, schemas, rules, or memory.
- **Keyword Ergonomics:** Uses streamlined `KEYWORD{` syntax at the start of messages (`AUTO{`, `MEM{`, `BUILD{`, `OP1{`–`OP8{`, etc.).
- **High-Signal Output:** Direct, structured, scannable responses. Avoid filler, hype, or repeating unchanged context.
- **Clarification Discipline:** Ask only material questions (default: one focused question at a time). Never ask about inspectable codebase details.
- **Phased Execution:** Break large multi-file tasks into clean dependency-based phases so quality stays pristine and turns never rush or time out.

## 3. Architectural Non-Negotiables
- **Modular Over Monolithic:** Never re-bloat `src/game/engine.ts`, `server/worldStore.ts`, or `src/game/catalog.ts`; extend dedicated domain modules (`server/domains/*`, `src/game/*Art.ts`, `src/components/hud/`, `src/components/admin/`).
- **Full Vertical Integration:** New items, wearables, currencies, or tiles must be wired across schemas/hydration, rules/compartments, pixel art/avatar rigs, configs, sync, and Admin oversight in one coherent pass.
- **Preserve Working Systems:** Never refactor unrelated working code during bug fixes or feature additions; preserve exact IDs, contracts, `data-testid` attributes, and legacy save compatibility.
- **Clean Persistence:** Never kick active live sessions during checks; never leave test accounts or temporary worlds behind (`purgeAllTestingAccountsAndWorlds()`).
