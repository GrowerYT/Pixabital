import { useEffect, useState } from 'react';
import { DEFAULT_VIEW_SCALE, MAX_PLAYER_ZOOM, MIN_PLAYER_ZOOM } from './constants.ts';

export type DeviceOrientation = 'portrait' | 'landscape';

/**
 * Resolves viewport orientation purely from viewport dimensions.
 * Height strictly greater than width is portrait; equal or wider is landscape.
 */
export function resolveViewportOrientation(width: number, height: number): DeviceOrientation {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return 'landscape';
  }
  return height > width ? 'portrait' : 'landscape';
}

export type ZoomViewIndex = 1 | 2 | 3 | 4 | 5;

export interface ZoomViewPreset {
  index: ZoomViewIndex;
  label: string;
  /** Exact scale multiplier relative to View 2 (System Standard Default = 1.00) */
  multiplier: number;
  deltaLabel: string;
}

/**
 * 5-View Instant Frame-Cut Zoom System anchored to View 2 (System Standard Default = 1.00x):
 * - View 1: +22% zoomed in from View 2 (1.22x)
 * - View 2: System Standard Average Default (1.00x)
 * - View 3: 10% zoomed out from View 2 (0.90x)
 * - View 4: 20% zoomed out from View 2 (0.80x — relative to View 2, not View 3)
 * - View 5: 27.5% zoomed out from View 2 (0.725x — relative to View 2, not View 4)
 */
export const ZOOM_VIEW_PRESETS: readonly ZoomViewPreset[] = [
  { index: 1, label: '1', multiplier: 1.22, deltaLabel: '+22%' },
  { index: 2, label: '2', multiplier: 1.0, deltaLabel: 'Default' },
  { index: 3, label: '3', multiplier: 0.9, deltaLabel: '-10%' },
  { index: 4, label: '4', multiplier: 0.8, deltaLabel: '-20%' },
  { index: 5, label: '5', multiplier: 0.725, deltaLabel: '-27.5%' },
] as const;

export const DEFAULT_ZOOM_VIEW: ZoomViewIndex = 2;
export const MIN_ZOOM_MULTIPLIER = 0.725;
export const MAX_ZOOM_MULTIPLIER = 1.35;
export const DEFAULT_ZOOM_MULTIPLIER = 1.0;

export const CANONICAL_FOV_WIDTH = 1280;
export const CANONICAL_FOV_HEIGHT = 720;

export function clampZoomMultiplier(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_ZOOM_MULTIPLIER;
  return Math.round(Math.max(MIN_ZOOM_MULTIPLIER, Math.min(MAX_ZOOM_MULTIPLIER, n)) * 1000) / 1000;
}

export function clampZoomViewIndex(value: unknown): ZoomViewIndex {
  const n = Math.round(Number(value));
  if (n <= 1) return 1;
  if (n === 2) return 2;
  if (n === 3) return 3;
  if (n === 4) return 4;
  if (n >= 5) return 5;
  return DEFAULT_ZOOM_VIEW;
}

export function getZoomViewPreset(viewIndex: unknown): ZoomViewPreset {
  const clamped = clampZoomViewIndex(viewIndex);
  return ZOOM_VIEW_PRESETS[clamped - 1];
}

/**
 * Computes an area-normalized scale factor relative to canonical 1280x720 so every
 * client screen size renders the same universal world field of vision, proportionally resized.
 */
export function computeViewportFitFactor(cssWidth: number, cssHeight: number): number {
  if (
    !Number.isFinite(cssWidth) ||
    !Number.isFinite(cssHeight) ||
    cssWidth <= 0 ||
    cssHeight <= 0
  ) {
    return 1;
  }
  const canonicalArea = CANONICAL_FOV_WIDTH * CANONICAL_FOV_HEIGHT;
  const rawFit = Math.sqrt((cssWidth * cssHeight) / canonicalArea);
  return Math.max(0.45, Math.min(2.6, rawFit));
}

/**
 * Resolves the exact pixel render scale for a given continuous zoom multiplier and viewport size.
 */
export function resolveContinuousUniversalViewScale(
  zoomMultiplier: number,
  cssWidth: number,
  cssHeight: number,
  baseViewScale: number = DEFAULT_VIEW_SCALE
): number {
  const clampedMult = clampZoomMultiplier(zoomMultiplier);
  const safeBase =
    typeof baseViewScale === 'number' && Number.isFinite(baseViewScale) && baseViewScale > 0
      ? baseViewScale
      : DEFAULT_VIEW_SCALE;
  const fit = computeViewportFitFactor(cssWidth, cssHeight);
  const resolved = safeBase * fit * clampedMult;
  return Math.round(resolved * 1000) / 1000;
}

/**
 * Resolves the exact pixel render scale for a given discrete 5-view zoom index and viewport size.
 * Guarantees universal screen-independent FOV across desktop, laptop, tablet, and mobile sizes.
 */
export function resolveUniversalViewScale(
  viewIndex: unknown,
  cssWidth: number,
  cssHeight: number,
  baseViewScale: number = DEFAULT_VIEW_SCALE
): number {
  const preset = getZoomViewPreset(viewIndex);
  return resolveContinuousUniversalViewScale(preset.multiplier, cssWidth, cssHeight, baseViewScale);
}

/**
 * Legacy continuous scale helper retained for backwards-compatible tests and config clamping.
 */
export function resolveUnifiedViewScale(
  playerZoomScale: number | null | undefined,
  configViewScale: number = DEFAULT_VIEW_SCALE
): number {
  const raw =
    typeof playerZoomScale === 'number' && Number.isFinite(playerZoomScale) && playerZoomScale > 0
      ? playerZoomScale
      : configViewScale || DEFAULT_VIEW_SCALE;
  const clamped = Math.max(MIN_PLAYER_ZOOM, Math.min(MAX_PLAYER_ZOOM, raw));
  return Math.round(clamped * 100) / 100;
}

export interface OrientationSnapshotInput {
  innerWidth: number;
  innerHeight: number;
  visualWidth?: number | null;
  visualHeight?: number | null;
  screenOrientationType?: string | null;
  matchMediaPortrait?: boolean | null;
  isEditableFocused?: boolean;
  previousOrientation?: DeviceOrientation | null;
  previousWidth?: number | null;
}

const NON_TEXT_INPUT_TYPES = new Set([
  'checkbox',
  'radio',
  'button',
  'submit',
  'reset',
  'file',
  'hidden',
  'range',
  'color',
  'image',
]);

export function isEditableElement(el: unknown): boolean {
  if (!el || typeof el !== 'object') return false;
  const candidate = el as {
    tagName?: unknown;
    type?: unknown;
    isContentEditable?: unknown;
    readOnly?: unknown;
    disabled?: unknown;
  };
  if (candidate.disabled === true || candidate.readOnly === true) return false;
  if (candidate.isContentEditable === true) return true;
  const tag = typeof candidate.tagName === 'string' ? candidate.tagName.toUpperCase() : '';
  if (tag === 'TEXTAREA') return true;
  if (tag === 'INPUT') {
    const inputType =
      typeof candidate.type === 'string' ? candidate.type.toLowerCase() : 'text';
    return !NON_TEXT_INPUT_TYPES.has(inputType);
  }
  return false;
}

/**
 * Resolves effective device orientation while protecting mobile Portrait sessions
 * against false Landscape flips caused by the on-screen virtual keyboard shrinking
 * visualViewport.height (or innerHeight) without changing device width.
 */
export function resolveEffectiveOrientation(
  input: OrientationSnapshotInput
): DeviceOrientation {
  const layoutW = Number.isFinite(input.innerWidth) ? input.innerWidth : 0;
  const layoutH = Number.isFinite(input.innerHeight) ? input.innerHeight : 0;
  const screenOri =
    typeof input.screenOrientationType === 'string'
      ? input.screenOrientationType.toLowerCase()
      : '';

  if (input.isEditableFocused) {
    if (input.previousOrientation === 'portrait') {
      if (screenOri.startsWith('portrait')) {
        return 'portrait';
      }
      if (
        typeof input.previousWidth === 'number' &&
        input.previousWidth > 0 &&
        layoutW > 0 &&
        Math.abs(layoutW - input.previousWidth) <= 24
      ) {
        return 'portrait';
      }
    }
    if (layoutW > 0 && layoutH > 0 && layoutH > layoutW) {
      return 'portrait';
    }
  }

  if (layoutW > 0 && layoutH > 0) {
    return resolveViewportOrientation(layoutW, layoutH);
  }

  const visW = input.visualWidth ?? 0;
  const visH = input.visualHeight ?? 0;
  if (visW > 0 && visH > 0) {
    return resolveViewportOrientation(visW, visH);
  }

  if (typeof input.matchMediaPortrait === 'boolean') {
    return input.matchMediaPortrait ? 'portrait' : 'landscape';
  }
  if (screenOri.startsWith('portrait')) return 'portrait';
  return 'landscape';
}

export function detectVirtualKeyboardOpen(opts: {
  innerHeight: number;
  visualHeight?: number | null;
  baselineHeight?: number | null;
  editableFocused: boolean;
}): boolean {
  if (!opts.editableFocused) return false;
  const vh =
    typeof opts.visualHeight === 'number' && opts.visualHeight > 0
      ? opts.visualHeight
      : opts.innerHeight;
  if (opts.innerHeight > 0 && vh > 0 && opts.innerHeight - vh >= 110) {
    return true;
  }
  if (
    typeof opts.baselineHeight === 'number' &&
    opts.baselineHeight > 0 &&
    vh > 0 &&
    opts.baselineHeight - vh >= 110
  ) {
    return true;
  }
  return false;
}

export function readCurrentOrientation(
  previousOrientation?: DeviceOrientation | null,
  previousWidth?: number | null
): DeviceOrientation {
  if (typeof window === 'undefined') return 'landscape';
  const vv = window.visualViewport;
  const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
  const matchMediaPortrait =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(orientation: portrait)').matches
      : null;

  return resolveEffectiveOrientation({
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    visualWidth: vv?.width ?? null,
    visualHeight: vv?.height ?? null,
    screenOrientationType: window.screen?.orientation?.type ?? null,
    matchMediaPortrait,
    isEditableFocused: isEditableElement(activeEl),
    previousOrientation: previousOrientation ?? null,
    previousWidth: previousWidth ?? null,
  });
}

/**
 * Constant background orientation tracker listening to device orientation,
 * matchMedia, resize, visualViewport, and focus changes while shielding
 * active text inputs in portrait mode from virtual-keyboard landscape flips.
 */
export function useViewportOrientation(): DeviceOrientation {
  const [orientation, setOrientation] = useState<DeviceOrientation>(() => readCurrentOrientation());

  useEffect(() => {
    let lastOrientation = readCurrentOrientation();
    let lastWidth = typeof window !== 'undefined' ? window.innerWidth : 0;

    const sync = () => {
      const next = readCurrentOrientation(lastOrientation, lastWidth);
      lastOrientation = next;
      if (typeof window !== 'undefined' && window.innerWidth > 0) {
        lastWidth = window.innerWidth;
      }
      setOrientation((prev) => (prev === next ? prev : next));
    };

    sync();

    const mql =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(orientation: portrait)')
        : null;
    const screenOri = window.screen?.orientation;

    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    document.addEventListener('visibilitychange', sync);
    document.addEventListener('focusin', sync);
    document.addEventListener('focusout', sync);

    if (mql) {
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', sync);
      } else if (typeof mql.addListener === 'function') {
        mql.addListener(sync);
      }
    }
    if (screenOri && typeof screenOri.addEventListener === 'function') {
      screenOri.addEventListener('change', sync);
    }

    const bgIntervalId = window.setInterval(sync, 350);

    return () => {
      window.clearInterval(bgIntervalId);
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
      document.removeEventListener('visibilitychange', sync);
      document.removeEventListener('focusin', sync);
      document.removeEventListener('focusout', sync);
      if (mql) {
        if (typeof mql.removeEventListener === 'function') {
          mql.removeEventListener('change', sync);
        } else if (typeof mql.removeListener === 'function') {
          mql.removeListener(sync);
        }
      }
      if (screenOri && typeof screenOri.removeEventListener === 'function') {
        screenOri.removeEventListener('change', sync);
      }
    };
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.body.dataset.orientation = orientation;
    }
  }, [orientation]);

  return orientation;
}

export interface VirtualKeyboardState {
  keyboardOpen: boolean;
  editableFocused: boolean;
}

export function computeKeyboardInsetPx(opts: {
  innerHeight: number;
  visualHeight?: number | null;
  visualOffsetTop?: number | null;
}): { bottomInsetPx: number; topOffsetPx: number } {
  const innerH = Number.isFinite(opts.innerHeight) && opts.innerHeight > 0 ? opts.innerHeight : 0;
  const visH =
    typeof opts.visualHeight === 'number' && Number.isFinite(opts.visualHeight) && opts.visualHeight > 0
      ? opts.visualHeight
      : innerH;
  const visTop =
    typeof opts.visualOffsetTop === 'number' && Number.isFinite(opts.visualOffsetTop) && opts.visualOffsetTop > 0
      ? Math.round(opts.visualOffsetTop)
      : 0;
  const rawBottom = Math.round(innerH - visH - visTop);
  return {
    bottomInsetPx: rawBottom >= 24 ? rawBottom : 0,
    topOffsetPx: visTop >= 2 ? visTop : 0,
  };
}

/**
 * Tracks mobile virtual keyboard open state and visualViewport inset,
 * coalescing CSS variable updates (`--alteria-kb-inset`, `--alteria-vvtop`)
 * in a single animation frame without firing React re-renders on intermediate resize ticks.
 */
export function useVirtualKeyboardState(active: boolean = true): VirtualKeyboardState {
  const [state, setState] = useState<VirtualKeyboardState>({
    keyboardOpen: false,
    editableFocused: false,
  });

  useEffect(() => {
    if (!active || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    let baselineHeight = Math.max(window.innerHeight, window.visualViewport?.height ?? 0);
    let baselineWidth = window.innerWidth;
    let blurTimer: number | null = null;
    let rafId: number | null = null;
    let lastInset = -1;
    let lastTop = -1;

    const clearRootVars = () => {
      document.documentElement.style.removeProperty('--alteria-kb-inset');
      document.documentElement.style.removeProperty('--alteria-vvtop');
      lastInset = -1;
      lastTop = -1;
    };

    const syncNow = () => {
      const vv = window.visualViewport;
      const innerW = window.innerWidth;
      const innerH = window.innerHeight;
      const visH = vv?.height && vv.height > 0 ? Math.round(vv.height) : innerH;
      const visTop = vv?.offsetTop && vv.offsetTop > 0 ? Math.round(vv.offsetTop) : 0;

      if (Math.abs(innerW - baselineWidth) > 30) {
        baselineWidth = innerW;
        baselineHeight = Math.max(innerH, visH);
      } else {
        baselineHeight = Math.max(baselineHeight, innerH, visH);
      }

      const editableFocused = isEditableElement(document.activeElement);
      const keyboardOpen = detectVirtualKeyboardOpen({
        innerHeight: innerH,
        visualHeight: visH,
        baselineHeight,
        editableFocused,
      });

      const { bottomInsetPx, topOffsetPx } = computeKeyboardInsetPx({
        innerHeight: innerH,
        visualHeight: visH,
        visualOffsetTop: visTop,
      });

      if (bottomInsetPx !== lastInset) {
        lastInset = bottomInsetPx;
        if (bottomInsetPx > 0) {
          document.documentElement.style.setProperty('--alteria-kb-inset', `${bottomInsetPx}px`);
        } else {
          document.documentElement.style.removeProperty('--alteria-kb-inset');
        }
      }
      if (topOffsetPx !== lastTop) {
        lastTop = topOffsetPx;
        if (topOffsetPx > 0) {
          document.documentElement.style.setProperty('--alteria-vvtop', `${topOffsetPx}px`);
        } else {
          document.documentElement.style.removeProperty('--alteria-vvtop');
        }
      }

      setState((prev) => {
        if (prev.keyboardOpen === keyboardOpen && prev.editableFocused === editableFocused) {
          return prev;
        }
        return { keyboardOpen, editableFocused };
      });
    };

    const scheduleSync = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        syncNow();
      });
    };

    const handleFocusIn = () => {
      if (blurTimer !== null) {
        window.clearTimeout(blurTimer);
        blurTimer = null;
      }
      syncNow();
    };

    const handleFocusOut = () => {
      if (blurTimer !== null) window.clearTimeout(blurTimer);
      blurTimer = window.setTimeout(() => {
        blurTimer = null;
        syncNow();
      }, 90);
    };

    syncNow();

    const vv = window.visualViewport;
    window.addEventListener('resize', scheduleSync);
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    vv?.addEventListener('resize', scheduleSync);
    vv?.addEventListener('scroll', scheduleSync);

    return () => {
      if (blurTimer !== null) window.clearTimeout(blurTimer);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', scheduleSync);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      vv?.removeEventListener('resize', scheduleSync);
      vv?.removeEventListener('scroll', scheduleSync);
      clearRootVars();
    };
  }, [active]);

  return state;
}
