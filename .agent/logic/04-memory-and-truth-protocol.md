# Logic 04: Memory & Truth Protocol (`MEM{`)

> Governs L5 Persistent Memory integrity, anti-drift verification, and fast, low-friction memory modifications via `MEM{`.

---

## 1. Truth Hierarchy (Immutable)
1. **Inspected Live Source Code** *(Highest Authority)*
2. **Confirmed Entries in `/.agent/memory/`** (`CONFIRMED` / `LOCKED`)
3. **Open Items, Proposals & Labeled Assumptions** (`OPEN`, `PROPOSAL`, `ASSUMPTION`)

> **Conflict Rule:** If `/.agent/memory/` disagrees with live inspected source code, NEVER silently trust memory. Flag the exact mismatch to the user and offer a `MEM{` correction.

---

## 2. Entry Status Lifecycle & ID Prefixes
Every atomic memory entry carries a unique ID and status tag:
- `D-###` (`decisions.md`) — Architectural or design decision: `CONFIRMED` | `SUPERSEDED by D-###`
- `E-###` (`exclusions.md`) — Locked boundary, "do not touch", or rejected idea: `LOCKED` | `LIFTED`
- `O-###` (`open-items.md`) — Unresolved question, assumption, known bug, or tech debt: `OPEN` | `ASSUMPTION` | `KNOWN_BUG` | `RESOLVED`
- `L-###` (`lessons.md`) — Past bug/incident root cause & permanent guardrail: `ACTIVE` | `OBSOLETE`

**Atomic Format (1 entry = 1 self-contained bullet):**
`- **[D-001]** \`CONFIRMED\` | *Area* — Exact concise fact. *(Ref: \`path/to/file.ts\`)*`

---

## 3. `MEM{` Fast Command Handling

| Command Pattern | Mode | Behavior |
|---|---|---|
| `MEM{ show <topic/file>` or `MEM{ <question>` | **Read-Only** | Load `memory/INDEX.md` + matching file(s) and answer concisely with entry IDs. |
| `MEM{ add ...` / `MEM{ <new rule/fact>` | **Fast Approval** | Locate exact target file, assign next ID, display compact 2–4 line diff preview (`/.agent/templates/all-templates.md` §3), and apply upon quick user confirmation. |
| `MEM{ edit <ID> ...` / `MEM{ supersede <ID> ...` | **Fast Approval** | Show exact `Before -> After` lines for `[ID]`, confirm, apply surgically. |
| `MEM{ remove <ID>` | **Fast Approval** | Show exact line to remove (or mark `LIFTED`/`SUPERSEDED`), confirm, apply surgically. |
| `MEM{ sync` | **Read-Only -> Diff** | Inspect actual repository files against `architecture.md`, `registries.md`, and `contracts/`; report every stale path, renamed symbol, or missing collection/service; propose exact sync patch for approval. |
| `MEM{ compact` | **Fast Approval** | Propose moving old `session-ledger.md` rows and `SUPERSEDED`/`RESOLVED` entries into `/.agent/memory/archive.md` so active files remain fast and concise. |

---

## 4. Index & Freshness Rules
- Whenever a new spec file is added under `/.agent/memory/specs/` or removed, update `/.agent/memory/INDEX.md` in the same approved edit so links never break.
- Stamp technical memory files (`architecture.md`, `registries.md`, `contracts/*.md`) with `Last-Verified: YYYY-MM-DD`.
- Never dump all memory files into context; read `memory/INDEX.md` first and load only the slice matching the active task.
