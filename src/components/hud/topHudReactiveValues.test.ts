import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BALANCE_HOLD_MS,
  computeSafeProgressPct,
  createInitialReactiveHudTrackerState,
  deriveXpAwardDelta,
  diffTopHudValues,
  getActiveReactiveIndicatorsList,
  getCategoryHoldDurationMs,
  getReactiveIndicatorCategory,
  getReactiveIndicatorPhase,
  LEGACY_XP_HOLD_MS,
  MASTERY_COIN_HOLD_MS,
  partitionReactiveIndicatorsByZone,
  pruneExpiredReactiveIndicators,
  REACTIVE_INDICATOR_EXIT_MS,
  rectsIntersectWithGap,
  resolveThreeZoneHudLayout,
  validateProgressRatio,
  type TopHudValuesSnapshot,
} from './topHudReactiveValues.ts';

function makeSnapshot(overrides: Partial<TopHudValuesSnapshot> = {}): TopHudValuesSnapshot {
  return {
    gems: overrides.gems ?? 100,
    alterbits: overrides.alterbits ?? 50,
    pixobytes: overrides.pixobytes ?? 5,
    level: overrides.level ?? 3,
    xp: overrides.xp ?? 120,
    cropMasteryLevel: overrides.cropMasteryLevel ?? 2,
    cropMasteryXp: overrides.cropMasteryXp ?? 40,
    farmablockMasteryLevel: overrides.farmablockMasteryLevel ?? 1,
    farmablockMasteryXp: overrides.farmablockMasteryXp ?? 10,
    ...overrides,
  };
}

test('3-tier taxonomy maps currencies to balance, player_xp to legacy_xp, and masteries to mastery_xp', () => {
  assert.equal(getReactiveIndicatorCategory('gems'), 'balance');
  assert.equal(getReactiveIndicatorCategory('alterbits'), 'balance');
  assert.equal(getReactiveIndicatorCategory('pixobytes'), 'balance');
  assert.equal(getReactiveIndicatorCategory('player_xp'), 'legacy_xp');
  assert.equal(getReactiveIndicatorCategory('crop_xp'), 'mastery_xp');
  assert.equal(getReactiveIndicatorCategory('farmablock_xp'), 'mastery_xp');

  assert.equal(getCategoryHoldDurationMs('balance'), BALANCE_HOLD_MS);
  assert.equal(getCategoryHoldDurationMs('legacy_xp'), LEGACY_XP_HOLD_MS);
  assert.equal(getCategoryHoldDurationMs('mastery_xp'), MASTERY_COIN_HOLD_MS);
});

test('validateProgressRatio and computeSafeProgressPct never return false 100% or NaN on invalid nextLevelXp', () => {
  assert.equal(computeSafeProgressPct(50, 200), 25);
  assert.equal(computeSafeProgressPct(250, 200), 100);
  assert.equal(computeSafeProgressPct(-15, 200), 0);

  // Critical Correction 3: Missing, zero, negative, NaN, or Infinite nextLevelXp must return 0 (ratioAvailable: false), never 100%
  for (const invalidNext of [0, -100, undefined, null, Number.NaN, Number.POSITIVE_INFINITY]) {
    const res = validateProgressRatio(85, invalidNext);
    assert.equal(res.pct, 0);
    assert.equal(res.ratioAvailable, false);
    assert.equal(res.nextXpSafe, null);
    assert.equal(computeSafeProgressPct(85, invalidNext), 0);
  }

  // Max-level capped progression returns 100% with isCapped: true
  const capped = validateProgressRatio(0, 0, true);
  assert.equal(capped.pct, 100);
  assert.equal(capped.ratioAvailable, true);
  assert.equal(capped.isCapped, true);
});

test('deriveXpAwardDelta accurately sums XP across 0, 1, and multiple level-ups and never fabricates +1', () => {
  const thresholds: Record<number, number> = {
    1: 100,
    2: 150,
    3: 220,
    4: 300,
  };
  const getReq = (lvl: number) => thresholds[lvl];

  // 0 level-ups: Lv.1 (30/100) -> Lv.1 (75/100) => +45 XP
  const zeroLvl = deriveXpAwardDelta({
    prevLevel: 1,
    prevXp: 30,
    nextLevel: 1,
    nextXp: 75,
    getThresholdForLevel: getReq,
  });
  assert.deepEqual(zeroLvl, { delta: 45, deltaAvailable: true });

  // 1 level-up: Lv.1 (80/100) -> Lv.2 (25/150) => (100 - 80) + 25 = 45 XP
  const oneLvl = deriveXpAwardDelta({
    prevLevel: 1,
    prevXp: 80,
    nextLevel: 2,
    nextXp: 25,
    getThresholdForLevel: getReq,
  });
  assert.deepEqual(oneLvl, { delta: 45, deltaAvailable: true });

  // Multiple (2) level-ups: Lv.1 (80/100) -> Lv.3 (40/220) => (100 - 80) + 150 + 40 = 210 XP
  const twoLvls = deriveXpAwardDelta({
    prevLevel: 1,
    prevXp: 80,
    nextLevel: 3,
    nextXp: 40,
    getThresholdForLevel: getReq,
  });
  assert.deepEqual(twoLvls, { delta: 210, deltaAvailable: true });

  // Multiple (3) level-ups ending at 0 remainder: Lv.1 (50/100) -> Lv.4 (0/300) => 50 + 150 + 220 + 0 = 420 XP
  const threeLvls = deriveXpAwardDelta({
    prevLevel: 1,
    prevXp: 50,
    nextLevel: 4,
    nextXp: 0,
    getThresholdForLevel: getReq,
  });
  assert.deepEqual(threeLvls, { delta: 420, deltaAvailable: true });

  // Missing or invalid threshold data during level-up returns delta: null, deltaAvailable: false (never +1)
  const invalidThreshold = deriveXpAwardDelta({
    prevLevel: 1,
    prevXp: 80,
    nextLevel: 3,
    nextXp: 15,
    getThresholdForLevel: (lvl) => (lvl === 1 ? 100 : 0),
  });
  assert.deepEqual(invalidThreshold, { delta: null, deltaAvailable: false });
});

test('diffTopHudValues ignores initial hydration, applies category hold durations, and transitions active -> exiting -> pruned', () => {
  const base = makeSnapshot({ gems: 100, alterbits: 50 });
  const s0 = createInitialReactiveHudTrackerState(base);

  const s1 = diffTopHudValues(s0, base, 1000);
  assert.equal(getActiveReactiveIndicatorsList(s1, 1000).length, 0);

  const s2 = diffTopHudValues(s1, makeSnapshot({ gems: 125 }), 2000);
  const active = getActiveReactiveIndicatorsList(s2, 2000);
  assert.equal(active.length, 1);
  const gemInd = active[0]!;
  assert.equal(gemInd.kind, 'gems');
  assert.equal(gemInd.category, 'balance');
  assert.equal(gemInd.label, 'Gems');
  assert.equal(gemInd.previousSnapshotValue, 100);
  assert.equal(gemInd.lifecycleStartValue, 100);
  assert.equal(gemInd.displayFromValue, 100);
  assert.equal(gemInd.currentValue, 125);
  assert.equal(gemInd.delta, 25);
  assert.equal(gemInd.deltaAvailable, true);
  assert.equal(gemInd.hitCount, 1);
  assert.equal(gemInd.expiresAtMs, 2000 + BALANCE_HOLD_MS);
  assert.equal(gemInd.removeAtMs, 2000 + BALANCE_HOLD_MS + REACTIVE_INDICATOR_EXIT_MS);
  assert.equal(getReactiveIndicatorPhase(gemInd, 2000), 'active');

  const midExit = 2000 + BALANCE_HOLD_MS + Math.floor(REACTIVE_INDICATOR_EXIT_MS / 2);
  assert.equal(getReactiveIndicatorPhase(gemInd, midExit), 'exiting');
  const midPruned = pruneExpiredReactiveIndicators(s2, midExit);
  const midActiveList = getActiveReactiveIndicatorsList(midPruned, midExit);
  assert.equal(midActiveList.length, 1);
  assert.equal(midActiveList[0]?.exiting, true);

  const afterRemove = 2000 + BALANCE_HOLD_MS + REACTIVE_INDICATOR_EXIT_MS + 10;
  assert.equal(getReactiveIndicatorPhase(gemInd, afterRemove), 'expired');
  const pruned = pruneExpiredReactiveIndicators(s2, afterRemove);
  assert.equal(getActiveReactiveIndicatorsList(pruned, afterRemove).length, 0);
});

test('same-kind combo accumulation, opposite-direction currency spends, mid-exit revival, and post-expiry reset', () => {
  const base = makeSnapshot({ gems: 200, alterbits: 500 });
  let state = createInitialReactiveHudTrackerState(base);

  // 1. Gain +100 Gems at t=1000
  state = diffTopHudValues(state, makeSnapshot({ gems: 300, alterbits: 500 }), 1000, 3000, 400);
  let gem = state.indicators.gems!;
  assert.equal(gem.hitCount, 1);
  assert.equal(gem.delta, 100);
  assert.equal(gem.lifecycleStartValue, 200);
  assert.equal(gem.displayFromValue, 200);
  assert.equal(gem.currentValue, 300);

  // 2. Spend -40 Gems at t=2000 while active => algebraic net delta = +60
  state = diffTopHudValues(state, makeSnapshot({ gems: 260, alterbits: 500 }), 2000, 3000, 400);
  gem = state.indicators.gems!;
  assert.equal(gem.hitCount, 2);
  assert.equal(gem.delta, 60);
  assert.equal(gem.deltaAvailable, true);
  assert.equal(gem.lifecycleStartValue, 200);
  assert.equal(gem.displayFromValue, 300);
  assert.equal(gem.currentValue, 260);
  assert.equal(gem.lastGainAtMs, 2000);
  assert.equal(gem.expiresAtMs, 5000);

  // 3. Spend another -60 Gems at t=2500 => net delta = 0 (deltaAvailable: false)
  state = diffTopHudValues(state, makeSnapshot({ gems: 200, alterbits: 500 }), 2500, 3000, 400);
  gem = state.indicators.gems!;
  assert.equal(gem.hitCount, 3);
  assert.equal(gem.delta, 0);
  assert.equal(gem.deltaAvailable, false);
  assert.equal(gem.currentValue, 200);

  // 4. Spend -35 Gems during exit phase (expiresAtMs=5500, removeAtMs=5900) at t=5700 => revives in place!
  state = diffTopHudValues(state, makeSnapshot({ gems: 165, alterbits: 500 }), 5700, 3000, 400);
  gem = state.indicators.gems!;
  assert.equal(getReactiveIndicatorPhase(gem, 5700), 'active');
  assert.equal(gem.exiting, false);
  assert.equal(gem.hitCount, 4);
  assert.equal(gem.createdAtMs, 1000);
  assert.equal(gem.delta, -35);
  assert.equal(gem.deltaAvailable, true);
  assert.equal(gem.displayFromValue, 200);
  assert.equal(gem.currentValue, 165);

  // 5. After full removal (removeAtMs = 5700 + 3400 = 9100), change at t=9500 starts a brand-new lifecycle
  state = diffTopHudValues(state, makeSnapshot({ gems: 190, alterbits: 500 }), 9500, 3000, 400);
  gem = state.indicators.gems!;
  assert.equal(gem.hitCount, 1);
  assert.equal(gem.createdAtMs, 9500);
  assert.equal(gem.lifecycleStartValue, 165);
  assert.equal(gem.displayFromValue, 165);
  assert.equal(gem.currentValue, 190);
  assert.equal(gem.delta, 25);
});

test('multi-level XP rollovers and combo accumulation across Account Legacy XP, Crop Mastery, and Farmablock Mastery', () => {
  const playerReqs: Record<number, number> = { 3: 200, 4: 300, 5: 450 };
  const cropReqs: Record<number, number> = { 2: 100, 3: 160, 4: 240 };
  const farmaReqs: Record<number, number> = { 1: 80, 2: 140 };

  let state = createInitialReactiveHudTrackerState(
    makeSnapshot({
      level: 3,
      xp: 150,
      cropMasteryLevel: 2,
      cropMasteryXp: 70,
      farmablockMasteryLevel: 1,
      farmablockMasteryXp: 20,
    })
  );

  // Step 1 at t=1000:
  // - Player XP jumps 2 levels: Lv.3 (150/200) -> Lv.5 (90/450) => (200-150) + 300 + 90 = 440 XP
  // - Crop Mastery jumps 1 level: Lv.2 (70/100) -> Lv.3 (40/160) => (100-70) + 40 = 70 XP
  // - Farmablock Mastery gains within level: Lv.1 (20/80) -> Lv.1 (60/80) => +40 XP
  state = diffTopHudValues(
    state,
    makeSnapshot({
      level: 5,
      xp: 90,
      playerLevelThresholdResolver: (lvl) => playerReqs[lvl],
      cropMasteryLevel: 3,
      cropMasteryXp: 40,
      cropLevelThresholdResolver: (lvl) => cropReqs[lvl],
      farmablockMasteryLevel: 1,
      farmablockMasteryXp: 60,
      farmablockLevelThresholdResolver: (lvl) => farmaReqs[lvl],
    }),
    1000
  );

  const playerInd = state.indicators.player_xp!;
  assert.equal(playerInd.category, 'legacy_xp');
  assert.equal(playerInd.levelDelta, 2);
  assert.equal(playerInd.delta, 440);
  assert.equal(playerInd.displayFromValue, 0);
  assert.equal(playerInd.initialPct, 0);
  assert.equal(playerInd.targetPct, 20); // 90 / 450 = 20%
  assert.equal(playerInd.holdDurationMs, LEGACY_XP_HOLD_MS);

  const cropInd = state.indicators.crop_xp!;
  assert.equal(cropInd.category, 'mastery_xp');
  assert.equal(cropInd.levelDelta, 1);
  assert.equal(cropInd.delta, 70);
  assert.equal(cropInd.displayFromValue, 0);
  assert.equal(cropInd.initialPct, 0);
  assert.equal(cropInd.targetPct, 25); // 40 / 160 = 25%
  assert.equal(cropInd.holdDurationMs, MASTERY_COIN_HOLD_MS);

  const farmaInd = state.indicators.farmablock_xp!;
  assert.equal(farmaInd.category, 'mastery_xp');
  assert.equal(farmaInd.levelDelta, 0);
  assert.equal(farmaInd.delta, 40);
  assert.equal(farmaInd.displayFromValue, 20);
  assert.equal(farmaInd.initialPct, 25); // 20 / 80
  assert.equal(farmaInd.targetPct, 75); // 60 / 80

  // Step 2 at t=2000: Farmablock Mastery now levels up during active combo: Lv.1 (60/80) -> Lv.2 (35/140) => +55 XP (total 40 + 55 = 95)
  state = diffTopHudValues(
    state,
    makeSnapshot({
      level: 5,
      xp: 90,
      playerLevelThresholdResolver: (lvl) => playerReqs[lvl],
      cropMasteryLevel: 3,
      cropMasteryXp: 40,
      cropLevelThresholdResolver: (lvl) => cropReqs[lvl],
      farmablockMasteryLevel: 2,
      farmablockMasteryXp: 35,
      farmablockLevelThresholdResolver: (lvl) => farmaReqs[lvl],
    }),
    2000
  );

  const farmaInd2 = state.indicators.farmablock_xp!;
  assert.equal(farmaInd2.hitCount, 2);
  assert.equal(farmaInd2.levelDelta, 1);
  assert.equal(farmaInd2.delta, 95);
  assert.equal(farmaInd2.displayFromValue, 0);
  assert.equal(farmaInd2.initialPct, 0);
  assert.equal(farmaInd2.targetPct, 25); // 35 / 140 = 25%
});

test('partitionReactiveIndicatorsByZone strictly isolates all 6 kinds into their 3 respective zones', () => {
  let state = createInitialReactiveHudTrackerState(makeSnapshot());
  state = diffTopHudValues(
    state,
    makeSnapshot({
      gems: 150,
      alterbits: 90,
      pixobytes: 9,
      xp: 160,
      cropMasteryXp: 65,
      farmablockMasteryXp: 30,
    }),
    1000
  );

  const zones = partitionReactiveIndicatorsByZone(state, 1000);
  assert.deepEqual(
    zones.balanceList.map((i) => i.kind),
    ['gems', 'alterbits', 'pixobytes']
  );
  assert.equal(zones.legacyXpIndicator?.kind, 'player_xp');
  assert.deepEqual(
    zones.masteryList.map((i) => i.kind),
    ['crop_xp', 'farmablock_xp']
  );
});

test('resolveThreeZoneHudLayout prevents bounding-box collisions across 360x640, 390x844, 844x390, and 1280x720', () => {
  // 1. Narrow portrait 360x640 with all 3 currency chips (height 92px -> bottom ~ 136px) and both mastery coins active
  const portrait360 = resolveThreeZoneHudLayout({
    viewportWidth: 360,
    viewportHeight: 640,
    safeAreaTop: 0,
    rootPad: 6,
    minGap: 8,
    isMacroFishing: false,
    profileExpanded: false,
    hasBalanceIndicators: true,
    hasLegacyXpIndicator: true,
    hasMasteryIndicators: true,
    topLeftTriggerRect: { left: 6, top: 6, right: 194, bottom: 42 },
    topRightControlsRect: { left: 248, top: 6, right: 354, bottom: 42 },
    masteryDockSize: { width: 96, height: 48 },
    treasuryRailSize: { width: 118, height: 92 }, // 3 stacked chips extending to 48 + 92 = 140px
    legacyRibbonStandardSize: { width: 230, height: 34 },
    legacyRibbonCompactSize: { width: 184, height: 34 },
  });

  assert.equal(portrait360.masteryDockVisible, true);
  assert.equal(portrait360.treasuryRailVisible, true);
  assert.equal(portrait360.legacyRibbonVisible, true);
  assert.equal(portrait360.legacyRibbonDeferred, false);

  // Critical Correction 1: Legacy ribbon must be placed BELOW the tall 3-chip Treasury Rail (bottom 140 + 8 = 148), never at a fixed 96px!
  assert.ok(
    portrait360.legacyRibbonRect.top >= portrait360.treasuryRailRect.bottom + 8,
    `Expected ribbon top (${portrait360.legacyRibbonRect.top}) >= treasury rail bottom + 8 (${portrait360.treasuryRailRect.bottom + 8})`
  );
  assert.equal(
    rectsIntersectWithGap(portrait360.legacyRibbonRect, portrait360.treasuryRailRect, 0),
    false
  );
  assert.equal(
    rectsIntersectWithGap(portrait360.legacyRibbonRect, portrait360.masteryDockRect, 0),
    false
  );

  // 2. Portrait 390x844 with Rift HUD occupying top-right and Safe-Area Top = 24px
  const portrait390 = resolveThreeZoneHudLayout({
    viewportWidth: 390,
    viewportHeight: 844,
    safeAreaTop: 24,
    rootPad: 6,
    minGap: 8,
    isMacroFishing: false,
    profileExpanded: false,
    hasBalanceIndicators: true,
    hasLegacyXpIndicator: true,
    hasMasteryIndicators: true,
    topLeftTriggerRect: { left: 6, top: 30, right: 194, bottom: 66 },
    topRightControlsRect: { left: 198, top: 30, right: 384, bottom: 66 },
    masteryDockSize: { width: 96, height: 48 },
    treasuryRailSize: { width: 112, height: 60 },
    legacyRibbonStandardSize: { width: 236, height: 34 },
    legacyRibbonCompactSize: { width: 184, height: 34 },
  });
  assert.equal(portrait390.legacyRibbonVisible, true);
  assert.equal(
    rectsIntersectWithGap(portrait390.legacyRibbonRect, portrait390.treasuryRailRect, 0),
    false
  );
  assert.equal(
    rectsIntersectWithGap(portrait390.legacyRibbonRect, portrait390.masteryDockRect, 0),
    false
  );

  // 3. Landscape 844x390 and 1280x720 place the standard ribbon in Row A (primary top row) with zero collisions
  for (const [vw, vh] of [
    [844, 390],
    [1280, 720],
  ] as const) {
    const landscape = resolveThreeZoneHudLayout({
      viewportWidth: vw,
      viewportHeight: vh,
      safeAreaTop: 0,
      rootPad: 10,
      minGap: 8,
      isMacroFishing: false,
      profileExpanded: false,
      hasBalanceIndicators: true,
      hasLegacyXpIndicator: true,
      hasMasteryIndicators: true,
      topLeftTriggerRect: { left: 10, top: 10, right: 218, bottom: 46 },
      topRightControlsRect: { left: vw - 150, top: 10, right: vw - 10, bottom: 46 },
      masteryDockSize: { width: 104, height: 50 },
      treasuryRailSize: { width: 120, height: 92 },
      legacyRibbonStandardSize: { width: 260, height: 34 },
      legacyRibbonCompactSize: { width: 192, height: 34 },
    });
    assert.equal(landscape.legacyRibbonVisible, true);
    assert.equal(landscape.legacyRibbonVariant, 'standard');
    assert.equal(landscape.legacyRibbonRect.top, 10);
    assert.equal(
      rectsIntersectWithGap(landscape.legacyRibbonRect, landscape.treasuryRailRect, 0),
      false
    );
    assert.equal(
      rectsIntersectWithGap(landscape.legacyRibbonRect, landscape.masteryDockRect, 0),
      false
    );
  }

  // 4. Expanded Profile Drawer on narrow portrait suppresses overlapping zones, while on 1280x720 landscape Treasury Rail stays visible
  const portraitExpanded = resolveThreeZoneHudLayout({
    viewportWidth: 360,
    viewportHeight: 640,
    rootPad: 6,
    minGap: 8,
    isMacroFishing: false,
    profileExpanded: true,
    hasBalanceIndicators: true,
    hasLegacyXpIndicator: true,
    hasMasteryIndicators: true,
    topLeftTriggerRect: { left: 6, top: 6, right: 194, bottom: 42 },
    topRightControlsRect: { left: 248, top: 6, right: 354, bottom: 42 },
    masteryDockSize: { width: 96, height: 48 },
    treasuryRailSize: { width: 118, height: 60 },
    legacyRibbonStandardSize: { width: 230, height: 34 },
    legacyRibbonCompactSize: { width: 184, height: 34 },
    drawerRect: { left: 6, top: 6, right: 354, bottom: 460 },
  });
  assert.equal(portraitExpanded.masteryDockVisible, false);
  assert.equal(portraitExpanded.treasuryRailVisible, false);
  assert.equal(portraitExpanded.legacyRibbonVisible, false);
  assert.equal(portraitExpanded.legacyRibbonDeferred, true);

  const landscapeExpanded = resolveThreeZoneHudLayout({
    viewportWidth: 1280,
    viewportHeight: 720,
    rootPad: 10,
    minGap: 8,
    isMacroFishing: false,
    profileExpanded: true,
    hasBalanceIndicators: true,
    hasLegacyXpIndicator: true,
    hasMasteryIndicators: true,
    topLeftTriggerRect: { left: 10, top: 10, right: 218, bottom: 46 },
    topRightControlsRect: { left: 1130, top: 10, right: 1270, bottom: 46 },
    masteryDockSize: { width: 104, height: 50 },
    treasuryRailSize: { width: 120, height: 60 },
    legacyRibbonStandardSize: { width: 260, height: 34 },
    legacyRibbonCompactSize: { width: 192, height: 34 },
    drawerRect: { left: 10, top: 10, right: 362, bottom: 520 },
  });
  assert.equal(landscapeExpanded.masteryDockVisible, false);
  assert.equal(landscapeExpanded.treasuryRailVisible, true);
  assert.equal(landscapeExpanded.legacyRibbonVisible, true);
});

test('HudValueIndicatorsOverlay and ProfileDrawerModal render circular mastery coins, streamlined balance chips, and Player Window XP reaction bar with level-up golden glow warp', async () => {
  const React = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { HudValueIndicatorsOverlay } = await import('./HudValueIndicatorsOverlay.tsx');
  const { ProfileDrawerModal } = await import('./ProfileDrawerModal.tsx');
  const { DEFAULT_GAME_CONFIG } = await import('../../game/config.ts');

  let state = createInitialReactiveHudTrackerState(makeSnapshot());
  state = diffTopHudValues(
    state,
    makeSnapshot({
      gems: 180,
      alterbits: 95,
      pixobytes: 12,
      level: 4,
      xp: 45,
      cropMasteryLevel: 3,
      cropMasteryXp: 30,
      farmablockMasteryLevel: 1,
      farmablockMasteryXp: 50,
    }),
    2000
  );

  // Verify player_xp level-up sets playerLevelUpExpiresAtMs and increments playerLevelUpSeq
  assert.ok(state.playerLevelUpExpiresAtMs > 2000);
  assert.equal(state.playerLevelUpSeq, 1);

  // 1. Render HUD Overlay: Mastery Coin Dock + Treasury Balance Rail (no floating Player XP ribbon, no combo delta badges)
  const overlayHtml = renderToStaticMarkup(
    React.createElement(HudValueIndicatorsOverlay, {
      trackerState: state,
      nowMs: 2100,
      isPortrait: false,
      isAdmin: false,
      isMacroFishing: false,
      profileExpanded: false,
      onInspectMastery: () => {},
    })
  );

  assert.ok(overlayHtml.includes('data-testid="hud-zone-mastery-dock"'));
  assert.ok(overlayHtml.includes('data-testid="hud-zone-balance-rail"'));
  assert.equal(overlayHtml.includes('data-testid="hud-zone-legacy-ribbon"'), false);

  // Balance indicators have no combo delta badges
  assert.ok(overlayHtml.includes('data-testid="hud-reactive-pill-gems"'));
  assert.ok(overlayHtml.includes('data-testid="hud-reactive-pill-alterbits"'));
  assert.ok(overlayHtml.includes('data-testid="hud-reactive-pill-pixobytes"'));
  assert.equal(overlayHtml.includes('data-testid="hud-balance-delta-gems"'), false);
  assert.equal(overlayHtml.includes('hud-combo-micro-pulse'), false);

  // Mastery coins feature integrated continuous circular progress bar, leading-edge spark, pure numeric level, and level-up flip only when leveledUp
  assert.ok(overlayHtml.includes('data-testid="hud-reactive-pill-crop_xp"'));
  assert.ok(overlayHtml.includes('data-testid="hud-reactive-pill-farmablock_xp"'));
  assert.ok(overlayHtml.includes('data-testid="mastery-coin-icon-crop_xp"'));
  assert.ok(overlayHtml.includes('data-testid="mastery-coin-ring-crop_xp"'));
  assert.ok(overlayHtml.includes('data-testid="mastery-coin-circular-arc-crop_xp"'));
  assert.ok(overlayHtml.includes('data-testid="mastery-coin-icon-farmablock_xp"'));
  assert.ok(overlayHtml.includes('data-testid="mastery-coin-ring-farmablock_xp"'));
  assert.ok(overlayHtml.includes('data-testid="mastery-coin-circular-arc-farmablock_xp"'));
  assert.ok(overlayHtml.includes('data-testid="mastery-coin-arc-spark-farmablock_xp"'));
  assert.equal(overlayHtml.includes('data-testid="hud-mastery-coin-delta-crop_xp"'), false);

  // Level badge shows purely the Mastery Level number ("3" for crop_xp, "1" for farmablock_xp)
  assert.ok(overlayHtml.includes('data-testid="hud-mastery-coin-level-crop_xp"'));
  assert.ok(overlayHtml.includes('>3</span>'));
  assert.ok(overlayHtml.includes('>1</span>'));

  // 2. Macro Fishing suppresses visual rendering while state remains intact in trackerState
  const fishingOverlayHtml = renderToStaticMarkup(
    React.createElement(HudValueIndicatorsOverlay, {
      trackerState: state,
      nowMs: 2100,
      isPortrait: false,
      isAdmin: false,
      isMacroFishing: true,
      profileExpanded: false,
      onInspectMastery: () => {},
    })
  );
  assert.equal(fishingOverlayHtml, '');
  assert.equal(getActiveReactiveIndicatorsList(state, 2100).length, 6);

  // 3. Collapsed & Expanded ProfileDrawerModal renders Main Player XP reaction bar, Golden Glow Pulse & Level Number Warp on level-up
  const drawerHtml = renderToStaticMarkup(
    React.createElement(ProfileDrawerModal, {
      expanded: true,
      onToggleExpand: () => {},
      isPortrait: false,
      playerId: 'p1',
      playerName: 'Tester',
      role: 'player',
      worldOwner: 'p1',
      level: 4,
      xp: 50,
      nextXp: 200,
      gems: 180,
      alterbits: 95,
      pixobytes: 12,
      cropMasteryXp: 30,
      cropMasteryLevel: 3,
      farmablockMasteryXp: 50,
      farmablockMasteryLevel: 2,
      gameConfig: DEFAULT_GAME_CONFIG,
      inventory: [],
      equipped: {},
      stats: {
        blocksBroken: 0,
        blocksPlaced: 0,
        treesHarvested: 0,
        seedsSpliced: 0,
        storePurchases: 0,
        vendingTrades: 0,
        locksPlaced: 0,
        friendsAdded: 0,
        oresMined: 0,
        fishCaught: 0,
        itemsSmelted: 0,
        exchangeTrades: 0,
      },
      claimedAchievements: [],
      onClaimAchievement: () => {},
      onEquipWearable: () => {},
      onClose: () => {},
      xpPulseActive: true,
      playerLevelUpActive: true,
      playerLevelUpSeq: 1,
      inspectedMastery: { kind: 'farmablock_xp', seq: 2 },
    })
  );

  assert.ok(drawerHtml.includes('hud-profile-window-levelup-glow'));
  assert.ok(drawerHtml.includes('hud-profile-level-warp'));
  assert.ok(drawerHtml.includes('data-testid="hud-profile-xp-hairline"'));
  assert.ok(drawerHtml.includes('data-progress-pct="25"'));
  assert.ok(drawerHtml.includes('data-testid="profile-legacy-xp-card"'));
  assert.ok(drawerHtml.includes('data-testid="profile-mastery-medallions-grid"'));
  assert.ok(
    drawerHtml.includes('data-testid="profile-mastery-card-crop_xp" data-highlighted="false"')
  );
  assert.ok(
    drawerHtml.includes('data-testid="profile-mastery-card-farmablock_xp" data-highlighted="true"')
  );
});

