/**
 * Pure circular counterclockwise Reeler geometry & continuous 4-decimal rotational damage math.
 *
 * Screen-space coordinate convention (+X right, +Y down):
 * - 12 o'clock (top of rail) corresponds to ccwAngle = 0 rad.
 * - Moving counterclockwise (12 -> 9 -> 6 -> 3 -> 12) increases ccwAngle monotonically in [0, 2π).
 * - Clockwise movement is strictly ignored (pin stays stationary, 0 damage, no rollback).
 * - Automatic rotational distance splitting computes fractional rotation (deltaCcwRad / 2π) and
 *   continuous damage down to 4-decimal precision (0.0001).
 */

export const TWO_PI = Math.PI * 2;

/** Rounds a finite numeric value to 4 decimal places (0.0001 precision). */
export function roundTo4Decimals(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 10000) / 10000;
}

/**
 * Formats a number with up to 4 decimal places (trimming trailing zeros beyond `minDecimals`).
 */
export function formatDecimalPrecision(value: number, minDecimals = 2, maxDecimals = 4): string {
  const safe = roundTo4Decimals(value);
  const fixed = safe.toFixed(Math.max(0, Math.min(4, maxDecimals)));
  if (maxDecimals <= minDecimals) return fixed;
  const parts = fixed.split('.');
  if (parts.length < 2) return fixed;
  let frac = parts[1];
  while (frac.length > minDecimals && frac.endsWith('0')) {
    frac = frac.slice(0, -1);
  }
  return frac.length > 0 ? `${parts[0]}.${frac}` : parts[0];
}

export interface ReelerMathConfig {
  /** Minimum pointer distance from center as a fraction of rail radius (inner hub deadzone boundary) */
  minRadiusRatio: number;
  /** Maximum pointer distance from center as a fraction of rail radius (outer track corridor boundary) */
  maxRadiusRatio?: number;
  /** Maximum single-sample counterclockwise angular step (radians) allowed to prevent teleporting */
  maxStepRad: number;
  /** Minimum angular movement noise floor (radians) — supports sub-degree 4-decimal splits */
  minDeltaRad: number;
  /** Baseline counterclockwise angular velocity (rad/s) at which speed multiplier is 1.0x */
  baseAngularSpeedRad: number;
  /** Additional speed multiplier gained per rad/s above baseAngularSpeedRad */
  speedBonusPerRad: number;
  /** Hard upper cap on drag-speed damage multiplier to prevent exploits */
  speedMultiplierCap: number;
  /** Maximum accepted counterclockwise angular velocity (rad/s); omitted or <= 0 means uncapped (stateless legacy calls) */
  maxAngularSpeedRad?: number;
  /** Maximum elapsed time gap (sec) before a stale pointer sample rebases instead of interpolating */
  maxDtGapSec?: number;
  /** Cooldown (sec) between overspeed feedback pulse increments */
  overspeedPulseCooldownSec?: number;
}

export const DEFAULT_REELER_MIN_TRACK_RADIUS_RATIO = 0.52;
export const DEFAULT_REELER_MAX_RADIUS_RATIO = 1.32;
export const DEFAULT_REELER_MAX_ANGULAR_SPEED_RAD = roundTo4Decimals(Math.PI * 3); // 9.4248 rad/s (1.5 rev/s)
export const DEFAULT_REELER_MAX_DT_GAP_SEC = 0.25;
export const DEFAULT_REELER_OVERSPEED_PULSE_COOLDOWN_SEC = 0.085;

export const DEFAULT_REELER_MATH_CONFIG: ReelerMathConfig = {
  minRadiusRatio: DEFAULT_REELER_MIN_TRACK_RADIUS_RATIO,
  maxRadiusRatio: DEFAULT_REELER_MAX_RADIUS_RATIO,
  maxStepRad: Math.PI * 0.65,
  minDeltaRad: 0.0001,
  baseAngularSpeedRad: Math.PI * 1.5, // 0.75 rotations/sec -> 1.0x
  speedBonusPerRad: 0.085,
  speedMultiplierCap: 1.65,
  maxAngularSpeedRad: DEFAULT_REELER_MAX_ANGULAR_SPEED_RAD,
  maxDtGapSec: DEFAULT_REELER_MAX_DT_GAP_SEC,
  overspeedPulseCooldownSec: DEFAULT_REELER_OVERSPEED_PULSE_COOLDOWN_SEC,
};

export interface ReelerTrackHitResult {
  onTrack: boolean;
  ratio: number;
  zone: 'on_track' | 'hollow_center' | 'outside_track';
}

/**
 * Strictly validates whether a pointer offset (dx, dy) lies inside the circular Reeler track corridor
 * `[minRadiusRatio * radius, maxRadiusRatio * radius]`.
 */
export function isPointerOnReelerTrack(
  dx: number,
  dy: number,
  radius: number,
  cfg: Partial<ReelerMathConfig> = {}
): ReelerTrackHitResult {
  const safeRadius = Math.max(1, Number.isFinite(radius) ? radius : 1);
  const dist = Math.hypot(dx, dy);
  const ratio = Number.isFinite(dist) ? dist / safeRadius : 0;
  const minRatio =
    typeof cfg.minRadiusRatio === 'number' && Number.isFinite(cfg.minRadiusRatio)
      ? cfg.minRadiusRatio
      : DEFAULT_REELER_MIN_TRACK_RADIUS_RATIO;
  const maxRatio =
    typeof cfg.maxRadiusRatio === 'number' && Number.isFinite(cfg.maxRadiusRatio) && cfg.maxRadiusRatio > minRatio
      ? cfg.maxRadiusRatio
      : DEFAULT_REELER_MAX_RADIUS_RATIO;

  if (!Number.isFinite(dist) || ratio < minRatio) {
    return { onTrack: false, ratio, zone: 'hollow_center' };
  }
  if (ratio > maxRatio) {
    return { onTrack: false, ratio, zone: 'outside_track' };
  }
  return { onTrack: true, ratio, zone: 'on_track' };
}

export interface ReelerPointerSample {
  /** Horizontal offset from circular rail center in px */
  dx: number;
  /** Vertical offset from circular rail center in px */
  dy: number;
  /** Rail radius in px */
  radius: number;
  /** Elapsed time in seconds since previous pointer sample */
  dtSec: number;
}

export interface ReelerStepOutput {
  /** True when valid counterclockwise angular distance was accepted */
  accepted: boolean;
  /** Updated pin angle in [0, 2π), where 0 = 12 o'clock and increases counterclockwise */
  nextPinAngleRad: number;
  /** Accepted counterclockwise angular distance travelled in radians (>= 0) */
  deltaCcwRad: number;
  /** Exact fraction of a full 360° circle travelled during this step (deltaCcwRad / 2π) */
  rotationFraction: number;
  /** Continuous 4-decimal fractional damage dealt to Fish Health during this step (>= 0) */
  damageDealt: number;
  /** Applied speed multiplier in [1, speedMultiplierCap] */
  speedMultiplier: number;
  /** Accepted angular speed in rad/s for this valid step */
  angularSpeedRad: number;
  /** True when valid requested CCW motion exceeded maxAngularSpeedRad */
  speedLimited?: boolean;
  /** Normalized overspeed intensity in [0, 1] (0 = at/below cap, 1 = >= 2x cap) */
  overSpeedRatio?: number;
  /** Active cumulative pointer-to-pin angular lag (rad) */
  lagDeltaRad?: number;
  /** Reason if rejected */
  rejectedReason?:
    | 'hollow_center'
    | 'outside_track'
    | 'clockwise_or_zero'
    | 'teleport_guard'
    | 'invalid_dt'
    | 'baseline_reset';
}

export interface ReelerDragState {
  active: boolean;
  hasBaseline: boolean;
  previousPointerCcw: number;
  requestedUnwrappedAngle: number;
  acceptedUnwrappedAngle: number;
  reelerPinAngleRad: number;
  lagDeltaRad: number;
  overSpeedRatio: number;
  overspeedCooldownRemainingSec: number;
}

export interface ReelerDragStepResult extends ReelerStepOutput {
  state: ReelerDragState;
  emitOverspeedPulse: boolean;
  requestedDeltaRad: number;
  requestedAngularSpeedRad: number;
}

/** Normalizes any angle into [0, 2π). */
export function normalizeAngle0To2Pi(rad: number): number {
  if (!Number.isFinite(rad)) return 0;
  const mod = rad % TWO_PI;
  return mod < 0 ? mod + TWO_PI : mod;
}

/** Normalizes an angular delta into (-π, π]. */
export function normalizeSignedAngle(rad: number): number {
  if (!Number.isFinite(rad)) return 0;
  let a = (rad + Math.PI) % TWO_PI;
  if (a < 0) a += TWO_PI;
  const shifted = a - Math.PI;
  return shifted <= -Math.PI ? Math.PI : shifted;
}

/**
 * Converts a screen-space vector (dx right, dy down) into counterclockwise angle from 12 o'clock:
 * - (0, -r) [12 o'clock] -> 0
 * - (-r, 0) [9 o'clock]  -> π/2
 * - (0, +r) [6 o'clock]  -> π
 * - (+r, 0) [3 o'clock]  -> 3π/2
 */
export function screenOffsetToCcwAngle(dx: number, dy: number): number {
  const screenAngle = Math.atan2(dy, dx);
  return normalizeAngle0To2Pi(-Math.PI / 2 - screenAngle);
}

/**
 * Projects a counterclockwise angle (0 = 12 o'clock) back onto exact circular rail coordinates (x, y)
 * relative to the center (cx, cy).
 */
export function ccwAngleToRailPoint(
  ccwAngleRad: number,
  cx: number,
  cy: number,
  radius: number
): { x: number; y: number } {
  const safeR = Math.max(0, Number.isFinite(radius) ? radius : 0);
  const screenAngle = -Math.PI / 2 - normalizeAngle0To2Pi(ccwAngleRad);
  return {
    x: cx + Math.cos(screenAngle) * safeR,
    y: cy + Math.sin(screenAngle) * safeR,
  };
}

/**
 * Evaluates a continuous pointer drag sample against the current pin angle on the circular rail.
 * Enforces:
 * - Strict hollow-center deadzone (pointer inside center does not teleport/jitter pin)
 * - Counterclockwise-only angular progression (clockwise ignored with 0 damage)
 * - Seamless 360°/0° boundary wrap-around
 * - Anti-teleport angular step ceiling
 * - Continuous 4-decimal fractional damage proportional to rodDamagePower * capped speed multiplier
 */
export function evaluateReelerPointerStep(
  currentPinAngleRad: number,
  sample: ReelerPointerSample,
  rodDamagePower: number,
  cfg: Partial<ReelerMathConfig> = {}
): ReelerStepOutput {
  const conf: ReelerMathConfig = { ...DEFAULT_REELER_MATH_CONFIG, ...cfg };
  const safeCurrent = normalizeAngle0To2Pi(currentPinAngleRad);
  const safeRadius = Math.max(1, Number.isFinite(sample.radius) ? sample.radius : 1);
  const trackHit = isPointerOnReelerTrack(sample.dx, sample.dy, safeRadius, conf);

  if (!trackHit.onTrack) {
    return {
      accepted: false,
      nextPinAngleRad: safeCurrent,
      deltaCcwRad: 0,
      rotationFraction: 0,
      damageDealt: 0,
      speedMultiplier: 1,
      angularSpeedRad: 0,
      rejectedReason: trackHit.zone === 'outside_track' ? 'outside_track' : 'hollow_center',
    };
  }

  const pointerCcw = screenOffsetToCcwAngle(sample.dx, sample.dy);
  return evaluateReelerAngleStep(safeCurrent, pointerCcw, sample.dtSec, rodDamagePower, conf);
}

/**
 * Evaluates a target counterclockwise angle directly against the current pin angle.
 * Splits rotational distance (signedDelta / 2π) and damage continuously with 4-decimal precision.
 */
export function evaluateReelerAngleStep(
  currentPinAngleRad: number,
  targetCcwAngleRad: number,
  dtSec: number,
  rodDamagePower: number,
  cfg: Partial<ReelerMathConfig> = {}
): ReelerStepOutput {
  const conf: ReelerMathConfig = { ...DEFAULT_REELER_MATH_CONFIG, ...cfg };
  const safeCurrent = normalizeAngle0To2Pi(currentPinAngleRad);
  const safeTarget = normalizeAngle0To2Pi(targetCcwAngleRad);
  const signedDelta = normalizeSignedAngle(safeTarget - safeCurrent);

  // Ignore clockwise motion or sub-threshold micro jitter
  if (signedDelta <= conf.minDeltaRad) {
    return {
      accepted: false,
      nextPinAngleRad: safeCurrent,
      deltaCcwRad: 0,
      rotationFraction: 0,
      damageDealt: 0,
      speedMultiplier: 1,
      angularSpeedRad: 0,
      rejectedReason: 'clockwise_or_zero',
    };
  }

  // Prevent jumping directly across the circle to teleport the pin
  if (signedDelta > conf.maxStepRad) {
    return {
      accepted: false,
      nextPinAngleRad: safeCurrent,
      deltaCcwRad: 0,
      rotationFraction: 0,
      damageDealt: 0,
      speedMultiplier: 1,
      angularSpeedRad: 0,
      rejectedReason: 'teleport_guard',
    };
  }

  const safeDt = Math.max(0.008, Math.min(0.25, Number.isFinite(dtSec) ? dtSec : 0.016));
  const angularSpeedRad = signedDelta / safeDt;
  const excessSpeed = Math.max(0, angularSpeedRad - conf.baseAngularSpeedRad);
  const speedMultiplier = roundTo4Decimals(
    Math.min(
      Math.max(1.0, conf.speedMultiplierCap),
      Math.max(1.0, 1.0 + excessSpeed * Math.max(0, conf.speedBonusPerRad))
    )
  );

  const safeDamagePower = Math.max(0, Number.isFinite(rodDamagePower) ? rodDamagePower : 0);
  const rotationFraction = signedDelta / TWO_PI;
  const rawDamage = rotationFraction * safeDamagePower * speedMultiplier;
  // Preserve full floating precision for tiny sub-0.0001 steps while rounding standard steps cleanly to 4+ decimals
  const damageDealt = rawDamage >= 0.0001 ? Number(rawDamage.toFixed(6)) : rawDamage;

  return {
    accepted: true,
    nextPinAngleRad: normalizeAngle0To2Pi(safeCurrent + signedDelta),
    deltaCcwRad: signedDelta,
    rotationFraction: Number(rotationFraction.toFixed(6)),
    damageDealt,
    speedMultiplier,
    angularSpeedRad: roundTo4Decimals(angularSpeedRad),
  };
}

/** Creates an idle circular Reeler drag state anchored at `initialPinAngleRad`. */
export function createReelerDragState(initialPinAngleRad = 0): ReelerDragState {
  const norm = normalizeAngle0To2Pi(initialPinAngleRad);
  return {
    active: false,
    hasBaseline: false,
    previousPointerCcw: norm,
    requestedUnwrappedAngle: norm,
    acceptedUnwrappedAngle: norm,
    reelerPinAngleRad: norm,
    lagDeltaRad: 0,
    overSpeedRatio: 0,
    overspeedCooldownRemainingSec: 0,
  };
}

/**
 * Starts a new circular drag gesture.
 * Establishes pointer baseline ONLY if the pointer lands inside the circular Reeler track corridor,
 * without awarding rotation or damage, and clears any stale lag backlog.
 */
export function beginReelerDrag(
  state: ReelerDragState,
  sample: Pick<ReelerPointerSample, 'dx' | 'dy' | 'radius'>,
  cfg: Partial<ReelerMathConfig> = {}
): ReelerDragState {
  const conf: ReelerMathConfig = { ...DEFAULT_REELER_MATH_CONFIG, ...cfg };
  const safeRadius = Math.max(1, Number.isFinite(sample.radius) ? sample.radius : 1);
  const trackHit = isPointerOnReelerTrack(sample.dx, sample.dy, safeRadius, conf);
  const pointerCcw = trackHit.onTrack ? screenOffsetToCcwAngle(sample.dx, sample.dy) : state.previousPointerCcw;

  return {
    active: trackHit.onTrack,
    hasBaseline: trackHit.onTrack,
    previousPointerCcw: pointerCcw,
    requestedUnwrappedAngle: state.acceptedUnwrappedAngle,
    acceptedUnwrappedAngle: state.acceptedUnwrappedAngle,
    reelerPinAngleRad: normalizeAngle0To2Pi(state.acceptedUnwrappedAngle),
    lagDeltaRad: 0,
    overSpeedRatio: 0,
    overspeedCooldownRemainingSec: state.overspeedCooldownRemainingSec,
  };
}

/**
 * Evaluates a continuous pointer drag sample with true elapsed `dtSec` and lag-behind pace limiting.
 * Strictly confines dragging to the circular Reeler track corridor (`[minRadiusRatio, maxRadiusRatio]`):
 * leaving the track immediately drops baseline and rejects movement with 0 rotation/damage.
 */
export function stepReelerDrag(
  state: ReelerDragState,
  sample: ReelerPointerSample,
  rodDamagePower: number,
  cfg: Partial<ReelerMathConfig> = {}
): ReelerDragStepResult {
  const conf: ReelerMathConfig = { ...DEFAULT_REELER_MATH_CONFIG, ...cfg };
  const dtSec = sample.dtSec;

  const makeRejected = (
    nextState: ReelerDragState,
    reason: NonNullable<ReelerStepOutput['rejectedReason']>
  ): ReelerDragStepResult => ({
    accepted: false,
    nextPinAngleRad: nextState.reelerPinAngleRad,
    deltaCcwRad: 0,
    rotationFraction: 0,
    damageDealt: 0,
    speedMultiplier: 1,
    angularSpeedRad: 0,
    speedLimited: false,
    overSpeedRatio: nextState.overSpeedRatio,
    lagDeltaRad: nextState.lagDeltaRad,
    rejectedReason: reason,
    state: nextState,
    emitOverspeedPulse: false,
    requestedDeltaRad: 0,
    requestedAngularSpeedRad: 0,
  });

  if (!Number.isFinite(dtSec) || dtSec <= 0) {
    return makeRejected(state, 'invalid_dt');
  }

  const nextCooldown = Math.max(0, state.overspeedCooldownRemainingSec - dtSec);
  const safeRadius = Math.max(1, Number.isFinite(sample.radius) ? sample.radius : 1);
  const trackHit = isPointerOnReelerTrack(sample.dx, sample.dy, safeRadius, conf);

  const maxGap = conf.maxDtGapSec ?? DEFAULT_REELER_MAX_DT_GAP_SEC;
  if (dtSec > maxGap) {
    const pointerCcw = trackHit.onTrack ? screenOffsetToCcwAngle(sample.dx, sample.dy) : state.previousPointerCcw;
    const rebased: ReelerDragState = {
      ...state,
      active: trackHit.onTrack,
      hasBaseline: trackHit.onTrack,
      previousPointerCcw: pointerCcw,
      overSpeedRatio: 0,
      overspeedCooldownRemainingSec: nextCooldown,
    };
    return makeRejected(rebased, 'baseline_reset');
  }

  if (!trackHit.onTrack) {
    const offTrackState: ReelerDragState = {
      ...state,
      hasBaseline: false,
      overSpeedRatio: 0,
      overspeedCooldownRemainingSec: nextCooldown,
    };
    return makeRejected(
      offTrackState,
      trackHit.zone === 'outside_track' ? 'outside_track' : 'hollow_center'
    );
  }

  const pointerCcw = screenOffsetToCcwAngle(sample.dx, sample.dy);

  if (!state.active || !state.hasBaseline) {
    const initState: ReelerDragState = {
      ...state,
      active: true,
      hasBaseline: true,
      previousPointerCcw: pointerCcw,
      requestedUnwrappedAngle: state.acceptedUnwrappedAngle,
      lagDeltaRad: 0,
      overSpeedRatio: 0,
      overspeedCooldownRemainingSec: nextCooldown,
    };
    return makeRejected(initState, 'baseline_reset');
  }

  // Raw pointer movement since last valid sample (separate from lagging crank pin angle)
  const pointerDeltaRad = normalizeSignedAngle(pointerCcw - state.previousPointerCcw);

  // Guard clearly discontinuous teleports by rebasing pointer baseline with 0 damage
  if (pointerDeltaRad > conf.maxStepRad) {
    const rebased: ReelerDragState = {
      ...state,
      previousPointerCcw: pointerCcw,
      overSpeedRatio: 0,
      overspeedCooldownRemainingSec: nextCooldown,
    };
    return makeRejected(rebased, 'teleport_guard');
  }

  // Ignore clockwise motion and sub-threshold micro jitter
  if (pointerDeltaRad <= conf.minDeltaRad) {
    const ignoredState: ReelerDragState = {
      ...state,
      previousPointerCcw: pointerCcw,
      overSpeedRatio: 0,
      overspeedCooldownRemainingSec: nextCooldown,
    };
    return makeRejected(ignoredState, 'clockwise_or_zero');
  }

  const requestedDeltaRad = Math.max(0, pointerDeltaRad);
  const maxCap =
    typeof conf.maxAngularSpeedRad === 'number' && Number.isFinite(conf.maxAngularSpeedRad) && conf.maxAngularSpeedRad > 0
      ? conf.maxAngularSpeedRad
      : 0;
  const maxPermittedDeltaRad = maxCap > 0 ? maxCap * dtSec : Infinity;
  const acceptedDeltaRad = Math.min(requestedDeltaRad, maxPermittedDeltaRad);

  const requestedUnwrappedAngle = state.requestedUnwrappedAngle + requestedDeltaRad;
  const acceptedUnwrappedAngle = state.acceptedUnwrappedAngle + acceptedDeltaRad;
  const reelerPinAngleRad = normalizeAngle0To2Pi(acceptedUnwrappedAngle);
  const lagDeltaRad = Math.max(0, requestedUnwrappedAngle - acceptedUnwrappedAngle);

  const requestedAngularSpeedRad = requestedDeltaRad / dtSec;
  const acceptedAngularSpeedRad = acceptedDeltaRad / dtSec;
  const speedLimited = maxCap > 0 && requestedDeltaRad > maxPermittedDeltaRad + 1e-9;
  const overSpeedRatio = speedLimited
    ? Math.max(0, Math.min(1, (requestedAngularSpeedRad - maxCap) / maxCap))
    : 0;

  let emitOverspeedPulse = false;
  let updatedCooldown = nextCooldown;
  if (speedLimited && nextCooldown <= 0) {
    emitOverspeedPulse = true;
    updatedCooldown = conf.overspeedPulseCooldownSec ?? DEFAULT_REELER_OVERSPEED_PULSE_COOLDOWN_SEC;
  }

  // Evaluate existing speed multiplier strictly from ACCEPTED angular velocity
  const excessSpeed = Math.max(0, acceptedAngularSpeedRad - conf.baseAngularSpeedRad);
  const speedMultiplier = roundTo4Decimals(
    Math.min(
      Math.max(1.0, conf.speedMultiplierCap),
      Math.max(1.0, 1.0 + excessSpeed * Math.max(0, conf.speedBonusPerRad))
    )
  );

  const safeDamagePower = Math.max(0, Number.isFinite(rodDamagePower) ? rodDamagePower : 0);
  const rotationFraction = acceptedDeltaRad / TWO_PI;
  const rawDamage = rotationFraction * safeDamagePower * speedMultiplier;
  const damageDealt = rawDamage >= 0.0001 ? Number(rawDamage.toFixed(6)) : rawDamage;

  const nextState: ReelerDragState = {
    active: true,
    hasBaseline: true,
    previousPointerCcw: pointerCcw,
    requestedUnwrappedAngle,
    acceptedUnwrappedAngle,
    reelerPinAngleRad,
    lagDeltaRad,
    overSpeedRatio,
    overspeedCooldownRemainingSec: updatedCooldown,
  };

  return {
    accepted: true,
    nextPinAngleRad: reelerPinAngleRad,
    deltaCcwRad: acceptedDeltaRad,
    rotationFraction: Number(rotationFraction.toFixed(6)),
    damageDealt,
    speedMultiplier,
    angularSpeedRad: roundTo4Decimals(acceptedAngularSpeedRad),
    speedLimited,
    overSpeedRatio,
    lagDeltaRad,
    state: nextState,
    emitOverspeedPulse,
    requestedDeltaRad,
    requestedAngularSpeedRad: roundTo4Decimals(requestedAngularSpeedRad),
  };
}

/** Ends the active drag without advancing the crank pin or awarding extra damage. */
export function endReelerDrag(state: ReelerDragState): ReelerDragState {
  return {
    ...state,
    active: false,
    hasBaseline: false,
    requestedUnwrappedAngle: state.acceptedUnwrappedAngle,
    overSpeedRatio: 0,
  };
}

/** Smoothly decays visual crank lag after pointer release without moving the pin. */
export function stepReelerLagFade(state: ReelerDragState, dtSec: number): ReelerDragState {
  if (!Number.isFinite(dtSec) || dtSec <= 0) return state;
  const nextCooldown = Math.max(0, state.overspeedCooldownRemainingSec - dtSec);
  if (state.active) {
    if (nextCooldown === state.overspeedCooldownRemainingSec) return state;
    return { ...state, overspeedCooldownRemainingSec: nextCooldown };
  }
  if (state.lagDeltaRad <= 0 && state.overSpeedRatio <= 0) {
    if (nextCooldown === state.overspeedCooldownRemainingSec) return state;
    return { ...state, overspeedCooldownRemainingSec: nextCooldown };
  }
  const decay = Math.exp(-12.5 * dtSec);
  const nextLag = state.lagDeltaRad * decay;
  const nextOver = state.overSpeedRatio * decay;
  return {
    ...state,
    lagDeltaRad: nextLag < 0.002 ? 0 : nextLag,
    overSpeedRatio: nextOver < 0.005 ? 0 : nextOver,
    overspeedCooldownRemainingSec: nextCooldown,
  };
}

