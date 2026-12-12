import React, { useEffect, useRef, useState } from 'react';
import { formatHudNumber } from '../../game/format.ts';

export type ExperienceDisciplineKind = 'player_xp' | 'crop_xp' | 'farmablock_xp';

/**
 * Custom 16x16 pixel-art Main Player Level Crest Icon (Primary Icon in collapsed Profile trigger).
 * Renders a layered pixel shield/emblem with the player's current Main XP Level etched inside.
 */
export const MainLevelCrestIcon: React.FC<{
  level: number;
  isAdmin?: boolean;
  pulseActive?: boolean;
}> = React.memo(({ level, isAdmin = false, pulseActive = false }) => {
  const borderHex = isAdmin ? '#f5b942' : '#38bdf8';
  const innerBg = isAdmin ? '#2a1805' : '#081b36';
  const topHighlight = isAdmin ? '#fde68a' : '#7dd3fc';
  const textColor = isAdmin ? 'text-[#fde047]' : 'text-[#ecf6ff]';

  return (
    <span
      data-testid="hud-profile-level-crest"
      className={`relative inline-flex items-center gap-1 px-1.5 h-6 rounded-[6px] border select-none shrink-0 transition-shadow duration-300 ${
        isAdmin
          ? 'bg-gradient-to-b from-[#3b2207] to-[#1c1004] border-[#f5b942]/85'
          : 'bg-gradient-to-b from-[#0d2a4d] to-[#061326] border-[#38bdf8]/80'
      } ${
        pulseActive
          ? isAdmin
            ? 'shadow-[0_0_10px_rgba(245,185,66,0.85)]'
            : 'shadow-[0_0_10px_rgba(56,189,248,0.85)]'
          : 'shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_1px_3px_rgba(0,0,0,0.8)]'
      }`}
    >
      {/* 16x16 Pixel-Art Level Star/Shield Emblem */}
      <svg
        viewBox="0 0 16 16"
        className="w-3.5 h-3.5 shrink-0"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {/* Outer Shield Silhouette */}
        <rect x="3" y="1" width="10" height="1" fill={borderHex} />
        <rect x="2" y="2" width="12" height="8" fill={borderHex} />
        <rect x="3" y="10" width="10" height="2" fill={borderHex} />
        <rect x="4" y="12" width="8" height="1" fill={borderHex} />
        <rect x="5" y="13" width="6" height="1" fill={borderHex} />
        <rect x="7" y="14" width="2" height="1" fill={borderHex} />

        {/* Inner Shield Core */}
        <rect x="3" y="2" width="10" height="8" fill={innerBg} />
        <rect x="4" y="10" width="8" height="2" fill={innerBg} />
        <rect x="5" y="12" width="6" height="1" fill={innerBg} />

        {/* Top Specular Bevel */}
        <rect x="4" y="2" width="8" height="1" fill={topHighlight} />

        {/* Pixel Star / Crown Center Motif */}
        <rect x="7" y="4" width="2" height="6" fill="#facc15" />
        <rect x="5" y="6" width="6" height="2" fill="#facc15" />
        <rect x="6" y="5" width="4" height="4" fill="#fde047" />
        <rect x="7" y="6" width="2" height="2" fill="#ffffff" />
      </svg>

      <span
        className={`font-mono-num text-[11px] font-black tracking-tight leading-none ${textColor} [text-shadow:0_1px_2px_rgba(0,0,0,0.95)]`}
      >
        {formatHudNumber(level)}
      </span>
    </span>
  );
});

MainLevelCrestIcon.displayName = 'MainLevelCrestIcon';

/**
 * Custom 16x16 pixel-art Profile Dossier / Menu Opener Texture (Secondary Icon in place of Username).
 * Combines a crisp pixel character bust silhouette with embossed dossier menu lines and an expand corner indicator.
 */
export const ProfileMenuOpenerTexture: React.FC<{
  isAdmin?: boolean;
  expanded?: boolean;
}> = React.memo(({ isAdmin = false, expanded = false }) => {
  const frameColor = isAdmin ? '#f5b942' : '#38bdf8';
  const plateBg = isAdmin ? '#231507' : '#091b34';
  const bustColor = isAdmin ? '#fde047' : '#7dd3fc';
  const lineColor = isAdmin ? '#fcd34d' : '#bae6fd';
  const accentGlow = isAdmin ? '#fef08a' : '#38bdf8';

  return (
    <span
      data-testid="hud-profile-opener-texture"
      className={`relative inline-flex items-center justify-center w-6 h-6 rounded-[6px] border shrink-0 transition-transform duration-200 ${
        isAdmin
          ? 'bg-[#1f1306]/90 border-[#f5b942]/70'
          : 'bg-[#07162c]/90 border-[#38bdf8]/65'
      } ${expanded ? 'scale-95' : 'group-hover:scale-105'}`}
      title="Open Player Profile Dossier"
    >
      <svg
        viewBox="0 0 16 16"
        className="w-4 h-4"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {/* Dossier Plate Backing */}
        <rect x="1" y="2" width="14" height="12" fill={plateBg} />
        <rect x="2" y="1" width="12" height="1" fill={frameColor} />
        <rect x="2" y="14" width="12" height="1" fill={frameColor} />
        <rect x="1" y="2" width="1" height="12" fill={frameColor} />
        <rect x="14" y="2" width="1" height="12" fill={frameColor} />

        {/* Mini Character Bust Silhouette (Left Side) */}
        <rect x="4" y="4" width="3" height="3" fill={bustColor} />
        <rect x="5" y="4" width="1" height="1" fill="#ffffff" />
        <rect x="3" y="8" width="5" height="3" fill={bustColor} />
        <rect x="4" y="8" width="3" height="1" fill="#ffffff" />

        {/* Dossier Data Lines (Right Side) */}
        <rect x="9" y="4" width="4" height="1" fill={lineColor} />
        <rect x="9" y="6" width="3" height="1" fill={accentGlow} />
        <rect x="9" y="8" width="4" height="1" fill={lineColor} />

        {/* Bottom-Right Expand Arrow / Corner Notch */}
        <rect x="10" y="11" width="3" height="1" fill="#facc15" />
        <rect x="12" y="10" width="1" height="3" fill="#facc15" />
        <rect x="11" y="12" width="1" height="1" fill="#fef08a" />
      </svg>
    </span>
  );
});

ProfileMenuOpenerTexture.displayName = 'ProfileMenuOpenerTexture';

/**
 * Custom 16x16 Pixel-Art Placeholder Emblem Textures for Experience Progression Disciplines:
 * - 'player_xp': Radiant Golden Star & Tome Crest
 * - 'crop_xp': Emerald Sprout & Golden Wheat Crest
 * - 'farmablock_xp': Cyan Crystalline Pickaxe & Rune Core Crest
 */
export const ExperienceDisciplineTexture: React.FC<{
  kind: ExperienceDisciplineKind;
  size?: 'xs' | 'sm' | 'md';
  leveledUp?: boolean;
}> = React.memo(({ kind, size = 'sm', leveledUp = false }) => {
  const boxClass =
    size === 'xs'
      ? 'w-4 h-4 rounded-[4px]'
      : size === 'md'
        ? 'w-7 h-7 rounded-[7px]'
        : 'w-5.5 h-5.5 rounded-[5px]';
  const svgClass = size === 'xs' ? 'w-3 h-3' : size === 'md' ? 'w-4.5 h-4.5' : 'w-3.5 h-3.5';

  const frameClass =
    kind === 'crop_xp'
      ? 'bg-gradient-to-b from-[#083320] to-[#041a10] border-[#34d399]/80 shadow-[inset_0_1px_0_rgba(110,231,183,0.35)]'
      : kind === 'farmablock_xp'
        ? 'bg-gradient-to-b from-[#0a2c4a] to-[#051526] border-[#38bdf8]/80 shadow-[inset_0_1px_0_rgba(125,211,252,0.35)]'
        : 'bg-gradient-to-b from-[#3d2607] to-[#1b1003] border-[#facc15]/85 shadow-[inset_0_1px_0_rgba(254,240,138,0.4)]';

  return (
    <span
      data-testid={`hud-xp-texture-${kind}`}
      className={`relative inline-flex items-center justify-center border shrink-0 select-none ${boxClass} ${frameClass} ${
        leveledUp ? 'ring-1 ring-[#fde047] shadow-[0_0_12px_rgba(250,204,21,0.9)]' : ''
      }`}
    >
      {kind === 'player_xp' && (
        <svg viewBox="0 0 16 16" className={svgClass} shapeRendering="crispEdges" aria-hidden="true">
          {/* Outer Pedestal / Crest Base */}
          <rect x="2" y="2" width="12" height="12" fill="#291805" />
          <rect x="3" y="1" width="10" height="1" fill="#f59e0b" />
          <rect x="3" y="14" width="10" height="1" fill="#b45309" />
          <rect x="1" y="3" width="1" height="10" fill="#f59e0b" />
          <rect x="14" y="3" width="1" height="10" fill="#f59e0b" />

          {/* Radiant 8-Point Pixel Star */}
          <rect x="7" y="2" width="2" height="12" fill="#facc15" />
          <rect x="2" y="7" width="12" height="2" fill="#facc15" />
          <rect x="4" y="4" width="8" height="8" fill="#eab308" />
          <rect x="5" y="5" width="6" height="6" fill="#fde047" />
          <rect x="6" y="6" width="4" height="4" fill="#fef08a" />
          <rect x="7" y="7" width="2" height="2" fill="#ffffff" />

          {/* Corner Gem Studs */}
          <rect x="3" y="3" width="1" height="1" fill="#fef08a" />
          <rect x="12" y="3" width="1" height="1" fill="#fef08a" />
          <rect x="3" y="12" width="1" height="1" fill="#fef08a" />
          <rect x="12" y="12" width="1" height="1" fill="#fef08a" />
        </svg>
      )}

      {kind === 'crop_xp' && (
        <svg viewBox="0 0 16 16" className={svgClass} shapeRendering="crispEdges" aria-hidden="true">
          {/* Dark Emerald Tile Backing */}
          <rect x="2" y="2" width="12" height="12" fill="#062819" />
          <rect x="3" y="1" width="10" height="1" fill="#10b981" />
          <rect x="3" y="14" width="10" height="1" fill="#047857" />
          <rect x="1" y="3" width="1" height="10" fill="#10b981" />
          <rect x="14" y="3" width="1" height="10" fill="#10b981" />

          {/* Golden Wheat Stalk & Emerald Leaves */}
          <rect x="7" y="4" width="2" height="9" fill="#10b981" />
          <rect x="8" y="5" width="1" height="7" fill="#34d399" />

          {/* Left Leaf */}
          <rect x="4" y="8" width="3" height="2" fill="#34d399" />
          <rect x="3" y="7" width="2" height="2" fill="#6ee7b7" />

          {/* Right Leaf */}
          <rect x="9" y="7" width="3" height="2" fill="#34d399" />
          <rect x="11" y="6" width="2" height="2" fill="#6ee7b7" />

          {/* Top Golden Grain Crown */}
          <rect x="6" y="2" width="4" height="3" fill="#facc15" />
          <rect x="5" y="4" width="2" height="2" fill="#fbbf24" />
          <rect x="9" y="4" width="2" height="2" fill="#fbbf24" />
          <rect x="7" y="2" width="2" height="2" fill="#fef08a" />
        </svg>
      )}

      {kind === 'farmablock_xp' && (
        <svg viewBox="0 0 16 16" className={svgClass} shapeRendering="crispEdges" aria-hidden="true">
          {/* Deep Cyber-Slate Tile Backing */}
          <rect x="2" y="2" width="12" height="12" fill="#081f38" />
          <rect x="3" y="1" width="10" height="1" fill="#38bdf8" />
          <rect x="3" y="14" width="10" height="1" fill="#0284c7" />
          <rect x="1" y="3" width="1" height="10" fill="#38bdf8" />
          <rect x="14" y="3" width="1" height="10" fill="#38bdf8" />

          {/* Crystalline Rune Cube & Pickaxe Silhouette */}
          <rect x="4" y="4" width="8" height="8" fill="#0284c7" />
          <rect x="5" y="5" width="6" height="6" fill="#38bdf8" />
          <rect x="6" y="6" width="4" height="4" fill="#7dd3fc" />
          <rect x="6" y="6" width="2" height="2" fill="#ffffff" />

          {/* Arcane Corner Sparks */}
          <rect x="3" y="3" width="2" height="1" fill="#bae6fd" />
          <rect x="3" y="4" width="1" height="2" fill="#bae6fd" />
          <rect x="11" y="3" width="2" height="1" fill="#bae6fd" />
          <rect x="12" y="4" width="1" height="2" fill="#bae6fd" />
          <rect x="3" y="12" width="2" height="1" fill="#38bdf8" />
          <rect x="11" y="12" width="2" height="1" fill="#38bdf8" />
        </svg>
      )}
    </span>
  );
});

ExperienceDisciplineTexture.displayName = 'ExperienceDisciplineTexture';

/**
 * Custom-Textured Segmented Pixel Experience Progression Bar.
 * Smoothly animates fill percentage from initialPct -> targetPct over durationMs
 * and displays an etched XX% readout pill at the right end.
 */
export const SegmentedExperienceBar: React.FC<{
  kind: ExperienceDisciplineKind;
  initialPct?: number;
  targetPct: number;
  durationMs?: number;
  leveledUp?: boolean;
  showPercentReadout?: boolean;
  compact?: boolean;
}> = React.memo(
  ({
    kind,
    initialPct,
    targetPct,
    durationMs = 1650,
    leveledUp = false,
    showPercentReadout = true,
    compact = false,
  }) => {
    const clampedTarget = Math.max(0, Math.min(100, targetPct));
    const clampedInitial =
      initialPct !== undefined ? Math.max(0, Math.min(100, initialPct)) : clampedTarget;

    const [animatedPct, setAnimatedPct] = useState<number>(clampedInitial);
    const currentPctRef = useRef<number>(clampedInitial);
    const rafRef = useRef<number | null>(null);

    useEffect(() => {
      const from = currentPctRef.current;
      const to = clampedTarget;
      if (Math.abs(to - from) < 0.2) {
        currentPctRef.current = to;
        setAnimatedPct(to);
        return;
      }

      const start = performance.now();
      const step = (now: number) => {
        const elapsed = now - start;
        const t = Math.min(1, elapsed / Math.max(120, durationMs));
        const eased = 1 - Math.pow(1 - t, 2.4);
        const nextVal = from + (to - from) * eased;
        currentPctRef.current = nextVal;
        setAnimatedPct(nextVal);
        if (t < 1) {
          rafRef.current = window.requestAnimationFrame(step);
        } else {
          currentPctRef.current = to;
          setAnimatedPct(to);
          rafRef.current = null;
        }
      };

      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      rafRef.current = window.requestAnimationFrame(step);

      return () => {
        if (rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      };
    }, [clampedTarget, durationMs]);

    const fillStyleClass = leveledUp
      ? 'bg-gradient-to-r from-[#f59e0b] via-[#facc15] to-[#fef08a] shadow-[0_0_10px_rgba(250,204,21,0.9)]'
      : kind === 'crop_xp'
        ? 'bg-gradient-to-r from-[#059669] via-[#10b981] to-[#6ee7b7] shadow-[0_0_8px_rgba(52,211,153,0.65)]'
        : kind === 'farmablock_xp'
          ? 'bg-gradient-to-r from-[#0284c7] via-[#38bdf8] to-[#bae6fd] shadow-[0_0_8px_rgba(56,189,248,0.65)]'
          : 'bg-gradient-to-r from-[#d97706] via-[#facc15] to-[#fef08a] shadow-[0_0_8px_rgba(250,204,21,0.65)]';

    const borderClass = leveledUp
      ? 'border-[#fde047]'
      : kind === 'crop_xp'
        ? 'border-[#34d399]/55'
        : kind === 'farmablock_xp'
          ? 'border-[#38bdf8]/55'
          : 'border-[#facc15]/55';

    const pctText = `${Math.round(animatedPct)}%`;

    return (
      <div
        className={`relative w-full ${
          compact ? 'h-[13px] rounded-[4px]' : 'h-[15px] rounded-[5px]'
        } bg-[#040a15] border ${borderClass} overflow-hidden shadow-[inset_0_1px_2px_rgba(0,0,0,0.95)]`}
      >
        {/* Animated Fill Bar */}
        <div
          className={`relative h-full ${compact ? 'rounded-[2px]' : 'rounded-[3px]'} ${fillStyleClass}`}
          style={{ width: `${Math.max(2, animatedPct)}%` }}
        >
          {/* Top Pixel Glass Specular Highlight */}
          <span
            className={`pointer-events-none absolute inset-x-0 top-0 ${
              compact ? 'h-[1.5px]' : 'h-[2px]'
            } bg-white/30`}
          />
          {/* Leading Edge Energy Spark */}
          <span className="pointer-events-none absolute right-0 inset-y-0 w-[1.5px] bg-white/85 shadow-[0_0_5px_#ffffff]" />
        </div>

        {/* 10-Segment Pixel Notch Grid Overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 grid grid-cols-10"
        >
          {Array.from({ length: 10 }).map((_, idx) => (
            <span
              key={idx}
              className={idx < 9 ? 'border-r border-[#040a15]/60 h-full' : 'h-full'}
            />
          ))}
        </div>

        {/* Percentage Merged Directly Inside the Progression Bar */}
        {showPercentReadout && (
          <span
            data-testid={`hud-xp-pct-${kind}`}
            className={`pointer-events-none absolute inset-0 flex items-center justify-center font-mono-num font-black leading-none tracking-tight ${
              compact ? 'text-[8.5px]' : 'text-[9.5px]'
            } text-[#ffffff] [text-shadow:-1px_-1px_0_#040a15,1px_-1px_0_#040a15,-1px_1px_0_#040a15,1px_1px_0_#040a15,0_1px_2px_rgba(0,0,0,0.95)]`}
          >
            {pctText}
          </span>
        )}
      </div>
    );
  }
);

SegmentedExperienceBar.displayName = 'SegmentedExperienceBar';
