export interface OverlayStackEntry {
  id: string;
  onRequestClose: () => void;
}

/**
 * Pure, testable topmost-only overlay stack coordinator.
 * Ensures Escape and Back interactions only dismiss the topmost active overlay
 * (nested modal, confirmation dialog, or Portrait drill-down sheet) and never
 * close parent surfaces underneath.
 */
export class OverlayStackManager {
  private entries: OverlayStackEntry[] = [];

  register(id: string, onRequestClose: () => void): () => void {
    this.entries = this.entries.filter((entry) => entry.id !== id);
    this.entries.push({ id, onRequestClose });
    return () => {
      this.unregister(id);
    };
  }

  updateHandler(id: string, onRequestClose: () => void): void {
    const existing = this.entries.find((entry) => entry.id === id);
    if (existing) {
      existing.onRequestClose = onRequestClose;
    }
  }

  unregister(id: string): void {
    this.entries = this.entries.filter((entry) => entry.id !== id);
  }

  isTop(id: string): boolean {
    if (this.entries.length === 0) return false;
    return this.entries[this.entries.length - 1].id === id;
  }

  size(): number {
    return this.entries.length;
  }

  hasAny(): boolean {
    return this.entries.length > 0;
  }

  dispatchTopClose(): boolean {
    if (this.entries.length === 0) return false;
    const top = this.entries[this.entries.length - 1];
    top.onRequestClose();
    return true;
  }

  clear(): void {
    this.entries = [];
  }
}

export const globalOverlayStack = new OverlayStackManager();

let globalListenerAttached = false;

export function ensureGlobalOverlayEscapeListener(): void {
  if (globalListenerAttached || typeof window === 'undefined') return;
  globalListenerAttached = true;

  window.addEventListener(
    'keydown',
    (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (!globalOverlayStack.hasAny()) return;
      e.preventDefault();
      e.stopPropagation();
      globalOverlayStack.dispatchTopClose();
    },
    true
  );
}
