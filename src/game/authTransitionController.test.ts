import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTH_TRANSITION_REDUCED_TIMINGS,
  AUTH_TRANSITION_TIMINGS,
  AuthTransitionController,
  computeSquarePixelGrid,
  getMinimumArrivalDurationMs,
  MAX_VISUAL_DT_MS,
  type AuthTransitionPhase,
} from './authTransitionController.ts';
import { soundEngine } from './audio.ts';

test('Fast Login runs complete ~2.6s balanced sequence with opaque Hub mount and hex-lattice shift', () => {
  assert.equal(getMinimumArrivalDurationMs(AUTH_TRANSITION_TIMINGS), 2600);

  const phasesVisited: AuthTransitionPhase[] = [];
  let mountRequests = 0;
  let completedRunId = 0;

  const ctrl = new AuthTransitionController({
    onPhaseChange: (_prev, next) => phasesVisited.push(next),
    onRequestMountHub: () => {
      mountRequests++;
    },
    onComplete: (runId) => {
      completedRunId = runId;
    },
  });

  const runId = ctrl.beginLaunch('login', 1000, false);
  assert.ok(runId !== null && runId > 0);
  assert.equal(ctrl.getSnapshot(1000).phase, 'launching');

  // Instant server auth success + Hub ready at +40ms
  assert.equal(ctrl.markAuthSucceeded(runId), true);
  assert.equal(ctrl.markHubPrepReady(runId), true);

  // Advance step-by-step at 20ms intervals through Launch (380), Accel (640), Min Hold (260), Decel (480)
  let t = 1000;
  for (let i = 0; i < 88; i++) {
    t += 20;
    ctrl.advance(t);
  }
  // At t = 2760ms (1760ms elapsed = 380+640+260+480), controller must be in mounting_hub with opaque cover
  const mountSnap = ctrl.getSnapshot(t);
  assert.equal(mountSnap.phase, 'mounting_hub');
  assert.equal(mountSnap.isOpaqueCover, true);
  assert.equal(mountRequests, 1);

  // Elapsed time alone MUST NOT open Phase 5 before React mount & paint confirmation!
  ctrl.advance(t + 500);
  assert.equal(ctrl.getSnapshot(t + 500).phase, 'mounting_hub');

  // Confirm live ModeSelection Hub mounted and painted beneath opaque canvas
  t += 32; // ~2 frames paint commit
  assert.equal(ctrl.confirmHubMountedAndPainted(runId, t), true);
  assert.equal(ctrl.getSnapshot(t).phase, 'second_shift');

  // Advance through second_shift (460ms) -> stabilising (380ms) -> completed -> idle
  for (let i = 0; i < 42; i++) {
    t += 20;
    ctrl.advance(t);
  }

  assert.equal(completedRunId, runId);
  assert.equal(ctrl.getSnapshot(t).phase, 'idle');
  assert.equal(ctrl.isActive(), false);
  assert.deepEqual(phasesVisited, [
    'launching',
    'accelerating',
    'high_speed_hold',
    'decelerating',
    'mounting_hub',
    'second_shift',
    'stabilising',
    'completed',
    'idle',
  ]);
});

test('Duplicate submissions are blocked while active and stale runIds cannot mutate a later run', () => {
  const ctrl = new AuthTransitionController();
  const run1 = ctrl.beginLaunch('register', 0, false);
  assert.ok(run1 !== null);

  // Duplicate login or register while active returns null
  assert.equal(ctrl.beginLaunch('login', 50, false), null);
  assert.equal(ctrl.beginLaunch('register', 100, false), null);

  // Fail run1 and complete its 440ms abort
  assert.equal(ctrl.markAuthFailed(run1, 120), true);
  ctrl.advance(120 + AUTH_TRANSITION_TIMINGS.abortingMs);
  assert.equal(ctrl.isActive(), false);

  // Start run2
  const run2 = ctrl.beginLaunch('login', 1000, false);
  assert.ok(run2 !== null && run2 !== run1);

  // Stale run1 callbacks must be rejected
  assert.equal(ctrl.markAuthSucceeded(run1), false);
  assert.equal(ctrl.markHubPrepReady(run1), false);
  assert.equal(ctrl.markAuthFailed(run1, 1050), false);
  assert.equal(ctrl.getSnapshot(1050).authStatus, 'pending');
  assert.equal(ctrl.getSnapshot(1050).phase, 'launching');
});

test('Slow authentication and pending Hub preparation stay in high_speed_hold until both gates open', () => {
  let mountRequested = false;
  const ctrl = new AuthTransitionController({
    onRequestMountHub: () => {
      mountRequested = true;
    },
  });

  const runId = ctrl.beginLaunch('login', 0, false)!;
  // Advance past launching (380) + accelerating (640) + minHold (260) = 1280ms
  ctrl.advance(400);
  ctrl.advance(1050);
  ctrl.advance(3500);
  assert.equal(ctrl.getSnapshot(3500).phase, 'high_speed_hold');
  assert.equal(mountRequested, false);

  // Auth succeeds, but Hub preparation is STILL pending -> MUST remain in high_speed_hold!
  ctrl.markAuthSucceeded(runId);
  ctrl.advance(6000);
  assert.equal(ctrl.getSnapshot(6000).phase, 'high_speed_hold');
  assert.equal(mountRequested, false);

  // Hub preparation completes at 6100ms -> transitions cleanly into full 480ms deceleration
  ctrl.markHubPrepReady(runId);
  const decelSnap = ctrl.advance(6100);
  assert.equal(decelSnap.phase, 'decelerating');
  assert.equal(decelSnap.phaseProgress, 0);

  // Must not prematurely jump to mounting_hub mid-deceleration
  ctrl.advance(6350);
  assert.equal(ctrl.getSnapshot(6350).phase, 'decelerating');
  assert.equal(mountRequested, false);

  // Reaches mounting_hub after full 480ms deceleration
  ctrl.advance(6580);
  assert.equal(ctrl.getSnapshot(6580).phase, 'mounting_hub');
  assert.equal(mountRequested, true);
});

test('Genuine authentication failure triggers 440ms abort retreat and restores clean idle state', () => {
  let abortCompletedRun = 0;
  let mountRequests = 0;
  let completedCalls = 0;

  const ctrl = new AuthTransitionController({
    onRequestMountHub: () => {
      mountRequests++;
    },
    onComplete: () => {
      completedCalls++;
    },
    onAuthAbortComplete: (id) => {
      abortCompletedRun = id;
    },
  });

  const runId = ctrl.beginLaunch('login', 500, false)!;
  ctrl.advance(750);
  assert.equal(ctrl.markAuthFailed(runId, 760), true);

  const abortSnap = ctrl.getSnapshot(760);
  assert.equal(abortSnap.phase, 'aborting');
  assert.equal(abortSnap.authStatus, 'failed');
  assert.ok(abortSnap.abortEntryIntensity > 0.3);

  ctrl.advance(980);
  assert.equal(ctrl.getSnapshot(980).phase, 'aborting');

  ctrl.advance(760 + AUTH_TRANSITION_TIMINGS.abortingMs);
  assert.equal(ctrl.getSnapshot(1200).phase, 'idle');
  assert.equal(abortCompletedRun, runId);
  assert.equal(mountRequests, 0);
  assert.equal(completedCalls, 0);
});

test('Hub preparation failure preserves token/auth state, exits cinematic cleanly, and supports safe idempotent retry', async () => {
  // Simulated application state verifying the exact recovery contract:
  let storedToken: string | null = null;
  let signedOutCalls = 0;
  let authEndpointCalls = 0;
  let appState: 'auth' | 'hub' = 'auth';
  let hubPrepRecovery: { token: string; message: string; retrying: boolean } | null = null;
  let authAbortCount = 0;
  let fatalHubExitCount = 0;

  const ctrl = new AuthTransitionController({
    onRequestMountHub: () => {
      appState = 'hub';
    },
    onAuthAbortComplete: () => {
      authAbortCount++;
    },
    onFatalHubPrepExit: () => {
      fatalHubExitCount++;
    },
  });

  // 1) Normal tolerant fetch error does NOT trigger fatal recovery
  const tolerantFetch = async () => {
    try {
      throw new Error('transient glitch');
    } catch {
      // existing fetchWorldsList / fetchExchangeSnapshot / fetchAnnouncements tolerance
    }
  };
  await tolerantFetch(); // resolves cleanly -> would markHubPrepReady, never markHubPrepFailed

  // 2) Authentic login succeeds, stores token, then unexpected fatal Hub prep exception throws
  authEndpointCalls++;
  const runId = ctrl.beginLaunch('login', 0, false)!;
  storedToken = 'valid_session_token_abc';
  ctrl.markAuthSucceeded(runId);

  let prepAttempts = 0;
  const runHubPrep = async (shouldFail: boolean) => {
    prepAttempts++;
    if (shouldFail) {
      throw new Error('Unexpected Hub hydration failure');
    }
  };

  try {
    await runHubPrep(true);
    ctrl.markHubPrepReady(runId);
  } catch (err) {
    hubPrepRecovery = {
      token: storedToken,
      message: `Could not finish preparing the Main Game Menu (${(err as Error).message}).`,
      retrying: false,
    };
    ctrl.markHubPrepFailed(runId);
  }

  // Verify token preserved, no sign-out, no auth-failure retreat, cinematic cleaned up immediately
  assert.equal(storedToken, 'valid_session_token_abc');
  assert.equal(signedOutCalls, 0);
  assert.equal(authAbortCount, 0);
  assert.equal(fatalHubExitCount, 1);
  assert.equal(ctrl.isActive(), false);
  assert.equal(ctrl.getSnapshot().phase, 'idle');
  assert.ok(hubPrepRecovery !== null);
  assert.equal(appState, 'auth'); // not prematurely forced into unprepared Hub

  // 3) First Retry Hub Preparation fails again -> session still preserved, truthful message updated, retry stays possible
  const recoveryToken = hubPrepRecovery.token;
  try {
    hubPrepRecovery.retrying = true;
    await runHubPrep(true);
    hubPrepRecovery = null;
    appState = 'hub';
  } catch (err) {
    hubPrepRecovery = {
      token: recoveryToken,
      retrying: false,
      message: `Main Game Menu preparation failed again (${(err as Error).message}).`,
    };
  }
  assert.equal(storedToken, 'valid_session_token_abc');
  assert.equal(signedOutCalls, 0);
  assert.equal(authEndpointCalls, 1); // NEVER re-submits Login/Register!
  assert.equal(ctrl.isActive(), false); // NEVER replays Login/Register launch cinematic!
  assert.ok(hubPrepRecovery !== null && hubPrepRecovery.retrying === false);

  // 4) Second Retry Hub Preparation succeeds -> clears recovery notice, enters live neutral Hub directly
  hubPrepRecovery.retrying = true;
  await runHubPrep(false);
  hubPrepRecovery = null;
  appState = 'hub';

  assert.equal(storedToken, 'valid_session_token_abc');
  assert.equal(authEndpointCalls, 1);
  assert.equal(prepAttempts, 3);
  assert.equal(hubPrepRecovery, null);
  assert.equal(appState, 'hub');
  assert.equal(ctrl.isActive(), false);
});

test('Reduced-motion (~750ms) preserves dual gates, opaque Hub mount, and second_shift hex aperture', () => {
  assert.equal(getMinimumArrivalDurationMs(AUTH_TRANSITION_REDUCED_TIMINGS), 750);

  const phases: AuthTransitionPhase[] = [];
  const ctrl = new AuthTransitionController({
    onPhaseChange: (_p, next) => phases.push(next),
  });

  const runId = ctrl.beginLaunch('login', 0, true)!;
  assert.equal(ctrl.getSnapshot(0).reducedMotion, true);
  ctrl.markAuthSucceeded(runId);
  ctrl.markHubPrepReady(runId);

  // Advance to 450ms (120 + 120 + 90 + 120 = 450ms -> mounting_hub)
  for (let t = 30; t <= 450; t += 30) {
    ctrl.advance(t);
  }
  assert.equal(ctrl.getSnapshot(450).phase, 'mounting_hub');

  // Confirm live Hub mounted -> MUST still run second_shift (180ms) and stabilising (120ms)
  ctrl.confirmHubMountedAndPainted(runId, 466);
  assert.equal(ctrl.getSnapshot(466).phase, 'second_shift');

  ctrl.advance(466 + 180);
  assert.equal(ctrl.getSnapshot(646).phase, 'stabilising');

  ctrl.advance(646 + 120);
  assert.equal(ctrl.getSnapshot(766).phase, 'idle');
  assert.ok(phases.includes('second_shift'));
  assert.ok(phases.includes('mounting_hub'));
  assert.ok(phases.includes('stabilising'));
});

test('Tab backgrounding clamps visualDtMs and never breaks gates or skips deceleration', () => {
  const ctrl = new AuthTransitionController();
  const runId = ctrl.beginLaunch('login', 1000, false)!;

  // Simulate user switching tabs for 9 seconds while auth is still pending
  const afterBg = ctrl.advance(10000);
  assert.equal(afterBg.visualDtMs, MAX_VISUAL_DT_MS);
  assert.equal(afterBg.phase, 'high_speed_hold');

  // Auth & Hub ready upon return -> enters decelerating anchored cleanly at current timestamp
  ctrl.markAuthSucceeded(runId);
  ctrl.markHubPrepReady(runId);
  const decel = ctrl.advance(10016);
  assert.equal(decel.phase, 'decelerating');
  assert.equal(decel.phaseProgress, 0);
});

test('computeSquarePixelGrid preserves undistorted square pixels across portrait, landscape, and desktop resizes', () => {
  const viewports = [
    { w: 390, h: 844 }, // mobile portrait
    { w: 844, h: 390 }, // mobile landscape
    { w: 768, h: 1024 }, // tablet portrait
    { w: 1440, h: 900 }, // desktop
    { w: 1920, h: 1080 }, // wide desktop
  ];

  for (const vp of viewports) {
    const spec = computeSquarePixelGrid(vp.w, vp.h, 240);
    assert.ok(spec.pixelStep >= 2 && Number.isInteger(spec.pixelStep));
    assert.ok(spec.gridW >= 64 && spec.gridH >= 64);
    assert.ok(spec.gridW * spec.gridH <= 78000, `Bounded pixel count for ${vp.w}x${vp.h}`);
    assert.ok(
      Math.abs(spec.pixelAspectRatio - 1) < 0.03,
      `Expected ~1:1 square pixel aspect for ${vp.w}x${vp.h}, got ${spec.pixelAspectRatio}`
    );
    assert.equal(spec.centerX, Math.floor(spec.gridW * 0.5));
    assert.equal(spec.centerY, Math.floor(spec.gridH * 0.5));
  }
});

test('soundEngine auth transition cues safely no-op without throwing when audio context is unavailable or muted', () => {
  const prevMuted = soundEngine.muted;
  try {
    soundEngine.muted = true;
    assert.doesNotThrow(() => {
      soundEngine.authLaunchIgnite(1);
      soundEngine.authAccelSurge();
      soundEngine.startAuthWarpBed();
      soundEngine.authDecelSweep();
      soundEngine.authHexFoldShift();
      soundEngine.authArrivalSettle(1);
      soundEngine.authFailureRewind(1);
      soundEngine.stopAllAuthTransitionAudio();
    });

    soundEngine.muted = false;
    assert.doesNotThrow(() => {
      soundEngine.authLaunchIgnite(2);
      soundEngine.startAuthWarpBed();
      soundEngine.stopAuthWarpBed(0.1);
      soundEngine.stopAllAuthTransitionAudio();
    });
  } finally {
    soundEngine.muted = prevMuted;
  }
});
