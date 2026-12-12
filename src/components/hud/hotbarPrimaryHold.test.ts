import assert from 'node:assert/strict';
import test from 'node:test';
import { ITEM_IDS } from '../../game/catalogIds.ts';
import {
  advancePrimaryHold,
  beginPrimaryHold,
  cancelPrimaryHold,
  computePrimaryHoldProgress,
  consumePrimaryClickSuppression,
  createInitialPrimaryHoldState,
  HOTBAR_PRIMARY_HOLD_MS,
  HOTBAR_RADIAL_SEGMENTS,
  isPrimaryHoldUnequipEligible,
  releasePrimaryHold,
} from './hotbarPrimaryHold.ts';

test('Slot 1 hold eligibility: worn tool eligible only when Wrench is not active and tool != bare Fist', () => {
  assert.equal(HOTBAR_PRIMARY_HOLD_MS, 400);
  assert.equal(HOTBAR_RADIAL_SEGMENTS, 12);

  // Bare Fist -> no-op
  assert.equal(isPrimaryHoldUnequipEligible(undefined, ITEM_IDS.FIST), false);
  assert.equal(isPrimaryHoldUnequipEligible(null, ITEM_IDS.FIST), false);
  assert.equal(isPrimaryHoldUnequipEligible(ITEM_IDS.FIST, ITEM_IDS.FIST), false);

  // Worn tool while selected -> eligible
  assert.equal(isPrimaryHoldUnequipEligible(ITEM_IDS.IRON_PICKAXE, ITEM_IDS.IRON_PICKAXE), true);
  assert.equal(isPrimaryHoldUnequipEligible(ITEM_IDS.HOBBYIST_FISHING_ROD, ITEM_IDS.HOBBYIST_FISHING_ROD), true);

  // Worn tool exists, but Wrench is currently selected in Slot 1 -> strictly no-op!
  assert.equal(isPrimaryHoldUnequipEligible(ITEM_IDS.IRON_PICKAXE, ITEM_IDS.WRENCH), false);
  assert.equal(isPrimaryHoldUnequipEligible(ITEM_IDS.HOBBYIST_FISHING_ROD, ITEM_IDS.WRENCH), false);
});

test('Radial countdown clamps to 0..99% up to 399ms and triggers exact unequip at >= 400ms', () => {
  assert.deepEqual(computePrimaryHoldProgress(0, false), {
    active: false,
    ratio: 0,
    pct: 0,
    completed: false,
    activeSegments: 0,
    phaseColor: 'cyan',
  });

  const mid = computePrimaryHoldProgress(200, true);
  assert.equal(mid.active, true);
  assert.equal(mid.pct, 50);
  assert.equal(mid.completed, false);
  assert.equal(mid.phaseColor, 'cyan');
  assert.equal(mid.activeSegments, 6);

  const justBefore = computePrimaryHoldProgress(399, true);
  assert.equal(justBefore.active, true);
  assert.equal(justBefore.pct, 99);
  assert.equal(justBefore.completed, false);
  assert.equal(justBefore.phaseColor, 'gold');
  assert.equal(justBefore.activeSegments, 11);

  const atBoundary = computePrimaryHoldProgress(400, true);
  assert.equal(atBoundary.active, true);
  assert.equal(atBoundary.pct, 100);
  assert.equal(atBoundary.completed, true);
  assert.equal(atBoundary.phaseColor, 'gold');
  assert.equal(atBoundary.activeSegments, 12);
});

test('Hold state machine: <400ms release allows tap toggle; >=400ms triggers unequip and suppresses trailing click', () => {
  let state = createInitialPrimaryHoldState();

  // Short tap (250ms) -> does NOT trigger unequip, does NOT suppress tap toggle click
  state = beginPrimaryHold(state, 1, 1000, true);
  let tick = advancePrimaryHold(state, 1250, true);
  state = tick.state;
  assert.equal(tick.triggeredUnequip, false);

  let rel = releasePrimaryHold(state, 1, 1260, true);
  state = rel.state;
  assert.equal(rel.triggeredUnequip, false);
  let clickCheck = consumePrimaryClickSuppression(state);
  assert.equal(clickCheck.suppressed, false);
  state = clickCheck.state;

  // Full hold hitting 399ms -> still no trigger; 400ms -> exact unequip trigger + suppresses click
  state = beginPrimaryHold(state, 2, 2000, true);
  tick = advancePrimaryHold(state, 2399, true);
  state = tick.state;
  assert.equal(tick.triggeredUnequip, false);
  assert.equal(state.completed, false);

  tick = advancePrimaryHold(state, 2400, true);
  state = tick.state;
  assert.equal(tick.triggeredUnequip, true);
  assert.equal(state.completed, true);
  assert.equal(state.suppressNextClick, true);

  // Releasing after completion does not fire a second unequip and keeps click suppressed
  rel = releasePrimaryHold(state, 2, 2450, true);
  state = rel.state;
  assert.equal(rel.triggeredUnequip, false);
  assert.equal(state.suppressNextClick, true);

  clickCheck = consumePrimaryClickSuppression(state);
  assert.equal(clickCheck.suppressed, true);
  state = clickCheck.state;
  assert.equal(consumePrimaryClickSuppression(state).suppressed, false);
});

test('Pointer leave/cancel, Wrench mode, and multi-pointer overlap safeguards', () => {
  let state = createInitialPrimaryHoldState();

  // Overlapping pointer ID while another pointer holds Slot 1 -> ignored cleanly
  state = beginPrimaryHold(state, 10, 5000, true);
  state = beginPrimaryHold(state, 11, 5100, true);
  assert.equal(state.activePointerId, 10);
  assert.equal(state.startedAtMs, 5000);

  // Wrong pointer cancel -> ignored
  state = cancelPrimaryHold(state, 11);
  assert.equal(state.activePointerId, 10);

  // Real pointer leave/cancel -> resets hold cleanly & suppresses accidental click
  state = cancelPrimaryHold(state, 10);
  assert.equal(state.activePointerId, null);
  assert.equal(state.elapsedMs, 0);
  assert.equal(state.suppressNextClick, true);
  state = consumePrimaryClickSuppression(state).state;

  // Switching to Wrench mid-hold aborts timer immediately
  state = beginPrimaryHold(state, 12, 6000, true);
  const aborted = advancePrimaryHold(state, 6450, false);
  assert.equal(aborted.triggeredUnequip, false);
  assert.equal(aborted.state.activePointerId, null);
});
