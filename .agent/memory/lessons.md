# Lessons Learned & Permanent Guardrails (`/.agent/memory/lessons.md`)

> Institutional mistake & discovery memory (`L-###`). Checked automatically before planning, building, or debugging so subtle traps are never hit twice.
> Statuses: `ACTIVE` | `OBSOLETE`

---

- **[L-001]** `ACTIVE` | *System Instructions* | **Symptom:** Custom v4.0 instructions exceeded 24 KB and truncated mid-sentence inside `<universal_approval_and_scope>` -> **Root Cause:** Platform enforces a hard 24 KB cap on custom instructions -> **Guardrail:** Keep the System Instructions prompt as a compact Bootloader (<8 KB) and store all deep workflows, skills, logic, contracts, and memory under `/.agent/`. *(Ref: `/.agent/BOOTLOADER_SYSTEM_INSTRUCTIONS.md`)*
- **[L-002]** `ACTIVE` | *Docs vs. Live Code* | **Symptom:** Relying on older docs (`docs/SYSTEM_INSTRUCTIONS.md`) led to wrong paths/slot names (`src/context/` vs `src/contexts/`, `'shoes'` vs `'feet'`, old service names) -> **Root Cause:** Static docs drift when code evolves -> **Guardrail:** Always apply Truth Hierarchy (`Inspected Live Source Code` > `/.agent/memory/`) and run `MEM{ sync` periodically after refactors. *(Ref: `src/game/catalogIds.ts:19`, `server/domains/`)*
- **[L-003]** `ACTIVE` | *Production Asset Pruning* | **Symptom:** New sprite PNGs placed in `public/assets/aistudio/` can disappear in production `dist/` -> **Root Cause:** `vite.config.ts` (`alteria-sprite-asset-pipeline`) prunes unreferenced `aistudio` dumps during `vite build` -> **Guardrail:** Always register runtime `public/assets/aistudio/` sprites in `ACTIVE_AISTUDIO_SPRITES` or reference `/assets/aistudio/<filename>` directly inside `src/`. *(Ref: `vite.config.ts:14-47`)*
- **[L-004]** `ACTIVE` | *Firestore Field Whitelists* | **Symptom:** Adding a new field to player/world/announcement Firestore payloads causes `PERMISSION_DENIED` -> **Root Cause:** `firestore.rules` strictly validates `hasOnly([...])` and `affectedKeys().hasOnly([...])` on every collection -> **Guardrail:** Always update `firebase-blueprint.json` AND `firestore.rules` whitelists (with Firebase skill loaded) whenever adding new Firestore fields. *(Ref: `firestore.rules`)*
