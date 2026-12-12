/**
 * Coalesced World Save Scheduler
 *
 * Batches rapid per-tile edits (e.g., hold-and-drag break/place bursts) into a
 * single debounced disk / SQL / Firestore checkpoint instead of running synchronous
 * JSON serialization and disk I/O on every single tile mutation.
 *
 * Structural mutations, world exits, disconnects, and explicit flushes cancel any
 * pending timer and write synchronously immediately.
 */

export class CoalescedSaveScheduler {
  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  private callbacks = new Map<string, () => void>();
  private readonly defaultDelayMs: number;

  constructor(defaultDelayMs = 1500) {
    this.defaultDelayMs = defaultDelayMs;
  }

  schedule(key: string, saveFn: () => void, delayMs = this.defaultDelayMs): void {
    this.callbacks.set(key, saveFn);
    const existing = this.timers.get(key);
    if (existing) clearTimeout(existing);
    const timer = setTimeout(() => {
      this.timers.delete(key);
      const cb = this.callbacks.get(key);
      this.callbacks.delete(key);
      if (cb) cb();
    }, delayMs);
    if (typeof timer.unref === 'function') {
      timer.unref();
    }
    this.timers.set(key, timer);
  }

  cancel(key: string): void {
    const existing = this.timers.get(key);
    if (existing) {
      clearTimeout(existing);
      this.timers.delete(key);
    }
    this.callbacks.delete(key);
  }

  flush(key: string): boolean {
    const cb = this.callbacks.get(key);
    this.cancel(key);
    if (cb) {
      cb();
      return true;
    }
    return false;
  }

  flushAll(): number {
    const keys = Array.from(this.callbacks.keys());
    let flushed = 0;
    for (const key of keys) {
      if (this.flush(key)) flushed += 1;
    }
    return flushed;
  }

  get pendingCount(): number {
    return this.callbacks.size;
  }
}
