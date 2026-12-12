import React from 'react';
import { APP_NAME, APP_VERSION } from '../game/version.ts';

interface LoadingScreenProps {
  title: string;
  subtitle?: string;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ title, subtitle }) => {
  return (
    <div
      data-testid="loading-screen"
      className="alteria-screen-enter fixed inset-0 z-40 h-dvh max-h-dvh overflow-hidden bg-[#060c22]/45 flex flex-col items-center justify-center px-3 sm:px-6 py-2.5 sm:py-4"
    >
      <div className="hub-modal-spring flex flex-col items-center justify-center gap-2.5 sm:gap-3.5 my-auto w-full max-w-[460px] max-h-full min-h-0">
        {/* PixaByte Realms 1st-Screen Cosmic Crest & Outlined Font Artwork */}
        <svg
          viewBox="0 0 600 112"
          className="shrink-0 w-full max-w-[260px] sm:max-w-[460px] h-auto drop-shadow-[0_6px_18px_rgba(56,189,248,0.32)]"
          role="img"
          aria-label={`${APP_NAME} Loading`}
        >
          <defs>
            <linearGradient id="loadingCoreGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#67e8f9" />
              <stop offset="50%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#818cf8" />
            </linearGradient>
            <linearGradient id="loadingTextGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="55%" stopColor="#bae6fd" />
              <stop offset="100%" stopColor="#7dd3fc" />
            </linearGradient>
          </defs>

          {/* Cosmic Hex/Orbital Emblem */}
          <g transform="translate(14, 14)">
            <ellipse
              cx="40"
              cy="40"
              rx="35"
              ry="13"
              transform="rotate(-22 40 40)"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="3"
              strokeOpacity="0.72"
            />
            <polygon
              points="40,8 66,23 66,57 40,72 14,57 14,23"
              fill="#0b1330"
              stroke="#7dd3fc"
              strokeWidth="3.5"
            />
            <polygon
              points="40,18 55,54 46,54 40,39 34,54 25,54"
              fill="url(#loadingCoreGrad)"
            />
            <rect x="33" y="45" width="14" height="5" fill="#e0f2fe" />
            <rect x="6" y="16" width="4" height="4" fill="#a5f3fc" />
            <rect x="70" y="18" width="5" height="5" fill="#c084fc" />
            <rect x="64" y="64" width="4" height="4" fill="#fde047" />
          </g>

          <text
            x="102"
            y="60"
            fill="url(#loadingTextGrad)"
            stroke="#060c22"
            strokeWidth="8.5"
            paintOrder="stroke fill"
            fontFamily="'Silkscreen', 'Pixelify Sans', monospace"
            fontWeight="700"
            fontSize="37"
            letterSpacing="2"
          >
            PIXABYTE REALMS
          </text>
          <text
            x="104"
            y="88"
            fill="#a5f3fc"
            stroke="#060c22"
            strokeWidth="5"
            paintOrder="stroke fill"
            fontFamily="'Plus Jakarta Sans', sans-serif"
            fontWeight="800"
            fontSize="12"
            letterSpacing="2.2"
          >
            ORBITAL REALM UPLINK SYNCHRONIZATION
          </text>
        </svg>

        <div className="alteria-login-box w-full max-w-[440px] p-5 sm:p-6 flex flex-col items-center gap-4">
          <div className="w-full flex items-center justify-between gap-2">
            <span className="text-[10px] font-pixel uppercase tracking-[0.18em] text-[#7dd3fc]">
              {APP_NAME} · {APP_VERSION}
            </span>
            <span className="text-[10px] font-pixel uppercase tracking-[0.14em] text-[#a5f3fc]">
              Active Link
            </span>
          </div>

          {/* Cosmic Hex Crystal Modules Bouncing in Sequence */}
          <div className="alteria-subpanel w-full py-4 px-3 flex items-center justify-center gap-4">
            {[
              { delay: '0ms', stroke: '#67e8f9', core: '#38bdf8', spark: '#a5f3fc' },
              { delay: '130ms', stroke: '#38bdf8', core: '#818cf8', spark: '#c084fc' },
              { delay: '260ms', stroke: '#818cf8', core: '#67e8f9', spark: '#fde047' },
            ].map((node, idx) => (
              <svg
                key={idx}
                viewBox="0 0 44 44"
                className="w-11 h-11 animate-bounce drop-shadow-[0_4px_10px_rgba(56,189,248,0.35)]"
                style={{ animationDelay: node.delay }}
                aria-hidden="true"
              >
                <polygon
                  points="22,4 38,13 38,31 22,40 6,31 6,13"
                  fill="#0b1330"
                  stroke={node.stroke}
                  strokeWidth="2.5"
                />
                <polygon points="22,11 31,29 22,25 13,29" fill={node.core} />
                <rect x="34" y="6" width="3.5" height="3.5" fill={node.spark} />
              </svg>
            ))}
          </div>

          {/* Outlined Display Font Artwork Title & Subtitle */}
          <div className="flex flex-col items-center gap-1.5 text-center px-2">
            <h2 className="alteria-font-art text-base sm:text-lg tracking-[0.08em]">
              {title}
            </h2>
            {subtitle && (
              <p className="alteria-subtitle-art text-[11px] sm:text-xs">
                {subtitle}
              </p>
            )}
          </div>

          {/* Cosmic Gradient Progress Bar */}
          <div className="w-full alteria-subpanel p-1 overflow-hidden">
            <div className="h-2.5 w-3/4 rounded-[6px] bg-gradient-to-r from-[#0284c7] via-[#4f46e5] to-[#38bdf8] shadow-[0_0_14px_rgba(56,189,248,0.55)] animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
};
