/**
 * Headless elapsed-time state machine & square-pixel grid utilities for
 * Alteria's Authentication-to-Main-Menu cinematic transition.
 *
 * Scoped strictly to Login / New Profile submission -> live Main Game Menu arrival.
 * Drives all six visual phases, dual readiness gates (authStatus + hubPrepStatus),
 * opaque pre-aperture live Hub mount confirmation, reduced-motion pacing,
 * genuine authentication-failure retreat, and fatal Hub-preparation exit.
 */

export type AuthTransitionPhase =
  | 'idle'
  | 'launching'
  | 'accelerating'
  | 'high_speed_hold'
  | 'decelerating'
  | 'mounting_hub'
  | 'second_shift'
  | 'stabilising'
  | 'completed'
  | 'aborting';

export type AuthGateStatus = 'idle' | 'pending' | 'succeeded' | 'failed';
export type HubPrepGateStatus = 'idle' | 'pending' | 'ready' | 'failed';
export type AuthTransitionSource = 'login' | 'register';

export interface AuthTransitionTimings {
  readonly launchingMs: number;
  readonly acceleratingMs: number;
  readonly minHoldMs: number;
  readonly deceleratingMs: number;
  readonly secondShiftMs: number;
  readonly stabilisingMs: number;
  readonly abortingMs: number;
}

/**
 * Balanced ~2.6s minimum presentation timings:
 * 380 + 640 + 260 + 480 + 460 + 380 = 2,600ms
 */
export const AUTH_TRANSITION_TIMINGS: AuthTransitionTimings = Object.freeze({
  launchingMs: 380,
  acceleratingMs: 640,
  minHoldMs: 260,
  deceleratingMs: 480,
  secondShiftMs: 460,
  stabilisingMs: 380,
  abortingMs: 440,
});

/**
 * Reduced-motion ~750ms minimum presentation timings:
 * 120 + 120 + 90 + 120 + 180 + 120 = 750ms
 * Preserves every phase, both readiness gates, opaque Hub mount, and hex-aperture shift.
 */
export const AUTH_TRANSITION_REDUCED_TIMINGS: AuthTransitionTimings = Object.freeze({
  launchingMs: 120,
  acceleratingMs: 120,
  minHoldMs: 90,
  deceleratingMs: 120,
  secondShiftMs: 180,
  stabilisingMs: 120,
  abortingMs: 200,
});

export const MAX_VISUAL_DT_MS = 100;

export interface AuthTransitionSnapshot {
  readonly runId: number;
  readonly source: AuthTransitionSource | null;
  readonly phase: AuthTransitionPhase;
  readonly authStatus: AuthGateStatus;
  readonly hubPrepStatus: HubPrepGateStatus;
  readonly hubMountedConfirmed: boolean;
  readonly reducedMotion: boolean;
  /** Elapsed time inside the current phase (ms). */
  readonly phaseElapsedMs: number;
  /** Normalized 0..1 progress inside bounded phases (for high_speed_hold, loops/grows gently via holdElapsedMs). */
  readonly phaseProgress: number;
  /** Total elapsed time since launch (ms). */
  readonly totalElapsedMs: number;
  /** Clamped visual delta time for particle advection (ms, capped at 100ms for tab-background safety). */
  readonly visualDtMs: number;
  /** True whenever an active transition is in progress and input must be locked. */
  readonly isActive: boolean;
  /** True when the transition canvas must cover the viewport at 100% opacity (end of decel + mounting_hub). */
  readonly isOpaqueCover: boolean;
  /** Intensity captured at the moment an auth abort started (0..1). */
  readonly abortEntryIntensity: number;
}

export interface AuthTransitionCallbacks {
  onPhaseChange?: (
    prevPhase: AuthTransitionPhase,
    nextPhase: AuthTransitionPhase,
    snapshot: AuthTransitionSnapshot
  ) => void;
  onRequestMountHub?: (runId: number) => void;
  onComplete?: (runId: number) => void;
  onAuthAbortComplete?: (runId: number) => void;
  onFatalHubPrepExit?: (runId: number) => void;
}

export interface SquarePixelGridSpec {
  readonly gridW: number;
  readonly gridH: number;
  readonly pixelStep: number;
  readonly pixelAspectRatio: number;
  readonly centerX: number;
  readonly centerY: number;
}

/**
 * Computes an integer-stepped low-resolution square-pixel buffer matching the viewport's
 * aspect ratio so pixel edges remain crisp and hexagons/circles never stretch across
 * portrait, landscape, or live window resizes.
 */
export function computeSquarePixelGrid(
  cssWidth: number,
  cssHeight: number,
  targetLongAxis = 240
): SquarePixelGridSpec {
  const safeW = Math.max(160, Math.round(Number.isFinite(cssWidth) ? cssWidth : 360));
  const safeH = Math.max(160, Math.round(Number.isFinite(cssHeight) ? cssHeight : 640));
  const clampedTarget = Math.max(180, Math.min(300, Math.round(targetLongAxis)));
  const longAxis = Math.max(safeW, safeH);

  let pixelStep = Math.max(2, Math.round(longAxis / clampedTarget));
  let gridW = Math.max(64, Math.floor(safeW / pixelStep));
  let gridH = Math.max(64, Math.floor(safeH / pixelStep));

  // Keep total pixel fill bounded for consistent mobile performance
  while (gridW * gridH > 78000 && pixelStep < 12) {
    pixelStep += 1;
    gridW = Math.max(64, Math.floor(safeW / pixelStep));
    gridH = Math.max(64, Math.floor(safeH / pixelStep));
  }

  const cellW = safeW / gridW;
  const cellH = safeH / gridH;
  const pixelAspectRatio = cellH > 0 ? cellW / cellH : 1;

  return {
    gridW,
    gridH,
    pixelStep,
    pixelAspectRatio,
    centerX: Math.floor(gridW * 0.5),
    centerY: Math.floor(gridH * 0.5),
  };
}

export function getMinimumArrivalDurationMs(timings: AuthTransitionTimings): number {
  return (
    timings.launchingMs +
    timings.acceleratingMs +
    timings.minHoldMs +
    timings.deceleratingMs +
    timings.secondShiftMs +
    timings.stabilisingMs
  );
}

export class AuthTransitionController {
  private nextRunSeq = 1;
  private activeRunId = 0;
  private source: AuthTransitionSource | null = null;
  private phase: AuthTransitionPhase = 'idle';
  private authStatus: AuthGateStatus = 'idle';
  private hubPrepStatus: HubPrepGateStatus = 'idle';
  private hubMountedConfirmed = false;
  private mountHubRequestedForRun = 0;

  private reducedMotion = false;
  private customTimings: AuthTransitionTimings | null = null;
  private launchStartedAtMs = 0;
  private phaseStartedAtMs = 0;
  private lastTickAtMs = 0;
  private visualDtMs = 0;
  private abortEntryIntensity = 0;

  private callbacks: AuthTransitionCallbacks;

  constructor(callbacks: AuthTransitionCallbacks = {}, customTimings?: AuthTransitionTimings) {
    this.callbacks = callbacks;
    if (customTimings) {
      this.customTimings = { ...customTimings };
    }
  }

  public setCallbacks(callbacks: AuthTransitionCallbacks): void {
    this.callbacks = callbacks;
  }

  public getTimings(): AuthTransitionTimings {
    if (this.customTimings) return this.customTimings;
    return this.reducedMotion ? AUTH_TRANSITION_REDUCED_TIMINGS : AUTH_TRANSITION_TIMINGS;
  }

  public isActive(): boolean {
    return this.phase !== 'idle';
  }

  public getActiveRunId(): number {
    return this.activeRunId;
  }

  public getSnapshot(nowMs?: number): AuthTransitionSnapshot {
    const t = typeof nowMs === 'number' ? Math.max(nowMs, this.phaseStartedAtMs) : this.lastTickAtMs;
    const phaseElapsedMs = this.phase === 'idle' ? 0 : Math.max(0, t - this.phaseStartedAtMs);
    const totalElapsedMs = this.phase === 'idle' ? 0 : Math.max(0, t - this.launchStartedAtMs);
    const timings = this.getTimings();

    let phaseProgress = 0;
    switch (this.phase) {
      case 'launching':
        phaseProgress = Math.min(1, phaseElapsedMs / Math.max(1, timings.launchingMs));
        break;
      case 'accelerating':
        phaseProgress = Math.min(1, phaseElapsedMs / Math.max(1, timings.acceleratingMs));
        break;
      case 'high_speed_hold':
        phaseProgress = Math.min(1, phaseElapsedMs / Math.max(1, timings.minHoldMs));
        break;
      case 'decelerating':
        phaseProgress = Math.min(1, phaseElapsedMs / Math.max(1, timings.deceleratingMs));
        break;
      case 'mounting_hub':
        phaseProgress = 1;
        break;
      case 'second_shift':
        phaseProgress = Math.min(1, phaseElapsedMs / Math.max(1, timings.secondShiftMs));
        break;
      case 'stabilising':
        phaseProgress = Math.min(1, phaseElapsedMs / Math.max(1, timings.stabilisingMs));
        break;
      case 'completed':
        phaseProgress = 1;
        break;
      case 'aborting':
        phaseProgress = Math.min(1, phaseElapsedMs / Math.max(1, timings.abortingMs));
        break;
      default:
        phaseProgress = 0;
    }

    const isOpaqueCover =
      this.phase === 'mounting_hub' ||
      (this.phase === 'decelerating' && phaseProgress >= 0.88);

    return {
      runId: this.activeRunId,
      source: this.source,
      phase: this.phase,
      authStatus: this.authStatus,
      hubPrepStatus: this.hubPrepStatus,
      hubMountedConfirmed: this.hubMountedConfirmed,
      reducedMotion: this.reducedMotion,
      phaseElapsedMs,
      phaseProgress,
      totalElapsedMs,
      visualDtMs: this.visualDtMs,
      isActive: this.phase !== 'idle',
      isOpaqueCover,
      abortEntryIntensity: this.abortEntryIntensity,
    };
  }

  /**
   * Starts a new cinematic transition strictly from 'idle'.
   * Returns a unique runId, or null if a transition is already active (duplicate-submission guard).
   */
  public beginLaunch(
    source: AuthTransitionSource,
    nowMs: number,
    reducedMotion = false
  ): number | null {
    if (this.phase !== 'idle') {
      return null;
    }

    const runId = this.nextRunSeq++;
    this.activeRunId = runId;
    this.source = source;
    this.reducedMotion = Boolean(reducedMotion);
    this.authStatus = 'pending';
    this.hubPrepStatus = 'pending';
    this.hubMountedConfirmed = false;
    this.mountHubRequestedForRun = 0;
    this.launchStartedAtMs = nowMs;
    this.phaseStartedAtMs = nowMs;
    this.lastTickAtMs = nowMs;
    this.visualDtMs = 0;
    this.abortEntryIntensity = 0;

    this.transitionPhase('launching', nowMs);
    return runId;
  }

  /**
   * Marks authentication as succeeded for the active run.
   * Does NOT by itself permit Hub arrival; hubPrepStatus must also become 'ready'.
   */
  public markAuthSucceeded(runId: number): boolean {
    if (runId !== this.activeRunId || this.phase === 'idle' || this.phase === 'aborting') {
      return false;
    }
    this.authStatus = 'succeeded';
    return true;
  }

  /**
   * Marks required Hub preparation as ready for the active run.
   */
  public markHubPrepReady(runId: number): boolean {
    if (runId !== this.activeRunId || this.phase === 'idle' || this.phase === 'aborting') {
      return false;
    }
    this.hubPrepStatus = 'ready';
    return true;
  }

  /**
   * Confirms that React has mounted and painted the real live ModeSelection Hub
   * behind the opaque transition canvas, unlocking Phase 5 (second_shift).
   */
  public confirmHubMountedAndPainted(runId: number, nowMs: number): boolean {
    if (runId !== this.activeRunId || this.phase === 'idle' || this.phase === 'aborting') {
      return false;
    }
    this.hubMountedConfirmed = true;
    if (this.phase === 'mounting_hub') {
      this.transitionPhase('second_shift', nowMs);
    }
    return true;
  }

  /**
   * Genuine authentication failure path (Login/Register returned error or network failed pre-auth).
   * Enters the controlled 440ms abort/retreat back to the still-mounted authentication view.
   */
  public markAuthFailed(runId: number, nowMs: number): boolean {
    if (runId !== this.activeRunId || this.phase === 'idle') {
      return false;
    }
    if (
      this.phase === 'aborting' ||
      this.phase === 'mounting_hub' ||
      this.phase === 'second_shift' ||
      this.phase === 'stabilising' ||
      this.phase === 'completed'
    ) {
      return false;
    }

    this.authStatus = 'failed';
    const currentSnap = this.getSnapshot(nowMs);
    this.abortEntryIntensity =
      this.phase === 'launching'
        ? 0.35 + currentSnap.phaseProgress * 0.35
        : this.phase === 'accelerating'
          ? 0.7 + currentSnap.phaseProgress * 0.3
          : 1.0;

    this.lastTickAtMs = Math.max(this.lastTickAtMs, nowMs);
    this.transitionPhase('aborting', nowMs);
    return true;
  }

  /**
   * Rare post-authentication fatal Hub preparation failure path.
   * Keeps authStatus = 'succeeded' untouched, exits the cinematic immediately without
   * playing the auth-failure retreat, and invokes onFatalHubPrepExit so the authenticated
   * Hub Preparation Recovery Dialog can take over cleanly.
   */
  public markHubPrepFailed(runId: number): boolean {
    if (runId !== this.activeRunId || this.phase === 'idle') {
      return false;
    }
    const prevPhase = this.phase;
    this.hubPrepStatus = 'failed';
    const finishedRunId = this.activeRunId;
    this.resetInternalState();
    const idleSnap = this.getSnapshot();
    this.callbacks.onPhaseChange?.(prevPhase, 'idle', idleSnap);
    this.callbacks.onFatalHubPrepExit?.(finishedRunId);
    return true;
  }

  /**
   * Immediate forced cleanup (e.g., component unmount).
   */
  public cancelAndReset(): void {
    if (this.phase === 'idle') return;
    const prevPhase = this.phase;
    this.resetInternalState();
    this.callbacks.onPhaseChange?.(prevPhase, 'idle', this.getSnapshot());
  }

  /**
   * Advances the timeline using a monotonic timestamp (e.g. performance.now() / RAF timestamp).
   * Safe under variable frame rates and tab backgrounding.
   */
  public advance(nowMs: number): AuthTransitionSnapshot {
    if (this.phase === 'idle') {
      return this.getSnapshot(nowMs);
    }

    const safeNow = Math.max(nowMs, this.lastTickAtMs);
    const rawDt = Math.max(0, safeNow - this.lastTickAtMs);
    this.visualDtMs = Math.min(rawDt, MAX_VISUAL_DT_MS);
    this.lastTickAtMs = safeNow;

    const timings = this.getTimings();

    // Process up to 6 sequential phase transitions cleanly if a tab was backgrounded
    // while strictly honoring every external gate (auth, hubPrep, hubMountedConfirmed).
    for (let guard = 0; guard < 6; guard++) {
      const elapsed = Math.max(0, safeNow - this.phaseStartedAtMs);

      if (this.phase === 'launching') {
        if (elapsed >= timings.launchingMs) {
          this.transitionPhase('accelerating', this.phaseStartedAtMs + timings.launchingMs);
          continue;
        }
        break;
      }

      if (this.phase === 'accelerating') {
        if (elapsed >= timings.acceleratingMs) {
          this.transitionPhase('high_speed_hold', this.phaseStartedAtMs + timings.acceleratingMs);
          continue;
        }
        break;
      }

      if (this.phase === 'high_speed_hold') {
        // Dual Arrival Gate: elapsed time alone can NEVER leave high_speed_hold.
        const arrivalPermitted =
          this.authStatus === 'succeeded' && this.hubPrepStatus === 'ready';
        if (arrivalPermitted && elapsed >= timings.minHoldMs) {
          // Anchor deceleration at safeNow so slow auth or tab resume never skips deceleration
          const decelStart =
            elapsed - timings.minHoldMs > MAX_VISUAL_DT_MS
              ? safeNow
              : this.phaseStartedAtMs + timings.minHoldMs;
          this.transitionPhase('decelerating', decelStart);
          continue;
        }
        break;
      }

      if (this.phase === 'decelerating') {
        if (elapsed >= timings.deceleratingMs) {
          const mountStart =
            elapsed - timings.deceleratingMs > MAX_VISUAL_DT_MS
              ? safeNow
              : this.phaseStartedAtMs + timings.deceleratingMs;
          this.transitionPhase('mounting_hub', mountStart);
          if (this.mountHubRequestedForRun !== this.activeRunId) {
            this.mountHubRequestedForRun = this.activeRunId;
            this.callbacks.onRequestMountHub?.(this.activeRunId);
          }
          // If confirmHubMountedAndPainted fired synchronously inside onRequestMountHub, loop continues
          continue;
        }
        break;
      }

      if (this.phase === 'mounting_hub') {
        // Opaque Pre-Aperture Gate: never opens Phase 5 until React confirms live Hub mount & paint
        if (this.hubMountedConfirmed) {
          this.transitionPhase('second_shift', safeNow);
          continue;
        }
        break;
      }

      if (this.phase === 'second_shift') {
        if (elapsed >= timings.secondShiftMs) {
          const stabStart =
            elapsed - timings.secondShiftMs > MAX_VISUAL_DT_MS
              ? safeNow
              : this.phaseStartedAtMs + timings.secondShiftMs;
          this.transitionPhase('stabilising', stabStart);
          continue;
        }
        break;
      }

      if (this.phase === 'stabilising') {
        if (elapsed >= timings.stabilisingMs) {
          const completedRunId = this.activeRunId;
          this.transitionPhase('completed', safeNow);
          this.resetInternalState();
          this.callbacks.onPhaseChange?.('completed', 'idle', this.getSnapshot(safeNow));
          this.callbacks.onComplete?.(completedRunId);
          break;
        }
        break;
      }

      if (this.phase === 'aborting') {
        if (elapsed >= timings.abortingMs) {
          const abortedRunId = this.activeRunId;
          this.resetInternalState();
          this.callbacks.onPhaseChange?.('aborting', 'idle', this.getSnapshot(safeNow));
          this.callbacks.onAuthAbortComplete?.(abortedRunId);
          break;
        }
        break;
      }

      break;
    }

    return this.getSnapshot(safeNow);
  }

  private transitionPhase(nextPhase: AuthTransitionPhase, startedAtMs: number): void {
    const prevPhase = this.phase;
    if (prevPhase === nextPhase) return;
    this.phase = nextPhase;
    this.phaseStartedAtMs = startedAtMs;
    const snap = this.getSnapshot(Math.max(startedAtMs, this.lastTickAtMs));
    this.callbacks.onPhaseChange?.(prevPhase, nextPhase, snap);
  }

  private resetInternalState(): void {
    this.activeRunId = 0;
    this.source = null;
    this.phase = 'idle';
    this.authStatus = 'idle';
    this.hubPrepStatus = 'idle';
    this.hubMountedConfirmed = false;
    this.mountHubRequestedForRun = 0;
    this.launchStartedAtMs = 0;
    this.phaseStartedAtMs = 0;
    this.visualDtMs = 0;
    this.abortEntryIntensity = 0;
  }
}
