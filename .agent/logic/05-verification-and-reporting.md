# Logic 05: Verification Ladder & Honest Reporting

> Ensures every code/config change is verified cleanly and reported with complete honesty.

---

## 1. Alteria Verification Ladder
Select the narrowest high-signal checks matching the blast radius (always finishing write tasks with TypeScript lint + build):

1. **TypeScript Lint (`lint_applet` / `npm run lint` -> `tsc --noEmit`):** Mandatory on final check of any TypeScript/React/server edit.
2. **Production Build (`compile_applet` / `npm run build` -> `vite build`):** Mandatory on final check; also verifies `alteria-sprite-asset-pipeline` succeeds cleanly.
3. **Targeted Colocated Unit Tests (`tsx --test <file>`):**
   - `src/game/tileRegistry.test.ts`
   - `src/game/rifts.test.ts`
   - `src/game/fishing.test.ts` & `src/game/fishingReelerMath.test.ts`
   - `src/game/crops.test.ts`
   - `src/game/wearableHandItemArt.test.ts`
   - `src/game/world.test.ts` & `src/game/npcStandArt.test.ts`
   - `src/game/authTransitionController.test.ts` & `src/game/worldTransitionController.test.ts`
   - `src/game/orientation.test.ts` & `src/game/haptics.test.ts`
   - `src/components/hud/inventoryCompartments.test.ts`, `hotbarAssign.test.ts`, `hotbarPrimaryHold.test.ts`, `profileWindowLogic.test.ts`, `topHudReactiveValues.test.ts`, `fishingSliderMath.test.ts`
   - `src/components/admin/adminDirectory.test.ts`, `adminUsersDirectory.test.ts`, `adminWorkspaceLayout.test.ts`, `announcementStudioTools.test.ts`, `overlayStack.test.ts`
   - `src/components/hub/hubLogic.test.ts`
4. **Fast Suite (`npm run test:fast`):** Runs `catalogArt30`, `farmableBlocksArt`, `gem-sorting-sizing`, `tree-growth`, `crack-datasets-trader-worlds`, `alteria-wearables-farmables`.
5. **Integration Suite (`npm run test:integration` or targeted `tests/*.test.ts`):** For server domains, WebSockets, locks, ATM/VaultBox, portals/wings, or admin tooling—always ensuring no live sessions are kicked and no test accounts/worlds persist.
6. **Firestore Rules Validation:** When `firestore.rules` changes, load the Firebase skill and validate rules before deployment.

---

## 2. Failure Classification Rubric
Never lump errors together or hide failures. Always classify every failure into one of four buckets:
- **Introduced:** Caused by current task edits -> MUST be fixed before declaring completion.
- **Pre-Existing:** Verified to exist before current edits (with evidence) -> disclose honestly without silently expanding scope.
- **Environment / External:** Missing live credentials, external port conflict, or sandbox limitation -> state cause and next step clearly.
- **Unverified:** Checks not executed (e.g., manual mobile Safari touch verification) -> state explicitly under Section 5 of the Completion Report.

---

## 3. Completion Report Enforcement
Every completed write workflow (`BUILD{`, `INTEGRATE{`, `DEBUG{`, `REFACTOR{`, `OPTIMIZE{`, `CONTENT{`, or write-phase `AUTO{`) MUST end with the exact **6-Section Completion Report** in `/.agent/templates/all-templates.md` §2.
