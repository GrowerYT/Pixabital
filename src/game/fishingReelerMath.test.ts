import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_REELER_MATH_CONFIG,
  DEFAULT_REELER_MAX_ANGULAR_SPEED_RAD,
  DEFAULT_REELER_MAX_RADIUS_RATIO,
  DEFAULT_REELER_MIN_TRACK_RADIUS_RATIO,
  TWO_PI,
  beginReelerDrag,
  ccwAngleToRailPoint,
  createReelerDragState,
  endReelerDrag,
  evaluateReelerAngleStep,
  evaluateReelerPointerStep,
  isPointerOnReelerTrack,
  normalizeAngle0To2Pi,
  screenOffsetToCcwAngle,
  stepReelerDrag,
  stepReelerLagFade,
} from './fishingReelerMath.ts';

test('Reeler geometry maps 12/9/6/3 o-clock screen offsets to exact counterclockwise angles and rail points', () => {
  assert.ok(Math.abs(screenOffsetToCcwAngle(0, -40) - 0) < 1e-6, '12 o-clock must be 0 rad');
  assert.ok(
    Math.abs(screenOffsetToCcwAngle(-40, 0) - Math.PI * 0.5) < 1e-6,
    '9 o-clock must be π/2 rad'
  );
  assert.ok(Math.abs(screenOffsetToCcwAngle(0, 40) - Math.PI) < 1e-6, '6 o-clock must be π rad');
  assert.ok(
    Math.abs(screenOffsetToCcwAngle(40, 0) - Math.PI * 1.5) < 1e-6,
    '3 o-clock must be 3π/2 rad'
  );

  // Round-trip projection onto rail circle (cx=56, cy=56, r=39)
  const cx = 56;
  const cy = 56;
  const r = 39;
  const p12 = ccwAngleToRailPoint(0, cx, cy, r);
  assert.ok(Math.abs(p12.x - 56) < 1e-6 && Math.abs(p12.y - 17) < 1e-6);
  const p9 = ccwAngleToRailPoint(Math.PI * 0.5, cx, cy, r);
  assert.ok(Math.abs(p9.x - 17) < 1e-6 && Math.abs(p9.y - 56) < 1e-6);
  const p6 = ccwAngleToRailPoint(Math.PI, cx, cy, r);
  assert.ok(Math.abs(p6.x - 56) < 1e-6 && Math.abs(p6.y - 95) < 1e-6);
  const p3 = ccwAngleToRailPoint(Math.PI * 1.5, cx, cy, r);
  assert.ok(Math.abs(p3.x - 95) < 1e-6 && Math.abs(p3.y - 56) < 1e-6);
});

test('Reeler accepts continuous counterclockwise motion, rejects clockwise motion, and enforces hollow-center deadzone', () => {
  const rodDamagePower = 40;

  // Counterclockwise step from 12 o'clock (0 rad) to 0.5 rad (moving toward 9 o'clock)
  const ccwStep = evaluateReelerAngleStep(0, 0.5, 0.2, rodDamagePower);
  assert.equal(ccwStep.accepted, true);
  assert.ok(Math.abs(ccwStep.deltaCcwRad - 0.5) < 1e-6);
  assert.ok(Math.abs(ccwStep.nextPinAngleRad - 0.5) < 1e-6);
  // Angular speed 2.5 rad/s < baseAngularSpeedRad (4.71), so speedMultiplier === 1.0
  assert.equal(ccwStep.speedMultiplier, 1.0);
  assert.ok(
    Math.abs(ccwStep.damageDealt - (0.5 / TWO_PI) * rodDamagePower) < 1e-6,
    'Continuous fractional damage must equal (deltaCcw / 2π) * rodDamagePower * speedMultiplier'
  );

  // Clockwise step from 0.5 rad back toward 0.2 rad -> strictly rejected with 0 damage & immobile pin
  const cwStep = evaluateReelerAngleStep(0.5, 0.2, 0.1, rodDamagePower);
  assert.equal(cwStep.accepted, false);
  assert.equal(cwStep.rejectedReason, 'clockwise_or_zero');
  assert.equal(cwStep.damageDealt, 0);
  assert.equal(cwStep.nextPinAngleRad, 0.5);

  // Hollow-center pointer inside minRadiusRatio -> strictly rejected without moving pin
  const hollow = evaluateReelerPointerStep(
    0.5,
    { dx: 3, dy: -2, radius: 40, dtSec: 0.016 },
    rodDamagePower
  );
  assert.equal(hollow.accepted, false);
  assert.equal(hollow.rejectedReason, 'hollow_center');
  assert.equal(hollow.damageDealt, 0);
  assert.equal(hollow.nextPinAngleRad, 0.5);
});

test('Reeler wraps seamlessly across the 360°/0° boundary and blocks across-circle teleporting', () => {
  const rodDamagePower = 36;
  const nearTopBeforeWrap = TWO_PI - 0.2;
  const pastTopAfterWrap = 0.25;

  // Crossing 12 o'clock counterclockwise from (2π - 0.2) to 0.25 = +0.45 rad continuous step
  const wrapStep = evaluateReelerAngleStep(nearTopBeforeWrap, pastTopAfterWrap, 0.15, rodDamagePower);
  assert.equal(wrapStep.accepted, true);
  assert.ok(Math.abs(wrapStep.deltaCcwRad - 0.45) < 1e-6);
  assert.ok(Math.abs(wrapStep.nextPinAngleRad - 0.25) < 1e-6);
  assert.ok(wrapStep.damageDealt > 0);

  // Trying to teleport straight across circle (e.g., 0 rad -> 2.8 rad in one sample) is blocked
  const teleport = evaluateReelerAngleStep(0, 2.8, 0.016, rodDamagePower);
  assert.equal(teleport.accepted, false);
  assert.equal(teleport.rejectedReason, 'teleport_guard');
  assert.equal(teleport.damageDealt, 0);
  assert.equal(teleport.nextPinAngleRad, 0);
});

test('Reeler faster counterclockwise dragging increases damage multiplier up to hard cap without exploiting', () => {
  const rodDamagePower = 50;
  // Slow drag: 0.4 rad in 0.2s = 2.0 rad/s (below baseAngularSpeedRad) -> 1.0x
  const slow = evaluateReelerAngleStep(0, 0.4, 0.2, rodDamagePower);
  // Brisk drag: 0.4 rad in 0.05s = 8.0 rad/s -> > 1.0x and <= cap
  const brisk = evaluateReelerAngleStep(0, 0.4, 0.05, rodDamagePower);
  // Extreme drag: 1.0 rad in 0.008s -> capped strictly at speedMultiplierCap
  const extreme = evaluateReelerAngleStep(0, 1.0, 0.008, rodDamagePower);

  assert.equal(slow.speedMultiplier, 1.0);
  assert.ok(brisk.speedMultiplier > slow.speedMultiplier);
  assert.ok(brisk.damageDealt > slow.damageDealt);
  assert.equal(extreme.speedMultiplier, DEFAULT_REELER_MATH_CONFIG.speedMultiplierCap);

  // Full 360° rotation in 16 smooth slow steps sums to exact rodDamagePower
  let angle = 0;
  let totalDamage = 0;
  const steps = 16;
  const delta = TWO_PI / steps;
  for (let i = 0; i < steps; i++) {
    const nextAngle = normalizeAngle0To2Pi(angle + delta);
    const out = evaluateReelerAngleStep(angle, nextAngle, 0.25, rodDamagePower);
    assert.equal(out.accepted, true);
    angle = out.nextPinAngleRad;
    totalDamage += out.damageDealt;
  }
  assert.ok(
    Math.abs(totalDamage - rodDamagePower) < 1e-5,
    `Full 360° slow rotation must deal exact rodDamagePower (${rodDamagePower}), got ${totalDamage}`
  );
});

test('Reeler automatic rotational distance calculation splits fractional damage with 4-decimal precision', async () => {
  const { roundTo4Decimals, formatDecimalPrecision } = await import('./fishingReelerMath.ts');

  assert.equal(roundTo4Decimals(12.3456789), 12.3457);
  assert.equal(roundTo4Decimals(0.00014), 0.0001);
  assert.equal(formatDecimalPrecision(34.5, 2, 4), '34.50');
  assert.equal(formatDecimalPrecision(34.56789, 2, 4), '34.5679');

  // Sub-degree rotation (0.0025 rad) with 4-decimal rodDamagePower (37.4567)
  const preciseRodDamage = 37.4567;
  const microStep = evaluateReelerAngleStep(0, 0.0025, 0.05, preciseRodDamage);
  assert.equal(microStep.accepted, true);
  assert.ok(Math.abs(microStep.rotationFraction - 0.0025 / TWO_PI) < 1e-6);
  assert.ok(
    Math.abs(microStep.damageDealt - (0.0025 / TWO_PI) * preciseRodDamage) < 1e-5,
    'Sub-degree counterclockwise rotation must split damage with decimal precision'
  );

  // Split 1 full 360° revolution into 73 unequal fractional steps and verify exact sum
  let currentAngle = 0;
  let accumulatedFraction = 0;
  let accumulatedDamage = 0;
  const stepCount = 73;
  const stepRad = TWO_PI / stepCount;
  for (let i = 0; i < stepCount; i++) {
    const nextAngle = normalizeAngle0To2Pi(currentAngle + stepRad);
    const stepRes = evaluateReelerAngleStep(currentAngle, nextAngle, 0.1, preciseRodDamage);
    assert.equal(stepRes.accepted, true);
    currentAngle = stepRes.nextPinAngleRad;
    accumulatedFraction += stepRes.rotationFraction;
    accumulatedDamage += stepRes.damageDealt;
  }
  assert.equal(roundTo4Decimals(accumulatedFraction), 1);
  assert.equal(roundTo4Decimals(accumulatedDamage), preciseRodDamage);
});

test('Reeler drag pace limiter lags pin behind overspeed input, preserves frame-rate invariance, and decays lag safely', () => {
  const rodDamagePower = 40;
  const cap = DEFAULT_REELER_MAX_ANGULAR_SPEED_RAD; // ~9.4248 rad/s

  const toSample = (angleRad: number, dtSec: number, radius = 100) => ({
    dx: -Math.sin(angleRad) * 80,
    dy: -Math.cos(angleRad) * 80,
    radius,
    dtSec,
  });

  // 1. Frame-rate invariance: spinning at constant overspeed (18 rad/s) over 0.5s across 60Hz vs 120Hz vs 240Hz
  // must yield identical accepted travel (cap * 0.5s) and identical total damage!
  const runAtHz = (hz: number) => {
    const dt = 1 / hz;
    const steps = Math.round(0.5 * hz);
    let state = createReelerDragState(0);
    state = beginReelerDrag(state, { dx: 0, dy: -80, radius: 100 });
    let pointerAngle = 0;
    let totalAccepted = 0;
    let totalDmg = 0;
    for (let i = 0; i < steps; i++) {
      pointerAngle += 18 * dt;
      const res = stepReelerDrag(state, toSample(pointerAngle, dt), rodDamagePower);
      state = res.state;
      totalAccepted += res.deltaCcwRad;
      totalDmg += res.damageDealt;
    }
    return { totalAccepted, totalDmg, state };
  };

  const r60 = runAtHz(60);
  const r120 = runAtHz(120);
  const r240 = runAtHz(240);
  const expectedAccepted = cap * 0.5;
  assert.ok(Math.abs(r60.totalAccepted - expectedAccepted) < 0.02);
  assert.ok(Math.abs(r120.totalAccepted - expectedAccepted) < 0.02);
  assert.ok(Math.abs(r240.totalAccepted - expectedAccepted) < 0.02);
  assert.ok(Math.abs(r60.totalDmg - r240.totalDmg) < 0.05, 'Overspeed capped damage must be frame-rate invariant');
  assert.ok(r60.state.lagDeltaRad > 1.0, 'Fast 18 rad/s drag vs 9.4248 cap must accumulate visible lag');
  assert.ok(r60.state.overSpeedRatio > 0.4, 'overSpeedRatio must track overspeed excess');

  // 2. Overspeed telemetry cooldown gating
  let statePulse = beginReelerDrag(createReelerDragState(0), { dx: 0, dy: -80, radius: 100 });
  const p1 = stepReelerDrag(statePulse, toSample(0.5, 0.016), rodDamagePower);
  statePulse = p1.state;
  const p2 = stepReelerDrag(statePulse, toSample(1.0, 0.016), rodDamagePower);
  assert.equal(p1.emitOverspeedPulse, true);
  assert.equal(p2.emitOverspeedPulse, false, 'Overspeed pulse must obey cooldownMs before firing again');

  // 3. Stalled frame gap (> maxDtGapSec) resets baseline cleanly without false damage or teleport
  let stalled = beginReelerDrag(createReelerDragState(0), { dx: 0, dy: -80, radius: 100 });
  const gapRes = stepReelerDrag(stalled, toSample(1.4, 0.5), rodDamagePower);
  assert.equal(gapRes.accepted, false);
  assert.equal(gapRes.damageDealt, 0);
  assert.equal(gapRes.state.reelerPinAngleRad, 0);

  // 4. endReelerDrag + stepReelerLagFade decay lag back to 0 without moving pin or dealing damage
  const beforeEndPin = r60.state.reelerPinAngleRad;
  let ended = endReelerDrag(r60.state);
  assert.equal(ended.active, false);
  assert.equal(ended.reelerPinAngleRad, beforeEndPin);
  ended = stepReelerLagFade(ended, 0.15);
  assert.ok(ended.lagDeltaRad < r60.state.lagDeltaRad);
  for (let i = 0; i < 10; i++) ended = stepReelerLagFade(ended, 0.1);
  assert.equal(ended.lagDeltaRad, 0);
  assert.equal(ended.overSpeedRatio, 0);
  assert.equal(ended.reelerPinAngleRad, beforeEndPin);
});

test('Strict Reeler track confinement rejects pointer downs and drags inside center hub or outside outer rim', () => {
  const radius = 100;
  const rodDamagePower = 40;

  // Verify zone classification boundaries
  const innerHit = isPointerOnReelerTrack(0, -(DEFAULT_REELER_MIN_TRACK_RADIUS_RATIO * radius - 2), radius);
  assert.equal(innerHit.onTrack, false);
  assert.equal(innerHit.zone, 'hollow_center');

  const trackHit = isPointerOnReelerTrack(0, -90, radius);
  assert.equal(trackHit.onTrack, true);
  assert.equal(trackHit.zone, 'on_track');

  const outerHit = isPointerOnReelerTrack(0, -(DEFAULT_REELER_MAX_RADIUS_RATIO * radius + 4), radius);
  assert.equal(outerHit.onTrack, false);
  assert.equal(outerHit.zone, 'outside_track');

  // evaluateReelerPointerStep outside outer rim -> rejected with 'outside_track'
  const outsideStep = evaluateReelerPointerStep(
    0.4,
    { dx: -145, dy: 0, radius, dtSec: 0.016 },
    rodDamagePower
  );
  assert.equal(outsideStep.accepted, false);
  assert.equal(outsideStep.rejectedReason, 'outside_track');
  assert.equal(outsideStep.damageDealt, 0);
  assert.equal(outsideStep.nextPinAngleRad, 0.4);

  // beginReelerDrag off-track must not activate or set baseline
  const offStart = beginReelerDrag(createReelerDragState(0), { dx: 0, dy: -150, radius });
  assert.equal(offStart.active, false);
  assert.equal(offStart.hasBaseline, false);

  // Valid drag on track that strays outside the outer track rim must reject and drop baseline
  let state = beginReelerDrag(createReelerDragState(0), { dx: 0, dy: -85, radius });
  assert.equal(state.active, true);
  assert.equal(state.hasBaseline, true);

  const strayOut = stepReelerDrag(state, { dx: -145, dy: -40, radius, dtSec: 0.016 }, rodDamagePower);
  assert.equal(strayOut.accepted, false);
  assert.equal(strayOut.rejectedReason, 'outside_track');
  assert.equal(strayOut.damageDealt, 0);
  assert.equal(strayOut.state.hasBaseline, false);
});



