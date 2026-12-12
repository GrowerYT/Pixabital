import test from 'node:test';
import assert from 'node:assert/strict';
import { HAPTICS_STORAGE_KEY, HapticFeedbackService } from './haptics.ts';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    dump: () => map,
  };
}

test('HapticFeedbackService persists enabled toggle independently and degrades cleanly without navigator.vibrate', () => {
  const storage = createMemoryStorage();
  const unsupported = new HapticFeedbackService({ vibrate: null, storage });
  assert.equal(unsupported.isSupported(), false);
  assert.equal(unsupported.isEnabled(), true);
  assert.equal(unsupported.trigger('hookStrike'), false);
  unsupported.cancelAll();

  const calls: Array<number | number[]> = [];
  const svc = new HapticFeedbackService({
    vibrate: (p) => {
      calls.push(p);
      return true;
    },
    now: () => 1000,
    storage,
  });
  assert.equal(svc.isSupported(), true);
  assert.equal(svc.isEnabled(), true);

  svc.setEnabled(false);
  assert.equal(svc.isEnabled(), false);
  assert.equal(storage.getItem(HAPTICS_STORAGE_KEY), '0');
  assert.equal(calls.pop(), 0, 'Disabling haptics must cancel ongoing vibration');
  assert.equal(svc.trigger('hookStrike'), false);

  const restored = new HapticFeedbackService({ vibrate: () => true, storage });
  assert.equal(restored.isEnabled(), false, 'Persisted disabled preference must reload');

  restored.setEnabled(true);
  assert.equal(restored.isEnabled(), true);
  assert.equal(storage.getItem(HAPTICS_STORAGE_KEY), '1');
});

test('HapticFeedbackService enforces cooldowns, priority arbitration, reel tick spacing, and cancelAll', () => {
  let nowMs = 1000;
  const calls: Array<number | number[]> = [];
  const storage = createMemoryStorage();
  const svc = new HapticFeedbackService({
    vibrate: (pattern) => {
      calls.push(pattern);
      return true;
    },
    now: () => nowMs,
    storage,
  });

  // Low-priority reelTick accumulates every π/6 rad of accepted travel
  assert.equal(svc.trackAcceptedReelTravel(Math.PI / 12), false);
  assert.equal(svc.trackAcceptedReelTravel(Math.PI / 12), true);
  assert.equal(calls.length, 1);

  // Immediately firing another equal-priority reelTick within cooldown is ignored
  nowMs += 5;
  assert.equal(svc.trackAcceptedReelTravel(Math.PI / 6), false);

  // Higher-priority cue (hookStrike = priority 3) overrides active low-priority pattern (priority 1)
  nowMs += 2;
  assert.equal(svc.trigger('hookStrike'), true);
  assert.equal(calls.length, 2);

  // Lower-priority reelerOverspeed (priority 2) is suppressed while higher-priority hookStrike is still playing
  nowMs += 10;
  assert.equal(svc.trigger('reelerOverspeed'), false);

  // After pattern duration & cooldown pass, reelerOverspeed fires cleanly
  nowMs += 150;
  assert.equal(svc.trigger('reelerOverspeed'), true);
  assert.equal(calls.length, 3);

  // cancelAll clears active patterns and calls vibrate(0)
  svc.cancelAll();
  assert.equal(calls[calls.length - 1], 0);

  // resetEncounter clears cooldown history so a fresh encounter fires immediately
  svc.resetEncounter();
  assert.equal(svc.trigger('reelerOverspeed'), true);
});
