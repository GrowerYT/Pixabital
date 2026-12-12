import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getItemIconUrl } from '../../game/pixelArt.ts';
import {
  getMinigameDepthCrestDataUrl,
  getMinigameHealthHeartEmblemDataUrl,
  getMinigameLineSpoolEmblemDataUrl,
  getMinigameStaminaEmblemDataUrl,
  getMinigameWaterTrackBgDataUrl,
  getMysteryFishDataUrl,
} from '../../game/fishingArt.ts';
import {
  formatFishingScoreNumber,
  formatFishWeightPrecise,
  getFishSizeBadgeSpec,
  getFishSizeLabel,
  getFishVisualScale,
  type FishSizeTier,
  type FishingMinigameSnapshot,
  type FishingSystemConfig,
} from '../../game/fishing.ts';
import { FisherPointIcon } from '../FisherPointIcon.tsx';
import type { InventorySlot } from '../../game/network.ts';
import { getItemDef, type ItemRarity as Rarity } from '../../game/catalog.ts';
import { openingFrameTick } from '../../game/openingFrameTick.ts';
import {
  ConsoleCornerPlate,
  DazeRotatingReelEmblemSvg,
  FishDizzyEffectSvg,
  FishRarityCrestSvg,
  FishReelerImpactSvg,
  FishSizeEmblemSvg,
  ModalCloseXSvg,
  PhaseBobberCancelSvg,
  PhaseHookStrikeSvg,
  PhaseLandNetSvg,
  SonarCaptureBracketArt,
  StatusTelemetryEmblem,
} from './FishingMinigameArt.tsx';
import { FishingReelerControl } from './FishingReelerControl.tsx';
import { FishingSlideLeverControl } from './FishingSlideLeverControl.tsx';
import {
  formatMinimalBarPercent,
  formatMinimalHealthLeft,
} from './fishingSliderMath.ts';
import type { ReelerPointerSample } from '../../game/fishingReelerMath.ts';

export interface CaughtFishSummary {
  itemId: number;
  name: string;
  weightGrams?: number;
  sizeTier?: FishSizeTier;
  caughtDepth: number;
  gemValue?: number;
  fishingScoreGain?: number;
  isInstantCatch?: boolean;
  morphOrigin?: { x: number; y: number } | null;
}

interface FishingMinigameHudProps {
  snapshot: FishingMinigameSnapshot;
  rodEquipped: boolean;
  inventory: InventorySlot[];
  selectedBaitId: number | null;
  fishingSystem?: FishingSystemConfig;
  isPortrait?: boolean;
  touchEnabled?: boolean;
  onSelectBait: (baitItemId: number) => void;
  onInputLeftChange: (pressed: boolean) => void;
  onInputRightChange: (pressed: boolean) => void;
  onSteerAxisChange?: (axis: number | null) => void;
  onReticlePullTarget?: (normX: number | null) => void;
  onReelerDragBegin?: (sample: Pick<ReelerPointerSample, 'dx' | 'dy' | 'radius'>) => void;
  onReelerPointerSample?: (sample: ReelerPointerSample) => void;
  onReelerDragEnd?: () => void;
  onActionPress: () => void;
  onCancelWaiting: () => void;
  onSubscribeFrame?: (listener: (snap: FishingMinigameSnapshot) => void) => () => void;
  caughtFishSummary?: CaughtFishSummary | null;
  onDismissCaughtFish?: () => void;
}

export const FishingMinigameHud: React.FC<FishingMinigameHudProps> = ({
  snapshot,
  isPortrait = false,
  onInputLeftChange,
  onInputRightChange,
  onSteerAxisChange,
  onReticlePullTarget,
  onReelerDragBegin,
  onReelerPointerSample,
  onReelerDragEnd,
  onActionPress,
  onCancelWaiting,
  onSubscribeFrame,
  caughtFishSummary,
  onDismissCaughtFish,
}) => {
  const {
    phase,
    overlapping,
    fishRunActive,
    fishStaminaRatio,
    staminaRecovering,
    fishHealth,
    fishHealthRatio,
    dazeCycleAccumulatedDamage,
    lineTensionRatio,
    lineTensionDepleting,
    dazeCycleCount,
    reelerPinAngleRad,
    reelerDamagePulseSeq,
    strikeRemainingSec,
    strikeTotalSec,
    effectiveDepth,
  } = snapshot;

  const isActive = phase !== 'IDLE_READY';
  const isDazed = phase === 'DAZE_REELER';
  const showDualBars = phase === 'REELING' || phase === 'DAZE_REELER' || phase === 'LAND_READY';

  // Direct 60fps DOM refs so Mystery Fish, Ice-Sliding Capture Box, Gauges, Minimal Health Left, and Line Tension glide cleanly
  const pullTargetMarkerRef = useRef<HTMLDivElement | null>(null);
  const targetZoneRef = useRef<HTMLDivElement | null>(null);
  const fishIconRef = useRef<HTMLDivElement | null>(null);
  const fishSpriteRef = useRef<HTMLImageElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const progressTrailFillRef = useRef<HTMLDivElement | null>(null);
  const progressPctLabelRef = useRef<HTMLSpanElement | null>(null);
  const fishHpValueLabelRef = useRef<HTMLSpanElement | null>(null);
  const lineTensionFillRef = useRef<HTMLDivElement | null>(null);
  const lineTensionTrailFillRef = useRef<HTMLDivElement | null>(null);
  const lineTensionPctLabelRef = useRef<HTMLSpanElement | null>(null);
  const latestSnapshotRef = useRef(snapshot);
  latestSnapshotRef.current = snapshot;

  const [slipDir, setSlipDir] = useState<-1 | 0 | 1>(0);

  const ghostBarPctRef = useRef<number>(
    Math.max(0, Math.min(100, (isDazed ? fishHealthRatio : fishStaminaRatio) * 100))
  );
  const ghostLineTensionPctRef = useRef<number>(
    Math.max(0, Math.min(100, lineTensionRatio * 100))
  );
  const lastDazeCycleRef = useRef<number>(dazeCycleCount);
  const lastPhaseModeRef = useRef<string>(phase);

  const keyStateRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });

  const applyDualBarPositions = (snap: FishingMinigameSnapshot) => {
    const zwPct = Math.max(8, Math.min(55, snap.targetZoneWidth * 100));
    const zlPct = Math.max(0, Math.min(100 - zwPct, snap.reticlePos * 100 - zwPct / 2));
    const flPct = Math.max(3, Math.min(97, snap.fishPos * 100));
    const snapIsDazed = snap.phase === 'DAZE_REELER';

    const barRatio = snapIsDazed ? snap.fishHealthRatio : snap.fishStaminaRatio;
    const barPct = Math.max(0, Math.min(100, barRatio * 100));
    const tensionPct = Math.max(0, Math.min(100, snap.lineTensionRatio * 100));

    if (
      lastPhaseModeRef.current !== snap.phase ||
      lastDazeCycleRef.current !== snap.dazeCycleCount
    ) {
      lastPhaseModeRef.current = snap.phase;
      lastDazeCycleRef.current = snap.dazeCycleCount;
      ghostBarPctRef.current = barPct;
      ghostLineTensionPctRef.current = tensionPct;
    } else {
      if (barPct >= ghostBarPctRef.current) {
        ghostBarPctRef.current = barPct;
      } else {
        ghostBarPctRef.current += (barPct - ghostBarPctRef.current) * 0.11;
        if (ghostBarPctRef.current - barPct < 0.08) {
          ghostBarPctRef.current = barPct;
        }
      }
    }

    if (tensionPct >= ghostLineTensionPctRef.current) {
      ghostLineTensionPctRef.current = tensionPct;
    } else {
      ghostLineTensionPctRef.current +=
        (tensionPct - ghostLineTensionPctRef.current) * 0.12;
      if (ghostLineTensionPctRef.current - tensionPct < 0.08) {
        ghostLineTensionPctRef.current = tensionPct;
      }
    }

    const nextSlipDir: -1 | 0 | 1 =
      Math.abs(snap.reticleVel) > 0.06 ? (snap.reticleVel > 0 ? 1 : -1) : 0;
    setSlipDir((cur) => (cur === nextSlipDir ? cur : nextSlipDir));

    if (targetZoneRef.current) {
      targetZoneRef.current.style.left = `${zlPct.toFixed(2)}%`;
      targetZoneRef.current.style.width = `${zwPct.toFixed(2)}%`;
    }
    if (pullTargetMarkerRef.current) {
      if (snap.reticlePullNormX !== null && !snapIsDazed) {
        pullTargetMarkerRef.current.style.opacity = '1';
        pullTargetMarkerRef.current.style.left = `${(snap.reticlePullNormX * 100).toFixed(2)}%`;
      } else {
        pullTargetMarkerRef.current.style.opacity = '0';
      }
    }
    if (fishIconRef.current) {
      fishIconRef.current.style.left = `${flPct.toFixed(2)}%`;
    }
    if (fishSpriteRef.current) {
      fishSpriteRef.current.style.transform = `scaleX(${snap.fishFacing})`;
    }
    if (progressFillRef.current) {
      progressFillRef.current.style.width = `${barPct.toFixed(2)}%`;
    }
    if (progressTrailFillRef.current) {
      progressTrailFillRef.current.style.width = `${Math.max(barPct, ghostBarPctRef.current).toFixed(2)}%`;
    }
    if (progressPctLabelRef.current) {
      progressPctLabelRef.current.textContent = formatMinimalBarPercent(barRatio);
    }
    if (fishHpValueLabelRef.current && snapIsDazed) {
      fishHpValueLabelRef.current.textContent = formatMinimalHealthLeft(snap.fishHealth);
    }
    if (lineTensionFillRef.current) {
      lineTensionFillRef.current.style.width = `${tensionPct.toFixed(2)}%`;
    }
    if (lineTensionTrailFillRef.current) {
      lineTensionTrailFillRef.current.style.width = `${Math.max(tensionPct, ghostLineTensionPctRef.current).toFixed(2)}%`;
    }
    if (lineTensionPctLabelRef.current) {
      lineTensionPctLabelRef.current.textContent = formatMinimalBarPercent(snap.lineTensionRatio);
    }
  };

  useLayoutEffect(() => {
    if (!showDualBars) return;
    applyDualBarPositions(latestSnapshotRef.current);
  }, [showDualBars, phase, dazeCycleCount]);

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const showDualBarsRef = useRef(showDualBars);
  showDualBarsRef.current = showDualBars;
  const onInputLeftRef = useRef(onInputLeftChange);
  onInputLeftRef.current = onInputLeftChange;
  const onInputRightRef = useRef(onInputRightChange);
  onInputRightRef.current = onInputRightChange;
  const onSteerAxisRef = useRef(onSteerAxisChange);
  onSteerAxisRef.current = onSteerAxisChange;
  const onReticlePullTargetRef = useRef(onReticlePullTarget);
  onReticlePullTargetRef.current = onReticlePullTarget;
  const onActionPressRef = useRef(onActionPress);
  onActionPressRef.current = onActionPress;

  useEffect(() => {
    if (!showDualBars || !onSubscribeFrame) return;
    return onSubscribeFrame((snap) => {
      if (snap.phase !== 'REELING' && snap.phase !== 'DAZE_REELER' && snap.phase !== 'LAND_READY') return;
      applyDualBarPositions(snap);
    });
  }, [showDualBars, onSubscribeFrame]);

  // Desktop keyboard bindings (A/D or Left/Right steer capture box; Space/Enter hooks/lands)
  useEffect(() => {
    if (!isActive) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (showDualBarsRef.current) {
        if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
          e.preventDefault();
          keyStateRef.current.left = true;
          onInputLeftRef.current(true);
        } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
          e.preventDefault();
          keyStateRef.current.right = true;
          onInputRightRef.current(true);
        }
      }

      if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
        const curPhase = phaseRef.current;
        if (curPhase === 'STRIKE_WINDOW' || curPhase === 'LAND_READY') {
          e.preventDefault();
          onActionPressRef.current();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        keyStateRef.current.left = false;
        onInputLeftRef.current(false);
      } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        keyStateRef.current.right = false;
        onInputRightRef.current(false);
      }
    };

    const handleBlur = () => {
      keyStateRef.current.left = false;
      keyStateRef.current.right = false;
      onInputLeftRef.current(false);
      onInputRightRef.current(false);
      onSteerAxisRef.current?.(null);
      onReticlePullTargetRef.current?.(null);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      keyStateRef.current.left = false;
      keyStateRef.current.right = false;
      onInputLeftRef.current(false);
      onInputRightRef.current(false);
      onSteerAxisRef.current?.(null);
      onReticlePullTargetRef.current?.(null);
    };
  }, [isActive]);

  const onDismissCaughtFishRef = useRef(onDismissCaughtFish);
  onDismissCaughtFishRef.current = onDismissCaughtFish;

  useEffect(() => {
    if (!caughtFishSummary) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        onDismissCaughtFishRef.current?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [caughtFishSummary]);

  if (!isActive && !caughtFishSummary) return null;

  const displayedBarRatio = isDazed ? fishHealthRatio : fishStaminaRatio;
  const displayedBarPctFloat = Math.max(0, Math.min(100, displayedBarRatio * 100));
  const lineTensionPctFloat = Math.max(0, Math.min(100, lineTensionRatio * 100));
  const strikeRatio =
    strikeTotalSec > 0 ? Math.max(0, Math.min(1, strikeRemainingSec / strikeTotalSec)) : 0;

  const mysteryFishUrl = getMysteryFishDataUrl();
  const waterTrackBgUrl = getMinigameWaterTrackBgDataUrl(effectiveDepth);
  const staminaEmblemMode: 'lock' | 'surge' | 'recover' | 'drift' =
    overlapping || phase === 'LAND_READY'
      ? 'lock'
      : fishRunActive
        ? 'surge'
        : staminaRecovering
          ? 'recover'
          : 'drift';
  const primaryEmblemUrl = isDazed
    ? getMinigameHealthHeartEmblemDataUrl(reelerDamagePulseSeq > 0 || (dazeCycleAccumulatedDamage ?? 0) > 0)
    : getMinigameStaminaEmblemDataUrl(staminaEmblemMode);
  const lineSpoolMode: 'ok' | 'taut' | 'safe' = isDazed
    ? 'safe'
    : lineTensionDepleting || lineTensionRatio <= 0.35
      ? 'taut'
      : 'ok';
  const lineSpoolEmblemUrl = getMinigameLineSpoolEmblemDataUrl(lineSpoolMode);
  const depthCrestUrl = getMinigameDepthCrestDataUrl(effectiveDepth);

  const consoleTone: 'emerald' | 'amber' | 'cyan' | 'purple' | 'gold' = isDazed
    ? 'gold'
    : phase === 'LAND_READY'
      ? 'emerald'
      : fishRunActive
        ? 'amber'
        : overlapping
          ? 'emerald'
          : 'cyan';

  const seaGlassModeClass = isDazed
    ? 'fishing-seaglass-frame--daze'
    : phase === 'LAND_READY'
      ? 'fishing-seaglass-frame--land'
      : fishRunActive
        ? 'fishing-seaglass-frame--surge'
        : overlapping
          ? 'fishing-seaglass-frame--locked'
          : lineTensionDepleting
            ? 'fishing-seaglass-frame--strain'
            : '';

  const statusMode: 'land' | 'surge' | 'locked' | 'drifting' | 'dazed' = isDazed
    ? 'dazed'
    : phase === 'LAND_READY'
      ? 'land'
      : fishRunActive
        ? 'surge'
        : overlapping
          ? 'locked'
          : 'drifting';

  const lineTensionColorClass = isDazed
    ? 'bg-gradient-to-r from-[#0284c7] via-[#38bdf8] to-[#a5f3fc]'
    : lineTensionRatio <= 0.25
      ? 'bg-gradient-to-r from-[#be123c] via-[#f43f5e] to-[#fda4af] animate-pulse'
      : lineTensionRatio <= 0.55
        ? 'bg-gradient-to-r from-[#d97706] via-[#fbbf24] to-[#fef08a]'
        : 'bg-gradient-to-r from-[#0891b2] via-[#22d3ee] to-[#a5f3fc]';

  const consoleTopClass = isPortrait
    ? 'top-[calc(10px+env(safe-area-inset-top))]'
    : 'top-[calc(8px+env(safe-area-inset-top))]';

  const isCaughtLiveFish = Boolean(
    caughtFishSummary &&
      !caughtFishSummary.isInstantCatch &&
      typeof caughtFishSummary.weightGrams === 'number' &&
      caughtFishSummary.weightGrams > 0
  );
  const caughtFishSpriteScale = isCaughtLiveFish
    ? getFishVisualScale(caughtFishSummary?.sizeTier)
    : 0.88;
  const caughtSizeBadge = getFishSizeBadgeSpec(caughtFishSummary?.sizeTier);
  const caughtSizeLabel = getFishSizeLabel(caughtFishSummary?.sizeTier);
  const caughtPreciseWeight = isCaughtLiveFish
    ? formatFishWeightPrecise(caughtFishSummary?.weightGrams)
    : null;
  const caughtRarity: Rarity =
    (caughtFishSummary ? getItemDef(caughtFishSummary.itemId)?.rarity : undefined) ?? 'common';

  const rarityThemes: Record<
    Rarity,
    {
      label: string;
      cornerTone: 'slate' | 'emerald' | 'cyan' | 'purple' | 'gold';
      cardClass: string;
      kickerTextClass: string;
      nameTextClass: string;
      showcaseClass: string;
      auraGlow: string;
      rippleColor: string;
      shimmerColor: string;
      collectBtnClass: string;
    }
  > = {
    common: {
      label: 'Common Catch',
      cornerTone: 'slate',
      cardClass:
        'border-[#94a3b8]/60 bg-[linear-gradient(160deg,rgba(24,44,68,0.92)_0%,rgba(10,22,38,0.95)_52%,rgba(5,12,24,0.97)_100%)] shadow-[0_24px_60px_rgba(2,8,20,0.9),0_0_32px_rgba(148,163,184,0.22),inset_0_1px_0_rgba(226,232,240,0.42)]',
      kickerTextClass: 'text-[#cbd5e1]',
      nameTextClass: 'text-[#f8fafc]',
      showcaseClass:
        'border-[#cbd5e1]/55 shadow-[0_0_24px_rgba(148,163,184,0.24),inset_0_2px_12px_rgba(2,8,20,0.72)]',
      auraGlow: 'rgba(148, 163, 184, 0.34)',
      rippleColor: 'rgba(203, 213, 225, 0.65)',
      shimmerColor: 'rgba(241, 245, 249, 0.24)',
      collectBtnClass:
        'border-[#cbd5e1]/70 bg-gradient-to-b from-[#475569] via-[#334155] to-[#1e293b] shadow-[0_6px_18px_rgba(30,41,59,0.52)]',
    },
    uncommon: {
      label: 'Uncommon Catch',
      cornerTone: 'emerald',
      cardClass:
        'border-[#34d399]/70 bg-[linear-gradient(160deg,rgba(12,62,60,0.92)_0%,rgba(6,34,36,0.95)_52%,rgba(3,16,20,0.97)_100%)] shadow-[0_24px_60px_rgba(2,14,16,0.92),0_0_36px_rgba(52,211,153,0.3),inset_0_1px_0_rgba(167,243,208,0.48)]',
      kickerTextClass: 'text-[#6ee7b7]',
      nameTextClass: 'text-[#ecfdf5]',
      showcaseClass:
        'border-[#5eead4]/65 shadow-[0_0_28px_rgba(45,212,191,0.34),inset_0_2px_12px_rgba(2,14,16,0.72)]',
      auraGlow: 'rgba(52, 211, 153, 0.42)',
      rippleColor: 'rgba(94, 234, 212, 0.72)',
      shimmerColor: 'rgba(167, 243, 208, 0.3)',
      collectBtnClass:
        'border-[#6ee7b7]/80 bg-gradient-to-b from-[#14b8a6] via-[#0d9488] to-[#0f766e] shadow-[0_6px_18px_rgba(13,148,136,0.52)]',
    },
    rare: {
      label: 'Rare Catch',
      cornerTone: 'cyan',
      cardClass:
        'border-[#38bdf8]/78 bg-[linear-gradient(160deg,rgba(12,56,92,0.92)_0%,rgba(6,28,56,0.95)_52%,rgba(3,14,32,0.97)_100%)] shadow-[0_24px_60px_rgba(2,12,26,0.92),0_0_40px_rgba(56,189,248,0.36),inset_0_1px_0_rgba(186,230,253,0.52)]',
      kickerTextClass: 'text-[#7dd3fc]',
      nameTextClass: 'text-[#f0f9ff]',
      showcaseClass:
        'border-[#67e8f9]/75 shadow-[0_0_30px_rgba(56,189,248,0.4),inset_0_2px_12px_rgba(2,12,26,0.74)]',
      auraGlow: 'rgba(56, 189, 248, 0.48)',
      rippleColor: 'rgba(103, 232, 249, 0.8)',
      shimmerColor: 'rgba(186, 230, 253, 0.36)',
      collectBtnClass:
        'border-[#7dd3fc]/85 bg-gradient-to-b from-[#0ea5e9] via-[#0284c7] to-[#0369a1] shadow-[0_6px_20px_rgba(14,165,233,0.52)]',
    },
    epic: {
      label: 'Epic Catch',
      cornerTone: 'purple',
      cardClass:
        'border-[#c084fc]/82 bg-[linear-gradient(160deg,rgba(56,22,94,0.92)_0%,rgba(28,12,56,0.95)_52%,rgba(12,6,28,0.97)_100%)] shadow-[0_24px_62px_rgba(10,4,24,0.94),0_0_44px_rgba(192,132,252,0.42),inset_0_1px_0_rgba(233,213,255,0.52)]',
      kickerTextClass: 'text-[#e9d5ff]',
      nameTextClass: 'text-[#faf5ff]',
      showcaseClass:
        'border-[#d8b4fe]/80 shadow-[0_0_32px_rgba(192,132,252,0.45),inset_0_2px_12px_rgba(12,4,26,0.74)]',
      auraGlow: 'rgba(192, 132, 252, 0.52)',
      rippleColor: 'rgba(216, 180, 254, 0.82)',
      shimmerColor: 'rgba(243, 232, 255, 0.4)',
      collectBtnClass:
        'border-[#e9d5ff]/85 bg-gradient-to-b from-[#a855f7] via-[#9333ea] to-[#7e22ce] shadow-[0_6px_22px_rgba(147,51,234,0.54)]',
    },
    legendary: {
      label: 'Legendary Catch',
      cornerTone: 'gold',
      cardClass:
        'border-[#fbbf24]/88 bg-[linear-gradient(160deg,rgba(78,40,12,0.93)_0%,rgba(42,20,10,0.96)_52%,rgba(18,8,6,0.98)_100%)] shadow-[0_24px_64px_rgba(16,6,2,0.94),0_0_48px_rgba(251,191,36,0.46),inset_0_1px_0_rgba(254,240,138,0.58)]',
      kickerTextClass: 'text-[#fef08a]',
      nameTextClass: 'text-[#fffbeb]',
      showcaseClass:
        'border-[#fde047]/85 shadow-[0_0_36px_rgba(250,204,21,0.48),inset_0_2px_12px_rgba(18,8,2,0.74)]',
      auraGlow: 'rgba(251, 191, 36, 0.56)',
      rippleColor: 'rgba(254, 240, 138, 0.88)',
      shimmerColor: 'rgba(254, 249, 195, 0.45)',
      collectBtnClass:
        'border-[#fef08a]/90 bg-gradient-to-b from-[#f59e0b] via-[#d97706] to-[#b45309] shadow-[0_6px_22px_rgba(217,119,6,0.56)]',
    },
  };
  const activeRarityTheme = rarityThemes[caughtRarity] ?? rarityThemes.common;

  let morphDxPx = 0;
  let morphDyPx = 36;
  if (caughtFishSummary?.morphOrigin && typeof window !== 'undefined') {
    const rawDx = caughtFishSummary.morphOrigin.x - window.innerWidth * 0.5;
    const rawDy = caughtFishSummary.morphOrigin.y - window.innerHeight * 0.5;
    const maxDx = Math.max(120, window.innerWidth * 0.42);
    const maxDy = Math.max(120, window.innerHeight * 0.42);
    morphDxPx = Math.round(Math.max(-maxDx, Math.min(maxDx, rawDx)));
    morphDyPx = Math.round(Math.max(-maxDy, Math.min(maxDy, rawDy)));
  }

  // Pure Visual Display Tracking Channel (separated from lower Mechanical Slide Lever — zero thumb occlusion)
  const renderTrackingChannel = (compactDazeMode: boolean) => (
    <div
      data-testid="fishing-tracking-bar"
      data-display-only="true"
      className={`relative ${
        compactDazeMode ? 'h-10 sm:h-11' : 'h-[58px] sm:h-[66px]'
      } w-full rounded-[10px] overflow-hidden border transition-colors duration-150 pointer-events-none ${
        compactDazeMode
          ? 'border-[#f472b6]/70 shadow-[inset_0_0_16px_rgba(190,24,93,0.42)]'
          : fishRunActive
            ? 'border-[#fbbf24]/80 shadow-[inset_0_0_16px_rgba(245,158,11,0.34)]'
            : overlapping
              ? 'border-[#34d399]/80 shadow-[inset_0_0_18px_rgba(52,211,153,0.38)]'
              : lineTensionDepleting
                ? 'border-[#fb7185]/75 shadow-[inset_0_0_14px_rgba(244,63,94,0.3)]'
                : 'border-[#67e8f9]/55 shadow-[inset_0_0_14px_rgba(6,182,212,0.28)]'
      }`}
      style={{
        backgroundImage: waterTrackBgUrl ? `url(${waterTrackBgUrl})` : undefined,
        backgroundSize: '100% 100%',
        imageRendering: 'pixelated',
      }}
    >
      {/* Translucent Abyssal Sea-Glass Caustic Shimmer Overlay */}
      <div className="fishing-seaglass-caustics absolute inset-0 opacity-75 pointer-events-none" />
      <div className="absolute inset-x-0 top-0 h-2.5 bg-gradient-to-b from-[#cffafe]/20 to-transparent pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-3 bg-gradient-to-t from-[#020b18]/65 to-transparent pointer-events-none" />

      {/* Subtle Bioluminescent Horizon Filament */}
      <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 h-px bg-gradient-to-r from-transparent via-[#a5f3fc]/30 to-transparent pointer-events-none" />

      {/* Synced Pull Target Beam driven by Separated Slide Lever below */}
      {!compactDazeMode && (
        <div
          ref={pullTargetMarkerRef}
          aria-hidden="true"
          className="absolute inset-y-1 -translate-x-1/2 w-[2px] pointer-events-none transition-opacity duration-75"
          style={{
            opacity: 0,
            left: '50%',
            background: 'linear-gradient(180deg, #fef08a 0%, rgba(254,240,138,0.4) 50%, #fef08a 100%)',
            boxShadow: '0 0 8px rgba(254,240,138,0.75)',
          }}
        >
          <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-2 h-1.5 rounded-full bg-[#fef08a]" />
          <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-2 h-1.5 rounded-full bg-[#fef08a]" />
        </div>
      )}

      {/* Luminous Sea-Glass Ice-Sliding Capture Field (smoothly hides during Daze / Reeler) */}
      <div
        ref={targetZoneRef}
        data-testid="fishing-target-zone"
        aria-hidden={compactDazeMode}
        className={`absolute top-1 bottom-1 rounded-[7px] transition-[opacity,transform,background-color] duration-150 ${
          compactDazeMode
            ? 'opacity-0 scale-y-75 pointer-events-none'
            : overlapping
              ? 'opacity-100 scale-y-100 bg-[#34d399]/30 shadow-[0_0_16px_rgba(52,211,153,0.38),inset_0_0_12px_rgba(167,243,208,0.38)]'
              : fishRunActive
                ? 'opacity-100 scale-y-100 bg-[#fbbf24]/24 shadow-[0_0_14px_rgba(251,191,36,0.3)]'
                : 'opacity-100 scale-y-100 bg-[#22d3ee]/20 shadow-[0_0_12px_rgba(34,211,238,0.25)]'
        }`}
        style={{
          willChange: 'left, width, opacity, transform',
        }}
      >
        <SonarCaptureBracketArt
          overlapping={overlapping}
          surgeActive={fishRunActive}
          slipDir={compactDazeMode ? 0 : slipDir}
        />
      </div>

      {/* Mystery Fish Sprite with Bioluminescent Aura & Gentle Swim Buoyancy */}
      <div
        ref={fishIconRef}
        data-testid="fishing-fish-icon"
        data-mystery-fish="true"
        data-dazed={compactDazeMode ? 'true' : 'false'}
        className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 ${
          compactDazeMode ? 'w-9 h-9 sm:w-10 sm:h-10' : 'w-11 h-11 sm:w-12 sm:h-12'
        } flex items-center justify-center pointer-events-none`}
        style={{
          willChange: 'left',
        }}
      >
        <span
          aria-hidden="true"
          className={`absolute inset-1 rounded-full transition-colors duration-150 ${
            compactDazeMode
              ? 'bg-[#f472b6]/30 shadow-[0_0_14px_rgba(244,114,182,0.65)]'
              : fishRunActive
                ? 'bg-[#fbbf24]/28 shadow-[0_0_14px_rgba(251,191,36,0.6)]'
                : overlapping
                  ? 'bg-[#34d399]/28 shadow-[0_0_14px_rgba(52,211,153,0.6)]'
                  : 'bg-[#38bdf8]/22 shadow-[0_0_12px_rgba(56,189,248,0.45)]'
          }`}
        />
        {compactDazeMode && (
          <div
            data-testid="fishing-dizzy-effect"
            className="absolute -top-1.5 left-1/2 z-20 pointer-events-none"
          >
            <FishDizzyEffectSvg />
          </div>
        )}
        {compactDazeMode && reelerDamagePulseSeq > 0 && (
          <div
            key={`impact-${dazeCycleCount}-${reelerDamagePulseSeq}`}
            data-testid="fishing-reeler-impact"
            className="absolute top-1/2 left-1/2 z-20 pointer-events-none"
          >
            <FishReelerImpactSvg />
          </div>
        )}
        <div className={compactDazeMode ? '' : 'fishing-fish-swim-bob'}>
          <img
            ref={fishSpriteRef}
            src={mysteryFishUrl}
            alt="Unidentified Mystery Fish"
            className={`${
              compactDazeMode ? 'w-8 h-8 sm:w-9 sm:h-9' : 'w-10 h-10 sm:w-11 sm:h-11'
            } object-contain drop-shadow-[0_2px_6px_rgba(2,10,24,0.92)] ${
              compactDazeMode ? 'brightness-115 saturate-130' : ''
            }`}
            style={{
              imageRendering: 'pixelated',
            }}
          />
        </div>
      </div>
    </div>
  );

  return (
    <div
      data-testid="fishing-minigame-hud"
      data-phase={phase}
      className="fixed inset-0 z-30 pointer-events-none select-none"
    >
      {/* TIER 1: ABYSSAL SEA-GLASS UPPER VISUAL DISPLAY ZONE (MINIMALIZED STATS + SEPARATED DISPLAY TRACKING BAR) */}
      {showDualBars && (
        <div
          data-testid="fishing-dual-bars"
          data-screen-mode={isDazed ? 'daze-reeler' : 'active-tracking'}
          className={`fixed ${consoleTopClass} left-1/2 -translate-x-1/2 w-[min(94vw,540px)] flex flex-col gap-2 px-3.5 py-2.5 sm:px-4 sm:py-3 fishing-seaglass-frame ${seaGlassModeClass}`}
        >
          {/* Ambient Drifting Caustics & Organic Sea-Glass Filigree */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden opacity-45"
          >
            <div className="fishing-seaglass-caustics absolute inset-0" />
          </div>
          <ConsoleCornerPlate corner="tl" tone={consoleTone} className="absolute top-1 left-1" />
          <ConsoleCornerPlate corner="tr" tone={consoleTone} className="absolute top-1 right-1" />
          <ConsoleCornerPlate corner="bl" tone={consoleTone} className="absolute bottom-1 left-1" />
          <ConsoleCornerPlate corner="br" tone={consoleTone} className="absolute bottom-1 right-1" />

          {/* Row 1: Primary Visual Liquid Vessel (Stamina -> Health) with Minimalized % & Logical Health-Left */}
          <div className="relative z-10 flex items-center gap-2.5">
            <div
              data-testid="fishing-bar-mode-label"
              aria-label={isDazed ? 'Fish Health' : 'Fish Stamina'}
              title={isDazed ? 'Fish Vitality' : 'Fish Stamina'}
              className={`relative w-9 h-9 shrink-0 rounded-[10px] flex items-center justify-center bg-[#041326]/90 border ${
                isDazed
                  ? 'border-[#f472b6]/80 shadow-[0_0_12px_rgba(244,114,182,0.4)]'
                  : overlapping
                    ? 'border-[#34d399]/80 shadow-[0_0_12px_rgba(52,211,153,0.4)]'
                    : fishRunActive
                      ? 'border-[#fbbf24]/80 shadow-[0_0_10px_rgba(251,191,36,0.35)]'
                      : 'border-[#67e8f9]/65 shadow-[0_0_10px_rgba(56,189,248,0.28)]'
              }`}
            >
              {primaryEmblemUrl && (
                <img
                  src={primaryEmblemUrl}
                  alt={isDazed ? 'Fish Health' : 'Fish Stamina'}
                  className="w-7 h-7 object-contain pixelated"
                />
              )}
              <span className="sr-only">{isDazed ? 'Fish Health' : 'Fish Stamina'}</span>
            </div>

            {/* Center Luminous Sea-Glass Liquid Vessel */}
            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <div
                data-testid="fishing-progress-bar"
                data-bar-mode={isDazed ? 'health' : 'stamina'}
                className={`relative h-[22px] sm:h-6 w-full fishing-seaglass-vessel border overflow-hidden ${
                  isDazed
                    ? 'border-[#f472b6]/80'
                    : staminaRecovering
                      ? 'border-[#fb923c]/80'
                      : overlapping
                        ? 'border-[#5eead4]/85'
                        : 'border-[#67e8f9]/65'
                }`}
              >
                <div
                  ref={progressTrailFillRef}
                  data-testid="fishing-progress-trail"
                  className={`absolute inset-y-0 left-0 rounded-full pointer-events-none ${
                    isDazed
                      ? 'bg-gradient-to-r from-[#fbcfe8]/50 via-[#fef08a]/78 to-[#ffffff]/90'
                      : 'bg-gradient-to-r from-[#a5f3fc]/45 via-[#e0f2fe]/75 to-[#ffffff]/85'
                  }`}
                  style={{
                    width: `${displayedBarPctFloat.toFixed(2)}%`,
                    willChange: 'width',
                  }}
                />

                <div
                  key={isDazed ? `hp-pulse-${reelerDamagePulseSeq}` : 'stamina-fill'}
                  ref={progressFillRef}
                  className={`relative h-full rounded-full overflow-hidden ${
                    isDazed
                      ? `bg-gradient-to-r from-[#9d174d] via-[#ec4899] to-[#fda4af] ${
                          reelerDamagePulseSeq > 0 ? 'fishing-health-pulse' : ''
                        }`
                      : overlapping
                        ? 'bg-gradient-to-r from-[#0d9488] via-[#2dd4bf] to-[#a7f3d0]'
                        : staminaRecovering
                          ? 'bg-gradient-to-r from-[#c2410c] via-[#f97316] to-[#fed7aa]'
                          : 'bg-gradient-to-r from-[#0284c7] via-[#22d3ee] to-[#a5f3fc]'
                  }`}
                  style={{
                    width: `${displayedBarPctFloat.toFixed(2)}%`,
                    willChange: 'width',
                  }}
                >
                  <span className="pointer-events-none absolute inset-0 fishing-stamina-segments" />
                  <span className="pointer-events-none absolute inset-0 fishing-gauge-bubbles" />
                  <span className="pointer-events-none absolute right-0 inset-y-0 w-2.5 fishing-gauge-meniscus" />
                </div>

                {/* Specular Glass Highlight & Subtle Minimalized In-Bar Readouts */}
                <div className="pointer-events-none absolute inset-x-2 top-0.5 h-[3px] rounded-full bg-gradient-to-b from-white/40 to-transparent" />

                <div className="pointer-events-none absolute inset-0 px-2.5 flex items-center justify-between gap-2">
                  {/* Left: Minimalized Remaining Health Value ("Left") during Daze only */}
                  {isDazed ? (
                    <span className="inline-flex items-baseline gap-1 [text-shadow:0_1px_3px_rgba(2,8,20,0.98),0_0_6px_rgba(2,8,20,0.85)]">
                      <span
                        ref={fishHpValueLabelRef}
                        data-testid="fishing-health-hp-value"
                        className="font-mono-num tabular-nums text-[11px] font-extrabold text-[#fff1f2]"
                      >
                        {formatMinimalHealthLeft(fishHealth)}
                      </span>
                      <span className="text-[9px] font-semibold tracking-wider text-[#fbcfe8]/90 uppercase">
                        Left
                      </span>
                    </span>
                  ) : (
                    <span aria-hidden="true" />
                  )}

                  {/* Right: Minimalized Percentage + subtle Daze spin cue */}
                  <span className="inline-flex items-center gap-1.5 [text-shadow:0_1px_3px_rgba(2,8,20,0.98),0_0_6px_rgba(2,8,20,0.85)]">
                    {isDazed && (
                      <span
                        data-testid="fishing-daze-prompt"
                        aria-label="Fish Tired - Spin Reel Counterclockwise"
                        title="Spin Reel Counterclockwise"
                        className="inline-flex items-center justify-center"
                      >
                        <DazeRotatingReelEmblemSvg />
                      </span>
                    )}
                    <span
                      ref={progressPctLabelRef}
                      data-testid="fishing-bar-pct"
                      className={`font-mono-num tabular-nums text-[11px] font-extrabold ${
                        isDazed ? 'text-[#ffe4e6]' : 'text-[#ecfeff]'
                      }`}
                    >
                      {formatMinimalBarPercent(displayedBarRatio)}
                    </span>
                  </span>
                </div>
              </div>

              {/* Row 2: Slim Bioluminescent Braided Line Filament + Minimalized % */}
              <div
                className={`flex items-center gap-2 ${
                  !isDazed && lineTensionDepleting ? 'fishing-line-strain-vibrate' : ''
                }`}
              >
                <div
                  aria-label="Braided Fishing Line Spool"
                  className={`relative w-5 h-5 shrink-0 rounded-[6px] flex items-center justify-center bg-[#041428]/90 border ${
                    !isDazed && lineTensionDepleting
                      ? 'border-[#fb7185]/90 fishing-spool-unspooling'
                      : isDazed
                        ? 'border-[#67e8f9]/75'
                        : 'border-[#38bdf8]/60'
                  }`}
                >
                  {lineSpoolEmblemUrl && (
                    <img
                      src={lineSpoolEmblemUrl}
                      alt=""
                      aria-hidden="true"
                      className="w-4 h-4 object-contain pixelated"
                    />
                  )}
                </div>

                <div
                  data-testid="fishing-line-tension-track"
                  aria-label="Player Line Health"
                  className="relative flex-1 h-2.5 fishing-seaglass-vessel border border-[#67e8f9]/35 overflow-hidden"
                >
                  <div
                    ref={lineTensionTrailFillRef}
                    className="absolute inset-y-0 left-0 rounded-full bg-[#fda4af]/55 pointer-events-none"
                    style={{
                      width: `${lineTensionPctFloat.toFixed(2)}%`,
                      willChange: 'width',
                    }}
                  />
                  <div
                    ref={lineTensionFillRef}
                    data-testid="fishing-line-tension-filament"
                    className={`relative h-full rounded-full ${lineTensionColorClass}`}
                    style={{
                      width: `${lineTensionPctFloat.toFixed(2)}%`,
                      willChange: 'width',
                    }}
                  >
                    <span className="pointer-events-none absolute inset-0 fishing-braided-fiber" />
                    <span className="absolute right-0 inset-y-0 w-1 bg-white/95" />
                  </div>
                </div>

                <span
                  ref={lineTensionPctLabelRef}
                  data-testid="fishing-line-tension-pct"
                  className={`font-mono-num tabular-nums text-[10px] font-bold shrink-0 min-w-[30px] text-right ${
                    isDazed
                      ? 'text-[#a5f3fc]'
                      : lineTensionRatio <= 0.25
                        ? 'text-[#fda4af]'
                        : lineTensionRatio <= 0.55
                          ? 'text-[#fde68a]'
                          : 'text-[#cffafe]/90'
                  }`}
                >
                  {formatMinimalBarPercent(lineTensionRatio)}
                </span>
              </div>
            </div>

            {/* Right Bathymetric Depth Jewel Socket */}
            <div
              aria-label={`Water Depth Tier ${effectiveDepth}`}
              title={`Depth Tier ${effectiveDepth}`}
              className="relative w-9 h-9 shrink-0 rounded-[10px] flex items-center justify-center bg-[#041326]/90 border border-[#67e8f9]/45"
            >
              {depthCrestUrl && (
                <img
                  src={depthCrestUrl}
                  alt={`Depth ${effectiveDepth}`}
                  className="w-7 h-7 object-contain pixelated"
                />
              )}
              <span className="absolute -top-1 -right-1 rounded-full bg-[#041326] border border-[#67e8f9]/65 p-0.5">
                <StatusTelemetryEmblem mode={statusMode} />
              </span>
            </div>
          </div>

          {/* Row 3: Separated Visual Tracking Bar (Display Only — Stays anchored here across REELING & DAZE_REELER) */}
          <div className="relative z-10 w-full">{renderTrackingChannel(isDazed)}</div>
        </div>
      )}

      {/* TIER 2A: LOWER UNIFIED INTERACTION ZONE — SEPARATED MECHANICAL SLIDE LEVER (1A) DURING REELING */}
      {showDualBars && !isDazed && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="fixed bottom-[calc(20px+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 pointer-events-auto flex items-center justify-center"
        >
          <FishingSlideLeverControl
            snapshot={snapshot}
            overlapping={overlapping}
            surgeActive={fishRunActive}
            lineTensionDepleting={lineTensionDepleting}
            onPullTargetChange={onReticlePullTarget}
            onSubscribeFrame={onSubscribeFrame}
          />
        </div>
      )}

      {/* TIER 2B: LOWER UNIFIED INTERACTION ZONE — MECHANICAL REELER DURING DAZE / REELER */}
      {isDazed && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="fixed bottom-[calc(20px+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 pointer-events-auto flex items-center justify-center"
        >
          <FishingReelerControl
            initialAngleRad={reelerPinAngleRad}
            dazeCycleCount={dazeCycleCount}
            onDragBegin={onReelerDragBegin}
            onPointerSample={(sample) => onReelerPointerSample?.(sample)}
            onDragEnd={onReelerDragEnd}
            onSubscribeFrame={onSubscribeFrame}
          />
        </div>
      )}

      {/* TIER 2C: CONTEXTUAL ACTION BUTTONS (WAITING · STRIKE_WINDOW · LAND_READY) */}
      {(phase === 'WAITING' || phase === 'STRIKE_WINDOW') && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="fixed bottom-[calc(20px+env(safe-area-inset-bottom))] right-3 sm:right-6 pointer-events-auto flex items-end justify-end"
        >
          {phase === 'WAITING' && (
            <button
              type="button"
              data-testid="fishing-action-btn"
              onPointerDown={(e) => {
                e.stopPropagation();
                openingFrameTick();
              }}
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                openingFrameTick();
                onCancelWaiting();
              }}
              className="relative min-w-[108px] h-[66px] sm:min-w-[120px] sm:h-[72px] px-4 fishing-seaglass-frame hover:brightness-110 active:scale-95 text-[#ecfeff] flex flex-col items-center justify-center gap-0.5 cursor-pointer touch-none transition-transform"
            >
              <ConsoleCornerPlate corner="tl" tone="cyan" className="absolute top-1 left-1 scale-75" />
              <ConsoleCornerPlate corner="tr" tone="cyan" className="absolute top-1 right-1 scale-75" />
              <div className="flex items-center gap-1.5">
                <PhaseBobberCancelSvg />
                {depthCrestUrl && (
                  <img
                    src={depthCrestUrl}
                    alt={`Depth Tier ${effectiveDepth}`}
                    className="w-6 h-6 object-contain pixelated"
                  />
                )}
              </div>
              <span className="text-xs font-pixel uppercase tracking-wide whitespace-nowrap">
                Reel In
              </span>
            </button>
          )}

          {phase === 'STRIKE_WINDOW' && (
            <button
              type="button"
              data-testid="fishing-action-btn"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                openingFrameTick();
                onActionPress();
              }}
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
              }}
              className="relative min-w-[120px] h-[72px] sm:min-w-[132px] sm:h-[78px] px-4 fishing-seaglass-frame fishing-seaglass-frame--land hover:brightness-110 active:scale-95 text-[#ffffff] flex flex-col items-center justify-center gap-0.5 cursor-pointer touch-none transition-transform overflow-hidden"
            >
              <ConsoleCornerPlate corner="tl" tone="emerald" className="absolute top-1 left-1 scale-75" />
              <ConsoleCornerPlate corner="tr" tone="emerald" className="absolute top-1 right-1 scale-75" />
              <PhaseHookStrikeSvg />
              <span className="text-sm font-pixel font-extrabold uppercase tracking-wider whitespace-nowrap">
                HOOK!
              </span>
              <div className="absolute inset-x-3 bottom-1.5 h-1.5 rounded-full bg-[#041f1c] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#5eead4] to-[#fef08a]"
                  style={{ width: `${Math.round(strikeRatio * 100)}%` }}
                />
              </div>
            </button>
          )}
        </div>
      )}

      {phase === 'LAND_READY' && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="fixed bottom-[calc(108px+env(safe-area-inset-bottom))] sm:bottom-[calc(118px+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 pointer-events-auto flex items-center justify-center"
        >
          <button
            type="button"
            data-testid="fishing-action-btn"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              openingFrameTick();
              onActionPress();
            }}
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
            }}
            className="relative min-w-[136px] h-[56px] sm:min-w-[148px] sm:h-[62px] px-5 fishing-seaglass-frame fishing-seaglass-frame--land hover:brightness-110 active:scale-95 text-[#ffffff] flex items-center justify-center gap-2 cursor-pointer touch-none transition-transform"
          >
            <ConsoleCornerPlate corner="tl" tone="emerald" className="absolute top-1 left-1 scale-75" />
            <ConsoleCornerPlate corner="tr" tone="emerald" className="absolute top-1 right-1 scale-75" />
            <PhaseLandNetSvg />
            <span className="text-sm font-pixel font-extrabold uppercase tracking-wider whitespace-nowrap">
              LAND!
            </span>
          </button>
        </div>
      )}

      {/* TIER 3: RESTYLED ANIMATED ABYSSAL SEA-GLASS CATCH SHOWCASE */}
      {caughtFishSummary && (
        <div
          data-testid="fishing-catch-modal"
          data-rarity={caughtRarity}
          role="dialog"
          aria-modal="true"
          aria-label="Successful Catch"
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#020a16]/76 p-4 pointer-events-auto hud-backdrop-enter"
          onClick={(e) => {
            e.stopPropagation();
            openingFrameTick();
            onDismissCaughtFish?.();
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`fish-catch-card-morph relative w-full max-w-[288px] rounded-[18px] border-[1.5px] px-5 pt-4 pb-4 text-[#ecfeff] flex flex-col items-center gap-3 overflow-hidden ${activeRarityTheme.cardClass}`}
            style={
              {
                '--morph-dx': `${morphDxPx}px`,
                '--morph-dy': `${morphDyPx}px`,
              } as React.CSSProperties
            }
          >
            {/* Ambient Drifting Sea-Glass Caustics */}
            <div
              aria-hidden="true"
              className="fishing-seaglass-caustics pointer-events-none absolute inset-0 opacity-65"
            />

            {/* Periodic Diagonal Bioluminescent Light / Foil Sweep */}
            <div
              aria-hidden="true"
              className="fish-catch-shimmer-sweep pointer-events-none absolute -inset-y-8 left-0 w-24"
              style={{
                background: `linear-gradient(90deg, transparent 0%, ${activeRarityTheme.shimmerColor} 50%, transparent 100%)`,
              }}
            />

            {/* Organic Sea-Glass Filigree Corners */}
            <ConsoleCornerPlate corner="tl" tone={activeRarityTheme.cornerTone} className="absolute top-1.5 left-1.5" />
            <ConsoleCornerPlate corner="tr" tone={activeRarityTheme.cornerTone} className="absolute top-1.5 right-1.5" />
            <ConsoleCornerPlate corner="bl" tone={activeRarityTheme.cornerTone} className="absolute bottom-1.5 left-1.5" />
            <ConsoleCornerPlate corner="br" tone={activeRarityTheme.cornerTone} className="absolute bottom-1.5 right-1.5" />

            <button
              type="button"
              aria-label="Close Catch Window"
              onClick={(e) => {
                e.stopPropagation();
                openingFrameTick();
                onDismissCaughtFish?.();
              }}
              className="absolute top-3 right-3 z-20 w-7 h-7 rounded-full border border-white/25 bg-[#041426]/75 hover:bg-white/15 hover:border-white/50 active:scale-95 flex items-center justify-center cursor-pointer transition-all"
            >
              <ModalCloseXSvg />
            </button>

            {/* Stagger 1: Clean Unboxed Rarity Kicker & Fish Name */}
            <div className="fish-catch-stagger-1 relative z-10 flex flex-col items-center gap-1 w-full px-7 pt-0.5">
              <div
                data-testid="fishing-catch-rarity-pill"
                className="inline-flex items-center gap-1.5"
              >
                <FishRarityCrestSvg rarity={caughtRarity} />
                <span
                  className={`text-[10px] font-bold uppercase tracking-[0.16em] leading-none ${activeRarityTheme.kickerTextClass}`}
                >
                  {activeRarityTheme.label}
                </span>
              </div>

              <h3
                data-testid="fishing-catch-name"
                className={`w-full text-center text-[17px] font-extrabold leading-tight tracking-tight truncate drop-shadow-[0_2px_6px_rgba(2,8,20,0.85)] ${activeRarityTheme.nameTextClass}`}
                title={caughtFishSummary.name}
              >
                {caughtFishSummary.name}
              </h3>
            </div>

            {/* Stagger 2: Animated Bioluminescent Aquatic Specimen Chamber */}
            <div className="relative z-10 flex items-center justify-center my-0.5">
              {/* Expanding Concentric Water-Splash Ripple Rings on Reveal */}
              <span
                aria-hidden="true"
                className="fish-catch-ripple-ring pointer-events-none absolute w-[124px] h-[124px] rounded-full border-2"
                style={{ borderColor: activeRarityTheme.rippleColor }}
              />
              <span
                aria-hidden="true"
                className="fish-catch-ripple-ring-delay pointer-events-none absolute w-[124px] h-[124px] rounded-full border"
                style={{ borderColor: activeRarityTheme.rippleColor }}
              />

              {/* Breathing Bioluminescent Halo Behind Specimen Window */}
              <span
                aria-hidden="true"
                className="fish-catch-aura-breath pointer-events-none absolute w-[128px] h-[128px] rounded-full"
                style={{
                  background: `radial-gradient(circle, ${activeRarityTheme.auraGlow} 0%, transparent 72%)`,
                }}
              />

              <div
                className={`fish-catch-sprite-pop relative w-[116px] h-[116px] rounded-[22px] border-[1.5px] flex items-center justify-center shrink-0 overflow-hidden ${activeRarityTheme.showcaseClass}`}
                style={{
                  backgroundImage: waterTrackBgUrl ? `url(${waterTrackBgUrl})` : undefined,
                  backgroundSize: 'cover',
                  imageRendering: 'pixelated',
                }}
              >
                <div className="fishing-seaglass-caustics pointer-events-none absolute inset-0 opacity-85" />
                <div className="fishing-gauge-bubbles pointer-events-none absolute inset-0 opacity-70" />
                <div className="pointer-events-none absolute inset-x-3 top-1 h-2.5 rounded-full bg-gradient-to-b from-white/35 to-transparent" />

                <div className="fish-catch-buoyant-float relative z-10 flex items-center justify-center">
                  <img
                    data-testid="fishing-catch-sprite"
                    src={getItemIconUrl(caughtFishSummary.itemId)}
                    alt={caughtFishSummary.name}
                    className="w-[84px] h-[84px] object-contain drop-shadow-[0_6px_12px_rgba(2,8,20,0.92)]"
                    style={{
                      imageRendering: 'pixelated',
                      transform: `scale(${caughtFishSpriteScale})`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Stagger 3: Clean Unboxed Specimen Details (Size Emblem · Weight · Fisher Points) */}
            <div className="fish-catch-stagger-2 relative z-10 flex flex-col items-center justify-center gap-1.5 w-full">
              {isCaughtLiveFish && caughtPreciseWeight ? (
                <>
                  <div className="flex items-center justify-center gap-3 w-full">
                    <div
                      data-testid="fishing-catch-size-icon"
                      data-size-code={caughtSizeBadge.code}
                      title={`Size: ${caughtSizeLabel} (${caughtSizeBadge.code})`}
                      aria-label={`Size: ${caughtSizeLabel} (${caughtSizeBadge.code})`}
                      className="w-9 h-9 rounded-[10px] border flex items-center justify-center shrink-0 shadow-[0_4px_12px_rgba(2,8,20,0.48)]"
                      style={{
                        backgroundColor: caughtSizeBadge.bgColor,
                        borderColor: caughtSizeBadge.borderColor,
                      }}
                    >
                      <FishSizeEmblemSvg sizeTier={caughtFishSummary.sizeTier} />
                    </div>

                    <div className="flex flex-col items-start">
                      <span
                        data-testid="fishing-catch-weight"
                        className="font-mono-num tabular-nums text-[16px] font-extrabold text-[#f0f9ff] tracking-tight leading-none"
                      >
                        {caughtPreciseWeight}
                      </span>
                      <span className="text-[11px] font-medium text-[#bae6fd]/75 leading-tight mt-0.5">
                        {caughtSizeLabel}
                      </span>
                    </div>
                  </div>

                  {typeof caughtFishSummary.fishingScoreGain === 'number' &&
                    caughtFishSummary.fishingScoreGain > 0 && (
                      <div
                        data-testid="fishing-catch-fp-gain"
                        className="inline-flex items-center justify-center gap-1.5 text-[12px] font-mono-num tabular-nums font-bold text-[#fde68a] pt-0.5"
                        title={`Fishing Score gained: +${formatFishingScoreNumber(caughtFishSummary.fishingScoreGain)}`}
                      >
                        <span>+{formatFishingScoreNumber(caughtFishSummary.fishingScoreGain)}</span>
                        <FisherPointIcon size={16} />
                      </div>
                    )}
                </>
              ) : (
                <div
                  data-testid="fishing-catch-weight"
                  className="font-mono-num tabular-nums text-[14px] font-bold text-[#fde68a] leading-tight"
                >
                  {typeof caughtFishSummary.gemValue === 'number' && caughtFishSummary.gemValue > 0
                    ? `+${caughtFishSummary.gemValue} Gems`
                    : 'Caught'}
                </div>
              )}
            </div>

            {/* Primary Collect Action (immediately clickable) */}
            <button
              type="button"
              data-testid="fishing-catch-modal-close"
              onClick={(e) => {
                e.stopPropagation();
                openingFrameTick();
                onDismissCaughtFish?.();
              }}
              className={`fish-catch-stagger-3 relative z-10 w-full min-h-[44px] py-2.5 rounded-[12px] border hover:brightness-110 active:scale-[0.98] text-white font-pixel text-xs uppercase tracking-wider cursor-pointer transition-transform ${activeRarityTheme.collectBtnClass}`}
            >
              Collect
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
