import React, { useEffect, useRef, useState } from 'react';

export type MasteryCoinDisciplineKind = 'crop_xp' | 'farmablock_xp';

/**
 * 24x24 Pixel-Art Coin-Shaped Medallion Illustration for Mastery Disciplines.
 * - 'crop_xp': Harvest-Gold Beveled Coin with Botanical Emerald Core & Pixel Wheat/Sprout Relief
 * - 'farmablock_xp': Titanium-Azure Beveled Coin with Cryo-Cyan Raw Gem Energy Fuel-Cell Core Relief
 */
export const MasteryCoinMedallionIcon: React.FC<{
  kind: MasteryCoinDisciplineKind;
  size?: 'sm' | 'md' | 'lg';
  leveledUp?: boolean;
  className?: string;
}> = React.memo(({ kind, size = 'md', leveledUp = false, className = '' }) => {
  const sizeClass =
    size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-7 h-7' : 'w-6.5 h-6.5';

  return (
    <span
      data-testid={`mastery-coin-icon-${kind}`}
      data-leveled-up={leveledUp}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${sizeClass} ${className}`}
    >
      {kind === 'crop_xp' ? (
        <svg
          viewBox="0 0 24 24"
          className="w-full h-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]"
          shapeRendering="crispEdges"
          aria-hidden="true"
        >
          {/* Outer Circular/Octagonal Coin Contour (#151b26) */}
          <rect x="7" y="1" width="10" height="1" fill="#151b26" />
          <rect x="5" y="2" width="2" height="1" fill="#151b26" />
          <rect x="17" y="2" width="2" height="1" fill="#151b26" />
          <rect x="3" y="3" width="2" height="2" fill="#151b26" />
          <rect x="19" y="3" width="2" height="2" fill="#151b26" />
          <rect x="2" y="5" width="1" height="2" fill="#151b26" />
          <rect x="21" y="5" width="1" height="2" fill="#151b26" />
          <rect x="1" y="7" width="1" height="10" fill="#151b26" />
          <rect x="22" y="7" width="1" height="10" fill="#151b26" />
          <rect x="2" y="17" width="1" height="2" fill="#151b26" />
          <rect x="21" y="17" width="1" height="2" fill="#151b26" />
          <rect x="3" y="19" width="2" height="2" fill="#151b26" />
          <rect x="19" y="19" width="2" height="2" fill="#151b26" />
          <rect x="5" y="21" width="2" height="1" fill="#151b26" />
          <rect x="17" y="21" width="2" height="1" fill="#151b26" />
          <rect x="7" y="22" width="10" height="1" fill="#151b26" />

          {/* Beveled Harvest-Gold Outer Coin Rim */}
          <rect x="7" y="2" width="10" height="2" fill="#facc15" />
          <rect x="5" y="3" width="2" height="2" fill="#facc15" />
          <rect x="17" y="3" width="2" height="2" fill="#eab308" />
          <rect x="3" y="5" width="2" height="2" fill="#facc15" />
          <rect x="19" y="5" width="2" height="2" fill="#ca8a04" />
          <rect x="2" y="7" width="2" height="10" fill="#eab308" />
          <rect x="20" y="7" width="2" height="10" fill="#a16207" />
          <rect x="3" y="17" width="2" height="2" fill="#ca8a04" />
          <rect x="19" y="17" width="2" height="2" fill="#854d0e" />
          <rect x="5" y="19" width="2" height="2" fill="#ca8a04" />
          <rect x="17" y="19" width="2" height="2" fill="#854d0e" />
          <rect x="7" y="20" width="10" height="2" fill="#a16207" />

          {/* Top-Left Specular Gold Rim Glint */}
          <rect x="7" y="2" width="6" height="1" fill="#fef08a" />
          <rect x="5" y="3" width="2" height="1" fill="#fef08a" />
          <rect x="3" y="5" width="1" height="2" fill="#fef08a" />
          <rect x="2" y="7" width="1" height="4" fill="#fde047" />

          {/* Inner Botanical Emerald Medallion Core */}
          <rect x="7" y="4" width="10" height="16" fill="#064e3b" />
          <rect x="5" y="5" width="14" height="14" fill="#064e3b" />
          <rect x="4" y="7" width="16" height="10" fill="#064e3b" />

          {/* Recessed Emerald Inner Ring & Top Highlight */}
          <rect x="7" y="5" width="10" height="14" fill="#047857" />
          <rect x="6" y="6" width="12" height="12" fill="#047857" />
          <rect x="5" y="7" width="14" height="10" fill="#047857" />
          <rect x="7" y="5" width="8" height="1" fill="#34d399" />
          <rect x="5" y="7" width="1" height="6" fill="#10b981" />

          {/* Embossed Pixel Wheat Sheaf & Sprout Relief */}
          {/* Central Golden Stalk */}
          <rect x="11" y="8" width="2" height="10" fill="#facc15" />
          <rect x="11" y="9" width="1" height="8" fill="#fef08a" />

          {/* Left & Right Emerald Sprout Leaves (Base) */}
          <rect x="7" y="14" width="4" height="2" fill="#34d399" />
          <rect x="6" y="13" width="3" height="2" fill="#6ee7b7" />
          <rect x="13" y="14" width="4" height="2" fill="#10b981" />
          <rect x="15" y="13" width="3" height="2" fill="#34d399" />

          {/* Middle Golden Wheat Kernels */}
          <rect x="8" y="10" width="3" height="2" fill="#facc15" />
          <rect x="8" y="10" width="2" height="1" fill="#fef08a" />
          <rect x="13" y="10" width="3" height="2" fill="#eab308" />
          <rect x="14" y="10" width="2" height="1" fill="#fde047" />

          {/* Crown Golden Grain Tip */}
          <rect x="10" y="6" width="4" height="3" fill="#fde047" />
          <rect x="11" y="6" width="2" height="2" fill="#ffffff" />
        </svg>
      ) : (
        <svg
          viewBox="0 0 24 24"
          className="w-full h-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]"
          shapeRendering="crispEdges"
          aria-hidden="true"
        >
          {/* Outer Circular/Octagonal Coin Contour (#151b26) */}
          <rect x="7" y="1" width="10" height="1" fill="#151b26" />
          <rect x="5" y="2" width="2" height="1" fill="#151b26" />
          <rect x="17" y="2" width="2" height="1" fill="#151b26" />
          <rect x="3" y="3" width="2" height="2" fill="#151b26" />
          <rect x="19" y="3" width="2" height="2" fill="#151b26" />
          <rect x="2" y="5" width="1" height="2" fill="#151b26" />
          <rect x="21" y="5" width="1" height="2" fill="#151b26" />
          <rect x="1" y="7" width="1" height="10" fill="#151b26" />
          <rect x="22" y="7" width="1" height="10" fill="#151b26" />
          <rect x="2" y="17" width="1" height="2" fill="#151b26" />
          <rect x="21" y="17" width="1" height="2" fill="#151b26" />
          <rect x="3" y="19" width="2" height="2" fill="#151b26" />
          <rect x="19" y="19" width="2" height="2" fill="#151b26" />
          <rect x="5" y="21" width="2" height="1" fill="#151b26" />
          <rect x="17" y="21" width="2" height="1" fill="#151b26" />
          <rect x="7" y="22" width="10" height="1" fill="#151b26" />

          {/* Beveled Titanium-Azure Outer Coin Rim */}
          <rect x="7" y="2" width="10" height="2" fill="#38bdf8" />
          <rect x="5" y="3" width="2" height="2" fill="#38bdf8" />
          <rect x="17" y="3" width="2" height="2" fill="#0284c7" />
          <rect x="3" y="5" width="2" height="2" fill="#38bdf8" />
          <rect x="19" y="5" width="2" height="2" fill="#0369a1" />
          <rect x="2" y="7" width="2" height="10" fill="#0ea5e9" />
          <rect x="20" y="7" width="2" height="10" fill="#075985" />
          <rect x="3" y="17" width="2" height="2" fill="#0284c7" />
          <rect x="19" y="17" width="2" height="2" fill="#0c4a6e" />
          <rect x="5" y="19" width="2" height="2" fill="#0284c7" />
          <rect x="17" y="19" width="2" height="2" fill="#0c4a6e" />
          <rect x="7" y="20" width="10" height="2" fill="#075985" />

          {/* Top-Left Specular Cryo-Cyan Rim Glint */}
          <rect x="7" y="2" width="6" height="1" fill="#e0f2fe" />
          <rect x="5" y="3" width="2" height="1" fill="#bae6fd" />
          <rect x="3" y="5" width="1" height="2" fill="#bae6fd" />
          <rect x="2" y="7" width="1" height="4" fill="#7dd3fc" />

          {/* Inner Deep Aether Medallion Core */}
          <rect x="7" y="4" width="10" height="16" fill="#082f49" />
          <rect x="5" y="5" width="14" height="14" fill="#082f49" />
          <rect x="4" y="7" width="16" height="10" fill="#082f49" />

          {/* Recessed Cyber-Navy Plate */}
          <rect x="7" y="5" width="10" height="14" fill="#0c4a6e" />
          <rect x="6" y="6" width="12" height="12" fill="#0c4a6e" />
          <rect x="5" y="7" width="14" height="10" fill="#0c4a6e" />

          {/* Raw Gem Energy Cylindrical Fuel-Cell Core Relief */}
          {/* Top & Bottom Titanium End-Caps */}
          <rect x="8" y="6" width="8" height="2" fill="#94a3b8" />
          <rect x="9" y="6" width="6" height="1" fill="#e2e8f0" />
          <rect x="8" y="16" width="8" height="2" fill="#64748b" />
          <rect x="9" y="16" width="6" height="1" fill="#94a3b8" />

          {/* Pressurized Luminous Cryo-Gem Energy Chamber */}
          <rect x="8" y="8" width="8" height="8" fill="#0284c7" />
          <rect x="9" y="8" width="6" height="8" fill="#38bdf8" />
          <rect x="10" y="9" width="4" height="6" fill="#7dd3fc" />
          <rect x="11" y="10" width="2" height="4" fill="#ffffff" />

          {/* Side Containment Ribs */}
          <rect x="7" y="9" width="1" height="2" fill="#bae6fd" />
          <rect x="7" y="13" width="1" height="2" fill="#bae6fd" />
          <rect x="16" y="9" width="1" height="2" fill="#38bdf8" />
          <rect x="16" y="13" width="1" height="2" fill="#38bdf8" />
        </svg>
      )}
    </span>
  );
});

MasteryCoinMedallionIcon.displayName = 'MasteryCoinMedallionIcon';

/**
 * 8-point pixel sparkle positions for the Mastery Coin Level-Up Fanfare.
 */
const SPARKLE_POINTS_8: ReadonlyArray<{ x: number; y: number }> = [
  { x: 21, y: 0 },
  { x: 37, y: 4 },
  { x: 41, y: 20 },
  { x: 37, y: 36 },
  { x: 21, y: 41 },
  { x: 4, y: 36 },
  { x: 0, y: 20 },
  { x: 4, y: 4 },
];

const COIN_PROGRESS_RADIUS = 18.25;
const COIN_PROGRESS_CIRCUMFERENCE = 2 * Math.PI * COIN_PROGRESS_RADIUS;

/**
 * Accurately Filling Continuous Circular Progression Bar Incorporated Inside the Coin Medallion Design.
 * - Features an engraved metallic outer/inner coin bezel channel housing a continuous 0%–100% circular progress bar
 * - Includes Leading-Edge Arc Spark while filling
 * - Includes Full-Circle Completion Gold Flash on Level-Up before settling to the new level's starting %
 */
export const MasteryCoinPerimeterRing: React.FC<{
  kind: MasteryCoinDisciplineKind;
  initialPct: number;
  targetPct: number;
  ratioAvailable?: boolean;
  leveledUp?: boolean;
  durationMs?: number;
}> = React.memo(
  ({
    kind,
    initialPct,
    targetPct,
    ratioAvailable = true,
    leveledUp = false,
    durationMs = 1100,
  }) => {
    const safeTarget = ratioAvailable ? Math.max(0, Math.min(100, targetPct)) : 0;
    const safeInitial = ratioAvailable ? Math.max(0, Math.min(100, initialPct)) : 0;

    const [animatedPct, setAnimatedPct] = useState<number>(
      leveledUp ? 100 : safeInitial
    );
    const [completionFlashActive, setCompletionFlashActive] = useState<boolean>(leveledUp);
    const [isActivelyFilling, setIsActivelyFilling] = useState<boolean>(false);
    const currentPctRef = useRef<number>(leveledUp ? 100 : safeInitial);
    const rafRef = useRef<number | null>(null);
    const flashTimerRef = useRef<number | null>(null);

    useEffect(() => {
      if (flashTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(flashTimerRef.current);
        flashTimerRef.current = null;
      }
      if (rafRef.current !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }

      if (!ratioAvailable) {
        currentPctRef.current = 0;
        setAnimatedPct(0);
        setCompletionFlashActive(false);
        setIsActivelyFilling(false);
        return;
      }

      const startSweep = (fromVal: number, toVal: number) => {
        if (Math.abs(toVal - fromVal) < 0.2 || typeof window === 'undefined') {
          currentPctRef.current = toVal;
          setAnimatedPct(toVal);
          setIsActivelyFilling(false);
          return;
        }

        setIsActivelyFilling(true);
        const start = performance.now();
        const step = (now: number) => {
          const elapsed = now - start;
          const t = Math.min(1, elapsed / Math.max(120, durationMs));
          const eased = 1 - Math.pow(1 - t, 2.3);
          const nextVal = fromVal + (toVal - fromVal) * eased;
          currentPctRef.current = nextVal;
          setAnimatedPct(nextVal);
          if (t < 1) {
            rafRef.current = window.requestAnimationFrame(step);
          } else {
            currentPctRef.current = toVal;
            setAnimatedPct(toVal);
            setIsActivelyFilling(false);
            rafRef.current = null;
          }
        };
        rafRef.current = window.requestAnimationFrame(step);
      };

      if (leveledUp && typeof window !== 'undefined') {
        // Full-Circle Completion Flash at 100% during the level-up coin flip before settling to the new level's %
        setCompletionFlashActive(true);
        currentPctRef.current = 100;
        setAnimatedPct(100);
        setIsActivelyFilling(true);
        flashTimerRef.current = window.setTimeout(() => {
          flashTimerRef.current = null;
          setCompletionFlashActive(false);
          currentPctRef.current = 0;
          setAnimatedPct(0);
          startSweep(0, safeTarget);
        }, 320);
      } else {
        setCompletionFlashActive(false);
        startSweep(currentPctRef.current, safeTarget);
      }

      return () => {
        if (flashTimerRef.current !== null && typeof window !== 'undefined') {
          window.clearTimeout(flashTimerRef.current);
          flashTimerRef.current = null;
        }
        if (rafRef.current !== null && typeof window !== 'undefined') {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      };
    }, [safeTarget, ratioAvailable, durationMs, leveledUp]);

    const clampedPct = !ratioAvailable ? 0 : Math.max(0, Math.min(100, animatedPct));
    const filledSegmentsEquivalent =
      clampedPct <= 0 ? 0 : Math.max(1, Math.min(16, Math.round((clampedPct / 100) * 16)));
    const dashOffset =
      COIN_PROGRESS_CIRCUMFERENCE * (1 - clampedPct / 100);

    // Leading-edge clockwise coordinate starting from 12 o'clock (-90 deg)
    const leadingAngleRad = -Math.PI / 2 + (clampedPct / 100) * Math.PI * 2;
    const sparkX = 22 + COIN_PROGRESS_RADIUS * Math.cos(leadingAngleRad);
    const sparkY = 22 + COIN_PROGRESS_RADIUS * Math.sin(leadingAngleRad);

    const outerBezelStroke = leveledUp
      ? '#fde047'
      : kind === 'crop_xp'
        ? '#eab308'
        : '#38bdf8';
    const innerBezelStroke = leveledUp
      ? '#facc15'
      : kind === 'crop_xp'
        ? '#059669'
        : '#0284c7';
    const arcStroke = completionFlashActive || leveledUp
      ? '#fde047'
      : kind === 'crop_xp'
        ? '#34d399'
        : '#38bdf8';
    const arcHighlightStroke = completionFlashActive || leveledUp
      ? '#fef08a'
      : kind === 'crop_xp'
        ? '#6ee7b7'
        : '#7dd3fc';
    const sparkFill = completionFlashActive || leveledUp
      ? '#ffffff'
      : kind === 'crop_xp'
        ? '#fef08a'
        : '#e0f2fe';

    return (
      <svg
        viewBox="0 0 44 44"
        data-testid={`mastery-coin-ring-${kind}`}
        data-filled-segments={filledSegmentsEquivalent}
        data-progress-pct={Math.round(clampedPct)}
        data-completion-flash={completionFlashActive}
        className="pointer-events-none absolute inset-0 w-full h-full"
        aria-hidden="true"
      >
        {/* Outer Metallic Coin Rim Bezel */}
        <circle
          cx="22"
          cy="22"
          r="20.6"
          fill="none"
          stroke={outerBezelStroke}
          strokeOpacity={leveledUp ? 0.95 : 0.72}
          strokeWidth="1.15"
        />

        {/* Recessed Circular Coin Gauge Channel Track */}
        <circle
          cx="22"
          cy="22"
          r={COIN_PROGRESS_RADIUS}
          fill="none"
          stroke="#050d1a"
          strokeWidth="3.6"
        />
        <circle
          cx="22"
          cy="22"
          r={COIN_PROGRESS_RADIUS}
          fill="none"
          stroke="#10233f"
          strokeWidth="2.4"
        />

        {/* Inner Metallic Coin Core Ring Bezel */}
        <circle
          cx="22"
          cy="22"
          r="15.8"
          fill="none"
          stroke={innerBezelStroke}
          strokeOpacity="0.65"
          strokeWidth="0.95"
        />

        {/* Accurately Filling Continuous Circular Progress Arc (12 o'clock clockwise) */}
        {clampedPct > 0 && (
          <g transform="rotate(-90 22 22)">
            <circle
              data-testid={`mastery-coin-circular-arc-${kind}`}
              cx="22"
              cy="22"
              r={COIN_PROGRESS_RADIUS}
              fill="none"
              stroke={arcStroke}
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeDasharray={COIN_PROGRESS_CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
            />
            <circle
              cx="22"
              cy="22"
              r={COIN_PROGRESS_RADIUS}
              fill="none"
              stroke={arcHighlightStroke}
              strokeOpacity="0.85"
              strokeWidth="1.15"
              strokeLinecap="round"
              strokeDasharray={COIN_PROGRESS_CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
            />
          </g>
        )}

        {/* Extra Enhancement #1: Leading-Edge Arc Spark at the tip of the circular progress bar */}
        {clampedPct > 0.5 && clampedPct < 99.8 && (
          <g data-testid={`mastery-coin-arc-spark-${kind}`}>
            <circle
              cx={sparkX}
              cy={sparkY}
              r={isActivelyFilling ? 2.4 : 1.75}
              fill={arcStroke}
              fillOpacity={isActivelyFilling ? 0.55 : 0.35}
            />
            <circle
              cx={sparkX}
              cy={sparkY}
              r={isActivelyFilling ? 1.45 : 1.1}
              fill={sparkFill}
            />
          </g>
        )}

        {/* 8-Point Pixel Sparkle Burst on Mastery Level-Up */}
        {leveledUp &&
          SPARKLE_POINTS_8.map((pt, idx) => (
            <g key={`sparkle-${idx}`} className="hud-mastery-coin-sparkle">
              <rect x={pt.x} y={pt.y} width="3" height="3" fill="#fde047" />
              <rect x={pt.x + 1} y={pt.y + 1} width="1" height="1" fill="#ffffff" />
            </g>
          ))}
      </svg>
    );
  }
);

MasteryCoinPerimeterRing.displayName = 'MasteryCoinPerimeterRing';
