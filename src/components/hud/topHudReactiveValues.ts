import type { DatasetProgressionCurve } from '../../game/config.ts';
import { masteryXpForNextLevel, xpForNextLevel } from '../../game/rules.ts';

export type ReactiveHudValueKind =
  | 'gems'
  | 'alterbits'
  | 'pixobytes'
  | 'player_xp'
  | 'crop_xp'
  | 'farmablock_xp';

export type ReactiveHudIndicatorCategory = 'balance' | 'legacy_xp' | 'mastery_xp';
export type ReactiveHudIndicatorPhase = 'active' | 'exiting' | 'expired';

export interface TopHudValuesSnapshot {
  gems: number;
  alterbits: number;
  pixobytes: number;
  level: number;
  xp: number;
  cropMasteryLevel: number;
  cropMasteryXp: number;
  farmablockMasteryLevel: number;
  farmablockMasteryXp: number;
  /** Optional explicit next-level XP override or curve for Account Legacy XP */
  nextXp?: number | null;
  playerXpCurve?: DatasetProgressionCurve;
  playerLevelThresholdResolver?: (level: number) => number | undefined | null;
  awardedPlayerXp?: number | null;
  /** Optional explicit next-level XP override or curve for Crop Mastery */
  cropMasteryNextXp?: number | null;
  cropMasteryCurve?: DatasetProgressionCurve;
  cropLevelThresholdResolver?: (level: number) => number | undefined | null;
  awardedCropXp?: number | null;
  /** Optional explicit next-level XP override or curve for Farmablock Mastery */
  farmablockMasteryNextXp?: number | null;
  farmablockMasteryCurve?: DatasetProgressionCurve;
  farmablockLevelThresholdResolver?: (level: number) => number | undefined | null;
  awardedFarmablockXp?: number | null;
}

export interface ReactiveValueIndicator {
  kind: ReactiveHudValueKind;
  category: ReactiveHudIndicatorCategory;
  label: string;
  /** Authoritative snapshot value immediately prior to the latest diff update */
  previousSnapshotValue: number;
  /** Latest authoritative value (wallet balance for currencies, current-level XP for progression) */
  currentValue: number;
  /** Authoritative value when the current notification lifecycle started */
  lifecycleStartValue: number;
  /** Visual animation starting value for the latest counter transition (0 on XP level-up) */
  displayFromValue: number;
  /** Backwards-compatible alias for displayFromValue */
  previousValue: number;
  previousLevelValue?: number;
  levelValue?: number;
  /**
   * For balance indicators: algebraic net change over the current lifecycle (currentValue - lifecycleStartValue).
   * For XP indicators: total XP awarded over the current lifecycle summed across crossed thresholds (or null if unresolvable).
   */
  delta: number | null;
  deltaAvailable: boolean;
  levelDelta: number;
  xpCurrent?: number;
  xpNext?: number | null;
  ratioAvailable: boolean;
  initialPct: number;
  targetPct: number;
  hitCount: number;
  createdAtMs: number;
  enteredAtMs: number;
  updatedAtMs: number;
  lastGainAtMs: number;
  holdDurationMs: number;
  expiresAtMs: number;
  removeAtMs: number;
  exiting: boolean;
}

export interface ReactiveHudTrackerState {
  initialized: boolean;
  lastSnapshot: TopHudValuesSnapshot;
  indicators: Partial<Record<ReactiveHudValueKind, ReactiveValueIndicator>>;
  xpPulseExpiresAtMs: number;
  lastXpPulseKind: 'player_xp' | 'crop_xp' | 'farmablock_xp';
  playerLevelUpExpiresAtMs: number;
  playerLevelUpSeq: number;
}

export const BALANCE_HOLD_MS = 4600;
export const LEGACY_XP_HOLD_MS = 5400;
export const MASTERY_COIN_HOLD_MS = 4800;

export const REACTIVE_INDICATOR_HOLD_MS = BALANCE_HOLD_MS;
export const REACTIVE_INDICATOR_EXIT_MS = 360;
export const REACTIVE_XP_PULSE_HOLD_MS = 3600;
export const PLAYER_LEVEL_UP_GLOW_HOLD_MS = 1800;

export function getReactiveIndicatorCategory(
  kind: ReactiveHudValueKind
): ReactiveHudIndicatorCategory {
  if (kind === 'player_xp') return 'legacy_xp';
  if (kind === 'crop_xp' || kind === 'farmablock_xp') return 'mastery_xp';
  return 'balance';
}

export function getCategoryHoldDurationMs(category: ReactiveHudIndicatorCategory): number {
  switch (category) {
    case 'legacy_xp':
      return LEGACY_XP_HOLD_MS;
    case 'mastery_xp':
      return MASTERY_COIN_HOLD_MS;
    case 'balance':
    default:
      return BALANCE_HOLD_MS;
  }
}

export function getReactiveIndicatorPhase(
  ind: Pick<ReactiveValueIndicator, 'expiresAtMs' | 'removeAtMs'>,
  nowMs: number
): ReactiveHudIndicatorPhase {
  if (nowMs < ind.expiresAtMs) return 'active';
  if (nowMs < ind.removeAtMs) return 'exiting';
  return 'expired';
}

export interface ValidatedProgressState {
  pct: number;
  ratioAvailable: boolean;
  currentXpSafe: number;
  nextXpSafe: number | null;
  isCapped: boolean;
}

/**
 * Validates current-level XP against the next-level requirement.
 * Never substitutes 1 for missing/zero/invalid requirements and never returns a false 100% completion.
 */
export function validateProgressRatio(
  currentXp: number | undefined | null,
  nextLevelXp: number | undefined | null,
  isCapped = false
): ValidatedProgressState {
  const currentXpSafe =
    typeof currentXp === 'number' && Number.isFinite(currentXp) && currentXp > 0
      ? currentXp
      : 0;
  const validNext =
    typeof nextLevelXp === 'number' && Number.isFinite(nextLevelXp) && nextLevelXp > 0;

  if (isCapped) {
    return {
      pct: 100,
      ratioAvailable: true,
      currentXpSafe,
      nextXpSafe: validNext ? (nextLevelXp as number) : null,
      isCapped: true,
    };
  }

  if (!validNext) {
    return {
      pct: 0,
      ratioAvailable: false,
      currentXpSafe,
      nextXpSafe: null,
      isCapped: false,
    };
  }

  const rawPct = Math.round((currentXpSafe / (nextLevelXp as number)) * 100);
  const pct = Math.max(0, Math.min(100, rawPct));
  return {
    pct,
    ratioAvailable: true,
    currentXpSafe,
    nextXpSafe: nextLevelXp as number,
    isCapped: false,
  };
}

export function computeSafeProgressPct(
  currentXp: number | undefined | null,
  nextLevelXp: number | undefined | null,
  isCapped = false
): number {
  return validateProgressRatio(currentXp, nextLevelXp, isCapped).pct;
}

export interface DerivedXpAwardResult {
  delta: number | null;
  deltaAvailable: boolean;
}

/**
 * Derives the exact XP awarded across 0, 1, or multiple level transitions by summing
 * each crossed level's authoritative requirement. Never fabricates a +1 delta on invalid data.
 */
export function deriveXpAwardDelta(params: {
  prevLevel: number;
  prevXp: number;
  nextLevel: number;
  nextXp: number;
  getThresholdForLevel: (level: number) => number | undefined | null;
  explicitAward?: number | null;
}): DerivedXpAwardResult {
  const { prevLevel, prevXp, nextLevel, nextXp, getThresholdForLevel, explicitAward } = params;

  if (
    typeof explicitAward === 'number' &&
    Number.isFinite(explicitAward) &&
    explicitAward > 0
  ) {
    return { delta: explicitAward, deltaAvailable: true };
  }

  if (
    typeof prevLevel !== 'number' ||
    !Number.isFinite(prevLevel) ||
    prevLevel < 1 ||
    typeof nextLevel !== 'number' ||
    !Number.isFinite(nextLevel) ||
    nextLevel < prevLevel ||
    typeof prevXp !== 'number' ||
    !Number.isFinite(prevXp) ||
    prevXp < 0 ||
    typeof nextXp !== 'number' ||
    !Number.isFinite(nextXp) ||
    nextXp < 0
  ) {
    return { delta: null, deltaAvailable: false };
  }

  if (nextLevel === prevLevel) {
    const req = getThresholdForLevel(nextLevel);
    if (req !== undefined && req !== null && (!Number.isFinite(req) || req <= 0)) {
      return { delta: null, deltaAvailable: false };
    }
    const diff = nextXp - prevXp;
    return diff > 0
      ? { delta: diff, deltaAvailable: true }
      : { delta: null, deltaAvailable: false };
  }

  let totalAwarded = 0;
  for (let lvl = prevLevel; lvl < nextLevel; lvl++) {
    const req = getThresholdForLevel(lvl);
    if (typeof req !== 'number' || !Number.isFinite(req) || req <= 0) {
      return { delta: null, deltaAvailable: false };
    }
    if (lvl === prevLevel) {
      if (prevXp > req) {
        return { delta: null, deltaAvailable: false };
      }
      totalAwarded += req - prevXp;
    } else {
      totalAwarded += req;
    }
  }

  const finalLevelReq = getThresholdForLevel(nextLevel);
  if (
    finalLevelReq !== undefined &&
    finalLevelReq !== null &&
    (!Number.isFinite(finalLevelReq) || finalLevelReq <= 0)
  ) {
    return { delta: null, deltaAvailable: false };
  }

  totalAwarded += nextXp;
  return totalAwarded > 0
    ? { delta: totalAwarded, deltaAvailable: true }
    : { delta: null, deltaAvailable: false };
}

export function createInitialReactiveHudTrackerState(
  initial?: TopHudValuesSnapshot
): ReactiveHudTrackerState {
  return {
    initialized: Boolean(initial),
    lastSnapshot: initial
      ? { ...initial }
      : {
          gems: 0,
          alterbits: 0,
          pixobytes: 0,
          level: 1,
          xp: 0,
          cropMasteryLevel: 1,
          cropMasteryXp: 0,
          farmablockMasteryLevel: 1,
          farmablockMasteryXp: 0,
        },
    indicators: {},
    xpPulseExpiresAtMs: 0,
    lastXpPulseKind: 'player_xp',
    playerLevelUpExpiresAtMs: 0,
    playerLevelUpSeq: 0,
  };
}

function upsertBalanceIndicator(
  indicators: Partial<Record<ReactiveHudValueKind, ReactiveValueIndicator>>,
  kind: 'gems' | 'alterbits' | 'pixobytes',
  label: string,
  prevSnapshotValue: number,
  currentValue: number,
  rawDelta: number,
  nowMs: number,
  holdMs: number,
  exitMs: number
): void {
  const existing = indicators[kind];
  const isMounted = Boolean(existing && existing.removeAtMs > nowMs);

  const lifecycleStartValue = isMounted && existing ? existing.lifecycleStartValue : prevSnapshotValue;
  const displayFromValue = isMounted && existing ? existing.currentValue : prevSnapshotValue;
  const combinedDelta = currentValue - lifecycleStartValue;
  const hitCount = isMounted && existing ? existing.hitCount + 1 : 1;
  const createdAtMs = isMounted && existing ? existing.createdAtMs : nowMs;

  indicators[kind] = {
    kind,
    category: 'balance',
    label,
    previousSnapshotValue: prevSnapshotValue,
    currentValue,
    lifecycleStartValue,
    displayFromValue,
    previousValue: displayFromValue,
    delta: combinedDelta,
    deltaAvailable: combinedDelta !== 0,
    levelDelta: 0,
    ratioAvailable: false,
    initialPct: 0,
    targetPct: 0,
    hitCount,
    createdAtMs,
    enteredAtMs: createdAtMs,
    updatedAtMs: nowMs,
    lastGainAtMs: nowMs,
    holdDurationMs: holdMs,
    expiresAtMs: nowMs + holdMs,
    removeAtMs: nowMs + holdMs + exitMs,
    exiting: false,
  };
}

function upsertXpIndicator(
  indicators: Partial<Record<ReactiveHudValueKind, ReactiveValueIndicator>>,
  kind: 'player_xp' | 'crop_xp' | 'farmablock_xp',
  label: string,
  prevSnapshotValue: number,
  currentValue: number,
  prevLevelValue: number,
  currentLevelValue: number,
  rawLevelDelta: number,
  awardResult: DerivedXpAwardResult,
  currentLevelThreshold: number | undefined | null,
  nowMs: number,
  holdMs: number,
  exitMs: number
): void {
  const existing = indicators[kind];
  const isMounted = Boolean(existing && existing.removeAtMs > nowMs);
  const category = getReactiveIndicatorCategory(kind);

  const lifecycleStartValue = isMounted && existing ? existing.lifecycleStartValue : prevSnapshotValue;
  const basePreviousLevelValue =
    isMounted && existing && existing.previousLevelValue !== undefined
      ? existing.previousLevelValue
      : prevLevelValue;
  const combinedLevelDelta =
    isMounted && existing ? existing.levelDelta + rawLevelDelta : rawLevelDelta;

  const displayFromValue =
    rawLevelDelta > 0
      ? 0
      : isMounted && existing
        ? existing.currentValue
        : prevSnapshotValue;

  let combinedDelta: number | null = null;
  let deltaAvailable = false;
  if (isMounted && existing) {
    if (existing.deltaAvailable && existing.delta !== null && awardResult.deltaAvailable && awardResult.delta !== null) {
      combinedDelta = existing.delta + awardResult.delta;
      deltaAvailable = combinedDelta > 0;
    } else {
      combinedDelta = null;
      deltaAvailable = false;
    }
  } else if (awardResult.deltaAvailable && awardResult.delta !== null) {
    combinedDelta = awardResult.delta;
    deltaAvailable = combinedDelta > 0;
  }

  const targetProgress = validateProgressRatio(currentValue, currentLevelThreshold);
  const initialPct =
    rawLevelDelta > 0
      ? 0
      : targetProgress.ratioAvailable
        ? validateProgressRatio(displayFromValue, currentLevelThreshold).pct
        : 0;

  const hitCount = isMounted && existing ? existing.hitCount + 1 : 1;
  const createdAtMs = isMounted && existing ? existing.createdAtMs : nowMs;

  indicators[kind] = {
    kind,
    category,
    label,
    previousSnapshotValue: prevSnapshotValue,
    currentValue,
    lifecycleStartValue,
    displayFromValue,
    previousValue: displayFromValue,
    previousLevelValue: basePreviousLevelValue,
    levelValue: currentLevelValue,
    delta: combinedDelta,
    deltaAvailable,
    levelDelta: combinedLevelDelta,
    xpCurrent: targetProgress.currentXpSafe,
    xpNext: targetProgress.nextXpSafe,
    ratioAvailable: targetProgress.ratioAvailable,
    initialPct,
    targetPct: targetProgress.pct,
    hitCount,
    createdAtMs,
    enteredAtMs: createdAtMs,
    updatedAtMs: nowMs,
    lastGainAtMs: nowMs,
    holdDurationMs: holdMs,
    expiresAtMs: nowMs + holdMs,
    removeAtMs: nowMs + holdMs + exitMs,
    exiting: false,
  };
}

export function diffTopHudValues(
  prevState: ReactiveHudTrackerState,
  nextSnapshot: TopHudValuesSnapshot,
  nowMs: number,
  holdMsOverride?: number,
  exitMs: number = REACTIVE_INDICATOR_EXIT_MS
): ReactiveHudTrackerState {
  if (!prevState.initialized) {
    return {
      ...prevState,
      initialized: true,
      lastSnapshot: { ...nextSnapshot },
    };
  }

  const prev = prevState.lastSnapshot;
  const nextIndicators: Partial<Record<ReactiveHudValueKind, ReactiveValueIndicator>> = {};

  for (const [k, ind] of Object.entries(prevState.indicators) as Array<
    [ReactiveHudValueKind, ReactiveValueIndicator | undefined]
  >) {
    if (ind && ind.removeAtMs > nowMs) {
      nextIndicators[k] = {
        ...ind,
        exiting: getReactiveIndicatorPhase(ind, nowMs) === 'exiting',
      };
    }
  }

  let xpPulseExpiresAtMs = prevState.xpPulseExpiresAtMs > nowMs ? prevState.xpPulseExpiresAtMs : 0;
  let lastXpPulseKind: 'player_xp' | 'crop_xp' | 'farmablock_xp' = 'player_xp';
  let playerLevelUpExpiresAtMs =
    prevState.playerLevelUpExpiresAtMs > nowMs ? prevState.playerLevelUpExpiresAtMs : 0;
  let playerLevelUpSeq = prevState.playerLevelUpSeq ?? 0;

  const balanceHoldMs = holdMsOverride ?? getCategoryHoldDurationMs('balance');
  const legacyHoldMs = holdMsOverride ?? getCategoryHoldDurationMs('legacy_xp');
  const masteryHoldMs = holdMsOverride ?? getCategoryHoldDurationMs('mastery_xp');

  // 1. Gems (Category: 'balance')
  const gemsDelta = nextSnapshot.gems - prev.gems;
  if (gemsDelta !== 0) {
    upsertBalanceIndicator(
      nextIndicators,
      'gems',
      'Gems',
      prev.gems,
      nextSnapshot.gems,
      gemsDelta,
      nowMs,
      balanceHoldMs,
      exitMs
    );
  }

  // 2. DigiBits / alterbits (Category: 'balance')
  const alterbitsDelta = nextSnapshot.alterbits - prev.alterbits;
  if (alterbitsDelta !== 0) {
    upsertBalanceIndicator(
      nextIndicators,
      'alterbits',
      'DigiBits',
      prev.alterbits,
      nextSnapshot.alterbits,
      alterbitsDelta,
      nowMs,
      balanceHoldMs,
      exitMs
    );
  }

  // 3. Pixobytes (Category: 'balance')
  const pixobytesDelta = nextSnapshot.pixobytes - prev.pixobytes;
  if (pixobytesDelta !== 0) {
    upsertBalanceIndicator(
      nextIndicators,
      'pixobytes',
      'Pixobytes',
      prev.pixobytes,
      nextSnapshot.pixobytes,
      pixobytesDelta,
      nowMs,
      balanceHoldMs,
      exitMs
    );
  }

  // 4. Main Account Legacy Experience (Category: 'legacy_xp')
  const levelDelta = nextSnapshot.level - prev.level;
  const xpDelta = nextSnapshot.xp - prev.xp;
  if (levelDelta !== 0 || xpDelta !== 0) {
    const resolvePlayerThreshold = (lvl: number): number | undefined | null => {
      if (nextSnapshot.playerLevelThresholdResolver) {
        return nextSnapshot.playerLevelThresholdResolver(lvl);
      }
      if (lvl === nextSnapshot.level && nextSnapshot.nextXp !== undefined) {
        return nextSnapshot.nextXp;
      }
      if (lvl === prev.level && prev.nextXp !== undefined) {
        return prev.nextXp;
      }
      return xpForNextLevel(lvl, nextSnapshot.playerXpCurve);
    };
    const currentPlayerNextXp =
      nextSnapshot.nextXp !== undefined
        ? nextSnapshot.nextXp
        : resolvePlayerThreshold(nextSnapshot.level);
    const award = deriveXpAwardDelta({
      prevLevel: prev.level,
      prevXp: prev.xp,
      nextLevel: nextSnapshot.level,
      nextXp: nextSnapshot.xp,
      getThresholdForLevel: resolvePlayerThreshold,
      explicitAward: nextSnapshot.awardedPlayerXp,
    });
    upsertXpIndicator(
      nextIndicators,
      'player_xp',
      'Player Experience',
      prev.xp,
      nextSnapshot.xp,
      prev.level,
      nextSnapshot.level,
      levelDelta,
      award,
      currentPlayerNextXp,
      nowMs,
      legacyHoldMs,
      exitMs
    );
    xpPulseExpiresAtMs = nowMs + REACTIVE_XP_PULSE_HOLD_MS;
    lastXpPulseKind = 'player_xp';
    if (levelDelta > 0) {
      playerLevelUpExpiresAtMs = nowMs + PLAYER_LEVEL_UP_GLOW_HOLD_MS;
      playerLevelUpSeq += 1;
    }
  }

  // 5. Crop Mastery (Category: 'mastery_xp')
  const cropLvlDelta = nextSnapshot.cropMasteryLevel - prev.cropMasteryLevel;
  const cropXpDelta = nextSnapshot.cropMasteryXp - prev.cropMasteryXp;
  if (cropLvlDelta !== 0 || cropXpDelta !== 0) {
    const resolveCropThreshold = (lvl: number): number | undefined | null => {
      if (nextSnapshot.cropLevelThresholdResolver) {
        return nextSnapshot.cropLevelThresholdResolver(lvl);
      }
      if (lvl === nextSnapshot.cropMasteryLevel && nextSnapshot.cropMasteryNextXp !== undefined) {
        return nextSnapshot.cropMasteryNextXp;
      }
      if (lvl === prev.cropMasteryLevel && prev.cropMasteryNextXp !== undefined) {
        return prev.cropMasteryNextXp;
      }
      return masteryXpForNextLevel(lvl, nextSnapshot.cropMasteryCurve ?? 'crop');
    };
    const currentCropNextXp =
      nextSnapshot.cropMasteryNextXp !== undefined
        ? nextSnapshot.cropMasteryNextXp
        : resolveCropThreshold(nextSnapshot.cropMasteryLevel);
    const award = deriveXpAwardDelta({
      prevLevel: prev.cropMasteryLevel,
      prevXp: prev.cropMasteryXp,
      nextLevel: nextSnapshot.cropMasteryLevel,
      nextXp: nextSnapshot.cropMasteryXp,
      getThresholdForLevel: resolveCropThreshold,
      explicitAward: nextSnapshot.awardedCropXp,
    });
    upsertXpIndicator(
      nextIndicators,
      'crop_xp',
      'Crop Mastery',
      prev.cropMasteryXp,
      nextSnapshot.cropMasteryXp,
      prev.cropMasteryLevel,
      nextSnapshot.cropMasteryLevel,
      cropLvlDelta,
      award,
      currentCropNextXp,
      nowMs,
      masteryHoldMs,
      exitMs
    );
  }

  // 6. Farmablock Mastery (Category: 'mastery_xp')
  const farmaLvlDelta = nextSnapshot.farmablockMasteryLevel - prev.farmablockMasteryLevel;
  const farmaXpDelta = nextSnapshot.farmablockMasteryXp - prev.farmablockMasteryXp;
  if (farmaLvlDelta !== 0 || farmaXpDelta !== 0) {
    const resolveFarmaThreshold = (lvl: number): number | undefined | null => {
      if (nextSnapshot.farmablockLevelThresholdResolver) {
        return nextSnapshot.farmablockLevelThresholdResolver(lvl);
      }
      if (
        lvl === nextSnapshot.farmablockMasteryLevel &&
        nextSnapshot.farmablockMasteryNextXp !== undefined
      ) {
        return nextSnapshot.farmablockMasteryNextXp;
      }
      if (lvl === prev.farmablockMasteryLevel && prev.farmablockMasteryNextXp !== undefined) {
        return prev.farmablockMasteryNextXp;
      }
      return masteryXpForNextLevel(lvl, nextSnapshot.farmablockMasteryCurve ?? 'farmablock');
    };
    const currentFarmaNextXp =
      nextSnapshot.farmablockMasteryNextXp !== undefined
        ? nextSnapshot.farmablockMasteryNextXp
        : resolveFarmaThreshold(nextSnapshot.farmablockMasteryLevel);
    const award = deriveXpAwardDelta({
      prevLevel: prev.farmablockMasteryLevel,
      prevXp: prev.farmablockMasteryXp,
      nextLevel: nextSnapshot.farmablockMasteryLevel,
      nextXp: nextSnapshot.farmablockMasteryXp,
      getThresholdForLevel: resolveFarmaThreshold,
      explicitAward: nextSnapshot.awardedFarmablockXp,
    });
    upsertXpIndicator(
      nextIndicators,
      'farmablock_xp',
      'Farmablock Mastery',
      prev.farmablockMasteryXp,
      nextSnapshot.farmablockMasteryXp,
      prev.farmablockMasteryLevel,
      nextSnapshot.farmablockMasteryLevel,
      farmaLvlDelta,
      award,
      currentFarmaNextXp,
      nowMs,
      masteryHoldMs,
      exitMs
    );
  }

  return {
    initialized: true,
    lastSnapshot: { ...nextSnapshot },
    indicators: nextIndicators,
    xpPulseExpiresAtMs,
    lastXpPulseKind,
    playerLevelUpExpiresAtMs,
    playerLevelUpSeq,
  };
}

export function pruneExpiredReactiveIndicators(
  state: ReactiveHudTrackerState,
  nowMs: number
): ReactiveHudTrackerState {
  let changed = false;
  const nextIndicators: Partial<Record<ReactiveHudValueKind, ReactiveValueIndicator>> = {};
  for (const [k, ind] of Object.entries(state.indicators) as Array<
    [ReactiveHudValueKind, ReactiveValueIndicator | undefined]
  >) {
    if (!ind) continue;
    if (ind.removeAtMs > nowMs) {
      const isExiting = getReactiveIndicatorPhase(ind, nowMs) === 'exiting';
      if (ind.exiting !== isExiting) {
        changed = true;
        nextIndicators[k] = { ...ind, exiting: isExiting };
      } else {
        nextIndicators[k] = ind;
      }
    } else {
      changed = true;
    }
  }
  const nextPulse = state.xpPulseExpiresAtMs > nowMs ? state.xpPulseExpiresAtMs : 0;
  if (nextPulse !== state.xpPulseExpiresAtMs) {
    changed = true;
  }
  const nextLevelUp =
    state.playerLevelUpExpiresAtMs > nowMs ? state.playerLevelUpExpiresAtMs : 0;
  if (nextLevelUp !== state.playerLevelUpExpiresAtMs) {
    changed = true;
  }
  if (!changed) return state;
  return {
    ...state,
    indicators: nextIndicators,
    xpPulseExpiresAtMs: nextPulse,
    playerLevelUpExpiresAtMs: nextLevelUp,
  };
}

const INDICATOR_ORDER: ReadonlyArray<ReactiveHudValueKind> = [
  'gems',
  'alterbits',
  'pixobytes',
  'player_xp',
  'crop_xp',
  'farmablock_xp',
];

const BALANCE_ORDER: ReadonlyArray<'gems' | 'alterbits' | 'pixobytes'> = [
  'gems',
  'alterbits',
  'pixobytes',
];

const MASTERY_ORDER: ReadonlyArray<'crop_xp' | 'farmablock_xp'> = [
  'crop_xp',
  'farmablock_xp',
];

export function getActiveReactiveIndicatorsList(
  state: ReactiveHudTrackerState,
  nowMs: number
): ReactiveValueIndicator[] {
  const list: ReactiveValueIndicator[] = [];
  for (const kind of INDICATOR_ORDER) {
    const ind = state.indicators[kind];
    if (ind && ind.removeAtMs > nowMs) {
      const exiting = getReactiveIndicatorPhase(ind, nowMs) === 'exiting';
      list.push(ind.exiting === exiting ? ind : { ...ind, exiting });
    }
  }
  return list;
}

export interface PartitionedReactiveZones {
  balanceList: ReactiveValueIndicator[];
  legacyXpIndicator: ReactiveValueIndicator | null;
  masteryList: ReactiveValueIndicator[];
}

export function partitionReactiveIndicatorsByZone(
  state: ReactiveHudTrackerState,
  nowMs: number
): PartitionedReactiveZones {
  const balanceList: ReactiveValueIndicator[] = [];
  for (const kind of BALANCE_ORDER) {
    const ind = state.indicators[kind];
    if (ind && ind.removeAtMs > nowMs) {
      const exiting = getReactiveIndicatorPhase(ind, nowMs) === 'exiting';
      balanceList.push(ind.exiting === exiting ? ind : { ...ind, exiting });
    }
  }

  let legacyXpIndicator: ReactiveValueIndicator | null = null;
  const legacyInd = state.indicators.player_xp;
  if (legacyInd && legacyInd.removeAtMs > nowMs) {
    const exiting = getReactiveIndicatorPhase(legacyInd, nowMs) === 'exiting';
    legacyXpIndicator = legacyInd.exiting === exiting ? legacyInd : { ...legacyInd, exiting };
  }

  const masteryList: ReactiveValueIndicator[] = [];
  for (const kind of MASTERY_ORDER) {
    const ind = state.indicators[kind];
    if (ind && ind.removeAtMs > nowMs) {
      const exiting = getReactiveIndicatorPhase(ind, nowMs) === 'exiting';
      masteryList.push(ind.exiting === exiting ? ind : { ...ind, exiting });
    }
  }

  return {
    balanceList,
    legacyXpIndicator,
    masteryList,
  };
}

// ---------------------------------------------------------------------------
// Pure Bounding-Box Collision & Three-Zone Layout Solver
// ---------------------------------------------------------------------------

export interface HudRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface HudSize {
  width: number;
  height: number;
}

export interface HudZoneLayoutMetrics {
  viewportWidth: number;
  viewportHeight: number;
  safeAreaTop?: number;
  safeAreaLeft?: number;
  safeAreaRight?: number;
  rootPad?: number;
  minGap?: number;
  isMacroFishing: boolean;
  profileExpanded: boolean;
  hasBalanceIndicators: boolean;
  hasLegacyXpIndicator: boolean;
  hasMasteryIndicators: boolean;
  topLeftTriggerRect: HudRect;
  topRightControlsRect: HudRect;
  masteryDockSize: HudSize;
  treasuryRailSize: HudSize;
  legacyRibbonStandardSize: HudSize;
  legacyRibbonCompactSize: HudSize;
  drawerRect?: HudRect | null;
  centerObstacleRects?: HudRect[];
}

export interface ResolvedHudZoneLayout {
  masteryDockVisible: boolean;
  masteryDockRect: HudRect;
  treasuryRailVisible: boolean;
  treasuryRailRect: HudRect;
  legacyRibbonVisible: boolean;
  legacyRibbonVariant: 'standard' | 'compact';
  legacyRibbonDeferred: boolean;
  legacyRibbonRect: HudRect;
}

export function rectsIntersectWithGap(a: HudRect, b: HudRect, gap = 0): boolean {
  return (
    a.left < b.right + gap &&
    a.right + gap > b.left &&
    a.top < b.bottom + gap &&
    a.bottom + gap > b.top
  );
}

/**
 * Pure geometry solver that computes non-overlapping bounding boxes for all three HUD indicator zones
 * using actual measured zone and control rectangles.
 */
export function resolveThreeZoneHudLayout(
  metrics: HudZoneLayoutMetrics
): ResolvedHudZoneLayout {
  const safeTop = Math.max(0, metrics.safeAreaTop ?? 0);
  const safeLeft = Math.max(0, metrics.safeAreaLeft ?? 0);
  const safeRight = Math.max(0, metrics.safeAreaRight ?? 0);
  const rootPad = Math.max(0, metrics.rootPad ?? 6);
  const minGap = Math.max(0, metrics.minGap ?? 8);

  const cornerVerticalGap = 6;

  // 1. Compute Mastery Coin Dock Rect (Top-Left, directly below collapsed Profile trigger)
  const masteryLeft = Math.max(safeLeft + rootPad, metrics.topLeftTriggerRect.left);
  const masteryTop = Math.max(safeTop + rootPad, metrics.topLeftTriggerRect.bottom + cornerVerticalGap);
  const masteryDockRect: HudRect = {
    left: masteryLeft,
    top: masteryTop,
    right: masteryLeft + Math.max(0, metrics.masteryDockSize.width),
    bottom: masteryTop + Math.max(0, metrics.masteryDockSize.height),
  };

  // Mastery dock is suppressed during Macro Fishing or whenever Profile Drawer is expanded
  const masteryDockVisible =
    !metrics.isMacroFishing && !metrics.profileExpanded && metrics.hasMasteryIndicators;

  // 2. Compute Treasury Balance Rail Rect (Top-Right, directly below utility controls)
  const treasuryRight = Math.min(
    metrics.viewportWidth - safeRight - rootPad,
    metrics.topRightControlsRect.right
  );
  const treasuryTop = Math.max(
    safeTop + rootPad,
    metrics.topRightControlsRect.bottom + cornerVerticalGap
  );
  const treasuryRailRect: HudRect = {
    left: treasuryRight - Math.max(0, metrics.treasuryRailSize.width),
    top: treasuryTop,
    right: treasuryRight,
    bottom: treasuryTop + Math.max(0, metrics.treasuryRailSize.height),
  };

  const drawerOverlapsTreasury = Boolean(
    metrics.profileExpanded &&
      metrics.drawerRect &&
      rectsIntersectWithGap(treasuryRailRect, metrics.drawerRect, minGap)
  );
  const treasuryRailVisible =
    !metrics.isMacroFishing && !drawerOverlapsTreasury && metrics.hasBalanceIndicators;

  // 3. Solve Top-Center Account Legacy XP Ribbon placement
  const activeObstacles: HudRect[] = [
    metrics.topLeftTriggerRect,
    metrics.topRightControlsRect,
  ];
  if (masteryDockVisible) {
    activeObstacles.push(masteryDockRect);
  }
  if (treasuryRailVisible) {
    activeObstacles.push(treasuryRailRect);
  }
  if (metrics.profileExpanded && metrics.drawerRect) {
    activeObstacles.push(metrics.drawerRect);
  }
  if (metrics.centerObstacleRects && metrics.centerObstacleRects.length > 0) {
    activeObstacles.push(...metrics.centerObstacleRects);
  }

  const maxRibbonBottom = Math.max(180, Math.round(metrics.viewportHeight * 0.48));
  const minBoundLeft = safeLeft + rootPad;
  const maxBoundRight = metrics.viewportWidth - safeRight - rootPad;

  const buildCenteredRibbonRect = (topY: number, size: HudSize): HudRect => {
    const w = Math.max(0, size.width);
    const h = Math.max(0, size.height);
    const left = Math.round((metrics.viewportWidth - w) / 2);
    return {
      left,
      top: topY,
      right: left + w,
      bottom: topY + h,
    };
  };

  const isCandidateSafe = (cand: HudRect): boolean => {
    if (cand.left < minBoundLeft || cand.right > maxBoundRight) return false;
    if (cand.bottom > maxRibbonBottom) return false;
    for (const obs of activeObstacles) {
      if (rectsIntersectWithGap(cand, obs, minGap)) {
        return false;
      }
    }
    return true;
  };

  // Candidate Row A: Primary top row (between top-left trigger and top-right controls)
  const rowATop = Math.max(
    safeTop + rootPad,
    Math.min(metrics.topLeftTriggerRect.top, metrics.topRightControlsRect.top)
  );
  // Candidate Row B: Directly below the top bar row (between corner indicator zones if clear)
  const rowBTop =
    Math.max(metrics.topLeftTriggerRect.bottom, metrics.topRightControlsRect.bottom) + minGap;
  // Candidate Row C: Directly below the lowest active measured corner-zone boundary
  const lowestCornerBottom = Math.max(
    metrics.topLeftTriggerRect.bottom,
    metrics.topRightControlsRect.bottom,
    masteryDockVisible ? masteryDockRect.bottom : 0,
    treasuryRailVisible ? treasuryRailRect.bottom : 0
  );
  const rowCTop = lowestCornerBottom + minGap;

  const candidateRows = [rowATop, rowBTop, rowCTop];

  let chosenRect = buildCenteredRibbonRect(rowCTop, metrics.legacyRibbonCompactSize);
  let chosenVariant: 'standard' | 'compact' = 'compact';
  let foundSafe = false;

  if (!metrics.isMacroFishing && metrics.hasLegacyXpIndicator) {
    for (const rowTop of candidateRows) {
      const stdRect = buildCenteredRibbonRect(rowTop, metrics.legacyRibbonStandardSize);
      if (isCandidateSafe(stdRect)) {
        chosenRect = stdRect;
        chosenVariant = 'standard';
        foundSafe = true;
        break;
      }
      const cmpRect = buildCenteredRibbonRect(rowTop, metrics.legacyRibbonCompactSize);
      if (isCandidateSafe(cmpRect)) {
        chosenRect = cmpRect;
        chosenVariant = 'compact';
        foundSafe = true;
        break;
      }
    }
  }

  const legacyRibbonDeferred =
    !metrics.isMacroFishing && metrics.hasLegacyXpIndicator && !foundSafe;
  const legacyRibbonVisible =
    !metrics.isMacroFishing && metrics.hasLegacyXpIndicator && foundSafe;

  return {
    masteryDockVisible,
    masteryDockRect,
    treasuryRailVisible,
    treasuryRailRect,
    legacyRibbonVisible,
    legacyRibbonVariant: chosenVariant,
    legacyRibbonDeferred,
    legacyRibbonRect: chosenRect,
  };
}
