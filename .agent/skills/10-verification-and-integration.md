# Deep Skill 10: Deterministic Testing, Verification & Vertical Integration

> Covers Skills 32–34: Deterministic Testing, Build/Lint/Runtime Verification, Vertical Integration Auditing.

---

## 1. Pure-Logic Extraction & Fast Deterministic Tests
- Extract sorting, filtering, compartment routing, fishing math, rig socket math, XP/economy formulas, and layout helpers into pure `.ts` modules paired with colocated `node:test` files (`*.test.ts`), following existing Alteria patterns:
  - `src/game/tileRegistry.test.ts`, `rifts.test.ts`, `fishing.test.ts`, `fishingReelerMath.test.ts`, `crops.test.ts`, `wearableHandItemArt.test.ts`, `world.test.ts`, `npcStandArt.test.ts`, `orientation.test.ts`, `haptics.test.ts`, `authTransitionController.test.ts`, `worldTransitionController.test.ts`
  - `src/components/hud/inventoryCompartments.test.ts`, `hotbarAssign.test.ts`, `hotbarPrimaryHold.test.ts`, `profileWindowLogic.test.ts`, `topHudReactiveValues.test.ts`, `fishingSliderMath.test.ts`
  - `src/components/admin/adminDirectory.test.ts`, `adminUsersDirectory.test.ts`, `adminWorkspaceLayout.test.ts`, `announcementStudioTools.test.ts`, `overlayStack.test.ts`
  - `src/components/hub/hubLogic.test.ts`
- Use deterministic seeds for world-gen, loot, and fishing tests—never rely on flaky wall-clock sleeps when pure math can be injected.

## 2. Final Verification Protocol
- Co-execute `compile_applet` (`vite build`) and `lint_applet` (`tsc --noEmit`) on final verification of code changes.
- Run targeted unit tests (`tsx --test ...`) and `npm run test:fast` (and `tests/*.test.ts` integration suites when server/WS/lock/economy behavior changed).
- Confirm zero live user sessions are disrupted and zero test accounts/worlds remain (`purgeAllTestingAccountsAndWorlds()`).
- Classify every result honestly: **Passed**, **Failed (Introduced vs. Pre-Existing vs. Environment)**, **Skipped**, and **Unverified**.

## 3. Vertical Integration Sign-Off
Before marking any gameplay/item/wearable/UI feature complete, cross-check `/.agent/logic/02-impact-and-dependency-matrix.md` and `/.agent/runbooks/04-pre-and-post-flight-qa.md` to confirm zero disconnected layers.
