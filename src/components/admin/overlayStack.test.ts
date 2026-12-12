import assert from 'node:assert/strict';
import test from 'node:test';
import { OverlayStackManager } from './overlayStack.ts';

test('OverlayStackManager dispatches Escape only to the topmost overlay and restores parent', () => {
  const stack = new OverlayStackManager();
  const closed: string[] = [];

  const unregisterModalA = stack.register('world-details', () => {
    closed.push('world-details');
    unregisterModalA();
  });
  const unregisterModalB = stack.register('owner-profile', () => {
    closed.push('owner-profile');
    unregisterModalB();
  });

  assert.equal(stack.size(), 2);
  assert.equal(stack.isTop('owner-profile'), true);
  assert.equal(stack.isTop('world-details'), false);

  // First Escape closes only the nested Owner Profile modal
  assert.equal(stack.dispatchTopClose(), true);
  assert.deepEqual(closed, ['owner-profile']);
  assert.equal(stack.size(), 1);
  assert.equal(stack.isTop('world-details'), true);

  // Second Escape closes the parent World Details modal
  assert.equal(stack.dispatchTopClose(), true);
  assert.deepEqual(closed, ['owner-profile', 'world-details']);
  assert.equal(stack.hasAny(), false);

  // Third Escape returns false when stack is empty
  assert.equal(stack.dispatchTopClose(), false);
});

test('OverlayStackManager supports updating dirty-state close handlers without changing stack order', () => {
  const stack = new OverlayStackManager();
  let dirty = true;
  let prompted = false;
  let closed = false;

  const unregister = stack.register('inspector', () => {
    if (dirty) prompted = true;
    else closed = true;
  });

  stack.dispatchTopClose();
  assert.equal(prompted, true);
  assert.equal(closed, false);

  dirty = false;
  stack.updateHandler('inspector', () => {
    closed = true;
    unregister();
  });

  stack.dispatchTopClose();
  assert.equal(closed, true);
  assert.equal(stack.hasAny(), false);
});
