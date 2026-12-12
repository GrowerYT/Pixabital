export type HapticEventType =
  | 'hookStrike'
  | 'dazeEntry'
  | 'reelTick'
  | 'reelerOverspeed'
  | 'lowTension'
  | 'escapeSnap';

export interface HapticStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface HapticServiceOptions {
  vibrate?: ((pattern: number | number[]) => boolean) | null;
  now?: () => number;
  storage?: HapticStorageLike | null;
  storageKey?: string;
}

export const HAPTICS_STORAGE_KEY = 'alteria_haptics_enabled';
const REEL_TICK_STEP_RAD = Math.PI / 6; // ~30 deg of accepted CCW travel
const GLOBAL_MIN_INTERVAL_MS = 24;

interface HapticPatternSpec {
  pattern: number[];
  cooldownMs: number;
  priority: number;
  durationMs: number;
}

const HAPTIC_SPECS: Record<HapticEventType, HapticPatternSpec> = {
  hookStrike: { pattern: [18, 22, 28], cooldownMs: 180, priority: 3, durationMs: 68 },
  dazeEntry: { pattern: [24, 30, 18], cooldownMs: 180, priority: 3, durationMs: 72 },
  reelTick: { pattern: [8], cooldownMs: 45, priority: 1, durationMs: 8 },
  reelerOverspeed: { pattern: [14, 16, 14], cooldownMs: 90, priority: 2, durationMs: 44 },
  lowTension: { pattern: [18], cooldownMs: 450, priority: 2, durationMs: 18 },
  escapeSnap: { pattern: [45], cooldownMs: 250, priority: 4, durationMs: 45 },
};

function defaultNow(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function resolveDefaultStorage(): HapticStorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore restricted storage environments
  }
  return null;
}

function resolveDefaultVibrate(): ((pattern: number | number[]) => boolean) | null {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      return (pattern) => navigator.vibrate(pattern);
    }
  } catch {
    // Ignore restricted navigator environments
  }
  return null;
}

/**
 * Independent tactile haptic feedback dispatcher for fishing encounters.
 * Completely independent from SoundEngine mute state; degrades gracefully on unsupported devices.
 */
export class HapticFeedbackService {
  private enabled = true;
  private readonly customVibrate?: ((pattern: number | number[]) => boolean) | null;
  private readonly hasCustomVibrate: boolean;
  private readonly nowFn: () => number;
  private readonly storage: HapticStorageLike | null;
  private readonly storageKey: string;

  private lastGlobalTriggerAt = -Infinity;
  private activePatternEndsAt = -Infinity;
  private activePatternPriority = 0;
  private lastEventTriggerAt: Partial<Record<HapticEventType, number>> = {};
  private acceptedReelTravelAccumRad = 0;

  constructor(opts: HapticServiceOptions = {}) {
    this.hasCustomVibrate = 'vibrate' in opts;
    this.customVibrate = opts.vibrate ?? null;
    this.nowFn = opts.now ?? defaultNow;
    this.storage = 'storage' in opts ? (opts.storage ?? null) : resolveDefaultStorage();
    this.storageKey = opts.storageKey ?? HAPTICS_STORAGE_KEY;

    if (this.storage) {
      try {
        const stored = this.storage.getItem(this.storageKey);
        if (stored === '0' || stored === 'false') {
          this.enabled = false;
        } else if (stored === '1' || stored === 'true') {
          this.enabled = true;
        }
      } catch {
        // Ignore storage errors
      }
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.cancelAll();
    }
    if (this.storage) {
      try {
        this.storage.setItem(this.storageKey, this.enabled ? '1' : '0');
      } catch {
        // Ignore storage write failure
      }
    }
  }

  public isSupported(): boolean {
    if (this.hasCustomVibrate) {
      return typeof this.customVibrate === 'function';
    }
    return resolveDefaultVibrate() !== null;
  }

  public resetEncounter(): void {
    this.acceptedReelTravelAccumRad = 0;
    this.lastEventTriggerAt = {};
  }

  public cancelAll(): void {
    this.acceptedReelTravelAccumRad = 0;
    this.activePatternEndsAt = -Infinity;
    this.activePatternPriority = 0;
    const vibrateFn = this.hasCustomVibrate ? this.customVibrate : resolveDefaultVibrate();
    if (!vibrateFn) return;
    try {
      vibrateFn(0);
    } catch {
      // Ignore cancellation failure
    }
  }

  public trackAcceptedReelTravel(acceptedDeltaRad: number): boolean {
    if (!Number.isFinite(acceptedDeltaRad) || acceptedDeltaRad <= 0) return false;
    this.acceptedReelTravelAccumRad += acceptedDeltaRad;
    if (this.acceptedReelTravelAccumRad < REEL_TICK_STEP_RAD) {
      return false;
    }
    this.acceptedReelTravelAccumRad %= REEL_TICK_STEP_RAD;
    return this.trigger('reelTick');
  }

  public trigger(event: HapticEventType): boolean {
    if (!this.enabled) return false;
    const vibrateFn = this.hasCustomVibrate ? this.customVibrate : resolveDefaultVibrate();
    if (!vibrateFn) return false;

    const spec = HAPTIC_SPECS[event];
    const now = this.nowFn();
    const lastForEvent = this.lastEventTriggerAt[event] ?? -Infinity;

    if (now - lastForEvent < spec.cooldownMs) {
      return false;
    }
    if (now - this.lastGlobalTriggerAt < GLOBAL_MIN_INTERVAL_MS && spec.priority <= this.activePatternPriority) {
      return false;
    }
    // Avoid overlapping an active pattern unless a strictly higher-priority cue arrives
    if (now < this.activePatternEndsAt && spec.priority <= this.activePatternPriority) {
      return false;
    }

    try {
      const ok = vibrateFn([...spec.pattern]);
      this.lastGlobalTriggerAt = now;
      this.lastEventTriggerAt[event] = now;
      this.activePatternEndsAt = now + spec.durationMs;
      this.activePatternPriority = spec.priority;
      return ok !== false;
    } catch {
      return false;
    }
  }
}

export const hapticService = new HapticFeedbackService();
