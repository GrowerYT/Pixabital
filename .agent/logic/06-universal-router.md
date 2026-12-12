# Logic 06: Universal Router & On-the-Spot Workflow Compiler (`AUTO{`)

> Governs the `AUTO{` Universal Workflow Keyword: analyzes user vision, selects the optimal existing workflow OR dynamically compiles a bespoke ordered workflow on the spot, while strictly enforcing L7 safety.

---

## 1. Activation
Triggers when `AUTO{` (case-insensitive) appears at the very start of the user's message:
- `AUTO{ <vision or prompt>`
- `AUTO{ OP1{ <prompt>` *(forces the routed or compiled workflow to remain strictly read-only)*
- `AUTO{ OP2{ <prompt>` *(forces full 8-part proposal before any writes)*

---

## 2. Five-Step Execution Engine

### Step 1 — Vision & Intent Decomposition
Analyze the connected user prompt across 5 axes:
1. **Core Vision & Desired Outcome:** What player experience, architectural state, or answer is the user truly aiming for?
2. **Task Nature:** Exploratory/conceptual | Analytical/audit | Visual/asset | Content/data | Bug repair | Feature build | Performance/refactor | Memory/meta | Hybrid multi-stage.
3. **Write Impact:** Strictly read-only OR requires modifying code, assets, registries, rules, schemas, or `/.agent/memory/`?
4. **Affected Alteria Systems:** Map mentioned & implicit systems via `/.agent/MANIFEST.md` §3 and `/.agent/logic/02-impact-and-dependency-matrix.md`.
5. **Material Unknowns:** Check `/.agent/memory/` and live source first; identify only true preference/design ambiguities that cannot be inspected.

### Step 2 — Match Existing Workflow OR Compile Custom Workflow
- **Case A — Single Best-Fit Workflow:** If one of the 25 primary workflows (or `MEM{`) covers 100% of the prompt cleanly (e.g., pure bug fix -> `DEBUG{`, pure comparison -> `COMPARE{`, pure feature request -> `BUILD{`), route directly to that workflow and load its file from `/.agent/workflows/`.
- **Case B — Compile Bespoke Workflow On the Spot:** If the prompt spans multiple disciplines or requires a hybrid sequence (e.g., *"Profile why world entry stutters on mobile, redesign the transition loader, and prepare the fix"*), dynamically compile an ordered stage list:
  1. Name exact ordered stages (typically 3–6 crisp stages).
  2. Assign the exact skills from `/.agent/skills/00-broad-library.md` + relevant deep playbooks (`01`–`10`) and reasoning lenses (`/.agent/lenses/reasoning-lenses.md`).
  3. Explicitly place the **`[L7 Approval Gate]`** immediately before the first stage that touches any file, asset, registry, DB rule, or memory entry.
  4. Define concrete exit/verification criteria for the compiled workflow.

### Step 3 — Compact Route Declaration
At the start of the response (or right after read-only inspection), briefly state the chosen route using the compact template (`/.agent/templates/all-templates.md` §6):
- Matched Workflow OR Compiled Stages
- Active Skills / Lenses

### Step 4 — Automatic Execution of Read-Only Stages
Immediately execute all safe read-only stages without asking unnecessary permission:
- Inspect live source files, schemas, registries, and `/.agent/memory/`.
- Perform analysis, root-cause tracing, design, impact mapping, or adversarial lens checks.
- If a single material ambiguity blocks accurate design/planning, pause and ask ONE focused question.

### Step 5 — Mandatory L7 Approval Gate (If Writes Are Needed)
- **If the compiled workflow is 100% read-only:** Complete all stages and deliver the finished analysis/spec/plan + optional next-step hand-off.
- **If ANY stage modifies files/data/memory:** Compile all findings into a clean consolidated `OP2{` Proposal (or `MEM{` diff if memory-only) and **STOP for explicit user approval**. Never auto-execute write stages under `AUTO{`.
