# Runbook 04: Pre-Flight & Post-Flight QA Matrix

> Quick verification gate before proposing (`Pre-Flight`) and before delivering (`Post-Flight`).

---

## Pre-Flight Checklist (Before Presenting Proposal)
- [ ] Inspected live source files (never guessed from filenames or stale docs).
- [ ] Checked `/.agent/memory/decisions.md`, `exclusions.md`, and `lessons.md` for conflicts or past traps.
- [ ] Traced all applicable rows in `/.agent/logic/02-impact-and-dependency-matrix.md`.
- [ ] Verified changes preserve modular boundaries (`server/domains/*`, `src/game/*Art.ts`, `src/components/hud/`, `src/components/admin/`).
- [ ] Ran applicable Adversarial Lenses (`Red-Team`, `Legacy-Save`, `Performance`, `Mobile Ergonomics`).
- [ ] Confirmed explicit exclusions and smallest reliable scope.

## Post-Flight QA Matrix (Before Final Completion Report)
- [ ] **TypeScript Lint (`lint_applet` / `tsc --noEmit`):** Zero introduced errors.
- [ ] **Production Build (`compile_applet` / `vite build`):** Clean bundle; sprite manifest succeeds; zero `/.agent/` files in `dist/`.
- [ ] **Targeted Unit Tests (`tsx --test ...`):** All relevant pure-logic and contract tests pass.
- [ ] **Integration / Security Checks (when server/WS/economy touched):** Anti-dupe, bounds validation, lock permissions, and WS hardening pass.
- [ ] **Vertical Parity:** Catalog -> Rules/Compartments -> 16×16 Art -> World & Live Modular Character Avatars -> Sync -> Hydration -> Admin all verified.
- [ ] **Mobile & Desktop Check:** Portrait + Landscape compartmentalization, safe areas, touch targets, and desktop parity considered/verified.
- [ ] **Cleanliness & Live Safety:** No live sessions kicked; no test accounts/worlds persisted; no unrelated code modified.
- [ ] **Honest Disclosure:** Every unrun or manual check explicitly listed in Section 5 of the 6-Section Completion Report.
