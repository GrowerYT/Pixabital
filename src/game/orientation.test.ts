import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeKeyboardInsetPx,
  detectVirtualKeyboardOpen,
  isEditableElement,
  resolveEffectiveOrientation,
  resolveViewportOrientation,
} from './orientation.ts';

test('resolveViewportOrientation handles basic portrait vs landscape dimensions', () => {
  assert.equal(resolveViewportOrientation(390, 844), 'portrait');
  assert.equal(resolveViewportOrientation(844, 390), 'landscape');
  assert.equal(resolveViewportOrientation(800, 800), 'landscape');
});

test('resolveEffectiveOrientation never flips portrait to landscape when soft keyboard shrinks visualViewport height', () => {
  const result = resolveEffectiveOrientation({
    innerWidth: 390,
    innerHeight: 844,
    visualWidth: 390,
    visualHeight: 330,
    isEditableFocused: true,
    previousOrientation: 'portrait',
    previousWidth: 390,
  });
  assert.equal(result, 'portrait');
});

test('resolveEffectiveOrientation preserves portrait when Android resizes innerHeight during input focus', () => {
  const result = resolveEffectiveOrientation({
    innerWidth: 390,
    innerHeight: 340,
    visualWidth: 390,
    visualHeight: 340,
    screenOrientationType: 'portrait-primary',
    isEditableFocused: true,
    previousOrientation: 'portrait',
    previousWidth: 390,
  });
  assert.equal(result, 'portrait');
});

test('resolveEffectiveOrientation switches to landscape when device actually rotates', () => {
  const result = resolveEffectiveOrientation({
    innerWidth: 844,
    innerHeight: 390,
    visualWidth: 844,
    visualHeight: 390,
    screenOrientationType: 'landscape-primary',
    isEditableFocused: true,
    previousOrientation: 'portrait',
    previousWidth: 390,
  });
  assert.equal(result, 'landscape');

  const unfocusedResult = resolveEffectiveOrientation({
    innerWidth: 844,
    innerHeight: 390,
    isEditableFocused: false,
    previousOrientation: 'portrait',
    previousWidth: 390,
  });
  assert.equal(unfocusedResult, 'landscape');
});

test('isEditableElement identifies text inputs, textareas, and contentEditable without matching checkboxes', () => {
  assert.equal(isEditableElement({ tagName: 'INPUT', type: 'text' }), true);
  assert.equal(isEditableElement({ tagName: 'TEXTAREA' }), true);
  assert.equal(isEditableElement({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(isEditableElement({ tagName: 'INPUT', type: 'checkbox' }), false);
  assert.equal(isEditableElement({ tagName: 'INPUT', type: 'file' }), false);
  assert.equal(isEditableElement({ tagName: 'INPUT', type: 'text', disabled: true }), false);
  assert.equal(isEditableElement({ tagName: 'INPUT', type: 'text', readOnly: true }), false);
  assert.equal(isEditableElement(null), false);
});

test('detectVirtualKeyboardOpen detects keyboard only when editable field is focused and viewport compressed', () => {
  assert.equal(
    detectVirtualKeyboardOpen({
      innerHeight: 844,
      visualHeight: 360,
      baselineHeight: 844,
      editableFocused: true,
    }),
    true
  );
  assert.equal(
    detectVirtualKeyboardOpen({
      innerHeight: 360,
      visualHeight: 360,
      baselineHeight: 844,
      editableFocused: true,
    }),
    true
  );
  assert.equal(
    detectVirtualKeyboardOpen({
      innerHeight: 844,
      visualHeight: 360,
      baselineHeight: 844,
      editableFocused: false,
    }),
    false
  );
  assert.equal(
    detectVirtualKeyboardOpen({
      innerHeight: 844,
      visualHeight: 820,
      baselineHeight: 844,
      editableFocused: true,
    }),
    false
  );
});

test('computeKeyboardInsetPx returns accurate bottom inset and clamps small browser chrome deltas', () => {
  assert.deepEqual(
    computeKeyboardInsetPx({ innerHeight: 844, visualHeight: 480, visualOffsetTop: 0 }),
    { bottomInsetPx: 364, topOffsetPx: 0 }
  );
  assert.deepEqual(
    computeKeyboardInsetPx({ innerHeight: 844, visualHeight: 480, visualOffsetTop: 24 }),
    { bottomInsetPx: 340, topOffsetPx: 24 }
  );
  assert.deepEqual(
    computeKeyboardInsetPx({ innerHeight: 844, visualHeight: 828, visualOffsetTop: 1 }),
    { bottomInsetPx: 0, topOffsetPx: 0 }
  );
  assert.deepEqual(
    computeKeyboardInsetPx({ innerHeight: 844, visualHeight: 844 }),
    { bottomInsetPx: 0, topOffsetPx: 0 }
  );
});
