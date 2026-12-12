import React, { useEffect } from 'react';
import { WindowCloseButton } from './WindowCloseButton.tsx';

export interface AlteriaWindowProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  headerExtra?: React.ReactNode;
  onClose: () => void;
  closeTestId?: string;
  closeAriaLabel?: string;
  testId?: string;
  maxWidthClass?: string;
  heightClass?: string;
  accent?: 'cyan' | 'gold' | 'teal' | 'emerald';
  dismissOnBackdrop?: boolean;
  children: React.ReactNode;
}

const ACCENT_HEADER: Record<NonNullable<AlteriaWindowProps['accent']>, string> = {
  cyan: 'border-[#38bdf8]/45',
  gold: 'border-[#f5b942]/50',
  teal: 'border-[#2dd4bf]/50',
  emerald: 'border-[#34d399]/50',
};

export const AlteriaWindow: React.FC<AlteriaWindowProps> = React.memo(
  ({
    title,
    subtitle,
    icon,
    headerExtra,
    onClose,
    closeTestId,
    closeAriaLabel = 'Close Window',
    testId,
    maxWidthClass = 'max-w-[680px]',
    heightClass = 'max-h-[88dvh]',
    accent = 'cyan',
    dismissOnBackdrop = true,
    children,
  }) => {
    useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    return (
      <div
        data-testid={testId ? `${testId}-backdrop` : undefined}
        onClick={dismissOnBackdrop ? onClose : undefined}
        className="hud-backdrop-enter fixed inset-0 z-50 bg-[#020612]/72 backdrop-blur-[3px] flex items-center justify-center p-2 sm:p-4 pointer-events-auto"
      >
        <div
          data-testid={testId}
          onClick={(e) => e.stopPropagation()}
          className={`hub-modal-spring alteria-window w-full ${maxWidthClass} ${heightClass} flex flex-col overflow-hidden`}
        >
          <div
            className={`alteria-window-header px-3 py-2 border-b ${ACCENT_HEADER[accent]} flex items-center justify-between gap-2 shrink-0`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {icon && <div className="shrink-0">{icon}</div>}
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#ecf6ff] truncate">
                  {title}
                </div>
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
                ariaLabel={closeAriaLabel}
                onClick={onClose}
              />
            </div>
          </div>
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">{children}</div>
        </div>
      </div>
    );
  }
);

AlteriaWindow.displayName = 'AlteriaWindow';

export default AlteriaWindow;
