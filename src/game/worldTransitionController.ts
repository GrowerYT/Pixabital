import { resolveViewportOrientation, type DeviceOrientation } from './orientation.ts';

export type WorldTransitionMode = 'enter_world' | 'leave_to_hub';

export type WorldTransitionPhase =
  | 'idle'
  | 'closing'
  | 'holding'
  | 'finishing_open'
  | 'aborting'
  | 'completed';

export type WorldTransitionAccent = 'cyan' | 'gold' | 'rift' | 'amber';

export type WorldTransitionAxis = 'horizontal' | 'vertical';

export type WorldDestinationKind = 'standard' | 'nexus' | 'rift' | 'mine_shaft' | 'hub';

export type WorldPreloadStage =
  | 'syncing_world'
  | 'priming_terrain'
  | 'closing_session'
  | 'preparing_hub'
  | 'ready'
  | 'aborted';

export interface WorldTransitionTimings {
  readonly enterClosingMs: number;
  readonly enterMinHoldMs: number;
  readonly enterReadyPulseMs: number;
  readonly enterOpeningMs: number;
  readonly exitClosingMs: number;
  readonly exitMinHoldMs: number;
  readonly exitReadyPulseMs: number;
  readonly exitOpeningMs: number;
  readonly abortOpeningMs: number;
}

export const WORLD_TRANSITION_TIMINGS: WorldTransitionTimings = Object.freeze({
  enterClosingMs: 320,
  enterMinHoldMs: 260,
  enterReadyPulseMs: 140,
  enterOpeningMs: 380,
  exitClosingMs: 210,
  exitMinHoldMs: 150,
  exitReadyPulseMs: 90,
  exitOpeningMs: 260,
  abortOpeningMs: 260,
});

export const WORLD_TRANSITION_REDUCED_TIMINGS: WorldTransitionTimings = Object.freeze({
  enterClosingMs: 130,
  enterMinHoldMs: 110,
  enterReadyPulseMs: 60,
  enterOpeningMs: 160,
  exitClosingMs: 95,
  exitMinHoldMs: 80,
  exitReadyPulseMs: 50,
  exitOpeningMs: 120,
  abortOpeningMs: 130,
});

export const MAX_WORLD_TRANSITION_DT_MS = 100;

export interface WorldTransitionMetadata {
  readonly targetName: string;
  readonly originName?: string | null;
  readonly worldKind?: 'standard' | 'mine_shaft' | 'rift';
  readonly riftTier?: number | null;
  /** Optional Idea #2: Owner subtitle on standard worlds (`null` = unclaimed, string = ownerName). */
  readonly ownerName?: string | null;
  readonly ownerKnown?: boolean;
}

export interface WorldTransitionThemeSpec {
  readonly accent: WorldTransitionAccent;
  readonly destinationKind: WorldDestinationKind;
  readonly title: string;
  readonly badgeLabel: string;
  readonly ownerSubtitle: string | null;
  readonly stageLabel: string;
  readonly stageProgress01: number;
}

export interface WorldTransitionSnapshot {
  readonly runId: number;
  readonly mode: WorldTransitionMode | null;
  readonly phase: WorldTransitionPhase;
  readonly reducedMotion: boolean;
  readonly phaseElapsedMs: number;
  readonly phaseProgress: number;
  readonly totalElapsedMs: number;
  /** 0 = fully open, 1 = shutters sealed at center seam. */
  readonly shutterClosure01: number;
  /** 0..1 intensity of the center seam & finishing pulse. */
  readonly seamPulse01: number;
  readonly isActive: boolean;
  readonly isOpaqueCover: boolean;
  readonly serverWorldJoined: boolean;
  readonly clientPreloadReady: boolean;
  readonly preloadStage: WorldPreloadStage;
  readonly metadata: WorldTransitionMetadata;
  readonly theme: WorldTransitionThemeSpec;
}

export interface WorldTransitionCallbacks {
  onPhaseChange?: (
    prevPhase: WorldTransitionPhase,
    nextPhase: WorldTransitionPhase,
    snapshot: WorldTransitionSnapshot
  ) => void;
  /** Fired once the shutters reach 100% opaque seal during `leave_to_hub` or `enter_world`. */
  onOpaqueSealReached?: (runId: number, mode: WorldTransitionMode) => void;
  onComplete?: (runId: number, mode: WorldTransitionMode) => void;
  onAbortComplete?: (runId: number) => void;
}

const ROMAN_TIERS: Record<number, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
};

/**
 * Resolves the shutter sweep axis from viewport dimensions or DeviceOrientation.
 * - Landscape (`width >= height`): `'horizontal'` (Left & Right shutters meeting at vertical center seam)
 * - Portrait (`height > width`): `'vertical'` (Top & Bottom shutters meeting at horizontal center seam)
 */
export function resolveShutterAxis(
  orientationOrWidth: DeviceOrientation | number,
  height?: number
): WorldTransitionAxis {
  const orientation: DeviceOrientation =
    typeof orientationOrWidth === 'string'
      ? orientationOrWidth
      : resolveViewportOrientation(orientationOrWidth, height ?? 0);
  return orientation === 'portrait' ? 'vertical' : 'horizontal';
}

export function inferDestinationKind(
  mode: WorldTransitionMode | null,
  metadata: WorldTransitionMetadata
): WorldDestinationKind {
  if (mode === 'leave_to_hub') return 'hub';
  const cleanName = (metadata.targetName || '').trim().toUpperCase();
  if (cleanName === 'NEXUS') return 'nexus';
  if (metadata.worldKind === 'rift' || cleanName.startsWith('RIFT_')) return 'rift';
  if (metadata.worldKind === 'mine_shaft' || cleanName.startsWith('MINE_')) return 'mine_shaft';
  return 'standard';
}

export function inferRiftTier(metadata: WorldTransitionMetadata): number {
  if (typeof metadata.riftTier === 'number' && metadata.riftTier >= 1 && metadata.riftTier <= 5) {
    return Math.round(metadata.riftTier);
  }
  const cleanName = (metadata.targetName || '').trim().toUpperCase();
  const match = /^RIFT_T(\d+)/.exec(cleanName);
  if (match) {
    const parsed = Number(match[1]);
    if (parsed >= 1 && parsed <= 5) return parsed;
  }
  return 1;
}

/**
 * Resolves dynamic destination tinting, world-type badge, owner subtitle (Idea #2),
 * and preload stage telemetry.
 */
export function resolveWorldTransitionTheme(
  mode: WorldTransitionMode | null,
  metadata: WorldTransitionMetadata,
  preloadStage: WorldPreloadStage
): WorldTransitionThemeSpec {
  const destinationKind = inferDestinationKind(mode, metadata);
  const cleanTarget = (metadata.targetName || 'NEXUS').trim().toUpperCase();

  let accent: WorldTransitionAccent = 'cyan';
  let title = cleanTarget;
  let badgeLabel = 'Standard World';
  let ownerSubtitle: string | null = null;

  if (destinationKind === 'hub') {
    accent = 'cyan';
    title = 'RETURNING TO HUB';
    badgeLabel = 'World Hub';
    if (metadata.originName) {
      ownerSubtitle = `Departing ${metadata.originName.trim().toUpperCase()}`;
    }
  } else if (destinationKind === 'nexus') {
    accent = 'gold';
    title = 'NEXUS';
    badgeLabel = 'Central Hub World';
    ownerSubtitle = 'Protected Sanctuary Sector';
  } else if (destinationKind === 'rift') {
    accent = 'rift';
    const tier = inferRiftTier(metadata);
    const roman = ROMAN_TIERS[tier] ?? String(tier);
    title = cleanTarget.startsWith('RIFT_') ? `DIMENSIONAL RIFT T-${tier}` : cleanTarget;
    badgeLabel = `Rift Tier ${roman}`;
    ownerSubtitle = 'Unstable Anomaly Chamber';
  } else if (destinationKind === 'mine_shaft') {
    accent = 'amber';
    title = cleanTarget.startsWith('MINE_') ? 'DEEP MINE SHAFT' : cleanTarget;
    badgeLabel = 'Mine Shaft';
    ownerSubtitle = 'Subterranean Excavation Sector';
  } else {
    accent = 'cyan';
    title = cleanTarget;
    badgeLabel = 'Standard World';
    if (metadata.ownerName && metadata.ownerName.trim().length > 0) {
      ownerSubtitle = `Owned by ${metadata.ownerName.trim()}`;
    } else if (metadata.ownerKnown) {
      ownerSubtitle = 'Unclaimed Sector';
    }
  }

  let stageLabel = 'Syncing World';
  let stageProgress01 = 0.34;
  switch (preloadStage) {
    case 'syncing_world':
      stageLabel = 'Syncing World';
      stageProgress01 = 0.36;
      break;
    case 'priming_terrain':
      stageLabel = 'Priming Terrain';
      stageProgress01 = 0.76;
      break;
    case 'closing_session':
      stageLabel = 'Closing Session';
      stageProgress01 = 0.42;
      break;
    case 'preparing_hub':
      stageLabel = 'Preparing Hub';
      stageProgress01 = 0.78;
      break;
    case 'ready':
      stageLabel = 'Ready';
      stageProgress01 = 1;
      break;
    case 'aborted':
      stageLabel = 'Returning';
      stageProgress01 = 0;
      break;
  }

  return {
    accent,
    destinationKind,
    title,
    badgeLabel,
    ownerSubtitle,
    stageLabel,
    stageProgress01,
  };
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const c = 1 - clamp01(t);
  return 1 - c * c * c;
}

function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export class WorldTransitionController {
  private runId = 0;
  private mode: WorldTransitionMode | null = null;
  private phase: WorldTransitionPhase = 'idle';
  private reducedMotion = false;
  private timings: WorldTransitionTimings = WORLD_TRANSITION_TIMINGS;
  private lastTickMs: number | null = null;
  private phaseElapsedMs = 0;
  private totalElapsedMs = 0;
  private readyReachedAtHoldMs: number | null = null;
  private opaqueSealNotified = false;
  private serverWorldJoined = false;
  private clientPreloadReady = false;
  private abortStartClosure01 = 1;
  private metadata: WorldTransitionMetadata = { targetName: 'NEXUS' };
  private callbacks: WorldTransitionCallbacks = {};

  public setCallbacks(callbacks: WorldTransitionCallbacks): void {
    this.callbacks = callbacks;
  }

  public getActiveRunId(): number {
    return this.phase !== 'idle' && this.phase !== 'completed' ? this.runId : 0;
  }

  public isActive(): boolean {
    return this.phase !== 'idle' && this.phase !== 'completed';
  }

  /**
   * Starts a voluntary World Entry (`Hub -> World` or `World -> World` warp).
   * If `options.alreadyJoined` is true (e.g., server-initiated in-world warp where `world_joined`
   * just arrived), the server gate starts pre-satisfied while shutters still sweep closed and
   * hold until client terrain preload & paint finish.
   */
  public startEnterWorld(
    metadata: WorldTransitionMetadata,
    nowMs: number,
    options?: { reducedMotion?: boolean; alreadyJoined?: boolean }
  ): number {
    this.runId += 1;
    this.mode = 'enter_world';
    this.reducedMotion = Boolean(options?.reducedMotion);
    this.timings = this.reducedMotion ? WORLD_TRANSITION_REDUCED_TIMINGS : WORLD_TRANSITION_TIMINGS;
    this.lastTickMs = nowMs;
    this.phaseElapsedMs = 0;
    this.totalElapsedMs = 0;
    this.readyReachedAtHoldMs = null;
    this.opaqueSealNotified = false;
    this.serverWorldJoined = Boolean(options?.alreadyJoined);
    this.clientPreloadReady = false;
    this.abortStartClosure01 = 1;
    this.metadata = {
      targetName: (metadata.targetName || 'NEXUS').trim().toUpperCase(),
      originName: metadata.originName ?? null,
      worldKind: metadata.worldKind,
      riftTier: metadata.riftTier ?? null,
      ownerName: metadata.ownerName ?? null,
      ownerKnown: Boolean(metadata.ownerKnown),
    };
    this.transitionTo('closing');
    return this.runId;
  }

  /**
   * Starts a voluntary World Exit (`World -> Hub`).
   * Uses brisker exit shutter timings while waiting for client-side Hub mount + paint commit
   * before running the outward finishing sequence.
   */
  public startLeaveToHub(
    originWorldName: string,
    nowMs: number,
    options?: { reducedMotion?: boolean }
  ): number {
    this.runId += 1;
    this.mode = 'leave_to_hub';
    this.reducedMotion = Boolean(options?.reducedMotion);
    this.timings = this.reducedMotion ? WORLD_TRANSITION_REDUCED_TIMINGS : WORLD_TRANSITION_TIMINGS;
    this.lastTickMs = nowMs;
    this.phaseElapsedMs = 0;
    this.totalElapsedMs = 0;
    this.readyReachedAtHoldMs = null;
    this.opaqueSealNotified = false;
    this.serverWorldJoined = true;
    this.clientPreloadReady = false;
    this.abortStartClosure01 = 1;
    this.metadata = {
      targetName: 'HUB',
      originName: (originWorldName || 'NEXUS').trim().toUpperCase(),
    };
    this.transitionTo('closing');
    return this.runId;
  }

  /**
   * Updates target world metadata once `world_joined` arrives with authoritative owner,
   * worldKind, and riftTier details, and marks the server gate ready.
   */
  public markWorldJoined(
    runId: number,
    resolvedMetadata?: Partial<WorldTransitionMetadata>
  ): void {
    if (runId !== this.runId || !this.isActive() || this.mode !== 'enter_world') return;
    this.serverWorldJoined = true;
    if (resolvedMetadata) {
      this.metadata = {
        ...this.metadata,
        ...resolvedMetadata,
        targetName: (resolvedMetadata.targetName || this.metadata.targetName)
          .trim()
          .toUpperCase(),
        ownerKnown:
          resolvedMetadata.ownerKnown !== undefined
            ? resolvedMetadata.ownerKnown
            : this.metadata.ownerKnown,
      };
    }
  }

  /**
   * Marks client-side terrain chunk preloading + live canvas paint (on entry)
   * or live ModeSelection Hub DOM mount + 2-frame paint (on voluntary exit) as complete.
   */
  public markClientPreloadPainted(runId: number): void {
    if (runId !== this.runId || !this.isActive()) return;
    this.clientPreloadReady = true;
  }

  /**
   * Smoothly aborts a pending world entry (e.g., `world_error` on locked/banned world)
   * by parting the shutters back to the origin view.
   */
  public abortCurrentTransition(runId?: number): void {
    if (!this.isActive()) return;
    if (typeof runId === 'number' && runId !== this.runId) return;
    if (this.phase === 'aborting') return;
    this.abortStartClosure01 = Math.max(0.15, this.computeShutterClosure01());
    this.phaseElapsedMs = 0;
    this.transitionTo('aborting');
  }

  /**
   * Immediately cancels any active transition with zero shutter animation.
   * Used for sudden involuntary exits (`world_kicked`, session kick, or fatal disconnect),
   * which cut directly back to the Menu and display the Explanatory System Response Pop-Up.
   */
  public cancelImmediately(): void {
    this.runId += 1;
    this.mode = null;
    this.phase = 'idle';
    this.phaseElapsedMs = 0;
    this.totalElapsedMs = 0;
    this.readyReachedAtHoldMs = null;
    this.opaqueSealNotified = false;
    this.serverWorldJoined = false;
    this.clientPreloadReady = false;
    this.lastTickMs = null;
  }

  public step(nowMs: number): WorldTransitionSnapshot {
    if (!this.isActive()) {
      return this.getSnapshot();
    }

    const rawDt = this.lastTickMs === null ? 0 : Math.max(0, nowMs - this.lastTickMs);
    this.lastTickMs = nowMs;
    const dt = Math.min(MAX_WORLD_TRANSITION_DT_MS, rawDt);

    this.phaseElapsedMs += dt;
    this.totalElapsedMs += dt;

    if (this.phase === 'closing') {
      const targetCloseMs =
        this.mode === 'leave_to_hub'
          ? this.timings.exitClosingMs
          : this.timings.enterClosingMs;
      if (this.phaseElapsedMs >= targetCloseMs) {
        this.phaseElapsedMs = 0;
        this.readyReachedAtHoldMs = null;
        this.transitionTo('holding');
        this.notifyOpaqueSealIfNeeded();
      }
    } else if (this.phase === 'holding') {
      this.notifyOpaqueSealIfNeeded();
      const minHoldMs =
        this.mode === 'leave_to_hub'
          ? this.timings.exitMinHoldMs
          : this.timings.enterMinHoldMs;
      const readyPulseMs =
        this.mode === 'leave_to_hub'
          ? this.timings.exitReadyPulseMs
          : this.timings.enterReadyPulseMs;

      const gatesSatisfied = this.serverWorldJoined && this.clientPreloadReady;
      if (gatesSatisfied && this.phaseElapsedMs >= minHoldMs) {
        if (this.readyReachedAtHoldMs === null) {
          this.readyReachedAtHoldMs = this.phaseElapsedMs;
        }
        if (this.phaseElapsedMs - this.readyReachedAtHoldMs >= readyPulseMs) {
          this.phaseElapsedMs = 0;
          this.transitionTo('finishing_open');
        }
      }
    } else if (this.phase === 'finishing_open') {
      const targetOpenMs =
        this.mode === 'leave_to_hub'
          ? this.timings.exitOpeningMs
          : this.timings.enterOpeningMs;
      if (this.phaseElapsedMs >= targetOpenMs) {
        const completedRunId = this.runId;
        const completedMode = this.mode ?? 'enter_world';
        this.phaseElapsedMs = targetOpenMs;
        this.transitionTo('completed');
        this.callbacks.onComplete?.(completedRunId, completedMode);
      }
    } else if (this.phase === 'aborting') {
      if (this.phaseElapsedMs >= this.timings.abortOpeningMs) {
        const abortedRunId = this.runId;
        this.phaseElapsedMs = this.timings.abortOpeningMs;
        this.transitionTo('completed');
        this.callbacks.onAbortComplete?.(abortedRunId);
      }
    }

    return this.getSnapshot();
  }

  public getSnapshot(): WorldTransitionSnapshot {
    const preloadStage = this.resolvePreloadStage();
    const theme = resolveWorldTransitionTheme(this.mode, this.metadata, preloadStage);
    const phaseProgress = this.computePhaseProgress();
    const shutterClosure01 = this.computeShutterClosure01();
    const seamPulse01 = this.computeSeamPulse01(preloadStage, phaseProgress);
    const isActive = this.isActive();
    const isOpaqueCover =
      isActive && (this.phase === 'holding' || shutterClosure01 >= 0.995);

    return {
      runId: this.runId,
      mode: this.mode,
      phase: this.phase,
      reducedMotion: this.reducedMotion,
      phaseElapsedMs: this.phaseElapsedMs,
      phaseProgress,
      totalElapsedMs: this.totalElapsedMs,
      shutterClosure01,
      seamPulse01,
      isActive,
      isOpaqueCover,
      serverWorldJoined: this.serverWorldJoined,
      clientPreloadReady: this.clientPreloadReady,
      preloadStage,
      metadata: this.metadata,
      theme,
    };
  }

  private notifyOpaqueSealIfNeeded(): void {
    if (this.opaqueSealNotified || !this.mode) return;
    this.opaqueSealNotified = true;
    this.callbacks.onOpaqueSealReached?.(this.runId, this.mode);
  }

  private transitionTo(nextPhase: WorldTransitionPhase): void {
    const prev = this.phase;
    if (prev === nextPhase) return;
    this.phase = nextPhase;
    const snap = this.getSnapshot();
    this.callbacks.onPhaseChange?.(prev, nextPhase, snap);
  }

  private resolvePreloadStage(): WorldPreloadStage {
    if (this.phase === 'aborting') return 'aborted';
    if (this.phase === 'finishing_open' || this.phase === 'completed') return 'ready';
    if (this.readyReachedAtHoldMs !== null) return 'ready';
    if (this.mode === 'leave_to_hub') {
      if (this.phase === 'closing' || !this.opaqueSealNotified) {
        return 'closing_session';
      }
      return this.clientPreloadReady ? 'ready' : 'preparing_hub';
    }
    if (!this.serverWorldJoined) {
      return 'syncing_world';
    }
    if (!this.clientPreloadReady) {
      return 'priming_terrain';
    }
    return 'ready';
  }

  private computePhaseProgress(): number {
    if (this.phase === 'closing') {
      const dur =
        this.mode === 'leave_to_hub'
          ? this.timings.exitClosingMs
          : this.timings.enterClosingMs;
      return clamp01(this.phaseElapsedMs / Math.max(1, dur));
    }
    if (this.phase === 'holding') {
      const minHold =
        this.mode === 'leave_to_hub'
          ? this.timings.exitMinHoldMs
          : this.timings.enterMinHoldMs;
      return clamp01(this.phaseElapsedMs / Math.max(1, minHold));
    }
    if (this.phase === 'finishing_open') {
      const dur =
        this.mode === 'leave_to_hub'
          ? this.timings.exitOpeningMs
          : this.timings.enterOpeningMs;
      return clamp01(this.phaseElapsedMs / Math.max(1, dur));
    }
    if (this.phase === 'aborting') {
      return clamp01(this.phaseElapsedMs / Math.max(1, this.timings.abortOpeningMs));
    }
    return 1;
  }

  private computeShutterClosure01(): number {
    if (this.phase === 'idle' || this.phase === 'completed') return 0;
    if (this.phase === 'holding') return 1;
    const p = this.computePhaseProgress();
    if (this.phase === 'closing') {
      return easeOutCubic(p);
    }
    if (this.phase === 'finishing_open') {
      return 1 - easeInOutCubic(p);
    }
    if (this.phase === 'aborting') {
      return this.abortStartClosure01 * (1 - easeOutCubic(p));
    }
    return 0;
  }

  private computeSeamPulse01(
    preloadStage: WorldPreloadStage,
    phaseProgress: number
  ): number {
    if (this.phase === 'closing') {
      return clamp01((phaseProgress - 0.55) / 0.45);
    }
    if (this.phase === 'holding') {
      return preloadStage === 'ready' ? 1 : 0.72;
    }
    if (this.phase === 'finishing_open') {
      return clamp01(1 - phaseProgress * 1.25);
    }
    return 0;
  }
}
