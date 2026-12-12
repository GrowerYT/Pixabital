import { ITEM_IDS } from '../../game/catalogIds.ts';
import { isWearableHandTool } from '../../game/rules.ts';

export const HOTBAR_PRIMARY_HOLD_MS = 400;
export const HOTBAR_RADIAL_SEGMENTS = 12;

export interface PrimaryHoldState {
  activePointerId: number | null;
  startedAtMs: number | null;
  elapsedMs: number;
  completed: boolean;
  suppressNextClick: boolean;
}

export interface PrimaryHoldProgress {
  active: boolean;
  ratio: number;
  pct: number;
  completed: boolean;
  activeSegments: number;
  phaseColor: 'cyan' | 'gold';
}

export function createInitialPrimaryHoldState(): PrimaryHoldState {
  return {
    activePointerId: null,
    startedAtMs: null,
    elapsedMs: 0,
    completed: false,
    suppressNextClick: false,
  };
}

export function isPrimaryHoldUnequipEligible(
  equippedHandId: number | undefined | null,
  selectedItemId: number
): boolean {
  if (selectedItemId === ITEM_IDS.WRENCH) return false;
  return isWearableHandTool(equippedHandId);
}

export function computePrimaryHoldProgress(
  elapsedMs: number,
  active: boolean,
  holdMs = HOTBAR_PRIMARY_HOLD_MS,
  totalSegments = HOTBAR_RADIAL_SEGMENTS
): PrimaryHoldProgress {
  if (!active || elapsedMs < 0) {
    return {
      active: false,
      ratio: 0,
      pct: 0,
      completed: false,
      activeSegments: 0,
      phaseColor: 'cyan',
    };
  }
  if (elapsedMs >= holdMs) {
    return {
      active: true,
      ratio: 1,
      pct: 100,
      completed: true,
      activeSegments: totalSegments,
      phaseColor: 'gold',
    };
  }
  const pct = Math.min(99, Math.max(0, Math.floor((elapsedMs / holdMs) * 100)));
  const activeSegments = Math.min(
    totalSegments - 1,
    Math.max(0, Math.floor((elapsedMs / holdMs) * totalSegments))
  );
  return {
    active: true,
    ratio: pct / 100,
    pct,
    completed: false,
    activeSegments,
    phaseColor: pct >= 55 ? 'gold' : 'cyan',
  };
}

export function beginPrimaryHold(
  state: PrimaryHoldState,
  pointerId: number,
  nowMs: number,
  eligible: boolean
): PrimaryHoldState {
  if (!eligible) {
    return {
      activePointerId: null,
      startedAtMs: null,
      elapsedMs: 0,
      completed: false,
      suppressNextClick: false,
    };
  }
  if (state.activePointerId !== null && state.activePointerId !== pointerId) {
    return state;
  }
  return {
    activePointerId: pointerId,
    startedAtMs: nowMs,
    elapsedMs: 0,
    completed: false,
    suppressNextClick: false,
  };
}

export function advancePrimaryHold(
  state: PrimaryHoldState,
  nowMs: number,
  eligible: boolean,
  holdMs = HOTBAR_PRIMARY_HOLD_MS
): { state: PrimaryHoldState; triggeredUnequip: boolean } {
  if (state.activePointerId === null || state.startedAtMs === null) {
    return { state, triggeredUnequip: false };
  }
  if (!eligible) {
    return {
      state: {
        activePointerId: null,
        startedAtMs: null,
        elapsedMs: 0,
        completed: false,
        suppressNextClick: false,
      },
      triggeredUnequip: false,
    };
  }
  if (state.completed) {
    return { state, triggeredUnequip: false };
  }

  const elapsedMs = Math.max(0, nowMs - state.startedAtMs);
  if (elapsedMs >= holdMs) {
    return {
      state: {
        activePointerId: state.activePointerId,
        startedAtMs: state.startedAtMs,
        elapsedMs: holdMs,
        completed: true,
        suppressNextClick: true,
      },
      triggeredUnequip: true,
    };
  }

  return {
    state: {
      ...state,
      elapsedMs,
    },
    triggeredUnequip: false,
  };
}

export function releasePrimaryHold(
  state: PrimaryHoldState,
  pointerId: number,
  nowMs: number,
  eligible: boolean,
  holdMs = HOTBAR_PRIMARY_HOLD_MS
): { state: PrimaryHoldState; triggeredUnequip: boolean } {
  if (state.activePointerId !== pointerId) {
    return { state, triggeredUnequip: false };
  }
  if (state.completed) {
    return {
      state: {
        activePointerId: null,
        startedAtMs: null,
        elapsedMs: 0,
        completed: false,
        suppressNextClick: true,
      },
      triggeredUnequip: false,
    };
  }

  if (eligible && state.startedAtMs !== null) {
    const elapsedMs = Math.max(0, nowMs - state.startedAtMs);
    if (elapsedMs >= holdMs) {
      return {
        state: {
          activePointerId: null,
          startedAtMs: null,
          elapsedMs: 0,
          completed: false,
          suppressNextClick: true,
        },
        triggeredUnequip: true,
      };
    }
  }

  // Released early (< 400ms): clear timer cleanly and let onClick fire tap toggle once
  return {
    state: {
      activePointerId: null,
      startedAtMs: null,
      elapsedMs: 0,
      completed: false,
      suppressNextClick: false,
    },
    triggeredUnequip: false,
  };
}

export function cancelPrimaryHold(
  state: PrimaryHoldState,
  pointerId?: number
): PrimaryHoldState {
  if (
    pointerId !== undefined &&
    state.activePointerId !== null &&
    state.activePointerId !== pointerId
  ) {
    return state;
  }
  return {
    activePointerId: null,
    startedAtMs: null,
    elapsedMs: 0,
    completed: false,
    suppressNextClick: true,
  };
}

export function consumePrimaryClickSuppression(
  state: PrimaryHoldState
): { suppressed: boolean; state: PrimaryHoldState } {
  if (!state.suppressNextClick) {
    return { suppressed: false, state };
  }
  return {
    suppressed: true,
    state: {
      ...state,
      suppressNextClick: false,
    },
  };
}
