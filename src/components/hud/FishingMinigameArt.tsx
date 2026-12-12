import React from 'react';

export const ConsoleCornerPlate: React.FC<{
  corner: 'tl' | 'tr' | 'bl' | 'br';
  tone?: 'slate' | 'cyan' | 'gold' | 'emerald' | 'amber' | 'purple';
  className?: string;
}> = ({ corner, tone = 'cyan', className = '' }) => {
  const rotate =
    corner === 'tl' ? 0 : corner === 'tr' ? 90 : corner === 'br' ? 180 : 270;
  const stroke =
    tone === 'slate'
      ? '#cbd5e1'
      : tone === 'emerald'
        ? '#5eead4'
        : tone === 'purple'
          ? '#d8b4fe'
          : tone === 'amber'
            ? '#fcd34d'
            : tone === 'gold'
              ? '#f9a8d4'
              : '#67e8f9';
  const pearl =
    tone === 'slate'
      ? '#f8fafc'
      : tone === 'emerald'
        ? '#ccfbf1'
        : tone === 'purple'
          ? '#f3e8ff'
          : tone === 'amber'
            ? '#fef9c3'
            : tone === 'gold'
              ? '#fce7f3'
              : '#cffafe';

  return (
    <svg
      viewBox="0 0 18 18"
      width={16}
      height={16}
      aria-hidden="true"
      className={`pointer-events-none select-none opacity-85 ${className}`}
      style={{ transform: `rotate(${rotate}deg)` }}
    >
      <path
        d="M2 15C2 7.2 7.2 2 15 2"
        fill="none"
        stroke={stroke}
        strokeWidth={1.7}
        strokeLinecap="round"
      />
      <path
        d="M5.5 11.5C5.5 8 8 5.5 11.5 5.5"
        fill="none"
        stroke={pearl}
        strokeOpacity={0.55}
        strokeWidth={1.1}
        strokeLinecap="round"
      />
      <circle cx="4.5" cy="4.5" r="1.5" fill={pearl} />
    </svg>
  );
};

export const FishRarityCrestSvg: React.FC<{
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
}> = ({ rarity }) => {
  const colors: Record<
    'common' | 'uncommon' | 'rare' | 'epic' | 'legendary',
    { outer: string; fill: string; core: string }
  > = {
    common: { outer: '#e2e8f0', fill: '#94a3b8', core: '#f8fafc' },
    uncommon: { outer: '#a7f3d0', fill: '#10b981', core: '#ecfdf5' },
    rare: { outer: '#bae6fd', fill: '#38bdf8', core: '#f0f9ff' },
    epic: { outer: '#e9d5ff', fill: '#a855f7', core: '#faf5ff' },
    legendary: { outer: '#fef08a', fill: '#f59e0b', core: '#fffbeb' },
  };
  const c = colors[rarity] ?? colors.common;

  if (rarity === 'legendary') {
    return (
      <svg viewBox="0 0 14 14" width={12} height={12} aria-hidden="true" className="shrink-0">
        <path
          d="M7 1L8.9 4.8L13 5.4L10 8.3L10.7 12.5L7 10.5L3.3 12.5L4 8.3L1 5.4L5.1 4.8Z"
          fill={c.fill}
          stroke={c.outer}
          strokeWidth={1.1}
          strokeLinejoin="round"
        />
        <circle cx="7" cy="7" r="1.6" fill={c.core} />
      </svg>
    );
  }
  if (rarity === 'epic') {
    return (
      <svg viewBox="0 0 14 14" width={12} height={12} aria-hidden="true" className="shrink-0">
        <polygon
          points="7,1 12.5,5.5 10.5,12.5 3.5,12.5 1.5,5.5"
          fill={c.fill}
          stroke={c.outer}
          strokeWidth={1.2}
          strokeLinejoin="round"
        />
        <polygon points="7,3.5 9.5,6.8 7,10.2 4.5,6.8" fill={c.core} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 14 14" width={12} height={12} aria-hidden="true" className="shrink-0">
      <polygon
        points="7,1.2 12.5,7 7,12.8 1.5,7"
        fill={c.fill}
        stroke={c.outer}
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
      <rect x="5.8" y="5.8" width="2.4" height="2.4" fill={c.core} />
    </svg>
  );
};

export const StatusTelemetryEmblem: React.FC<{
  mode: 'land' | 'surge' | 'locked' | 'drifting' | 'dazed';
}> = ({ mode }) => {
  if (mode === 'dazed') {
    return (
      <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true" className="shrink-0">
        <path
          d="M8 1.4L9.7 5.3L13.9 5.8L10.7 8.6L11.6 12.8L8 10.6L4.4 12.8L5.3 8.6L2.1 5.8L6.3 5.3Z"
          fill="#fde047"
          stroke="#fef9c3"
          strokeWidth={1.1}
        />
        <circle cx="8" cy="7.8" r="1.7" fill="#f472b6" />
      </svg>
    );
  }
  if (mode === 'land') {
    return (
      <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true" className="shrink-0">
        <path
          d="M8 1.5L10.1 5.6L14.5 6.3L11.2 9.4L12 14L8 11.8L4 14L4.8 9.4L1.5 6.3L5.9 5.6Z"
          fill="#5eead4"
          stroke="#ccfbf1"
          strokeWidth={1.2}
        />
      </svg>
    );
  }
  if (mode === 'surge') {
    return (
      <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true" className="shrink-0">
        <path
          d="M9.5 1.5L3.5 9H8L6.5 14.5L12.5 7H8L9.5 1.5Z"
          fill="#fbbf24"
          stroke="#fef3c7"
          strokeWidth={1}
        />
      </svg>
    );
  }
  if (mode === 'locked') {
    return (
      <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true" className="shrink-0">
        <circle cx="8" cy="8" r="5.5" fill="none" stroke="#34d399" strokeWidth={1.5} />
        <path d="M8 1.5V4.5M8 11.5V14.5M1.5 8H4.5M11.5 8H14.5" stroke="#a7f3d0" strokeWidth={1.5} />
        <circle cx="8" cy="8" r="2" fill="#6ee7b7" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true" className="shrink-0">
      <path d="M2 8H14" stroke="#67e8f9" strokeWidth={1.5} strokeDasharray="2 2" />
      <path d="M5 5L2 8L5 11M11 5L14 8L11 11" fill="none" stroke="#a5f3fc" strokeWidth={1.5} />
    </svg>
  );
};

/**
 * Abyssal Sea-Glass Bioluminescent Capture Field rendered inside the 60fps-driven targetZoneRef.
 * Features curved glowing glass caliper rails, pearl focal beads, and bioluminescent slip wake.
 */
export const SonarCaptureBracketArt: React.FC<{
  overlapping: boolean;
  surgeActive: boolean;
  slipDir?: -1 | 0 | 1;
}> = ({ overlapping, surgeActive, slipDir = 0 }) => {
  const jawColor = overlapping ? '#6ee7b7' : surgeActive ? '#fde047' : '#67e8f9';
  const beamColor = overlapping ? '#34d399' : surgeActive ? '#fbbf24' : '#38bdf8';

  return (
    <div className="relative w-full h-full pointer-events-none overflow-visible">
      {/* Bioluminescent Slip-Current Wake Trails behind coasting Capture Field */}
      {slipDir !== 0 && (
        <div
          aria-hidden="true"
          className={`fishing-ice-wake-trail absolute inset-y-1 flex items-center pointer-events-none ${
            slipDir > 0 ? '-left-8 flex-row' : '-right-8 flex-row-reverse'
          }`}
        >
          <svg
            viewBox="0 0 32 32"
            width={30}
            height={30}
            className={slipDir < 0 ? 'scale-x-[-1]' : ''}
          >
            <circle cx="4" cy="16" r="1.8" fill="#cffafe" fillOpacity="0.7" />
            <circle cx="9" cy="9" r="1.4" fill={jawColor} fillOpacity="0.72" />
            <circle cx="9" cy="23" r="1.4" fill={jawColor} fillOpacity="0.72" />
            <path
              d="M11 11C16 11 21 9 27 8M13 16C18 16 23 16 29 16M11 21C16 21 21 23 27 24"
              fill="none"
              stroke={jawColor}
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeOpacity={0.85}
            />
          </svg>
        </div>
      )}

      {/* Top & bottom luminous sea-glass shimmer bars */}
      <span
        aria-hidden="true"
        className="absolute inset-x-2 top-0.5 h-[2px] rounded-full opacity-90"
        style={{
          background: `linear-gradient(90deg, transparent 0%, ${jawColor} 25%, #ffffff 50%, ${jawColor} 75%, transparent 100%)`,
        }}
      />
      <span
        aria-hidden="true"
        className="absolute inset-x-2 bottom-0.5 h-[2px] rounded-full opacity-80"
        style={{
          background: `linear-gradient(90deg, transparent 0%, ${beamColor} 25%, ${jawColor} 50%, ${beamColor} 75%, transparent 100%)`,
        }}
      />

      {/* Left Curved Sea-Glass Caliper Rail */}
      <svg
        viewBox="0 0 12 40"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-3 h-full"
      >
        <path
          d="M10 2.5C4.5 2.5 2.5 6 2.5 11V29C2.5 34 4.5 37.5 10 37.5"
          fill="none"
          stroke={jawColor}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        <rect x="1" y="14" width="2.8" height="12" rx="1.4" fill="#ffffff" fillOpacity={0.92} />
      </svg>

      {/* Right Curved Sea-Glass Caliper Rail */}
      <svg
        viewBox="0 0 12 40"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="absolute inset-y-0 right-0 w-3 h-full"
      >
        <path
          d="M2 2.5C7.5 2.5 9.5 6 9.5 11V29C9.5 34 7.5 37.5 2 37.5"
          fill="none"
          stroke={jawColor}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        <rect x="8.2" y="14" width="2.8" height="12" rx="1.4" fill="#ffffff" fillOpacity={0.92} />
      </svg>

      {/* Top & Bottom Center Pearl Alignment Beads */}
      <span
        aria-hidden="true"
        className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-2.5 h-1.5 rounded-full"
        style={{
          backgroundColor: '#ffffff',
          boxShadow: `0 0 8px ${jawColor}`,
        }}
      />
      <span
        aria-hidden="true"
        className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-2.5 h-1.5 rounded-full"
        style={{
          backgroundColor: '#ffffff',
          boxShadow: `0 0 8px ${jawColor}`,
        }}
      />

      {/* Directional Slip Flow Chevron inside Capture Field */}
      {slipDir !== 0 && (
        <svg
          viewBox="0 0 14 14"
          width={12}
          height={12}
          aria-hidden="true"
          className={`absolute top-1/2 -translate-y-1/2 ${
            slipDir > 0 ? 'right-2.5' : 'left-2.5 scale-x-[-1]'
          } opacity-90`}
        >
          <path
            d="M3 3L7 7L3 11M7.5 3L11.5 7L7.5 11"
            fill="none"
            stroke="#ffffff"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {/* Center Luminous Optical Focus Filament */}
      <span
        className="absolute inset-y-2.5 left-1/2 -translate-x-1/2 w-[1.5px] opacity-65"
        style={{
          background: `linear-gradient(180deg, transparent 0%, ${beamColor} 30%, #ffffff 50%, ${beamColor} 70%, transparent 100%)`,
        }}
      />
    </div>
  );
};

/**
 * Sleek Luminous CCW Spin Emblem for Daze Mode (integrates cleanly inside the Sea-Glass Health bar).
 */
export const DazeRotatingReelEmblemSvg: React.FC = () => (
  <svg
    viewBox="0 0 18 18"
    width={15}
    height={15}
    aria-hidden="true"
    className="shrink-0 overflow-visible"
  >
    <path
      d="M13.6 5.6A6 6 0 1 0 14.2 11.4"
      fill="none"
      stroke="#fef08a"
      strokeWidth={2}
      strokeLinecap="round"
    />
    <polygon points="10.2,1.8 15.6,3.2 14.2,8.4" fill="#fef08a" />
    <circle cx="9" cy="9" r="2.2" fill="#f472b6" stroke="#ffffff" strokeWidth={0.9} />
  </svg>
);

export const SteeringPaddleSvg: React.FC<{
  direction: 'left' | 'right';
}> = ({ direction }) => (
  <svg
    viewBox="0 0 36 36"
    width={34}
    height={34}
    aria-hidden="true"
    className="shrink-0 drop-shadow-[0_2px_3px_rgba(2,8,20,0.85)]"
    style={direction === 'right' ? { transform: 'scaleX(-1)' } : undefined}
  >
    {/* Subtle secondary guide chevron */}
    <path
      d="M27 8L19 18L27 28"
      fill="none"
      stroke="#38bdf8"
      strokeOpacity={0.55}
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Primary beveled nautical paddle arrow */}
    <path
      d="M21 6L8 18L21 30L23.5 27.2L14 18L23.5 8.8Z"
      fill="#ecf6ff"
      stroke="#082f49"
      strokeWidth={1.5}
      strokeLinejoin="round"
    />
    {/* Golden inner directional highlight */}
    <path d="M18.5 11.5L11.8 18L18.5 24.5" fill="none" stroke="#fde047" strokeWidth={2} strokeLinecap="round" />
  </svg>
);

export const PhaseBobberCancelSvg: React.FC = () => (
  <svg viewBox="0 0 28 28" width={26} height={26} aria-hidden="true" className="shrink-0">
    {/* Ripples */}
    <path d="M4 21C8 23.5 20 23.5 24 21" fill="none" stroke="#38bdf8" strokeWidth={2} strokeLinecap="round" />
    {/* Line */}
    <path d="M14 2V7" stroke="#bae6fd" strokeWidth={1.5} strokeLinecap="round" />
    {/* Bobber top red dome */}
    <path d="M8 14C8 9.8 10.7 7 14 7C17.3 7 20 9.8 20 14H8Z" fill="#ef4444" stroke="#091529" strokeWidth={1.5} />
    {/* Bobber bottom ivory */}
    <path d="M8 14H20C20 17.8 17.3 20.5 14 20.5C10.7 20.5 8 17.8 8 14Z" fill="#f8fafc" stroke="#091529" strokeWidth={1.5} />
    {/* Specular dot */}
    <circle cx="11.5" cy="10.8" r="1.4" fill="#fecaca" />
  </svg>
);

export const PhaseHookStrikeSvg: React.FC = () => (
  <svg viewBox="0 0 32 32" width={30} height={30} aria-hidden="true" className="shrink-0">
    {/* Bite strike shockwaves */}
    <path d="M4 10L8 12M4 18L8 17M28 10L24 12M28 18L24 17" stroke="#fef08a" strokeWidth={2} strokeLinecap="round" />
    {/* Line eye & shank */}
    <circle cx="17" cy="6" r="2.5" fill="none" stroke="#fef08a" strokeWidth={2.2} />
    <path
      d="M17 8.5V20.5C17 24.5 13.5 26.5 10.5 25.5C7.8 24.6 7.5 21 9.5 18.5L12.5 20"
      fill="none"
      stroke="#ffffff"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path d="M9.5 18.5L13.5 19.5" stroke="#fde047" strokeWidth={2} strokeLinecap="round" />
  </svg>
);

export const PhaseLandNetSvg: React.FC = () => (
  <svg viewBox="0 0 32 32" width={30} height={30} aria-hidden="true" className="shrink-0">
    {/* Glowing sparkle rays */}
    <path d="M16 2V5M26 6L24 8M6 6L8 8" stroke="#fef08a" strokeWidth={2} strokeLinecap="round" />
    {/* Net hoop & handle */}
    <ellipse cx="16" cy="12" rx="9" ry="4.5" fill="#064e3b" fillOpacity={0.55} stroke="#fde047" strokeWidth={2.2} />
    <path
      d="M7.5 13L11.5 25.5C12 26.8 20 26.8 20.5 25.5L24.5 13"
      fill="#10b981"
      fillOpacity={0.35}
      stroke="#d1fae5"
      strokeWidth={1.8}
      strokeLinejoin="round"
    />
    <path d="M11 16L21 21M21 16L11 21" stroke="#a7f3d0" strokeWidth={1.2} />
    {/* Handle */}
    <path d="M24.5 12L29 24" stroke="#f59e0b" strokeWidth={2.8} strokeLinecap="round" />
  </svg>
);

export const ModalCloseXSvg: React.FC = () => (
  <svg viewBox="0 0 14 14" width={13} height={13} aria-hidden="true" shapeRendering="crispEdges">
    <path d="M3 3L11 11M11 3L3 11" stroke="#ffffff" strokeWidth={2.4} strokeLinecap="square" />
  </svg>
);

export const FishSizeEmblemSvg: React.FC<{
  sizeTier?: 'tiny' | 'small' | 'medium' | 'large' | 'huge' | null;
}> = ({ sizeTier }) => {
  const tier =
    sizeTier === 'tiny' ||
    sizeTier === 'small' ||
    sizeTier === 'medium' ||
    sizeTier === 'large' ||
    sizeTier === 'huge'
      ? sizeTier
      : 'medium';

  const palette: Record<
    'tiny' | 'small' | 'medium' | 'large' | 'huge',
    {
      code: 'XS' | 'S' | 'M' | 'L' | 'XL';
      fill: string;
      stroke: string;
      accent: string;
      badgeBg: string;
      textColor: string;
      scale: number;
    }
  > = {
    tiny: {
      code: 'XS',
      fill: '#94a3b8',
      stroke: '#e2e8f0',
      accent: '#cbd5e1',
      badgeBg: '#0f172a',
      textColor: '#e2e8f0',
      scale: 0.56,
    },
    small: {
      code: 'S',
      fill: '#38bdf8',
      stroke: '#e0f2fe',
      accent: '#7dd3fc',
      badgeBg: '#082f49',
      textColor: '#bae6fd',
      scale: 0.68,
    },
    medium: {
      code: 'M',
      fill: '#34d399',
      stroke: '#d1fae5',
      accent: '#6ee7b7',
      badgeBg: '#064e3b',
      textColor: '#a7f3d0',
      scale: 0.78,
    },
    large: {
      code: 'L',
      fill: '#f5b942',
      stroke: '#fef08a',
      accent: '#fde047',
      badgeBg: '#451a03',
      textColor: '#fef08a',
      scale: 0.88,
    },
    huge: {
      code: 'XL',
      fill: '#f472b6',
      stroke: '#fce7f3',
      accent: '#fde047',
      badgeBg: '#500724',
      textColor: '#fde047',
      scale: 0.96,
    },
  };
  const cfg = palette[tier];

  return (
    <svg viewBox="0 0 28 28" width={28} height={28} aria-hidden="true" className="shrink-0">
      {/* Upper Zone: Scaled Fish Silhouette (XS -> XL) */}
      <g transform={`translate(14 8) scale(${cfg.scale}) translate(-14 -11)`}>
        {tier === 'huge' && (
          <path
            d="M10.5 5.5L12.5 2.6L14 4.8L15.5 2.6L17.5 5.5Z"
            fill="#fde047"
            stroke="#78350f"
            strokeWidth={0.8}
            strokeLinejoin="round"
          />
        )}
        {(tier === 'large' || tier === 'huge') && (
          <path
            d="M11 6.8L14.5 4.2L17 7.2Z"
            fill={cfg.accent}
            stroke={cfg.stroke}
            strokeWidth={0.7}
            strokeLinejoin="round"
          />
        )}
        {/* Tail fin */}
        <path
          d="M7.5 11L3.5 7.4L4.7 11L3.5 14.6Z"
          fill={cfg.accent}
          stroke={cfg.stroke}
          strokeWidth={0.9}
          strokeLinejoin="round"
        />
        {/* Main body */}
        <path
          d="M6.8 11C8.8 7.5 13 6.5 17.5 7.4C20.5 8 22.8 9.6 24 11C22.8 12.4 20.5 14 17.5 14.6C13 15.5 8.8 14.5 6.8 11Z"
          fill={cfg.fill}
          stroke={cfg.stroke}
          strokeWidth={1.1}
          strokeLinejoin="round"
        />
        {/* Eye */}
        <circle cx="19.6" cy="10.4" r="1.05" fill="#04111f" />
        <circle cx="19.9" cy="10.1" r="0.35" fill="#ffffff" />
      </g>

      {/* Lower Zone: Integrated Framed Bold Pixel Size Code Badge (XS / S / M / L / XL) */}
      <rect
        x={2}
        y={15}
        width={24}
        height={11.5}
        rx={2.5}
        fill={cfg.badgeBg}
        stroke={cfg.accent}
        strokeWidth={1.1}
      />
      <rect
        x={3.2}
        y={16.1}
        width={21.6}
        height={1.4}
        rx={0.6}
        fill={cfg.stroke}
        fillOpacity={0.28}
      />
      <text
        x="14"
        y="23.5"
        textAnchor="middle"
        fill={cfg.textColor}
        fontSize="8.5"
        fontWeight="900"
        fontFamily="monospace"
        letterSpacing="0.4"
      >
        {cfg.code}
      </text>
    </svg>
  );
};

/**
 * Orbiting pixel-art dizzy stars & stunned halo displayed above the stationary fish during Daze / Reeler.
 */
export const FishDizzyEffectSvg: React.FC = () => (
  <svg
    viewBox="0 0 44 20"
    width={44}
    height={20}
    aria-hidden="true"
    className="fishing-dizzy-halo pointer-events-none select-none overflow-visible"
  >
    {/* Elliptical dizzy orbit ring */}
    <ellipse
      cx="22"
      cy="10"
      rx="16"
      ry="5"
      fill="none"
      stroke="#fde047"
      strokeOpacity={0.72}
      strokeWidth={1.4}
      strokeDasharray="3 3"
    />
    {/* 3 Orbiting crisp stars */}
    <path
      d="M7 5L8.2 7.6L11 8L8.8 9.8L9.4 12.6L7 11.2L4.6 12.6L5.2 9.8L3 8L5.8 7.6Z"
      fill="#fef08a"
      stroke="#b45309"
      strokeWidth={0.7}
    />
    <path
      d="M22 1.2L23.4 4.1L26.5 4.5L24.2 6.5L24.8 9.6L22 8L19.2 9.6L19.8 6.5L17.5 4.5L20.6 4.1Z"
      fill="#fde047"
      stroke="#92400e"
      strokeWidth={0.75}
    />
    <path
      d="M37 6L38 8.2L40.4 8.5L38.6 10L39.1 12.4L37 11.1L34.9 12.4L35.4 10L33.6 8.5L36 8.2Z"
      fill="#e9d5ff"
      stroke="#7e22ce"
      strokeWidth={0.7}
    />
  </svg>
);

/**
 * Compact radial impact spark ring shown briefly around the dazed fish during valid Reeler damage.
 * Intentionally avoids floating damage numbers.
 */
export const FishReelerImpactSvg: React.FC = () => (
  <svg
    viewBox="0 0 56 56"
    width={56}
    height={56}
    aria-hidden="true"
    className="fishing-reeler-impact pointer-events-none select-none overflow-visible"
  >
    <circle
      cx="28"
      cy="28"
      r="19"
      fill="none"
      stroke="#fb7185"
      strokeWidth={2}
      strokeOpacity={0.85}
    />
    <path
      d="M28 4V11M28 45V52M4 28H11M45 28H52M11 11L16 16M40 40L45 45M45 11L40 16M16 40L11 45"
      stroke="#fef08a"
      strokeWidth={2.2}
      strokeLinecap="round"
    />
  </svg>
);

/** Crisp 16x16 Pixel-Art Telemetry Icon Badges (STA / HP / LN / DP / DMG) */
export const PixelStaminaBoltSvg: React.FC = () => (
  <svg viewBox="0 0 16 16" width={15} height={15} aria-hidden="true" shapeRendering="crispEdges" className="shrink-0">
    <rect x="1" y="1" width="14" height="14" fill="#2b1903" stroke="#d97706" strokeWidth={1.5} />
    <rect x="8" y="3" width="3" height="2" fill="#fef08a" />
    <rect x="6" y="5" width="4" height="2" fill="#fde047" />
    <rect x="4" y="7" width="8" height="2" fill="#facc15" />
    <rect x="6" y="9" width="4" height="2" fill="#f59e0b" />
    <rect x="5" y="11" width="3" height="2" fill="#fef08a" />
  </svg>
);

export const PixelHealthHeartSvg: React.FC = () => (
  <svg viewBox="0 0 16 16" width={15} height={15} aria-hidden="true" shapeRendering="crispEdges" className="shrink-0">
    <rect x="1" y="1" width="14" height="14" fill="#3b0616" stroke="#fb7185" strokeWidth={1.5} />
    <rect x="3" y="4" width="4" height="3" fill="#fb7185" />
    <rect x="9" y="4" width="4" height="3" fill="#e11d48" />
    <rect x="4" y="4" width="2" height="1" fill="#ffe4e6" />
    <rect x="3" y="7" width="10" height="2" fill="#e11d48" />
    <rect x="5" y="9" width="6" height="2" fill="#be123c" />
    <rect x="7" y="11" width="2" height="2" fill="#9f1239" />
  </svg>
);

export const PixelLineSpoolSvg: React.FC = () => (
  <svg viewBox="0 0 16 16" width={15} height={15} aria-hidden="true" shapeRendering="crispEdges" className="shrink-0">
    <rect x="1" y="1" width="14" height="14" fill="#061932" stroke="#38bdf8" strokeWidth={1.5} />
    <rect x="3" y="3" width="10" height="2" fill="#cbd5e1" />
    <rect x="4" y="5" width="8" height="2" fill="#38bdf8" />
    <rect x="4" y="7" width="8" height="2" fill="#7dd3fc" />
    <rect x="4" y="9" width="8" height="2" fill="#0284c7" />
    <rect x="3" y="11" width="10" height="2" fill="#94a3b8" />
    <rect x="12" y="5" width="2" height="4" fill="#e0f2fe" />
  </svg>
);

export const PixelDepthAnchorSvg: React.FC = () => (
  <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true" shapeRendering="crispEdges" className="shrink-0">
    <rect x="1" y="1" width="14" height="14" fill="#04152b" stroke="#0ea5e9" strokeWidth={1.5} />
    <rect x="6" y="3" width="4" height="2" fill="#7dd3fc" />
    <rect x="7" y="5" width="2" height="7" fill="#bae6fd" />
    <rect x="4" y="6" width="8" height="2" fill="#38bdf8" />
    <rect x="3" y="9" width="2" height="3" fill="#7dd3fc" />
    <rect x="11" y="9" width="2" height="3" fill="#7dd3fc" />
    <rect x="5" y="11" width="6" height="2" fill="#0ea5e9" />
  </svg>
);

export const PixelDamageBurstSvg: React.FC = () => (
  <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true" shapeRendering="crispEdges" className="shrink-0">
    <rect x="1" y="1" width="14" height="14" fill="#2e1204" stroke="#f59e0b" strokeWidth={1.5} />
    <rect x="7" y="2" width="2" height="4" fill="#fef08a" />
    <rect x="7" y="10" width="2" height="4" fill="#fb923c" />
    <rect x="2" y="7" width="4" height="2" fill="#fde047" />
    <rect x="10" y="7" width="4" height="2" fill="#fb923c" />
    <rect x="5" y="5" width="6" height="6" fill="#f97316" />
    <rect x="6" y="6" width="4" height="4" fill="#ffffff" />
  </svg>
);


