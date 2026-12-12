/**
 * Pure math & formatting helpers for the separated Mechanical Slide Lever
 * and minimalized visual-first Fishing HUD readouts.
 */

export const SLIDE_LEVER_INSET_RATIO = 0.06;

/**
 * Maps a pointer's horizontal clientX coordinate inside the separated slide rail
 * into a strictly clamped [0, 1] normalized capture-box pull target.
 */
export function computeSlideLeverNormX(
  clientX: number,
  rectLeft: number,
  rectWidth: number,
  insetPx = 18
): number {
  if (!(rectWidth > 0) || !Number.isFinite(clientX)) return 0.5;
  const clampedInset = Math.max(0, Math.min(rectWidth * 0.25, insetPx));
  const usableWidth = Math.max(1, rectWidth - clampedInset * 2);
  const raw = (clientX - (rectLeft + clampedInset)) / usableWidth;
  return Math.max(0, Math.min(1, raw));
}

/**
 * Computes the CSS percentage position [insetPct .. 100 - insetPct] along the visual rail
 * so the mechanical thumb handle never clips past the rounded sea-glass end caps.
 */
export function computeSlideHandleRailPct(normX: number, insetPct = 6): number {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(normX) ? normX : 0.5));
  const safeInset = Math.max(0, Math.min(20, insetPct));
  return safeInset + clamped * (100 - safeInset * 2);
}

/**
 * Minimalized percentage readout for visual-first bars (e.g. "84%").
 */
export function formatMinimalBarPercent(ratio: number): string {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  return `${Math.round(clamped * 100)}%`;
}

/**
 * Minimalized remaining Fish Health readout ("Left in Value") for Daze / Reeler.
 * Keeps precision crisp when low (< 10) while staying super compact at higher values.
 */
export function formatMinimalHealthLeft(fishHealth: number): string {
  const safe = Math.max(0, Number.isFinite(fishHealth) ? fishHealth : 0);
  if (safe === 0) return '0';
  if (safe < 10) return safe.toFixed(1);
  const roundedTenths = Math.round(safe * 10) / 10;
  return Number.isInteger(roundedTenths) ? String(roundedTenths) : roundedTenths.toFixed(1);
}
