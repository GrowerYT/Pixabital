import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { formatHudNumber } from '../../game/format.ts';
import { AnimatedCurrencyValue } from '../AnimatedCurrencyValue.tsx';
import { DigiBitsIcon } from '../DigiBitsIcon.tsx';
import { PixobyteIcon } from '../PixobyteIcon.tsx';
import { RedGemIcon } from '../RedGemIcon.tsx';
import {
  MasteryCoinMedallionIcon,
  MasteryCoinPerimeterRing,
  type MasteryCoinDisciplineKind,
} from './masteryCoinIcons.tsx';
import {
  getReactiveIndicatorPhase,
  partitionReactiveIndicatorsByZone,
  resolveThreeZoneHudLayout,
  type HudRect,
  type HudSize,
  type ReactiveHudTrackerState,
  type ReactiveValueIndicator,
  type ResolvedHudZoneLayout,
} from './topHudReactiveValues.ts';

export interface HudValueIndicatorsOverlayProps {
  trackerState: ReactiveHudTrackerState;
  nowMs: number;
  isPortrait: boolean;
  isAdmin: boolean;
  isMacroFishing: boolean;
  profileExpanded: boolean;
  zoomOpen?: boolean;
  worldKind?: string;
  connected?: boolean;
  topLeftTriggerRef?: React.RefObject<HTMLElement | null>;
  topRightControlsRef?: React.RefObject<HTMLElement | null>;
  drawerShellRef?: React.RefObject<HTMLElement | null>;
  centerObstaclesRef?: React.RefObject<HTMLElement | null>;
  onInspectMastery: (kind: MasteryCoinDisciplineKind) => void;
}

const BalanceChipIcon: React.FC<{ kind: ReactiveValueIndicator['kind'] }> = ({ kind }) => {
  switch (kind) {
    case 'gems':
      return <RedGemIcon className="w-3.5 h-3.5 shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]" />;
    case 'alterbits':
      return <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />;
    case 'pixobytes':
    default:
      return <PixobyteIcon size={13} className="shrink-0" />;
  }
};

function getBalanceNumeralClass(kind: ReactiveValueIndicator['kind']): string {
  switch (kind) {
    case 'gems':
      return 'text-[#fef08a] [text-shadow:0_1px_2px_rgba(0,0,0,0.95),0_0_8px_rgba(251,113,133,0.65)]';
    case 'alterbits':
      return 'text-[#fde68a] [text-shadow:0_1px_2px_rgba(0,0,0,0.95),0_0_8px_rgba(45,212,191,0.65)]';
    case 'pixobytes':
    default:
      return 'text-[#5eead4] [text-shadow:0_1px_2px_rgba(0,0,0,0.95),0_0_8px_rgba(45,212,191,0.75)]';
  }
}

function getBalanceChipFrameClass(kind: ReactiveValueIndicator['kind']): string {
  switch (kind) {
    case 'gems':
      return 'bg-[#1a0b18]/94 border-[#fb7185]/70 shadow-[0_6px_14px_rgba(2,8,20,0.84)]';
    case 'alterbits':
    case 'pixobytes':
    default:
      return 'bg-[#071d26]/94 border-[#2dd4bf]/70 shadow-[0_6px_14px_rgba(2,8,20,0.84)]';
  }
}

function toHudRect(rect: DOMRect): HudRect {
  return {
    left: Math.round(rect.left),
    top: Math.round(rect.top),
    right: Math.round(rect.right),
    bottom: Math.round(rect.bottom),
  };
}

/**
 * Top-Right Treasury Balance Chip:
 * Smoothly slides into view while the current balance value smoothly flows into the updated balance value (no combo badges or combo bounce pulses).
 */
const TreasuryBalanceChip: React.FC<{
  ind: ReactiveValueIndicator;
  nowMs: number;
}> = React.memo(({ ind, nowMs }) => {
  const [hasEntered, setHasEntered] = useState(false);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      setHasEntered(true);
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const phase = getReactiveIndicatorPhase(ind, nowMs);
  const isOpen = hasEntered && phase === 'active';

  return (
    <div
      data-testid={`hud-reactive-pill-${ind.kind}`}
      data-indicator-category="balance"
      data-indicator-phase={phase}
      aria-label={ind.label}
      className={`hud-balance-chip-shell w-auto ${
        isOpen ? 'hud-balance-chip-shell--open' : 'hud-balance-chip-shell--closed'
      }`}
    >
      <div
        className={`hud-balance-chip-inner w-auto inline-flex items-center gap-1.5 rounded-[8px] border backdrop-blur-md px-2.5 py-1 ${getBalanceChipFrameClass(
          ind.kind
        )}`}
      >
        <BalanceChipIcon kind={ind.kind} />
        <span className="sr-only">{ind.label}</span>

        <AnimatedCurrencyValue
          value={ind.currentValue}
          initialValue={ind.displayFromValue}
          durationMs={1150}
          showDeltaBadge={false}
          testId={ind.kind === 'gems' ? 'hud-gem-ticker' : undefined}
          className={`text-[12px] font-mono-num alteria-type-numeric font-extrabold leading-none shrink-0 ${getBalanceNumeralClass(
            ind.kind
          )}`}
        />
      </div>
    </div>
  );
});

TreasuryBalanceChip.displayName = 'TreasuryBalanceChip';

/**
 * Top-Left Mastery Coin Medallion:
 * - 24x24 Pixel-Art Coin Medallion + Integrated Continuous Circular Progression Bar
 * - Level badge displays purely the Mastery Level number (e.g. "3")
 * - No entry flip and no combo (+Δ) badges
 * - Flips ONLY when a new mastery level is reached (levelDelta > 0) with a special level-up effect
 */
const MasteryCoinMedallionButton: React.FC<{
  ind: ReactiveValueIndicator;
  nowMs: number;
  isPortrait: boolean;
  onInspectMastery: (kind: MasteryCoinDisciplineKind) => void;
}> = React.memo(({ ind, nowMs, isPortrait, onInspectMastery }) => {
  const [hasEntered, setHasEntered] = useState(false);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      setHasEntered(true);
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const disciplineKind = ind.kind as MasteryCoinDisciplineKind;
  const phase = getReactiveIndicatorPhase(ind, nowMs);
  const isOpen = hasEntered && phase === 'active';
  const leveledUp = ind.levelDelta > 0;
  const isCrop = disciplineKind === 'crop_xp';

  return (
    <button
      type="button"
      data-testid={`hud-reactive-pill-${ind.kind}`}
      data-indicator-category="mastery_xp"
      data-indicator-phase={phase}
      data-leveled-up={leveledUp}
      aria-label={`Inspect ${ind.label} (Level ${ind.levelValue ?? 1})`}
      title={`Tap to inspect ${ind.label}`}
      onPointerDown={(e) => {
        e.stopPropagation();
      }}
      onClick={(e) => {
        e.stopPropagation();
        onInspectMastery(disciplineKind);
      }}
      className={`hud-mastery-coin-shell pointer-events-auto relative inline-flex items-center justify-center cursor-pointer select-none focus:outline-none ${
        isPortrait ? 'w-11 h-11' : 'w-12 h-12'
      } ${isOpen ? 'hud-mastery-coin-shell--open' : 'hud-mastery-coin-shell--closed'}`}
    >
      <span className="sr-only">{ind.label}</span>
      <span data-testid={`hud-xp-pct-${ind.kind}`} className="sr-only">
        {ind.ratioAvailable ? `${ind.targetPct}%` : '0%'}
      </span>

      <span
        key={leveledUp ? `lvl-${ind.levelValue}-${ind.lastGainAtMs}` : ind.kind}
        className={`relative w-full h-full inline-flex items-center justify-center rounded-full bg-[#060d1b]/94 border ${
          leveledUp
            ? 'border-[#fde047] shadow-[0_0_16px_rgba(250,204,21,0.82),0_6px_14px_rgba(2,8,20,0.9)] hud-mastery-coin-levelup-flip'
            : isCrop
              ? 'border-[#34d399]/70 shadow-[0_6px_14px_rgba(2,8,20,0.86)]'
              : 'border-[#38bdf8]/70 shadow-[0_6px_14px_rgba(2,8,20,0.86)]'
        }`}
      >
        {/* Integrated Continuous Circular Progression Bar Inside the Coin Medallion */}
        <MasteryCoinPerimeterRing
          kind={disciplineKind}
          initialPct={ind.initialPct}
          targetPct={ind.targetPct}
          ratioAvailable={ind.ratioAvailable}
          leveledUp={leveledUp}
          durationMs={1150}
        />

        {/* Center 24x24 Pixel-Art Coin Medallion Illustration */}
        <MasteryCoinMedallionIcon
          kind={disciplineKind}
          size={isPortrait ? 'md' : 'lg'}
          leveledUp={leveledUp}
          className={leveledUp ? 'hud-mastery-coin-icon-levelup' : ''}
        />

        {/* Bottom-Rim Pure Numeric Mastery Level Indicator (Just the Mastery Level Number) */}
        <span
          data-testid={`hud-mastery-coin-level-${ind.kind}`}
          className={`pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 min-w-[16px] px-1.5 py-[1px] rounded-[4px] border text-[9px] font-mono-num font-black leading-none text-center whitespace-nowrap ${
            leveledUp
              ? 'bg-[#2e1c05] border-[#fde047] text-[#fef08a] shadow-[0_0_8px_rgba(250,204,21,0.75)]'
              : isCrop
                ? 'bg-[#042419] border-[#34d399]/85 text-[#a7f3d0]'
                : 'bg-[#062138] border-[#38bdf8]/85 text-[#bae6fd]'
          }`}
        >
          {formatHudNumber(ind.levelValue ?? 1)}
        </span>
      </span>
    </button>
  );
});

MasteryCoinMedallionButton.displayName = 'MasteryCoinMedallionButton';

export const HudValueIndicatorsOverlay: React.FC<HudValueIndicatorsOverlayProps> = ({
  trackerState,
  nowMs,
  isPortrait,
  isAdmin: _isAdmin,
  isMacroFishing,
  profileExpanded,
  zoomOpen = false,
  worldKind = 'normal',
  connected = true,
  topLeftTriggerRef,
  topRightControlsRef,
  drawerShellRef,
  centerObstaclesRef,
  onInspectMastery,
}) => {
  void _isAdmin;
  const masteryDockRef = useRef<HTMLDivElement | null>(null);
  const treasuryRailRef = useRef<HTMLDivElement | null>(null);

  const zones = useMemo(
    () => partitionReactiveIndicatorsByZone(trackerState, nowMs),
    [trackerState, nowMs]
  );

  const { balanceList, masteryList } = zones;
  const hasAnyIndicator = balanceList.length > 0 || masteryList.length > 0;

  const activeSignature = useMemo(() => {
    const bKeys = balanceList.map((i) => `${i.kind}:${i.currentValue}`).join(',');
    const mKeys = masteryList.map((i) => `${i.kind}:${i.levelValue}:${i.targetPct}`).join(',');
    return `${bKeys}|${mKeys}`;
  }, [balanceList, masteryList]);

  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      setViewportSize({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  const [layout, setLayout] = useState<ResolvedHudZoneLayout>(() =>
    resolveThreeZoneHudLayout({
      viewportWidth: viewportSize.width,
      viewportHeight: viewportSize.height,
      rootPad: isPortrait ? 6 : 10,
      minGap: 8,
      isMacroFishing,
      profileExpanded,
      hasBalanceIndicators: balanceList.length > 0,
      hasLegacyXpIndicator: false,
      hasMasteryIndicators: masteryList.length > 0,
      topLeftTriggerRect: {
        left: isPortrait ? 6 : 10,
        top: isPortrait ? 6 : 10,
        right: isPortrait ? 194 : 218,
        bottom: isPortrait ? 42 : 46,
      },
      topRightControlsRect: {
        left: viewportSize.width - (isPortrait ? 110 : 145),
        top: isPortrait ? 6 : 10,
        right: viewportSize.width - (isPortrait ? 6 : 10),
        bottom: isPortrait ? 42 : 46,
      },
      masteryDockSize: {
        width: Math.max(48, masteryList.length * 52),
        height: isPortrait ? 48 : 52,
      },
      treasuryRailSize: {
        width: 112,
        height: Math.max(28, balanceList.length * 30),
      },
      legacyRibbonStandardSize: { width: isPortrait ? 228 : 264, height: 38 },
      legacyRibbonCompactSize: { width: isPortrait ? 182 : 204, height: 38 },
    })
  );

  useLayoutEffect(() => {
    if (!hasAnyIndicator && !isMacroFishing) return;

    const vw = typeof window !== 'undefined' ? window.innerWidth : viewportSize.width;
    const vh = typeof window !== 'undefined' ? window.innerHeight : viewportSize.height;
    const rootPad = isPortrait ? 6 : 10;

    const fallbackTopLeft: HudRect = {
      left: rootPad,
      top: rootPad,
      right: rootPad + (isPortrait ? 188 : 208),
      bottom: rootPad + 36,
    };
    const topLeftEl = topLeftTriggerRef?.current;
    const measuredTopLeft =
      topLeftEl && topLeftEl.getBoundingClientRect().width > 0
        ? toHudRect(topLeftEl.getBoundingClientRect())
        : fallbackTopLeft;

    const fallbackTopRight: HudRect = {
      left: vw - (isPortrait ? 116 : 148),
      top: rootPad,
      right: vw - rootPad,
      bottom: rootPad + 36,
    };
    const topRightEl = topRightControlsRef?.current;
    const measuredTopRight =
      topRightEl && topRightEl.getBoundingClientRect().width > 0
        ? toHudRect(topRightEl.getBoundingClientRect())
        : fallbackTopRight;

    const dockEl = masteryDockRef.current;
    const dockRect = dockEl ? dockEl.getBoundingClientRect() : null;
    const masteryDockSize: HudSize =
      dockRect && dockRect.width > 0
        ? { width: Math.ceil(dockRect.width), height: Math.ceil(dockRect.height) }
        : {
            width: Math.max(46, masteryList.length * (isPortrait ? 50 : 54)),
            height: isPortrait ? 48 : 52,
          };

    const railEl = treasuryRailRef.current;
    const railRect = railEl ? railEl.getBoundingClientRect() : null;
    const treasuryRailSize: HudSize =
      railRect && railRect.width > 0
        ? { width: Math.ceil(railRect.width), height: Math.ceil(railRect.height) }
        : {
            width: 112,
            height: Math.max(28, balanceList.length * 31),
          };

    const drawerEl = drawerShellRef?.current;
    const drawerRect =
      profileExpanded && drawerEl && drawerEl.getBoundingClientRect().width > 0
        ? toHudRect(drawerEl.getBoundingClientRect())
        : profileExpanded
          ? {
              left: rootPad,
              top: rootPad,
              right: Math.min(vw - rootPad, rootPad + 352),
              bottom: Math.min(vh - 40, 480),
            }
          : null;

    const centerEl = centerObstaclesRef?.current;
    const centerObstacleRects: HudRect[] = [];
    if (centerEl && centerEl.getBoundingClientRect().height > 0) {
      centerObstacleRects.push(toHudRect(centerEl.getBoundingClientRect()));
    }

    const nextLayout = resolveThreeZoneHudLayout({
      viewportWidth: vw,
      viewportHeight: vh,
      rootPad,
      minGap: 8,
      isMacroFishing,
      profileExpanded,
      hasBalanceIndicators: balanceList.length > 0,
      hasLegacyXpIndicator: false,
      hasMasteryIndicators: masteryList.length > 0,
      topLeftTriggerRect: measuredTopLeft,
      topRightControlsRect: measuredTopRight,
      masteryDockSize,
      treasuryRailSize,
      legacyRibbonStandardSize: { width: 220, height: 38 },
      legacyRibbonCompactSize: { width: 180, height: 38 },
      drawerRect,
      centerObstacleRects,
    });

    setLayout((prev) => {
      if (
        prev.masteryDockVisible === nextLayout.masteryDockVisible &&
        prev.treasuryRailVisible === nextLayout.treasuryRailVisible &&
        prev.masteryDockRect.left === nextLayout.masteryDockRect.left &&
        prev.masteryDockRect.top === nextLayout.masteryDockRect.top &&
        prev.treasuryRailRect.right === nextLayout.treasuryRailRect.right &&
        prev.treasuryRailRect.top === nextLayout.treasuryRailRect.top
      ) {
        return prev;
      }
      return nextLayout;
    });
  }, [
    hasAnyIndicator,
    activeSignature,
    balanceList.length,
    masteryList.length,
    isPortrait,
    isMacroFishing,
    profileExpanded,
    zoomOpen,
    worldKind,
    connected,
    viewportSize.width,
    viewportSize.height,
    topLeftTriggerRef,
    topRightControlsRef,
    drawerShellRef,
    centerObstaclesRef,
  ]);

  const anyZoneVisible =
    (layout.masteryDockVisible && masteryList.length > 0) ||
    (layout.treasuryRailVisible && balanceList.length > 0);

  if (!anyZoneVisible) {
    return null;
  }

  return (
    <div
      data-testid="hud-reactive-indicators"
      className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
    >
      {/* ZONE 1: Top-Left Mastery Coin Dock (Directly Beneath Collapsed Profile Button) */}
      {layout.masteryDockVisible && masteryList.length > 0 && (
        <div
          ref={masteryDockRef}
          data-testid="hud-zone-mastery-dock"
          style={{
            left: `${layout.masteryDockRect.left}px`,
            top: `${layout.masteryDockRect.top}px`,
          }}
          className="pointer-events-none fixed flex flex-row items-center gap-2 pb-1"
        >
          {masteryList.map((ind) => (
            <MasteryCoinMedallionButton
              key={ind.kind}
              ind={ind}
              nowMs={nowMs}
              isPortrait={isPortrait}
              onInspectMastery={onInspectMastery}
            />
          ))}
        </div>
      )}

      {/* ZONE 3: Top-Right Treasury Balance Rail (Directly Beneath Top-Right Utility Controls) */}
      {layout.treasuryRailVisible && balanceList.length > 0 && (
        <div
          ref={treasuryRailRef}
          data-testid="hud-zone-balance-rail"
          style={{
            right: `${Math.max(6, viewportSize.width - layout.treasuryRailRect.right)}px`,
            top: `${layout.treasuryRailRect.top}px`,
          }}
          className="pointer-events-none fixed flex flex-col items-end gap-1"
        >
          {balanceList.map((ind) => (
            <TreasuryBalanceChip key={ind.kind} ind={ind} nowMs={nowMs} />
          ))}
        </div>
      )}
    </div>
  );
};
