import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WorldTransitionController,
  resolveShutterAxis,
  resolveWorldTransitionTheme,
  WORLD_TRANSITION_TIMINGS,
  WORLD_TRANSITION_REDUCED_TIMINGS,
} from './worldTransitionController.ts';

test('resolveShutterAxis selects horizontal (Left/Right) in Landscape and vertical (Top/Bottom) in Portrait', () => {
  assert.equal(resolveShutterAxis('landscape'), 'horizontal');
  assert.equal(resolveShutterAxis('portrait'), 'vertical');
  assert.equal(resolveShutterAxis(1280, 720), 'horizontal');
  assert.equal(resolveShutterAxis(390, 844), 'vertical');
});

test('resolveWorldTransitionTheme shifts accent, badge, owner subtitle (Idea #2), and preload stages per destination', () => {
  const nexusTheme = resolveWorldTransitionTheme(
    'enter_world',
    { targetName: 'NEXUS' },
    'syncing_world'
  );
  assert.equal(nexusTheme.accent, 'gold');
  assert.equal(nexusTheme.destinationKind, 'nexus');
  assert.equal(nexusTheme.badgeLabel, 'Central Hub World');
  assert.equal(nexusTheme.stageLabel, 'Syncing World');

  const ownedStandard = resolveWorldTransitionTheme(
    'enter_world',
    {
      targetName: 'SKYFORGE',
      worldKind: 'standard',
      ownerName: 'AetherBuilder',
      ownerKnown: true,
    },
    'priming_terrain'
  );
  assert.equal(ownedStandard.accent, 'cyan');
  assert.equal(ownedStandard.badgeLabel, 'Standard World');
  assert.equal(ownedStandard.ownerSubtitle, 'Owned by AetherBuilder');
  assert.equal(ownedStandard.stageLabel, 'Priming Terrain');

  const unclaimedStandard = resolveWorldTransitionTheme(
    'enter_world',
    {
      targetName: 'WILDSECTOR',
      worldKind: 'standard',
      ownerName: null,
      ownerKnown: true,
    },
    'ready'
  );
  assert.equal(unclaimedStandard.ownerSubtitle, 'Unclaimed Sector');
  assert.equal(unclaimedStandard.stageLabel, 'Ready');

  const riftTheme = resolveWorldTransitionTheme(
    'enter_world',
    { targetName: 'RIFT_T4_99', worldKind: 'rift', riftTier: 4 },
    'priming_terrain'
  );
  assert.equal(riftTheme.accent, 'rift');
  assert.equal(riftTheme.badgeLabel, 'Rift Tier IV');
  assert.equal(riftTheme.title, 'DIMENSIONAL RIFT T-4');

  const mineTheme = resolveWorldTransitionTheme(
    'enter_world',
    { targetName: 'MINE_12', worldKind: 'mine_shaft' },
    'syncing_world'
  );
  assert.equal(mineTheme.accent, 'amber');
  assert.equal(mineTheme.badgeLabel, 'Mine Shaft');

  const exitTheme = resolveWorldTransitionTheme(
    'leave_to_hub',
    { targetName: 'HUB', originName: 'SKYFORGE' },
    'preparing_hub'
  );
  assert.equal(exitTheme.accent, 'cyan');
  assert.equal(exitTheme.title, 'RETURNING TO HUB');
  assert.equal(exitTheme.ownerSubtitle, 'Departing SKYFORGE');
  assert.equal(exitTheme.stageLabel, 'Preparing Hub');
});

test('WorldTransitionController enter_world holds behind sealed shutters until both worldJoined and clientPreloadPainted are satisfied, then runs finishing_open', () => {
  const controller = new WorldTransitionController();
  const phases: string[] = [];
  let opaqueReached = false;
  let completed = false;

  controller.setCallbacks({
    onPhaseChange: (_prev, next) => phases.push(next),
    onOpaqueSealReached: () => {
      opaqueReached = true;
    },
    onComplete: () => {
      completed = true;
    },
  });

  let now = 1000;
  const runId = controller.startEnterWorld({ targetName: 'SKYFORGE' }, now);
  assert.equal(controller.getSnapshot().phase, 'closing');
  assert.equal(controller.getSnapshot().preloadStage, 'syncing_world');

  // Step to end of closing phase (320ms in 4x80ms steps)
  for (let i = 0; i < 4; i++) {
    now += 80;
    controller.step(now);
  }
  assert.equal(controller.getSnapshot().phase, 'holding');
  assert.equal(controller.getSnapshot().shutterClosure01, 1);
  assert.equal(controller.getSnapshot().isOpaqueCover, true);
  assert.equal(opaqueReached, true);

  // Even after 600ms of hold, must NOT open before server join + client preload
  for (let i = 0; i < 8; i++) {
    now += 80;
    controller.step(now);
  }
  assert.equal(controller.getSnapshot().phase, 'holding');
  assert.equal(controller.getSnapshot().preloadStage, 'syncing_world');

  // Server world_joined arrives with owner metadata
  controller.markWorldJoined(runId, {
    ownerName: 'Archivist',
    ownerKnown: true,
    worldKind: 'standard',
  });
  assert.equal(controller.getSnapshot().preloadStage, 'priming_terrain');
  assert.equal(controller.getSnapshot().theme.ownerSubtitle, 'Owned by Archivist');

  // Still holding until client terrain & canvas paint confirm
  now += 80;
  controller.step(now);
  assert.equal(controller.getSnapshot().phase, 'holding');

  // Client terrain preload + paint confirmed
  controller.markClientPreloadPainted(runId);
  now += 40;
  controller.step(now);
  assert.equal(controller.getSnapshot().preloadStage, 'ready');

  // Advance past enterReadyPulseMs (140ms) to trigger finishing_open
  now += 100;
  controller.step(now);
  now += 60;
  controller.step(now);
  assert.equal(controller.getSnapshot().phase, 'finishing_open');

  // Advance through enterOpeningMs (380ms)
  for (let i = 0; i < 5; i++) {
    now += 80;
    controller.step(now);
  }
  assert.equal(controller.getSnapshot().phase, 'completed');
  assert.equal(completed, true);
  assert.deepEqual(phases, ['closing', 'holding', 'finishing_open', 'completed']);
});

test('WorldTransitionController leave_to_hub uses faster exit timings and still runs finishing_open after Hub paint confirm', () => {
  const controller = new WorldTransitionController();
  let opaqueCalled = 0;
  let completedMode: string | null = null;

  controller.setCallbacks({
    onOpaqueSealReached: () => {
      opaqueCalled += 1;
    },
    onComplete: (_runId, mode) => {
      completedMode = mode;
    },
  });

  let now = 5000;
  const runId = controller.startLeaveToHub('NEXUS', now);
  assert.equal(controller.getSnapshot().phase, 'closing');

  // exitClosingMs is 210ms (< enterClosingMs 320ms)
  now += 90;
  controller.step(now);
  now += 90;
  controller.step(now);
  now += 40;
  controller.step(now);
  assert.equal(controller.getSnapshot().phase, 'holding');
  assert.equal(opaqueCalled, 1);
  assert.equal(controller.getSnapshot().preloadStage, 'preparing_hub');

  // Confirm Hub mounted and painted
  controller.markClientPreloadPainted(runId);
  // Step past exitMinHoldMs (150ms) in two 80ms frames
  now += 80;
  controller.step(now);
  now += 80;
  controller.step(now);
  // Step past exitReadyPulseMs (90ms)
  now += 95;
  controller.step(now);
  assert.equal(controller.getSnapshot().phase, 'finishing_open');

  // Complete exitOpeningMs (260ms)
  for (let i = 0; i < 4; i++) {
    now += 75;
    controller.step(now);
  }
  assert.equal(controller.getSnapshot().phase, 'completed');
  assert.equal(completedMode, 'leave_to_hub');
});

test('WorldTransitionController abortCurrentTransition smoothly parts shutters and cancelImmediately drops immediately for involuntary kicks', () => {
  const controller = new WorldTransitionController();
  let aborted = false;
  controller.setCallbacks({
    onAbortComplete: () => {
      aborted = true;
    },
  });

  let now = 2000;
  const runId = controller.startEnterWorld({ targetName: 'LOCKEDWORLD' }, now, {
    reducedMotion: true,
  });
  // Step past reduced enterClosingMs (130ms) in two 75ms frames
  now += 75;
  controller.step(now);
  now += 75;
  controller.step(now);
  assert.equal(controller.getSnapshot().phase, 'holding');

  controller.abortCurrentTransition(runId);
  assert.equal(controller.getSnapshot().phase, 'aborting');

  now += 80;
  controller.step(now);
  now += 80;
  controller.step(now);
  assert.equal(controller.getSnapshot().phase, 'completed');
  assert.equal(aborted, true);

  // Involuntary exit (e.g., world_kicked) cancels immediately with zero active shutter state
  controller.startEnterWorld({ targetName: 'ANOTHER' }, now);
  assert.equal(controller.isActive(), true);
  controller.cancelImmediately();
  assert.equal(controller.isActive(), false);
  assert.equal(controller.getSnapshot().phase, 'idle');
});
