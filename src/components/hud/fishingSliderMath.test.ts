import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSlideHandleRailPct,
  computeSlideLeverNormX,
  formatMinimalBarPercent,
  formatMinimalHealthLeft,
} from './fishingSliderMath.ts';

test('computeSlideLeverNormX maps pointer coordinates across grooved rail with inset clamping', () => {
  // Rail from x=100 to x=500 (width 400), inset=20 -> active span [120, 480] (360px)
  assert.equal(computeSlideLeverNormX(120, 100, 400, 20), 0);
  assert.equal(computeSlideLeverNormX(300, 100, 400, 20), 0.5);
  assert.equal(computeSlideLeverNormX(480, 100, 400, 20), 1);

  // Out-of-bounds clamp cleanly to [0, 1]
  assert.equal(computeSlideLeverNormX(40, 100, 400, 20), 0);
  assert.equal(computeSlideLeverNormX(560, 100, 400, 20), 1);

  // Degenerate width returns centered 0.5 safely
  assert.equal(computeSlideLeverNormX(200, 100, 0, 20), 0.5);
});

test('computeSlideHandleRailPct keeps thumb handle inside end-cap bounds', () => {
  assert.equal(computeSlideHandleRailPct(0, 6), 6);
  assert.equal(computeSlideHandleRailPct(0.5, 6), 50);
  assert.equal(computeSlideHandleRailPct(1, 6), 94);
  assert.equal(computeSlideHandleRailPct(-0.4, 6), 6);
  assert.equal(computeSlideHandleRailPct(1.8, 6), 94);
});

test('formatMinimalBarPercent produces clean integer percentages clamped to 0%-100%', () => {
  assert.equal(formatMinimalBarPercent(0), '0%');
  assert.equal(formatMinimalBarPercent(0.844), '84%');
  assert.equal(formatMinimalBarPercent(0.846), '85%');
  assert.equal(formatMinimalBarPercent(1), '100%');
  assert.equal(formatMinimalBarPercent(-0.2), '0%');
  assert.equal(formatMinimalBarPercent(1.4), '100%');
});

test('formatMinimalHealthLeft produces compact remaining HP values without visual clutter', () => {
  assert.equal(formatMinimalHealthLeft(0), '0');
  assert.equal(formatMinimalHealthLeft(-3), '0');
  assert.equal(formatMinimalHealthLeft(4.26), '4.3');
  assert.equal(formatMinimalHealthLeft(42.0), '42');
  assert.equal(formatMinimalHealthLeft(42.54), '42.5');
  assert.equal(formatMinimalHealthLeft(100), '100');
});
