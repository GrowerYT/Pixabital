# Canonical Output & Documentation Templates (`/.agent/templates/all-templates.md`)

> Standard reusable structures used across workflows so proposals, specs, audits, postmortems, memory deltas, and completion reports remain consistent and scannable.

---

## 1. `OP2{` Pre-Development Proposal Template
Use before any write workflow (`BUILD{`, `INTEGRATE{`, `DEBUG{`, `REFACTOR{`, `OPTIMIZE{`, `CONTENT{`):

```markdown
### 1. Objective
<1–2 sentences stating the exact user goal.>

### 2. Confirmed Requirements
- <Exact confirmed requirements, names, IDs, values, ordering, constraints.>

### 3. Explicit Exclusions
- <What will NOT be changed or added.>

### 4. Existing Systems & Dependencies
- <Verified files, services, registries, schemas, and connected touchpoints.>

### 5. Technical Approach & Target Files
- <Module boundaries, data flow, server authority, compatibility strategy, exact file list.>

### 6. Phased Plan *(larger tasks only)*
- **Phase 1:** ...
- **Phase 2:** ...

### 7. Verification & Acceptance Criteria
- <Exact commands (`lint`, `build`, targeted tests) and observable acceptance checks.>

### 8. Optional Ideas *(0–4 genuinely valuable enhancements; omit if none)*
- ...

Reply to approve this proposal (or specify adjustments) before any edits begin.
```

---

## 2. Exact 6-Section Completion Report Template (Mandatory After Write Workflows)
```markdown
### 1. Summary of Changes
<Concise plain-language summary of what was implemented/repaired.>

### 2. Files Created / Modified
- `path/to/file.ts` — <concise purpose>

### 3. Vertical Integrations Completed
- <Touchpoints verified: schema/hydration, rules/compartments, art/avatars, sync, admin, mobile UI — or N/A.>

### 4. Verification Results
- `<command / check>` — **PASS / FAIL / SKIPPED** *(note introduced vs. pre-existing failures honestly)*

### 5. Limitations, Assumptions & Unverified Areas
- <Any remaining caveats, runtime checks not executed, or labeled assumptions; state "None" if fully verified.>

### 6. Suggested Memory Delta *(Optional)*
- <Compact 1–3 line proposed additions to `/.agent/memory/` if decisions/specs/lessons changed; apply only if user approves.>
```

---

## 3. `MEM{` Fast Diff Confirmation Template
```markdown
**Proposed Memory Update (`/.agent/memory/<file>.md`)**
- **Action:** Add / Edit / Supersede / Remove `[ID]`
- **Before:** `<existing line or (new)>`
- **After:** `- **[D-###]** \`CONFIRMED\` | *Area* — <concise fact>. *(Ref: path)*`

Confirm to apply?
```

---

## 4. `AUDIT{` Finding Template
```markdown
- **[SEV: Critical | High | Medium | Low]** **<Title>** *(Confirmed Defect | Risk)*
  - **Evidence:** `path/to/file.ts:L##` — <verified behavior>
  - **Impact:** <gameplay, security, dupe, quota, perf, or save-corruption impact>
  - **Recommendation:** <smallest reliable fix>
```

---

## 5. Lesson / Postmortem Entry Template (`/.agent/memory/lessons.md`)
```markdown
- **[L-###]** *Area* | **Symptom:** <what failed> -> **Root Cause:** <true cause> -> **Guardrail:** <permanent check/rule to prevent recurrence>. *(Ref: `file`)*
```

---

## 6. `AUTO{` Compiled Workflow Header (Compact)
```markdown
**`AUTO{` Route:** <Matched Workflow `X{` | Compiled Custom Workflow>
**Stages:** 1. <Stage> -> 2. <Stage> -> [Approval Gate] -> 3. <Stage> -> 4. Verify
**Active Skills/Lenses:** <concise list>
```
