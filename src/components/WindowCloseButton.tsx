import React from 'react';
import { soundEngine } from '../game/audio.ts';

export interface WindowCloseButtonProps {
  onClick: () => void;
  ariaLabel?: string;
  title?: string;
  testId?: string;
  className?: string;
  size?: 'sm' | 'md';
}

/**
 * Mandatory Universal Traditional Red Cross Close Box.
 * Identical framed crimson square with bespoke pixel-art beveled white-and-gold cross crest
 * anchored strictly in the top-right header corner of every closable UI window in Alteria.
 */
export const WindowCloseButton: React.FC<WindowCloseButtonProps> = ({
  onClick,
  ariaLabel = 'Close',
  title = 'Close (Esc)',
  testId,
  className = '',
  size = 'md',
}) => {
  const sizeClasses =
    size === 'sm' ? 'w-7 h-7 min-w-[28px] min-h-[28px]' : 'w-8 h-8 min-w-[32px] min-h-[32px]';

  return (
    <button
      type="button"
      data-testid={testId ?? 'window-close-btn'}
      aria-label={ariaLabel}
      title={title}
      onClick={(e) => {
        e.stopPropagation();
        soundEngine.uiClick();
        onClick();
      }}
      className={`alteria-window-close-btn ${sizeClasses} ${className}`.trim()}
    >
      <svg
        viewBox="0 0 16 16"
        className={`${size === 'sm' ? 'w-4 h-4' : 'w-[18px] h-[18px]'} pixelated pointer-events-none`}
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {/* Corner golden-crimson rivets */}
        <rect x="1" y="1" width="1" height="1" fill="#fecaca" />
        <rect x="14" y="1" width="1" height="1" fill="#fecaca" />
        <rect x="1" y="14" width="1" height="1" fill="#7f1d1d" />
        <rect x="14" y="14" width="1" height="1" fill="#7f1d1d" />
        {/* Dark pixel drop-shadow outline of the X crest */}
        <rect x="2" y="3" width="3" height="3" fill="#450a0a" />
        <rect x="11" y="3" width="3" height="3" fill="#450a0a" />
        <rect x="4" y="5" width="3" height="3" fill="#450a0a" />
        <rect x="9" y="5" width="3" height="3" fill="#450a0a" />
        <rect x="6" y="7" width="4" height="3" fill="#450a0a" />
        <rect x="4" y="9" width="3" height="3" fill="#450a0a" />
        <rect x="9" y="9" width="3" height="3" fill="#450a0a" />
        <rect x="2" y="11" width="3" height="3" fill="#450a0a" />
        <rect x="11" y="11" width="3" height="3" fill="#450a0a" />
        {/* Crisp white pixel cross body */}
        <rect x="3" y="3" width="2" height="2" fill="#ffffff" />
        <rect x="11" y="3" width="2" height="2" fill="#ffffff" />
        <rect x="5" y="5" width="2" height="2" fill="#ffffff" />
        <rect x="9" y="5" width="2" height="2" fill="#ffffff" />
        <rect x="7" y="7" width="2" height="2" fill="#ffffff" />
        <rect x="5" y="9" width="2" height="2" fill="#fee2e2" />
        <rect x="9" y="9" width="2" height="2" fill="#fee2e2" />
        <rect x="3" y="11" width="2" height="2" fill="#fecaca" />
        <rect x="11" y="11" width="2" height="2" fill="#fecaca" />
        {/* Top-left specular highlight pixels */}
        <rect x="3" y="3" width="1" height="1" fill="#fef08a" />
        <rect x="11" y="3" width="1" height="1" fill="#fef08a" />
      </svg>
    </button>
  );
};
