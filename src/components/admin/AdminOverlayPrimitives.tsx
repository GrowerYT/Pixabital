import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import type { DeviceOrientation } from '../../game/orientation.ts';
import { WindowCloseButton } from '../WindowCloseButton.tsx';
import {
  resolveAdminInternalLayout,
  type CenteredModalSize,
} from './adminWorkspaceLayout.ts';
import {
  ensureGlobalOverlayEscapeListener,
  globalOverlayStack,
} from './overlayStack.ts';

export interface ViewportMetrics {
  width: number;
  height: number;
}

export function useViewportMetrics(): ViewportMetrics {
  const [metrics, setMetrics] = useState<ViewportMetrics>(() => {
    if (typeof window === 'undefined') return { width: 1280, height: 720 };
    return { width: window.innerWidth, height: window.innerHeight };
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sync = () => {
      const nextW = window.innerWidth;
      const nextH = window.innerHeight;
      setMetrics((prev) =>
        prev.width === nextW && prev.height === nextH
          ? prev
          : { width: nextW, height: nextH }
      );
    };
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
    };
  }, []);

  return metrics;
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selectors = [
    'button:not([disabled])',
    'a[href]',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(',');
  return Array.from(container.querySelectorAll<HTMLElement>(selectors)).filter(
    (el) => !el.hasAttribute('disabled') && el.offsetParent !== null
  );
}

function useModalFocusTrap(open: boolean, dialogRef: React.RefObject<HTMLDivElement | null>): void {
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const raf = window.requestAnimationFrame(() => {
      const container = dialogRef.current;
      if (!container) return;
      const focusables = getFocusableElements(container);
      if (focusables.length > 0) {
        focusables[0].focus({ preventScroll: true });
      } else {
        container.focus({ preventScroll: true });
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const container = dialogRef.current;
      if (!container) return;
      const focusables = getFocusableElements(container);
      if (focusables.length === 0) {
        e.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !container.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !container.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocusRef.current && previousFocusRef.current.isConnected) {
        previousFocusRef.current.focus({ preventScroll: true });
      }
    };
  }, [open, dialogRef]);
}

export interface AdminConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning';
  testId?: string;
  confirmTestId?: string;
  cancelTestId?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Portaled Confirmation Dialog (Layer z-[70]) for Dirty-State Discard Guards
 * and destructive actions (e.g. Admin Clear Inventory).
 */
export const AdminConfirmDialog: React.FC<AdminConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmLabel = 'Discard Changes',
  cancelLabel = 'Keep Editing',
  tone = 'warning',
  testId = 'admin-confirm-dialog',
  confirmTestId = 'admin-confirm-dialog-yes',
  cancelTestId = 'admin-confirm-dialog-no',
  onConfirm,
  onCancel,
}) => {
  const overlayId = useId();
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useModalFocusTrap(open, dialogRef);

  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;

  useEffect(() => {
    if (!open) return;
    ensureGlobalOverlayEscapeListener();
    return globalOverlayStack.register(`confirm-${overlayId}`, () => onCancelRef.current());
  }, [open, overlayId]);

  if (!open || typeof document === 'undefined') return null;

  const isDanger = tone === 'danger';

  return createPortal(
    <div
      data-testid={`${testId}-backdrop`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
      className="fixed inset-0 z-[70] bg-[#020612]/72 backdrop-blur-[2px] flex items-center justify-center p-3 pointer-events-auto hud-backdrop-enter"
    >
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        tabIndex={-1}
        data-testid={testId}
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-[400px] pixel-box ${
          isDanger ? '!border-[#f87171]/80' : 'hud-admin-frame'
        } p-4 flex flex-col gap-3 text-[#ecf6ff] shadow-[0_24px_64px_rgba(2,8,20,0.95)] outline-none`}
      >
        <div className="flex items-start gap-2.5">
          <div
            className={`w-8 h-8 rounded-[8px] border flex items-center justify-center shrink-0 ${
              isDanger
                ? 'bg-[#450a0a]/85 border-[#f87171]/70 text-[#fca5a5]'
                : 'bg-[#3b2506]/85 border-[#f5b942]/70 text-[#fde68a]'
            }`}
          >
            <AlertTriangle size={16} />
          </div>
          <div className="min-w-0 flex-1">
            <h3 id={titleId} className="alteria-type-heading text-xs sm:text-sm uppercase text-[#fef08a]">
              {title}
            </h3>
            <p id={descId} className="mt-1 text-xs text-[#d4e8fb] leading-relaxed">
              {message}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            data-testid={cancelTestId}
            onClick={onCancel}
            className="min-h-[38px] px-3 py-1.5 rounded-[7px] text-xs font-bold uppercase bg-[#132548] hover:bg-[#1a3360] text-[#ecf6ff] border border-[#2c537e] cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            data-testid={confirmTestId}
            onClick={onConfirm}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-[7px] text-xs font-bold uppercase border cursor-pointer ${
              isDanger
                ? 'bg-[#dc2626] hover:bg-[#b91c1c] text-white border-[#fca5a5]'
                : 'bg-[#d97706] hover:bg-[#b45309] text-white border-[#fde68a]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export interface AdminCenteredOverlayModalProps {
  open: boolean;
  orientation: DeviceOrientation;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  size?: CenteredModalSize;
  nested?: boolean;
  dirty?: boolean;
  isSubmitting?: boolean;
  backLabel?: string;
  backTestId?: string;
  onBack?: () => void;
  closeTestId?: string;
  closeAriaLabel?: string;
  headerExtra?: React.ReactNode;
  footer?: React.ReactNode;
  testId?: string;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Portaled Centered Overlay Modal (Layer z-[60], or z-[70] when nested).
 * Always centered in BOTH Landscape and Portrait, escaping `.pixel-box`
 * backdrop-filter containing blocks, trapping focus, and guarding unsaved drafts.
 */
export const AdminCenteredOverlayModal: React.FC<AdminCenteredOverlayModalProps> = ({
  open,
  orientation,
  title,
  subtitle,
  icon,
  size = 'standard',
  nested = false,
  dirty = false,
  isSubmitting = false,
  backLabel,
  backTestId,
  onBack,
  closeTestId,
  closeAriaLabel = 'Close Overlay',
  headerExtra,
  footer,
  testId,
  onClose,
  children,
}) => {
  const overlayId = useId();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const { width, height } = useViewportMetrics();
  const layout = resolveAdminInternalLayout(orientation, width, height);

  useModalFocusTrap(open && !confirmDiscardOpen, dialogRef);

  const requestClose = useCallback(() => {
    if (isSubmitting) return;
    if (dirty) {
      setConfirmDiscardOpen(true);
      return;
    }
    onClose();
  }, [dirty, isSubmitting, onClose]);

  const requestCloseRef = useRef(requestClose);
  requestCloseRef.current = requestClose;

  useEffect(() => {
    if (!open) {
      setConfirmDiscardOpen((prev) => (prev ? false : prev));
      return;
    }
    ensureGlobalOverlayEscapeListener();
    return globalOverlayStack.register(`modal-${overlayId}`, () => requestCloseRef.current());
  }, [open, overlayId]);

  if (!open || typeof document === 'undefined') return null;

  const zClass = nested ? 'z-[70]' : 'z-[60]';

  return createPortal(
    <>
      <div
        data-testid={testId ? `${testId}-backdrop` : undefined}
        onClick={(e) => {
          if (e.target === e.currentTarget && !dirty && !isSubmitting) {
            onClose();
          }
        }}
        className={`fixed inset-0 ${zClass} bg-[#020612]/68 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-4 pointer-events-auto hud-backdrop-enter`}
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          data-testid={testId}
          data-orientation={orientation}
          data-overlay-type="centered-modal"
          onClick={(e) => e.stopPropagation()}
          className={`${layout.centeredModalClasses[size]} pixel-box hud-admin-frame flex flex-col bg-[#091326] text-[#ecf6ff] overflow-hidden shadow-[0_26px_68px_rgba(2,8,20,0.95)] outline-none hud-subview-enter`}
        >
          {/* Sticky Header */}
          <div className="px-3 py-2.5 bg-[#0c182f] border-b border-[#2c537e] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              {onBack && (
                <button
                  type="button"
                  data-testid={backTestId}
                  onClick={() => {
                    if (isSubmitting) return;
                    if (dirty) {
                      setConfirmDiscardOpen(true);
                      return;
                    }
                    onBack();
                  }}
                  className="min-h-[34px] px-2.5 py-1 rounded-[7px] text-[10px] font-bold uppercase bg-[#38bdf8]/18 text-[#7dd3fc] border border-[#38bdf8]/55 hover:bg-[#38bdf8]/28 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ArrowLeft size={12} />
                  <span>{backLabel ?? 'Back'}</span>
                </button>
              )}
              {icon && <div className="shrink-0">{icon}</div>}
              <div className="min-w-0">
                <h3
                  id={titleId}
                  className="alteria-type-heading text-xs sm:text-sm uppercase text-[#fde68a] truncate"
                >
                  {title}
                </h3>
                {subtitle && (
                  <div className="text-[10px] text-[#96b7d8] truncate">{subtitle}</div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {dirty && (
                <span className="px-1.5 py-0.5 rounded-[5px] bg-[#f5b942]/20 border border-[#f5b942]/60 text-[9px] font-bold uppercase text-[#fde68a] whitespace-nowrap">
                  Unsaved
                </span>
              )}
              {headerExtra}
              <WindowCloseButton
                size="sm"
                testId={closeTestId}
                ariaLabel={closeAriaLabel}
                onClick={requestClose}
              />
            </div>
          </div>

          {/* Scroll-Isolated Body */}
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">{children}</div>

          {/* Optional Sticky Footer */}
          {footer && (
            <div className="px-3 py-2.5 bg-[#0c182f]/96 border-t border-[#2c537e] shrink-0">
              {footer}
            </div>
          )}
        </div>
      </div>

      <AdminConfirmDialog
        open={confirmDiscardOpen}
        title="Discard Unsaved Changes?"
        message="You have unsaved edits in this editor. Closing now will discard them."
        confirmLabel="Discard"
        cancelLabel="Keep Editing"
        tone="warning"
        onCancel={() => setConfirmDiscardOpen(false)}
        onConfirm={() => {
          setConfirmDiscardOpen(false);
          if (onBack) {
            onBack();
          } else {
            onClose();
          }
        }}
      />
    </>,
    document.body
  );
};

export interface AdminDrilldownSheetProps {
  open: boolean;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  headerExtra?: React.ReactNode;
  footer?: React.ReactNode;
  dirty?: boolean;
  isSubmitting?: boolean;
  maxHeightClass?: string;
  testId?: string;
  closeTestId?: string;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Internal Bottom-Anchored Drill-Down Overlay Sheet (Layer z-[50]).
 * Renders over the active section's primary work surface while keeping the
 * underlying grid/canvas mounted and preserving its scroll/filter state.
 */
export const AdminDrilldownSheet: React.FC<AdminDrilldownSheetProps> = ({
  open,
  title,
  subtitle,
  icon,
  headerExtra,
  footer,
  dirty = false,
  isSubmitting = false,
  maxHeightClass = 'max-h-[82%]',
  testId,
  closeTestId,
  onClose,
  children,
}) => {
  const overlayId = useId();
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  const requestClose = useCallback(() => {
    if (isSubmitting) return;
    if (dirty) {
      setConfirmDiscardOpen(true);
      return;
    }
    onClose();
  }, [dirty, isSubmitting, onClose]);

  const requestCloseRef = useRef(requestClose);
  requestCloseRef.current = requestClose;

  useEffect(() => {
    if (!open) {
      setConfirmDiscardOpen((prev) => (prev ? false : prev));
      return;
    }
    ensureGlobalOverlayEscapeListener();
    return globalOverlayStack.register(`sheet-${overlayId}`, () => requestCloseRef.current());
  }, [open, overlayId]);

  if (!open) return null;

  return (
    <>
      <div
        data-testid={testId ? `${testId}-backdrop` : undefined}
        onClick={(e) => {
          if (e.target === e.currentTarget && !dirty && !isSubmitting) {
            onClose();
          }
        }}
        className="absolute inset-0 z-[50] bg-[#020612]/62 backdrop-blur-[1.5px] flex flex-col justify-end pointer-events-auto hud-backdrop-enter"
      >
        <div
          ref={sheetRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          data-testid={testId}
          data-overlay-type="drilldown-sheet"
          onClick={(e) => e.stopPropagation()}
          className={`w-full ${maxHeightClass} rounded-t-[12px] border-t-2 border-x border-[#38bdf8]/75 bg-[#091326] text-[#ecf6ff] flex flex-col overflow-hidden shadow-[0_-16px_44px_rgba(2,8,20,0.92)] hud-subview-enter`}
        >
          <div className="px-3 pt-1.5 pb-2 bg-[#0c182f] border-b border-[#25446b] flex flex-col gap-1.5 shrink-0">
            <div className="w-10 h-1 rounded-full bg-[#38bdf8]/45 mx-auto" aria-hidden="true" />
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {icon && <div className="shrink-0">{icon}</div>}
                <div className="min-w-0">
                  <h3
                    id={titleId}
                    className="alteria-type-heading text-xs uppercase text-[#fde68a] truncate"
                  >
                    {title}
                  </h3>
                  {subtitle && (
                    <div className="text-[10px] text-[#96b7d8] truncate">{subtitle}</div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {headerExtra}
                <WindowCloseButton
                  size="sm"
                  testId={closeTestId}
                  ariaLabel="Close Sheet"
                  onClick={requestClose}
                />
              </div>
            </div>
          </div>

          <div className="flex-1 min-h-0 flex flex-col overflow-y-auto">{children}</div>

          {footer && (
            <div className="px-3 py-2 bg-[#0c182f]/96 border-t border-[#25446b] shrink-0">
              {footer}
            </div>
          )}
        </div>
      </div>

      <AdminConfirmDialog
        open={confirmDiscardOpen}
        title="Discard Unsaved Changes?"
        message="You have unsaved edits in this sheet. Closing now will discard them."
        confirmLabel="Discard"
        cancelLabel="Keep Editing"
        tone="warning"
        onCancel={() => setConfirmDiscardOpen(false)}
        onConfirm={() => {
          setConfirmDiscardOpen(false);
          onClose();
        }}
      />
    </>
  );
};
